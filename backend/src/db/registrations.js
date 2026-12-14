import crypto from "node:crypto";
import { pool, pagedQuery } from "./pool.js";
import { photoUrl } from "../services/uploads.js";
import { HttpError } from "../utils/http.js";

// Registrations: one per person per event. A place is taken while the
// registration is "registered"; when the event or the ticket type is full,
// people join the waiting list and move up, oldest first, as places free up.
// Each registration keeps the price and currency it was taken at, so a later
// price change never changes what someone owes.

export const PAYMENT_STATUSES = ["not_required", "unpaid", "paid", "refunded"];

/** The QR code's content: 32 random characters (24 bytes in base64url). */
export const newTicketKey = () => crypto.randomBytes(24).toString("base64url");
export const TICKET_KEY_RE = /^[\w-]{32}$/;

const SELECT = `
  SELECT r.id, r.event_id AS eventId, r.user_id AS userId, r.ticket_type_id AS ticketTypeId, t.name AS ticketTypeName,
         r.ticket_key AS ticketKey, r.status, r.attendee_name AS attendeeName, r.attendee_email AS attendeeEmail,
         r.price, r.currency, r.payment_status AS paymentStatus, r.payment_note AS paymentNote, r.paid_at AS paidAt,
         r.checked_in_at AS checkedInAt, ci.full_name AS checkedInByName,
         r.cancelled_at AS cancelledAt, r.created_at AS createdAt, r.updated_at AS updatedAt
  FROM registrations r
  INNER JOIN event_ticket_types t ON t.id = r.ticket_type_id
  LEFT JOIN users ci ON ci.id = r.checked_in_by`;

function shape(row) {
  return row ? { ...row, price: Number(row.price) } : null;
}

export async function findRegistration(id, db = pool) {
  const [[row]] = await db.execute(`${SELECT} WHERE r.id = ?`, [id]);
  return shape(row);
}

export async function findUserRegistration(eventId, userId) {
  const [[row]] = await pool.execute(`${SELECT} WHERE r.event_id = ? AND r.user_id = ?`, [eventId, userId]);
  return shape(row);
}

/** Locks the event row: every change of places on one event goes one at a time. */
async function lockEvent(db, eventId) {
  const [[event]] = await db.execute(
    `SELECT id, status, capacity, currency, starts_at AS startsAt, ends_at AS endsAt, registration_closes_at AS registrationClosesAt, deleted_at AS deletedAt
     FROM events WHERE id = ? FOR UPDATE`,
    [eventId],
  );
  return event ?? null;
}

async function placesTaken(db, eventId) {
  const [rows] = await db.execute("SELECT ticket_type_id AS ticketTypeId, COUNT(*) AS n FROM registrations WHERE event_id = ? AND status = 'registered' GROUP BY ticket_type_id", [eventId]);
  const byType = new Map(rows.map((r) => [r.ticketTypeId, Number(r.n)]));
  return { total: [...byType.values()].reduce((a, b) => a + b, 0), byType };
}

async function ticketLimits(db, eventId) {
  const [rows] = await db.execute("SELECT id, quantity FROM event_ticket_types WHERE event_id = ?", [eventId]);
  return new Map(rows.map((r) => [r.id, r.quantity === null ? null : Number(r.quantity)]));
}

function fits(event, limits, taken, ticketTypeId) {
  const quantity = limits.get(ticketTypeId);
  if (event.capacity !== null && taken.total >= Number(event.capacity)) return false;
  if (quantity !== null && quantity !== undefined && (taken.byType.get(ticketTypeId) ?? 0) >= quantity) return false;
  return true;
}

/**
 * Moves people up from the waiting list, oldest first, while places allow.
 * Call inside a transaction that has locked the event. Returns the ids moved up.
 */
export async function fillFromWaitlist(db, eventId) {
  const event = await lockEvent(db, eventId);
  if (!event || event.status !== "published" || new Date(event.startsAt) <= new Date()) return [];
  const [waiting] = await db.execute("SELECT id, ticket_type_id AS ticketTypeId FROM registrations WHERE event_id = ? AND status = 'waitlisted' ORDER BY created_at, id", [eventId]);
  if (!waiting.length) return [];
  const limits = await ticketLimits(db, eventId);
  const taken = await placesTaken(db, eventId);
  const moved = [];
  for (const w of waiting) {
    if (event.capacity !== null && taken.total >= Number(event.capacity)) break;
    if (!fits(event, limits, taken, w.ticketTypeId)) continue;
    await db.execute("UPDATE registrations SET status = 'registered' WHERE id = ?", [w.id]);
    taken.total += 1;
    taken.byType.set(w.ticketTypeId, (taken.byType.get(w.ticketTypeId) ?? 0) + 1);
    moved.push(w.id);
  }
  return moved;
}

