// Shared setup for the integration tests. `npm test` points them at a separate
// database (DB_NAME=eventplan_test), which is created, migrated and emptied here,
// and runs the files one at a time because they share that database.
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { env } from "../src/config/env.js";
import { migrate } from "../src/db/migrate.js";

export const PASSWORD = "correct-horse-battery";

// Children first: these tables keep their rows when a user is deleted (RESTRICT)
const TABLES = [
  "audit_log",
  "session_checkins",
  "registrations",
  "event_helpers",
  "event_session_speakers",
  "event_sessions",
  "event_speakers",
  "event_ticket_types",
  "events",
  "organisers",
  "auth_sessions",
  "users",
  "uploads",
];

// The categories the migration adds; tests may add more and these come back
const SEEDED_CATEGORIES = ["Conference", "Workshop", "Meetup", "Training", "Music & culture", "Sport", "Community", "Business"];

/**
 * Migrates and empties the test database, seeds the roles, and starts the API
 * on a free port. Returns the helpers the tests use; call `stop()` in after().
 */
export async function startSuite() {
  assert.match(env.db.name, /_test$/, "tests empty the users table: run them with npm test (DB_NAME=eventplan_test)");
  await migrate();

  // Imported after migrate() so the pool connects to a database that exists
  const { pool, withTransaction } = await import("../src/db/pool.js");
  const { seedAccessControl } = await import("../src/db/seed.js");
  const { createUser, setUserRoles } = await import("../src/db/users.js");
  const { findRoleByName, listPermissions } = await import("../src/db/roles.js");
  const { ROLE } = await import("../src/config/permissions.js");
  const { default: app } = await import("../src/app.js");

  /** Back to a fresh install: no accounts or events, only the system roles and the first categories. */
  async function cleanup() {
    for (const table of TABLES) await pool.query(`DELETE FROM ${table}`);
    await pool.query("DELETE FROM roles WHERE is_system = 0");
    await pool.query("DELETE FROM event_categories WHERE name NOT IN (?)", [SEEDED_CATEGORIES]);
    await pool.query("UPDATE event_categories SET is_active = 1, deleted_at = NULL");
  }

  await seedAccessControl();
  await cleanup();

  const roleId = {};
  const permissionId = {};
  for (const name of Object.values(ROLE)) roleId[name] = (await findRoleByName(name)).id;
  for (const p of await listPermissions()) permissionId[p.name] = p.id;

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function api(method, path, { token, body } = {}) {
    const res = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
  }

  /** A date `days` from now (fractions allowed), as the ISO text the API takes. */
  const inDays = (days) => new Date(Date.now() + days * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z");

  /** Inserts a user with one role and signs in; returns { id, token, email }. */
  async function userWithRole(name, role) {
    const email = `${name}@gather.test`;
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const id = await withTransaction(async (db) => {
      const userId = await createUser({ email, passwordHash, fullName: `${name[0].toUpperCase()}${name.slice(1)} Tester` }, db);
      await setUserRoles(userId, [roleId[role]], db);
      return userId;
    });
    const res = await api("POST", "/auth/login", { body: { email, password: PASSWORD } });
    assert.equal(res.status, 200);
    return { id, email, token: res.body.token };
  }

  /**
   * An approved organiser, the way it happens for real: signs up as an
   * organiser and an admin (`adminToken`) approves. Returns { id, token, email }.
   */
  async function makeOrganiser(name, adminToken) {
    const email = `${name}@gather.test`;
    const res = await api("POST", "/auth/register", {
      body: { accountType: "organiser", email, password: PASSWORD, fullName: `${name[0].toUpperCase()}${name.slice(1)} Organiser`, organisationName: `${name} Events Ltd` },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const approved = await api("PUT", `/admin/organisers/${res.body.user.id}/approve`, { token: adminToken });
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    return { id: res.body.user.id, email, token: res.body.token };
  }

  /**
   * An event made through the API by an organiser: a week from now for a day,
   * with its free General admission ticket. `publish: true` publishes it.
   * Returns the event page ({ event, ticketTypes, ... }).
   */
  async function makeEvent(token, fields = {}, { publish = false } = {}) {
    const res = await api("POST", "/admin/events", {
      token,
      body: { title: `Event ${++made}`, venueName: "Kigali Convention Centre", startsAt: inDays(7), endsAt: inDays(8), ...fields },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    if (!publish) return res.body;
    const published = await api("PUT", `/admin/events/${res.body.event.id}/publish`, { token });
    assert.equal(published.status, 200, JSON.stringify(published.body));
    return published.body;
  }
  let made = 0;

  /** An attendee who signed up the normal way; returns { id, token, email }. */
  async function makeAttendee(name) {
    const email = `${name}@gather.test`;
    const res = await api("POST", "/auth/register", { body: { email, password: PASSWORD, fullName: `${name[0].toUpperCase()}${name.slice(1)} Attendee` } });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return { id: res.body.user.id, email, token: res.body.token };
  }

  /** Always releases the server and the pool, or a failed run hangs instead of exiting. */
  async function stop() {
    try {
      await cleanup();
    } finally {
      server.close();
      await pool.end();
    }
  }

  return { api, userWithRole, makeOrganiser, makeEvent, makeAttendee, inDays, cleanup, stop, pool, roleId, permissionId, seedAccessControl, baseUrl };
}
