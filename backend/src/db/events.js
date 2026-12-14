import { pool, pagedQuery, placeholders } from "./pool.js";
import { photoUrl } from "../services/uploads.js";

// Events and what belongs to them: ticket types, speakers, the agenda and the
// door helpers. Who may change an event is decided in the controllers
// (canManageEvent); this module only reads and writes.

// ── Categories ─────────────────────────────────────────

export async function listCategories({ activeOnly = true } = {}) {
  const [rows] = await pool.query(
    `SELECT c.id, c.name, c.icon, c.sort_order AS sortOrder, c.is_active AS isActive,
            (SELECT COUNT(*) FROM events e WHERE e.category_id = c.id AND e.deleted_at IS NULL AND e.status = 'published' AND e.ends_at > UTC_TIMESTAMP()) AS upcoming
     FROM event_categories c
     WHERE c.deleted_at IS NULL ${activeOnly ? "AND c.is_active = 1" : ""}
     ORDER BY c.sort_order, c.name`,
  );
  return rows.map((r) => ({ ...r, isActive: !!r.isActive, upcoming: Number(r.upcoming) }));
}

export async function findCategory(id) {
  const [[row]] = await pool.execute("SELECT id, name, icon, sort_order AS sortOrder, is_active AS isActive FROM event_categories WHERE id = ? AND deleted_at IS NULL", [id]);
  return row ? { ...row, isActive: !!row.isActive } : null;
}

export async function createCategory({ name, icon, sortOrder }) {
  const [r] = await pool.execute("INSERT INTO event_categories (name, icon, sort_order) VALUES (?, ?, ?)", [name, icon, sortOrder]);
  return r.insertId;
}

export async function updateCategory(id, { name, icon, sortOrder, isActive }) {
  await pool.execute("UPDATE event_categories SET name = ?, icon = ?, sort_order = ?, is_active = ? WHERE id = ?", [name, icon, sortOrder, isActive ? 1 : 0, id]);
}

export async function deleteCategory(id) {
  // its events keep their place in the lists, without a category
  await pool.execute("UPDATE events SET category_id = NULL WHERE category_id = ?", [id]);
  await pool.execute("UPDATE event_categories SET deleted_at = UTC_TIMESTAMP(), name = CONCAT(name, ' (deleted ', id, ')') WHERE id = ?", [id]);
}

// ── Events ─────────────────────────────────────────────

// How many people hold a place (registered) and wait (waitlisted), per event
const COUNTS = `
  (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'registered') AS registeredCount,
  (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'waitlisted') AS waitlistCount,
  (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'registered' AND r.checked_in_at IS NOT NULL) AS checkedInCount`;

const SELECT_EVENT = `
  SELECT e.id, e.organiser_id AS organiserId, e.slug, e.title, e.summary, e.description,
         e.category_id AS categoryId, c.name AS categoryName, c.icon AS categoryIcon,
         e.cover_upload_id AS coverUploadId, cu.public_key AS coverKey,
         e.venue_name AS venueName, e.venue_address AS venueAddress, e.latitude, e.longitude, e.online_link AS onlineLink,
         e.starts_at AS startsAt, e.ends_at AS endsAt, e.registration_closes_at AS registrationClosesAt,
         e.capacity, e.currency, e.status, e.is_listed AS isListed, e.cancel_reason AS cancelReason,
         e.published_at AS publishedAt, e.cancelled_at AS cancelledAt, e.created_at AS createdAt, e.updated_at AS updatedAt,
         o.organisation_name AS organiserName, ou.full_name AS organiserPerson,
         (SELECT MIN(t.price) FROM event_ticket_types t WHERE t.event_id = e.id AND t.deleted_at IS NULL AND t.is_active = 1) AS minPrice,
         (SELECT MAX(t.price) FROM event_ticket_types t WHERE t.event_id = e.id AND t.deleted_at IS NULL AND t.is_active = 1) AS maxPrice,
         ${COUNTS}
  FROM events e
  LEFT JOIN event_categories c ON c.id = e.category_id
  LEFT JOIN uploads cu ON cu.id = e.cover_upload_id
  LEFT JOIN organisers o ON o.user_id = e.organiser_id
  LEFT JOIN users ou ON ou.id = e.organiser_id`;

const num = (v) => (v === null || v === undefined ? null : Number(v));

