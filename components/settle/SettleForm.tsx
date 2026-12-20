"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { InfoBox } from "@/components/ui/InfoBox";
import { TopBar } from "@/components/ui/TopBar";
import { FormError } from "@/components/auth/FormBits";
import { HeroAmount } from "@/components/money/HeroAmount";
import type { CurrencyCode } from "@/lib/money/currencies";
import { minorUnitsOf } from "@/lib/money/currencies";
import { formatMoney, toInputText } from "@/lib/money/format";
import { recordSettlement as checkSettlement, settlementLimit, type Ledger } from "@/lib/money/ledger";
import { moneyErrorMessage } from "@/lib/money/messages";
import { parseMoney } from "@/lib/money/parse";
import { recordSettlement } from "@/lib/settlements/actions";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/cn";

/**
 * Settle up / Mark as paid (PRODUCT_SPEC §3.8): pre-filled with the full debt, editable for a
 * partial payment, never more than what's owed (D17). Shows what's left after this.
 */
export function SettleForm({
  groupId,
  groupName,
  currency,
  meId,
  names,
  ledger,
  from,
  to,
  back,
}: {
  groupId: string;
  groupName: string;
  currency: CurrencyCode;
  meId: string;
  names: Record<string, string>;
  ledger: Ledger;
  from: string;
  to: string;
  back: string;
}) {
  const decimals = minorUnitsOf(currency);
  const limit = settlementLimit(ledger, from, to);
  const name = (id: string) => (id === meId ? "You" : (names[id] ?? "Someone"));
  const money = (minor: number) => formatMoney(minor, currency);
  const iReceive = to === meId;

  const [id] = useState(() => crypto.randomUUID());
  const [amountText, setAmountText] = useState(limit > 0 ? toInputText(limit, decimals) : "");
  const today = useToday();
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const date = pickedDate ?? today;
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const amount = parseMoney(amountText, currency);
  const check = amount ? checkSettlement(ledger, meId, { id, from, to, amount }) : null;
  const problem =
    amountText.trim() !== "" && amount === null
      ? "Use the format 1.260,50"
      : check && !check.ok
        ? moneyErrorMessage(check.error, { currency, name: (x) => names[x] ?? "Someone" })
        : null;
  const remaining = amount && check?.ok ? limit - amount : null;
  const half = Math.floor(limit / 2);
  const canSave = Boolean(check?.ok) && Boolean(date) && !saving;

  function save() {
    if (!canSave || !amount) return;
    setError(null);
    startSaving(async () => {
      const res = await recordSettlement(
        { id, groupId, from, to, amount, date, note, back },
        { currency, names },
      );
      if (res?.error) setError(res.error);
    });
  }

  const chip = (label: string, value: number) => (
    <button
      type="button"
      onClick={() => setAmountText(toInputText(value, decimals))}
      aria-pressed={amount === value}
      className={cn(
        "text-body h-9 rounded-full border px-4 font-medium",
        amount === value ? "border-ink bg-ink text-white" : "border-line-strong text-ink",
      )}
    >
      {label}
    </button>
  );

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
          title={iReceive ? "Mark as paid" : "Settle up"}
        />
        <p className="text-caption text-ink-2 text-center">{groupName}</p>

        <div className="mt-6 flex items-center justify-center gap-4">
          <div className="flex w-20 flex-col items-center gap-1.5">
            <Avatar name={names[from] ?? "?"} size={56} />
            <span className="text-caption truncate">{name(from)}</span>
          </div>
          <ArrowRight size={22} className="text-ink-3" aria-hidden="true" />
          <div className="flex w-20 flex-col items-center gap-1.5">
            <Avatar name={names[to] ?? "?"} size={56} />
            <span className="text-caption truncate">{name(to)}</span>
          </div>
        </div>

        {limit === 0 ? (
          <div className="mt-8">
            <InfoBox
              label={`${name(from)} and ${name(to) === "You" ? "you" : name(to)} have nothing to settle in this group.`}
            />
          </div>
        ) : (
          <>
            <p className="text-body text-ink-2 mt-6 text-center">
              {iReceive
                ? `${name(from)} owes you`
                : from === meId
                  ? `You owe ${name(to)}`
                  : `${name(from)} owes ${name(to)}`}
            </p>
            <div className="flex justify-center">
              <HeroAmount minor={limit} currency={currency} />
            </div>

            <label className="mt-8 block">
              <span className="text-body mb-2.5 block font-semibold">
                {iReceive ? "Amount received" : "Amount paid"}
              </span>
              <span className="bg-sunken focus-within:ring-brand flex h-14 items-center gap-2 rounded-full px-5 focus-within:ring-2">
                <span className="text-title-sm text-ink-2">$</span>
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  className="tabular text-title-md min-w-0 flex-1 bg-transparent outline-none"
                  aria-invalid={Boolean(problem)}
                />
              </span>
            </label>
            <div className="mt-3 flex gap-2">
              {chip("Full", limit)}
              {half > 0 && half !== limit && chip("Half", half)}
            </div>

            <div className="mt-4">
              {problem ? (
                <InfoBox tone="danger" label={problem} />
              ) : remaining === null ? (
                <InfoBox label="Enter how much was paid. A part of it is fine." />
              ) : remaining === 0 ? (
                <InfoBox tone="owed" label="After this" value="All settled up ✓" />
              ) : (
                <InfoBox
                  label="Remaining after this"
                  value={
                    <span>
                      {money(remaining)}{" "}
                      <span className="text-body text-ink-2 font-normal">
                        {iReceive
                          ? `${name(from)} will still owe you`
                          : from === meId
                            ? `you'll still owe ${name(to)}`
                            : "still owed"}
                      </span>
                    </span>
                  }
                />
              )}
            </div>

            <section className="mt-7 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3">
              <label htmlFor="settle-date" className="text-body font-semibold">
                Date
              </label>
              <input
                id="settle-date"
                type="date"
                value={date}
                onChange={(e) => setPickedDate(e.target.value)}
                className="bg-sunken text-body-lg h-12 rounded-full px-5 outline-none"
              />
              <label htmlFor="settle-note" className="text-body font-semibold">
                Note
              </label>
              <input
                id="settle-note"
                placeholder="e.g. Bank transfer"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="bg-sunken text-body-lg placeholder:text-ink-3 h-12 min-w-0 rounded-full px-5 outline-none"
              />
            </section>

            <p className="text-caption text-ink-3 mt-6 text-center">
              This is recorded as its own payment. The expenses stay exactly as they are.
            </p>
            <div className="mt-3 flex flex-col gap-3">
              {error && <FormError message={error} />}
              <Button size="lg" full disabled={!canSave} onClick={save}>
                {saving
                  ? "Saving…"
                  : amount && check?.ok
                    ? `${iReceive ? "Mark" : "Record"} ${money(amount)} as paid`
                    : iReceive
                      ? "Mark as paid"
                      : "Record payment"}
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
