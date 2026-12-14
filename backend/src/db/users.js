import { pool, placeholders } from "./pool.js";
import { notSuperAdmin, onlyCustomers } from "./visibility.js";
import { TIER, TIER_RANK } from "../config/permissions.js";

const SELECT_USER = `
  SELECT id, email, phone, full_name AS fullName, status,
         last_login_at AS lastLoginAt, created_at AS createdAt, deleted_at AS deletedAt
  FROM users`;

const UPDATABLE_COLUMNS = {
  email: "email",
  phone: "phone",
  fullName: "full_name",
  passwordHash: "password_hash",
  status: "status",
};

export async function findUserById(id, { includeDeleted = false } = {}, db = pool) {
  const [rows] = await db.execute(
    `${SELECT_USER} WHERE id = ? ${includeDeleted ? "" : "AND deleted_at IS NULL"} LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/** For login only: includes the password hash. Soft-deleted users cannot log in. */
export async function findCredentialsByEmail(email) {
  const [rows] = await pool.execute(
    `SELECT id, email, password_hash AS passwordHash, status
     FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1`,
    [email],
  );
  return rows[0] || null;
}

/** An account by its email (no password hash), for adding someone by email. */
export async function findUserByEmail(email) {
  const [rows] = await pool.execute("SELECT id, email, full_name AS fullName, status FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1", [email]);
  return rows[0] || null;
}

export async function findPasswordHash(id) {
  const [rows] = await pool.execute(
    "SELECT password_hash AS passwordHash FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1",
    [id],
  );
  return rows[0]?.passwordHash || null;
}

export async function createUser({ email, phone = null, passwordHash, fullName, status = "active" }, db = pool) {
  const [result] = await db.execute(
    "INSERT INTO users (email, phone, password_hash, full_name, status) VALUES (?, ?, ?, ?, ?)",
    [email, phone, passwordHash, fullName, status],
  );
  return result.insertId;
}

export async function updateUserFields(id, fields, db = pool) {
  const entries = Object.entries(fields).filter(([key, value]) => UPDATABLE_COLUMNS[key] && value !== undefined);
  if (entries.length === 0) return;

  const assignments = entries.map(([key]) => `${UPDATABLE_COLUMNS[key]} = ?`).join(", ");
  await db.execute(`UPDATE users SET ${assignments} WHERE id = ?`, [...entries.map(([, value]) => value), id]);
}

/** Every account ever created, including soft-deleted ones. */
export async function countUsers(db = pool) {
  const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM users");
  return Number(total);
}

export async function touchLastLogin(id) {
  await pool.execute("UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
}

export async function softDeleteUser(id, db = pool) {
  await db.execute("UPDATE users SET deleted_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
}

export async function restoreUser(id, db = pool) {
  await db.execute("UPDATE users SET deleted_at = NULL WHERE id = ?", [id]);
}

// A role counts only while the role itself is active and not deleted
const ROLE_IN_FORCE = "r.is_active = 1 AND r.deleted_at IS NULL";

/** Role and permission names a user holds through the roles that are in force. */
export async function getUserAccess(userId, db = pool) {
  const [roles] = await db.execute(
    `SELECT r.name, r.tier
     FROM roles r
     INNER JOIN user_role ur ON ur.role_id = r.id
     WHERE ur.user_id = ? AND ${ROLE_IN_FORCE}
     ORDER BY r.name`,
    [userId],
  );

  const [permissions] = await db.execute(
    `SELECT DISTINCT p.name
     FROM permissions p
     INNER JOIN role_has_permission rp ON rp.permission_id = p.id
     INNER JOIN roles r ON r.id = rp.role_id
     INNER JOIN user_role ur ON ur.role_id = r.id
     WHERE ur.user_id = ? AND ${ROLE_IN_FORCE}
     ORDER BY p.name`,
    [userId],
  );

  return {
    roles: roles.map((r) => r.name),
    permissions: permissions.map((p) => p.name),
    // the highest tier among the roles in force; no role at all counts as a customer
    tier: roles.reduce((top, r) => (TIER_RANK[r.tier] > TIER_RANK[top] ? r.tier : top), TIER.CUSTOMER),
  };
}

/**
 * Replace the user's roles. Call inside a transaction. Removes and adds only
 * the rows that change, each by its exact key: a blanket "DELETE … WHERE
 * user_id = ?" locks the gaps around a new user's id too, and two sign-ups at
 * the same moment would then deadlock on each other's inserts.
 */
export async function setUserRoles(userId, roleIds, db) {
  const [rows] = await db.execute("SELECT role_id AS roleId FROM user_role WHERE user_id = ?", [userId]);
  const current = new Set(rows.map((r) => r.roleId));
  const wanted = new Set(roleIds);
  for (const roleId of current) {
    if (!wanted.has(roleId)) await db.execute("DELETE FROM user_role WHERE user_id = ? AND role_id = ?", [userId, roleId]);
  }
  const added = roleIds.filter((roleId) => !current.has(roleId));
  if (added.length === 0) return;

  await db.execute(
    `INSERT INTO user_role (user_id, role_id) VALUES ${added.map(() => "(?, ?)").join(", ")}`,
    added.flatMap((roleId) => [userId, roleId]),
  );
}

/** Adds roles: [{ id, name, tier, isActive }] to each user, in one query. */
export async function attachRoles(users) {
  if (users.length === 0) return users;

  const ids = users.map((u) => u.id);
  const [rows] = await pool.execute(
    `SELECT ur.user_id AS userId, r.id, r.name, r.tier, r.is_active AS isActive
     FROM user_role ur
     INNER JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id IN (${placeholders(ids)})
     ORDER BY r.name`,
    ids,
  );

  const byUser = new Map(ids.map((id) => [id, []]));
  for (const row of rows) byUser.get(row.userId).push({ id: row.id, name: row.name, tier: row.tier, isActive: !!row.isActive });

  return users.map((u) => ({ ...u, roles: byUser.get(u.id) }));
}

const SORTABLE_COLUMNS = {
  fullName: "full_name",
  email: "email",
  status: "status",
  createdAt: "created_at",
  lastLoginAt: "last_login_at",
};

export async function listUsers({
  search,
  status,
  roleId,
  deleted = false,
  /** Customers only, no staff */
  customersOnly = false,
  sort = "createdAt",
  order = "desc",
  page = 1,
  limit = 20,
}) {
  // the super admin is never listed
  const where = [deleted ? "deleted_at IS NOT NULL" : "deleted_at IS NULL", notSuperAdmin("id")];
  const params = [];
  if (customersOnly) where.push(onlyCustomers("id"));

  if (status) {
    where.push("status = ?");
    params.push(status);
  }
  if (roleId) {
    where.push("id IN (SELECT user_id FROM user_role WHERE role_id = ?)");
    params.push(roleId);
  }
  if (search) {
    where.push("(email LIKE ? OR full_name LIKE ? OR phone LIKE ?)");
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  const whereSql = `WHERE ${where.join(" AND ")}`;
  // Both values come from fixed lists, never from the request text
  const orderSql = `${SORTABLE_COLUMNS[sort] ?? SORTABLE_COLUMNS.createdAt} ${order === "asc" ? "ASC" : "DESC"}, id DESC`;

  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users ${whereSql}`, params);
  // pool.query, not execute: LIMIT/OFFSET placeholders are unreliable in prepared statements
  const [rows] = await pool.query(`${SELECT_USER} ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`, [
    ...params,
    limit,
    (page - 1) * limit,
  ]);

  return { users: await attachRoles(rows), total: Number(total), page, limit, pages: Math.ceil(total / limit) };
}

