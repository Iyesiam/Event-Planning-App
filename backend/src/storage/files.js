import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";

// Uploaded files live in STORAGE_DIR on this machine (back the folder up),
// under random names; the database keeps the name. Nothing is served
// straight from the folder: every read goes through GET /files/:key, which
// looks the file up first. The same layout as INDIArts' local storage.

const FILE_PATTERN = /^photos\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/;

function resolve(file) {
  if (!FILE_PATTERN.test(file)) throw new Error(`Invalid storage file: ${file}`);
  return path.join(env.storageDir, file);
}

/** A new random file name in the photos folder, keeping the extension. */
export function newFileName(extension) {
  return `photos/${crypto.randomUUID()}.${extension}`;
}

/** Stores a new file; never replaces one. */
export async function saveFile(file, buffer) {
  const target = resolve(file);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  await fsp.writeFile(target, buffer, { flag: "wx" });
}

/** A read stream (of bytes start..end when given), or null when the file is gone. */
export async function openFile(file, range = {}) {
  const target = resolve(file);
  try {
    await fsp.access(target);
  } catch {
    return null;
  }
  return fs.createReadStream(target, range);
}

export async function removeFile(file) {
  await fsp.rm(resolve(file), { force: true });
}
