import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { CurrencyCode } from "@/lib/money/currencies";

export type GroupSummary = {
  id: string;
  name: string;
  type: string;
  cover: string | null;
  currency: CurrencyCode;
  memberCount: number;
  myNet: number;
};

export type GroupMember = {
  id: string;
  name: string;
  isMe: boolean;
  isOwner: boolean;
  placeholder: boolean;
  left: boolean;
  net: number;
};

export type GroupDetails = {
  id: string;
  name: string;
  type: string;
  cover: string | null;
  currency: CurrencyCode;
  /** Active members first (join order), then people who left. */
  members: GroupMember[];
  me: GroupMember;
  /** Any expense or settlement yet? (locks the currency) */
  hasHistory: boolean;
};

/** My groups, newest first, each with my balance in it. RLS returns only groups I'm in. */
export async function listMyGroups(): Promise<GroupSummary[]> {
  const supabase = await createClient();
  const [{ data: groups }, { data: balances }] = await Promise.all([
    supabase
      .from("groups")
      .select("id, name, type, cover, currency, created_at, group_members(id, left_at)")
      .order("created_at", { ascending: false }),
    supabase.from("my_group_balances").select("group_id, net_minor"),
  ]);
  const net = new Map((balances ?? []).map((b) => [b.group_id, b.net_minor ?? 0]));
  return (groups ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    type: g.type,
    cover: g.cover,
    currency: g.currency as CurrencyCode,
    memberCount: g.group_members.filter((m) => !m.left_at).length,
    myNet: net.get(g.id) ?? 0,
  }));
}

/** One group with its members and balances, or null if it doesn't exist or I'm not in it. */
export async function getGroup(id: string): Promise<GroupDetails | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  const [
    { data: group },
    { data: members },
    { data: balances },
    { count: expenses },
    { count: settlements },
  ] = await Promise.all([
    supabase.from("groups").select("id, name, type, cover, currency").eq("id", id).maybeSingle(),
    supabase
      .from("group_members")
      .select("id, user_id, display_name, role, placeholder, left_at, joined_at")
      .eq("group_id", id)
      .order("joined_at")
      .order("id"),
    supabase.from("group_member_balances").select("member_id, net_minor").eq("group_id", id),
    supabase.from("expenses").select("id", { count: "exact", head: true }).eq("group_id", id),
    supabase.from("settlements").select("id", { count: "exact", head: true }).eq("group_id", id),
  ]);
  if (!group || !members) return null;
  const net = new Map((balances ?? []).map((b) => [b.member_id, b.net_minor ?? 0]));
  const list: GroupMember[] = members
    .map((m) => ({
      id: m.id,
      name: m.display_name,
      isMe: m.user_id === uid && !m.left_at,
      isOwner: m.role === "owner" && !m.left_at,
      placeholder: m.placeholder,
      left: Boolean(m.left_at),
      net: net.get(m.id) ?? 0,
    }))
    .sort((a, b) => Number(a.left) - Number(b.left));
  const me = list.find((m) => m.isMe);
  if (!me) return null;
  return {
    id: group.id,
    name: group.name,
    type: group.type,
    cover: group.cover,
    currency: group.currency as CurrencyCode,
    members: list,
    me,
    hasHistory: (expenses ?? 0) + (settlements ?? 0) > 0,
  };
}

export type InvitePreview = {
  groupId: string;
  groupName: string;
  groupType: string;
  invitedBy: string | null;
  members: string[];
  placeholders: { id: string; name: string }[];
  alreadyMember: boolean;
};

/** What the join screen shows, or the reason the link doesn't work. */
export async function previewInvite(
  token: string,
): Promise<{ ok: true; invite: InvitePreview } | { ok: false; reason: "invalid" | "expired" }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("preview_invite", { p_token: token });
  if (error || !data)
    return { ok: false, reason: error?.message === "invite-expired" ? "expired" : "invalid" };
  const d = data as {
    group_id: string;
    group_name: string;
    group_type: string;
    invited_by: string | null;
    members: string[];
    placeholders: { id: string; name: string }[];
    already_member: boolean;
  };
  return {
    ok: true,
    invite: {
      groupId: d.group_id,
      groupName: d.group_name,
      groupType: d.group_type,
      invitedBy: d.invited_by,
      members: d.members,
      placeholders: d.placeholders,
      alreadyMember: d.already_member,
    },
  };
}
