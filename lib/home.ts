import "server-only";
import { getGroupMoney, historyOf, type GroupMoney, type HistoryItem } from "@/lib/expenses/queries";
import { listMyGroups, type GroupSummary } from "@/lib/groups/queries";
import type { CurrencyCode } from "@/lib/money/currencies";
import type { Debt } from "@/lib/money/balances";
import { debts } from "@/lib/money/ledger";

export type HomeTotal = { currency: CurrencyCode; owe: number; owed: number };
export type HomeDebt = Debt & {
  groupId: string;
  groupName: string;
  currency: CurrencyCode;
  /** True when the other person owes me. */
  owesMe: boolean;
  /** The other person's name. */
  person: string;
};
export type HomeActivity = HistoryItem & { money: GroupMoney };

/**
 * Everything Home shows, across all my groups. Balances never mix currencies: one total per
 * currency. Debts are the simplified ones inside each group that involve me.
 */
export async function getHome(): Promise<{
  groups: GroupSummary[];
  totals: HomeTotal[];
  debts: HomeDebt[];
  activity: HomeActivity[];
}> {
  const groups = await listMyGroups();
  const monies = (await Promise.all(groups.map((g) => getGroupMoney(g.id)))).filter(
    (m): m is GroupMoney => m !== null,
  );

  const byCurrency = new Map<CurrencyCode, HomeTotal>();
  for (const g of groups) {
    const t = byCurrency.get(g.currency) ?? { currency: g.currency, owe: 0, owed: 0 };
    if (g.myNet < 0) t.owe += -g.myNet;
    else t.owed += g.myNet;
    byCurrency.set(g.currency, t);
  }

  const mine: HomeDebt[] = monies.flatMap((m) =>
    debts(m.ledger)
      .filter((d) => d.from === m.meId || d.to === m.meId)
      .map((d) => {
        const other = d.from === m.meId ? d.to : d.from;
        return {
          ...d,
          groupId: m.groupId,
          groupName: m.groupName,
          currency: m.currency,
          owesMe: d.to === m.meId,
          person: m.members.find((x) => x.id === other)?.name ?? "Someone",
        };
      }),
  );

  const activity = monies
    .flatMap((m) => historyOf(m).map((item) => ({ ...item, money: m })))
    .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 8);

  return { groups, totals: [...byCurrency.values()], debts: mine, activity };
}
