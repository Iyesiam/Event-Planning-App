import bcrypt from "bcryptjs";
import { CUSTOM_ROLE_TIERS, ROLE, TIER, TIER_RANK, permissionFitsTier, staffPermissions } from "../config/permissions.js";
import { withTransaction } from "../db/pool.js";
import {
  attachRoles,
  createUser,
  findUserById,
  listUsers,
  restoreUser,
  setUserRoles,
  softDeleteUser,
  updateUserFields,
} from "../db/users.js";
import {
  countExistingRoles,
  countRoleAssignments,
  createRole,
  findPermissionsByIds,
  findRoleById,
  findRoleByName,
  getPermissionNamesForRoles,
  getRolePermissions,
  listPermissions,
  listRoles,
  restoreRole,
  setRoleActive,
  setRolePermissions,
  softDeleteRole,
  updateRole,
} from "../db/roles.js";
import { revokeUserSessions } from "../db/sessions.js";
import { listAudit } from "../db/audit.js";
import { isHiddenUser } from "../db/visibility.js";
import { resolveAccess } from "../middleware/authMiddleware.js";
import { HttpError } from "../utils/http.js";
import {
  USER_STATUSES,
  parseEmail,
  parseId,
  parseIdList,
  parseName,
  parsePaging,
  parsePassword,
  parsePhone,
  parseSearch,
} from "../utils/validate.js";

// ── Escalation guards ──────────────────────────────────
// Two rules, both must hold:
//  1. Tiers: you only act on accounts and roles of a lower tier than yours,
//     and only grant roles of a lower tier. The super admin makes admins,
//     admins make agents and customers; nobody acts on a peer.
//  2. Permissions: nobody hands out, or acts on a holder of, staff
//     permissions they do not hold themselves (self-service "own"
//     permissions are exempt, which is what lets staff manage customers).

const rank = (tier) => TIER_RANK[tier] ?? 0;
const TIER_NAMES = { [TIER.SUPER]: "the super admin", [TIER.ADMIN]: "admins", [TIER.AGENT]: "agents", [TIER.CUSTOMER]: "customers" };

export function lacks(actor, permissionNames) {
  return staffPermissions(permissionNames).filter((name) => !actor.permissions.includes(name));
}

export async function assertCanGrantRoles(actor, roleIds) {
  if ((await countExistingRoles(roleIds)) !== roleIds.length) {
    throw new HttpError(400, "One or more roles do not exist");
  }
  const roles = await Promise.all(roleIds.map((id) => findRoleById(id)));
  const tooHigh = roles.find((r) => rank(r.tier) >= rank(actor.tier));
  if (tooHigh) {
    throw new HttpError(
      403,
      tooHigh.tier === TIER.ADMIN ? "Only the super admin can make someone an admin" : `You cannot give the ${tooHigh.name} role: it is not below your level`,
    );
  }
  if (lacks(actor, await getPermissionNamesForRoles(roleIds)).length > 0) {
    throw new HttpError(403, "You cannot assign a role that grants more access than you have");
  }
}

export async function assertCanManageUser(actor, userId) {
  // your own details are yours to edit (your own roles and status are guarded by assertNotSelf)
  if (actor.id === userId) return;
  const access = await resolveAccess(userId);
  if (rank(access.tier) >= rank(actor.tier)) {
    throw new HttpError(403, `Accounts of ${TIER_NAMES[access.tier]} are managed from a higher level`);
  }
  if (lacks(actor, access.permissions).length > 0) {
    throw new HttpError(403, "You cannot manage a user who has more access than you");
  }
}

/** Roles of your tier or above are not yours to change. */
function assertRoleBelow(actor, role) {
  if (rank(role.tier) >= rank(actor.tier)) {
    throw new HttpError(403, "This role is at or above your level: you cannot change it");
  }
}

export function assertNotSelf(actor, userId, action) {
  if (actor.id === userId) throw new HttpError(400, `You cannot ${action} your own account`);
}

