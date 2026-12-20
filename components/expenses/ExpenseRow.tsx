import { IconWell, ListRow } from "@/components/ui/ListRow";
import { Amount } from "@/components/money/Amount";
import { category, type CategoryKey } from "@/lib/categories";
import type { CurrencyCode } from "@/lib/money/currencies";
import { formatMoney } from "@/lib/money/format";
import { cn } from "@/lib/cn";

/**
 * An expense in a list. Left: description, group · date. Right: total, and underneath the
 * effect on *you* ("you lent $24.300" / "you owe $60.000"), so it never gets truncated.
 */
export function ExpenseRow({
  description,
  categoryKey,
  group,
  subtitle,
  minor,
  currency,
  date,
  impactMinor,
  involved = false,
}: {
  description: string;
  categoryKey: CategoryKey;
  group?: string;
  /** Replaces "group · date", e.g. "Sofi paid · 20 Dec" inside a group. */
  subtitle?: string;
  minor: number;
  currency: CurrencyCode;
  date: string;
  /** > 0 you lent / are owed, < 0 you owe, 0 not involved. */
  impactMinor: number;
  /** I paid or have a share: with a zero impact that means it was only me ("just you"). */
  involved?: boolean;
}) {
  const Icon = category(categoryKey).icon;
  return (
    <ListRow
      leading={
        <IconWell>
          <Icon size={19} strokeWidth={1.75} />
        </IconWell>
      }
      title={description}
      subtitle={subtitle ?? `${group} · ${date}`}
      trailing={<Amount minor={minor} currency={currency} />}
      trailingCaption={
        impactMinor === 0 ? (
          involved ? (
            "just you"
          ) : (
            "not involved"
          )
        ) : (
          <span className={cn("tabular", impactMinor > 0 ? "text-owed" : "text-owe")}>
            {impactMinor > 0 ? "you lent " : "you owe "}
            {formatMoney(Math.abs(impactMinor), currency)}
          </span>
        )
      }
    />
  );
}
