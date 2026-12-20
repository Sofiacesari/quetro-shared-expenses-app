"use client";

import { useActionState } from "react";
import { UserPlus } from "lucide-react";
import {
  addPlaceholder,
  deleteGroup,
  leaveGroup,
  removeMember,
  type ActionState,
} from "@/lib/groups/actions";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FormError, FormNotice, SubmitButton } from "@/components/auth/FormBits";
import { TextField } from "@/components/ui/TextField";

function Feedback({ state }: { state: ActionState }) {
  return (
    <>
      <FormError message={state?.error} />
      {state?.ok && <FormNotice>{state.ok}</FormNotice>}
    </>
  );
}

/** Add someone by name before they have an account (placeholder, D3). */
export function AddPersonForm({ groupId }: { groupId: string }) {
  const [state, action] = useActionState(addPlaceholder, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <TextField
        label="Their name"
        name="name"
        placeholder="Their name, e.g. Tomi"
        maxLength={40}
        required
        icon={<UserPlus size={18} />}
      />
      <Feedback state={state} />
      <SubmitButton pendingLabel="Adding…" variant="secondary" size="md">
        Add person
      </SubmitButton>
    </form>
  );
}

/** Owner only: remove someone whose balance is zero. */
export function RemoveMemberButton({
  memberId,
  name,
  currency,
}: {
  memberId: string;
  name: string;
  currency: string;
}) {
  const [state, action] = useActionState(removeMember, undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="memberId" value={memberId} />
      <input type="hidden" name="currency" value={currency} />
      <ConfirmButton
        variant="ghost"
        title={`Remove ${name}?`}
        body={`${name} won't see this group anymore. Their past expenses stay in the history.`}
        confirmLabel="Remove"
      >
        Remove
      </ConfirmButton>
      {state?.error && <p className="text-caption text-danger max-w-48 text-right">{state.error}</p>}
    </form>
  );
}

export function LeaveGroupForm({
  groupId,
  groupName,
  currency,
}: {
  groupId: string;
  groupName: string;
  currency: string;
}) {
  const [state, action] = useActionState(leaveGroup, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="currency" value={currency} />
      <ConfirmButton
        full
        title={`Leave ${groupName}?`}
        body="You'll stop seeing this group. Your past expenses stay in its history. You can come back with an invite link."
        confirmLabel="Leave group"
      >
        Leave group
      </ConfirmButton>
      <FormError message={state?.error} />
    </form>
  );
}

export function DeleteGroupForm({ groupId, groupName }: { groupId: string; groupName: string }) {
  const [state, action] = useActionState(deleteGroup, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <ConfirmButton
        full
        variant="danger"
        title={`Delete ${groupName}?`}
        body="The group and all its history are deleted for everyone. This can't be undone."
        confirmLabel="Delete for everyone"
      >
        Delete group
      </ConfirmButton>
      <FormError message={state?.error} />
    </form>
  );
}
