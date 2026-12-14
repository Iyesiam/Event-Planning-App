"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CurrencyPicker } from "@/components/ui/CurrencyPicker";
import { CURRENCY_COOKIE, convert } from "@/lib/currency";
import type { Currency } from "@/lib/currency";
import { formatMoney } from "@/lib/format";
import { MENU_CURRENCY } from "@/lib/shop";

// Prices in the customer's currency, as the INDIArts gallery shows them: the
// menu is in RWF; a customer who picks another currency sees "≈ USD 4.50",
// and what is actually charged (RWF) wherever money is decided (the cart,
// checkout, the order).

type Ctx = { code: string; currencies: Currency[]; setCode: (code: string) => void };
const CurrencyContext = createContext<Ctx>({ code: MENU_CURRENCY, currencies: [], setCode: () => {} });

/** `initial` comes from the customer's cookie, read on the server, so pages render in it from the first paint. */
export function CurrencyProvider({ currencies, initial, children }: { currencies: Currency[]; initial: string | null; children: ReactNode }) {
  const known = (c: string | null) => (c && currencies.some((x) => x.code === c) ? c : MENU_CURRENCY);
  const [code, setState] = useState(known(initial));
  const setCode = useCallback((next: string) => {
    setState(next);
    document.cookie = `${CURRENCY_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  }, []);
  const value = useMemo(() => ({ code, currencies, setCode }), [code, currencies, setCode]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}

/**
 * An amount of RWF in the customer's currency: "≈ USD 4.50" when they chose
 * another one, else "RWF 6,500". `charged` adds, on a second line, the RWF
 * actually charged.
 */
export function Price({ amount, charged = false, className }: { amount: number; charged?: boolean; className?: string }) {
  const { code, currencies } = useCurrency();
  const converted = code === MENU_CURRENCY ? null : convert(amount, MENU_CURRENCY, code, currencies);
  if (converted === null) return <span className={className}>{formatMoney(amount, MENU_CURRENCY)}</span>;
  return (
    <span className={className} title={`${formatMoney(amount, MENU_CURRENCY)}, at today's rate`}>
      ≈ {formatMoney(converted, code, converted >= 100)}
      {charged && <span className="mt-0.5 block text-xs font-medium tracking-normal text-muted">Charged {formatMoney(amount, MENU_CURRENCY)}</span>}
    </span>
  );
}

/** The currency picker in the customer pages' top bar: search by country or currency. Hidden when only RWF exists. */
export function CurrencySwitcher({ className }: { className?: string }) {
  const { code, currencies, setCode } = useCurrency();
  if (currencies.length < 2) return null;
  return (
    <div className={className}>
      <CurrencyPicker options={currencies} value={code} onChange={setCode} label="Show prices in" pill />
    </div>
  );
}
