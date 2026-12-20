"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dbError, type DbError } from "@/lib/supabase/errors";
import { CURRENCIES, type CurrencyCode } from "@/lib/money/currencies";
import { formatMoney } from "@/lib/money/format";
import { GROUP_TYPES } from "./covers";

/** Form result: success redirects or refreshes; failure returns a message. */
export type ActionState = { error?: string; ok?: string } | undefined;

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/** Every database refusal, in plain words. */
function explain(e: DbError, currency: CurrencyCode = "ARS"): string {
  const money = (n: unknown) => formatMoney(Math.abs(Number(n) || 0), currency);
  switch (e.code) {
    case "balance-not-zero":
      return Number(e.detail.net) < 0
        ? `Settle up first: there's still ${money(e.detail.net)} to pay back.`
        : `Settle up first: there's still ${money(e.detail.net)} to be paid back.`;
    case "group-not-settled":
      return "Everyone needs to be settled up before the group can be deleted.";
    case "currency-locked":
      return "The currency can't change once the group has expenses or settlements.";
    case "not-owner":
      return "Only the group owner can do that.";
    case "invite-expired":
      return "This invite link has expired. Ask for a new one.";
    case "invite-invalid":
      return "This invite link doesn't work anymore. Ask for a new one.";
    case "already-member":
      return "You're already in this group.";
    case "placeholder-taken":
      return "Someone already joined as that person. Join as yourself instead.";
    case "member-left":
      return "That person has already left the group.";
    case "not-found":
      return "This group isn't available anymore.";
    case "not-authenticated":
      return "Please log in again.";
    default:
      return "Something went wrong. Please try again.";
  }
}

function validGroupFields(form: FormData) {
  const name = text(form, "name");
  const type = text(form, "type");
  const currency = text(form, "currency").toUpperCase();
  const cover = text(form, "cover") || null;
  if (!name) return { error: "Give the group a name." } as const;
  if (name.length > 50) return { error: "Keep the name under 50 characters." } as const;
  if (!GROUP_TYPES.some((t) => t.key === type)) return { error: "Choose what kind of group it is." } as const;
  if (!(currency in CURRENCIES)) return { error: "Choose a currency." } as const;
  return { name, type, currency, cover } as const;
}

export async function createGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const fields = validGroupFields(form);
  if ("error" in fields) return { error: fields.error };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", {
    p_name: fields.name,
    p_type: fields.type,
    p_currency: fields.currency,
    p_cover: fields.cover ?? undefined,
  });
  const e = dbError(error);
  if (e || !data) return { error: explain(e ?? { code: "unexpected", detail: {} }) };
  revalidatePath("/groups");
  redirect(`/groups/${data.id}?new=1`);
}

export async function updateGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const id = text(form, "groupId");
  const fields = validGroupFields(form);
  if ("error" in fields) return { error: fields.error };
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_group", {
    p_group_id: id,
    p_name: fields.name,
    p_type: fields.type,
    p_currency: fields.currency,
    p_cover: fields.cover ?? undefined,
  });
  const e = dbError(error);
  if (e) return { error: explain(e) };
  revalidatePath("/groups", "layout");
  return { ok: "Saved." };
}

/** The group's invite link token (created on first use; a fresh one when resetting). */
export async function getInviteToken(
  groupId: string,
  reset = false,
): Promise<{ token?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_or_reset_invite", { p_group_id: groupId, p_reset: reset });
  const e = dbError(error);
  if (e || !data?.[0]) return { error: explain(e ?? { code: "unexpected", detail: {} }) };
  return { token: data[0].token };
}

export async function addPlaceholder(_: ActionState, form: FormData): Promise<ActionState> {
  const groupId = text(form, "groupId");
  const name = text(form, "name");
  if (!name) return { error: "Type their name." };
  if (name.length > 40) return { error: "Keep the name under 40 characters." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_placeholder_member", { p_group_id: groupId, p_name: name });
  const e = dbError(error);
  if (e) return { error: explain(e) };
  revalidatePath("/groups", "layout");
  return { ok: `${name} was added. Send them the invite link so they can join as themselves.` };
}

export async function joinGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const token = text(form, "token");
  const claim = text(form, "claim") || undefined;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invite", { p_token: token, p_claim_member_id: claim });
  const e = dbError(error);
  if (e || !data) return { error: explain(e ?? { code: "unexpected", detail: {} }) };
  revalidatePath("/groups", "layout");
  redirect(`/groups/${data}?joined=1`);
}

export async function leaveGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const groupId = text(form, "groupId");
  const currency = text(form, "currency") as CurrencyCode;
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_group", { p_group_id: groupId });
  const e = dbError(error);
  if (e) return { error: explain(e, currency) };
  revalidatePath("/groups", "layout");
  redirect("/groups");
}

export async function removeMember(_: ActionState, form: FormData): Promise<ActionState> {
  const memberId = text(form, "memberId");
  const currency = text(form, "currency") as CurrencyCode;
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { p_member_id: memberId });
  const e = dbError(error);
  if (e) return { error: explain(e, currency) };
  revalidatePath("/groups", "layout");
  return { ok: "Removed." };
}

export async function deleteGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const groupId = text(form, "groupId");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_group", { p_group_id: groupId });
  const e = dbError(error);
  if (e) return { error: explain(e) };
  revalidatePath("/groups", "layout");
  redirect("/groups");
}
