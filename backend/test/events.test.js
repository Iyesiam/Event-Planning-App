// Events from draft to the door: the organiser's tools, the public pages,
// registering (places, waiting list, prices), and check-in.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { ROLE } from "../src/config/permissions.js";
import { PASSWORD, startSuite } from "./helpers.js";

const { api, userWithRole, makeOrganiser, makeEvent, makeAttendee, inDays, stop, pool, baseUrl } = await startSuite();
after(stop);

let admin;
let kim; // organiser
let lee; // another organiser
let ana;
let ben;
let cy;
let helper;

test("setup: owner, admin, two organisers, attendees", async () => {
  await api("POST", "/auth/register", { body: { email: "owner@gather.test", password: PASSWORD, fullName: "The Owner" } });
  admin = await userWithRole("admin", ROLE.ADMIN);
  kim = await makeOrganiser("kim", admin.token);
  lee = await makeOrganiser("lee", admin.token);
  ana = await makeAttendee("ana");
  ben = await makeAttendee("ben");
  cy = await makeAttendee("cy");
  helper = await makeAttendee("helper");
});

test("a new event is a draft with a free ticket; publishing checks it is ready", async () => {
  const bad = await api("POST", "/admin/events", { token: kim.token, body: { title: "Backwards", startsAt: inDays(3), endsAt: inDays(2) } });
  assert.equal(bad.status, 400);
  const noZone = await api("POST", "/admin/events", { token: kim.token, body: { title: "No zone", startsAt: "2027-01-10T09:00", endsAt: "2027-01-10T17:00" } });
  assert.equal(noZone.status, 400);

  const page = await api("POST", "/admin/events", { token: kim.token, body: { title: "Kigali Tech Summit", startsAt: inDays(10), endsAt: inDays(11), currency: "RWF" } });
  assert.equal(page.status, 201, JSON.stringify(page.body));
  assert.equal(page.body.event.status, "draft");
  assert.equal(page.body.event.slug, "kigali-tech-summit");
  assert.deepEqual(page.body.ticketTypes.map((t) => [t.name, t.price]), [["General admission", 0]]);

  const id = page.body.event.id;
  const notReady = await api("PUT", `/admin/events/${id}/publish`, { token: kim.token });
  assert.equal(notReady.status, 409);
  assert.deepEqual(notReady.body.problems, ["add a venue or an online link"]);

  // drafts are not public, except as a preview for their organiser
  assert.equal((await api("GET", "/public/events/kigali-tech-summit")).status, 404);
  assert.equal((await api("GET", "/public/events/kigali-tech-summit", { token: kim.token })).body.preview, true);

  await api("PUT", `/admin/events/${id}`, { token: kim.token, body: { venueName: "Kigali Convention Centre", onlineLink: "https://meet.example.org/kts" } });
  const published = await api("PUT", `/admin/events/${id}/publish`, { token: kim.token });
  assert.equal(published.status, 200);
  assert.equal(published.body.event.status, "published");

  // the same title gets a free address
  const twin = await makeEvent(kim.token, { title: "Kigali Tech Summit" });
  assert.equal(twin.event.slug, "kigali-tech-summit-2");
});

test("organisers see only their own events; admins see all", async () => {
  const leeEvent = await makeEvent(lee.token, { title: "Lee's Meetup" }, { publish: true });
  const kimEvents = await api("GET", "/admin/events", { token: kim.token });
  assert.ok(kimEvents.body.events.every((e) => e.organiserId === kim.id));
  assert.equal(kimEvents.body.counts.draft, 1);
  assert.equal((await api("GET", `/admin/events/${leeEvent.event.id}`, { token: kim.token })).status, 404);
  assert.equal((await api("PUT", `/admin/events/${leeEvent.event.id}`, { token: kim.token, body: { title: "Mine now" } })).status, 404);

  const all = await api("GET", "/admin/events", { token: admin.token });
  assert.ok(all.body.events.some((e) => e.organiserId === lee.id) && all.body.events.some((e) => e.organiserId === kim.id));
  assert.equal((await api("GET", "/admin/events", { token: ana.token })).status, 403);
});

