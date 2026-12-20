"use client";

import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";

/** A visible label above a pill text field. */
export function LabeledField({
  label,
  hint,
  ...props
}: { label: string; hint?: ReactNode } & ComponentProps<typeof TextField>) {
  return (
    <div>
      <div className="text-body text-ink mb-2 font-semibold" aria-hidden="true">
        {label}
      </div>
      <TextField label={label} {...props} />
      {hint && <p className="text-caption text-ink-3 mt-1.5 px-5">{hint}</p>}
    </div>
  );
}

/** Submit button that shows progress while the form is being sent. */
export function SubmitButton({
  children,
  pendingLabel,
  ...props
}: { pendingLabel: string } & ComponentProps<typeof Button>) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" full disabled={pending} aria-disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-field bg-sunken text-danger text-body px-4 py-3">
      {message}
    </p>
  );
}

export function FormNotice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-field bg-sunken text-owed text-body px-4 py-3">
      {children}
    </p>
  );
}
