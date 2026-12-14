import { pool, placeholders } from "./pool.js";
import { notSuperAdmin } from "./visibility.js";
import { PERMISSIONS } from "../config/permissions.js";

// userCount ignores soft-deleted users and the super admin
const SELECT_ROLE = `
  SELECT r.id, r.name, r.description, r.tier, r.is_system AS isSystem, r.is_active AS isActive,
         r.created_at AS createdAt, r.deleted_at AS deletedAt,
         (SELECT COUNT(*)
          FROM user_role ur
          INNER JOIN users u ON u.id = ur.user_id
          WHERE ur.role_id = r.id AND u.deleted_at IS NULL AND ${notSuperAdmin("u.id")}) AS userCount
  FROM roles r`;

function toRole(row) {
  return row ? { ...row, isSystem: !!row.isSystem, isActive: !!row.isActive } : null;
}

export async function findRoleById(id, { includeDeleted = false } = {}) {
  const [rows] = await pool.execute(
    `${SELECT_ROLE} WHERE r.id = ? ${includeDeleted ? "" : "AND r.deleted_at IS NULL"} LIMIT 1`,
    [id],
  );
  return toRole(rows[0]);
}

/** Finds the role even if it is soft-deleted: the name stays reserved. */
export async function findRoleByName(name) {
  const [rows] = await pool.execute(`${SELECT_ROLE} WHERE r.name = ? LIMIT 1`, [name]);
  return toRole(rows[0]);
}

/** Roles with their permission ids. deleted: true lists the soft-deleted ones instead. */
export async function listRoles({ deleted = false } = {}) {
  const [roles] = await pool.execute(
    `${SELECT_ROLE}
     WHERE r.deleted_at IS ${deleted ? "NOT NULL" : "NULL"}
     ORDER BY r.is_system DESC, r.name ASC`,
  );
  const [links] = await pool.execute("SELECT role_id AS roleId, permission_id AS permissionId FROM role_has_permission");

  const byRole = new Map(roles.map((r) => [r.id, []]));
  for (const link of links) byRole.get(link.roleId)?.push(link.permissionId);

  return roles.map((r) => ({ ...toRole(r), permissionIds: byRole.get(r.id) }));
}

export async function createRole({ name, description, tier }, db = pool) {
  const [result] = await db.execute("INSERT INTO roles (name, description, tier) VALUES (?, ?, ?)", [
    name,
    description,
    tier,
  ]);
  return result.insertId;
}

export async function updateRole(id, { name, description }, db = pool) {
  await db.execute("UPDATE roles SET name = ?, description = ? WHERE id = ?", [name, description, id]);
}

export async function setRoleActive(id, isActive) {
  await pool.execute("UPDATE roles SET is_active = ? WHERE id = ?", [isActive ? 1 : 0, id]);
}

export async function softDeleteRole(id) {
  await pool.execute("UPDATE roles SET deleted_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
}

export async function restoreRole(id) {
  await pool.execute("UPDATE roles SET deleted_at = NULL WHERE id = ?", [id]);
}

/** Counts soft-deleted users too, so restoring one never brings back a deleted role. */
export async function countRoleAssignments(roleId) {
  const [[{ total }]] = await pool.execute("SELECT COUNT(*) AS total FROM user_role WHERE role_id = ?", [roleId]);
  return total;
}

/** How many of these role ids exist and are not deleted. */
export async function countExistingRoles(roleIds) {
  if (roleIds.length === 0) return 0;
  const [[{ total }]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM roles WHERE deleted_at IS NULL AND id IN (${placeholders(roleIds)})`,
    roleIds,
  );
  return total;
}

export async function listPermissions() {
  const [rows] = await pool.execute(
    "SELECT id, name, module, description FROM permissions ORDER BY module ASC, name ASC",
  );
  // who may hold each one comes from the catalog in code
  const catalog = new Map(PERMISSIONS.map((p) => [p.name, p]));
  return rows.map((r) => ({ ...r, tiers: catalog.get(r.name)?.tiers ?? [], own: !!catalog.get(r.name)?.own }));
}

export async function findPermissionsByIds(permissionIds) {
  if (permissionIds.length === 0) return [];
  const [rows] = await pool.execute(
    `SELECT id, name FROM permissions WHERE id IN (${placeholders(permissionIds)})`,
    permissionIds,
  );
  return rows;
}

export async function getRolePermissions(roleId) {
  const [rows] = await pool.execute(
    `SELECT p.id, p.name, p.module, p.description
     FROM permissions p
     INNER JOIN role_has_permission rp ON rp.permission_id = p.id
     WHERE rp.role_id = ?
     ORDER BY p.module ASC, p.name ASC`,
    [roleId],
  );
  return rows;
}

export async function findRoleNames(roleIds) {
  if (roleIds.length === 0) return [];
  const [rows] = await pool.execute(`SELECT name FROM roles WHERE id IN (${placeholders(roleIds)})`, roleIds);
  return rows.map((r) => r.name);
}

/** Distinct permission names granted by any of these roles. */
export async function getPermissionNamesForRoles(roleIds) {
  if (roleIds.length === 0) return [];
  const [rows] = await pool.execute(
    `SELECT DISTINCT p.name
     FROM permissions p
     INNER JOIN role_has_permission rp ON rp.permission_id = p.id
     WHERE rp.role_id IN (${placeholders(roleIds)})`,
    roleIds,
  );
  return rows.map((r) => r.name);
}

/** Replace the role's permissions. Call inside a transaction. */
export async function setRolePermissions(roleId, permissionIds, db) {
  await db.execute("DELETE FROM role_has_permission WHERE role_id = ?", [roleId]);
  if (permissionIds.length === 0) return;

  await db.execute(
    `INSERT INTO role_has_permission (role_id, permission_id) VALUES ${permissionIds.map(() => "(?, ?)").join(", ")}`,
    permissionIds.flatMap((permissionId) => [roleId, permissionId]),
  );
}
