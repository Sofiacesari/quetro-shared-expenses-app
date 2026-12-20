"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import { AlertTriangle, ChevronDown, Equal, Percent, SlidersHorizontal, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { InfoBox } from "@/components/ui/InfoBox";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { FieldLabel, TextField } from "@/components/ui/TextField";
import { TopBar } from "@/components/ui/TopBar";
import { FormError } from "@/components/auth/FormBits";
import { CATEGORIES, category, type CategoryKey } from "@/lib/categories";
import { saveExpense } from "@/lib/expenses/actions";
import type { MoneyMember } from "@/lib/expenses/queries";
import type { CurrencyCode } from "@/lib/money/currencies";
import { minorUnitsOf } from "@/lib/money/currencies";
import { formatMoney, toDecimalString } from "@/lib/money/format";
import { addExpense, editExpense, type Ledger } from "@/lib/money/ledger";
import { describeDebts, moneyErrorMessage, type MessageContext } from "@/lib/money/messages";
import { parseMoney, parsePercent } from "@/lib/money/parse";
import { anyoneFlips, previewForMember } from "@/lib/money/preview";
import { computeShares, splitRows, type SplitInput } from "@/lib/money/shares";
import { orderParticipants, type Share } from "@/lib/money/split";
import { cn } from "@/lib/cn";

type Method = "equal" | "exact" | "percent";

export type ExpenseFormInitial = {
  id: string;
  updatedAt: string;
  description: string;
  amount: number;
  date: string;
  category: CategoryKey;
  paidBy: string;
  method: Method;
  splits: { memberId: string; share: number; percentBp: number | null }[];
  notes: string;
};

/** Minor units / basis points → what you'd type: 126050 → "1260,50", 100000 → "1000". */
function toInput(value: number, decimals: number): string {
  return toDecimalString(value, decimals).replace(/\.0+$/, "").replace(".", ",");
}

/** Today's date on this device (YYYY-MM-DD), read only in the browser. */
function useToday(): string {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },
    () => "",
  );
}

/**
 * Add or edit an expense (PRODUCT_SPEC §3.4–3.5). Splitting and validation run through the
 * money core as you type; "After this…" shows the real effect on your balances before saving.
 */
