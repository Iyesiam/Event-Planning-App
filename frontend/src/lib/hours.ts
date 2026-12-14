import type { Hours } from "./shop";

// Opening hours on this side: the times a customer can choose for a later
// pick-up or delivery. Branches keep Rwanda's local time (the backend's
// LOCAL_UTC_OFFSET); the server checks again when the order is placed.

export const LOCAL_OFFSET_MINUTES = 120;
const DAY = 1440;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

function weekMinute(date: Date) {
  const local = new Date(date.getTime() + LOCAL_OFFSET_MINUTES * 60_000);
  return ((local.getUTCDay() + 6) % 7) * DAY + local.getUTCHours() * 60 + local.getUTCMinutes();
}

export function isOpenAt(hours: Hours, date: Date) {
  const minute = weekMinute(date);
  return hours.some((h) => {
    const start = h.weekday * DAY + toMinutes(h.opens);
    const end = start + ((toMinutes(h.closes) - toMinutes(h.opens) + DAY) % DAY || DAY);
    return (minute >= start && minute < end) || (end > 7 * DAY && minute + 7 * DAY < end);
  });
}

/** Every quarter hour from 15 minutes from now to two days ahead when the branch is open. */
export function laterSlots(hours: Hours, now = new Date()): Date[] {
  const quarter = 15 * 60_000;
  const first = Math.ceil((now.getTime() + 20 * 60_000) / quarter) * quarter;
  const slots: Date[] = [];
  for (let t = first; t < now.getTime() + 2 * DAY * 60_000; t += quarter) {
    const d = new Date(t);
    if (isOpenAt(hours, d)) slots.push(d);
  }
  return slots;
}

/** "14:30", "Tomorrow 08:00", "Saturday 18:00", in Rwanda's time. */
export function timeInWords(iso: string | Date, now = new Date()) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const local = new Date(d.getTime() + LOCAL_OFFSET_MINUTES * 60_000);
  const today = new Date(now.getTime() + LOCAL_OFFSET_MINUTES * 60_000);
  const time = `${String(local.getUTCHours()).padStart(2, "0")}:${String(local.getUTCMinutes()).padStart(2, "0")}`;
  const days = Math.round(
    (Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) / 86400_000,
  );
  if (days === 0) return time;
  if (days === 1) return `Tomorrow ${time}`;
  return `${WEEKDAYS[(local.getUTCDay() + 6) % 7]} ${time}`;
}

/** "Open until 22:00", "Opens tomorrow 08:00", "Paused until 14:30": a branch's state in a few words. */
export function stateInWords(state: { open: boolean; paused: boolean; opensAt: string | null; closesAt: string | null; pausedUntil: string | null }) {
  if (state.open && state.paused && state.pausedUntil) return `Busy: orders again at ${timeInWords(state.pausedUntil)}`;
  if (state.open) return state.closesAt ? `Open until ${timeInWords(state.closesAt)}` : "Open";
  if (!state.opensAt) return "Closed";
  // "opens at 08:00", "opens tomorrow at 08:00", "opens Saturday at 08:00"
  const words = timeInWords(state.opensAt).replace(/^Tomorrow /, "tomorrow at ").replace(/^(\d)/, "at $1").replace(/^([A-Z][a-z]+day) /, "$1 at ");
  return `Closed · opens ${words}`;
}
