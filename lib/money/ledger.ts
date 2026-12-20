/**
 * A group's money, as a pure, immutable model of the rules in docs/DATA_MODEL.md.
 *
 * Each operation mirrors a database function planned for Phase 2 (create_expense,
 * update_expense, delete_expense, record_settlement, cancel_settlement, leave_group) and
 * enforces the same rules, so:
 *   - the UI can preview the exact effect of a change before saving ("After this change…");
 *   - property tests can hammer the rules with thousands of random actions;
 *   - the Phase 2 database tests can be checked against this reference.
 * Operations never mutate: they return a new Ledger or a typed error.
 */
import { netBalances, simplifyDebts, maxSettlement, type Debt } from "./balances";
import { checkAmount, fail, ok, type MoneyError, type Result } from "./errors";
import { computeShares, type SplitInput } from "./shares";
import type { Share } from "./split";

export type Member = { id: string; active: boolean };

export type ExpenseRecord = {
  id: string;
  createdBy: string;
  paidBy: string;
  amount: number;
  split: SplitInput;
  shares: Share[];
};

export type SettlementRecord = {
  id: string;
  from: string;
  to: string;
  amount: number;
  recordedBy: string;
  cancelled: boolean;
};

export type Ledger = {
  /** In join order — this order decides who absorbs rounding cents. */
  members: Member[];
  expenses: ExpenseRecord[];
  settlements: SettlementRecord[];
};

export type ExpenseDraft = { id: string; paidBy: string; amount: number; split: SplitInput };
export type SettlementDraft = { id: string; from: string; to: string; amount: number };

export function emptyLedger(memberIds: string[]): Ledger {
  return { members: memberIds.map((id) => ({ id, active: true })), expenses: [], settlements: [] };
}

// ---------- reading ----------

export function nets(ledger: Ledger): Map<string, number> {
  return netBalances(
    ledger.members.map((m) => m.id),
    ledger.expenses.map((e) => ({ paidBy: e.paidBy, amount: e.amount, shares: e.shares })),
    ledger.settlements,
  );
}

/** Outstanding debts, simplified (D13). */
export function debts(ledger: Ledger): Debt[] {
  return simplifyDebts(nets(ledger));
}

/** Most `from` may repay `to` right now (D17). */
export function settlementLimit(ledger: Ledger, from: string, to: string): number {
  return maxSettlement(nets(ledger), from, to);
}

// ---------- helpers ----------

function member(ledger: Ledger, id: string): Member | undefined {
  return ledger.members.find((m) => m.id === id);
}

/** Every person must exist and still be in the group. */
function requireActive(ledger: Ledger, ids: string[]): MoneyError | null {
  for (const id of ids) {
    const m = member(ledger, id);
    if (!m) return { code: "unknown-member", memberId: id };
    if (!m.active) return { code: "member-left", memberId: id };
  }
  return null;
}

/** Everyone an expense involves: the payer, everyone with a share, and — for percent splits —
 * anyone given a percentage that rounded to 0 (the database keeps their row too). */
function peopleIn(e: Pick<ExpenseRecord, "paidBy" | "shares" | "split">): string[] {
  const people = [e.paidBy, ...e.shares.map((s) => s.memberId)];
  if (e.split.method === "percent") {
    for (const [id, bp] of Object.entries(e.split.percents)) if (bp > 0) people.push(id);
  }
  return people;
}

function buildExpense(ledger: Ledger, createdBy: string, draft: ExpenseDraft): Result<ExpenseRecord> {
  const computed = computeShares(
    draft.amount,
    draft.paidBy,
    draft.split,
    ledger.members.map((m) => m.id),
  );
  if (!computed.ok) return computed;
  const record = { ...draft, createdBy, shares: computed.value.shares };
  const inactive = requireActive(ledger, peopleIn(record));
  return inactive ? fail(inactive) : ok(record);
}

// ---------- expenses ----------

/** create_expense. Idempotent: re-sending the same id returns the ledger unchanged. */
export function addExpense(ledger: Ledger, actor: string, draft: ExpenseDraft): Result<Ledger> {
  const actorError = requireActive(ledger, [actor]);
  if (actorError) return fail(actorError);
  if (ledger.expenses.some((e) => e.id === draft.id)) return ok(ledger);
  const built = buildExpense(ledger, actor, draft);
  if (!built.ok) return built;
  return ok({ ...ledger, expenses: [...ledger.expenses, built.value] });
}

