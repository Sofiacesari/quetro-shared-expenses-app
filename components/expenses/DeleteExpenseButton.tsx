"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { deleteExpense } from "@/lib/expenses/actions";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FormError } from "@/components/auth/FormBits";

/** Creator only. Permanent (D20), after a confirmation that shows the effect. */
export function DeleteExpenseButton({
  id,
  groupId,
  currency,
  description,
  effect,
}: {
  id: string;
  groupId: string;
  currency: string;
  description: string;
  effect: string;
}) {
  const [state, action] = useActionState(deleteExpense, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="currency" value={currency} />
      <ConfirmButton
        full
        title={`Delete “${description}”?`}
        body={
          <>
            It disappears for everyone and balances update. This can&apos;t be undone.
            <span className="text-ink mt-2 block font-medium">{effect}</span>
          </>
        }
        confirmLabel="Delete expense"
      >
        <Trash2 size={18} aria-hidden="true" /> Delete expense
      </ConfirmButton>
      <FormError message={state?.error} />
    </form>
  );
}
