import crypto from "node:crypto";
import path from "node:path";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { newFileName, removeFile, saveFile } from "../storage/files.js";
import { HttpError } from "../utils/http.js";

// Photos (event covers, speakers, organiser logos), uploaded one at a time
// (POST /files). Each is checked by what it really is, not by its name: the
// first bytes must match the type its extension claims. The record that uses
// it then claims it with the token handed out at upload; photos nobody
// claimed are removed after a day.

const KINDS = {
  png: { mime: "image/png", magic: [[0x89, 0x50, 0x4e, 0x47]] },
  jpg: { mime: "image/jpeg", magic: [[0xff, 0xd8, 0xff]] },
  jpeg: { mime: "image/jpeg", magic: [[0xff, 0xd8, 0xff]] },
  webp: { mime: "image/webp", magic: [[0x52, 0x49, 0x46, 0x46]] },
};
export const ALLOWED_EXTENSIONS = Object.keys(KINDS);

const startsWith = (buffer, bytes) => bytes.every((b, i) => buffer[i] === b);

/** The kind of an uploaded photo, or an error a person can act on. */
function recognise(originalName, buffer) {
  const extension = path.extname(originalName).slice(1).toLowerCase();
  const kind = KINDS[extension];
  if (!kind) throw new HttpError(400, "Only photos can be uploaded: JPG, PNG or WebP");
  if (buffer.length === 0) throw new HttpError(400, "The file is empty");
  const genuine = kind.magic.some((m) => startsWith(buffer, m)) && (extension !== "webp" || buffer.subarray(8, 12).toString("latin1") === "WEBP");
  if (!genuine) throw new HttpError(400, `"${originalName}" is not really a .${extension} photo`);
  return { extension: extension === "jpeg" ? "jpg" : extension, ...kind };
}

const hash = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");
const cleanName = (name) =>
  String(name)
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f/\\]/g, "")
    .trim()
    .slice(-200) || "photo";

/** A photo's address in the API, or null. */
export const photoUrl = (publicKey) => (publicKey ? `/api/files/${publicKey}` : null);

/** Checks and stores a photo; returns it with the claim token the uploader keeps. */
export async function storeUpload({ originalname, buffer }, uploadedBy) {
  const name = cleanName(originalname);
  const kind = recognise(name, buffer);
  const storageFile = newFileName(kind.extension);
  const publicKey = crypto.randomBytes(24).toString("base64url");
  const claimToken = crypto.randomBytes(24).toString("base64url");
  await saveFile(storageFile, buffer);
  try {
    await pool.execute(
      `INSERT INTO uploads (public_key, claim_token_hash, storage_file, original_name, mime_type, size_bytes, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [publicKey, hash(claimToken), storageFile, name, kind.mime, buffer.length, uploadedBy ?? null],
    );
  } catch (err) {
    await removeFile(storageFile).catch(() => {});
    throw err;
  }
  return { id: publicKey, name, mimeType: kind.mime, size: buffer.length, url: photoUrl(publicKey), claimToken };
}

/**
 * A photo chosen in a form: { id, claimToken } of a fresh upload, or the id
 * alone of the photo already on the record (`currentId`, its row id). Returns
 * the row id to store, or null for no photo; undefined when the form left it out.
 */
export async function resolvePhoto(value, currentId, db = pool) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const key = String(value.id ?? "");
  if (!/^[\w-]{32}$/.test(key)) throw new HttpError(400, "Invalid photo");
  const [[row]] = await db.execute("SELECT id, claim_token_hash AS tokenHash, attached_at AS attachedAt, created_at AS createdAt FROM uploads WHERE public_key = ?", [key]);
  if (!row) throw new HttpError(400, "That photo is no longer available: upload it again");
  // the photo the record already has
  if (row.id === currentId) return row.id;
  if (row.attachedAt || hash(value.claimToken) !== row.tokenHash) throw new HttpError(400, "That photo cannot be used here: upload it again");
  await db.execute("UPDATE uploads SET attached_at = UTC_TIMESTAMP() WHERE id = ?", [row.id]);
  return row.id;
}

/** A stored photo by its address. */
export async function findUpload(publicKey) {
  if (!/^[\w-]{32}$/.test(publicKey)) return null;
  const [[row]] = await pool.execute(
    "SELECT id, storage_file AS storageFile, original_name AS originalName, mime_type AS mimeType, size_bytes AS sizeBytes FROM uploads WHERE public_key = ?",
    [publicKey],
  );
  return row ?? null;
}

/** Removes uploads nobody claimed within a day. Returns how many. */
export async function sweepUnclaimed() {
  const [rows] = await pool.execute(
    "SELECT id, storage_file AS storageFile FROM uploads WHERE attached_at IS NULL AND created_at < UTC_TIMESTAMP() - INTERVAL 1 DAY LIMIT 500",
  );
  for (const row of rows) {
    await removeFile(row.storageFile).catch(() => {});
    await pool.execute("DELETE FROM uploads WHERE id = ?", [row.id]);
  }
  return rows.length;
}

/** Runs the sweep now and every hour. */
export function startUploadSweeper() {
  const run = () => sweepUnclaimed().catch((err) => console.error("uploads sweep:", err.message));
  run();
  return setInterval(run, 3600_000).unref();
}

export const maxUploadBytes = () => env.maxUploadMb * 1024 * 1024;
