import type { Debt } from "./balances";
import type { CurrencyCode } from "./currencies";
import type { MoneyError } from "./errors";
import { formatMoney, formatPercent } from "./format";

/**
 * All money wording in one place (plain, friendly, never blaming — DESIGN_SYSTEM §9).
 * Kept separate from the logic so a Spanish version can be added later (D1).
 */
export type MessageContext = {
  currency: CurrencyCode;
  locale?: string;
  /** Display name for a member id. */
  name: (memberId: string) => string;
};

export function moneyErrorMessage(error: MoneyError, ctx: MessageContext): string {
  const money = (minor: number) => formatMoney(minor, ctx.currency, { locale: ctx.locale });
  switch (error.code) {
    case "amount-not-positive":
      return "Enter an amount greater than zero.";
    case "amount-too-large":
      return `That's more than the maximum of ${money(error.max)}.`;
    case "amount-not-whole":
      return "That amount isn't valid.";
    case "no-participants":
      return "Choose at least one person to split with.";
    case "exact-mismatch":
      return error.remaining > 0
        ? `Amounts don't add up yet — ${money(error.remaining)} left to assign.`
        : `Amounts are ${money(-error.remaining)} over the total.`;
    case "percent-mismatch":
      return error.remainingBp > 0
        ? `Percentages don't add up yet — ${formatPercent(error.remainingBp, ctx.locale)} left.`
        : `Percentages are ${formatPercent(-error.remainingBp, ctx.locale)} over 100%.`;
    case "negative-share":
      return "Shares can't be negative.";
    case "unknown-member":
      return "That person isn't in this group.";
    case "member-left":
      return `${ctx.name(error.memberId)} has left the group, so this can't be changed.`;
    case "not-creator":
      return "Only the person who added this expense can change it.";
    case "not-recorder":
      return "Only the person who recorded this payment can cancel it.";
    case "not-involved":
      return "Only the two people involved can record this payment.";
    case "same-person":
      return "Choose two different people.";
    case "over-limit":
      return error.max === 0
        ? "There's nothing to settle between these two."
        : `The most that can be paid back here is ${money(error.max)}.`;
    case "already-cancelled":
      return "This payment was already cancelled.";
    case "balance-not-zero":
      return error.net < 0
        ? `Settle up first — you still owe ${money(-error.net)}.`
        : `Settle up first — you're still owed ${money(error.net)}.`;
    case "not-found":
      return "This no longer exists. Refresh to see the latest.";
  }
}

/** "Mateo owes you $1.200" · "You owe Lucía $400" · "All settled up". */
export function describeDebts(debts: Debt[], me: string, ctx: MessageContext): string {
  const money = (minor: number) => formatMoney(minor, ctx.currency, { locale: ctx.locale });
  const mine = debts.filter((d) => d.from === me || d.to === me);
  if (mine.length === 0) return "All settled up";
  return mine
    .map((d) =>
      d.to === me
        ? `${ctx.name(d.from)} owes you ${money(d.amount)}`
        : `You owe ${ctx.name(d.to)} ${money(d.amount)}`,
    )
    .join(" · ");
}
