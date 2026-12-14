// Showing prices in the customer's currency. The menu is priced (and orders
// charged) in RWF; head office keeps a rate for each other currency (how many
// RWF one unit is worth), so any price converts through RWF. As the INDIArts
// gallery does.

export type Currency = { code: string; name: string; rwfPerUnit: number };

/** The cookie that remembers a visitor's choice (read on the server too, so pages render in it) */
export const CURRENCY_COOKIE = "servia_currency";

/** `amount` in `from` as `to`; null when a rate is missing. */
export function convert(amount: number, from: string, to: string, currencies: Currency[]): number | null {
  if (from === to) return amount;
  const source = currencies.find((c) => c.code === from);
  const target = currencies.find((c) => c.code === to);
  if (!source || !target) return null;
  return (amount * source.rwfPerUnit) / target.rwfPerUnit;
}
