import { findEvent } from "../db/events.js";
import { withTransaction } from "../db/pool.js";
import { cancelRegistration, findRegistration, register, registrationsOf } from "../db/registrations.js";
import { HttpError } from "../utils/http.js";
import { oneOf, parseId } from "../utils/validate.js";

// Mounted at /me: a signed-in person's own registrations (their tickets).

// GET /me/registrations?when=upcoming|past|all
export async function myRegistrations(req, res) {
  const when = oneOf(req.query.when, ["upcoming", "past", "all"], "time", "all");
  res.json({ registrations: await registrationsOf(req.user.id, { when }) });
}

// POST /me/registrations { eventId, ticketTypeId? } — a place, or the waiting list when full
export async function registerForEvent(req, res) {
  const eventId = parseId(req.body.eventId, "event");
  const ticketTypeId = req.body.ticketTypeId ? parseId(req.body.ticketTypeId, "ticket") : undefined;
  const id = await withTransaction((db) => register(db, { eventId, ticketTypeId, user: req.user }));
  const registration = (await registrationsOf(req.user.id)).find((r) => r.id === id);
  const message =
    registration.status === "waitlisted"
      ? "The event is full: you are on the waiting list, and get a place as soon as one frees up"
      : registration.paymentStatus === "unpaid"
        ? "You have a place. Pay the organiser to confirm it; your ticket is ready."
        : "You are registered. Your ticket is ready.";
  res.status(201).json({ message, registration });
}

// PUT /me/registrations/:id/cancel — until the event starts
export async function cancelMine(req, res) {
  const registration = await findRegistration(parseId(req.params.id, "registration"));
  if (!registration || registration.userId !== req.user.id) throw new HttpError(404, "Registration not found");
  if (!(await findEvent(registration.eventId))) throw new HttpError(404, "Registration not found");
  await withTransaction((db) => cancelRegistration(db, registration.id, { by: req.user.id }));
  res.json({ message: "Registration cancelled", registration: (await registrationsOf(req.user.id)).find((r) => r.id === registration.id) });
}