test("the agenda: sessions inside the event's times, with the event's own speakers", async () => {
  const { event } = await makeEvent(kim.token, { title: "Agenda Day", startsAt: inDays(20), endsAt: inDays(20.5) });
  const sp = await api("POST", `/admin/events/${event.id}/speakers`, { token: kim.token, body: { fullName: "Dr Aline Uwase", jobTitle: "CTO" } });
  assert.equal(sp.status, 201);
  const speakerId = sp.body.speakers[0].id;

  const outside = await api("POST", `/admin/events/${event.id}/sessions`, { token: kim.token, body: { title: "Too early", startsAt: inDays(19), endsAt: inDays(19.1) } });
  assert.equal(outside.status, 400);
  const leeSpeaker = await api("POST", `/admin/events/${(await makeEvent(lee.token)).event.id}/speakers`, { token: lee.token, body: { fullName: "Not Kim's" } });
  const foreign = await api("POST", `/admin/events/${event.id}/sessions`, {
    token: kim.token,
    body: { title: "Keynote", startsAt: inDays(20.1), endsAt: inDays(20.15), speakerIds: [leeSpeaker.body.speakers[0].id] },
  });
  assert.equal(foreign.status, 400);

  const ok = await api("POST", `/admin/events/${event.id}/sessions`, { token: kim.token, body: { title: "Keynote", room: "Hall A", startsAt: inDays(20.1), endsAt: inDays(20.15), speakerIds: [speakerId] } });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.deepEqual(ok.body.sessions[0].speakerIds, [speakerId]);

  await api("PUT", `/admin/events/${event.id}/publish`, { token: kim.token });
  const pub = await api("GET", `/public/events/${event.slug}`);
  assert.equal(pub.body.agenda[0].speakers[0].fullName, "Dr Aline Uwase");
  assert.equal(pub.body.organiser.name, "kim Events Ltd");
});

test("public list: published and listed only, with filters", async () => {
  const hidden = await makeEvent(kim.token, { title: "Private Dinner", isListed: false }, { publish: true });
  const list = await api("GET", "/public/events?limit=50");
  assert.equal(list.status, 200);
  const titles = list.body.events.map((e) => e.title);
  assert.ok(titles.includes("Kigali Tech Summit"));
  assert.ok(!titles.includes("Private Dinner"), "unlisted events are not in the list...");
  assert.equal((await api("GET", `/public/events/${hidden.event.slug}`)).status, 200, "...but open by their link");
  assert.ok(list.body.events.every((e) => e.status !== "draft"));
  assert.equal(list.body.events[0].onlineLink, undefined);

  const search = await api("GET", "/public/events?search=summit");
  assert.deepEqual(search.body.events.map((e) => e.title), ["Kigali Tech Summit"]);
  assert.equal((await api("GET", "/public/events?price=paid")).body.total, 0);
  assert.equal((await api("GET", "/public/events?when=past")).body.total, 0);
  assert.equal((await api("GET", "/public/events?when=someday")).status, 400);
  assert.ok((await api("GET", "/public/categories")).body.categories.length >= 8);
});

test("registering: a place and a ticket; the online link only for people coming; one per person", async () => {
  const { event } = await api("GET", "/public/events/kigali-tech-summit").then((r) => r.body);
  assert.equal(event.onlineLink, null);
  assert.equal(event.hasOnlineLink, true);

  const reg = await api("POST", "/me/registrations", { token: ana.token, body: { eventId: event.id } });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  assert.equal(reg.body.registration.status, "registered");
  assert.equal(reg.body.registration.paymentStatus, "not_required");
  assert.match(reg.body.registration.ticketKey, /^[\w-]{32}$/);

  const page = await api("GET", "/public/events/kigali-tech-summit", { token: ana.token });
  assert.equal(page.body.event.onlineLink, "https://meet.example.org/kts");
  assert.equal(page.body.myRegistration.ticketKey, reg.body.registration.ticketKey);

  assert.equal((await api("POST", "/me/registrations", { token: ana.token, body: { eventId: event.id } })).status, 409);
  // drafts take nobody
  const draft = await makeEvent(kim.token);
  assert.equal((await api("POST", "/me/registrations", { token: ana.token, body: { eventId: draft.event.id } })).status, 404);
});

