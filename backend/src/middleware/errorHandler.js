import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";

const DUPLICATES = [
  [/uq_users_email/, "Email already in use"],
  [/uq_users_phone/, "Phone number already in use"],
  [/uq_roles_name/, "Role name already exists"],
  [/uq_event_categories_name/, "A category with this name already exists"],
  [/uq_events_slug/, "Another event already uses this address name"],
  [/uq_registrations_person/, "You are already registered for this event"],
];

export function notFound(req, res) {
  res.status(404).json({ message: "Not found" });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ ...(err.extra ?? {}), message: err.message });
  }
  if (err?.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? `Each file must be ${env.maxUploadMb} MB or smaller`
        : err.code === "LIMIT_UNEXPECTED_FILE"
          ? `Send one file at a time, in the field "file"`
          : "The upload could not be read";
    return res.status(400).json({ message });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body is not valid JSON" });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }
  if (err?.code === "ER_DUP_ENTRY") {
    const message = DUPLICATES.find(([pattern]) => pattern.test(err.message))?.[1] ?? "That value is already in use";
    return res.status(409).json({ message });
  }

  console.error(err);
  res.status(500).json({ message: "Internal server error" });
}
