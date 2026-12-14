import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config();

// No fallbacks for anything that identifies or unlocks the database
function required(name) {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable ${name} (see backend/.env.example)`);
  }
  return value;
}

/** "true"/"false" and numbers mean what they say; anything else is a list of addresses or names. */
export function trustProxySetting(value) {
  if (!value) return "loopback";
  if (value === "true" || value === "false") return value === "true";
  return /^\d+$/.test(value) ? Number(value) : value;
}

/** "+02:00" → 120, "-05:30" → -330. */
function utcOffsetMinutes(value) {
  const m = /^([+-])(\d{2}):(\d{2})$/.exec(value);
  if (!m) throw new Error(`LOCAL_UTC_OFFSET must look like +02:00 (got "${value}")`);
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5110),
  frontendOrigin: process.env.FRONTEND_ORIGIN || "http://localhost:3050",
  // Sessions end after this many hours, or SESSION_REMEMBER_DAYS with "Keep me signed in"
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 12),
  sessionRememberDays: Number(process.env.SESSION_REMEMBER_DAYS || 30),
  cookieSameSite: process.env.COOKIE_SAMESITE || "lax",
  // Login and sign-up attempts allowed per IP address every 15 minutes
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT || 20),
  // Registrations (and cancellations) one IP address may make, per hour
  registrationRateLimit: Number(process.env.REGISTRATION_RATE_LIMIT || 30),
  // Photos (event covers, speakers, organiser logos): at most this many megabytes each, and this many uploads per IP address per hour
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 8),
  uploadRateLimit: Number(process.env.UPLOAD_RATE_LIMIT || 60),
  // Local time for the statistics and day boundaries: an offset from UTC, "+02:00" in Rwanda
  localOffsetMinutes: utcOffsetMinutes(process.env.LOCAL_UTC_OFFSET || "+02:00"),
  // Where uploaded files live. Relative paths are resolved from the backend folder.
  storageDir: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..", process.env.STORAGE_DIR || "storage"),
  // Which proxies may set X-Forwarded-For: "loopback" when the website's /api proxy
  // runs on the same host, or a number of hops in front when hosted
  trustProxy: trustProxySetting(process.env.TRUST_PROXY),
  db: {
    host: required("DB_HOST"),
    port: Number(process.env.DB_PORT || 3306),
    user: required("DB_USER"),
    password: process.env.DB_PASSWORD ?? "",
    name: required("DB_NAME"),
  },
};

export const isProd = env.nodeEnv === "production";
