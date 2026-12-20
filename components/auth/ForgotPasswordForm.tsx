"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Mail } from "lucide-react";
import { requestPasswordReset } from "@/lib/auth-actions";
import { FormError, LabeledField, SubmitButton } from "./FormBits";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, undefined);
  return (
    <form action={action} className="flex flex-col gap-5">
      <h1 className="text-title-lg font-semibold">Reset your password</h1>
      <p className="text-body text-ink-2 -mt-2">We&apos;ll email you a link to choose a new one.</p>
      <LabeledField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state?.values?.email}
        icon={<Mail size={18} />}
      />
      <FormError message={state?.error} />
      <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
      <Link href="/login" className="text-body text-owe text-center font-semibold">
        Back to log in
      </Link>
    </form>
  );
}
