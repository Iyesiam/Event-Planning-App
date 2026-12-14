import { CURRENCY_NAMES, DEFAULT_CURRENCY, WHOLE_CURRENCIES } from "../config/currencies.js";
import { P } from "../config/permissions.js";
import {
  addHelper,
  countRegistrations,
  createEvent as insertEvent,
  createSpeaker,
  createTicketType,
  deleteSession,
  deleteSpeaker,
  deleteTicketType,
  eventCounts,
  findCategory,
  findEvent,
  freeSlug,
  listEvents,
  listHelpers,
  listSessions,
  listSpeakers,
  listTicketTypes,
  removeHelper,
  saveSession,
  setEventStatus,
  softDeleteEvent,
  updateEvent as writeEvent,
  updateSpeaker,
  updateTicketType,
} from "../db/events.js";
import { withTransaction } from "../db/pool.js";
import { PAYMENT_STATUSES, cancelRegistration, fillFromWaitlist, findRegistration, listRegistrations, registrationCounts, setPayment } from "../db/registrations.js";
import { findUserByEmail, getUserAccess } from "../db/users.js";
import { isHiddenUser } from "../db/visibility.js";
import { loadManagedEvent, seesAllEvents } from "../services/eventAccess.js";
import { resolvePhoto } from "../services/uploads.js";
import { HttpError } from "../utils/http.js";
import {
  oneOf,
  parseCoordinates,
  parseDateTime,
  parseEmail,
  parseFlag,
  parseId,
  parseIdList,
  parseInteger,
  parseMoney,
  parseOptionalText,
  parsePaging,
  parseSearch,
  parseText,
  parseUrl,
  slugify,
} from "../utils/validate.js";

// Mounted at /admin/events. Organisers (run_events) work on their own events;
// admins (manage_events) see every event and can unpublish or cancel any.
// One form edits an event; its tickets, speakers, agenda and door helpers
// each have their own small forms on the event's page.

const has = (body, key) => Object.prototype.hasOwnProperty.call(body, key);

/** Everything the organiser's event page shows. */
async function eventPage(eventId) {
  const event = await findEvent(eventId);
  const [ticketTypes, speakers, sessions, helpers, counts] = await Promise.all([
    listTicketTypes(eventId),
    listSpeakers(eventId),
    listSessions(eventId),
    listHelpers(eventId),
    registrationCounts(eventId),
  ]);
  return { event, ticketTypes, speakers, sessions, helpers, counts };
}

// ── Events ─────────────────────────────────────────────

// GET /admin/events?scope=mine|all&status=&when=upcoming|past|all&search=&categoryId=&sort=&page=&limit=
export async function getEvents(req, res) {
  const all = seesAllEvents(req.user) && req.query.scope !== "mine";
  const organiserId = all ? undefined : req.user.id;
  const status = oneOf(req.query.status, ["draft", "published", "cancelled"], "status");
  const when = oneOf(req.query.when, ["upcoming", "past", "today", "week", "month", "all"], "time", "all");
  const sort = oneOf(req.query.sort, ["soonest", "latest", "newest", "title"], "sort", when === "upcoming" ? "soonest" : "latest");
  const categoryId = req.query.categoryId ? parseId(req.query.categoryId, "category") : undefined;
  const [result, counts] = await Promise.all([
    listEvents({ scope: "manage", organiserId, status, when, sort, categoryId, search: parseSearch(req.query.search), ...parsePaging(req.query) }),
    eventCounts({ organiserId }),
  ]);
  res.json({ ...result, counts });
}

// GET /admin/events/:id
export async function getEvent(req, res) {
  const event = await loadManagedEvent(req);
  res.json(await eventPage(event.id));
}

/**
 * The event form. `current`: the event being edited (fields left out keep
 * their value), or null for a new one. Returns the columns to write.
 */
