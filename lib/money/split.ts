/**
 * Expense splitting. Every function works on whole minor units and guarantees that the
 * shares add up EXACTLY to the amount. See docs/DATA_MODEL.md §5.
 *
 * `participants` must already be in the deterministic order from §5:
 * payer first (if participating), then by join date. Use `orderParticipants`.
 */

export type Share = { memberId: string; amount: number };

export function orderParticipants(payerId: string, idsInJoinOrder: string[]): string[] {
  return idsInJoinOrder.includes(payerId)
    ? [payerId, ...idsInJoinOrder.filter((id) => id !== payerId)]
    : [...idsInJoinOrder];
}

/** Equal split: leftover cents go to the first participants (the payer absorbs rounding). */
export function splitEqual(amount: number, participants: string[]): Share[] {
  if (participants.length === 0) return [];
  const base = Math.floor(amount / participants.length);
  const remainder = amount - base * participants.length;
  return participants.map((memberId, i) => ({ memberId, amount: base + (i < remainder ? 1 : 0) }));
}

/** Percent split by basis points (must total 10000), using the largest remainder method. */
export function splitPercent(amount: number, rows: Array<{ memberId: string; bp: number }>): Share[] {
  const exact = rows.map((r) => ({ ...r, product: amount * r.bp }));
  const shares = exact.map((r) => ({ memberId: r.memberId, amount: Math.floor(r.product / 10000) }));
  let leftover = amount - shares.reduce((sum, s) => sum + s.amount, 0);
  const byRemainder = exact
    .map((r, i) => ({ i, frac: r.product % 10000 }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of byRemainder) {
    if (leftover <= 0) break;
    shares[i].amount += 1;
    leftover -= 1;
  }
  return shares;
}

/** How far custom amounts are from the total: > 0 still to assign, < 0 over. */
export function remainingToAssign(amount: number, assigned: number[]): number {
  return amount - assigned.reduce((sum, a) => sum + a, 0);
}
