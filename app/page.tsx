import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { FormNotice } from "@/components/auth/FormBits";
import { InstallHint } from "@/components/pwa/InstallHint";
import { DuckMark } from "@/components/brand/DuckMark";
import { Wordmark } from "@/components/brand/Wordmark";
import { ExpenseRow } from "@/components/expenses/ExpenseRow";
import { BalanceCard } from "@/components/money/BalanceCard";
import { DebtRow } from "@/components/settle/DebtRow";
import { SettlementRow } from "@/components/settle/SettlementRow";
import { AppScreen } from "@/components/ui/AppScreen";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Fab } from "@/components/ui/Fab";
import { ListGroup } from "@/components/ui/ListRow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { requireUser } from "@/lib/auth";
import { formatDay } from "@/lib/dates";
import { impactOn } from "@/lib/expenses/queries";
import { getHome } from "@/lib/home";
import { settleHref } from "@/lib/settlements/links";

export const metadata: Metadata = { title: "Home" };

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <AppScreen tab="home">
      <Suspense fallback={<HomeSkeleton />}>
        <Home searchParams={searchParams} />
      </Suspense>
    </AppScreen>
  );
}

async function Home({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const [user, home, query] = await Promise.all([requireUser("/"), getHome(), searchParams]);
  const firstName = user.displayName.split(" ")[0] || "there";
  const name = (money: { members: { id: string; name: string }[] }, id: string) =>
    money.members.find((m) => m.id === id)?.name ?? "Someone";

  return (
    <>
      <header className="flex items-center justify-between pt-4">
        <Wordmark size="sm" />
        <Link href="/account" aria-label="Your profile">
          <Avatar name={user.displayName || user.email} size={40} />
        </Link>
      </header>

      <section className="pt-7">
        <p className="text-body-lg text-ink">Good to see you,</p>
        <h1 className="text-title-lg font-semibold">
          <span className="border-brand border-b-2 pb-0.5">{firstName}</span>
        </h1>
      </section>

      <InstallHint />

      {query.settled && (
        <div className="mt-5">
          <FormNotice>Payment recorded. Balances are up to date.</FormNotice>
        </div>
      )}

      {home.groups.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center gap-3 px-6 py-10 text-center">
          <DuckMark size={56} />
          <h2 className="text-title-sm font-semibold">Start your first group</h2>
          <p className="text-body text-ink-2">
            Create a group for your home, a trip or friends, then invite people with a link.
          </p>
          <ButtonLink href="/groups/new" className="mt-2">
            <Plus size={18} aria-hidden="true" /> New group
          </ButtonLink>
        </Card>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-3">
            {home.totals.map((t) => (
              <BalanceCard
                key={t.currency}
                label={home.totals.length > 1 ? `Overall balance · ${t.currency}` : "Overall balance"}
                oweMinor={t.owe}
                owedMinor={t.owed}
                currency={t.currency}
                action={
                  <Link
                    href="/groups"
                    aria-label="See your groups"
                    className="bg-action hover:bg-action-hover flex size-10 items-center justify-center rounded-full text-white"
                  >
                    <ChevronRight size={20} aria-hidden="true" />
                  </Link>
                }
              />
            ))}
          </div>

          <section className="mt-8">
            <SectionHeader title="Outstanding debts" />
            <Card className="px-4 py-1">
              {home.debts.length === 0 ? (
                <p className="text-body text-ink-2 py-5 text-center">All settled up ✓</p>
              ) : (
                <ListGroup>
                  {home.debts.map((d) => (
                    <DebtRow
                      key={`${d.groupId}-${d.from}-${d.to}`}
                      person={d.person}
                      direction={d.owesMe ? "owes-you" : "you-owe"}
                      minor={d.amount}
                      currency={d.currency}
                      group={home.groups.length > 1 ? d.groupName : undefined}
                      href={settleHref(d.groupId, d.from, d.to, "/")}
                    />
                  ))}
                </ListGroup>
              )}
            </Card>
          </section>

          <section className="mt-8">
            <SectionHeader
              title="Recent activity"
              action={
                <Link href="/activity" className="text-body text-owe font-semibold">
                  See all
                </Link>
              }
            />
            {home.activity.length === 0 ? (
              <Card className="px-5 py-5">
                <p className="text-body text-ink-2 text-center">
                  Nothing yet. Tap “Add expense” when someone pays for something shared.
                </p>
              </Card>
            ) : (
              <Card className="px-4 py-1">
                <ListGroup>
                  {home.activity.map((a) => {
                    const me = a.money.meId;
                    const who = (id: string) => (id === me ? "You" : name(a.money, id));
                    return a.kind === "expense" ? (
                      <Link key={a.expense.id} href={`/expenses/${a.expense.id}`} className="block">
                        <ExpenseRow
                          description={a.expense.description}
                          categoryKey={a.expense.category}
                          group={a.money.groupName}
                          date={formatDay(a.expense.date)}
                          minor={a.expense.amount}
                          currency={a.money.currency}
                          impactMinor={impactOn(a.expense, me)}
                          involved={
                            a.expense.paidBy === me || a.expense.splits.some((s) => s.memberId === me)
                          }
                        />
                      </Link>
                    ) : (
                      <Link key={a.settlement.id} href={`/settlements/${a.settlement.id}`} className="block">
                        <SettlementRow
                          from={who(a.settlement.from)}
                          to={a.settlement.to === me ? "you" : name(a.money, a.settlement.to)}
                          minor={a.settlement.amount}
                          currency={a.money.currency}
                          date={formatDay(a.settlement.date)}
                          note={a.settlement.note ?? a.money.groupName}
                          cancelledBy={a.settlement.cancelledBy ? who(a.settlement.cancelledBy) : undefined}
                        />
                      </Link>
                    );
                  })}
                </ListGroup>
              </Card>
            )}
          </section>
          <div className="h-16" />
          <Fab
            href={home.groups.length === 1 ? `/groups/${home.groups[0].id}/expenses/new` : "/expenses/new"}
          />
        </>
      )}
    </>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-4 pt-20">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="rounded-card h-44" />
      <Skeleton className="rounded-card h-40" />
    </div>
  );
}