test("full: the waiting list, moved up in order when a place frees", async () => {
  const { event } = await makeEvent(kim.token, { title: "Small Room", capacity: 1 }, { publish: true });
  const a = await api("POST", "/me/registrations", { token: ana.token, body: { eventId: event.id } });
  const b = await api("POST", "/me/registrations", { token: ben.token, body: { eventId: event.id } });
  const c = await api("POST", "/me/registrations", { token: cy.token, body: { eventId: event.id } });
  assert.equal(a.body.registration.status, "registered");
  assert.equal(b.body.registration.status, "waitlisted");
  assert.equal(b.body.registration.ticketKey, null, "no ticket without a place");
  assert.equal(c.body.registration.status, "waitlisted");

  const pub = await api("GET", `/public/events/${event.slug}`);
  assert.equal(pub.body.event.spotsLeft, 0);

  // Ana cancels: Ben (first in the queue) gets the place, not Cy
  assert.equal((await api("PUT", `/me/registrations/${a.body.registration.id}/cancel`, { token: ana.token })).status, 200);
  const benNow = (await api("GET", "/me/registrations", { token: ben.token })).body.registrations.find((r) => r.eventId === event.id);
  assert.equal(benNow.status, "registered");
  assert.ok(benNow.ticketKey);
  const cyNow = (await api("GET", "/me/registrations", { token: cy.token })).body.registrations.find((r) => r.eventId === event.id);
  assert.equal(cyNow.status, "waitlisted");

  // a bigger room lets Cy in
  await api("PUT", `/admin/events/${event.id}`, { token: kim.token, body: { capacity: 5 } });
  const cyAfter = (await api("GET", "/me/registrations", { token: cy.token })).body.registrations.find((r) => r.eventId === event.id);
  assert.equal(cyAfter.status, "registered");

  // Ana registers again: a new key, at the back of the queue (there is room now)
  const again = await api("POST", "/me/registrations", { token: ana.token, body: { eventId: event.id } });
  assert.equal(again.status, 201);
  assert.notEqual(again.body.registration.ticketKey, a.body.registration.ticketKey);
});

