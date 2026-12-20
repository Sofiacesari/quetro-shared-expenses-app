import "server-only";
import { createClient } from "@/lib/supabase/server";
import { listMyGroups, type GroupSummary } from "@/lib/groups/queries";
import type { CategoryKey } from "@/lib/categories";
import type { CurrencyCode } from "@/lib/money/currencies";
import { dayOf } from "@/lib/dates";

export const ACTIVITY_FILTERS = ["all", "expenses", "payments", "people"] as const;
export type ActivityFilter = (typeof ACTIVITY_FILTERS)[number];

const KINDS: Record<Exclude<ActivityFilter, "all">, string[]> = {
  expenses: ["expense"],
  payments: ["settlement"],
  people: [
    "member_joined",
    "member_left",
    "member_removed",
    "member_claimed",
    "member_added",
    "group_updated",
  ],
};

type Base = {
  key: string;
  groupId: string;
  groupName: string;
  currency: CurrencyCode;
  day: string;
  at: string;
};

export type ActivityItem = Base &
  (
    | {
        kind: "expense";
        id: string;
        description: string;
        amount: number;
        category: CategoryKey;
        paidBy: string;
        /** > 0 I lent, < 0 I owe, 0 not involved (or only me). */
        impact: number;
        involved: boolean;
      }
    | {
        kind: "settlement";
        id: string;
        from: string;
        to: string;
        amount: number;
        note: string | null;
        recordedBy: string;
        cancelledBy: string | null;
      }
    | {
        kind:
          | "member_joined"
          | "member_left"
          | "member_removed"
          | "member_claimed"
          | "member_added"
          | "group_updated";
        actor: string;
        /** The person the event is about (or the group's new name for group_updated). */
        subject: string;
      }
  );

export type Activity = {
  groups: GroupSummary[];
  items: ActivityItem[];
  hasMore: boolean;
};

/**
 * The history feed across my groups (or one group), newest first: expenses as they are now,
 * payments (cancelled ones included) and people/group events. Read through RLS, so only my
 * groups' rows come back. Names are shown from the viewer's side ("You").
 */
export async function getActivity({
  groupId,
  filter = "all",
  limit = 40,
}: {
  groupId?: string;
  filter?: ActivityFilter;
  limit?: number;
}): Promise<Activity> {
  const supabase = await createClient();
  const [groups, { data: claims }] = await Promise.all([listMyGroups(), supabase.auth.getClaims()]);
  const uid = claims?.claims?.sub;
  const inScope = groupId ? groups.filter((g) => g.id === groupId) : groups;
  if (!uid || inScope.length === 0) return { groups, items: [], hasMore: false };

  let feedQuery = supabase
    .from("group_feed")
    .select("*")
    .in(
      "group_id",
      inScope.map((g) => g.id),
    )
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (filter !== "all") feedQuery = feedQuery.in("kind", KINDS[filter]);

  const [{ data: feed }, { data: members }] = await Promise.all([
    feedQuery,
    supabase
      .from("group_members")
      .select("id, group_id, user_id, display_name")
      .in(
        "group_id",
        inScope.map((g) => g.id),
      ),
  ]);
  const rows = (feed ?? []).slice(0, limit);
  const mine = new Set((members ?? []).filter((m) => m.user_id === uid).map((m) => m.id));
  const nameOf = (id: string | null) =>
    !id
      ? "Someone"
      : mine.has(id)
        ? "You"
        : ((members ?? []).find((m) => m.id === id)?.display_name ?? "Someone");

  // My share of each listed expense, and who cancelled each cancelled payment.
  const expenseIds = rows.filter((r) => r.kind === "expense").map((r) => r.entity_id!);
  const cancelledIds = rows.filter((r) => r.kind === "settlement" && r.cancelled_at).map((r) => r.entity_id!);
  const [{ data: myShares }, { data: cancelled }] = await Promise.all([
    expenseIds.length && mine.size
      ? supabase
          .from("expense_splits")
          .select("expense_id, share_minor")
          .in("expense_id", expenseIds)
          .in("member_id", [...mine])
      : Promise.resolve({ data: [] as { expense_id: string; share_minor: number }[] }),
    cancelledIds.length
      ? supabase.from("settlements").select("id, cancelled_by_member_id").in("id", cancelledIds)
      : Promise.resolve({ data: [] as { id: string; cancelled_by_member_id: string | null }[] }),
  ]);
  const shareOf = new Map((myShares ?? []).map((s) => [s.expense_id, s.share_minor]));
  const cancelledBy = new Map((cancelled ?? []).map((s) => [s.id, s.cancelled_by_member_id]));
  const groupById = new Map(groups.map((g) => [g.id, g]));

  const items: ActivityItem[] = rows.flatMap((r): ActivityItem[] => {
    const g = groupById.get(r.group_id!);
    if (!g) return [];
    const base: Base = {
      key: `${r.kind}-${r.entity_id ?? r.created_at}`,
      groupId: g.id,
      groupName: g.name,
      currency: g.currency,
      // Expenses and payments carry the day people chose; events, the day they happened here.
      day: r.kind === "expense" || r.kind === "settlement" ? r.occurred_on! : dayOf(r.created_at!),
      at: r.created_at!,
    };
    if (r.kind === "expense") {
      const paidBy = r.from_member_id!;
      return [
        {
          ...base,
          kind: "expense",
          id: r.entity_id!,
          description: r.title ?? "",
          amount: r.amount_minor!,
          category: r.category as CategoryKey,
          paidBy: nameOf(paidBy),
          impact: (mine.has(paidBy) ? r.amount_minor! : 0) - (shareOf.get(r.entity_id!) ?? 0),
          involved: mine.has(paidBy) || shareOf.has(r.entity_id!),
        },
      ];
    }
    if (r.kind === "settlement") {
      return [
        {
          ...base,
          kind: "settlement",
          id: r.entity_id!,
          from: nameOf(r.from_member_id),
          to: nameOf(r.to_member_id),
          amount: r.amount_minor!,
          note: r.title,
          recordedBy: nameOf(r.actor_member_id),
          cancelledBy: r.cancelled_at ? nameOf(cancelledBy.get(r.entity_id!) ?? null) : null,
        },
      ];
    }
    const payload = (r.payload ?? {}) as { name?: string };
    const subject =
      r.kind === "group_updated"
        ? (payload.name ?? g.name)
        : r.entity_id && mine.has(r.entity_id)
          ? "You"
          : (payload.name ?? nameOf(r.entity_id));
    return [{ ...base, kind: r.kind as "member_joined", actor: nameOf(r.actor_member_id), subject }];
  });

  items.sort((a, b) => (a.day !== b.day ? (a.day < b.day ? 1 : -1) : a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  return { groups, items, hasMore: (feed ?? []).length > limit };
}
