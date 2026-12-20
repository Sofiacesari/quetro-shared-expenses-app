import type { ReactNode } from "react";
import { Amount } from "@/components/money/Amount";
import type { CurrencyCode } from "@/lib/money/currencies";

export type RankedRow = { key: string; label: string; icon?: ReactNode; amount: number; percent: number };

/**
 * Ranked horizontal bars (DESIGN_SYSTEM "Charts"): name and amount on top, an 8px bar under,
 * its length relative to the largest row. One hue — the rank is the information, not colour.
 * The numbers are always printed, so the bars never carry meaning alone.
 */
export function RankedBars({ rows, currency }: { rows: RankedRow[]; currency: CurrencyCode }) {
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <ul className="flex flex-col gap-4">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center gap-3">
          {r.icon}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-body truncate font-medium">{r.label}</span>
              <span className="text-body shrink-0">
                <Amount minor={r.amount} currency={currency} className="font-semibold" />
                <span className="text-caption text-ink-2 tabular ml-1.5 inline-block w-9 text-right">
                  {r.percent}%
                </span>
              </span>
            </div>
            <div className="bg-sunken mt-1.5 h-2 overflow-hidden rounded-full" aria-hidden="true">
              <div
                className="bg-brand h-full rounded-full"
                style={{ width: `${Math.max(2, (r.amount / max) * 100)}%` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
