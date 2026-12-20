import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import type { CurrencyCode } from "@/lib/money/currencies";
import { Amount } from "./Amount";
import { HeroAmount } from "./HeroAmount";

/**
 * The main balance card (Home + Group): label, hero net amount, then two columns
 * "● You owe" / "● You are owed". The only screen element allowed the soft orange glow.
 */
export function BalanceCard({
  label,
  oweMinor,
  owedMinor,
  currency,
  action,
}: {
  label: string;
  oweMinor: number;
  owedMinor: number;
  currency: CurrencyCode;
  action?: ReactNode;
}) {
  const net = owedMinor - oweMinor;
  return (
    <Card glow className="relative overflow-hidden p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-body text-ink-2">{label}</div>
          <HeroAmount minor={Math.abs(net)} currency={currency} className="mt-1" />
          <div className="text-caption text-ink-2 mt-0.5">
            {net > 0 ? "Overall, you are owed" : net < 0 ? "Overall, you owe" : "All settled up"}
          </div>
        </div>
        {action}
      </div>
      <div className="border-line mt-5 grid grid-cols-2 border-t pt-4">
        <BalanceColumn dot="bg-owe-dot" label="You owe" minor={oweMinor} currency={currency} />
        <BalanceColumn dot="bg-owed" label="You are owed" minor={owedMinor} currency={currency} divider />
      </div>
    </Card>
  );
}

function BalanceColumn({
  dot,
  label,
  minor,
  currency,
  divider,
}: {
  dot: string;
  label: string;
  minor: number;
  currency: CurrencyCode;
  divider?: boolean;
}) {
  return (
    <div className={divider ? "border-line border-l pl-5" : "pr-5"}>
      <div className="text-caption text-ink flex items-center gap-2">
        <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />
        {label}
      </div>
      <Amount minor={minor} currency={currency} className="text-title-md mt-1 block font-medium" />
    </div>
  );
}