test("prices: the price is kept on the registration; the organiser marks payment; currency locks", async () => {
  const page = await makeEvent(kim.token, { title: "Paid Workshop", currency: "RWF" });
  const id = page.event.id;
  const general = page.ticketTypes[0].id;
  assert.equal((await api("POST", `/admin/events/${id}/tickets`, { token: kim.token, body: { name: "VIP", price: 10.5 } })).status, 400, "RWF has no cents");
  const vip = await api("POST", `/admin/events/${id}/tickets`, { token: kim.token, body: { name: "VIP", price: 15000, quantity: 1 } });
  assert.equal(vip.status, 201);
  const vipId = vip.body.ticketTypes.find((t) => t.name === "VIP").id;
  await api("PUT", `/admin/events/${id}/publish`, { token: kim.token });

  assert.equal((await api("POST", "/me/registrations", { token: ana.token, body: { eventId: id } })).status, 400, "two tickets: choose one");
  const reg = await api("POST", "/me/registrations", { token: ana.token, body: { eventId: id, ticketTypeId: vipId } });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.registration.price, 15000);
  assert.equal(reg.body.registration.currency, "RWF");
  assert.equal(reg.body.registration.paymentStatus, "unpaid");

  // VIP sold out: Ben waits for VIP, though General has room
  const benVip = await api("POST", "/me/registrations", { token: ben.token, body: { eventId: id, ticketTypeId: vipId } });
  assert.equal(benVip.body.registration.status, "waitlisted");
  const pub = await api("GET", `/public/events/${page.event.slug}`);
  assert.equal(pub.body.ticketTypes.find((t) => t.id === vipId).soldOut, true);
  assert.equal(pub.body.event.isFree, false);
  assert.equal(pub.body.ticketTypes.find((t) => t.id === general).soldOut, false);

  // a later price change does not change what Ana owes
  await api("PUT", `/admin/events/${id}/tickets/${vipId}`, { token: kim.token, body: { price: 20000 } });
  const list = await api("GET", `/admin/events/${id}/registrations?status=registered`, { token: kim.token });
  assert.equal(list.body.registrations[0].price, 15000);
  assert.equal(list.body.registrations[0].ticketKey, undefined, "organisers never see ticket keys");
  assert.equal(list.body.counts.unpaid, 1);

  assert.equal((await api("PUT", `/admin/events/${id}`, { token: kim.token, body: { currency: "USD" } })).status, 409);
  assert.equal((await api("DELETE", `/admin/events/${id}/tickets/${vipId}`, { token: kim.token })).status, 409, "people hold it");

  const paid = await api("PUT", `/admin/events/${id}/registrations/${reg.body.registration.id}/payment`, { token: kim.token, body: { status: "paid", note: "MoMo ref 123" } });
  assert.equal(paid.status, 200);
  assert.equal(paid.body.registration.paymentStatus, "paid");
  assert.ok(paid.body.registration.paidAt);
  // another organiser cannot touch it
  assert.equal((await api("PUT", `/admin/events/${id}/registrations/${reg.body.registration.id}/payment`, { token: lee.token, body: { status: "unpaid" } })).status, 404);
});

test("check-in: scan, already in, unpaid at the door, wrong event, undo", async () => {
  const page = await makeEvent(kim.token, { title: "Door Night" });
  const id = page.event.id;
  await api("POST", `/admin/events/${id}/tickets`, { token: kim.token, body: { name: "Paid", price: 5000 } });
  await api("PUT", `/admin/events/${id}/tickets/${page.ticketTypes[0].id}`, { token: kim.token, body: { isActive: false } });
  await api("PUT", `/admin/events/${id}/publish`, { token: kim.token });
  const session = await api("POST", `/admin/events/${id}/sessions`, { token: kim.token, body: { title: "Opening", startsAt: inDays(7.1), endsAt: inDays(7.2) } });
  const sessionId = session.body.sessions[0].id;

  const reg = (await api("POST", "/me/registrations", { token: ben.token, body: { eventId: id } })).body.registration;
  assert.equal(reg.paymentStatus, "unpaid");

  // a helper added by email checks people in, but cannot take money
  assert.equal((await api("GET", `/admin/checkin/${id}`, { token: helper.token })).status, 404, "not a helper yet");
  assert.equal((await api("POST", `/admin/events/${id}/helpers`, { token: kim.token, body: { email: "nobody@gather.test" } })).status, 404);
  assert.equal((await api("POST", `/admin/events/${id}/helpers`, { token: kim.token, body: { email: "helper@gather.test" } })).status, 201);
  const mine = await api("GET", "/admin/checkin/events", { token: helper.token });
  assert.deepEqual(mine.body.events.map((e) => e.id), [id]);

  const unpaid = await api("POST", `/admin/checkin/${id}`, { token: helper.token, body: { ticketKey: reg.ticketKey } });
  assert.equal(unpaid.status, 409);
  assert.equal(unpaid.body.code, "UNPAID");
  assert.equal((await api("POST", `/admin/checkin/${id}`, { token: helper.token, body: { ticketKey: reg.ticketKey, markPaid: true } })).status, 403);

  const inNow = await api("POST", `/admin/checkin/${id}`, { token: kim.token, body: { ticketKey: reg.ticketKey, markPaid: true } });
  assert.equal(inNow.status, 200, JSON.stringify(inNow.body));
  assert.equal(inNow.body.alreadyCheckedIn, false);
  assert.equal(inNow.body.registration.paymentStatus, "paid");

  const twice = await api("POST", `/admin/checkin/${id}`, { token: helper.token, body: { ticketKey: reg.ticketKey } });
  assert.equal(twice.body.alreadyCheckedIn, true);

  // a ticket for another event, and a code that is no ticket at all
  const anaTicket = (await api("GET", "/me/registrations", { token: ana.token })).body.registrations.find((r) => r.eventTitle === "Kigali Tech Summit").ticketKey;
  assert.equal((await api("POST", `/admin/checkin/${id}`, { token: helper.token, body: { ticketKey: anaTicket } })).status, 409);
  assert.equal((await api("POST", `/admin/checkin/${id}`, { token: helper.token, body: { ticketKey: "x".repeat(32) } })).status, 404);
  assert.equal((await api("POST", `/admin/checkin/${id}`, { token: lee.token, body: { ticketKey: reg.ticketKey } })).status, 404, "another organiser's door");

  const intoSession = await api("POST", `/admin/checkin/${id}/sessions/${sessionId}`, { token: helper.token, body: { ticketKey: reg.ticketKey } });
  assert.equal(intoSession.status, 200);
  assert.equal(intoSession.body.alreadyCheckedIn, false);

  const summary = await api("GET", `/admin/checkin/${id}`, { token: helper.token });
  assert.equal(summary.body.counts.checkedIn, 1);
  assert.equal(summary.body.recent[0].attendeeName, "Ben Attendee");
  assert.equal(summary.body.sessions[0].checkedInCount, 1);
  assert.equal(summary.body.canMarkPaid, false);

  const found = await api("GET", `/admin/checkin/${id}/people?search=ben`, { token: helper.token });
  assert.equal(found.body.registrations[0].id, reg.id);

  assert.equal((await api("PUT", `/admin/checkin/${id}/registrations/${reg.id}/undo`, { token: helper.token })).status, 200);
  assert.equal((await api("GET", `/admin/checkin/${id}`, { token: helper.token })).body.counts.checkedIn, 0);

  // removed helpers lose the door at once
  await api("DELETE", `/admin/events/${id}/helpers/${helper.id}`, { token: kim.token });
  assert.equal((await api("GET", `/admin/checkin/${id}`, { token: helper.token })).status, 404);
});

