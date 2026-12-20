import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Amount } from "@/components/money/Amount";
import type { CurrencyCode } from "@/lib/money/currencies";
import { cn } from "@/lib/cn";

/**
 * One outstanding debt between you and someone else.
 * They owe you → "Mark as paid" (you received money). You owe them → "Settle up" (you paid).
 */
export function DebtRow({
  person,
  direction,
  minor,
  currency,
  group,
  onSettle,
}: {
  person: string;
  direction: "owes-you" | "you-owe";
  minor: number;
  currency: CurrencyCode;
  group?: string;
  onSettle?: () => void;
}) {
  const owesYou = direction === "owes-you";
  return (
    <div className="flex min-h-16 items-center gap-3.5 py-2.5">
      <Avatar name={person} size={44} />
      <div className="min-w-0 flex-1">
        <div className="text-body text-ink truncate font-medium">
          {owesYou ? `${person} owes you` : `You owe ${person}`}
        </div>
        <Amount
          minor={minor}
          currency={currency}
          className={cn("text-title-sm block font-semibold", owesYou ? "text-owed" : "text-owe")}
        />
        {group && <div className="text-caption text-ink-2 truncate">{group}</div>}
      </div>
      <Button
        variant={owesYou ? "secondary" : "primary"}
        className="text-caption h-9 px-4"
        onClick={onSettle}
      >
        {owesYou ? "Mark as paid" : "Settle up"}
      </Button>
    </div>
  );
}