async function loadUser(req, { deleted = false } = {}) {
  const userId = parseId(req.params.id, "user id");
  // the super admin is not managed from the users pages, except by themselves
  if (userId !== req.user.id && (await isHiddenUser(userId))) throw new HttpError(404, "User not found");
  const user = await findUserById(userId, { includeDeleted: deleted });
  if (!user || !!user.deletedAt !== deleted) throw new HttpError(404, "User not found");
  return user;
}

async function userWithRoles(userId) {
  const user = await findUserById(userId, { includeDeleted: true });
  return (await attachRoles([user]))[0];
}

// ── Users ──────────────────────────────────────────────

// GET /admin/users?search=&status=&roleId=&deleted=true&sort=&order=&page=&limit=
export async function getUsers(req, res) {
  const { status, deleted, sort, order } = req.query;
  if (status && !USER_STATUSES.includes(status)) throw new HttpError(400, "Invalid status");
  const roleId = req.query.roleId ? parseId(req.query.roleId, "role id") : undefined;

  res.json(
    await listUsers({
      search: parseSearch(req.query.search),
      status,
      roleId,
      deleted: deleted === "true",
      sort,
      order,
      ...parsePaging(req.query),
    }),
  );
}

// GET /admin/users/:id — includes the permissions the user's roles add up to
export async function getUser(req, res) {
  const user = await loadUser(req);
  const access = await resolveAccess(user.id);
  res.json({ user: { ...(await userWithRoles(user.id)), permissions: access.permissions } });
}

// POST /admin/users { email, password, fullName, phone?, roleIds }
export async function createUserWithRoles(req, res) {
  const email = parseEmail(req.body.email);
  const password = parsePassword(req.body.password);
  const fullName = parseName(req.body.fullName);
  const phone = parsePhone(req.body.phone);
  const roleIds = parseIdList(req.body.roleIds ?? [], "roleIds");
  if (roleIds.length === 0) throw new HttpError(400, "Choose at least one role");

  await assertCanGrantRoles(req.user, roleIds);

  const passwordHash = await bcrypt.hash(password, 10);
  const userId = await withTransaction(async (db) => {
    const id = await createUser({ email, phone, passwordHash, fullName }, db);
    await setUserRoles(id, roleIds, db);
    return id;
  });

  res.status(201).json({ message: "Account created", user: await userWithRoles(userId) });
}

// PUT /admin/users/:id — only the fields present in the body are changed
export async function updateUser(req, res) {
  const user = await loadUser(req);
  await assertCanManageUser(req.user, user.id);

  const fields = {};
  if (req.body.email !== undefined) fields.email = parseEmail(req.body.email);
  if (req.body.fullName !== undefined) fields.fullName = parseName(req.body.fullName);
  if (req.body.phone !== undefined) fields.phone = parsePhone(req.body.phone);
  if (req.body.password) fields.passwordHash = await bcrypt.hash(parsePassword(req.body.password), 10);

  let roleIds;
  if (req.body.roleIds !== undefined) {
    roleIds = parseIdList(req.body.roleIds, "roleIds");
    assertNotSelf(req.user, user.id, "change the roles of");
    if (roleIds.length === 0) throw new HttpError(400, "Choose at least one role");
    await assertCanGrantRoles(req.user, roleIds);
  }

  await withTransaction(async (db) => {
    await updateUserFields(user.id, fields, db);
    if (roleIds) await setUserRoles(user.id, roleIds, db);
    // A password reset by an admin signs the user out everywhere
    if (fields.passwordHash) await revokeUserSessions(user.id, {}, db);
  });

  res.json({ message: "Account saved", user: await userWithRoles(user.id) });
}

// PUT /admin/users/:id/activate
export async function activateUser(req, res) {
  const user = await loadUser(req);
  assertNotSelf(req.user, user.id, "activate");
  await assertCanManageUser(req.user, user.id);
  if ((await userWithRoles(user.id)).roles.length === 0) {
    throw new HttpError(400, "Give this account a role before activating it");
  }
  await updateUserFields(user.id, { status: "active" });
  res.json({ message: "Account activated", user: await userWithRoles(user.id) });
}

