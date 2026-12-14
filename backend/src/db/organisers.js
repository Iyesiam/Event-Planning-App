import { pool, pagedQuery } from "./pool.js";
import { notSuperAdmin } from "./visibility.js";
import { photoUrl } from "../services/uploads.js";

// Organiser applications. Anyone with an account may apply; an admin approves
// (the account gets the organiser role), rejects or suspends (the role is
// taken away). The account itself never changes: an organiser still
// registers for other events like everyone else.

export const ORGANISER_STATUSES = ["pending", "approved", "rejected", "suspended"];

const SELECT = `
  SELECT o.user_id AS userId, o.organisation_name AS organisationName, o.about, o.website, o.phone,
         o.logo_upload_id AS logoUploadId, lu.public_key AS logoKey,
         o.status, o.decision_note AS decisionNote, o.decided_at AS decidedAt,
         d.full_name AS decidedByName, o.created_at AS createdAt, o.updated_at AS updatedAt,
         u.full_name AS fullName, u.email, u.phone AS accountPhone,
         (SELECT COUNT(*) FROM events e WHERE e.organiser_id = o.user_id AND e.deleted_at IS NULL) AS eventCount
  FROM organisers o
  INNER JOIN users u ON u.id = o.user_id AND u.deleted_at IS NULL
  LEFT JOIN users d ON d.id = o.decided_by
  LEFT JOIN uploads lu ON lu.id = o.logo_upload_id`;

function shape(row) {
  if (!row) return null;
  const { logoKey, eventCount, ...rest } = row;
  return { ...rest, logoUrl: photoUrl(logoKey), eventCount: Number(eventCount) };
}

export async function findOrganiser(userId, db = pool) {
  const [[row]] = await db.execute(`${SELECT} WHERE o.user_id = ?`, [userId]);
  return shape(row);
}

/** Saves an application: new, or a pending/rejected one sent again (back to pending). */
export async function saveApplication(userId, { organisationName, about, website, phone, logoUploadId }, db = pool) {
  await db.execute(
    `INSERT INTO organisers (user_id, organisation_name, about, website, phone, logo_upload_id, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending') AS new
     ON DUPLICATE KEY UPDATE organisation_name = new.organisation_name, about = new.about, website = new.website,
       phone = new.phone, logo_upload_id = COALESCE(new.logo_upload_id, organisers.logo_upload_id),
       status = IF(organisers.status = 'approved', 'approved', 'pending'),
       decision_note = IF(organisers.status = 'approved', organisers.decision_note, NULL)`,
    [userId, organisationName, about, website, phone, logoUploadId ?? null],
  );
}

/** An approved organiser editing their own profile (status unchanged). */
export async function updateProfile(userId, { organisationName, about, website, phone, logoUploadId }, db = pool) {
  await db.execute(
    `UPDATE organisers SET organisation_name = ?, about = ?, website = ?, phone = ?, logo_upload_id = ? WHERE user_id = ?`,
    [organisationName, about, website, phone, logoUploadId ?? null, userId],
  );
}

export async function setOrganiserStatus(userId, { status, note, decidedBy }, db = pool) {
  await db.execute(
    "UPDATE organisers SET status = ?, decision_note = ?, decided_by = ?, decided_at = UTC_TIMESTAMP() WHERE user_id = ?",
    [status, note ?? null, decidedBy, userId],
  );
}

export async function listOrganisers({ status, search, page, limit }) {
  const where = [notSuperAdmin("o.user_id")];
  const params = [];
  if (status) {
    where.push("o.status = ?");
    params.push(status);
  }
  if (search) {
    where.push("(o.organisation_name LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)");
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  const from = SELECT.slice(SELECT.indexOf("FROM organisers o"));
  const select = SELECT.slice(0, SELECT.indexOf("FROM organisers o"));
  // pending first (they wait for someone), then the newest
  const result = await pagedQuery({ select, from, where, params, orderSql: "o.status = 'pending' DESC, o.created_at DESC", page, limit });
  return { organisers: result.rows.map(shape), total: result.total, page: result.page, limit: result.limit, pages: result.pages };
}

export async function organiserCounts() {
  const [rows] = await pool.query(`SELECT status, COUNT(*) AS n FROM organisers o WHERE ${notSuperAdmin("o.user_id")} GROUP BY status`);
  const counts = Object.fromEntries(ORGANISER_STATUSES.map((s) => [s, 0]));
  for (const r of rows) counts[r.status] = Number(r.n);
  return counts;
}
