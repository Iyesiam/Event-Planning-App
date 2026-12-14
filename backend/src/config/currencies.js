// Currencies a ticket can be priced in. Each event has one currency (RWF by
// default) and every ticket type of the event is priced in it; a registration
// keeps the price and currency it was taken at. Payments come later, so for
// now a paid ticket is marked paid by the organiser.

/** The default currency of a new event */
export const DEFAULT_CURRENCY = "RWF";

/** Currencies an event may use, with their names (ISO 4217) */
export const CURRENCY_NAMES = {
  RWF: "Rwandan franc",
  USD: "US dollar",
  EUR: "Euro",
  GBP: "British pound",
  KES: "Kenyan shilling",
  UGX: "Ugandan shilling",
  TZS: "Tanzanian shilling",
  BIF: "Burundian franc",
  CDF: "Congolese franc",
  ETB: "Ethiopian birr",
  ZAR: "South African rand",
  NGN: "Nigerian naira",
  GHS: "Ghanaian cedi",
  XOF: "West African CFA franc",
  XAF: "Central African CFA franc",
  EGP: "Egyptian pound",
  MAD: "Moroccan dirham",
  AED: "UAE dirham",
  SAR: "Saudi riyal",
  QAR: "Qatari riyal",
  INR: "Indian rupee",
  CNY: "Chinese yuan",
  JPY: "Japanese yen",
  KRW: "South Korean won",
  SGD: "Singapore dollar",
  CAD: "Canadian dollar",
  AUD: "Australian dollar",
  NZD: "New Zealand dollar",
  CHF: "Swiss franc",
  SEK: "Swedish krona",
  NOK: "Norwegian krone",
  DKK: "Danish krone",
  PLN: "Polish złoty",
  TRY: "Turkish lira",
  BRL: "Brazilian real",
  ZMW: "Zambian kwacha",
  MWK: "Malawian kwacha",
  MZN: "Mozambican metical",
  SSP: "South Sudanese pound",
  BWP: "Botswana pula",
  NAD: "Namibian dollar",
  AOA: "Angolan kwanza",
  DZD: "Algerian dinar",
  TND: "Tunisian dinar",
  MXN: "Mexican peso",
  HKD: "Hong Kong dollar",
  ILS: "Israeli shekel",
};

/** Currencies with no minor unit (prices are whole numbers) */
export const WHOLE_CURRENCIES = new Set(["RWF", "UGX", "BIF", "CDF", "KES", "TZS"]);