// PUT /admin/users/:id/suspend — signs them out everywhere
export async function suspendUser(req, res) {
  const user = await loadUser(req);
  assertNotSelf(req.user, user.id, "deactivate");
  await assertCanManageUser(req.user, user.id);

  await withTransaction(async (db) => {
    await updateUserFields(user.id, { status: "suspended" }, db);
    await revokeUserSessions(user.id, {}, db);
  });
  res.json({ message: "Account deactivated" });
}

// DELETE /admin/users/:id — soft delete
export async function deleteUser(req, res) {
  const user = await loadUser(req);
  assertNotSelf(req.user, user.id, "delete");
  await assertCanManageUser(req.user, user.id);

  await withTransaction(async (db) => {
    await softDeleteUser(user.id, db);
    await revokeUserSessions(user.id, {}, db);
  });
  res.json({ message: "Account deleted" });
}

// PUT /admin/users/:id/restore
export async function restoreDeletedUser(req, res) {
  const user = await loadUser(req, { deleted: true });
  await assertCanManageUser(req.user, user.id);

  await restoreUser(user.id);
  res.json({ message: "Account restored" });
}

// ── Roles ──────────────────────────────────────────────

async function loadRole(req, { deleted = false } = {}) {
  const role = await findRoleById(parseId(req.params.id, "role id"), { includeDeleted: deleted });
  if (!role || !!role.deletedAt !== deleted) throw new HttpError(404, "Role not found");
  if (role.tier === TIER.SUPER && req.user.tier !== TIER.SUPER) throw new HttpError(404, "Role not found");
  return role;
}

function parseRoleBody(body) {
  const name = String(body.name ?? "").trim().toLowerCase().replace(/\s+/g, "_");
  if (!/^[a-z][a-z0-9_]{1,99}$/.test(name)) {
    throw new HttpError(400, "Role name must start with a letter and use only letters, digits and underscores");
  }
  const description = String(body.description ?? "").trim().slice(0, 255) || null;
  return { name, description };
}

/** A custom role's tier: admin or agent, and below the actor's own. */
function parseRoleTier(actor, value) {
  const tier = value ?? TIER.AGENT;
  if (!CUSTOM_ROLE_TIERS.includes(tier)) throw new HttpError(400, 'A role\'s level must be "admin" or "agent"');
  if (rank(tier) >= rank(actor.tier)) throw new HttpError(403, "You can only create roles below your own level");
  return tier;
}

/**
 * Validates the ids, checks each permission belongs to the role's tier and
 * that the actor holds every staff permission being granted.
 */
async function resolveGrantablePermissions(actor, rawIds, tier) {
  const permissionIds = parseIdList(rawIds, "permissionIds");
  const permissions = await findPermissionsByIds(permissionIds);
  if (permissions.length !== permissionIds.length) {
    throw new HttpError(400, "One or more permissions do not exist");
  }
  const misfit = permissions.filter((p) => !permissionFitsTier(p.name, tier));
  if (misfit.length > 0) {
    throw new HttpError(400, `Not for this role's level: ${misfit.map((p) => p.name).join(", ")}`);
  }
  if (lacks(actor, permissions.map((p) => p.name)).length > 0) {
    throw new HttpError(403, "You cannot grant a permission you do not hold");
  }
  return permissionIds;
}

// GET /admin/roles?deleted=true — each role carries permissionIds and userCount
export async function getRoles(req, res) {
  const roles = await listRoles({ deleted: req.query.deleted === "true" });
  // the super admin role is as invisible as the super admin
  res.json({ roles: req.user.tier === TIER.SUPER ? roles : roles.filter((r) => r.tier !== TIER.SUPER) });
}

// GET /admin/roles/:id
export async function getRole(req, res) {
  const role = await loadRole(req);
  res.json({ role, permissions: await getRolePermissions(role.id) });
}

