import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { X } from "lucide-react";
import { GroupCard } from "@/components/groups/GroupCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { TopBar } from "@/components/ui/TopBar";
import { listMyGroups } from "@/lib/groups/queries";

export const metadata: Metadata = { title: "Add expense" };

/** "Add expense" from Home: first choose which group it belongs to. */
export default function PickGroupPage() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-16">
      <TopBar
        leading={
          <Link
            href="/"
            aria-label="Close"
            className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
          >
            <X size={22} aria-hidden="true" />
          </Link>
        }
        title="Add expense"
      />
      <p className="text-body text-ink-2 mt-1">Which group is it for?</p>
      <Suspense fallback={<Skeleton className="rounded-card mt-4 h-60" />}>
        <Groups />
      </Suspense>
    </main>
  );
}

async function Groups() {
  const groups = await listMyGroups();
  if (groups.length === 0) redirect("/groups/new");
  if (groups.length === 1) redirect(`/groups/${groups[0].id}/expenses/new`);
  return (
    <ul className="mt-4 flex flex-col gap-3">
      {groups.map((g) => (
        <li key={g.id}>
          <GroupCard group={g} href={`/groups/${g.id}/expenses/new`} />
        </li>
      ))}
    </ul>
  );
}
