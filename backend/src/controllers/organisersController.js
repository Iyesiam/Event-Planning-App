import { ROLE } from "../config/permissions.js";
import { withTransaction } from "../db/pool.js";
import { findRoleByName } from "../db/roles.js";
import { ORGANISER_STATUSES, findOrganiser, listOrganisers, organiserCounts, saveApplication, setOrganiserStatus, updateProfile } from "../db/organisers.js";
import { resolvePhoto } from "../services/uploads.js";
import { HttpError } from "../utils/http.js";
import { oneOf, parseId, parseOptionalText, parsePaging, parsePhone, parseSearch, parseText, parseUrl } from "../utils/validate.js";

// Organisers: anyone with an account applies (at sign-up or later from their
// profile); an admin approves (the account gets the organiser role), rejects,
// suspends (the role is taken away: their events stay, but they can no longer
// run them) or reinstates.

/** The application form's fields. */
export function parseApplication(body) {
  return {
    organisationName: parseText(body.organisationName, "The organisation name", { min: 2, max: 160 }),
    about: parseOptionalText(body.about, "About", 1000),
    website: parseUrl(body.website, "The website"),
    phone: parsePhone(body.organisationPhone ?? body.phone),
  };
}

async function organiserRoleId() {
  const role = await findRoleByName(ROLE.AGENT);
  if (!role) throw new Error("The organiser role is missing: the server syncs roles when it starts");
  return role.id;
}

async function giveRole(db, userId, roleId, give) {
  if (give) await db.execute("INSERT IGNORE INTO user_role (user_id, role_id) VALUES (?, ?)", [userId, roleId]);
  else await db.execute("DELETE FROM user_role WHERE user_id = ? AND role_id = ?", [userId, roleId]);
}

// ── The applicant's own (/me/organiser) ────────────────

// GET /me/organiser
export async function myApplication(req, res) {
  res.json({ organiser: await findOrganiser(req.user.id) });
}

// PUT /me/organiser { organisationName, about?, website?, organisationPhone?, logo? }
// A first application, one sent again after a rejection, or an approved organiser's profile.
export async function saveMyApplication(req, res) {
  const fields = parseApplication(req.body);
  const current = await findOrganiser(req.user.id);
  if (current?.status === "suspended") throw new HttpError(409, "Your organiser account is suspended. Contact an administrator.");
  await withTransaction(async (db) => {
    const logoUploadId = await resolvePhoto(req.body.logo, current?.logoUploadId ?? null, db);
    const values = { ...fields, logoUploadId: logoUploadId === undefined ? (current?.logoUploadId ?? null) : logoUploadId };
    if (current?.status === "approved") await updateProfile(req.user.id, values, db);
    else await saveApplication(req.user.id, values, db);
  });
  const organiser = await findOrganiser(req.user.id);
  res.json({ message: organiser.status === "approved" ? "Organiser profile saved" : "Application sent. An administrator will review it.", organiser });
}

// ── Review (/admin/organisers) ─────────────────────────

// GET /admin/organisers?status=&search=&page=&limit=
export async function getOrganisers(req, res) {
  const status = oneOf(req.query.status, ORGANISER_STATUSES, "status");
  const [result, counts] = await Promise.all([listOrganisers({ status, search: parseSearch(req.query.search), ...parsePaging(req.query) }), organiserCounts()]);
  res.json({ ...result, counts });
}

async function load(req) {
  const id = parseId(req.params.id, "organiser id");
  const organiser = await findOrganiser(id);
  // the super admin never applies, and is not shown to anyone
  if (!organiser) throw new HttpError(404, "Organiser not found");
  if (organiser.userId === req.user.id) throw new HttpError(400, "You cannot review your own application");
  return organiser;
}

// GET /admin/organisers/:id
export async function getOrganiser(req, res) {
  const id = parseId(req.params.id, "organiser id");
  const organiser = await findOrganiser(id);
  if (!organiser) throw new HttpError(404, "Organiser not found");
  res.json({ organiser });
}

/** Moves an organiser from one of `from` to `to`, giving or taking the role. */
function decide(to, from, message) {
  return async (req, res) => {
    const organiser = await load(req);
    if (!from.includes(organiser.status)) throw new HttpError(409, `This organiser is ${organiser.status}: it cannot be ${message.toLowerCase()}`);
    const note = parseOptionalText(req.body?.note, "The note", 500);
    if (["rejected", "suspended"].includes(to) && !note) throw new HttpError(400, "Say why, for the organiser to read");
    const roleId = await organiserRoleId();
    await withTransaction(async (db) => {
      await setOrganiserStatus(organiser.userId, { status: to, note, decidedBy: req.user.id }, db);
      await giveRole(db, organiser.userId, roleId, to === "approved");
    });
    // roles are read on every request: the change applies to their very next one
    res.json({ message, organiser: await findOrganiser(organiser.userId) });
  };
}

// PUT /admin/organisers/:id/approve { note? }
export const approve = decide("approved", ["pending", "rejected"], "Approved");
// PUT /admin/organisers/:id/reject { note }
export const reject = decide("rejected", ["pending"], "Rejected");
// PUT /admin/organisers/:id/suspend { note }
export const suspend = decide("suspended", ["approved"], "Suspended");
// PUT /admin/organisers/:id/reinstate { note? }
export const reinstate = decide("approved", ["suspended"], "Reinstated");
