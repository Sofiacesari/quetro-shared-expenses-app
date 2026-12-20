import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { DuckMark } from "@/components/brand/DuckMark";
import { GroupCard } from "@/components/groups/GroupCard";
import { AppScreen } from "@/components/ui/AppScreen";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import Link from "next/link";
import { listMyGroups } from "@/lib/groups/queries";

export const metadata: Metadata = { title: "Groups" };

export default function GroupsPage() {
  return (
    <AppScreen tab="groups">
      <header className="flex items-center justify-between pt-6">
        <h1 className="text-title-lg font-semibold">Groups</h1>
        <Link
          href="/groups/new"
          aria-label="New group"
          className="bg-action hover:bg-action-hover flex size-10 items-center justify-center rounded-full text-white"
        >
          <Plus size={22} aria-hidden="true" />
        </Link>
      </header>
      <Suspense fallback={<ListSkeleton />}>
        <GroupList />
      </Suspense>
    </AppScreen>
  );
}

async function GroupList() {
  const groups = await listMyGroups();
  if (groups.length === 0) {
    return (
      <Card className="mt-8 flex flex-col items-center gap-3 px-6 py-10 text-center">
        <DuckMark size={56} />
        <h2 className="text-title-md font-semibold">Create your first group</h2>
        <p className="text-body text-ink-2">
          A group is where you share expenses, with your partner, your flatmates or the friends on a trip.
        </p>
        <ButtonLink
          href="/groups/new"
          size="lg"
          className="mt-3"
          icon={<Plus size={20} aria-hidden="true" />}
        >
          New group
        </ButtonLink>
        <p className="text-caption text-ink-3 mt-2">Got an invite link? Just open it to join.</p>
      </Card>
    );
  }
  return (
    <ul className="mt-6 flex flex-col gap-3">
      {groups.map((g) => (
        <li key={g.id}>
          <GroupCard group={g} />
        </li>
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div className="mt-6 flex flex-col gap-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="rounded-card h-23" />
      ))}
    </div>
  );
}
