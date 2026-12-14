import express from "express";
import * as cat from "../controllers/categoriesController.js";
import { authenticate, requirePermission } from "../middleware/authMiddleware.js";
import { P } from "../config/permissions.js";
import { asyncHandler } from "../utils/http.js";

// Mounted at /admin/categories (organisers read the active ones from /public/categories)
const router = express.Router();
router.use(authenticate);

router.get("/", requirePermission(P.MANAGE_CATEGORIES), asyncHandler(cat.getCategories));
router.post("/", requirePermission(P.MANAGE_CATEGORIES), asyncHandler(cat.addCategory));
router.put("/:id", requirePermission(P.MANAGE_CATEGORIES), asyncHandler(cat.editCategory));
router.delete("/:id", requirePermission(P.MANAGE_CATEGORIES), asyncHandler(cat.removeCategory));

export default router;
