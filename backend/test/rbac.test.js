// Sign-up, sessions, tiers and the permission guards.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { P, PERMISSIONS, ROLE } from "../src/config/permissions.js";
import { PASSWORD, startSuite } from "./helpers.js";

const { api, userWithRole, stop, pool, roleId, permissionId, seedAccessControl } = await startSuite();
const { guardedRouters } = await import("../src/routes/index.js");
after(stop);

let owner;
let admin;
let agent;
let customer;

test("the database catalog matches the code catalog", () => {
  assert.deepEqual(Object.keys(permissionId).sort(), PERMISSIONS.map((p) => p.name).sort());
});

test("every staff and customer route declares a permission", () => {
  for (const [base, router] of Object.entries(guardedRouters)) {
    const routes = router.stack.filter((layer) => layer.route);
    assert.ok(routes.length > 0, `${base} has no routes`);
    for (const { route } of routes) {
      const guarded = route.stack.some((layer) => layer.handle.requiredPermissions?.length > 0);
      assert.ok(guarded, `${Object.keys(route.methods)} ${base}${route.path} has no permission guard`);
    }
  }
});

test("requests without a valid session get 401", async () => {
  assert.equal((await api("GET", "/auth/me")).status, 401);
  assert.equal((await api("GET", "/admin/users")).status, 401);
  assert.equal((await api("GET", "/me/registrations")).status, 401);
  assert.equal((await api("GET", "/admin/users", { token: "not-a-real-token" })).status, 401);
});

test("the first account becomes the super admin and is signed in", async () => {
  assert.equal((await api("GET", "/auth/setup-status")).body.needsSetup, true);
  const res = await api("POST", "/auth/register", {
    body: { email: "Owner@gather.test", password: PASSWORD, fullName: "The Owner" },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.email, "owner@gather.test");
  assert.deepEqual(res.body.user.roles, [ROLE.SUPER_ADMIN]);
  assert.equal(res.body.user.permissions.length, PERMISSIONS.length);
  assert.match(res.headers.get("set-cookie"), /authToken=.+HttpOnly/);
  owner = { id: res.body.user.id, token: res.body.token };
  assert.equal((await api("GET", "/auth/setup-status")).body.needsSetup, false);
});

test("everyone after that signs up as an attendee, active at once", async () => {
  const res = await api("POST", "/auth/register", {
    body: { email: "cust@gather.test", password: PASSWORD, fullName: "Carla Customer", phone: "+250 788 000 001" },
  });
  assert.equal(res.status, 201);
  assert.deepEqual(res.body.user.roles, [ROLE.CUSTOMER]);
  assert.deepEqual(res.body.user.permissions.sort(), [P.ATTEND_EVENTS, P.HELP_AT_EVENTS].sort());
  assert.equal(res.body.user.organiser, null);
  customer = { id: res.body.user.id, token: res.body.token };

  assert.equal((await api("GET", "/admin/users", { token: customer.token })).status, 403);
  assert.equal((await api("GET", "/admin/events", { token: customer.token })).status, 403);
  assert.equal((await api("GET", "/auth/me", { token: customer.token })).body.user.passwordHash, undefined);

  const dup = await api("POST", "/auth/register", { body: { email: "CUST@gather.test", password: PASSWORD, fullName: "Again" } });
  assert.equal(dup.status, 409);
  const weak = await api("POST", "/auth/register", { body: { email: "x@gather.test", password: "short", fullName: "X" } });
  assert.equal(weak.status, 400);
});

test("login: wrong password and unknown email look the same; suspended accounts are told", async () => {
  const wrong = await api("POST", "/auth/login", { body: { email: "cust@gather.test", password: "wrong-password" } });
  const unknown = await api("POST", "/auth/login", { body: { email: "nobody@gather.test", password: "wrong-password" } });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.message, unknown.body.message);
});

