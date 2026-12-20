"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ChevronDown, Equal, Percent, SlidersHorizontal, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { InfoBox } from "@/components/ui/InfoBox";
import { PreviewBadge } from "@/components/ui/PreviewBadge";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { FieldLabel, TextField } from "@/components/ui/TextField";
import { TopBar } from "@/components/ui/TopBar";
import { CATEGORIES, category, type CategoryKey } from "@/lib/categories";
import { GROUPS, ME, PEOPLE, groupLedger } from "@/lib/demo";
import { formatMoney } from "@/lib/money/format";
import { parseMoney, parsePercent } from "@/lib/money/parse";
import { orderParticipants, type Share } from "@/lib/money/split";
import { computeShares, type SplitInput } from "@/lib/money/shares";
import { addExpense } from "@/lib/money/ledger";
import { describeDebts, moneyErrorMessage, type MessageContext } from "@/lib/money/messages";
import { previewForMember } from "@/lib/money/preview";
import { cn } from "@/lib/cn";

type Method = "equal" | "exact" | "percent";
const group = GROUPS[1]; // "Bariloche weekend" — 4 people shows the split options best
const money = (minor: number) => formatMoney(minor, group.currency);
const baseLedger = groupLedger(group);
const messageContext: MessageContext = { currency: group.currency, name: (id) => PEOPLE[id] };

