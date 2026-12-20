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
  /** Rows as stored: share and (percent splits) the percentage entered. */
  splits: { memberId: string; share: number; percentBp: number | null }[];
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
      .select("id, from_member_id, to_member_id, amount_minor, created_by_member_id, cancelled_at")
      .eq("group_id", groupId),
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
    splits: e.expense_splits
      .map((s) => ({ memberId: s.member_id, share: s.share_minor, percentBp: s.percent_bp }))
      .sort((a, b) => (order.get(a.memberId) ?? 0) - (order.get(b.memberId) ?? 0)),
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
    settlements: (settlements ?? []).map((s): SettlementRecord => ({
      id: s.id,
      from: s.from_member_id,
      to: s.to_member_id,
      amount: s.amount_minor,
      recordedBy: s.created_by_member_id,
      cancelled: Boolean(s.cancelled_at),
    })),
  };

  return {
    groupId: group.id,
    groupName: group.name,
    currency: group.currency as CurrencyCode,
    meId: me.id,
    members: memberList,
    expenses: items,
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

/** My effect from one expense: > 0 I lent, < 0 I owe, 0 not involved. */
export function impactOn(e: ExpenseItem, memberId: string): number {
  const mine = e.splits.find((s) => s.memberId === memberId)?.share ?? 0;
  return (e.paidBy === memberId ? e.amount : 0) - mine;
}
