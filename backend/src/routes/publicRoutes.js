import express from "express";
import * as pub from "../controllers/publicController.js";
import { identifyIfSignedIn } from "../middleware/authMiddleware.js";
import { asyncHandler } from "../utils/http.js";

// Mounted at /public: the published events, with or without an account
const router = express.Router();

router.get("/currencies", asyncHandler(pub.currencies));
router.get("/categories", asyncHandler(pub.categories));
router.get("/highlights", asyncHandler(pub.highlights));
router.get("/events", asyncHandler(pub.events));
// someone signed in sees their own registration there too (and an organiser their draft)
router.get("/events/:slug", identifyIfSignedIn, asyncHandler(pub.event));

export default router;
