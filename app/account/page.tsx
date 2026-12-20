import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, KeyRound, LogOut } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { FormNotice } from "@/components/auth/FormBits";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";

export const metadata: Metadata = { title: "Your account" };

const SAVED: Record<string, string> = {
  name: "Your name is saved.",
  password: "Your new password is saved.",
};

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <main className="mx-auto w-full max-w-md px-5 pt-4 pb-16">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Quetro home">
          <Wordmark size="sm" />
        </Link>
      </header>
      <Suspense fallback={<AccountSkeleton />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Account({ searchParams }: Pick<PageProps<"/account">, "searchParams">) {
  const user = await requireUser("/account");
  const saved = (await searchParams).saved;
  const notice = typeof saved === "string" ? SAVED[saved] : undefined;

  return (
    <>
      <section className="flex flex-col items-center pt-8 text-center">
        <Avatar name={user.displayName || user.email} size={72} />
        <h1 className="text-title-lg mt-4 font-semibold">{user.displayName}</h1>
        <p className="text-body text-ink-2 break-all">{user.email}</p>
      </section>

      {notice && (
        <div className="mt-6">
          <FormNotice>{notice}</FormNotice>
        </div>
      )}

      <Card className="mt-6 p-5">
        <ProfileForm name={user.displayName} />
      </Card>

      <Card className="mt-4 py-1">
        <Link href="/account/password" className="flex items-center gap-4 px-5 py-4">
          <KeyRound size={20} className="text-ink-2" aria-hidden="true" />
          <span className="text-body-lg flex-1">Change password</span>
          <ChevronRight size={18} className="text-ink-3" aria-hidden="true" />
        </Link>
      </Card>

      <form action={signOut} className="mt-4">
        <button
          type="submit"
          className="bg-surface shadow-card rounded-card text-body-lg text-danger flex w-full items-center gap-4 px-5 py-4 font-semibold"
        >
          <LogOut size={20} aria-hidden="true" />
          Log out
        </button>
      </form>

      <p className="text-caption text-ink-3 mt-8 text-center">
        Groups, expenses and settling up arrive in the next phases.
      </p>
    </>
  );
}

function AccountSkeleton() {
  return (
    <div className="flex flex-col items-center gap-3 pt-8">
      <Skeleton className="size-18 rounded-full" />
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-5 w-56" />
      <Skeleton className="rounded-card mt-6 h-40 w-full" />
    </div>
  );
}