test("cancelling an event: a reason everyone sees; no more registrations or check-ins", async () => {
  const { event } = await makeEvent(kim.token, { title: "Rained Out" }, { publish: true });
  const reg = (await api("POST", "/me/registrations", { token: cy.token, body: { eventId: event.id } })).body.registration;
  assert.equal((await api("PUT", `/admin/events/${event.id}/unpublish`, { token: kim.token })).status, 409, "people registered");
  assert.equal((await api("DELETE", `/admin/events/${event.id}`, { token: kim.token })).status, 409);
  assert.equal((await api("PUT", `/admin/events/${event.id}/cancel`, { token: kim.token, body: {} })).status, 400);
  assert.equal((await api("PUT", `/admin/events/${event.id}/cancel`, { token: kim.token, body: { reason: "Storm warning" } })).status, 200);

  const pub = await api("GET", `/public/events/${event.slug}`);
  assert.equal(pub.body.event.status, "cancelled");
  assert.equal(pub.body.event.cancelReason, "Storm warning");
  assert.equal((await api("POST", "/me/registrations", { token: ana.token, body: { eventId: event.id } })).status, 404);
  assert.equal((await api("POST", `/admin/checkin/${event.id}`, { token: kim.token, body: { registrationId: reg.id } })).status, 409);
  const cyTicket = (await api("GET", "/me/registrations", { token: cy.token })).body.registrations.find((r) => r.eventId === event.id);
  assert.equal(cyTicket.ticketKey, null);
  assert.equal(cyTicket.eventCancelReason, "Storm warning");
  assert.equal((await api("PUT", `/admin/events/${event.id}`, { token: kim.token, body: { title: "Back on" } })).status, 409);
});

