import { CATEGORIES, type CategoryKey } from "@/lib/categories";

/** Pure spending statistics (PRODUCT_SPEC §3.10). Payments are not spending, so they never enter here. */

export const PERIODS = ["month", "3months", "year"] as const;
export type Period = (typeof PERIODS)[number];
export const PERIOD_LABELS: Record<Period, string> = {
  month: "This month",
  "3months": "Last 3 months",
  year: "This year",
};

/** One expense as statistics need it: the whole amount and my share of it. */
export type StatExpense = {
  date: string; // YYYY-MM-DD
  category: CategoryKey;
  groupId: string;
  amount: number;
  myShare: number;
};

export type Mode = "mine" | "total";

export type Stats = {
  total: number;
  count: number;
  byCategory: { key: CategoryKey; amount: number }[];
  byGroup: { id: string; amount: number }[];
  byMonth: { month: string; amount: number }[]; // "YYYY-MM", oldest first
};

const ym = (iso: string) => iso.slice(0, 7);

function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** First day of the period that contains `today` (both "YYYY-MM-DD"). */
export function periodStart(period: Period, today: string): string {
  const month = ym(today);
  if (period === "month") return `${month}-01`;
  if (period === "3months") return `${addMonths(month, -2)}-01`;
  return `${today.slice(0, 4)}-01-01`;
}

/** The months the month chart shows: this year so far for "This year", otherwise the last 6. */
export function chartMonths(period: Period, today: string): string[] {
  const month = ym(today);
  const first = period === "year" ? `${today.slice(0, 4)}-01` : addMonths(month, -5);
  const months: string[] = [];
  for (let m = first; m <= month; m = addMonths(m, 1)) months.push(m);
  return months;
}

/** Earliest date anything on the screen needs. */
export function earliestNeeded(period: Period, today: string): string {
  const a = periodStart(period, today);
  const b = `${chartMonths(period, today)[0]}-01`;
  return a < b ? a : b;
}

/**
 * Totals for the period (`total`, by category, by group) and the month chart. Expenses dated
 * after today still count in their own month (someone may log a booking ahead of time).
 * Zero rows are left out; categories and groups are ranked largest first.
 */
export function computeStats(expenses: StatExpense[], period: Period, today: string, mode: Mode): Stats {
  const start = periodStart(period, today);
  const months = chartMonths(period, today);
  const value = (e: StatExpense) => (mode === "mine" ? e.myShare : e.amount);

  let total = 0;
  let count = 0;
  const cat = new Map<CategoryKey, number>();
  const grp = new Map<string, number>();
  const mon = new Map<string, number>(months.map((m) => [m, 0]));

  for (const e of expenses) {
    const v = value(e);
    if (v <= 0) continue;
    if (mon.has(ym(e.date))) mon.set(ym(e.date), mon.get(ym(e.date))! + v);
    if (e.date < start || ym(e.date) > ym(today)) continue;
    total += v;
    count += 1;
    cat.set(e.category, (cat.get(e.category) ?? 0) + v);
    grp.set(e.groupId, (grp.get(e.groupId) ?? 0) + v);
  }

  const order = (k: CategoryKey) => CATEGORIES.findIndex((c) => c.key === k);
  return {
    total,
    count,
    byCategory: [...cat]
      .map(([key, amount]) => ({ key, amount }))
      .sort((a, b) => b.amount - a.amount || order(a.key) - order(b.key)),
    byGroup: [...grp].map(([id, amount]) => ({ id, amount })).sort((a, b) => b.amount - a.amount),
    byMonth: months.map((month) => ({ month, amount: mon.get(month)! })),
  };
}

/**
 * Whole-number percentages that add up to exactly 100 (largest remainder), so a list of shares
 * never reads "99%" or "101%" in total.
 */
export function percentages(amounts: number[]): number[] {
  const sum = amounts.reduce((a, b) => a + b, 0);
  if (sum === 0) return amounts.map(() => 0);
  const raw = amounts.map((a) => (a * 100) / sum);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const byRemainder = raw.map((r, i) => [r - floors[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of byRemainder) {
    if (left-- <= 0) break;
    floors[i] += 1;
  }
  return floors;
}