/** An event row as the API returns it (times as Dates, which JSON writes in ISO 8601 UTC). */
export function shapeEvent(row, now = new Date()) {
  if (!row) return null;
  const { coverKey, isListed, latitude, longitude, minPrice, maxPrice, registeredCount, waitlistCount, checkedInCount, capacity, ...rest } = row;
  const registered = Number(registeredCount);
  const cap = num(capacity);
  const closes = row.registrationClosesAt && row.registrationClosesAt < row.endsAt ? row.registrationClosesAt : row.endsAt;
  return {
    ...rest,
    coverUrl: photoUrl(coverKey),
    isListed: !!isListed,
    latitude: num(latitude),
    longitude: num(longitude),
    capacity: cap,
    minPrice: num(minPrice),
    maxPrice: num(maxPrice),
    isFree: num(maxPrice) === 0,
    registeredCount: registered,
    waitlistCount: Number(waitlistCount),
    checkedInCount: Number(checkedInCount),
    spotsLeft: cap === null ? null : Math.max(0, cap - registered),
    isPast: row.endsAt <= now,
    isOngoing: row.startsAt <= now && row.endsAt > now,
    registrationOpen: row.status === "published" && now < closes,
  };
}

export async function findEvent(id, { includeDeleted = false } = {}, db = pool) {
  const [[row]] = await db.execute(`${SELECT_EVENT} WHERE e.id = ? ${includeDeleted ? "" : "AND e.deleted_at IS NULL"}`, [id]);
  return shapeEvent(row);
}

export async function findEventBySlug(slug) {
  const [[row]] = await pool.execute(`${SELECT_EVENT} WHERE e.slug = ? AND e.deleted_at IS NULL`, [slug]);
  return shapeEvent(row);
}

/** A free address name: "kigali-tech-summit", then "-2", "-3"… */
export async function freeSlug(base, exceptId = 0) {
  const root = base || "event";
  const [rows] = await pool.execute("SELECT slug FROM events WHERE (slug = ? OR slug LIKE ?) AND id <> ?", [root, `${root}-%`, exceptId]);
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(root)) return root;
  for (let i = 2; ; i++) if (!taken.has(`${root}-${i}`)) return `${root}-${i}`;
}

const EVENT_COLUMNS = {
  slug: "slug",
  title: "title",
  summary: "summary",
  description: "description",
  categoryId: "category_id",
  coverUploadId: "cover_upload_id",
  venueName: "venue_name",
  venueAddress: "venue_address",
  latitude: "latitude",
  longitude: "longitude",
  onlineLink: "online_link",
  startsAt: "starts_at",
  endsAt: "ends_at",
  registrationClosesAt: "registration_closes_at",
  capacity: "capacity",
  currency: "currency",
  isListed: "is_listed",
};

export async function createEvent(organiserId, fields, db = pool) {
  const entries = Object.entries(fields).filter(([k, v]) => EVENT_COLUMNS[k] && v !== undefined);
  const [r] = await db.execute(
    `INSERT INTO events (organiser_id, ${entries.map(([k]) => EVENT_COLUMNS[k]).join(", ")}) VALUES (?, ${placeholders(entries)})`,
    [organiserId, ...entries.map(([k, v]) => (k === "isListed" ? (v ? 1 : 0) : v))],
  );
  return r.insertId;
}

export async function updateEvent(id, fields, db = pool) {
  const entries = Object.entries(fields).filter(([k, v]) => EVENT_COLUMNS[k] && v !== undefined);
  if (!entries.length) return;
  await db.execute(`UPDATE events SET ${entries.map(([k]) => `${EVENT_COLUMNS[k]} = ?`).join(", ")} WHERE id = ?`, [
    ...entries.map(([k, v]) => (k === "isListed" ? (v ? 1 : 0) : v)),
    id,
  ]);
}

export async function setEventStatus(id, status, { cancelReason = null } = {}) {
  if (status === "published") await pool.execute("UPDATE events SET status = 'published', published_at = COALESCE(published_at, UTC_TIMESTAMP()) WHERE id = ?", [id]);
  else if (status === "cancelled") await pool.execute("UPDATE events SET status = 'cancelled', cancel_reason = ?, cancelled_at = UTC_TIMESTAMP() WHERE id = ?", [cancelReason, id]);
  else await pool.execute("UPDATE events SET status = 'draft' WHERE id = ?", [id]);
}

export async function softDeleteEvent(id) {
  await pool.execute("UPDATE events SET deleted_at = UTC_TIMESTAMP(), slug = CONCAT(slug, '--deleted-', id) WHERE id = ?", [id]);
}

