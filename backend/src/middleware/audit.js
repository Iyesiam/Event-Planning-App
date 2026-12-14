import { pool } from "../db/pool.js";

// The audit log: every successful change (POST, PUT, PATCH, DELETE) made
// through the staff API is recorded once the response has gone out, with who
// made it, what it was, which record, and the request details (passwords and
// tokens removed). Being automatic, new staff features are logged without
// anyone remembering to. Reading is GET /admin/audit (view_audit_logs).

const CHANGES = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SECRET = /password|token|secret/i;
const MAX_DETAILS = 4000;

// What each change means, by method and route (ids written as :id). Anything
// not listed is still logged, under its method and route.
const ACTIONS = {
  "POST /admin/users": "Created an account",
  "PUT /admin/users/:id": "Edited an account",
  "PUT /admin/users/:id/activate": "Activated an account",
  "PUT /admin/users/:id/suspend": "Deactivated an account",
  "DELETE /admin/users/:id": "Deleted an account",
  "PUT /admin/users/:id/restore": "Restored an account",
  "POST /admin/roles": "Created a role",
  "PUT /admin/roles/:id": "Edited a role",
  "PUT /admin/roles/:id/permissions": "Changed a role's permissions",
  "PUT /admin/roles/:id/activate": "Activated a role",
  "PUT /admin/roles/:id/deactivate": "Deactivated a role",
  "DELETE /admin/roles/:id": "Deleted a role",
  "PUT /admin/roles/:id/restore": "Restored a role",
  "PUT /admin/organisers/:id/approve": "Approved an organiser",
  "PUT /admin/organisers/:id/reject": "Rejected an organiser application",
  "PUT /admin/organisers/:id/suspend": "Suspended an organiser",
  "PUT /admin/organisers/:id/reinstate": "Reinstated an organiser",
  "POST /admin/categories": "Created an event category",
  "PUT /admin/categories/:id": "Edited an event category",
  "DELETE /admin/categories/:id": "Deleted an event category",
  "POST /admin/events": "Created an event",
  "PUT /admin/events/:id": "Edited an event",
  "PUT /admin/events/:id/publish": "Published an event",
  "PUT /admin/events/:id/unpublish": "Took an event back to a draft",
  "PUT /admin/events/:id/cancel": "Cancelled an event",
  "DELETE /admin/events/:id": "Deleted a draft event",
  "POST /admin/events/:id/tickets": "Added a ticket to an event",
  "PUT /admin/events/:id/tickets/:id": "Edited a ticket",
  "DELETE /admin/events/:id/tickets/:id": "Removed a ticket",
  "POST /admin/events/:id/speakers": "Added a speaker",
  "PUT /admin/events/:id/speakers/:id": "Edited a speaker",
  "DELETE /admin/events/:id/speakers/:id": "Removed a speaker",
  "POST /admin/events/:id/sessions": "Added an agenda session",
  "PUT /admin/events/:id/sessions/:id": "Edited an agenda session",
  "DELETE /admin/events/:id/sessions/:id": "Removed an agenda session",
  "POST /admin/events/:id/helpers": "Added a door helper",
  "DELETE /admin/events/:id/helpers/:id": "Removed a door helper",
  "PUT /admin/events/:id/registrations/:id/payment": "Marked a registration's payment",
  "PUT /admin/events/:id/registrations/:id/cancel": "Cancelled someone's registration",
  "POST /admin/checkin/:id": "Checked someone in",
  "PUT /admin/checkin/:id/registrations/:id/undo": "Undid a check-in",
  "POST /admin/checkin/:id/sessions/:id": "Checked someone into a session",
};

/** Removes secrets, and keeps the details short. */
function clean(body) {
  if (!body || typeof body !== "object") return null;
  const out = {};
  for (const [key, value] of Object.entries(body)) out[key] = SECRET.test(key) ? "(hidden)" : value;
  const json = JSON.stringify(out);
  return json === "{}" ? null : json.length > MAX_DETAILS ? JSON.stringify({ truncated: json.slice(0, MAX_DETAILS) }) : json;
}

/** "/admin/events/12/tickets/3" → route "/admin/events/:id/tickets/:id", target events #12 */
function describe(method, url) {
  const parts = url.split("?")[0].split("/").filter(Boolean);
  const route = "/" + parts.map((p) => (/^\d+$/.test(p) ? ":id" : p)).join("/");
  const firstId = parts.findIndex((p) => /^\d+$/.test(p));
  const resource = firstId > 0 ? parts[firstId - 1] : parts[parts.length - 1];
  return {
    route,
    action: ACTIONS[`${method} ${route}`] ?? `${method} ${route}`,
    targetType: resource ?? null,
    targetId: firstId > 0 ? Number(parts[firstId]) : null,
  };
}

export function auditTrail(req, res, next) {
  if (!CHANGES.has(req.method)) return next();
  res.on("finish", () => {
    if (res.statusCode >= 400 || !req.user) return;
    const { route, action, targetType, targetId } = describe(req.method, req.originalUrl);
    pool
      .execute(
        "INSERT INTO audit_log (actor_id, method, route, action, target_type, target_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [req.user.id, req.method, route, action, targetType, targetId, clean(req.body), req.ip ?? null],
      )
      // a failed log line must never fail the change itself
      .catch((err) => console.error("audit:", err.message));
  });
  next();
}