export function ExpenseForm({
  groupId,
  groupName,
  currency,
  meId,
  members,
  ledger,
  initial,
}: {
  groupId: string;
  groupName: string;
  currency: CurrencyCode;
  meId: string;
  members: MoneyMember[];
  ledger: Ledger;
  initial?: ExpenseFormInitial;
}) {
  const editing = Boolean(initial);
  const decimals = minorUnitsOf(currency);
  const names = Object.fromEntries(members.map((m) => [m.id, m.name]));
  const name = (id: string) => names[id] ?? "Someone";
  const active = members.filter((m) => m.active);
  const memberOrder = members.map((m) => m.id);
  const money = (minor: number) => formatMoney(minor, currency);
  const ctx: MessageContext = { currency, name };

  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [amountText, setAmountText] = useState(initial ? toInput(initial.amount, decimals) : "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [paidBy, setPaidBy] = useState(initial?.paidBy ?? meId);
  const [participants, setParticipants] = useState<string[]>(
    initial ? initial.splits.map((s) => s.memberId) : active.map((m) => m.id),
  );
  const [method, setMethod] = useState<Method>(initial?.method ?? "equal");
  const [customText, setCustomText] = useState<Record<string, string>>(
    initial?.method === "exact"
      ? Object.fromEntries(initial.splits.map((s) => [s.memberId, toInput(s.share, decimals)]))
      : {},
  );
  const [percentText, setPercentText] = useState<Record<string, string>>(
    initial?.method === "percent"
      ? Object.fromEntries(initial.splits.map((s) => [s.memberId, toInput(s.percentBp ?? 0, 2)]))
      : {},
  );
  const [categoryKey, setCategoryKey] = useState<CategoryKey>(initial?.category ?? "food");
  const today = useToday();
  const [pickedDate, setPickedDate] = useState<string | null>(initial?.date ?? null);
  const date = pickedDate ?? today;
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const amount = parseMoney(amountText, currency);
  const amountInvalid = amountText.trim() !== "" && amount === null;
  // People you can pick: everyone still in the group, plus anyone already on this expense.
  const pickable = members.filter((m) => m.active || participants.includes(m.id) || m.id === paidBy);
  const ordered = orderParticipants(
    paidBy,
    memberOrder.filter((m) => participants.includes(m)),
  );

  const result = ((): {
    shares: Share[];
    problem?: string;
    split?: SplitInput;
    rows?: ReturnType<typeof splitRows>;
  } => {
    if (!amount || ordered.length === 0) return { shares: [] };
    let split: SplitInput;
    if (method === "equal") split = { method, participants: ordered };
    else {
      const texts = method === "exact" ? customText : percentText;
      const values: Record<string, number> = {};
      for (const m of ordered) {
        const raw = (texts[m] ?? "").trim();
        const v = raw === "" ? 0 : method === "exact" ? parseMoney(raw, currency) : parsePercent(raw);
        if (v === null) {
          return {
            shares: [],
            problem: `${name(m)}'s ${method === "exact" ? "amount" : "percentage"} isn't a valid number.`,
          };
        }
        values[m] = v;
      }
      split = method === "exact" ? { method, amounts: values } : { method, percents: values };
    }
    const r = computeShares(amount, paidBy, split, memberOrder);
    if (!r.ok) return { shares: [], problem: moneyErrorMessage(r.error, ctx) };
    return { shares: r.value.shares, split, rows: splitRows(r.value) };
  })();

  // The real effect of saving, computed with the same rules the database applies (D16).
  const after = (() => {
    if (!result.split || !amount) return null;
    const draft = { id, paidBy, amount, split: result.split };
    const next = editing ? editExpense(ledger, meId, draft) : addExpense(ledger, meId, draft);
    if (!next.ok) return { problem: moneyErrorMessage(next.error, ctx) };
    const flips = anyoneFlips(ledger, next.value);
    return {
      text: describeDebts(previewForMember(ledger, next.value, meId).debtsAfter, meId, ctx),
      flips: flips.map(name),
    };
  })();

  const canSave =
    Boolean(result.rows) && description.trim().length > 0 && Boolean(date) && !after?.problem && !saving;
  const owers = result.shares.filter((s) => s.memberId !== paidBy && s.amount > 0);
  const Icon = category(categoryKey).icon;
  const back = editing ? `/expenses/${id}` : `/groups/${groupId}`;

  function toggle(memberId: string) {
    setParticipants((p) => (p.includes(memberId) ? p.filter((x) => x !== memberId) : [...p, memberId]));
  }

  function save() {
    if (!canSave || !amount || !result.rows) return;
    setError(null);
    startSaving(async () => {
      const res = await saveExpense(
        {
          id,
          groupId,
          description,
          amount,
          date,
          category: categoryKey,
          paidBy,
          method,
          splits: result.rows!,
          notes,
          expectedUpdatedAt: initial?.updatedAt,
        },
        { currency, names },
      );
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className="bg-surface min-h-dvh">
      <main className="mx-auto max-w-md px-5 pb-10">
        <TopBar
          leading={
            <Link
              href={back}
              aria-label="Close"
              className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
            >
              <X size={22} aria-hidden="true" />
            </Link>
          }
          title={editing ? "Edit expense" : "Add expense"}
        />
        <p className="text-caption text-ink-2 text-center">{groupName}</p>

        <label className="mt-6 flex items-baseline gap-2">
          <span className="sr-only">Amount</span>
          <span className="text-display-lg text-ink font-medium" aria-hidden="true">
            $
          </span>
          <input
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            autoFocus={!editing}
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            aria-invalid={amountInvalid}
            className="tabular text-display-xl text-ink caret-brand placeholder:text-ink-3 w-full min-w-0 bg-transparent font-medium outline-none"
          />
        </label>
        <p className={cn("text-caption mt-1 h-5", amountInvalid ? "text-danger" : "text-ink-2")}>
          {amountInvalid
            ? "Use the format 1.260,50"
            : amount && money(amount).slice(1) !== amountText.trim()
              ? `Reads as ${money(amount)}`
              : ""}
        </p>

        <TextField
          className="mt-4"
          label="Description"
          placeholder="What was it for?"
          icon={<Icon size={20} strokeWidth={1.75} />}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={80}
        />

        <section className="mt-7">
          <FieldLabel>Paid by</FieldLabel>
          <label className="border-line bg-surface focus-within:ring-brand relative flex h-13 items-center gap-3 rounded-full border pr-5 pl-2 focus-within:ring-2">
            <Avatar name={name(paidBy)} size={36} />
            <span className="text-body-lg flex-1">
              {paidBy === meId ? `${name(meId)} (you)` : name(paidBy)}
            </span>
            <ChevronDown size={20} aria-hidden="true" />
            <select
              aria-label="Paid by"
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              {pickable.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.id === meId ? " (you)" : ""}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="mt-7">
          <FieldLabel
            action={
              <button
                type="button"
                className="text-caption text-owe font-semibold"
                onClick={() => setParticipants(active.map((m) => m.id))}
              >
                Select all
              </button>
            }
          >
            Split between
          </FieldLabel>
          <div className="-mx-5 flex scrollbar-none gap-4 overflow-x-auto px-5 pb-1">
            {pickable.map((m) => {
              const on = participants.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(m.id)}
                  className="flex w-14 shrink-0 flex-col items-center gap-1.5"
                >
                  <Avatar name={m.name} size={52} selected={on} dimmed={!on} />
                  <span
                    className={cn("text-caption w-full truncate text-center", on ? "text-ink" : "text-ink-2")}
                  >
                    {m.id === meId ? "You" : m.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-7">
          <FieldLabel>Split type</FieldLabel>
          <SegmentedControl
            label="Split type"
            value={method}
            onChange={setMethod}
            options={[
              { value: "equal", label: "Equal", icon: <Equal size={15} /> },
              { value: "exact", label: "Custom", icon: <SlidersHorizontal size={15} /> },
              { value: "percent", label: "Percent", icon: <Percent size={15} /> },
            ]}
          />
          {method !== "equal" && ordered.length > 0 && (
            <div className="mt-3 space-y-2">
              {ordered.map((m) => (
                <label key={m} className="bg-sunken flex h-12 items-center gap-3 rounded-full pr-4 pl-1.5">
                  <Avatar name={name(m)} size={36} />
                  <span className="text-body flex-1 truncate">{name(m)}</span>
                  {method === "exact" && <span className="text-ink-2">$</span>}
                  <input
                    inputMode="decimal"
                    aria-label={`${name(m)} ${method === "exact" ? "amount" : "percent"}`}
                    placeholder="0"
                    value={(method === "exact" ? customText : percentText)[m] ?? ""}
                    onChange={(e) =>
                      (method === "exact" ? setCustomText : setPercentText)((t) => ({
                        ...t,
                        [m]: e.target.value,
                      }))
                    }
                    className="tabular text-body-lg placeholder:text-ink-3 w-24 bg-transparent text-right outline-none"
                  />
                  {method === "percent" && <span className="text-ink-2">%</span>}
                </label>
              ))}
            </div>
          )}
          <div className="mt-3">
            {!amount ? (
              <InfoBox label="Enter an amount to see each person's share" />
            ) : ordered.length === 0 ? (
              <InfoBox tone="danger" label="Choose at least one person to split with" />
            ) : result.problem ? (
              <InfoBox tone="danger" label={result.problem} />
            ) : method === "equal" && new Set(result.shares.map((s) => s.amount)).size === 1 ? (
              <InfoBox label="Each person's share" value={money(result.shares[0].amount)} />
            ) : (
              <InfoBox
                label="Shares"
                value={
                  <span className="text-body">
                    {result.shares.map((s) => `${name(s.memberId)} ${money(s.amount)}`).join(" · ")}
                  </span>
                }
              />
            )}
          </div>
        </section>

        <section className="mt-7">
          <FieldLabel>Category</FieldLabel>
          <div className="-mx-5 flex scrollbar-none gap-2.5 overflow-x-auto px-5 pb-1">
            {CATEGORIES.map((c) => (
              <CategoryTile
                key={c.key}
                icon={c.icon}
                label={c.short}
                selected={c.key === categoryKey}
                onClick={() => setCategoryKey(c.key)}
              />
            ))}
          </div>
        </section>

        <section className="mt-7 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3">
          <label htmlFor="expense-date" className="text-body font-semibold">
            Date
          </label>
          <input
            id="expense-date"
            type="date"
            value={date}
            onChange={(e) => setPickedDate(e.target.value)}
            className="bg-sunken text-body-lg h-12 rounded-full px-5 outline-none"
          />
          <label htmlFor="expense-notes" className="text-body font-semibold">
            Notes
          </label>
          <input
            id="expense-notes"
            placeholder="Optional"
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="bg-sunken text-body-lg placeholder:text-ink-3 h-12 min-w-0 rounded-full px-5 outline-none"
          />
        </section>

        {result.rows && amount && (
          <p className="text-body text-ink-2 mt-7 text-center" role="status">
            <span className="text-ink font-semibold">{name(paidBy)}</span> paid {money(amount)}
            {owers.length > 0 ? (
              <>
                {" · "}
                {owers.map((s, i) => (
                  <span key={s.memberId}>
                    {i > 0 && ", "}
                    {name(s.memberId)} owes <span className="text-ink font-semibold">{money(s.amount)}</span>
                  </span>
                ))}
              </>
            ) : (
              " · this doesn't change anyone's balance"
            )}
          </p>
        )}
        {after?.text && (
          <p className="text-caption text-ink-2 mt-1.5 text-center">
            After this{editing ? " change" : ""}, in {groupName}:{" "}
            <span className="text-ink font-medium">{after.text}</span>
          </p>
        )}
        {after?.flips && after.flips.length > 0 && (
          <p className="text-caption text-owe mt-3 flex items-start justify-center gap-1.5 text-center">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            Heads-up: this flips the balance of {after.flips.join(", ")}, because of payments already made.
          </p>
        )}
        {after?.problem && (
          <div className="mt-4">
            <InfoBox tone="danger" label={after.problem} />
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3">
          {error && <FormError message={error} />}
          <Button size="lg" full disabled={!canSave} onClick={save}>
            {saving ? "Saving…" : editing ? "Save changes" : "Add expense"}
          </Button>
        </div>
      </main>
    </div>
  );
}
