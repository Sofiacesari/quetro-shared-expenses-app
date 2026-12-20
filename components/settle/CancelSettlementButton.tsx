"use client";

import { useActionState } from "react";
import { Undo2 } from "lucide-react";
import { cancelSettlement } from "@/lib/settlements/actions";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FormError } from "@/components/auth/FormBits";

/** Recorder only (D19). The payment stays in history, crossed out; balances go back. */
export function CancelSettlementButton({
  id,
  currency,
  summary,
}: {
  id: string;
  currency: string;
  summary: string;
}) {
  const [state, action] = useActionState(cancelSettlement, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="currency" value={currency} />
      <ConfirmButton
        full
        title="Cancel this payment?"
        body={
          <>
            Use this if it was recorded by mistake. It stays in the history as cancelled, and balances go back
            to how they were.
            <span className="text-ink mt-2 block font-medium">{summary}</span>
          </>
        }
        confirmLabel="Cancel payment"
      >
        <Undo2 size={18} aria-hidden="true" /> Cancel payment
      </ConfirmButton>
      <FormError message={state?.error} />
    </form>
  );
}
