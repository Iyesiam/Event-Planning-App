import express from "express";
import * as door from "../controllers/checkinController.js";
import { authenticate, requireAnyPermission } from "../middleware/authMiddleware.js";
import { P } from "../config/permissions.js";
import { asyncHandler } from "../utils/http.js";

// Mounted at /admin/checkin: the door. Organisers, admins, and the helpers
// added to an event; the handlers check the event is theirs.
const router = express.Router();
router.use(authenticate);

const door_ = requireAnyPermission(P.RUN_EVENTS, P.MANAGE_EVENTS, P.HELP_AT_EVENTS);

router.get("/events", door_, asyncHandler(door.getEvents));
router.get("/:eventId", door_, asyncHandler(door.getSummary));
router.get("/:eventId/people", door_, asyncHandler(door.findPeople));
router.post("/:eventId", door_, asyncHandler(door.admit));
router.put("/:eventId/registrations/:registrationId/undo", door_, asyncHandler(door.undo));
router.post("/:eventId/sessions/:sessionId", door_, asyncHandler(door.admitToSession));

export default router;
