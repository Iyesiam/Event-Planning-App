import { P } from "../config/permissions.js";
import { findEvent, isHelper } from "../db/events.js";
import { HttpError } from "../utils/http.js";
import { parseId } from "../utils/validate.js";

// Who may do what with one event:
//  - manage_events (admins): every event;
//  - run_events (organisers): the events they created;
//  - help_at_events: check-in only, at the events an organiser added them to.
// Someone without a right to an event is told it does not exist.

const holds = (user, name) => user.permissions.includes(name);

export const seesAllEvents = (user) => holds(user, P.MANAGE_EVENTS);

export function canManageEvent(user, event) {
  return seesAllEvents(user) || (holds(user, P.RUN_EVENTS) && event.organiserId === user.id);
}

export async function canCheckInAt(user, event) {
  return canManageEvent(user, event) || (holds(user, P.HELP_AT_EVENTS) && (await isHelper(event.id, user.id)));
}

/** The event named by :id (or `param`), if the caller manages it. */
export async function loadManagedEvent(req, param = "id") {
  const event = await findEvent(parseId(req.params[param], "event id"));
  if (!event || !canManageEvent(req.user, event)) throw new HttpError(404, "Event not found");
  return event;
}

/** The event named by :eventId, if the caller may check people in there. */
export async function loadCheckInEvent(req) {
  const event = await findEvent(parseId(req.params.eventId, "event id"));
  if (!event || !(await canCheckInAt(req.user, event))) throw new HttpError(404, "Event not found");
  return event;
}
