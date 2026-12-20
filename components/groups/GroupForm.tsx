"use client";

import { useActionState, useState } from "react";
import { Check } from "lucide-react";
import { createGroup, updateGroup } from "@/lib/groups/actions";
import { COVERS, GROUP_TYPES, defaultCover, type CoverKey, type GroupType } from "@/lib/groups/covers";
import { CURRENCIES } from "@/lib/money/currencies";
import { FormError, FormNotice, LabeledField, SubmitButton } from "@/components/auth/FormBits";
import { cn } from "@/lib/cn";

type Initial = { id?: string; name: string; type: GroupType; currency: string; cover: string | null };

/** Create a group, or edit one (when `initial.id` is set). */
export function GroupForm({
  initial,
  currencyLocked = false,
}: {
  initial: Initial;
  currencyLocked?: boolean;
}) {
  const editing = Boolean(initial.id);
  const [state, action] = useActionState(editing ? updateGroup : createGroup, undefined);
  const [type, setType] = useState<GroupType>(initial.type);
  const [cover, setCover] = useState<CoverKey>((initial.cover as CoverKey) ?? defaultCover(initial.type));
  const [coverTouched, setCoverTouched] = useState(Boolean(initial.cover));

  return (
    <form action={action} className="flex flex-col gap-6">
      {initial.id && <input type="hidden" name="groupId" value={initial.id} />}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="cover" value={cover} />

      <LabeledField
        label="Name"
        name="name"
        required
        maxLength={50}
        placeholder="e.g. Mateo & Sofi"
        defaultValue={initial.name}
      />

      <fieldset>
        <legend className="text-body text-ink mb-2.5 font-semibold">Type</legend>
        <div className="flex flex-wrap gap-2">
          {GROUP_TYPES.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={type === t.key}
              onClick={() => {
                setType(t.key);
                if (!coverTouched) setCover(defaultCover(t.key));
              }}
              className={cn(
                "text-body h-10 rounded-full border px-4 font-medium transition-colors",
                type === t.key
                  ? "border-ink bg-ink text-white"
                  : "border-line-strong text-ink hover:bg-sunken",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-body text-ink mb-2.5 font-semibold">Cover</legend>
        <div className="grid grid-cols-5 gap-2.5">
          {COVERS.map((c) => {
            const Icon = c.icon;
            const selected = cover === c.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-label={`Cover: ${c.key}`}
                aria-pressed={selected}
                onClick={() => {
                  setCover(c.key);
                  setCoverTouched(true);
                }}
                className={cn(
                  "relative flex aspect-square items-center justify-center rounded-[28%] transition-transform active:scale-95",
                  selected && "ring-brand ring-offset-canvas ring-2 ring-offset-2",
                )}
                style={{ background: c.bg, color: c.fg }}
              >
                <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
                {selected && (
                  <span className="bg-brand absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full text-white">
                    <Check size={12} strokeWidth={3} aria-hidden="true" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="currency" className="text-body text-ink mb-2.5 block font-semibold">
          Currency
        </label>
        <select
          id="currency"
          name="currency"
          defaultValue={initial.currency}
          disabled={currencyLocked}
          className="bg-sunken text-body-lg text-ink focus:ring-brand h-13 w-full appearance-none rounded-full px-5 outline-none focus:ring-2 disabled:opacity-60"
        >
          {Object.entries(CURRENCIES).map(([code, c]) => (
            <option key={code} value={code}>
              {code} · {c.name}
            </option>
          ))}
        </select>
        {currencyLocked && (
          <>
            <input type="hidden" name="currency" value={initial.currency} />
            <p className="text-caption text-ink-3 mt-1.5 px-5">
              Locked: the group already has expenses or settlements.
            </p>
          </>
        )}
      </div>

      <FormError message={state?.error} />
      {state?.ok && <FormNotice>{state.ok}</FormNotice>}
      <SubmitButton
        pendingLabel={editing ? "Saving…" : "Creating…"}
        variant={editing ? "secondary" : "primary"}
      >
        {editing ? "Save changes" : "Create group"}
      </SubmitButton>
    </form>
  );
}
