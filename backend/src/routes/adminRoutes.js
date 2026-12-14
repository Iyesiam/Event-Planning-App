import express from "express";
import * as admin from "../controllers/adminController.js";
import { getOverview } from "../controllers/overviewController.js";
import { authenticate, requirePermission } from "../middleware/authMiddleware.js";
import { P } from "../config/permissions.js";
import { asyncHandler } from "../utils/http.js";

// Mounted at /admin. Every route names the permission it needs; test/rbac.test.js fails if one does not.
const router = express.Router();
router.use(authenticate);

// ── Users ──────────────────────────────────────────────
router.get("/users", requirePermission(P.VIEW_USERS), asyncHandler(admin.getUsers));
router.get("/users/:id", requirePermission(P.VIEW_USERS), asyncHandler(admin.getUser));
router.post("/users", requirePermission(P.MANAGE_USERS), asyncHandler(admin.createUserWithRoles));
router.put("/users/:id", requirePermission(P.MANAGE_USERS), asyncHandler(admin.updateUser));
router.put("/users/:id/activate", requirePermission(P.MANAGE_USERS), asyncHandler(admin.activateUser));
router.put("/users/:id/suspend", requirePermission(P.MANAGE_USERS), asyncHandler(admin.suspendUser));
router.put("/users/:id/restore", requirePermission(P.MANAGE_USERS), asyncHandler(admin.restoreDeletedUser));
router.delete("/users/:id", requirePermission(P.MANAGE_USERS), asyncHandler(admin.deleteUser));

// ── Roles ──────────────────────────────────────────────
router.get("/roles", requirePermission(P.VIEW_ROLES), asyncHandler(admin.getRoles));
router.get("/roles/:id", requirePermission(P.VIEW_ROLES), asyncHandler(admin.getRole));
router.post("/roles", requirePermission(P.MANAGE_ROLES), asyncHandler(admin.createRoleController));
router.put("/roles/:id", requirePermission(P.MANAGE_ROLES), asyncHandler(admin.updateRoleController));
router.put("/roles/:id/activate", requirePermission(P.MANAGE_ROLES), asyncHandler(admin.activateRole));
router.put("/roles/:id/deactivate", requirePermission(P.MANAGE_ROLES), asyncHandler(admin.deactivateRole));
router.put("/roles/:id/restore", requirePermission(P.MANAGE_ROLES), asyncHandler(admin.restoreRoleController));
router.delete("/roles/:id", requirePermission(P.MANAGE_ROLES), asyncHandler(admin.deleteRoleController));
router.get("/roles/:id/permissions", requirePermission(P.VIEW_ROLES), asyncHandler(admin.getRolePermissionsController));
router.put("/roles/:id/permissions", requirePermission(P.MANAGE_ROLES), asyncHandler(admin.setRolePermissionsController));

// ── Permissions (read-only) ────────────────────────────
router.get("/permissions", requirePermission(P.VIEW_ROLES), asyncHandler(admin.getPermissions));

// ── Dashboard and audit log ────────────────────────────
router.get("/overview", requirePermission(P.VIEW_STATISTICS), asyncHandler(getOverview));
router.get("/audit", requirePermission(P.VIEW_AUDIT_LOGS), asyncHandler(admin.getAudit));

export default router;
