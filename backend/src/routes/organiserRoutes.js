import express from "express";
import * as org from "../controllers/organisersController.js";
import { authenticate, requirePermission } from "../middleware/authMiddleware.js";
import { P } from "../config/permissions.js";
import { asyncHandler } from "../utils/http.js";

// Mounted at /admin/organisers: the admins review applications
const router = express.Router();
router.use(authenticate);

router.get("/", requirePermission(P.REVIEW_ORGANISERS), asyncHandler(org.getOrganisers));
router.get("/:id", requirePermission(P.REVIEW_ORGANISERS), asyncHandler(org.getOrganiser));
router.put("/:id/approve", requirePermission(P.REVIEW_ORGANISERS), asyncHandler(org.approve));
router.put("/:id/reject", requirePermission(P.REVIEW_ORGANISERS), asyncHandler(org.reject));
router.put("/:id/suspend", requirePermission(P.REVIEW_ORGANISERS), asyncHandler(org.suspend));
router.put("/:id/reinstate", requirePermission(P.REVIEW_ORGANISERS), asyncHandler(org.reinstate));

export default router;
