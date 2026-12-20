import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Receipt, Settings } from "lucide-react";
import { GroupCover } from "@/components/groups/GroupCover";
import { InviteLink } from "@/components/groups/InviteLink";
import { MemberRow } from "@/components/groups/MemberRow";
import { FormNotice } from "@/components/auth/FormBits";
import { BalanceCard } from "@/components/money/BalanceCard";
import { AppScreen } from "@/components/ui/AppScreen";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { TopBar } from "@/components/ui/TopBar";
import { getInviteToken } from "@/lib/groups/actions";
import { getGroup } from "@/lib/groups/queries";
import { GROUP_TYPES } from "@/lib/groups/covers";
import { siteOrigin } from "@/lib/site";

export const metadata: Metadata = { title: "Group" };

const iconLink = "hover:bg-sunken flex size-10 items-center justify-center rounded-full";

export default function GroupPage({ params, searchParams }: PageProps<"/groups/[id]">) {
  return (
    <AppScreen tab="groups">
      <Suspense fallback={<GroupSkeleton />}>
        <Group params={params} searchParams={searchParams} />
      </Suspense>
    </AppScreen>
  );
}

async function Group({ params, searchParams }: PageProps<"/groups/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const group = await getGroup(id);
  if (!group) notFound();

  const active = group.members.filter((m) => !m.left);
  const alone = active.filter((m) => !m.placeholder).length === 1;
  const invite = alone ? await getInviteToken(group.id) : null;
  const origin = alone ? await siteOrigin() : "";
  const typeLabel = GROUP_TYPES.find((t) => t.key === group.type)?.label ?? "Group";

  return (
    <>
      <TopBar
        leading={
          <Link href="/groups" aria-label="Back to groups" className={iconLink}>
            <ChevronLeft size={24} aria-hidden="true" />
          </Link>
        }
        trailing={
          <Link href={`/groups/${group.id}/settings`} aria-label="Group settings" className={iconLink}>
            <Settings size={22} aria-hidden="true" />
          </Link>
        }
      />

      <section className="flex items-center gap-4 pt-1">
        <GroupCover cover={group.cover} type={group.type} size={64} />
        <div className="min-w-0">
          <h1 className="text-title-lg truncate font-semibold">{group.name}</h1>
          <p className="text-body text-ink-2">
            {typeLabel} · {active.length} {active.length === 1 ? "member" : "members"} · {group.currency}
          </p>
        </div>
      </section>

      {query.joined && (
        <div className="mt-5">
          <FormNotice>You joined {group.name}. Welcome!</FormNotice>
        </div>
      )}

      {alone && (
        <Card className="mt-6 p-5">
          <h2 className="text-title-sm font-semibold">
            {query.new ? "Group created! Now invite people" : "Invite people"}
          </h2>
          <p className="text-body text-ink-2 mt-1 mb-4">
            Send this link by WhatsApp or any app. Whoever opens it can join {group.name}.
          </p>
          <InviteLink
            groupId={group.id}
            groupName={group.name}
            initialToken={invite?.token ?? null}
            origin={origin}
            compact
          />
        </Card>
      )}

      <div className="mt-6">
        <BalanceCard
          label="Your balance in this group"
          oweMinor={Math.max(0, -group.me.net)}
          owedMinor={Math.max(0, group.me.net)}
          currency={group.currency}
        />
      </div>

      <section className="mt-8">
        <SectionHeader
          title="Members"
          action={
            <Link href={`/groups/${group.id}/settings#members`} className="text-body text-owe font-semibold">
              Manage
            </Link>
          }
        />
        <Card className="divide-line divide-y px-5 py-1">
          {group.members.map((m) => (
            <MemberRow key={m.id} member={m} currency={group.currency} />
          ))}
        </Card>
      </section>

      <section className="mt-8">
        <SectionHeader title="Expenses" />
        <Card className="flex flex-col items-center gap-2 px-6 py-8 text-center">
          <span className="bg-sunken text-ink-2 flex size-12 items-center justify-center rounded-full">
            <Receipt size={22} aria-hidden="true" />
          </span>
          <p className="text-body-lg font-medium">No expenses yet</p>
          <p className="text-caption text-ink-2">Adding expenses arrives in the next phase.</p>
        </Card>
      </section>
    </>
  );
}

function GroupSkeleton() {
  return (
    <div className="flex flex-col gap-4 pt-16">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 rounded-[28%]" />
        <Skeleton className="h-8 w-48" />
      </div>
      <Skeleton className="rounded-card h-44" />
      <Skeleton className="rounded-card h-40" />
    </div>
  );
}
