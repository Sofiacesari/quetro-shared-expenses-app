import { ArrowLeftRight } from "lucide-react";
import { IconWell, ListRow } from "@/components/ui/ListRow";
import { Amount } from "@/components/money/Amount";
import type { CurrencyCode } from "@/lib/money/currencies";

/** A repayment in a history list — visually distinct from spending (green ↔ well). */
export function SettlementRow({
  from,
  to,
  minor,
  currency,
  date,
  note,
  recordedBy,
  cancelledBy,
}: {
  from: string;
  to: string;
  minor: number;
  currency: CurrencyCode;
  date: string;
  note?: string;
  recordedBy?: string;
  cancelledBy?: string;
}) {
  const caption = cancelledBy
    ? `Cancelled by ${cancelledBy}`
    : [note, recordedBy && `recorded by ${recordedBy}`].filter(Boolean).join(" · ");
  return (
    <ListRow
      muted={Boolean(cancelledBy)}
      leading={
        <IconWell tone="owed">
          <ArrowLeftRight size={18} strokeWidth={1.75} />
        </IconWell>
      }
      title={`${from} paid ${to}`}
      subtitle={caption || "Repayment"}
      trailing={
        <Amount minor={minor} currency={currency} className={cancelledBy ? "line-through" : undefined} />
      }
      trailingCaption={date}
    />
  );
}
