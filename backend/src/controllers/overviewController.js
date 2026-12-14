import { eventCounts, listEvents } from "../db/events.js";
import { organiserCounts } from "../db/organisers.js";
import { pool } from "../db/pool.js";
import { getUserStats } from "../db/users.js";

// GET /admin/overview — the admins' headline numbers (full dashboards come in step 6)
export async function getOverview(req, res) {
  const [accounts, organisers, events, next, [[registrations]]] = await Promise.all([
    getUserStats(),
    organiserCounts(),
    eventCounts(),
    listEvents({ scope: "manage", status: "published", when: "upcoming", page: 1, limit: 5 }),
    pool.query(
      `SELECT COALESCE(SUM(status = 'registered'), 0) AS registered,
              COALESCE(SUM(status = 'waitlisted'), 0) AS waitlisted,
              COALESCE(SUM(checked_in_at IS NOT NULL), 0) AS checkedIn,
              COALESCE(SUM(status <> 'cancelled' AND created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY), 0) AS thisWeek
       FROM registrations`,
    ),
  ]);
  res.json({
    accounts,
    organisers,
    events,
    registrations: Object.fromEntries(Object.entries(registrations).map(([k, v]) => [k, Number(v)])),
    nextEvents: next.events,
  });
}
