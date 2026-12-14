import { P } from "../config/permissions.js";
import { listEvents, listSessions } from "../db/events.js";
import { withTransaction } from "../db/pool.js";
import { TICKET_KEY_RE, checkIn, checkInSession, checkInSummary, listRegistrations, undoCheckIn } from "../db/registrations.js";
import { canManageEvent, loadCheckInEvent, seesAllEvents } from "../services/eventAccess.js";
import { HttpError } from "../utils/http.js";
import { parseFlag, parseId, parsePaging, parseSearch } from "../utils/validate.js";

// Mounted at /admin/checkin: the door. The organiser, the admins and the
// helpers an organiser added to an event scan tickets (or find people by name)
// and let them in, at the event and at each agenda session.

/** What was scanned or picked: { ticketKey } or { registrationId }. */
function parseTarget(body) {
  if (body.ticketKey !== undefined && body.ticketKey !== null && body.ticketKey !== "") {
    const ticketKey = String(body.ticketKey).trim();
    if (!TICKET_KEY_RE.test(ticketKey)) throw new HttpError(404, "This code is not a Gather ticket");
    return { ticketKey };
  }
  return { registrationId: parseId(body.registrationId, "registration") };
}

function assertOpen(event) {
  if (event.status !== "published") throw new HttpError(409, event.status === "cancelled" ? "This event is cancelled" : "This event is not published yet");
}

// GET /admin/checkin/events — the events the caller can check people in at, that have not finished
export async function getEvents(req, res) {
  const all = seesAllEvents(req.user) && req.query.scope !== "mine";
  const result = await listEvents({
    scope: "manage",
    organiserId: all ? undefined : req.user.id,
    helperId: all || !req.user.permissions.includes(P.HELP_AT_EVENTS) ? undefined : req.user.id,
    status: "published",
    when: "upcoming",
    ...parsePaging(req.query),
  });
  res.json(result);
}

// GET /admin/checkin/:eventId — the door's live picture: counts, latest arrivals, sessions
export async function getSummary(req, res) {
  const event = await loadCheckInEvent(req);
  const [summary, sessions] = await Promise.all([checkInSummary(event.id), listSessions(event.id)]);
  res.json({ event, ...summary, sessions, canMarkPaid: canManageEvent(req.user, event) });
}

// GET /admin/checkin/:eventId/people?search= — find someone by name or email (no QR code with them)
export async function findPeople(req, res) {
  const event = await loadCheckInEvent(req);
  const search = parseSearch(req.query.search);
  const result = await listRegistrations(event.id, { search, status: search ? undefined : "registered", ...parsePaging(req.query, { defaultLimit: 20 }) });
  res.json(result);
}

// POST /admin/checkin/:eventId { ticketKey | registrationId, markPaid? }
// → { registration, alreadyCheckedIn }; refusals carry a code: CANCELLED, WAITLISTED, UNPAID
export async function admit(req, res) {
  const event = await loadCheckInEvent(req);
  assertOpen(event);
  const markPaid = parseFlag(req.body.markPaid, false);
  // money is the organiser's: a helper sends unpaid tickets to them
  if (markPaid && !canManageEvent(req.user, event)) throw new HttpError(403, "Only the organiser can take payment at the door");
  const result = await withTransaction((db) => checkIn(db, event.id, { ...parseTarget(req.body), markPaid, by: req.user.id }));
  res.json({ message: result.alreadyCheckedIn ? `${result.registration.attendeeName} is already in` : `Welcome, ${result.registration.attendeeName}`, ...result });
}

// PUT /admin/checkin/:eventId/registrations/:registrationId/undo — a mistaken check-in
export async function undo(req, res) {
  const event = await loadCheckInEvent(req);
  const registration = await withTransaction((db) => undoCheckIn(db, event.id, parseId(req.params.registrationId, "registration")));
  res.json({ message: "Check-in undone", registration });
}

// POST /admin/checkin/:eventId/sessions/:sessionId { ticketKey | registrationId }
export async function admitToSession(req, res) {
  const event = await loadCheckInEvent(req);
  assertOpen(event);
  const sessionId = parseId(req.params.sessionId, "session");
  if (!(await listSessions(event.id)).some((s) => s.id === sessionId)) throw new HttpError(404, "Session not found");
  const result = await withTransaction((db) => checkInSession(db, event.id, sessionId, { ...parseTarget(req.body), by: req.user.id }));
  res.json({ message: result.alreadyCheckedIn ? `${result.registration.attendeeName} is already in this session` : `${result.registration.attendeeName} is in`, ...result });
}
