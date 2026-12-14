import { pool } from "./pool.js";
import { ROLE } from "../config/permissions.js";

// The super admin owns the installation and stays out of every staff-facing
// list, count and lookup of people (users, customers, dashboards, the audit
// log). They still see their own account through "My profile".

/** SQL that is true when the user id in `column` is not a super admin. Safe to inline: no request text. */
export function notSuperAdmin(column) {
  return `${column} NOT IN (SELECT ur.user_id FROM user_role ur INNER JOIN roles r ON r.id = ur.role_id WHERE r.name = '${ROLE.SUPER_ADMIN}')`;
}

/** SQL that is true when the user id in `column` holds no staff role: customers only. */
export function onlyCustomers(column) {
  return `${column} NOT IN (SELECT ur.user_id FROM user_role ur INNER JOIN roles r ON r.id = ur.role_id WHERE r.tier <> 'customer')`;
}

/** Whether this user is a super admin, for single-record lookups that must answer "not found". */
export async function isHiddenUser(userId) {
  const [rows] = await pool.execute(
    "SELECT 1 FROM user_role ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ? AND r.name = ? LIMIT 1",
    [userId, ROLE.SUPER_ADMIN],
  );
  return rows.length > 0;
}
