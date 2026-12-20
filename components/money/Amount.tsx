import { formatMoney, type FormatOptions } from "@/lib/money/format";
import type { CurrencyCode } from "@/lib/money/currencies";
import { cn } from "@/lib/cn";

/** Inline formatted amount, e.g. in lists: "$1.260". */
export function Amount({
  minor,
  currency,
  className,
  ...options
}: { minor: number; currency: CurrencyCode; className?: string } & FormatOptions) {
  return (
    <span className={cn("tabular whitespace-nowrap", className)}>
      {formatMoney(minor, currency, options)}
    </span>
  );
}
