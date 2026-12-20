import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { BalanceCard } from "@/components/money/BalanceCard";
import { DebtRow } from "@/components/settle/DebtRow";
import { SettlementRow } from "@/components/settle/SettlementRow";
import { ExpenseRow } from "@/components/expenses/ExpenseRow";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Fab } from "@/components/ui/Fab";
import { ListGroup } from "@/components/ui/ListRow";
import { PreviewBadge } from "@/components/ui/PreviewBadge";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { TabBar } from "@/components/ui/TabBar";
import { IconButton } from "@/components/ui/IconButton";
import { ME, PEOPLE, myDebts, myTotals, recentActivity } from "@/lib/demo";

// Phase 0: Home dashboard rendered with demo data, to review the look on a phone.
export default function HomePreview() {
  const totals = myTotals();
  const debts = myDebts();
  const activity = recentActivity();

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto w-full max-w-md flex-1 px-5 pb-28">
        <PreviewBadge />
        <header className="flex items-center justify-between pt-4">
          <Wordmark size="sm" />
          <Avatar name={PEOPLE[ME]} size={40} />
        </header>

        <section className="pt-7">
          <p className="text-body-lg text-ink">Good to see you,</p>
          <h1 className="text-title-lg font-semibold">
            <span className="border-brand border-b-2 pb-0.5">{PEOPLE[ME]}</span>
          </h1>
        </section>

        <div className="mt-6">
          <BalanceCard
            label="Overall balance"
            oweMinor={totals.owe}
            owedMinor={totals.owed}
            currency={totals.currency}
            action={
              <IconButton label="See balances" tone="brand">
                <ChevronRight size={20} />
              </IconButton>
            }
          />
        </div>

        <section className="mt-8">
          <SectionHeader title="Outstanding debts" />
          <Card className="py-1">
            {debts.length === 0 ? (
              <p className="text-body text-ink-2 py-5 text-center">All settled up ✓</p>
            ) : (
              <ListGroup>
                {debts.map((d) => {
                  const owesYou = d.to === ME;
                  return (
                    <DebtRow
                      key={`${d.group}-${d.from}-${d.to}`}
                      person={PEOPLE[owesYou ? d.from : d.to]}
                      direction={owesYou ? "owes-you" : "you-owe"}
                      minor={d.amount}
                      currency={d.currency}
                      group={d.group}
                    />
                  );
                })}
              </ListGroup>
            )}
          </Card>
        </section>

        <section className="mt-8">
          <SectionHeader
            title="Recent activity"
            action={
              <span className="text-caption text-ink-2 inline-flex items-center gap-1 font-medium">
                See all <ArrowRight size={14} aria-hidden="true" />
              </span>
            }
          />
          <ListGroup>
            {activity.map((a) =>
              a.kind === "expense" ? (
                <ExpenseRow
                  key={a.id}
                  description={a.description}
                  categoryKey={a.category}
                  group={a.group}
                  minor={a.amount}
                  currency={a.currency}
                  date={a.date}
                  impactMinor={a.impact}
                />
              ) : (
                <SettlementRow
                  key={a.id}
                  from={a.from}
                  to={a.to}
                  minor={a.amount}
                  currency={a.currency}
                  date={a.date}
                  note={a.note}
                  recordedBy={a.recordedBy}
                />
              ),
            )}
          </ListGroup>
        </section>

        <p className="text-caption text-ink-2 mt-8 text-center">
          <Link href="/preview/add-expense" className="underline underline-offset-4">
            Add expense preview
          </Link>
          {" · "}
          <Link href="/design" className="underline underline-offset-4">
            Design system
          </Link>
        </p>
      </main>
      <Fab href="/preview/add-expense" />
      <TabBar active="home" />
    </div>
  );
}
