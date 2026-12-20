import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { GroupForm } from "@/components/groups/GroupForm";
import { TopBar } from "@/components/ui/TopBar";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "New group" };

export default function NewGroupPage() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12">
      <TopBar
        leading={
          <Link
            href="/groups"
            aria-label="Close"
            className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
          >
            <X size={22} aria-hidden="true" />
          </Link>
        }
        title="New group"
      />
      <Suspense fallback={<Skeleton className="rounded-card mt-4 h-96" />}>
        <NewGroupForm />
      </Suspense>
    </main>
  );
}

async function NewGroupForm() {
  const user = await requireUser("/groups/new");
  return (
    <div className="mt-4">
      <GroupForm initial={{ name: "", type: "couple", currency: user.defaultCurrency, cover: null }} />
    </div>
  );
}
