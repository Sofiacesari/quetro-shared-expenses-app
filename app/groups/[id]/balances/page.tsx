import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { FormNotice } from "@/components/auth/FormBits";
import { MemberRow } from "@/components/groups/MemberRow";
import { DebtRow } from "@/components/settle/DebtRow";
import { SettlementRow } from "@/components/settle/SettlementRow";
import { Amount } from "@/components/money/Amount";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { ListGroup } from "@/components/ui/ListRow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { TopBar } from "@/components/ui/TopBar";
import { formatDay } from "@/lib/dates";
import { getGroupMoney } from "@/lib/expenses/queries";
import { getGroup } from "@/lib/groups/queries";
import { debts } from "@/lib/money/ledger";
import { settleHref } from "@/lib/settlements/links";

export const metadata: Metadata = { title: "Balances" };

export default function BalancesPage({ params, searchParams }: PageProps<"/groups/[id]/balances">) {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-16">
      <Suspense fallback={<Skeleton className="rounded-card mt-16 h-96" />}>
        <Balances params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Balances({ params, searchParams }: PageProps<"/groups/[id]/balances">) {
  const { id } = await params;
  const q = await searchParams;
  const [group, money] = await Promise.all([getGroup(id), getGroupMoney(id)]);
  if (!group || !money) notFound();
  const me = money.meId;
  const name = (m: string) => money.members.find((x) => x.id === m)?.name ?? "Someone";
  const shown = (m: string) => (m === me ? "You" : name(m));
  const outstanding = debts(money.ledger);
  const here = `/groups/${id}/balances`;

  return (
    <>
      <TopBar
        leading={
          <Link
            href={`/groups/${id}`}
            aria-label={`Back to ${group.name}`}
            className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
          >
            <ChevronLeft size={24} aria-hidden="true" />
          </Link>
        }
        title="Balances"
      />
      <p className="text-caption text-ink-2 -mt-2 text-center">{group.name}</p>

      {q.settled && (
        <div className="mt-4">
          <FormNotice>Payment recorded. Balances are up to date.</FormNotice>
        </div>
      )}

      <section className="mt-6">
        <SectionHeader title="Outstanding debts" />
        <Card className="px-4 py-1">
          {outstanding.length === 0 ? (
            <p className="text-body text-ink-2 py-5 text-center">Everyone is settled up ✓</p>
          ) : (
            <ListGroup>
              {outstanding.map((d) =>
                d.from === me || d.to === me ? (
                  <DebtRow
                    key={`${d.from}-${d.to}`}
                    person={name(d.from === me ? d.to : d.from)}
                    direction={d.to === me ? "owes-you" : "you-owe"}
                    minor={d.amount}
                    currency={money.currency}
                    href={settleHref(id, d.from, d.to, here)}
                  />
                ) : (
                  <div key={`${d.from}-${d.to}`} className="flex min-h-16 items-center gap-3.5 py-2.5">
                    <Avatar name={name(d.from)} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="text-body truncate font-medium">
                        {name(d.from)} owes {name(d.to)}
                      </div>
                      <Amount
                        minor={d.amount}
                        currency={money.currency}
                        className="text-title-sm font-semibold"
                      />
                    </div>
                  </div>
                ),
              )}
            </ListGroup>
          )}
        </Card>
        {outstanding.length > 1 && (
          <p className="text-caption text-ink-3 mt-2 px-1">
            Simplified: the fewest payments that settle everyone. Paying someone else directly also works.
          </p>
        )}
      </section>

      <section className="mt-8">
        <SectionHeader title="Everyone's balance" />
        <Card className="divide-line divide-y px-5 py-1">
          {group.members.map((m) => (
            <MemberRow key={m.id} member={m} currency={group.currency} />
          ))}
        </Card>
      </section>

      <section className="mt-8">
        <SectionHeader title="Payments" />
        {money.settlements.length === 0 ? (
          <Card className="px-5 py-5">
            <p className="text-body text-ink-2 text-center">No payments recorded yet.</p>
          </Card>
        ) : (
          <Card className="px-4 py-1">
            <ListGroup>
              {money.settlements.map((s) => (
                <Link key={s.id} href={`/settlements/${s.id}`} className="block">
                  <SettlementRow
                    from={shown(s.from)}
                    to={s.to === me ? "you" : name(s.to)}
                    minor={s.amount}
                    currency={money.currency}
                    date={formatDay(s.date)}
                    note={s.note ?? undefined}
                    cancelledBy={s.cancelledBy ? shown(s.cancelledBy) : undefined}
                  />
                </Link>
              ))}
            </ListGroup>
          </Card>
        )}
      </section>
    </>
  );
}
