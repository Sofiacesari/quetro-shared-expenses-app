"use client";

import { useActionState } from "react";
import { User } from "lucide-react";
import { updateProfile } from "@/lib/auth-actions";
import { FormError, LabeledField, SubmitButton } from "./FormBits";

export function ProfileForm({ name }: { name: string }) {
  const [state, action] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <LabeledField
        label="Your name"
        name="name"
        maxLength={40}
        required
        defaultValue={state?.values?.name ?? name}
        hint="This is how you appear in your groups."
        icon={<User size={18} />}
      />
      <FormError message={state?.error} />
      <SubmitButton pendingLabel="Saving…" variant="secondary" size="md">
        Save name
      </SubmitButton>
    </form>
  );
}
