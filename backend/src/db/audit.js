import { pool, pagedQuery } from "./pool.js";
import { notSuperAdmin } from "./visibility.js";

const AUDIT_SELECT = `
  SELECT a.id, a.actor_id AS actorId, u.full_name AS actorName, a.method, a.route, a.action,
         a.target_type AS targetType, a.target_id AS targetId, a.details, a.ip_address AS ip, a.created_at AS createdAt`;
const AUDIT_FROM = "FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id";

/** The audit log, newest first. Without `includeSuper`, the super admin's own actions stay hidden. */
export async function listAudit({ actorId, targetType, targetId, search, includeSuper = false, page = 1, limit = 50 }) {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    where.push(sql);
    params.push(value);
  };
  if (!includeSuper) where.push(`(a.actor_id IS NULL OR ${notSuperAdmin("a.actor_id")})`);
  if (actorId) add("a.actor_id = ?", actorId);
  if (targetType) add("a.target_type = ?", targetType);
  if (targetId) add("a.target_id = ?", targetId);
  if (search) {
    where.push("(a.action LIKE ? OR u.full_name LIKE ? OR a.route LIKE ?)");
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  const result = await pagedQuery({ select: AUDIT_SELECT, from: AUDIT_FROM, where, params, orderSql: "a.id DESC", page, limit });
  const entries = result.rows.map((r) => ({ ...r, details: typeof r.details === "string" ? JSON.parse(r.details) : r.details }));
  return { entries, total: result.total, page, limit, pages: result.pages };
}