// POST /admin/roles { name, description?, tier, permissionIds }
export async function createRoleController(req, res) {
  const { name, description } = parseRoleBody(req.body);
  const tier = parseRoleTier(req.user, req.body.tier);
  const permissionIds = await resolveGrantablePermissions(req.user, req.body.permissionIds ?? [], tier);

  const taken = await findRoleByName(name);
  if (taken) {
    throw new HttpError(409, taken.deletedAt ? "A deleted role already uses this name. Restore it instead." : "Role name already exists");
  }

  const roleId = await withTransaction(async (db) => {
    const id = await createRole({ name, description, tier }, db);
    await setRolePermissions(id, permissionIds, db);
    return id;
  });

  res.status(201).json({ message: "Role created", role: await findRoleById(roleId) });
}

// PUT /admin/roles/:id — system roles keep their name
export async function updateRoleController(req, res) {
  const role = await loadRole(req);
  assertRoleBelow(req.user, role);
  const { name, description } = parseRoleBody(req.body);
  if (role.isSystem && name !== role.name) throw new HttpError(409, "System roles cannot be renamed");

  await updateRole(role.id, { name, description });
  res.json({ message: "Role saved", role: await findRoleById(role.id) });
}

// System roles keep Servia usable, so they cannot be switched off or deleted
function assertCustomRole(role, action) {
  if (role.isSystem) throw new HttpError(409, `System roles cannot be ${action}`);
}

// PUT /admin/roles/:id/activate
export async function activateRole(req, res) {
  const role = await loadRole(req);
  assertRoleBelow(req.user, role);
  await setRoleActive(role.id, true);
  res.json({ message: "Role activated" });
}

// PUT /admin/roles/:id/deactivate — the role stays assigned but grants nothing
export async function deactivateRole(req, res) {
  const role = await loadRole(req);
  assertRoleBelow(req.user, role);
  assertCustomRole(role, "deactivated");
  await setRoleActive(role.id, false);
  res.json({ message: "Role deactivated" });
}

// DELETE /admin/roles/:id — soft delete
export async function deleteRoleController(req, res) {
  const role = await loadRole(req);
  assertRoleBelow(req.user, role);
  assertCustomRole(role, "deleted");

  const assignments = await countRoleAssignments(role.id);
  if (assignments > 0) throw new HttpError(409, `This role is still given to ${assignments} account(s). Take it off them first.`);

  await softDeleteRole(role.id);
  res.json({ message: "Role deleted" });
}

// PUT /admin/roles/:id/restore
export async function restoreRoleController(req, res) {
  const role = await loadRole(req, { deleted: true });
  assertRoleBelow(req.user, role);
  await restoreRole(role.id);
  res.json({ message: "Role restored" });
}

// GET /admin/roles/:id/permissions
export async function getRolePermissionsController(req, res) {
  const role = await loadRole(req);
  res.json({ roleId: role.id, permissions: await getRolePermissions(role.id) });
}

// PUT /admin/roles/:id/permissions { permissionIds } — replaces the role's permission set
export async function setRolePermissionsController(req, res) {
  const role = await loadRole(req);
  if (role.name === ROLE.SUPER_ADMIN) throw new HttpError(409, "super_admin always holds every permission");
  assertRoleBelow(req.user, role);
  const permissionIds = await resolveGrantablePermissions(req.user, req.body.permissionIds, role.tier);

  await withTransaction((db) => setRolePermissions(role.id, permissionIds, db));
  res.json({ message: "Permissions saved" });
}

// ── Permissions (read-only: the catalog is defined in code) ──

// GET /admin/permissions
export async function getPermissions(req, res) {
  res.json({ permissions: await listPermissions() });
}

// ── Audit log ──────────────────────────────────────────

// GET /admin/audit?actorId=&targetType=&targetId=&search=&page=&limit=
export async function getAudit(req, res) {
  res.json(
    await listAudit({
      actorId: req.query.actorId ? parseId(req.query.actorId, "actor id") : undefined,
      targetType: typeof req.query.targetType === "string" && /^[a-z-]{1,40}$/.test(req.query.targetType) ? req.query.targetType : undefined,
      targetId: req.query.targetId ? parseId(req.query.targetId, "target id") : undefined,
      search: parseSearch(req.query.search),
      // the super admin is a ghost to everyone else, in the log too
      includeSuper: req.user.tier === TIER.SUPER,
      ...parsePaging(req.query, { defaultLimit: 50 }),
    }),
  );
}
