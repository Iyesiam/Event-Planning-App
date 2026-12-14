import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

// Servia's documents as PDF files (A4), built the way INDIArts builds its
// contracts and receipts: the website's light theme, in DM Sans, the mark at
// the top, and a running footer with page numbers.

const FONTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "fonts");

// the light theme's tokens (frontend/src/app/globals.css), with the default orange accent
export const C = {
  ink: "#171614",
  ink2: "#3a3834",
  muted: "#6f6d67",
  faint: "#a3a19a",
  line: "#e6e5e0",
  subtle: "#f4f4f1",
  brand: "#e5480f",
  brandStrong: "#a7340b",
  brandSoft: "#fdebe4",
  success: "#15803d",
  successSoft: "#e6f2ea",
  warning: "#a45f00",
  warningSoft: "#f6eddf",
  danger: "#c8281b",
  dangerSoft: "#f9e7e5",
};

export const MARGIN = 48;
const FOOTER_SPACE = 36;

/** "22 October 2026" */
export function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** "22 Oct 2026, 14:05" (UTC) */
export function formatShortDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}`;
}

/** "2.5 h", "40 min" or "–" */
export function formatHours(value) {
  if (value === null || value === undefined) return "–";
  return value < 1 ? `${Math.round(value * 60)} min` : `${value} h`;
}

/** A file name for a download: "Servia-Sales-2026-11-01-to-2026-11-30.pdf" */
export function fileName(extension, ...parts) {
  const name = parts
    .filter(Boolean)
    .join(" ")
    .normalize("NFKD")
    .replace(/[^\w\s.-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
  return `${name || "document"}.${extension}`;
}

/** A new A4 document; pages are buffered so the footer can say "of N". */
export function newDocument({ title, footer, layout = "portrait" }) {
  const doc = new PDFDocument({
    size: "A4",
    layout,
    margins: { top: MARGIN, bottom: MARGIN + FOOTER_SPACE, left: MARGIN, right: MARGIN },
    bufferPages: true,
    info: { Title: title, Author: "Servia", Creator: "Servia", Producer: "Servia" },
  });
  doc.registerFont("regular", path.join(FONTS, "dm-sans-latin-400-normal.woff"));
  doc.registerFont("italic", path.join(FONTS, "dm-sans-latin-400-italic.woff"));
  doc.registerFont("medium", path.join(FONTS, "dm-sans-latin-500-normal.woff"));
  doc.registerFont("semibold", path.join(FONTS, "dm-sans-latin-600-normal.woff"));
  doc.registerFont("bold", path.join(FONTS, "dm-sans-latin-700-normal.woff"));
  doc.font("regular").fillColor(C.ink);
  doc.runningFooter = footer;
  return doc;
}

export const contentWidth = (doc) => doc.page.width - doc.page.margins.left - doc.page.margins.right;

/** Servia's mark: a knife and fork, crossed (lucide's), white in an accent circle of `size` points at (x, y). */
export function drawMark(doc, x, y, size = 26) {
  doc.save();
  doc.circle(x + size / 2, y + size / 2, size / 2).fill(C.brand);
  const s = (size * 0.56) / 24;
  doc.translate(x + size * 0.22, y + size * 0.22).scale(s);
  doc.lineWidth(2.2).lineCap("round").lineJoin("round").strokeColor("#ffffff");
  for (const d of ["m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8", "M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7", "m2.1 21.8 6.4-6.3", "m19 5-7 7"]) doc.path(d).stroke();
  doc.restore();
}

/** The head of the first page: mark and name on the left, `right` on the right, then a rule. */
export function drawHead(doc, { right, line }) {
  const top = doc.page.margins.top;
  const left = doc.page.margins.left;
  const width = contentWidth(doc);
  drawMark(doc, left, top, 26);
  doc.font("semibold").fontSize(12).fillColor(C.ink).text("Serv", left + 36, top + 6, { continued: true, lineBreak: false });
  doc.fillColor(C.brandStrong).text("ia", { lineBreak: false });
  if (right) doc.font("regular").fontSize(9).fillColor(C.muted).text(right, left, top + 8, { width, align: "right" });
  if (line) doc.font("regular").fontSize(8.5).fillColor(C.muted).text(line, left + 36, top + 22, { width: width - 36 });
  const y = top + 46;
  doc.moveTo(left, y).lineTo(left + width, y).lineWidth(0.75).strokeColor(C.line).stroke();
  doc.x = left;
  doc.y = y + 24;
}

/** A small uppercase label in the accent colour. */
export function eyebrow(doc, text, color = C.brandStrong) {
  doc.font("semibold").fontSize(8.5).fillColor(color).text(text.toUpperCase(), doc.page.margins.left, doc.y, { characterSpacing: 1.4 });
  doc.moveDown(0.4);
}

/** Starts a new page when fewer than `needed` points are left on this one. */
export function ensureSpace(doc, needed) {
  if (doc.y + needed > doc.page.height - doc.page.margins.bottom) {
    doc.addPage();
    return true;
  }
  return false;
}

export function panel(doc, { x, y, width, height, fill = null, stroke = C.line, radius = 10 }) {
  doc.save();
  doc.roundedRect(x, y, width, height, radius).lineWidth(0.75);
  if (fill) doc.fillAndStroke(fill, stroke);
  else doc.strokeColor(stroke).stroke();
  doc.restore();
}

/** A rounded tinted label starting at x (or ending at x with `alignRight`). Returns its width. */
export function chip(doc, text, { x, y, color, fill, alignRight = false }) {
  const { x: cx, y: cy } = doc;
  doc.font("semibold").fontSize(7.5);
  const w = doc.widthOfString(text.toUpperCase(), { characterSpacing: 0.8 }) + 16;
  const left = alignRight ? x - w : x;
  doc.save().roundedRect(left, y, w, 16, 8).fill(fill).restore();
  doc.fillColor(color).text(text.toUpperCase(), left, y + 4.6, { width: w, align: "center", characterSpacing: 0.8, lineBreak: false });
  doc.x = cx;
  doc.y = cy;
  return w;
}

/** Draws the running footer on every page, then the finished file as a Buffer. */
export function pdfBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      doc.switchToPage(i);
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // writing in the margin must not open a new page
      const y = doc.page.height - MARGIN - 4;
      const left = doc.page.margins.left;
      const width = contentWidth(doc);
      doc.moveTo(left, y - 10).lineTo(left + width, y - 10).lineWidth(0.5).strokeColor(C.line).stroke();
      doc.font("regular").fontSize(8).fillColor(C.muted);
      doc.text(doc.runningFooter ?? "", left, y, { width: width - 80, lineBreak: false, ellipsis: true });
      doc.text(`Page ${i - start + 1} of ${count}`, left, y, { width, align: "right", lineBreak: false });
      doc.page.margins.bottom = bottom;
    }
    doc.end();
  });
}

/** Sends a file for download, never cached by anything in between. */
export function sendFile(res, buffer, name, type) {
  res.setHeader("Content-Type", type);
  res.setHeader("Content-Length", buffer.length);
  res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(buffer);
}
