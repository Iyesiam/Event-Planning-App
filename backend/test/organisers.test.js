// Organiser sign-up, review by the admins, and what the organiser role opens.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { P, ROLE } from "../src/config/permissions.js";
import { PASSWORD, startSuite } from "./helpers.js";

const { api, userWithRole, makeAttendee, stop } = await startSuite();
after(stop);

let owner;
let admin;
let applicant;

test("the owner first; then an organiser signs up through their own flow and waits", async () => {
  // even when the very first sign-up says "organiser", the owner becomes the super admin
  const first = await api("POST", "/auth/register", { body: { accountType: "organiser", email: "owner@gather.test", password: PASSWORD, fullName: "The Owner", organisationName: "Owner Ltd" } });
  assert.equal(first.status, 201);
  assert.deepEqual(first.body.user.roles, [ROLE.SUPER_ADMIN]);
  assert.equal(first.body.user.organiser, null);
  owner = { id: first.body.user.id, token: first.body.token };
  admin = await userWithRole("admin", ROLE.ADMIN);

  const missing = await api("POST", "/auth/register", { body: { accountType: "organiser", email: "kim@gather.test", password: PASSWORD, fullName: "Kim Organiser" } });
  assert.equal(missing.status, 400, "the organisation name is required");
  assert.equal((await api("POST", "/auth/register", { body: { accountType: "boss", email: "k2@gather.test", password: PASSWORD, fullName: "K" } })).status, 400);

  const res = await api("POST", "/auth/register", {
    body: { accountType: "organiser", email: "kim@gather.test", password: PASSWORD, fullName: "Kim Organiser", organisationName: "Kigali Tech Hub", website: "https://example.org" },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.deepEqual(res.body.user.roles, [ROLE.CUSTOMER]);
  assert.equal(res.body.user.organiser.status, "pending");
  assert.match(res.body.message, /review/);
  applicant = { id: res.body.user.id, token: res.body.token };

  // pending: an attendee for now, no event tools yet
  assert.equal((await api("POST", "/admin/events", { token: applicant.token, body: { title: "Too soon" } })).status, 403);
  assert.equal((await api("GET", "/me/organiser", { token: applicant.token })).body.organiser.organisationName, "Kigali Tech Hub");
});

test("admins see the applications, pending first; organisers cannot review", async () => {
  const list = await api("GET", "/admin/organisers", { token: admin.token });
  assert.equal(list.status, 200);
  assert.equal(list.body.organisers[0].userId, applicant.id);
  assert.equal(list.body.counts.pending, 1);
  assert.ok(!list.body.organisers.some((o) => o.userId === owner.id));
  assert.equal((await api("GET", "/admin/organisers", { token: applicant.token })).status, 403);
});

test("rejecting needs a reason; the applicant can send it again", async () => {
  assert.equal((await api("PUT", `/admin/organisers/${applicant.id}/reject`, { token: admin.token, body: {} })).status, 400);
  const rejected = await api("PUT", `/admin/organisers/${applicant.id}/reject`, { token: admin.token, body: { note: "Add your website" } });
  assert.equal(rejected.status, 200);
  const me = await api("GET", "/auth/me", { token: applicant.token });
  assert.equal(me.body.user.organiser.status, "rejected");
  assert.equal(me.body.user.organiser.decisionNote, "Add your website");

  const again = await api("PUT", "/me/organiser", { token: applicant.token, body: { organisationName: "Kigali Tech Hub", website: "https://kth.example.org" } });
  assert.equal(again.status, 200);
  assert.equal(again.body.organiser.status, "pending");
});

test("approval gives the organiser role at once, next to the attendee one", async () => {
  const approved = await api("PUT", `/admin/organisers/${applicant.id}/approve`, { token: admin.token });
  assert.equal(approved.status, 200);
  const me = await api("GET", "/auth/me", { token: applicant.token });
  assert.deepEqual(me.body.user.roles.sort(), [ROLE.AGENT, ROLE.CUSTOMER].sort());
  assert.ok(me.body.user.permissions.includes(P.RUN_EVENTS));
  assert.ok(me.body.user.permissions.includes(P.ATTEND_EVENTS));
  assert.equal((await api("GET", "/admin/events", { token: applicant.token })).status, 200);

  // an approved organiser edits their profile without going back to pending
  const profile = await api("PUT", "/me/organiser", { token: applicant.token, body: { organisationName: "KTH Events", about: "Meetups for builders" } });
  assert.equal(profile.body.organiser.status, "approved");
  assert.equal(profile.body.organiser.organisationName, "KTH Events");
});

test("suspending takes the role away on the next request; reinstating gives it back", async () => {
  assert.equal((await api("PUT", `/admin/organisers/${applicant.id}/suspend`, { token: admin.token, body: { note: "Complaints" } })).status, 200);
  assert.equal((await api("GET", "/admin/events", { token: applicant.token })).status, 403);
  // still an attendee
  assert.equal((await api("GET", "/me/registrations", { token: applicant.token })).status, 200);
  assert.equal((await api("PUT", "/me/organiser", { token: applicant.token, body: { organisationName: "Sneaky" } })).status, 409);

  assert.equal((await api("PUT", `/admin/organisers/${applicant.id}/reinstate`, { token: admin.token })).status, 200);
  assert.equal((await api("GET", "/admin/events", { token: applicant.token })).status, 200);
});

test("an attendee can apply later from their profile; nobody reviews their own", async () => {
  const later = await makeAttendee("later");
  assert.equal((await api("GET", "/me/organiser", { token: later.token })).body.organiser, null);
  const applied = await api("PUT", "/me/organiser", { token: later.token, body: { organisationName: "Later Co" } });
  assert.equal(applied.status, 200);
  assert.equal(applied.body.organiser.status, "pending");
  assert.equal((await api("PUT", `/admin/organisers/${later.id}/approve`, { token: later.token })).status, 403);

  const log = await api("GET", "/admin/audit", { token: admin.token });
  assert.ok(log.body.entries.some((e) => e.action === "Approved an organiser"));
  assert.ok(log.body.entries.some((e) => e.action === "Suspended an organiser"));
});
