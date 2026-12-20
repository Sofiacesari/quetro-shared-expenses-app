import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { NewPasswordForm } from "@/components/auth/NewPasswordForm";

export const metadata: Metadata = { title: "New password" };

// Reached from Account, or from a password-reset email (which signs you in first).
export default function NewPasswordPage() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pt-4 pb-16">
      <Link href="/account" className="text-body text-ink-2 inline-flex items-center gap-1">
        <ChevronLeft size={18} aria-hidden="true" /> Account
      </Link>
      <h1 className="text-title-lg mt-6 font-semibold">Choose a new password</h1>
      <Card className="mt-6 p-5">
        <NewPasswordForm />
      </Card>
    </main>
  );
}