/**
 * Registers `user` for the event with this ticket type. Returns the
 * registration id. Full → waiting list. Someone who cancelled before gets their
 * registration back, with a new ticket key and a new place in the queue.
 */
export async function register(db, { eventId, ticketTypeId, user }) {
  const event = await lockEvent(db, eventId);
  if (!event || event.deletedAt || event.status !== "published") throw new HttpError(404, "Event not found");
  const now = new Date();
  const closes = event.registrationClosesAt && event.registrationClosesAt < event.endsAt ? event.registrationClosesAt : event.endsAt;
  if (now >= closes) throw new HttpError(409, "Registration for this event is closed");

  const [types] = await db.execute(
    "SELECT id, name, price, quantity, sales_start_at AS salesStartAt, sales_end_at AS salesEndAt FROM event_ticket_types WHERE event_id = ? AND deleted_at IS NULL AND is_active = 1 ORDER BY sort_order, price, id",
    [eventId],
  );
  let type;
  if (ticketTypeId) type = types.find((t) => t.id === ticketTypeId);
  else if (types.length === 1) type = types[0];
  else throw new HttpError(400, "Choose a ticket");
  if (!type) throw new HttpError(400, "This ticket is not available");
  if (type.salesStartAt && type.salesStartAt > now) throw new HttpError(409, `${type.name} tickets are not on sale yet`);
  if (type.salesEndAt && type.salesEndAt <= now) throw new HttpError(409, `${type.name} tickets are no longer on sale`);

  const [[existing]] = await db.execute("SELECT id, status FROM registrations WHERE event_id = ? AND user_id = ? FOR UPDATE", [eventId, user.id]);
  if (existing && existing.status !== "cancelled") throw new HttpError(409, "You are already registered for this event");

  const limits = await ticketLimits(db, eventId);
  const taken = await placesTaken(db, eventId);
  const status = fits(event, limits, taken, type.id) ? "registered" : "waitlisted";
  const price = Number(type.price);
  const values = {
    ticket_type_id: type.id,
    ticket_key: newTicketKey(),
    status,
    attendee_name: user.fullName,
    attendee_email: user.email,
    price,
    currency: event.currency,
    payment_status: price > 0 ? "unpaid" : "not_required",
  };
  if (existing) {
    await db.execute(
      `UPDATE registrations SET ${Object.keys(values).map((k) => `${k} = ?`).join(", ")},
         payment_note = NULL, paid_at = NULL, checked_in_at = NULL, checked_in_by = NULL, cancelled_at = NULL, cancelled_by = NULL, created_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [...Object.values(values), existing.id],
    );
    return existing.id;
  }
  const [r] = await db.execute(
    `INSERT INTO registrations (event_id, user_id, ${Object.keys(values).join(", ")}) VALUES (?, ?, ${Object.keys(values).map(() => "?").join(", ")})`,
    [eventId, user.id, ...Object.values(values)],
  );
  return r.insertId;
}

/**
 * Cancels a registration; the freed place goes to the waiting list.
 * `byOrganiser`: the organiser may cancel at any time, the attendee only until the event starts.
 */
export async function cancelRegistration(db, registrationId, { by, byOrganiser = false }) {
  const [[row]] = await db.execute("SELECT id, event_id AS eventId, status, checked_in_at AS checkedInAt FROM registrations WHERE id = ?", [registrationId]);
  if (!row) throw new HttpError(404, "Registration not found");
  const event = await lockEvent(db, row.eventId);
  const [[locked]] = await db.execute("SELECT status, checked_in_at AS checkedInAt FROM registrations WHERE id = ? FOR UPDATE", [registrationId]);
  if (locked.status === "cancelled") throw new HttpError(409, "This registration is already cancelled");
  if (locked.checkedInAt) throw new HttpError(409, "This person has already been checked in");
  if (!byOrganiser && new Date(event.startsAt) <= new Date()) throw new HttpError(409, "The event has started: registrations can no longer be cancelled");
  await db.execute("UPDATE registrations SET status = 'cancelled', cancelled_at = UTC_TIMESTAMP(), cancelled_by = ? WHERE id = ?", [by, registrationId]);
  return fillFromWaitlist(db, row.eventId);
}

/** A person's own registrations, newest event first, with what the ticket page needs. */
export async function registrationsOf(userId, { when = "all" } = {}) {
  const [rows] = await pool.execute(
    `${SELECT.replace("FROM registrations r", `, e.slug AS eventSlug, e.title AS eventTitle, e.starts_at AS eventStartsAt, e.ends_at AS eventEndsAt,
         e.venue_name AS venueName, e.venue_address AS venueAddress, e.online_link AS onlineLink, e.status AS eventStatus, e.cancel_reason AS eventCancelReason,
         cu.public_key AS coverKey, o.organisation_name AS organiserName
       FROM registrations r INNER JOIN events e ON e.id = r.event_id AND e.deleted_at IS NULL
       LEFT JOIN uploads cu ON cu.id = e.cover_upload_id LEFT JOIN organisers o ON o.user_id = e.organiser_id`)}
     WHERE r.user_id = ? ${when === "upcoming" ? "AND e.ends_at > UTC_TIMESTAMP() AND r.status <> 'cancelled'" : when === "past" ? "AND e.ends_at <= UTC_TIMESTAMP()" : ""}
     ORDER BY e.starts_at ${when === "upcoming" ? "ASC" : "DESC"}, r.id DESC`,
    [userId],
  );
  return rows.map(({ coverKey, ...r }) => ({
    ...shape(r),
    coverUrl: photoUrl(coverKey),
    // the QR code is only a ticket while the place is held
    ticketKey: r.status === "registered" && r.eventStatus === "published" ? r.ticketKey : null,
  }));
}

/** Who registered for an event, for the organiser. */
export async function listRegistrations(eventId, { status, payment, checkedIn, ticketTypeId, search, page = 1, limit = 50 }) {
  const where = ["r.event_id = ?"];
  const params = [eventId];
  if (status) {
    where.push("r.status = ?");
    params.push(status);
  }
  if (payment) {
    where.push("r.payment_status = ?");
    params.push(payment);
  }
  if (checkedIn === true) where.push("r.checked_in_at IS NOT NULL");
  if (checkedIn === false) where.push("r.checked_in_at IS NULL AND r.status = 'registered'");
  if (ticketTypeId) {
    where.push("r.ticket_type_id = ?");
    params.push(ticketTypeId);
  }
  if (search) {
    where.push("(r.attendee_name LIKE ? OR r.attendee_email LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }
  const select = SELECT.slice(0, SELECT.indexOf("FROM registrations r"));
  const from = SELECT.slice(SELECT.indexOf("FROM registrations r"));
  // the waiting list in its queue order, everyone else by name
  const result = await pagedQuery({ select, from, where, params, orderSql: status === "waitlisted" ? "r.created_at, r.id" : "r.attendee_name, r.id", page, limit });
  // organisers never see ticket keys: those are for the attendee's QR code only
  return { registrations: result.rows.map(({ ticketKey: _k, ...r }) => shape(r)), total: result.total, page: result.page, limit: result.limit, pages: result.pages };
}

export async function registrationCounts(eventId) {
  const [[row]] = await pool.execute(
    `SELECT COALESCE(SUM(status = 'registered'), 0) AS registered,
            COALESCE(SUM(status = 'waitlisted'), 0) AS waitlisted,
            COALESCE(SUM(status = 'cancelled'), 0) AS cancelled,
            COALESCE(SUM(status = 'registered' AND checked_in_at IS NOT NULL), 0) AS checkedIn,
            COALESCE(SUM(status = 'registered' AND payment_status = 'unpaid'), 0) AS unpaid,
            COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN price ELSE 0 END), 0) AS collected
     FROM registrations WHERE event_id = ?`,
    [eventId],
  );
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v)]));
}

export async function setPayment(registrationId, { status, note }) {
  await pool.execute(
    "UPDATE registrations SET payment_status = ?, payment_note = ?, paid_at = IF(? = 'paid', COALESCE(paid_at, UTC_TIMESTAMP()), paid_at) WHERE id = ?",
    [status, note ?? null, status, registrationId],
  );
}

// ── Check-in at the door ───────────────────────────────

/** The registration a scanned code or a picked row points to, on this event only. */
async function lockForCheckIn(db, eventId, { ticketKey, registrationId }) {
  const [[row]] = ticketKey
    ? await db.execute("SELECT id, event_id AS eventId FROM registrations WHERE ticket_key = ? FOR UPDATE", [ticketKey])
    : await db.execute("SELECT id, event_id AS eventId FROM registrations WHERE id = ? FOR UPDATE", [registrationId]);
  if (!row) throw new HttpError(404, "This code is not a Gather ticket");
  if (row.eventId !== eventId) throw new HttpError(409, "This ticket is for another event");
  return findRegistration(row.id, db);
}

/**
 * Lets someone in. Returns { registration, alreadyCheckedIn }. An unpaid ticket
 * needs `markPaid` (the person paid at the door). Codes tell the scanner app
 * what to show: WAITLISTED, CANCELLED, UNPAID.
 */
export async function checkIn(db, eventId, { ticketKey, registrationId, markPaid = false, by }) {
  const reg = await lockForCheckIn(db, eventId, { ticketKey, registrationId });
  if (reg.status === "cancelled") throw new HttpError(409, `${reg.attendeeName}'s registration was cancelled`, { code: "CANCELLED", registration: reg });
  if (reg.status === "waitlisted") throw new HttpError(409, `${reg.attendeeName} is on the waiting list, without a place`, { code: "WAITLISTED", registration: reg });
  if (reg.checkedInAt) return { registration: reg, alreadyCheckedIn: true };
  if (reg.paymentStatus === "unpaid" || reg.paymentStatus === "refunded") {
    if (!markPaid) throw new HttpError(409, `${reg.attendeeName} has not paid for this ticket yet`, { code: "UNPAID", registration: reg });
    await db.execute("UPDATE registrations SET payment_status = 'paid', paid_at = UTC_TIMESTAMP(), payment_note = COALESCE(payment_note, 'Paid at the door') WHERE id = ?", [reg.id]);
  }
  await db.execute("UPDATE registrations SET checked_in_at = UTC_TIMESTAMP(), checked_in_by = ? WHERE id = ?", [by, reg.id]);
  return { registration: await findRegistration(reg.id, db), alreadyCheckedIn: false };
}