const SORTS = {
  soonest: "e.starts_at ASC, e.id",
  latest: "e.starts_at DESC, e.id DESC",
  newest: "e.created_at DESC, e.id DESC",
  title: "e.title ASC, e.id",
};

/**
 * Events in a list. `scope`: "public" (published and listed), or the
 * management lists: `organiserId` for one organiser's own, nothing for all.
 * `when`: upcoming (not finished yet), past, today, week, month, or all.
 */
export async function listEvents({ scope = "public", organiserId, helperId, search, categoryId, when = "upcoming", price, status, page = 1, limit = 20, sort }) {
  const where = ["e.deleted_at IS NULL"];
  const params = [];
  if (scope === "public") where.push("e.status IN ('published', 'cancelled') AND e.is_listed = 1 AND e.published_at IS NOT NULL");
  if (organiserId !== undefined && helperId !== undefined) {
    where.push("(e.organiser_id = ? OR e.id IN (SELECT event_id FROM event_helpers WHERE user_id = ?))");
    params.push(organiserId, helperId);
  } else if (organiserId !== undefined) {
    where.push("e.organiser_id = ?");
    params.push(organiserId);
  }
  if (status) {
    where.push("e.status = ?");
    params.push(status);
  }
  if (categoryId) {
    where.push("e.category_id = ?");
    params.push(categoryId);
  }
  if (search) {
    where.push("(e.title LIKE ? OR e.summary LIKE ? OR e.venue_name LIKE ? OR o.organisation_name LIKE ?)");
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (price === "free") where.push("NOT EXISTS (SELECT 1 FROM event_ticket_types t WHERE t.event_id = e.id AND t.deleted_at IS NULL AND t.is_active = 1 AND t.price > 0)");
  if (price === "paid") where.push("EXISTS (SELECT 1 FROM event_ticket_types t WHERE t.event_id = e.id AND t.deleted_at IS NULL AND t.is_active = 1 AND t.price > 0)");
  if (when === "upcoming") where.push("e.ends_at > UTC_TIMESTAMP()");
  if (when === "past") where.push("e.ends_at <= UTC_TIMESTAMP()");
  if (["today", "week", "month"].includes(when)) {
    const days = { today: 1, week: 7, month: 30 }[when];
    where.push(`e.ends_at > UTC_TIMESTAMP() AND e.starts_at < UTC_TIMESTAMP() + INTERVAL ${days} DAY`);
  }
  const orderSql = SORTS[sort] ?? (when === "past" ? SORTS.latest : SORTS.soonest);
  const select = SELECT_EVENT.slice(0, SELECT_EVENT.indexOf("FROM events e"));
  const from = SELECT_EVENT.slice(SELECT_EVENT.indexOf("FROM events e"));
  const result = await pagedQuery({ select, from, where, params, orderSql, page, limit });
  const now = new Date();
  return { events: result.rows.map((r) => shapeEvent(r, now)), total: result.total, page: result.page, limit: result.limit, pages: result.pages };
}

/** Counts for an organiser's (or the admins') event list tabs. */
export async function eventCounts({ organiserId } = {}) {
  const [[row]] = await pool.query(
    `SELECT COALESCE(SUM(status = 'draft'), 0) AS draft,
            COALESCE(SUM(status = 'published' AND ends_at > UTC_TIMESTAMP()), 0) AS upcoming,
            COALESCE(SUM(status = 'published' AND ends_at <= UTC_TIMESTAMP()), 0) AS past,
            COALESCE(SUM(status = 'cancelled'), 0) AS cancelled
     FROM events WHERE deleted_at IS NULL ${organiserId !== undefined ? "AND organiser_id = ?" : ""}`,
    organiserId !== undefined ? [organiserId] : [],
  );
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v)]));
}

export async function countRegistrations(eventId, { db = pool, nonCancelled = true, paid = false } = {}) {
  const [[row]] = await db.execute(
    `SELECT COUNT(*) AS n FROM registrations WHERE event_id = ? ${nonCancelled ? "AND status <> 'cancelled'" : ""} ${paid ? "AND price > 0" : ""}`,
    [eventId],
  );
  return Number(row.n);
}

// ── Ticket types ───────────────────────────────────────

