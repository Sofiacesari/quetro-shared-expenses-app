import "server-only";
import { createClient } from "@/lib/supabase/server";
import { listMyGroups, type GroupSummary } from "@/lib/groups/queries";
import type { CategoryKey } from "@/lib/categories";
import type { CurrencyCode } from "@/lib/money/currencies";
import { dayOf } from "@/lib/dates";
import { computeStats, earliestNeeded, type Mode, type Period, type StatExpense, type Stats } from "./stats";

export type Insights = {
  groups: GroupSummary[];
  /** Currencies of my groups, most groups first. Amounts are never converted between them. */
  currencies: CurrencyCode[];
  currency: CurrencyCode | null;
  /** Groups counted (same currency, or the one picked). */
  scope: GroupSummary[];
  today: string;
  stats: Stats;
};

/**
 * Spending statistics for the Insights screen, computed here from expenses read through RLS
 * (a few friends' expenses are small enough; no database function needed — D23).
 */
export async function getInsights({
  period,
  groupId,
  currency: wanted,
  mode,
}: {
  period: Period;
  groupId?: string;
  currency?: string;
  mode: Mode;
}): Promise<Insights> {
  const supabase = await createClient();
  const [groups, { data: claims }] = await Promise.all([listMyGroups(), supabase.auth.getClaims()]);
  const uid = claims?.claims?.sub;
  const today = dayOf(new Date());

  const counts = new Map<CurrencyCode, number>();
  for (const g of groups) counts.set(g.currency, (counts.get(g.currency) ?? 0) + 1);
  const currencies = [...counts].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const picked = groups.find((g) => g.id === groupId);
  const currency = picked?.currency ?? currencies.find((c) => c === wanted) ?? currencies[0] ?? null;
  const scope = picked ? [picked] : groups.filter((g) => g.currency === currency);

  const empty = computeStats([], period, today, mode);
  if (!uid || scope.length === 0) return { groups, currencies, currency, scope, today, stats: empty };

  const ids = scope.map((g) => g.id);
  const [{ data: mine }, { data: expenses }] = await Promise.all([
    supabase.from("group_members").select("id").eq("user_id", uid).in("group_id", ids),
    supabase
      .from("expenses")
      .select("id, group_id, amount_minor, category, expense_date, expense_splits(member_id, share_minor)")
      .in("group_id", ids)
      .gte("expense_date", earliestNeeded(period, today)),
  ]);
  const myIds = new Set((mine ?? []).map((m) => m.id));
  const list: StatExpense[] = (expenses ?? []).map((e) => ({
    date: e.expense_date,
    category: e.category as CategoryKey,
    groupId: e.group_id,
    amount: e.amount_minor,
    myShare: e.expense_splits.filter((s) => myIds.has(s.member_id)).reduce((a, s) => a + s.share_minor, 0),
  }));
  return { groups, currencies, currency, scope, today, stats: computeStats(list, period, today, mode) };
}
