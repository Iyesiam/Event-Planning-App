import { findActiveSession } from "../db/sessions.js";
import { getUserAccess } from "../db/users.js";
import { PERMISSIONS, PERMISSION_NAMES, ROLE, TIER } from "../config/permissions.js";

export const AUTH_COOKIE = "authToken";

function readToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return req.cookies?.[AUTH_COOKIE] || null;
}

const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.name);

/**
 * A user's roles and permissions. A super admin bypasses the permission
 * tables: they hold every permission in the catalog, whatever the database
 * says, so they can never be locked out.
 */
export async function resolveAccess(userId) {
  const access = await getUserAccess(userId);
  return access.roles.includes(ROLE.SUPER_ADMIN) ? { roles: access.roles, permissions: ALL_PERMISSIONS, tier: TIER.SUPER } : access;
}

/**
 * Identifies the caller from their session token and loads their roles and
 * permissions from the database on every request, so a suspension or a role
 * change applies to the very next call.
 */
export async function authenticate(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) return res.status(401).json({ message: "Unauthorized" });

    const session = await findActiveSession(token);
    if (!session) return res.status(401).json({ message: "Session expired or invalid" });

    const access = await resolveAccess(session.id);
    req.user = {
      id: session.id,
      email: session.email,
      phone: session.phone,
      fullName: session.fullName,
      sessionId: session.sessionId,
      roles: access.roles,
      permissions: access.permissions,
      tier: access.tier,
    };
    next();
  } catch (err) {
    next(err);
  }
}

function checkNames(kind, required) {
  for (const name of required) {
    if (!PERMISSION_NAMES.has(name)) throw new Error(`${kind}: "${name}" is not in src/config/permissions.js`);
  }
  if (required.length === 0) throw new Error(`${kind} needs at least one permission`);
}

/** Route guard: the caller must hold every listed permission. Use after authenticate. */
export function requirePermission(...required) {
  checkNames("requirePermission", required);
  const guard = (req, res, next) => {
    const held = req.user?.permissions ?? [];
    if (!required.every((name) => held.includes(name))) return res.status(403).json({ message: "Forbidden" });
    next();
  };
  // Lets tests assert that every route declares a permission
  guard.requiredPermissions = required;
  return guard;
}

/** Route guard: the caller must hold at least one of the listed permissions (the handler narrows what they see). */
export function requireAnyPermission(...required) {
  checkNames("requireAnyPermission", required);
  const guard = (req, res, next) => {
    const held = req.user?.permissions ?? [];
    if (!required.some((name) => held.includes(name))) return res.status(403).json({ message: "Forbidden" });
    next();
  };
  guard.requiredPermissions = required;
  return guard;
}

/** Sets req.user when a valid session comes with the request; never refuses one without. */
export async function identifyIfSignedIn(req, res, next) {
  try {
    const token = readToken(req);
    const session = token ? await findActiveSession(token) : null;
    if (session) {
      const access = await resolveAccess(session.id);
      req.user = { id: session.id, email: session.email, fullName: session.fullName, phone: session.phone, permissions: access.permissions, tier: access.tier };
    }
    next();
  } catch (err) {
    next(err);
  }
}