/**
 * update_expense. Creator only (D6). Overwrites — no history kept. Refused if anyone in the
 * old or new version has left the group (D21). Settlements are never touched.
 */
export function editExpense(ledger: Ledger, actor: string, draft: ExpenseDraft): Result<Ledger> {
  const existing = ledger.expenses.find((e) => e.id === draft.id);
  if (!existing) return fail({ code: "not-found" });
  if (existing.createdBy !== actor) return fail({ code: "not-creator" });
  const oldPeople = requireActive(ledger, peopleIn(existing));
  if (oldPeople) return fail(oldPeople);
  const built = buildExpense(ledger, actor, draft);
  if (!built.ok) return built;
  return ok({
    ...ledger,
    expenses: ledger.expenses.map((e) => (e.id === draft.id ? built.value : e)),
  });
}

/** delete_expense. Creator only (D6), permanent (D20), refused if someone involved has left (D21). */
export function deleteExpense(ledger: Ledger, actor: string, id: string): Result<Ledger> {
  const existing = ledger.expenses.find((e) => e.id === id);
  if (!existing) return fail({ code: "not-found" });
  if (existing.createdBy !== actor) return fail({ code: "not-creator" });
  const people = requireActive(ledger, peopleIn(existing));
  if (people) return fail(people);
  return ok({ ...ledger, expenses: ledger.expenses.filter((e) => e.id !== id) });
}

// ---------- settlements ----------

/**
 * record_settlement. Either person involved may record it (D17b). Full or partial, never
 * more than the limit (D17), so nobody's balance flips. Idempotent on id.
 */
export function recordSettlement(ledger: Ledger, actor: string, draft: SettlementDraft): Result<Ledger> {
  if (ledger.settlements.some((s) => s.id === draft.id)) return ok(ledger);
  const people = requireActive(ledger, [actor, draft.from, draft.to]);
  if (people) return fail(people);
  if (draft.from === draft.to) return fail({ code: "same-person" });
  if (actor !== draft.from && actor !== draft.to) return fail({ code: "not-involved" });
  const amountError = checkAmount(draft.amount);
  if (amountError) return fail(amountError);
  const max = settlementLimit(ledger, draft.from, draft.to);
  if (draft.amount > max) return fail({ code: "over-limit", max });
  return ok({
    ...ledger,
    settlements: [...ledger.settlements, { ...draft, recordedBy: actor, cancelled: false }],
  });
}

/** cancel_settlement. Recorder only (D19); stays in history; refused if someone left (D21). */
export function cancelSettlement(ledger: Ledger, actor: string, id: string): Result<Ledger> {
  const s = ledger.settlements.find((x) => x.id === id);
  if (!s) return fail({ code: "not-found" });
  if (s.recordedBy !== actor) return fail({ code: "not-recorder" });
  if (s.cancelled) return fail({ code: "already-cancelled" });
  const people = requireActive(ledger, [s.from, s.to]);
  if (people) return fail(people);
  return ok({
    ...ledger,
    settlements: ledger.settlements.map((x) => (x.id === id ? { ...x, cancelled: true } : x)),
  });
}

// ---------- members ----------

/** leave_group / remove_member: only with a zero balance. History stays. */
export function leaveGroup(ledger: Ledger, memberId: string): Result<Ledger> {
  const people = requireActive(ledger, [memberId]);
  if (people) return fail(people);
  const net = nets(ledger).get(memberId) ?? 0;
  if (net !== 0) return fail({ code: "balance-not-zero", net });
  return ok({
    ...ledger,
    members: ledger.members.map((m) => (m.id === memberId ? { ...m, active: false } : m)),
  });
}

/** Adds someone (a new joiner or a placeholder) at the end of the join order. */
export function addMember(ledger: Ledger, memberId: string): Ledger {
  if (member(ledger, memberId)) return ledger;
  return { ...ledger, members: [...ledger.members, { id: memberId, active: true }] };
}
