"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/supabase/errors";
import type { CurrencyCode } from "@/lib/money/currencies";
import type { MoneyError } from "@/lib/money/errors";
import { moneyErrorMessage } from "@/lib/money/messages";

const MONEY_CODES = new Set([
  "amount-not-positive",
  "amount-too-large",
  "amount-not-whole",
  "unknown-member",
  "member-left",
  "not-involved",
  "same-person",
  "over-limit",
  "not-recorder",
  "already-cancelled",
  "not-found",
]);

type Ctx = { currency: CurrencyCode; names: Record<string, string> };

function explain(code: string, detail: Record<string, unknown>, ctx: Ctx): string {
  if (MONEY_CODES.has(code)) {
    return moneyErrorMessage({ code, ...detail } as MoneyError, {
      currency: ctx.currency,
      name: (id) => ctx.names[id] ?? "Someone",
    });
  }
  return "Couldn't save. Check your connection and try again.";
}

export type SettlementInput = {
  id: string;
  groupId: string;
  from: string;
  to: string;
  amount: number;
  date: string;
  note: string;
  /** Where to go afterwards (Home, the group's balances…). */
  back: string;
};

/** Records a full or partial repayment (D17). Idempotent on id, so a double tap is harmless. */
export async function recordSettlement(input: SettlementInput, ctx: Ctx): Promise<{ error: string }> {
  if (input.note.length > 200) return { error: "Keep the note under 200 characters." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { error: "Choose a date." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_settlement", {
    p_id: input.id,
    p_group_id: input.groupId,
    p_from: input.from,
    p_to: input.to,
    p_amount_minor: input.amount,
    p_settled_on: input.date,
    p_note: input.note.trim() || undefined,
  });
  const e = dbError(error);
  if (e) return { error: explain(e.code, e.detail, ctx) };
  revalidatePath("/", "layout");
  const back = input.back.startsWith("/") && !input.back.startsWith("//") ? input.back : "/";
  redirect(`${back}${back.includes("?") ? "&" : "?"}settled=1`);
}

/** Recorder only (D19); stays in history as cancelled; refused if someone left (D21). */
export async function cancelSettlement(_: { error?: string } | undefined, form: FormData) {
  const id = String(form.get("id") ?? "");
  const currency = String(form.get("currency") ?? "ARS") as CurrencyCode;
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_settlement", { p_id: id });
  const e = dbError(error);
  if (e) return { error: explain(e.code, e.detail, { currency, names: {} }) };
  revalidatePath("/", "layout");
  redirect(`/settlements/${id}?cancelled=1`);
}