test("the super admin is invisible to other staff", async () => {
  admin = await userWithRole("admin", ROLE.ADMIN);
  agent = await userWithRole("agent", ROLE.AGENT);

  const users = await api("GET", "/admin/users", { token: admin.token });
  assert.equal(users.status, 200);
  assert.ok(!users.body.users.some((u) => u.id === owner.id));
  assert.equal((await api("GET", `/admin/users/${owner.id}`, { token: admin.token })).status, 404);
  const roles = await api("GET", "/admin/roles", { token: admin.token });
  assert.ok(!roles.body.roles.some((r) => r.name === ROLE.SUPER_ADMIN));
});

test("tiers: only the super admin makes admins; admins make agents and act only below them", async () => {
  const asAdmin = await api("POST", "/admin/users", {
    token: admin.token,
    body: { email: "admin2@gather.test", password: PASSWORD, fullName: "Second Admin", roleIds: [roleId.admin] },
  });
  assert.equal(asAdmin.status, 403);

  const byOwner = await api("POST", "/admin/users", {
    token: owner.token,
    body: { email: "admin2@gather.test", password: PASSWORD, fullName: "Second Admin", roleIds: [roleId.admin] },
  });
  assert.equal(byOwner.status, 201);
  const admin2Id = byOwner.body.user.id;

  // admins do not act on each other
  assert.equal((await api("PUT", `/admin/users/${admin2Id}/suspend`, { token: admin.token })).status, 403);

  const newAgent = await api("POST", "/admin/users", {
    token: admin.token,
    body: { email: "agent2@gather.test", password: PASSWORD, fullName: "Second Agent", roleIds: [roleId[ROLE.AGENT]] },
  });
  assert.equal(newAgent.status, 201);

  // agents have no access to account management at all
  assert.equal((await api("GET", "/admin/users", { token: agent.token })).status, 403);
});

test("suspending an account signs it out at once; you cannot suspend yourself", async () => {
  const target = await userWithRole("temp", ROLE.AGENT);
  assert.equal((await api("GET", "/admin/events", { token: target.token })).status, 200);
  assert.equal((await api("PUT", `/admin/users/${target.id}/suspend`, { token: admin.token })).status, 200);
  assert.equal((await api("GET", "/admin/events", { token: target.token })).status, 401);
  const login = await api("POST", "/auth/login", { body: { email: "temp@gather.test", password: PASSWORD } });
  assert.equal(login.status, 403);

  assert.equal((await api("PUT", `/admin/users/${admin.id}/suspend`, { token: admin.token })).status, 400);
});

test("soft delete and restore keep the account", async () => {
  const target = await userWithRole("gone", ROLE.CUSTOMER);
  assert.equal((await api("DELETE", `/admin/users/${target.id}`, { token: admin.token })).status, 200);
  assert.equal((await api("GET", `/admin/users/${target.id}`, { token: admin.token })).status, 404);
  const deleted = await api("GET", "/admin/users?deleted=true", { token: admin.token });
  assert.ok(deleted.body.users.some((u) => u.id === target.id));
  assert.equal((await api("PUT", `/admin/users/${target.id}/restore`, { token: admin.token })).status, 200);
  assert.equal((await api("GET", `/admin/users/${target.id}`, { token: admin.token })).status, 200);
});

