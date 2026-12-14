import express from "express";
import * as ev from "../controllers/eventsController.js";
import { authenticate, requireAnyPermission, requirePermission } from "../middleware/authMiddleware.js";
import { P } from "../config/permissions.js";
import { asyncHandler } from "../utils/http.js";

// Mounted at /admin/events. Organisers (run_events) reach their own events,
// admins (manage_events) every event: the handlers check which (services/eventAccess.js).
const router = express.Router();
router.use(authenticate);

const either = requireAnyPermission(P.RUN_EVENTS, P.MANAGE_EVENTS);

router.get("/", either, asyncHandler(ev.getEvents));
router.post("/", requirePermission(P.RUN_EVENTS), asyncHandler(ev.createEvent));
router.get("/:id", either, asyncHandler(ev.getEvent));
router.put("/:id", either, asyncHandler(ev.updateEvent));
router.put("/:id/publish", either, asyncHandler(ev.publishEvent));
router.put("/:id/unpublish", either, asyncHandler(ev.unpublishEvent));
router.put("/:id/cancel", either, asyncHandler(ev.cancelEvent));
router.delete("/:id", either, asyncHandler(ev.deleteEvent));

router.post("/:id/tickets", either, asyncHandler(ev.addTicket));
router.put("/:id/tickets/:ticketId", either, asyncHandler(ev.updateTicket));
router.delete("/:id/tickets/:ticketId", either, asyncHandler(ev.removeTicket));

router.post("/:id/speakers", either, asyncHandler(ev.addSpeaker));
router.put("/:id/speakers/:speakerId", either, asyncHandler(ev.editSpeaker));
router.delete("/:id/speakers/:speakerId", either, asyncHandler(ev.removeSpeaker));

router.post("/:id/sessions", either, asyncHandler(ev.addSession));
router.put("/:id/sessions/:sessionId", either, asyncHandler(ev.editSession));
router.delete("/:id/sessions/:sessionId", either, asyncHandler(ev.removeSession));

router.post("/:id/helpers", either, asyncHandler(ev.addEventHelper));
router.delete("/:id/helpers/:userId", either, asyncHandler(ev.removeEventHelper));

router.get("/:id/registrations", either, asyncHandler(ev.getRegistrations));
router.put("/:id/registrations/:registrationId/payment", either, asyncHandler(ev.markPayment));
router.put("/:id/registrations/:registrationId/cancel", either, asyncHandler(ev.cancelAttendee));

export default router;
