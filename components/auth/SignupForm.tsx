"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Mail, User } from "lucide-react";
import { signUp } from "@/lib/auth-actions";
import { FormError, LabeledField, SubmitButton } from "./FormBits";

export function SignupForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/account";
  const [state, action] = useActionState(signUp, undefined);

  return (
    <form action={action} className="flex flex-col gap-5">
      <h1 className="text-title-lg font-semibold">Create your account</h1>
      {next.startsWith("/invite/") && (
        <p className="text-body text-ink-2 -mt-3">
          You&apos;ve been invited to a group. {"Create your account to join it."}
        </p>
      )}
      <input type="hidden" name="next" value={next} />
      <LabeledField
        label="Your name"
        name="name"
        autoComplete="given-name"
        maxLength={40}
        required
        placeholder="How friends know you"
        defaultValue={state?.values?.name}
        icon={<User size={18} />}
      />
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
      <LabeledField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        hint="At least 8 characters."
        icon={<Lock size={18} />}
      />
      <FormError message={state?.error} />
      <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      <p className="text-body text-ink-2 text-center">
        Already have an account?{" "}
        <Link
          href={`/login${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="text-owe font-semibold"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
