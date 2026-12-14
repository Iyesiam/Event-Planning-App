// The permission catalog. This file is the single source of truth: the server
// copies it into the `permissions` table when it starts, routes reference the
// constants in P, and the UI can only assign these to roles, never edit them.
//
// Who may ever hold a permission is part of the catalog: `tiers` lists the
// staff levels it belongs to ("admin", "agent"); `own: true` marks the
// self-service permissions of customers, which only ever act on the holder's
// own records. A role can only be given permissions of its own tier, so the
// modules stay tied to the people who run them, whatever is changed in the UI.
const ADMIN = ["admin"];
const STAFF = ["admin", "agent"];

export const PERMISSIONS = [
  // Access control: accounts and roles (the platform's admins)
  { name: "view_users", module: "users", tiers: ADMIN, description: "View every account, organisers and attendees included" },
  { name: "manage_users", module: "users", tiers: ADMIN, description: "Create, edit, suspend and delete accounts below your level" },
  { name: "view_roles", module: "roles", tiers: ADMIN, description: "View roles and the permission catalog" },
  { name: "manage_roles", module: "roles", tiers: ADMIN, description: "Create and edit roles below your level and set their permissions" },

  // Organisers: anyone may apply; admins approve, reject or suspend them
  { name: "review_organisers", module: "organisers", tiers: ADMIN, description: "Approve, reject and suspend organisers" },

  // Events: organisers run their own; admins oversee every event and keep the categories
  { name: "run_events", module: "events", tiers: STAFF, description: "Create and run your own events: details, agenda, speakers, tickets, helpers, registrations and check-in" },
  { name: "manage_events", module: "events", tiers: ADMIN, description: "See and act on every organiser's events: unpublish or cancel them" },
  { name: "manage_categories", module: "events", tiers: ADMIN, description: "Create and edit the event categories" },

  // Attendees: their own registrations; helpers check people in at the events they were added to
  { name: "attend_events", module: "attendance", own: true, description: "Register for events, keep your tickets, cancel, and apply to become an organiser" },
  { name: "help_at_events", module: "attendance", own: true, description: "Check people in at the events an organiser added you to as a helper" },

  { name: "view_statistics", module: "statistics", tiers: ADMIN, description: "View the platform dashboards and exports" },
  { name: "view_audit_logs", module: "system", tiers: ADMIN, description: "View the audit log" },
];

// P.MANAGE_USERS === "manage_users"
export const P = Object.freeze(Object.fromEntries(PERMISSIONS.map((p) => [p.name.toUpperCase(), p.name])));

export const PERMISSION_NAMES = new Set(PERMISSIONS.map((p) => p.name));

const OWN_PERMISSIONS = new Set(PERMISSIONS.filter((p) => p.own).map((p) => p.name));

/** Permissions that grant power over other people's data. */
export function staffPermissions(names) {
  return names.filter((name) => !OWN_PERMISSIONS.has(name));
}

export const ROLE = Object.freeze({
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  // organisers run events (the "agent" tier); given when an admin approves their application
  AGENT: "organiser",
  // everyone with an account: registers for events (and helps at the door when added)
  CUSTOMER: "attendee",
});

// ── Tiers: who stands above whom ───────────────────────
// Every role belongs to a tier. Someone can only create, edit or act on
// accounts and roles of a lower tier, and grant roles of a lower tier:
// the super admin makes admins, admins make agents and customers.
export const TIER = Object.freeze({ SUPER: "super", ADMIN: "admin", AGENT: "agent", CUSTOMER: "customer" });
export const TIER_RANK = { [TIER.SUPER]: 3, [TIER.ADMIN]: 2, [TIER.AGENT]: 1, [TIER.CUSTOMER]: 0 };
/** Tiers a custom role may have (super and customer belong to system roles only). */
export const CUSTOM_ROLE_TIERS = [TIER.ADMIN, TIER.AGENT];

/** Whether a role of `tier` may hold this permission. */
export function permissionFitsTier(permissionName, tier) {
  const permission = PERMISSIONS.find((p) => p.name === permissionName);
  if (!permission) return false;
  if (tier === TIER.SUPER) return true;
  if (tier === TIER.CUSTOMER) return !!permission.own;
  return !permission.own && permission.tiers.includes(tier);
}

// Seeded with is_system = 1. Each permission listed here is given to the role
// once (tracked in role_default_grants); after that admins adjust roles in the
// UI and a removed default stays removed. super_admin always holds everything.
export const SYSTEM_ROLES = [
  {
    name: ROLE.SUPER_ADMIN,
    tier: TIER.SUPER,
    description: "The owner: above everyone, holds everything, invisible to other staff",
    permissions: PERMISSIONS.map((p) => p.name),
  },
  {
    name: ROLE.ADMIN,
    tier: TIER.ADMIN,
    description: "Runs the platform: organisers, every event, categories, accounts, statistics",
    permissions: PERMISSIONS.filter((p) => p.tiers?.includes(TIER.ADMIN)).map((p) => p.name),
  },
  {
    name: ROLE.AGENT,
    tier: TIER.AGENT,
    description: "Organiser: creates and runs their own events",
    permissions: [P.RUN_EVENTS],
  },
  {
    name: ROLE.CUSTOMER,
    tier: TIER.CUSTOMER,
    description: "Attendee: registers for events, keeps tickets, helps at the door when added",
    permissions: [P.ATTEND_EVENTS, P.HELP_AT_EVENTS],
  },
];

// Every system role's defaults must fit its tier; a mistake here fails at startup
for (const role of SYSTEM_ROLES) {
  const misfit = role.permissions.filter((name) => !permissionFitsTier(name, role.tier));
  if (misfit.length) throw new Error(`System role ${role.name} lists permissions outside its tier: ${misfit.join(", ")}`);
}