test("a draft nobody registered for can be deleted; admins act on any event", async () => {
  const draft = await makeEvent(lee.token, { title: "Never mind" });
  assert.equal((await api("DELETE", `/admin/events/${draft.event.id}`, { token: lee.token })).status, 200);
  assert.equal((await api("GET", `/admin/events/${draft.event.id}`, { token: lee.token })).status, 404);

  const leeEvent = await makeEvent(lee.token, { title: "Off Topic" }, { publish: true });
  assert.equal((await api("PUT", `/admin/events/${leeEvent.event.id}/unpublish`, { token: admin.token })).status, 200);

  const overview = await api("GET", "/admin/overview", { token: admin.token });
  assert.equal(overview.status, 200);
  assert.ok(overview.body.registrations.registered > 0);
  assert.equal(overview.body.organisers.approved, 2);

  const log = await api("GET", "/admin/audit?limit=100", { token: admin.token });
  const actions = new Set(log.body.entries.map((e) => e.action));
  for (const a of ["Created an event", "Published an event", "Checked someone in", "Marked a registration's payment", "Cancelled an event"]) assert.ok(actions.has(a), a);

  const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM registrations");
  assert.ok(n > 0);
});

test("categories: admins keep them; organisers cannot", async () => {
  assert.equal((await api("POST", "/admin/categories", { token: kim.token, body: { name: "Gaming", icon: "gamepad" } })).status, 403);
  const added = await api("POST", "/admin/categories", { token: admin.token, body: { name: "Gaming", icon: "gamepad" } });
  assert.equal(added.status, 201);
  assert.equal((await api("POST", "/admin/categories", { token: admin.token, body: { name: "Gaming", icon: "gamepad" } })).status, 409);
  const off = await api("PUT", `/admin/categories/${added.body.category.id}`, { token: admin.token, body: { isActive: false } });
  assert.equal(off.body.category.isActive, false);
  assert.ok(!(await api("GET", "/public/categories")).body.categories.some((c) => c.name === "Gaming"));
  assert.equal((await api("POST", "/admin/events", { token: kim.token, body: { title: "Game Night", startsAt: inDays(5), endsAt: inDays(5.2), categoryId: added.body.category.id } })).status, 400);
});

test("ten people at the same instant for 3 places: exactly 3 get one", async () => {
  const { event } = await makeEvent(kim.token, { title: "Rush Hour", capacity: 3 }, { publish: true });
  const people = await Promise.all(Array.from({ length: 10 }, (_, i) => makeAttendee(`rush${i}`)));
  const results = await Promise.all(people.map((p) => api("POST", "/me/registrations", { token: p.token, body: { eventId: event.id } })));
  assert.ok(results.every((r) => r.status === 201), JSON.stringify(results.map((r) => r.status)));
  const statuses = results.map((r) => r.body.registration.status);
  assert.equal(statuses.filter((s) => s === "registered").length, 3);
  assert.equal(statuses.filter((s) => s === "waitlisted").length, 7);
});

test("a cover photo: uploaded, then claimed by the event with its token", async () => {
  // the smallest valid PNG
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  const form = new FormData();
  form.append("file", new Blob([png], { type: "image/png" }), "cover.png");
  const up = await fetch(`${baseUrl}/files`, { method: "POST", headers: { Authorization: `Bearer ${kim.token}` }, body: form });
  assert.equal(up.status, 201);
  const { file } = await up.json();

  const { event } = await makeEvent(kim.token, { title: "With Cover" });
  // someone else's upload token does not work
  assert.equal((await api("PUT", `/admin/events/${event.id}`, { token: kim.token, body: { cover: { id: file.id, claimToken: "wrong" } } })).status, 400);
  const saved = await api("PUT", `/admin/events/${event.id}`, { token: kim.token, body: { cover: { id: file.id, claimToken: file.claimToken } } });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.event.coverUrl, `/api/files/${file.id}`);
  const img = await fetch(`${baseUrl}/files/${file.id}`);
  assert.equal(img.headers.get("content-type"), "image/png");
});
