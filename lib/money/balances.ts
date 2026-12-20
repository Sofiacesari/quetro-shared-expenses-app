/**
 * Net balances and "who owes whom" (docs/DATA_MODEL.md §4).
 * net = what you paid (expenses + settlements sent) − what you consumed (shares + settlements received)
 * net > 0 → you are owed · net < 0 → you owe · the nets of a group always sum to exactly 0.
 *
 * In the app the database computes nets (a SQL view); this TypeScript version is used for
 * previews ("After this change Mateo owes you …") and for tests.
 */

export type ExpenseInput = {
  paidBy: string;
  amount: number;
  shares: Array<{ memberId: string; amount: number }>;
};
export type SettlementInput = { from: string; to: string; amount: number; cancelled?: boolean };
export type Debt = { from: string; to: string; amount: number };

export function netBalances(
  memberIds: string[],
  expenses: ExpenseInput[],
  settlements: SettlementInput[],
): Map<string, number> {
  const net = new Map(memberIds.map((id) => [id, 0]));
  const add = (id: string, v: number) => net.set(id, (net.get(id) ?? 0) + v);
  for (const e of expenses) {
    add(e.paidBy, e.amount);
    for (const s of e.shares) add(s.memberId, -s.amount);
  }
  for (const s of settlements) {
    if (s.cancelled) continue;
    add(s.from, s.amount);
    add(s.to, -s.amount);
  }
  return net;
}

/** Fewest payments that settle everyone; deterministic (ties by id). At most n − 1 debts. */
export function simplifyDebts(net: Map<string, number>): Debt[] {
  const byAmountThenId = (a: [string, number], b: [string, number]) =>
    b[1] - a[1] || a[0].localeCompare(b[0]);
  const creditors = [...net].filter(([, v]) => v > 0).sort(byAmountThenId);
  const debtors = [...net]
    .filter(([, v]) => v < 0)
    .map(([id, v]): [string, number] => [id, -v])
    .sort(byAmountThenId);

  const debts: Debt[] = [];
  let i = 0;
  let j = 0;
  while (i < creditors.length && j < debtors.length) {
    const amount = Math.min(creditors[i][1], debtors[j][1]);
    debts.push({ from: debtors[j][0], to: creditors[i][0], amount });
    creditors[i][1] -= amount;
    debtors[j][1] -= amount;
    if (creditors[i][1] === 0) i++;
    if (debtors[j][1] === 0) j++;
  }
  return debts;
}

/** The most `from` can repay `to` without anyone's balance flipping (§4.5, decision D17). */
export function maxSettlement(net: Map<string, number>, from: string, to: string): number {
  return Math.max(0, Math.min(-(net.get(from) ?? 0), net.get(to) ?? 0));
}
