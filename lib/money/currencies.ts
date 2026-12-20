/**
 * Currencies Quetro supports in v1 (one per group — decision D2).
 * `minorUnits` = how many decimal places the currency uses (2 → cents, 0 → none).
 * The database has the same list in its `currencies` table (Phase 2).
 */
export const CURRENCIES = {
  ARS: { minorUnits: 2, name: "Argentine peso" },
  USD: { minorUnits: 2, name: "US dollar" },
  EUR: { minorUnits: 2, name: "Euro" },
  BRL: { minorUnits: 2, name: "Brazilian real" },
  UYU: { minorUnits: 2, name: "Uruguayan peso" },
  MXN: { minorUnits: 2, name: "Mexican peso" },
  GBP: { minorUnits: 2, name: "British pound" },
  CLP: { minorUnits: 0, name: "Chilean peso" },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export function minorUnitsOf(currency: CurrencyCode): number {
  return CURRENCIES[currency].minorUnits;
}
