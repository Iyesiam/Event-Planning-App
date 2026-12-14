import { ApiError } from "./api";
import type { Attachment } from "./types";

/** An upload the server accepted: the file and the token that attaches it to a message. */
export type Uploaded = Attachment & { claimToken: string };

// Must match backend/src/services/attachments.js
export const MAX_FILES = 10;
export const MAX_MB = 50;
export const ACCEPT = ".png,.jpg,.jpeg,.gif,.webp,.mp4,.m4v,.mov,.3gp,.webm,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv";
/** What the camera button asks the phone for */
export const MEDIA_ACCEPT = "image/*,video/*";
const EXTENSIONS = ACCEPT.split(",").map((e) => e.slice(1));

/** What is wrong with a file before it is sent, or null. */
export function fileProblem(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!EXTENSIONS.includes(ext)) return "This type of file cannot be sent";
  if (file.size > MAX_MB * 1024 * 1024) return `Larger than ${MAX_MB} MB`;
  if (file.size === 0) return "The file is empty";
  return null;
}

/**
 * Sends one file to /api/files, reporting progress (0 to 1). XMLHttpRequest
 * rather than fetch: fetch cannot report how much of an upload has gone.
 */
export function uploadFile(file: File, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<Uploaded> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let body: { file?: Uploaded; message?: string } | null = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* not JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.file) resolve(body.file);
      else reject(new ApiError(xhr.status, body?.message ?? "The upload failed. Try again."));
    };
    xhr.onerror = () => reject(new ApiError(0, "Cannot reach the server. Check your connection and try again."));
    xhr.onabort = () => reject(new ApiError(0, "Upload cancelled"));
    signal?.addEventListener("abort", () => xhr.abort());
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

/** "1.4 MB", "820 KB" */
export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