export async function listTicketTypes(eventId, { activeOnly = false, db = pool } = {}) {
  const [rows] = await db.execute(
    `SELECT t.id, t.event_id AS eventId, t.name, t.description, t.price, t.quantity, t.sales_start_at AS salesStartAt, t.sales_end_at AS salesEndAt,
            t.sort_order AS sortOrder, t.is_active AS isActive,
            (SELECT COUNT(*) FROM registrations r WHERE r.ticket_type_id = t.id AND r.status = 'registered') AS registeredCount,
            (SELECT COUNT(*) FROM registrations r WHERE r.ticket_type_id = t.id AND r.status = 'waitlisted') AS waitlistCount
     FROM event_ticket_types t
     WHERE t.event_id = ? AND t.deleted_at IS NULL ${activeOnly ? "AND t.is_active = 1" : ""}
     ORDER BY t.sort_order, t.price, t.id`,
    [eventId],
  );
  const now = new Date();
  return rows.map((t) => {
    const registered = Number(t.registeredCount);
    const quantity = num(t.quantity);
    return {
      ...t,
      price: Number(t.price),
      quantity,
      isActive: !!t.isActive,
      registeredCount: registered,
      waitlistCount: Number(t.waitlistCount),
      left: quantity === null ? null : Math.max(0, quantity - registered),
      onSale: !!t.isActive && (!t.salesStartAt || t.salesStartAt <= now) && (!t.salesEndAt || t.salesEndAt > now),
    };
  });
}

export async function findTicketType(eventId, id, db = pool) {
  return (await listTicketTypes(eventId, { db })).find((t) => t.id === id) ?? null;
}

const TICKET_COLUMNS = { name: "name", description: "description", price: "price", quantity: "quantity", salesStartAt: "sales_start_at", salesEndAt: "sales_end_at", sortOrder: "sort_order", isActive: "is_active" };

export async function createTicketType(eventId, fields, db = pool) {
  const entries = Object.entries(fields).filter(([k, v]) => TICKET_COLUMNS[k] && v !== undefined);
  const [r] = await db.execute(`INSERT INTO event_ticket_types (event_id, ${entries.map(([k]) => TICKET_COLUMNS[k]).join(", ")}) VALUES (?, ${placeholders(entries)})`, [
    eventId,
    ...entries.map(([k, v]) => (k === "isActive" ? (v ? 1 : 0) : v)),
  ]);
  return r.insertId;
}

export async function updateTicketType(id, fields) {
  const entries = Object.entries(fields).filter(([k, v]) => TICKET_COLUMNS[k] && v !== undefined);
  if (!entries.length) return;
  await pool.execute(`UPDATE event_ticket_types SET ${entries.map(([k]) => `${TICKET_COLUMNS[k]} = ?`).join(", ")} WHERE id = ?`, [
    ...entries.map(([k, v]) => (k === "isActive" ? (v ? 1 : 0) : v)),
    id,
  ]);
}

