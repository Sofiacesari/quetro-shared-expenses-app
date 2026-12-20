"use client";

import { useActionState } from "react";
import { Lock } from "lucide-react";
import { updatePassword } from "@/lib/auth-actions";
import { FormError, LabeledField, SubmitButton } from "./FormBits";

export function NewPasswordForm() {
  const [state, action] = useActionState(updatePassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-5">
      <LabeledField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        hint="At least 8 characters."
        icon={<Lock size={18} />}
      />
      <FormError message={state?.error} />
      <SubmitButton pendingLabel="Saving…">Save password</SubmitButton>
    </form>
  );
}
