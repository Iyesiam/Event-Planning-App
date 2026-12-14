import express from "express";
import rateLimit from "express-rate-limit";
import { changePassword, login, logout, me, register, setupStatus, updateProfile } from "../controllers/authController.js";
import { env } from "../config/env.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { asyncHandler } from "../utils/http.js";

const router = express.Router();

// Slows down password guessing and mass sign-ups
const credentialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.authRateLimit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again in a few minutes." },
});

// The only public routes in the API
router.get("/setup-status", asyncHandler(setupStatus));
router.post("/register", credentialLimiter, asyncHandler(register));
router.post("/login", credentialLimiter, asyncHandler(login));

router.get("/me", authenticate, asyncHandler(me));
router.post("/logout", authenticate, asyncHandler(logout));
router.post("/change-password", authenticate, credentialLimiter, asyncHandler(changePassword));
router.put("/profile", authenticate, asyncHandler(updateProfile));

export default router;