async function parseEventForm(body, current) {
  const out = {};
  const take = (key, parse) => {
    if (!current || has(body, key)) out[key] = parse(body[key]);
  };
  take("title", (v) => parseText(v, "The title", { min: 3, max: 160 }));
  take("summary", (v) => parseOptionalText(v, "The summary", 300));
  take("description", (v) => parseOptionalText(v, "The description", 10000));
  take("venueName", (v) => parseOptionalText(v, "The venue", 160));
  take("venueAddress", (v) => parseOptionalText(v, "The address", 255));
  take("onlineLink", (v) => parseUrl(v, "The online link"));
  take("startsAt", (v) => parseDateTime(v, "The start", { required: true }));
  take("endsAt", (v) => parseDateTime(v, "The end", { required: true }));
  take("registrationClosesAt", (v) => parseDateTime(v, "Registration closing"));
  take("capacity", (v) => parseInteger(v, "The capacity", { min: 1, max: 1_000_000, fallback: null }));
  take("currency", (v) => oneOf(v, Object.keys(CURRENCY_NAMES), "currency", DEFAULT_CURRENCY));
  take("isListed", (v) => parseFlag(v, true));
  if (!current || has(body, "latitude") || has(body, "longitude")) Object.assign(out, parseCoordinates(body.latitude, body.longitude));
  if (!current || has(body, "categoryId")) {
    out.categoryId = body.categoryId ? parseId(body.categoryId, "category") : null;
    if (out.categoryId && !(await findCategory(out.categoryId))?.isActive) throw new HttpError(400, "Choose one of the categories");
  }
  if (has(body, "slug") && body.slug) {
    out.slug = slugify(body.slug);
    if (!out.slug) throw new HttpError(400, "The address name needs letters or numbers");
  }

  const startsAt = out.startsAt ?? current?.startsAt;
  const endsAt = out.endsAt ?? current?.endsAt;
  const closes = has(out, "registrationClosesAt") ? out.registrationClosesAt : current?.registrationClosesAt;
  if (endsAt <= startsAt) throw new HttpError(400, "The event must end after it starts");
  if (closes && closes > endsAt) throw new HttpError(400, "Registration must close before the event ends");
  return out;
}

// POST /admin/events { title, summary?, description?, categoryId?, cover?, venueName?, venueAddress?, latitude?, longitude?,
//   onlineLink?, startsAt, endsAt, registrationClosesAt?, capacity?, currency?, isListed?, slug? }
// A new event is a draft, with one free "General admission" ticket to start from.
export async function createEvent(req, res) {
  const fields = await parseEventForm(req.body, null);
  if (fields.startsAt <= new Date()) throw new HttpError(400, "The event must start in the future");
  fields.slug = fields.slug ?? (await freeSlug(slugify(fields.title)));
  const id = await withTransaction(async (db) => {
    fields.coverUploadId = (await resolvePhoto(req.body.cover, null, db)) ?? null;
    const eventId = await insertEvent(req.user.id, fields, db);
    await createTicketType(eventId, { name: "General admission", price: 0, sortOrder: 0 }, db);
    return eventId;
  });
  res.status(201).json({ message: "Event created as a draft", ...(await eventPage(id)) });
}

// PUT /admin/events/:id { the fields to change }
export async function updateEvent(req, res) {
  const event = await loadManagedEvent(req);
  if (event.status === "cancelled") throw new HttpError(409, "This event is cancelled: it can no longer be edited");
  const fields = await parseEventForm(req.body, event);
  if (fields.currency && fields.currency !== event.currency && (await countRegistrations(event.id, { nonCancelled: false })) > 0) {
    throw new HttpError(409, "People have registered with prices in " + event.currency + ": the currency can no longer change");
  }
  if (fields.slug && fields.slug !== event.slug && event.status !== "draft") throw new HttpError(409, "The address of a published event cannot change: its link has been shared");
  await withTransaction(async (db) => {
    const cover = await resolvePhoto(req.body.cover, event.coverUploadId, db);
    if (cover !== undefined) fields.coverUploadId = cover;
    await writeEvent(event.id, fields, db);
    // a bigger room lets the waiting list in
    if (has(fields, "capacity")) await fillFromWaitlist(db, event.id);
  });
  res.json({ message: "Event saved", ...(await eventPage(event.id)) });
}

// PUT /admin/events/:id/publish
export async function publishEvent(req, res) {
  const event = await loadManagedEvent(req);
  if (event.status !== "draft") throw new HttpError(409, `This event is ${event.status}`);
  const problems = [];
  if (event.startsAt <= new Date()) problems.push("set a start in the future");
  if (!event.venueName && !event.onlineLink) problems.push("add a venue or an online link");
  if (!(await listTicketTypes(event.id, { activeOnly: true })).length) problems.push("turn on at least one ticket");
  if (problems.length) throw new HttpError(409, `Before publishing, ${problems.join(", ")}`, { problems });
  await setEventStatus(event.id, "published");
  res.json({ message: "Published: people can now register", ...(await eventPage(event.id)) });
}

// PUT /admin/events/:id/unpublish — back to a draft, only while nobody holds a registration
export async function unpublishEvent(req, res) {
  const event = await loadManagedEvent(req);
  if (event.status !== "published") throw new HttpError(409, "Only a published event can go back to a draft");
  if ((await countRegistrations(event.id)) > 0) throw new HttpError(409, "People have registered: cancel the event instead, with a reason they will see");
  await setEventStatus(event.id, "draft");
  res.json({ message: "Back to a draft", ...(await eventPage(event.id)) });
}