export function AddExpensePreview() {
  const [amountText, setAmountText] = useState("");
  const [description, setDescription] = useState("");
  const [paidBy, setPaidBy] = useState(ME);
  const [participants, setParticipants] = useState<string[]>(group.members);
  const [method, setMethod] = useState<Method>("equal");
  const [customText, setCustomText] = useState<Record<string, string>>({});
  const [percentText, setPercentText] = useState<Record<string, string>>({});
  const [categoryKey, setCategoryKey] = useState<CategoryKey>("food");
  const [toast, setToast] = useState(false);

  const amount = parseMoney(amountText, group.currency);
  const amountInvalid = amountText.trim() !== "" && amount === null;

  // Participants in the deterministic order (payer first, then join order) — DATA_MODEL §5.
  const ordered = orderParticipants(
    paidBy,
    group.members.filter((m) => participants.includes(m)),
  );

  // All validation and splitting goes through the money core (lib/money/shares.ts).
  const result = ((): {
    shares: Share[];
    problem?: string;
    ok: boolean;
    split?: SplitInput;
  } => {
    if (!amount || ordered.length === 0) return { shares: [], ok: false };
    let split: SplitInput;
    if (method === "equal") {
      split = { method, participants: ordered };
    } else {
      const texts = method === "exact" ? customText : percentText;
      const values: Record<string, number> = {};
      for (const m of ordered) {
        const raw = (texts[m] ?? "").trim();
        const v = raw === "" ? 0 : method === "exact" ? parseMoney(raw, group.currency) : parsePercent(raw);
        if (v === null) {
          const what = method === "exact" ? "amount" : "percentage";
          return { shares: [], ok: false, problem: `${PEOPLE[m]}'s ${what} isn't a valid number.` };
        }
        values[m] = v;
      }
      split = method === "exact" ? { method, amounts: values } : { method, percents: values };
    }
    const r = computeShares(amount, paidBy, split, group.members);
    if (!r.ok) return { shares: [], ok: false, problem: moneyErrorMessage(r.error, messageContext) };
    return { shares: r.value.shares, ok: true, split };
  })();

  // "After this…" — the real effect on your balances in this group (decision D16).
  const after = (() => {
    if (!result.ok || !result.split || !amount) return null;
    const next = addExpense(baseLedger, ME, { id: "draft", paidBy, amount, split: result.split });
    if (!next.ok) return moneyErrorMessage(next.error, messageContext);
    return describeDebts(previewForMember(baseLedger, next.value, ME).debtsAfter, ME, messageContext);
  })();

  const canSave = result.ok && description.trim().length > 0;
  const owers = result.shares.filter((s) => s.memberId !== paidBy && s.amount > 0);
  const Icon = category(categoryKey).icon;

  function toggle(id: string) {
    setParticipants((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  return (
    <div className="bg-surface min-h-dvh">
      <main className="mx-auto max-w-md px-5 pb-10">
        <PreviewBadge />
        <TopBar
          leading={
            <Link
              href="/"
              aria-label="Back"
              className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
            >
              <ArrowLeft size={22} />
            </Link>
          }
          title="Add expense"
          trailing={
            <Link
              href="/"
              aria-label="Close"
              className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
            >
              <X size={22} />
            </Link>
          }
        />
        <p className="text-caption text-ink-2 text-center">{group.name}</p>

        {/* Amount */}
        <label className="mt-6 flex items-baseline gap-2">
          <span className="sr-only">Amount</span>
          <span className="text-display-lg text-ink font-medium" aria-hidden="true">
            $
          </span>
          <input
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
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

        {/* Paid by */}
        <section className="mt-7">
          <FieldLabel>Paid by</FieldLabel>
          <label className="border-line bg-surface focus-within:ring-brand relative flex h-13 items-center gap-3 rounded-full border pr-5 pl-2 focus-within:ring-2">
            <Avatar name={PEOPLE[paidBy]} size={36} />
            <span className="text-body-lg flex-1">
              {paidBy === ME ? `${PEOPLE[ME]} (you)` : PEOPLE[paidBy]}
            </span>
            <ChevronDown size={20} aria-hidden="true" />
            <select
              aria-label="Paid by"
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              {group.members.map((m) => (
                <option key={m} value={m}>
                  {PEOPLE[m]}
                </option>
              ))}
            </select>
          </label>
        </section>

        {/* Participants */}
        <section className="mt-7">
          <FieldLabel
            action={
              <button
                type="button"
                className="text-caption text-owe font-semibold"
                onClick={() => setParticipants(group.members)}
              >
                Select all
              </button>
            }
          >
            Split between
          </FieldLabel>
          <div className="flex gap-4">
            {group.members.map((m) => {
              const on = participants.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(m)}
                  className="flex w-14 flex-col items-center gap-1.5"
                >
                  <Avatar name={PEOPLE[m]} size={52} selected={on} dimmed={!on} />
                  <span className={cn("text-caption", on ? "text-ink" : "text-ink-2")}>{PEOPLE[m]}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Split method */}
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
                  <Avatar name={PEOPLE[m]} size={36} />
                  <span className="text-body flex-1">{PEOPLE[m]}</span>
                  {method === "exact" && <span className="text-ink-2">$</span>}
                  <input
                    inputMode="decimal"
                    aria-label={`${PEOPLE[m]} ${method === "exact" ? "amount" : "percent"}`}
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
                    {result.shares.map((s) => `${PEOPLE[s.memberId]} ${money(s.amount)}`).join(" · ")}
                  </span>
                }
              />
            )}
          </div>
        </section>

        {/* Category */}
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

        {/* Summary before saving (decision D16) */}
        {result.ok && amount && (
          <p className="text-body text-ink-2 mt-7 text-center" role="status">
            <span className="text-ink font-semibold">{PEOPLE[paidBy]}</span> paid {money(amount)}
            {owers.length > 0 ? (
              <>
                {" · "}
                {owers.map((s, i) => (
                  <span key={s.memberId}>
                    {i > 0 && ", "}
                    {PEOPLE[s.memberId]} owes{" "}
                    <span className="text-ink font-semibold">{money(s.amount)}</span>
                  </span>
                ))}
              </>
            ) : (
              " · this doesn't change anyone's balance"
            )}
          </p>
        )}
        {after && (
          <p className="text-caption text-ink-2 mt-1.5 text-center">
            After this, in {group.name}: <span className="text-ink font-medium">{after}</span>
          </p>
        )}

        <Button size="lg" full className="mt-4" disabled={!canSave} onClick={() => setToast(true)}>
          Add expense
        </Button>

        {toast && (
          <div
            role="status"
            className="bg-inverse text-body fixed inset-x-5 bottom-6 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-full px-5 py-3 text-white"
          >
            Preview only — saving arrives in Phase 4.
            <button type="button" className="font-semibold text-orange-300" onClick={() => setToast(false)}>
              OK
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