export async function deleteTicketType(id) {
  await pool.execute("UPDATE event_ticket_types SET deleted_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
}

export async function countTicketRegistrations(ticketTypeId) {
  const [[row]] = await pool.execute("SELECT COUNT(*) AS n FROM registrations WHERE ticket_type_id = ?", [ticketTypeId]);
  return Number(row.n);
}

// ── Speakers ───────────────────────────────────────────

export async function listSpeakers(eventId) {
  const [rows] = await pool.execute(
    `SELECT s.id, s.event_id AS eventId, s.full_name AS fullName, s.job_title AS jobTitle, s.organisation, s.bio,
            s.photo_upload_id AS photoUploadId, pu.public_key AS photoKey, s.sort_order AS sortOrder
     FROM event_speakers s LEFT JOIN uploads pu ON pu.id = s.photo_upload_id
     WHERE s.event_id = ? ORDER BY s.sort_order, s.full_name`,
    [eventId],
  );
  return rows.map(({ photoKey, ...s }) => ({ ...s, photoUrl: photoUrl(photoKey) }));
}

const SPEAKER_COLUMNS = { fullName: "full_name", jobTitle: "job_title", organisation: "organisation", bio: "bio", photoUploadId: "photo_upload_id", sortOrder: "sort_order" };

export async function createSpeaker(eventId, fields, db = pool) {
  const entries = Object.entries(fields).filter(([k, v]) => SPEAKER_COLUMNS[k] && v !== undefined);
  const [r] = await db.execute(`INSERT INTO event_speakers (event_id, ${entries.map(([k]) => SPEAKER_COLUMNS[k]).join(", ")}) VALUES (?, ${placeholders(entries)})`, [eventId, ...entries.map(([, v]) => v)]);
  return r.insertId;
}

export async function updateSpeaker(id, fields, db = pool) {
  const entries = Object.entries(fields).filter(([k, v]) => SPEAKER_COLUMNS[k] && v !== undefined);
  if (!entries.length) return;
  await db.execute(`UPDATE event_speakers SET ${entries.map(([k]) => `${SPEAKER_COLUMNS[k]} = ?`).join(", ")} WHERE id = ?`, [...entries.map(([, v]) => v), id]);
}

export async function deleteSpeaker(id) {
  await pool.execute("DELETE FROM event_speakers WHERE id = ?", [id]);
}

// ── Agenda (sessions) ──────────────────────────────────

export async function listSessions(eventId) {
  const [rows] = await pool.execute(
    `SELECT s.id, s.event_id AS eventId, s.title, s.description, s.room, s.starts_at AS startsAt, s.ends_at AS endsAt, s.capacity,
            (SELECT COUNT(*) FROM session_checkins sc WHERE sc.session_id = s.id) AS checkedInCount
     FROM event_sessions s WHERE s.event_id = ? ORDER BY s.starts_at, s.id`,
    [eventId],
  );
  if (!rows.length) return [];
  const [links] = await pool.query(`SELECT session_id AS sessionId, speaker_id AS speakerId FROM event_session_speakers WHERE session_id IN (${placeholders(rows)})`, rows.map((r) => r.id));
  return rows.map((s) => ({
    ...s,
    capacity: num(s.capacity),
    checkedInCount: Number(s.checkedInCount),
    speakerIds: links.filter((l) => l.sessionId === s.id).map((l) => l.speakerId),
  }));
}

const SESSION_COLUMNS = { title: "title", description: "description", room: "room", startsAt: "starts_at", endsAt: "ends_at", capacity: "capacity" };

export async function saveSession(eventId, id, fields, speakerIds, db) {
  const entries = Object.entries(fields).filter(([k, v]) => SESSION_COLUMNS[k] && v !== undefined);
  let sessionId = id;
  if (id) {
    if (entries.length) await db.execute(`UPDATE event_sessions SET ${entries.map(([k]) => `${SESSION_COLUMNS[k]} = ?`).join(", ")} WHERE id = ?`, [...entries.map(([, v]) => v), id]);
  } else {
    const [r] = await db.execute(`INSERT INTO event_sessions (event_id, ${entries.map(([k]) => SESSION_COLUMNS[k]).join(", ")}) VALUES (?, ${placeholders(entries)})`, [eventId, ...entries.map(([, v]) => v)]);
    sessionId = r.insertId;
  }
  if (speakerIds !== undefined) {
    await db.execute("DELETE FROM event_session_speakers WHERE session_id = ?", [sessionId]);
    if (speakerIds.length) await db.query(`INSERT INTO event_session_speakers (session_id, speaker_id) VALUES ${speakerIds.map(() => "(?, ?)").join(", ")}`, speakerIds.flatMap((s) => [sessionId, s]));
  }
  return sessionId;
}

export async function deleteSession(id) {
  await pool.execute("DELETE FROM event_sessions WHERE id = ?", [id]);
}

// ── Door helpers ───────────────────────────────────────

export async function listHelpers(eventId) {
  const [rows] = await pool.execute(
    `SELECT u.id AS userId, u.full_name AS fullName, u.email, h.created_at AS addedAt, a.full_name AS addedByName
     FROM event_helpers h INNER JOIN users u ON u.id = h.user_id LEFT JOIN users a ON a.id = h.added_by
     WHERE h.event_id = ? AND u.deleted_at IS NULL ORDER BY u.full_name`,
    [eventId],
  );
  return rows;
}

export async function addHelper(eventId, userId, addedBy) {
  await pool.execute("INSERT IGNORE INTO event_helpers (event_id, user_id, added_by) VALUES (?, ?, ?)", [eventId, userId, addedBy]);
}

export async function removeHelper(eventId, userId) {
  const [r] = await pool.execute("DELETE FROM event_helpers WHERE event_id = ? AND user_id = ?", [eventId, userId]);
  return r.affectedRows > 0;
}

export async function isHelper(eventId, userId) {
  const [[row]] = await pool.execute("SELECT 1 AS yes FROM event_helpers WHERE event_id = ? AND user_id = ?", [eventId, userId]);
  return !!row;
}
