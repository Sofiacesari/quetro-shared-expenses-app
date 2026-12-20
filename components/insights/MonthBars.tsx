"use client";

import { useState } from "react";
import type { CurrencyCode } from "@/lib/money/currencies";
import { formatMoney } from "@/lib/money/format";
import { cn } from "@/lib/cn";

const monthName = (m: string, style: "short" | "long") => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-GB", {
    month: style,
    ...(style === "long" ? { year: "numeric" } : {}),
  });
};

/**
 * Spending per month (DESIGN_SYSTEM "Monthly bars"): rounded bars on one baseline, the current
 * month in orange, past months in sand. Tap (or hover) a month to read its amount above the
 * chart; the same numbers are in the table underneath.
 */
export function MonthBars({
  months,
  currency,
  current,
}: {
  months: { month: string; amount: number }[];
  currency: CurrencyCode;
  current: string;
}) {
  const [selected, setSelected] = useState(current);
  const max = Math.max(...months.map((m) => m.amount), 1);
  const picked = months.find((m) => m.month === selected) ?? months.at(-1)!;
  return (
    <div>
      <div className="text-caption text-ink-2" aria-live="polite">
        {monthName(picked.month, "long")}
      </div>
      <div className="text-title-md tabular font-semibold">{formatMoney(picked.amount, currency)}</div>

      <div className="border-line-strong mt-4 flex h-36 items-end gap-1.5 border-b">
        {months.map((m) => {
          const isCurrent = m.month === current;
          const isPicked = m.month === picked.month;
          return (
            <button
              key={m.month}
              type="button"
              onClick={() => setSelected(m.month)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setSelected(m.month)}
              aria-label={`${monthName(m.month, "long")}: ${formatMoney(m.amount, currency)}`}
              aria-pressed={isPicked}
              className="group flex h-full flex-1 flex-col items-center justify-end"
            >
              {m.amount > 0 && (
                <span
                  className={cn(
                    "w-full max-w-9 rounded-t-[4px] transition-opacity",
                    isCurrent ? "bg-brand" : "bg-sand-400",
                    !isPicked && "opacity-80 group-hover:opacity-100",
                  )}
                  style={{ height: `${Math.max(3, (m.amount / max) * 100)}%` }}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5" aria-hidden="true">
        {months.map((m) => (
          <span
            key={m.month}
            className={cn(
              "text-micro flex-1 text-center",
              m.month === picked.month ? "text-ink font-semibold" : "text-ink-2",
            )}
          >
            {monthName(m.month, "short")}
          </span>
        ))}
      </div>

      <details className="mt-4">
        <summary className="text-caption text-ink-2 cursor-pointer">See as a table</summary>
        <table className="text-body mt-2 w-full">
          <tbody>
            {months.map((m) => (
              <tr key={m.month} className="border-line border-b last:border-b-0">
                <td className="py-1.5">{monthName(m.month, "long")}</td>
                <td className="tabular py-1.5 text-right">{formatMoney(m.amount, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
