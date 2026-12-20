import { minorUnitsOf, type CurrencyCode } from "./currencies";

/**
 * Money is always handled as a whole number of minor units (cents): $1.260,50 → 126050.
 * These helpers turn that integer into text WITHOUT ever dividing by 100 as a float,
 * so there are no rounding surprises. See docs/DATA_MODEL.md §1 and §5.5.
 */

export const DEFAULT_LOCALE = "es-AR"; // decision D1: Argentine number format by default

export type MoneyParts = {
  /** Sign, currency symbol and any spacing before the number, e.g. "$" or "-US$". */
  prefix: string;
  /** Whole part with thousands separators, e.g. "12.680". */
  integer: string;
  /** Decimal separator, e.g. "," — empty when there are no decimals to show. */
  decimalSeparator: string;
  /** Decimals, e.g. "42" — empty when hidden. */
  fraction: string;
  /** Anything after the number, e.g. " €" in some locales. */
  suffix: string;
};

export type FormatOptions = {
  locale?: string;
  /** Hide ",00" when the cents are zero (default true): "$1.260" instead of "$1.260,00". */
  trimZeroCents?: boolean;
};

function assertMinor(minor: number): void {
  if (!Number.isSafeInteger(minor)) {
    throw new Error(`Money must be a whole number of minor units, got ${minor}`);
  }
}

/** 126050 with 2 decimals → "1260.50" (exact, string-based). */
export function toDecimalString(minor: number, decimals: number): string {
  assertMinor(minor);
  const negative = minor < 0;
  const digits = String(Math.abs(minor)).padStart(decimals + 1, "0");
  const whole = decimals === 0 ? digits : digits.slice(0, -decimals);
  const frac = decimals === 0 ? "" : digits.slice(-decimals);
  return `${negative ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

const formatterCache = new Map<string, Intl.NumberFormat>();

function formatterFor(locale: string, currency: CurrencyCode, digits: number): Intl.NumberFormat {
  const key = `${locale}|${currency}|${digits}`;
  let f = formatterCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatterCache.set(key, f);
  }
  return f;
}

/** Splits an amount into display parts (used by the big "hero" amounts with raised cents). */
export function formatMoneyParts(
  minor: number,
  currency: CurrencyCode,
  { locale = DEFAULT_LOCALE, trimZeroCents = true }: FormatOptions = {},
): MoneyParts {
  const decimals = minorUnitsOf(currency);
  const showDecimals = decimals > 0 && !(trimZeroCents && minor % 10 ** decimals === 0);
  const digits = showDecimals ? decimals : 0;
  const decimal = toDecimalString(minor, decimals);
  const value = showDecimals ? decimal : decimal.split(".")[0];

  // Intl.NumberFormat accepts a decimal *string* and formats it exactly (no float conversion).
  const parts = formatterFor(locale, currency, digits).formatToParts(value as unknown as number);

  const result: MoneyParts = { prefix: "", integer: "", decimalSeparator: "", fraction: "", suffix: "" };
  let seenNumber = false;
  for (const part of parts) {
    if (part.type === "integer" || part.type === "group") {
      result.integer += part.value;
      seenNumber = true;
    } else if (part.type === "decimal") {
      result.decimalSeparator = part.value;
    } else if (part.type === "fraction") {
      result.fraction = part.value;
    } else if (seenNumber) {
      result.suffix += part.value;
    } else {
      result.prefix += part.value;
    }
  }
  // Symbol sits right against the number, as on the moodboard: "$1.260" (not "$ 1.260").
  result.prefix = result.prefix.replace(/[\s\u00a0\u202f]+$/, "");
  result.suffix = result.suffix.replace(/\u00a0/g, " ");
  return result;
}

/** "$1.260,50" — plain text version for lists, toasts and screen readers. */
export function formatMoney(minor: number, currency: CurrencyCode, options?: FormatOptions): string {
  const p = formatMoneyParts(minor, currency, options);
  return `${p.prefix}${p.integer}${p.decimalSeparator}${p.fraction}${p.suffix}`;
}

/** Basis points → "33,33%" (es-AR) / "33.33%" (en-US). 1% = 100 bp. */
export function formatPercent(bp: number, locale = DEFAULT_LOCALE): string {
  const digits = bp % 100 === 0 ? 0 : 2;
  return (
    new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
      toDecimalString(bp, 2) as unknown as number,
    ) + "%"
  );
}

/** Minor units → what you'd type in an input (es-AR): 126050 → "1260,50", 100000 → "1000". */
export function toInputText(minor: number, decimals: number): string {
  return toDecimalString(minor, decimals).replace(/\.0+$/, "").replace(".", ",");
}
