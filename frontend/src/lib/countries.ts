// Which countries use which currency, so a currency can be found by the place
// it comes from ("Kenya" → KES, "France" → EUR). Covers every currency the
// gallery can keep a rate for (backend/src/config/currencies.js).

export type Country = { code: string; name: string; currency: string };

export const COUNTRIES: Country[] = [
  { code: "RW", name: "Rwanda", currency: "RWF" },
  { code: "US", name: "United States", currency: "USD" },
  { code: "EC", name: "Ecuador", currency: "USD" },
  { code: "SV", name: "El Salvador", currency: "USD" },
  { code: "PA", name: "Panama", currency: "USD" },
  { code: "TL", name: "Timor-Leste", currency: "USD" },
  { code: "ZW", name: "Zimbabwe", currency: "USD" },
  { code: "AT", name: "Austria", currency: "EUR" },
  { code: "BE", name: "Belgium", currency: "EUR" },
  { code: "HR", name: "Croatia", currency: "EUR" },
  { code: "CY", name: "Cyprus", currency: "EUR" },
  { code: "EE", name: "Estonia", currency: "EUR" },
  { code: "FI", name: "Finland", currency: "EUR" },
  { code: "FR", name: "France", currency: "EUR" },
  { code: "DE", name: "Germany", currency: "EUR" },
  { code: "GR", name: "Greece", currency: "EUR" },
  { code: "IE", name: "Ireland", currency: "EUR" },
  { code: "IT", name: "Italy", currency: "EUR" },
  { code: "LV", name: "Latvia", currency: "EUR" },
  { code: "LT", name: "Lithuania", currency: "EUR" },
  { code: "LU", name: "Luxembourg", currency: "EUR" },
  { code: "MT", name: "Malta", currency: "EUR" },
  { code: "NL", name: "Netherlands", currency: "EUR" },
  { code: "PT", name: "Portugal", currency: "EUR" },
  { code: "SK", name: "Slovakia", currency: "EUR" },
  { code: "SI", name: "Slovenia", currency: "EUR" },
  { code: "ES", name: "Spain", currency: "EUR" },
  { code: "MC", name: "Monaco", currency: "EUR" },
  { code: "ME", name: "Montenegro", currency: "EUR" },
  { code: "GB", name: "United Kingdom", currency: "GBP" },
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "UG", name: "Uganda", currency: "UGX" },
  { code: "TZ", name: "Tanzania", currency: "TZS" },
  { code: "BI", name: "Burundi", currency: "BIF" },
  { code: "CD", name: "DR Congo", currency: "CDF" },
  { code: "ET", name: "Ethiopia", currency: "ETB" },
  { code: "ZA", name: "South Africa", currency: "ZAR" },
  { code: "LS", name: "Lesotho", currency: "ZAR" },
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "BJ", name: "Benin", currency: "XOF" },
  { code: "BF", name: "Burkina Faso", currency: "XOF" },
  { code: "CI", name: "Côte d’Ivoire", currency: "XOF" },
  { code: "GW", name: "Guinea-Bissau", currency: "XOF" },
  { code: "ML", name: "Mali", currency: "XOF" },
  { code: "NE", name: "Niger", currency: "XOF" },
  { code: "SN", name: "Senegal", currency: "XOF" },
  { code: "TG", name: "Togo", currency: "XOF" },
  { code: "CM", name: "Cameroon", currency: "XAF" },
  { code: "CF", name: "Central African Republic", currency: "XAF" },
  { code: "TD", name: "Chad", currency: "XAF" },
  { code: "CG", name: "Republic of the Congo", currency: "XAF" },
  { code: "GQ", name: "Equatorial Guinea", currency: "XAF" },
  { code: "GA", name: "Gabon", currency: "XAF" },
  { code: "EG", name: "Egypt", currency: "EGP" },
  { code: "MA", name: "Morocco", currency: "MAD" },
  { code: "DZ", name: "Algeria", currency: "DZD" },
  { code: "TN", name: "Tunisia", currency: "TND" },
  { code: "ZM", name: "Zambia", currency: "ZMW" },
  { code: "MW", name: "Malawi", currency: "MWK" },
  { code: "MZ", name: "Mozambique", currency: "MZN" },
  { code: "SS", name: "South Sudan", currency: "SSP" },
  { code: "BW", name: "Botswana", currency: "BWP" },
  { code: "NA", name: "Namibia", currency: "NAD" },
  { code: "AO", name: "Angola", currency: "AOA" },
  { code: "AE", name: "United Arab Emirates", currency: "AED" },
  { code: "SA", name: "Saudi Arabia", currency: "SAR" },
  { code: "QA", name: "Qatar", currency: "QAR" },
  { code: "IL", name: "Israel", currency: "ILS" },
  { code: "TR", name: "Türkiye", currency: "TRY" },
  { code: "IN", name: "India", currency: "INR" },
  { code: "CN", name: "China", currency: "CNY" },
  { code: "HK", name: "Hong Kong", currency: "HKD" },
  { code: "JP", name: "Japan", currency: "JPY" },
  { code: "KR", name: "South Korea", currency: "KRW" },
  { code: "SG", name: "Singapore", currency: "SGD" },
  { code: "CA", name: "Canada", currency: "CAD" },
  { code: "MX", name: "Mexico", currency: "MXN" },
  { code: "BR", name: "Brazil", currency: "BRL" },
  { code: "AU", name: "Australia", currency: "AUD" },
  { code: "NZ", name: "New Zealand", currency: "NZD" },
  { code: "CH", name: "Switzerland", currency: "CHF" },
  { code: "LI", name: "Liechtenstein", currency: "CHF" },
  { code: "SE", name: "Sweden", currency: "SEK" },
  { code: "NO", name: "Norway", currency: "NOK" },
  { code: "DK", name: "Denmark", currency: "DKK" },
  { code: "PL", name: "Poland", currency: "PLN" },
];

/** A country's flag, from its two-letter code ("KE" → 🇰🇪) */
export function flag(countryCode: string): string {
  return String.fromCodePoint(...[...countryCode.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));
}

/** The countries that use a currency */
export function countriesOf(currency: string): Country[] {
  return COUNTRIES.filter((c) => c.currency === currency);
}

/** A currency's own flag: its single country's, or the EU's for the euro; null when shared */
export function currencyFlag(currency: string): string | null {
  if (currency === "EUR") return flag("EU");
  const list = countriesOf(currency);
  return list.length === 1 || currency === "USD" ? flag(list[0].code) : null;
}

/** Folds case and accents, for matching what is typed: "cote" finds "Côte d’Ivoire" */
export function fold(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