// PUT /admin/events/:id/cancel { reason } — registrations stay, for the record; attendees see the reason
export async function cancelEvent(req, res) {
  const event = await loadManagedEvent(req);
  if (event.status === "cancelled") throw new HttpError(409, "This event is already cancelled");
  if (event.isPast) throw new HttpError(409, "This event is over");
  const reason = parseText(req.body.reason, "The reason", { min: 3, max: 500 });
  await setEventStatus(event.id, "cancelled", { cancelReason: reason });
  res.json({ message: "Event cancelled", ...(await eventPage(event.id)) });
}

// DELETE /admin/events/:id — drafts nobody ever registered for
export async function deleteEvent(req, res) {
  const event = await loadManagedEvent(req);
  if (event.status !== "draft") throw new HttpError(409, "Only a draft can be deleted: cancel a published event instead");
  if ((await countRegistrations(event.id, { nonCancelled: false })) > 0) throw new HttpError(409, "People have registered for this event: it cannot be deleted");
  await softDeleteEvent(event.id);
  res.json({ message: "Event deleted" });
}

// ── Ticket types ───────────────────────────────────────

function parseTicketForm(body, event, current) {
  const out = {};
  const take = (key, parse) => {
    if (!current || has(body, key)) out[key] = parse(body[key]);
  };
  take("name", (v) => parseText(v, "The ticket name", { min: 1, max: 100 }));
  take("description", (v) => parseOptionalText(v, "The description", 300));
  take("price", (v) => parseMoney(v, event.currency, "The price", { whole: WHOLE_CURRENCIES.has(event.currency) }));
  take("quantity", (v) => parseInteger(v, "The number of tickets", { min: 1, max: 1_000_000, fallback: null }));
  take("salesStartAt", (v) => parseDateTime(v, "Sales start"));
  take("salesEndAt", (v) => parseDateTime(v, "Sales end"));
  take("sortOrder", (v) => parseInteger(v, "The order", { min: 0, max: 1000, fallback: 0 }));
  take("isActive", (v) => parseFlag(v, true));
  const start = has(out, "salesStartAt") ? out.salesStartAt : current?.salesStartAt;
  const end = has(out, "salesEndAt") ? out.salesEndAt : current?.salesEndAt;
  if (start && end && end <= start) throw new HttpError(400, "Sales must end after they start");
  return out;
}

async function loadTicket(req, event) {
  const id = parseId(req.params.ticketId, "ticket id");
  const ticket = (await listTicketTypes(event.id)).find((t) => t.id === id);
  if (!ticket) throw new HttpError(404, "Ticket not found");
  return ticket;
}

/** A published event always keeps one ticket people can take. */
async function assertKeepsATicket(event, ticketId) {
  if (event.status !== "published") return;
  const others = (await listTicketTypes(event.id, { activeOnly: true })).filter((t) => t.id !== ticketId);
  if (!others.length) throw new HttpError(409, "A published event needs at least one ticket that is on");
}

// POST /admin/events/:id/tickets { name, description?, price, quantity?, salesStartAt?, salesEndAt?, sortOrder?, isActive? }
export async function addTicket(req, res) {
  const event = await loadManagedEvent(req);
  const fields = parseTicketForm(req.body, event, null);
  await createTicketType(event.id, fields);
  res.status(201).json({ message: "Ticket added", ...(await eventPage(event.id)) });
}

// PUT /admin/events/:id/tickets/:ticketId { the fields to change }
export async function updateTicket(req, res) {
  const event = await loadManagedEvent(req);
  const ticket = await loadTicket(req, event);
  const fields = parseTicketForm(req.body, event, ticket);
  if (fields.isActive === false) await assertKeepsATicket(event, ticket.id);
  await updateTicketType(ticket.id, fields);
  if (has(fields, "quantity")) await withTransaction((db) => fillFromWaitlist(db, event.id));
  res.json({ message: "Ticket saved", ...(await eventPage(event.id)) });
}

// DELETE /admin/events/:id/tickets/:ticketId — a ticket people hold is turned off instead
export async function removeTicket(req, res) {
  const event = await loadManagedEvent(req);
  const ticket = await loadTicket(req, event);
  if (ticket.registeredCount + ticket.waitlistCount > 0) throw new HttpError(409, "People hold this ticket: turn it off instead, to stop new registrations");
  await assertKeepsATicket(event, ticket.id);
  await deleteTicketType(ticket.id);
  res.json({ message: "Ticket removed", ...(await eventPage(event.id)) });
}

