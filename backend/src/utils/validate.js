import { HttpError } from "./http.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

export const USER_STATUSES = ["pending", "active", "suspended"];

export function parseId(value, label = "id") {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, `Invalid ${label}`);
  return id;
}

/** An array of distinct positive integer ids. */
export function parseIdList(value, label) {
  if (!Array.isArray(value)) throw new HttpError(400, `${label} must be an array of ids`);
  return [...new Set(value.map((v) => parseId(v, label)))];
}

export function parseEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 191) throw new HttpError(400, "A valid email is required");
  return email;
}

/** Returns null for an empty value when the phone is optional. */
export function parsePhone(value, { required = false } = {}) {
  const phone = String(value ?? "").replace(/[\s-]/g, "");
  if (!phone) {
    if (required) throw new HttpError(400, "Phone number is required");
    return null;
  }
  if (!PHONE_RE.test(phone)) throw new HttpError(400, "Phone number must be 7 to 15 digits, optionally starting with +");
  return phone;
}

export function parsePassword(value, label = "Password") {
  if (typeof value !== "string" || value.length < 8) {
    throw new HttpError(400, `${label} must be at least 8 characters`);
  }
  // bcrypt ignores everything after 72 bytes
  if (Buffer.byteLength(value) > 72) throw new HttpError(400, `${label} must be at most 72 bytes`);
  return value;
}

export function parseName(value, label = "Full name") {
  const name = String(value ?? "").trim();
  if (!name || name.length > 191) throw new HttpError(400, `${label} is required (at most 191 characters)`);
  return name;
}

/** Required text between `min` and `max` characters, trimmed. */
export function parseText(value, label, { min = 1, max }) {
  const text = String(value ?? "").trim();
  if (text.length < min) throw new HttpError(400, `${label} is required`);
  if (text.length > max) throw new HttpError(400, `${label} must be at most ${max} characters`);
  return text;
}

/** Trimmed text, or null when empty. */
export function parseOptionalText(value, label, max = 191) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (text.length > max) throw new HttpError(400, `${label} must be at most ${max} characters`);
  return text;
}

/** One value of a fixed list; `fallback` when absent. */
export function oneOf(value, list, label, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (!list.includes(value)) throw new HttpError(400, `Invalid ${label}`);
  return value;
}

/** page and limit from the query string, within bounds. */
export function parsePaging(query, { defaultLimit = 20 } = {}) {
  return {
    page: Math.max(1, Number.parseInt(query.page, 10) || 1),
    limit: Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit)),
  };
}

/** A query-string search term, trimmed, or "". */
export function parseSearch(value) {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

/** A whole number from min to max, or `fallback` when empty (null allowed as fallback). */
export function parseInteger(value, label, { min = 0, max = 1_000_000_000, fallback } = {}) {
  if (value === undefined || value === null || value === "") {
    if (fallback !== undefined) return fallback;
    throw new HttpError(400, `${label} is required`);
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}`);
  return n;
}

/** A price in Rwandan francs: a whole number, at most 10 million. */
export const parsePrice = (value, label = "The price", options = {}) => parseInteger(value, label, { min: 0, max: 10_000_000, ...options });

/** true or false (a form's switch); `fallback` when absent. */
export function parseFlag(value, fallback) {
  if (value === undefined || value === null) return fallback;
  return value === true || value === 1 || value === "1" || value === "true";
}

/** A latitude or longitude, or null when both are empty. */
export function parseCoordinates(latitude, longitude, { required = false } = {}) {
  const empty = (v) => v === undefined || v === null || v === "";
  if (empty(latitude) && empty(longitude)) {
    if (required) throw new HttpError(400, "Choose the place on the map");
    return { latitude: null, longitude: null };
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) throw new HttpError(400, "Invalid map position");
  return { latitude: Math.round(lat * 1e6) / 1e6, longitude: Math.round(lng * 1e6) / 1e6 };
}

/** "Kimironko Branch" → "kimironko-branch", for addresses. */
export function slugify(text) {
  return String(text)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** An ISO 8601 date-time ("2026-12-20T09:00:00+02:00") as a Date; null when empty and not required. */
export function parseDateTime(value, label, { required = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw new HttpError(400, `${label} is required`);
    return null;
  }
  const text = String(value);
  // a time without a zone would be read in the server's zone: refuse it
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(text)) throw new HttpError(400, `${label} must be a date and time with its zone, like 2026-12-20T09:00:00+02:00`);
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) throw new HttpError(400, `${label} is not a real date`);
  date.setMilliseconds(0);
  return date;
}

/** A ticket price in `currency`: whole numbers for currencies without cents, else up to 2 decimals. */
export function parseMoney(value, currency, label = "The price", { whole = false } = {}) {
  if (value === undefined || value === null || value === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 100_000_000) throw new HttpError(400, `${label} must be a number from 0 to 100,000,000`);
  if (whole && !Number.isInteger(n)) throw new HttpError(400, `${label} must be a whole number in ${currency}`);
  if (Math.round(n * 100) !== n * 100 && Math.abs(Math.round(n * 100) - n * 100) > 1e-6) throw new HttpError(400, `${label} can have at most 2 decimals`);
  return Math.round(n * 100) / 100;
}

/** An http(s) link, or null when empty. */
export function parseUrl(value, label) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const text = String(value).trim();
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new HttpError(400, `${label} must be a web address starting with https://`);
  }
  if (!["http:", "https:"].includes(url.protocol) || text.length > 500) throw new HttpError(400, `${label} must be a web address starting with https://`);
  return url.toString();
}
