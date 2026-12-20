import { checkAmount, fail, ok, type Result } from "./errors";
import { orderParticipants, splitEqual, splitPercent, type Share } from "./split";

/**
 * The one entry point that turns an expense form into exact shares (DATA_MODEL §5).
 * Used by the Add/Edit expense form for live feedback and, in Phase 4, by the server
 * before calling the database (which re-checks the same invariants).
 */
export type SplitInput =
  | { method: "equal"; participants: string[] }
  /** Exact amounts in minor units. Participants left at 0 are dropped. */
  | { method: "exact"; amounts: Record<string, number> }
  /** Percentages in basis points (33,33% = 3333). Must total 10000. */
  | { method: "percent"; percents: Record<string, number> };

export type ComputedShares = {
  /** Only people with a share > 0, in deterministic order (payer first, then join order). */
  shares: Share[];
  /** Kept for percent expenses so the details screen can show "30%" as entered. */
  percentBp?: Record<string, number>;
  /** Non-blocking notices for the form. */
  warnings: Array<"no-effect">;
};

export function computeShares(
  amount: number,
  paidBy: string,
  split: SplitInput,
  /** All group member ids in join order — defines the rounding order. */
  memberOrder: string[],
): Result<ComputedShares> {
  const amountError = checkAmount(amount);
  if (amountError) return fail(amountError);

  const ids =
    split.method === "equal"
      ? split.participants
      : Object.keys(split.method === "exact" ? split.amounts : split.percents);
  for (const id of [paidBy, ...ids]) {
    if (!memberOrder.includes(id)) return fail({ code: "unknown-member", memberId: id });
  }

  const ordered = orderParticipants(
    paidBy,
    memberOrder.filter((id) => ids.includes(id)),
  );

  let shares: Share[];
  let percentBp: Record<string, number> | undefined;

  if (split.method === "equal") {
    if (ordered.length === 0) return fail({ code: "no-participants" });
    shares = splitEqual(amount, ordered);
  } else if (split.method === "exact") {
    const values = ordered.map((id) => split.amounts[id]);
    if (values.some((v) => !Number.isSafeInteger(v))) return fail({ code: "amount-not-whole" });
    if (values.some((v) => v < 0)) return fail({ code: "negative-share" });
    const remaining = amount - values.reduce((s, v) => s + v, 0);
    if (remaining !== 0) return fail({ code: "exact-mismatch", remaining });
    shares = ordered.map((memberId, i) => ({ memberId, amount: values[i] }));
  } else {
    const bps = ordered.map((id) => split.percents[id]);
    if (bps.some((v) => !Number.isSafeInteger(v))) return fail({ code: "amount-not-whole" });
    if (bps.some((v) => v < 0)) return fail({ code: "negative-share" });
    const remainingBp = 10000 - bps.reduce((s, v) => s + v, 0);
    if (remainingBp !== 0) return fail({ code: "percent-mismatch", remainingBp });
    shares = splitPercent(
      amount,
      ordered.map((memberId, i) => ({ memberId, bp: bps[i] })),
    );
    percentBp = Object.fromEntries(ordered.map((id, i) => [id, bps[i]]).filter(([, bp]) => Number(bp) > 0));
  }

  shares = shares.filter((s) => s.amount > 0);
  if (shares.length === 0) return fail({ code: "no-participants" });

  const warnings: ComputedShares["warnings"] = [];
  if (shares.length === 1 && shares[0].memberId === paidBy) warnings.push("no-effect");
  return ok({ shares, percentBp, warnings });
}

/** One row of `expense_splits`, as create_expense / update_expense expect it. */
export type SplitRow = { member_id: string; share_minor: number; percent_bp?: number };

/**
 * Turns computed shares into the rows sent to the database. For percent splits everyone with a
 * percentage gets a row — even if rounding left them at 0 — so the stored percentages total 100%.
 */
export function splitRows(computed: ComputedShares): SplitRow[] {
  const share = new Map(computed.shares.map((s) => [s.memberId, s.amount]));
  if (!computed.percentBp) {
    return computed.shares.map((s) => ({ member_id: s.memberId, share_minor: s.amount }));
  }
  const ids = [...computed.shares.map((s) => s.memberId)];
  for (const id of Object.keys(computed.percentBp)) if (!share.has(id)) ids.push(id);
  return ids.map((id) => ({
    member_id: id,
    share_minor: share.get(id) ?? 0,
    percent_bp: computed.percentBp![id],
  }));
}