// ── Speakers ───────────────────────────────────────────

function parseSpeakerForm(body, current) {
  const out = {};
  const take = (key, parse) => {
    if (!current || has(body, key)) out[key] = parse(body[key]);
  };
  take("fullName", (v) => parseText(v, "The speaker's name", { min: 2, max: 160 }));
  take("jobTitle", (v) => parseOptionalText(v, "The job title", 160));
  take("organisation", (v) => parseOptionalText(v, "The organisation", 160));
  take("bio", (v) => parseOptionalText(v, "The bio", 2000));
  take("sortOrder", (v) => parseInteger(v, "The order", { min: 0, max: 1000, fallback: 0 }));
  return out;
}

async function loadSpeaker(req, event) {
  const id = parseId(req.params.speakerId, "speaker id");
  const speaker = (await listSpeakers(event.id)).find((s) => s.id === id);
  if (!speaker) throw new HttpError(404, "Speaker not found");
  return speaker;
}

// POST /admin/events/:id/speakers { fullName, jobTitle?, organisation?, bio?, photo?, sortOrder? }
export async function addSpeaker(req, res) {
  const event = await loadManagedEvent(req);
  const fields = parseSpeakerForm(req.body, null);
  await withTransaction(async (db) => {
    fields.photoUploadId = (await resolvePhoto(req.body.photo, null, db)) ?? null;
    await createSpeaker(event.id, fields, db);
  });
  res.status(201).json({ message: "Speaker added", ...(await eventPage(event.id)) });
}

// PUT /admin/events/:id/speakers/:speakerId
export async function editSpeaker(req, res) {
  const event = await loadManagedEvent(req);
  const speaker = await loadSpeaker(req, event);
  const fields = parseSpeakerForm(req.body, speaker);
  await withTransaction(async (db) => {
    const photo = await resolvePhoto(req.body.photo, speaker.photoUploadId, db);
    if (photo !== undefined) fields.photoUploadId = photo;
    await updateSpeaker(speaker.id, fields, db);
  });
  res.json({ message: "Speaker saved", ...(await eventPage(event.id)) });
}

// DELETE /admin/events/:id/speakers/:speakerId — also leaves the agenda sessions they were on
export async function removeSpeaker(req, res) {
  const event = await loadManagedEvent(req);
  const speaker = await loadSpeaker(req, event);
  await deleteSpeaker(speaker.id);
  res.json({ message: "Speaker removed", ...(await eventPage(event.id)) });
}

// ── Agenda ─────────────────────────────────────────────

async function parseSessionForm(body, event, current) {
  const out = {};
  const take = (key, parse) => {
    if (!current || has(body, key)) out[key] = parse(body[key]);
  };
  take("title", (v) => parseText(v, "The session title", { min: 2, max: 160 }));
  take("description", (v) => parseOptionalText(v, "The description", 2000));
  take("room", (v) => parseOptionalText(v, "The room", 100));
  take("startsAt", (v) => parseDateTime(v, "The start", { required: true }));
  take("endsAt", (v) => parseDateTime(v, "The end", { required: true }));
  take("capacity", (v) => parseInteger(v, "The room size", { min: 1, max: 1_000_000, fallback: null }));
  const startsAt = out.startsAt ?? current?.startsAt;
  const endsAt = out.endsAt ?? current?.endsAt;
  if (endsAt <= startsAt) throw new HttpError(400, "A session must end after it starts");
  if (startsAt < event.startsAt || endsAt > event.endsAt) throw new HttpError(400, "A session must fall within the event's times");
  let speakerIds;
  if (has(body, "speakerIds")) {
    speakerIds = parseIdList(body.speakerIds ?? [], "speakers");
    const ours = new Set((await listSpeakers(event.id)).map((s) => s.id));
    if (speakerIds.some((id) => !ours.has(id))) throw new HttpError(400, "Choose speakers of this event");
  }
  return { fields: out, speakerIds };
}

async function loadSession(req, event) {
  const id = parseId(req.params.sessionId, "session id");
  const session = (await listSessions(event.id)).find((s) => s.id === id);
  if (!session) throw new HttpError(404, "Session not found");
  return session;
}

// POST /admin/events/:id/sessions { title, description?, room?, startsAt, endsAt, capacity?, speakerIds? }
export async function addSession(req, res) {
  const event = await loadManagedEvent(req);
  const { fields, speakerIds } = await parseSessionForm(req.body, event, null);
  await withTransaction((db) => saveSession(event.id, null, fields, speakerIds, db));
  res.status(201).json({ message: "Session added to the agenda", ...(await eventPage(event.id)) });
}

