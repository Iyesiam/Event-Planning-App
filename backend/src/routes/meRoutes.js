import express from "express";
import rateLimit from "express-rate-limit";
import * as me from "../controllers/meController.js";
import * as org from "../controllers/organisersController.js";
import { env } from "../config/env.js";
import { authenticate, requirePermission } from "../middleware/authMiddleware.js";
import { P } from "../config/permissions.js";
import { asyncHandler } from "../utils/http.js";

// Mounted at /me: a signed-in person's own tickets and organiser application
const router = express.Router();
router.use(authenticate);

const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.registrationRateLimit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many registrations from your connection. Try again in an hour." },
});

router.get("/registrations", requirePermission(P.ATTEND_EVENTS), asyncHandler(me.myRegistrations));
router.post("/registrations", registrationLimiter, requirePermission(P.ATTEND_EVENTS), asyncHandler(me.registerForEvent));
router.put("/registrations/:id/cancel", requirePermission(P.ATTEND_EVENTS), asyncHandler(me.cancelMine));

router.get("/organiser", requirePermission(P.ATTEND_EVENTS), asyncHandler(org.myApplication));
router.put("/organiser", requirePermission(P.ATTEND_EVENTS), asyncHandler(org.saveMyApplication));

export default router;