/** Account counts by state, for the dashboard. `customersOnly` leaves staff out. */
export async function getUserStats({ customersOnly = false } = {}) {
  const [[row]] = await pool.query(
    `SELECT COALESCE(SUM(deleted_at IS NULL), 0) AS total,
            COALESCE(SUM(deleted_at IS NULL AND status = 'active'), 0) AS active,
            COALESCE(SUM(deleted_at IS NULL AND status = 'suspended'), 0) AS suspended,
            COALESCE(SUM(deleted_at IS NULL AND created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY), 0) AS newThisWeek
     FROM users WHERE ${notSuperAdmin("id")} ${customersOnly ? `AND ${onlyCustomers("id")}` : ""}`,
  );
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value)]));
}

/** Active, non-deleted accounts whose roles in force grant any of these permissions (the super admin excluded). */
export async function listHoldersOf(permissionNames) {
  const [rows] = await pool.query(
    `SELECT DISTINCT u.id, u.full_name AS fullName, u.email
     FROM users u
     INNER JOIN user_role ur ON ur.user_id = u.id
     INNER JOIN roles r ON r.id = ur.role_id AND ${ROLE_IN_FORCE}
     INNER JOIN role_has_permission rp ON rp.role_id = r.id
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE p.name IN (${placeholders(permissionNames)}) AND u.status = 'active' AND u.deleted_at IS NULL AND ${notSuperAdmin("u.id")}
     ORDER BY u.full_name`,
    permissionNames,
  );
  return rows;
}
