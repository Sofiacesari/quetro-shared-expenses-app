"use client";

import { useActionState, useState } from "react";
import { joinGroup } from "@/lib/groups/actions";
import { Avatar } from "@/components/ui/Avatar";
import { FormError, SubmitButton } from "@/components/auth/FormBits";
import { cn } from "@/lib/cn";

/** "Join X?" — and, if the group added people by name, "Are you one of them?" (D3). */
export function JoinForm({
  token,
  groupName,
  placeholders,
  myName,
}: {
  token: string;
  groupName: string;
  placeholders: { id: string; name: string }[];
  myName: string;
}) {
  const [state, action] = useActionState(joinGroup, undefined);
  const [claim, setClaim] = useState("");

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="claim" value={claim} />
      {placeholders.length > 0 && (
        <fieldset>
          <legend className="text-body text-ink mb-1 font-semibold">Are you one of these people?</legend>
          <p className="text-caption text-ink-2 mb-3">
            They were added by name before joining. Pick yourself to take over your expenses.
          </p>
          <div className="flex flex-col gap-2">
            {[...placeholders, { id: "", name: `No, I'm new (${myName})` }].map((p) => {
              const selected = claim === p.id;
              return (
                <label
                  key={p.id || "new"}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-full border px-3 py-2",
                    selected ? "border-brand bg-surface" : "border-line-strong",
                  )}
                >
                  <input
                    type="radio"
                    name="claim-choice"
                    className="sr-only"
                    checked={selected}
                    onChange={() => setClaim(p.id)}
                  />
                  <Avatar name={p.id ? p.name : myName} size={32} />
                  <span className="text-body flex-1 font-medium">{p.id ? `I'm ${p.name}` : p.name}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-5 rounded-full border-2",
                      selected ? "border-brand bg-brand" : "border-line-strong",
                    )}
                  />
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      <FormError message={state?.error} />
      <SubmitButton pendingLabel="Joining…">
        {claim ? `Join as ${placeholders.find((p) => p.id === claim)?.name}` : `Join ${groupName}`}
      </SubmitButton>
    </form>
  );
}
