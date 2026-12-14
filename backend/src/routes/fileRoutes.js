import express from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { P } from "../config/permissions.js";
import { authenticate, requireAnyPermission } from "../middleware/authMiddleware.js";
import { findUpload, maxUploadBytes, storeUpload } from "../services/uploads.js";
import { openFile } from "../storage/files.js";
import { HttpError, asyncHandler } from "../utils/http.js";

// Mounted at /files. Organisers (event covers, speakers), admins (categories)
// and applicants (their organisation's logo) upload photos, one per request so
// the page can show each one's progress. Anyone reads a photo by its
// 32-character address (the events are public).
const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxUploadBytes(), files: 1, fields: 2, fieldSize: 200 } }).single("file");
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.uploadRateLimit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many photos from your connection. Try again in an hour." },
});

// POST /files (multipart, field "file") → { file: { id, name, size, mimeType, url, claimToken } }
router.post(
  "/",
  uploadLimiter,
  authenticate,
  requireAnyPermission(P.RUN_EVENTS, P.MANAGE_EVENTS, P.ATTEND_EVENTS),
  upload,
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose a photo to upload (field "file")');
    res.status(201).json({ file: await storeUpload(req.file, req.user.id) });
  }),
);

// GET /files/:key — a photo, shown in the page
router.get(
  "/:key",
  asyncHandler(async (req, res) => {
    const file = await findUpload(req.params.key);
    if (!file) throw new HttpError(404, "Photo not found");
    const stream = await openFile(file.storageFile);
    if (!stream) throw new HttpError(404, "Photo not found");
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Length", Number(file.sizeBytes));
    res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    // never run as a page, whatever the file says it is
    res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
    // a photo's address never changes content: a new photo gets a new address
    res.setHeader("Cache-Control", "public, max-age=604800, immutable");
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  }),
);

export default router;
