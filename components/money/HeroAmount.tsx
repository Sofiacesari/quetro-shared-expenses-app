import { formatMoney, formatMoneyParts } from "@/lib/money/format";
import type { CurrencyCode } from "@/lib/money/currencies";
import { cn } from "@/lib/cn";

/**
 * Big balance figure with small raised cents — the moodboard's "$12.680⁴²".
 * Screen readers get the plain amount; the visual parts are hidden from them.
 */
export function HeroAmount({
  minor,
  currency,
  size = "lg",
  className,
}: {
  minor: number;
  currency: CurrencyCode;
  size?: "xl" | "lg" | "md";
  className?: string;
}) {
  const p = formatMoneyParts(minor, currency, { trimZeroCents: false });
  const text = { xl: "text-display-xl", lg: "text-display-lg", md: "text-display-md" }[size];
  return (
    <span className={cn("tabular inline-flex items-start font-medium whitespace-nowrap", text, className)}>
      <span className="sr-only">{formatMoney(minor, currency)}</span>
      <span aria-hidden="true">
        {p.prefix}
        {p.integer}
      </span>
      {p.fraction && (
        <span aria-hidden="true" className="ml-0.5 text-[0.45em] leading-[1.6em] font-medium">
          {p.fraction}
        </span>
      )}
      {p.suffix && <span aria-hidden="true">{p.suffix}</span>}
    </span>
  );
}
