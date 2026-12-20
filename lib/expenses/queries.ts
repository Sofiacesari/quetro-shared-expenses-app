import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { CategoryKey } from "@/lib/categories";
import type { CurrencyCode } from "@/lib/money/currencies";
import type { ExpenseRecord, Ledger, SettlementRecord } from "@/lib/money/ledger";
import type { SplitInput } from "@/lib/money/shares";

export type MoneyMember = { id: string; name: string; active: boolean; placeholder: boolean };

export type ExpenseItem = {
  id: string;
  description: string;
  amount: number;
  category: CategoryKey;
  date: string; // YYYY-MM-DD
  paidBy: string;
  createdBy: string;
  method: "equal" | "exact" | "percent";
  notes: string | null;
  updatedAt: string;
  createdAt: string;
  /** Rows as stored: share and (percent splits) the percentage entered. */
  splits: { memberId: string; share: number; percentBp: number | null }[];
};

export type SettlementItem = {
  id: string;
  from: string;
  to: string;
  amount: number;
  date: string;
  note: string | null;
  recordedBy: string;
  createdAt: string;
  cancelledAt: string | null;
  cancelledBy: string | null;
};

/**
 * Everything about a group's money, read as the signed-in user (RLS applies), turned into the
 * same Ledger the money core and its tests use — so previews in the UI match the database.
 */
export type GroupMoney = {
  groupId: string;
  groupName: string;
  currency: CurrencyCode;
  meId: string;
  /** Join order (this order decides who absorbs rounding cents). */
  members: MoneyMember[];
  expenses: ExpenseItem[];
  /** Newest first, cancelled ones included (they stay in history). */
  settlements: SettlementItem[];
  ledger: Ledger;
};

export function splitInputOf(e: Pick<ExpenseItem, "method" | "splits">): SplitInput {
  if (e.method === "equal") return { method: "equal", participants: e.splits.map((s) => s.memberId) };
  if (e.method === "exact")
    return { method: "exact", amounts: Object.fromEntries(e.splits.map((s) => [s.memberId, s.share])) };
  return {
    method: "percent",
    percents: Object.fromEntries(e.splits.map((s) => [s.memberId, s.percentBp ?? 0])),
  };
}

export async function getGroupMoney(groupId: string): Promise<GroupMoney | null> {
  if (!/^[0-9a-f-]{36}$/i.test(groupId)) return null;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  const [{ data: group }, { data: members }, { data: expenses }, { data: settlements }] = await Promise.all([
    supabase.from("groups").select("id, name, currency").eq("id", groupId).maybeSingle(),
    supabase
      .from("group_members")
      .select("id, user_id, display_name, placeholder, left_at")
      .eq("group_id", groupId)
      .order("joined_at")
      .order("id"),
    supabase
      .from("expenses")
      .select(
        "id, description, amount_minor, category, expense_date, paid_by_member_id, created_by_member_id, split_method, notes, updated_at, created_at, expense_splits(member_id, share_minor, percent_bp)",
      )
      .eq("group_id", groupId)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("settlements")
      .select(
        "id, from_member_id, to_member_id, amount_minor, settled_on, note, created_by_member_id, created_at, cancelled_at, cancelled_by_member_id",
      )
      .eq("group_id", groupId)
      .order("settled_on", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);
  if (!group || !members) return null;
  const me = members.find((m) => m.user_id === uid && !m.left_at);
  if (!me) return null;

  const memberList: MoneyMember[] = members.map((m) => ({
    id: m.id,
    name: m.display_name,
    active: !m.left_at,
    placeholder: m.placeholder,
  }));
  const order = new Map(memberList.map((m, i) => [m.id, i]));

  const items: ExpenseItem[] = (expenses ?? []).map((e) => ({
    id: e.id,
    description: e.description,
    amount: e.amount_minor,
    category: e.category as CategoryKey,
    date: e.expense_date,
    paidBy: e.paid_by_member_id,
    createdBy: e.created_by_member_id,
    method: e.split_method as ExpenseItem["method"],
    notes: e.notes,
    updatedAt: e.updated_at,
    createdAt: e.created_at,
    splits: e.expense_splits
      .map((s) => ({ memberId: s.member_id, share: s.share_minor, percentBp: s.percent_bp }))
      .sort((a, b) => (order.get(a.memberId) ?? 0) - (order.get(b.memberId) ?? 0)),
  }));

  const settlementItems: SettlementItem[] = (settlements ?? []).map((s) => ({
    id: s.id,
    from: s.from_member_id,
    to: s.to_member_id,
    amount: s.amount_minor,
    date: s.settled_on,
    note: s.note,
    recordedBy: s.created_by_member_id,
    createdAt: s.created_at,
    cancelledAt: s.cancelled_at,
    cancelledBy: s.cancelled_by_member_id,
  }));

  const ledger: Ledger = {
    members: memberList.map((m) => ({ id: m.id, active: m.active })),
    expenses: items.map((e): ExpenseRecord => ({
      id: e.id,
      createdBy: e.createdBy,
      paidBy: e.paidBy,
      amount: e.amount,
      split: splitInputOf(e),
      shares: e.splits.filter((s) => s.share > 0).map((s) => ({ memberId: s.memberId, amount: s.share })),
    })),
    // Oldest first, as they happened.
    settlements: [...settlementItems].reverse().map((s): SettlementRecord => ({
      id: s.id,
      from: s.from,
      to: s.to,
      amount: s.amount,
      recordedBy: s.recordedBy,
      cancelled: Boolean(s.cancelledAt),
    })),
  };

  return {
    groupId: group.id,
    groupName: group.name,
    currency: group.currency as CurrencyCode,
    meId: me.id,
    members: memberList,
    expenses: items,
    settlements: settlementItems,
    ledger,
  };
}

/** The group an expense belongs to (RLS: null if I can't see it). */
export async function groupOfExpense(expenseId: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(expenseId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("expenses").select("group_id").eq("id", expenseId).maybeSingle();
  return data?.group_id ?? null;
}

/** The group a settlement belongs to (RLS: null if I can't see it). */
export async function groupOfSettlement(settlementId: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(settlementId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("settlements").select("group_id").eq("id", settlementId).maybeSingle();
  return data?.group_id ?? null;
}

/** My effect from one expense: > 0 I lent, < 0 I owe, 0 not involved. */
export function impactOn(e: ExpenseItem, memberId: string): number {
  const mine = e.splits.find((s) => s.memberId === memberId)?.share ?? 0;
  return (e.paidBy === memberId ? e.amount : 0) - mine;
}

export type HistoryItem =
  | { kind: "expense"; date: string; createdAt: string; expense: ExpenseItem }
  | { kind: "settlement"; date: string; createdAt: string; settlement: SettlementItem };

/** Expenses and payments in one list, newest first (by day, then by when they were added). */
export function historyOf(money: Pick<GroupMoney, "expenses" | "settlements">): HistoryItem[] {
  const items: HistoryItem[] = [
    ...money.expenses.map((e) => ({
      kind: "expense" as const,
      date: e.date,
      createdAt: e.createdAt,
      expense: e,
    })),
    ...money.settlements.map((s) => ({
      kind: "settlement" as const,
      date: s.date,
      createdAt: s.createdAt,
      settlement: s,
    })),
  ];
  return items.sort((a, b) =>
    a.date !== b.date
      ? a.date < b.date
        ? 1
        : -1
      : a.createdAt < b.createdAt
        ? 1
        : a.createdAt > b.createdAt
          ? -1
          : 0,
  );
}
