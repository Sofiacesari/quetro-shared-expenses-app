"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { sendLoginLink, signIn } from "@/lib/auth-actions";
import { Button } from "@/components/ui/Button";
import { FormError, LabeledField, SubmitButton } from "./FormBits";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/account";
  const [state, login] = useActionState(signIn, undefined);
  const [linkState, sendLink, linkPending] = useActionState(sendLoginLink, undefined);
  const error =
    state?.error ??
    linkState?.error ??
    (params.get("error") === "link" ? "That link has expired or was already used. Try again." : undefined);
  const email = state?.values?.email ?? linkState?.values?.email;

  return (
    <form action={login} className="flex flex-col gap-5">
      <h1 className="text-title-lg font-semibold">Log in</h1>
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
      <div className="-mt-2 text-right">
        <Link href="/forgot-password" className="text-body text-owe font-semibold">
          Forgot password?
        </Link>
      </div>
      <FormError message={error} />
      <SubmitButton pendingLabel="Logging in…">Log in</SubmitButton>
      <Button
        type="submit"
        variant="secondary"
        size="lg"
        full
        formAction={sendLink}
        formNoValidate
        disabled={linkPending}
      >
        {linkPending ? "Sending…" : "Email me a login link"}
      </Button>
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
