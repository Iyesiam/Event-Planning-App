export class HttpError extends Error {
  /** `extra`: more fields for the JSON answer, e.g. { code: "UNPAID" } for the scanner app. */
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** Express 4 does not catch rejected promises; this forwards them to the error handler. */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
