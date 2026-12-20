import { minorUnitsOf, type CurrencyCode } from "./currencies";
import { DEFAULT_LOCALE } from "./format";

/**
 * Turns what the user typed into minor units, following THEIR number format (decision D1):
 *   es-AR: "1.260,50" → 126050      en-US: "1,260.50" → 126050
 * Never uses parseFloat. Returns null when the text isn't a valid amount, including ambiguous
 * input such as "1.26" in es-AR (a thousands separator must be followed by exactly 3 digits).
 */
export function separatorsFor(locale: string): { decimal: string; group: string } {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  return {
    decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
    group: (parts.find((p) => p.type === "group")?.value ?? ",").replace(/\u00a0|\u202f/g, " "),
  };
}

export function parseDecimal(input: string, decimals: number, locale = DEFAULT_LOCALE): number | null {
  const { decimal, group } = separatorsFor(locale);
  const text = input.replace(/[\s\u00a0\u202f$€£]|US\$|R\$/g, "").trim();
  if (text === "") return null;

  const [wholeRaw, fracRaw = "", ...rest] = text.split(decimal);
  if (rest.length > 0) return null; // two decimal separators

  let whole = wholeRaw === "" ? "0" : wholeRaw;
  if (group.trim() !== "" && whole.includes(group)) {
    const groups = whole.split(group);
    const valid = /^\d{1,3}$/.test(groups[0]) && groups.slice(1).every((g) => /^\d{3}$/.test(g));
    if (!valid) return null;
    whole = groups.join("");
  }
  if (!/^\d+$/.test(whole) || !/^\d*$/.test(fracRaw)) return null;
  if (fracRaw.length > decimals) return null; // more decimals than the currency allows

  const minor = Number(whole + fracRaw.padEnd(decimals, "0"));
  return Number.isSafeInteger(minor) ? minor : null;
}

export function parseMoney(input: string, currency: CurrencyCode, locale = DEFAULT_LOCALE): number | null {
  return parseDecimal(input, minorUnitsOf(currency), locale);
}

/** "33,33" → 3333 basis points (1% = 100). */
export function parsePercent(input: string, locale = DEFAULT_LOCALE): number | null {
  return parseDecimal(input.replace("%", ""), 2, locale);
}
