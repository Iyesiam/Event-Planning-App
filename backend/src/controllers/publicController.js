import { CURRENCY_NAMES, DEFAULT_CURRENCY } from "../config/currencies.js";
import { findEventBySlug, listCategories, listEvents, listSessions, listSpeakers, listTicketTypes } from "../db/events.js";
import { findOrganiser } from "../db/organisers.js";
import { findUserRegistration } from "../db/registrations.js";
import { canManageEvent } from "../services/eventAccess.js";
import { HttpError } from "../utils/http.js";
import { oneOf, parseId, parsePaging, parseSearch } from "../utils/validate.js";

// What everyone sees, with or without an account: the published events, their
// agenda, speakers and tickets. A signed-in visitor also sees their own
// registration on an event's page.

/** An event in a public list: no organiser-only details. */
const forList = ({ cancelReason, coverUploadId: _c, onlineLink: _o, isListed: _l, createdAt: _cr, updatedAt: _u, organiserPerson: _p, checkedInCount: _ci, ...e }) => ({
  ...e,
  cancelReason: e.status === "cancelled" ? cancelReason : null,
});

// GET /public/currencies — the currencies an event can be priced in
export async function currencies(req, res) {
  res.json({ default: DEFAULT_CURRENCY, currencies: Object.entries(CURRENCY_NAMES).map(([code, name]) => ({ code, name })) });
}

// GET /public/categories
export async function categories(req, res) {
  res.json({ categories: await listCategories() });
}

// GET /public/events?search=&categoryId=&when=upcoming|today|week|month|past&price=free|paid&page=&limit=
export async function events(req, res) {
  const result = await listEvents({
    scope: "public",
    search: parseSearch(req.query.search),
    categoryId: req.query.categoryId ? parseId(req.query.categoryId, "category") : undefined,
    when: oneOf(req.query.when, ["upcoming", "today", "week", "month", "past"], "time", "upcoming"),
    price: oneOf(req.query.price, ["free", "paid"], "price"),
    ...parsePaging(req.query, { defaultLimit: 12 }),
  });
  res.json({ ...result, events: result.events.map(forList) });
}

// GET /public/highlights — the landing page: what is coming up next, and the categories
export async function highlights(req, res) {
  const [upcoming, cats] = await Promise.all([listEvents({ scope: "public", when: "upcoming", page: 1, limit: 8 }), listCategories()]);
  res.json({ events: upcoming.events.map(forList), upcomingTotal: upcoming.total, categories: cats });
}

// GET /public/events/:slug — the event's page. Drafts open only for the people who run them (a preview).
export async function event(req, res) {
  const found = await findEventBySlug(String(req.params.slug).slice(0, 140));
  const manager = req.user && found && canManageEvent(req.user, found);
  if (!found || (found.status === "draft" && !manager)) throw new HttpError(404, "This event does not exist or is no longer online");

  const [ticketTypes, speakers, sessions, organiser, mine] = await Promise.all([
    listTicketTypes(found.id, { activeOnly: true }),
    listSpeakers(found.id),
    listSessions(found.id),
    findOrganiser(found.organiserId),
    req.user ? findUserRegistration(found.id, req.user.id) : null,
  ]);
  const holdsPlace = mine?.status === "registered";
  const byId = new Map(speakers.map((s) => [s.id, s]));

  res.json({
    event: {
      ...forList(found),
      // the online link is for the people coming
      onlineLink: holdsPlace || manager ? found.onlineLink : null,
      hasOnlineLink: !!found.onlineLink,
    },
    preview: found.status === "draft",
    ticketTypes: ticketTypes.map(({ registeredCount: _r, waitlistCount: _w, isActive: _a, eventId: _e, ...t }) => ({ ...t, soldOut: t.left === 0 })),
    speakers: speakers.map(({ photoUploadId: _p, eventId: _e, ...s }) => s),
    agenda: sessions.map(({ checkedInCount: _c, eventId: _e, speakerIds, ...s }) => ({
      ...s,
      speakers: speakerIds.map((id) => byId.get(id)).filter(Boolean).map((sp) => ({ id: sp.id, fullName: sp.fullName, photoUrl: sp.photoUrl })),
    })),
    organiser: organiser ? { name: organiser.organisationName, about: organiser.about, website: organiser.website, logoUrl: organiser.logoUrl } : { name: found.organiserPerson },
    myRegistration: mine
      ? { ...mine, ticketKey: holdsPlace && found.status === "published" ? mine.ticketKey : null }
      : null,
  });
}
