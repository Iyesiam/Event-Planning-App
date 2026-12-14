import "server-only";
import type { Currency } from "./currency";

// For the customer pages, rendered on the server: they read the API directly
// (not through the /api proxy) and keep each answer for a minute, so a busy
// lunch hour costs the backend little.

const API_URL = process.env.API_URL || "http://localhost:5100";

export class NotFound extends Error {}

export async function publicApi<T>(path: string, { revalidate = 60 }: { revalidate?: number } = {}): Promise<T> {
  const res = await fetch(`${API_URL}/public${path}`, { next: { revalidate } });
  if (res.status === 404) throw new NotFound(path);
  if (!res.ok) throw new Error(`Servia could not be loaded (${res.status} on ${path})`);
  return res.json() as Promise<T>;
}

/** What customers can see prices in: RWF first, then each active rate (RWF per unit). Only RWF if the API is unreachable. */
export async function getCurrencies(): Promise<Currency[]> {
  try {
    return (await publicApi<{ currencies: Currency[] }>("/currencies")).currencies;
  } catch {
    return [{ code: "RWF", name: "Rwandan franc", rwfPerUnit: 1 }];
  }
}
