export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Fired when a request is rejected because the session is gone. */
export const UNAUTHORIZED_EVENT = "servia:unauthorized";

type Options = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** A 401 is an answer, not a lost session (a customer page asking who is signed in) */
  quiet?: boolean;
};

/**
 * Calls the backend through the /api proxy. The session lives in an httpOnly cookie.
 * A FormData body is sent as multipart (for file uploads); anything else as JSON.
 */
export async function api<T>(path: string, { method = "GET", body, quiet = false }: Options = {}): Promise<T> {
  const multipart = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      // For FormData the browser sets the multipart boundary itself
      headers: body !== undefined && !multipart ? { "Content-Type": "application/json" } : undefined,
      body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // A 401 from login itself means wrong credentials, not a lost session
    if (res.status === 401 && !quiet && path !== "/auth/login" && typeof window !== "undefined") {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new ApiError(res.status, data?.message ?? "Something went wrong. Please try again.");
  }

  return data as T;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}

/** Builds "?a=1&b=2", skipping empty values. */
export function query(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "" && value !== false) search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