// PUT /admin/events/:id/sessions/:sessionId
export async function editSession(req, res) {
  const event = await loadManagedEvent(req);
  const session = await loadSession(req, event);
  const { fields, speakerIds } = await parseSessionForm(req.body, event, session);
  await withTransaction((db) => saveSession(event.id, session.id, fields, speakerIds, db));
  res.json({ message: "Session saved", ...(await eventPage(event.id)) });
}

// DELETE /admin/events/:id/sessions/:sessionId
export async function removeSession(req, res) {
  const event = await loadManagedEvent(req);
  const session = await loadSession(req, event);
  await deleteSession(session.id);
  res.json({ message: "Session removed", ...(await eventPage(event.id)) });
}

// ── Door helpers ───────────────────────────────────────

// POST /admin/events/:id/helpers { email } — an existing account, who then checks people in at this event
export async function addEventHelper(req, res) {
  const event = await loadManagedEvent(req);
  const email = parseEmail(req.body.email);
  const account = await findUserByEmail(email);
  // the same answer for an unknown account and the hidden owner
  if (!account || (await isHiddenUser(account.id))) throw new HttpError(404, "No Gather account uses this email. Ask them to sign up first.");
  if (account.status !== "active") throw new HttpError(409, "This account is not active");
  if (account.id === event.organiserId) throw new HttpError(409, "The organiser checks people in already");
  if (!(await getUserAccess(account.id)).permissions.includes(P.HELP_AT_EVENTS)) throw new HttpError(409, "This account cannot help at events");
  await addHelper(event.id, account.id, req.user.id);
  res.status(201).json({ message: "Helper added", ...(await eventPage(event.id)) });
}

// DELETE /admin/events/:id/helpers/:userId
export async function removeEventHelper(req, res) {
  const event = await loadManagedEvent(req);
  if (!(await removeHelper(event.id, parseId(req.params.userId, "helper")))) throw new HttpError(404, "Helper not found");
  res.json({ message: "Helper removed", ...(await eventPage(event.id)) });
}

// ── Registrations ──────────────────────────────────────

// GET /admin/events/:id/registrations?status=&payment=&checkedIn=true|false&ticketTypeId=&search=&page=&limit=
export async function getRegistrations(req, res) {
  const event = await loadManagedEvent(req);
  const checkedIn = req.query.checkedIn === undefined ? undefined : parseFlag(req.query.checkedIn);
  const result = await listRegistrations(event.id, {
    status: oneOf(req.query.status, ["registered", "waitlisted", "cancelled"], "status"),
    payment: oneOf(req.query.payment, PAYMENT_STATUSES, "payment"),
    checkedIn,
    ticketTypeId: req.query.ticketTypeId ? parseId(req.query.ticketTypeId, "ticket") : undefined,
    search: parseSearch(req.query.search),
    ...parsePaging(req.query, { defaultLimit: 50 }),
  });
  res.json({ ...result, counts: await registrationCounts(event.id) });
}

async function loadRegistration(req, event) {
  const registration = await findRegistration(parseId(req.params.registrationId, "registration id"));
  if (!registration || registration.eventId !== event.id) throw new HttpError(404, "Registration not found");
  return registration;
}

// PUT /admin/events/:id/registrations/:registrationId/payment { status: paid | unpaid | refunded, note? }
// Until online payments come, the organiser marks what was paid (cash, mobile money…).
export async function markPayment(req, res) {
  const event = await loadManagedEvent(req);
  const registration = await loadRegistration(req, event);
  if (registration.price === 0) throw new HttpError(409, "This ticket is free");
  const status = oneOf(req.body.status, ["paid", "unpaid", "refunded"], "payment status");
  if (!status) throw new HttpError(400, "Choose paid, unpaid or refunded");
  await setPayment(registration.id, { status, note: parseOptionalText(req.body.note, "The note", 255) });
  res.json({ message: "Payment saved", registration: await findRegistration(registration.id) });
}

// PUT /admin/events/:id/registrations/:registrationId/cancel — the place goes to the waiting list
export async function cancelAttendee(req, res) {
  const event = await loadManagedEvent(req);
  const registration = await loadRegistration(req, event);
  const moved = await withTransaction((db) => cancelRegistration(db, registration.id, { by: req.user.id, byOrganiser: true }));
  res.json({ message: moved.length ? `Registration cancelled; ${moved.length} moved up from the waiting list` : "Registration cancelled", registration: await findRegistration(registration.id) });
}
