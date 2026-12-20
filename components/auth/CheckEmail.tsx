"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { Card } from "@/components/ui/Card";

const COPY = {
  signup: { title: "Confirm your email", body: "We sent a confirmation link to" },
  login: {
    title: "Check your inbox",
    body: "If there's an account for this address, we sent a login link to",
  },
  reset: {
    title: "Check your inbox",
    body: "If there's an account for this address, we sent a reset link to",
  },
} as const;

export function CheckEmail() {
  const params = useSearchParams();
  const kind = (params.get("for") as keyof typeof COPY) ?? "signup";
  const copy = COPY[kind] ?? COPY.signup;
  const email = params.get("email");
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
      <span className="bg-sunken text-brand flex size-14 items-center justify-center rounded-full">
        <MailCheck size={26} aria-hidden="true" />
      </span>
      <h1 className="text-title-md font-semibold">{copy.title}</h1>
      <p className="text-body text-ink-2">
        {copy.body} {email ? <strong className="text-ink break-all">{email}</strong> : "your email"}. Open it
        on any device to continue.
      </p>
      <p className="text-caption text-ink-3">No email after a few minutes? Check your spam folder.</p>
      <Link href="/login" className="text-body text-owe mt-2 font-semibold">
        Back to log in
      </Link>
    </Card>
  );
}