export async function undoCheckIn(db, eventId, registrationId) {
  const reg = await lockForCheckIn(db, eventId, { registrationId });
  if (!reg.checkedInAt) throw new HttpError(409, "This person is not checked in");
  await db.execute("UPDATE registrations SET checked_in_at = NULL, checked_in_by = NULL WHERE id = ?", [reg.id]);
  return findRegistration(reg.id, db);
}

/** Into one agenda session. Returns { registration, alreadyCheckedIn }. */
export async function checkInSession(db, eventId, sessionId, { ticketKey, registrationId, by }) {
  const reg = await lockForCheckIn(db, eventId, { ticketKey, registrationId });
  if (reg.status !== "registered") throw new HttpError(409, `${reg.attendeeName} has no place at this event`, { code: reg.status.toUpperCase(), registration: reg });
  const [r] = await db.execute("INSERT IGNORE INTO session_checkins (registration_id, session_id, checked_in_at, checked_in_by) VALUES (?, ?, UTC_TIMESTAMP(), ?)", [reg.id, sessionId, by]);
  return { registration: reg, alreadyCheckedIn: r.affectedRows === 0 };
}

/** The door's live picture: counts, and the latest people let in. */
export async function checkInSummary(eventId) {
  const counts = await registrationCounts(eventId);
  const [recent] = await pool.execute(
    `SELECT r.id, r.attendee_name AS attendeeName, t.name AS ticketTypeName, r.checked_in_at AS checkedInAt, u.full_name AS checkedInByName
     FROM registrations r INNER JOIN event_ticket_types t ON t.id = r.ticket_type_id LEFT JOIN users u ON u.id = r.checked_in_by
     WHERE r.event_id = ? AND r.checked_in_at IS NOT NULL ORDER BY r.checked_in_at DESC, r.id DESC LIMIT 20`,
    [eventId],
  );
  const [byType] = await pool.execute(
    `SELECT t.id, t.name, COUNT(r.id) AS registered, COALESCE(SUM(r.checked_in_at IS NOT NULL), 0) AS checkedIn
     FROM event_ticket_types t LEFT JOIN registrations r ON r.ticket_type_id = t.id AND r.status = 'registered'
     WHERE t.event_id = ? AND (t.deleted_at IS NULL OR r.id IS NOT NULL) GROUP BY t.id, t.name, t.sort_order ORDER BY t.sort_order, t.id`,
    [eventId],
  );
  return { counts, recent, byTicketType: byType.map((t) => ({ ...t, registered: Number(t.registered), checkedIn: Number(t.checkedIn) })) };
}