test("custom roles hold only permissions of their level, and only what the creator holds", async () => {
  const tooHigh = await api("POST", "/admin/roles", {
    token: admin.token,
    body: { name: "senior_agent", tier: "agent", permissionIds: [permissionId.manage_users] },
  });
  assert.equal(tooHigh.status, 400);

  const custOnly = await api("POST", "/admin/roles", {
    token: admin.token,
    body: { name: "agent_portal", tier: "agent", permissionIds: [permissionId.attend_events] },
  });
  assert.equal(custOnly.status, 400);

  const peer = await api("POST", "/admin/roles", { token: admin.token, body: { name: "co_admin", tier: "admin", permissionIds: [] } });
  assert.equal(peer.status, 403);

  const ok = await api("POST", "/admin/roles", {
    token: admin.token,
    body: { name: "Triage Agent", tier: "agent", permissionIds: [permissionId.run_events] },
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.role.name, "triage_agent");

  // system roles stay on and keep their names
  assert.equal((await api("PUT", `/admin/roles/${roleId[ROLE.AGENT]}/deactivate`, { token: admin.token })).status, 409);
  assert.equal((await api("PUT", `/admin/roles/${roleId[ROLE.AGENT]}`, { token: admin.token, body: { name: "helper" } })).status, 409);
});

test("a deactivated role grants nothing on the next request", async () => {
  const role = await api("POST", "/admin/roles", {
    token: admin.token,
    body: { name: "night_shift", tier: "agent", permissionIds: [permissionId.run_events] },
  });
  const night = await userWithRole("night", ROLE.AGENT);
  await pool.query("DELETE FROM user_role WHERE user_id = ?", [night.id]);
  await pool.query("INSERT INTO user_role (user_id, role_id) VALUES (?, ?)", [night.id, role.body.role.id]);

  assert.equal((await api("GET", "/admin/events", { token: night.token })).status, 200);
  assert.equal((await api("PUT", `/admin/roles/${role.body.role.id}/deactivate`, { token: admin.token })).status, 200);
  assert.equal((await api("GET", "/admin/events", { token: night.token })).status, 403);
});

test("restarting re-syncs the catalog without undoing an admin's change", async () => {
  // an admin takes run_events away from organisers...
  assert.equal((await api("PUT", `/admin/roles/${roleId[ROLE.AGENT]}/permissions`, { token: admin.token, body: { permissionIds: [] } })).status, 200);
  await seedAccessControl();
  const role = await api("GET", `/admin/roles/${roleId[ROLE.AGENT]}`, { token: admin.token });
  // ...and the next start does not give it back
  assert.deepEqual(role.body.permissions, []);
  await api("PUT", `/admin/roles/${roleId[ROLE.AGENT]}/permissions`, { token: admin.token, body: { permissionIds: [permissionId.run_events] } });
});

test("profile and password: changing the password signs out other sessions", async () => {
  const second = await api("POST", "/auth/login", { body: { email: "cust@gather.test", password: PASSWORD } });
  const profile = await api("PUT", "/auth/profile", { token: customer.token, body: { fullName: "Carla C. Customer" } });
  assert.equal(profile.status, 200);
  assert.equal(profile.body.user.fullName, "Carla C. Customer");

  const wrong = await api("POST", "/auth/change-password", { token: customer.token, body: { currentPassword: "nope-nope", newPassword: "another-good-one" } });
  assert.equal(wrong.status, 400);
  const changed = await api("POST", "/auth/change-password", { token: customer.token, body: { currentPassword: PASSWORD, newPassword: "another-good-one" } });
  assert.equal(changed.status, 200);
  assert.equal((await api("GET", "/auth/me", { token: customer.token })).status, 200);
  assert.equal((await api("GET", "/auth/me", { token: second.body.token })).status, 401);
});

test("staff changes are written to the audit log; the super admin's are hidden from admins", async () => {
  const log = await api("GET", "/admin/audit", { token: admin.token });
  assert.equal(log.status, 200);
  const actions = log.body.entries.map((e) => e.action);
  assert.ok(actions.includes("Created an account"));
  assert.ok(actions.includes("Created a role"));
  assert.ok(!log.body.entries.some((e) => e.actorId === owner.id));
  const details = log.body.entries.find((e) => e.action === "Created an account").details;
  assert.equal(details.password, "(hidden)");

  const ownerView = await api("GET", "/admin/audit", { token: owner.token });
  assert.ok(ownerView.body.entries.some((e) => e.actorId === owner.id));
  assert.equal((await api("GET", "/admin/audit", { token: agent.token })).status, 403);

  assert.equal((await api("POST", "/auth/logout", { token: agent.token })).status, 200);
  assert.equal((await api("GET", "/auth/me", { token: agent.token })).status, 401);
});
