import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Landing } from "@/components/landing/Landing";
import { CurrencyProvider } from "@/components/shop/Currency";
import { CURRENCY_COOKIE } from "@/lib/currency";
import { getCurrencies, publicApi } from "@/lib/server";
import type { HighlightDish, PublicBranch } from "@/lib/shop";

export const metadata: Metadata = {
  title: { absolute: "Servia: order at your table, for pick-up or delivery" },
};

// which branches are open changes through the day: never older than a minute
export const revalidate = 60;

type Highlights = { branches: PublicBranch[]; dishes: HighlightDish[] };

/** The landing page. If the API cannot be reached it still shows, without branches or dishes. */
export default async function Home() {
  const [highlights, currencies, jar] = await Promise.all([
    publicApi<Highlights>("/highlights").catch((): Highlights => ({ branches: [], dishes: [] })),
    getCurrencies(),
    cookies(),
  ]);
  return (
    <CurrencyProvider currencies={currencies} initial={jar.get(CURRENCY_COOKIE)?.value ?? null}>
      <Landing branches={highlights.branches} dishes={highlights.dishes} />
    </CurrencyProvider>
  );
}
