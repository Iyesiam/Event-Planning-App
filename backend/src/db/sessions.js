import crypto from "node:crypto";
import { pool } from "./pool.js";
import { env } from "../config/env.js";

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** How long a new session lasts, in hours: SESSION_TTL_HOURS, or SESSION_REMEMBER_DAYS with "Keep me signed in". */
export function sessionHours(remember = false) {
  return remember ? env.sessionRememberDays * 24 : env.sessionTtlHours;
}

/** Opens a session and returns the token. Only its hash is stored. */
export async function createSession(userId, { userAgent = null, ip = null, remember = false } = {}) {
  const token = crypto.randomBytes(32).toString("base64url");
  await pool.execute(
    `INSERT INTO auth_sessions (user_id, token_hash, user_agent, ip_address, expires_at)
     VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? HOUR))`,
    [userId, hashToken(token), userAgent?.slice(0, 255) ?? null, ip, sessionHours(remember)],
  );
  return token;
}

/**
 * The session and its user, or null if the token is unknown, expired or
 * revoked, or the user is suspended or deleted.
 */
export async function findActiveSession(token) {
  const [rows] = await pool.execute(
    `SELECT s.id AS sessionId, u.id, u.email, u.phone, u.full_name AS fullName
     FROM auth_sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?
       AND s.revoked_at IS NULL
       AND s.expires_at > UTC_TIMESTAMP()
       AND u.deleted_at IS NULL
       AND u.status = 'active'
     LIMIT 1`,
    [hashToken(token)],
  );
  return rows[0] || null;
}

export async function revokeSession(sessionId) {
  await pool.execute("UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ? AND revoked_at IS NULL", [
    sessionId,
  ]);
}

/** Ends every session of a user, optionally keeping one (the caller's own). */
export async function revokeUserSessions(userId, { exceptSessionId = 0 } = {}, db = pool) {
  await db.execute(
    "UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL AND id <> ?",
    [userId, exceptSessionId],
  );
}
