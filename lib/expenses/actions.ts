"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/supabase/errors";
import { CATEGORIES } from "@/lib/categories";
import type { MoneyError } from "@/lib/money/errors";
import { moneyErrorMessage, type MessageContext } from "@/lib/money/messages";
import type { SplitRow } from "@/lib/money/shares";
import type { CurrencyCode } from "@/lib/money/currencies";

/** What the expense form sends. Shares are computed in the browser and re-checked by the database. */
export type ExpenseInput = {
  id: string;
  groupId: string;
  description: string;
  amount: number;
  date: string;
  category: string;
  paidBy: string;
  method: "equal" | "exact" | "percent";
  splits: SplitRow[];
  notes: string;
  /** Only when editing: the version the form was loaded from (stale-save protection). */
  expectedUpdatedAt?: string;
};

type Names = { currency: CurrencyCode; names: Record<string, string> };

const MONEY_CODES = new Set([
  "amount-not-positive",
  "amount-too-large",
  "amount-not-whole",
  "no-participants",
  "exact-mismatch",
  "percent-mismatch",
  "negative-share",
  "unknown-member",
  "member-left",
  "not-creator",
  "not-found",
]);

function explain(code: string, detail: Record<string, unknown>, ctx: Names): string {
  if (code === "stale")
    return "Someone saved this expense on another device meanwhile. Reload to see the latest.";
  if (code === "split-invalid") return "The split doesn't add up. Check the amounts and try again.";
  if (MONEY_CODES.has(code)) {
    const messageCtx: MessageContext = { currency: ctx.currency, name: (id) => ctx.names[id] ?? "Someone" };
    return moneyErrorMessage({ code, ...detail } as MoneyError, messageCtx);
  }
  return "Couldn't save. Check your connection and try again.";
}

function check(input: ExpenseInput): string | null {
  const description = input.description.trim();
  if (!description) return "Add a short description, e.g. “Groceries”.";
  if (description.length > 80) return "Keep the description under 80 characters.";
  if (input.notes.length > 500) return "Keep notes under 500 characters.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return "Choose a date.";
  if (!CATEGORIES.some((c) => c.key === input.category)) return "Choose a category.";
  return null;
}

export async function saveExpense(input: ExpenseInput, ctx: Names): Promise<{ error: string }> {
  const problem = check(input);
  if (problem) return { error: problem };
  const supabase = await createClient();
  const common = {
    p_description: input.description.trim(),
    p_amount_minor: input.amount,
    p_expense_date: input.date,
    p_category: input.category,
    p_paid_by: input.paidBy,
    p_split_method: input.method,
    p_splits: input.splits,
    p_notes: input.notes.trim() || undefined,
  };
  const { error } = input.expectedUpdatedAt
    ? await supabase.rpc("update_expense", {
        p_id: input.id,
        p_expected_updated_at: input.expectedUpdatedAt,
        ...common,
      })
    : await supabase.rpc("create_expense", { p_id: input.id, p_group_id: input.groupId, ...common });
  const e = dbError(error);
  if (e) return { error: explain(e.code, e.detail, ctx) };
  revalidatePath("/groups", "layout");
  revalidatePath("/expenses", "layout");
  redirect(input.expectedUpdatedAt ? `/expenses/${input.id}?saved=1` : `/groups/${input.groupId}?added=1`);
}

export async function deleteExpense(_: { error?: string } | undefined, form: FormData) {
  const id = String(form.get("id") ?? "");
  const groupId = String(form.get("groupId") ?? "");
  const currency = String(form.get("currency") ?? "ARS") as CurrencyCode;
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_expense", { p_id: id });
  const e = dbError(error);
  if (e) return { error: explain(e.code, e.detail, { currency, names: {} }) };
  revalidatePath("/groups", "layout");
  revalidatePath("/expenses", "layout");
  redirect(`/groups/${groupId}?deleted=1`);
}
