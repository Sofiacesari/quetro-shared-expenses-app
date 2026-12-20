"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { signIn } from "@/lib/auth-actions";
import { FormError, LabeledField, SubmitButton } from "./FormBits";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/account";
  const [state, login] = useActionState(signIn, undefined);
  const error =
    state?.error ??
    (params.get("error") === "link" ? "That link has expired or was already used. Try again." : undefined);
  const email = state?.values?.email;

  return (
    <form action={login} className="flex flex-col gap-5">
      <h1 className="text-title-lg font-semibold">Log in</h1>
      {next.startsWith("/invite/") && (
        <p className="text-body text-ink-2 -mt-3">
          You&apos;ve been invited to a group. {"Log in to join it."}
        </p>
      )}
      <input type="hidden" name="next" value={next} />
      <LabeledField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={email}
        icon={<Mail size={18} />}
      />
      <LabeledField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        icon={<Lock size={18} />}
      />
      <FormError message={error} />
      <SubmitButton pendingLabel="Logging in…">Log in</SubmitButton>
      <p className="text-caption text-ink-3 -mt-2 text-center">
        Forgot your password? Ask Sofi to reset it for you.
      </p>
      <p className="text-body text-ink-2 text-center">
        New here?{" "}
        <Link
          href={`/signup${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="text-owe font-semibold"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
