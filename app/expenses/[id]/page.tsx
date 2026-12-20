import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil } from "lucide-react";
import { DeleteExpenseButton } from "@/components/expenses/DeleteExpenseButton";
import { FormNotice } from "@/components/auth/FormBits";
import { HeroAmount } from "@/components/money/HeroAmount";
import { Amount } from "@/components/money/Amount";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconWell } from "@/components/ui/ListRow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { TopBar } from "@/components/ui/TopBar";
import { category } from "@/lib/categories";
import { formatLongDay } from "@/lib/dates";
import { getGroupMoney, groupOfExpense, impactOn } from "@/lib/expenses/queries";
import { formatMoney, formatPercent } from "@/lib/money/format";
import { debts, deleteExpense as deleteFromLedger } from "@/lib/money/ledger";
import { describeDebts } from "@/lib/money/messages";
import { previewForMember } from "@/lib/money/preview";
import { cn } from "@/lib/cn";
import { settleHref } from "@/lib/settlements/links";

export const metadata: Metadata = { title: "Expense" };

export default function ExpensePage({ params, searchParams }: PageProps<"/expenses/[id]">) {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-16">
      <Suspense fallback={<Skeleton className="rounded-card mt-16 h-96" />}>
        <Expense params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Expense({ params, searchParams }: PageProps<"/expenses/[id]">) {
  const { id } = await params;
  const { saved, settled } = await searchParams;
  const groupId = await groupOfExpense(id);
  const money = groupId ? await getGroupMoney(groupId) : null;
  const e = money?.expenses.find((x) => x.id === id);
  if (!money || !e) notFound();

  const name = (memberId: string) => money.members.find((m) => m.id === memberId)?.name ?? "Someone";
  const left = (memberId: string) => !money.members.find((m) => m.id === memberId)?.active;
  const ctx = { currency: money.currency, name };
  const cat = category(e.category);
  const mine = e.createdBy === money.meId;
  const impact = impactOn(e, money.meId);
  const involvesLeft = [e.paidBy, ...e.splits.map((s) => s.memberId)].some(left);

  // Outstanding between me and the payer right now (all expenses and payments, simplified).
  const between = debts(money.ledger).find(
    (d) => (d.from === money.meId && d.to === e.paidBy) || (d.to === money.meId && d.from === e.paidBy),
  );
  // What deleting would do, for the confirmation.
  const afterDelete = deleteFromLedger(money.ledger, money.meId, e.id);
  const deleteEffect = afterDelete.ok
    ? `After this, in ${money.groupName}: ${describeDebts(previewForMember(money.ledger, afterDelete.value, money.meId).debtsAfter, money.meId, ctx)}`
    : "";

  return (
    <>
      <TopBar
        leading={
          <Link
            href={`/groups/${money.groupId}`}
            aria-label={`Back to ${money.groupName}`}
            className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
          >
            <ChevronLeft size={24} aria-hidden="true" />
          </Link>
        }
        title={money.groupName}
        titleAs="p"
      />

      {(saved || settled) && (
        <div className="mt-2">
          <FormNotice>
            {settled ? "Payment recorded. Balances are up to date." : "Saved. Balances are up to date."}
          </FormNotice>
        </div>
      )}

      <section className="mt-4 flex flex-col items-center text-center">
        <IconWell>
          <cat.icon size={20} strokeWidth={1.75} />
        </IconWell>
        <h1 className="text-title-md mt-3 font-semibold">{e.description}</h1>
        <HeroAmount minor={e.amount} currency={money.currency} className="mt-1" />
        <p className="text-body text-ink-2 mt-1">
          {cat.label} · {formatLongDay(e.date)}
        </p>
        {impact !== 0 && (
          <p className={cn("text-body mt-2 font-semibold", impact > 0 ? "text-owed" : "text-owe")}>
            {impact > 0 ? "You lent " : "You owe "}
            {formatMoney(Math.abs(impact), money.currency)} for this
          </p>
        )}
      </section>

      <Card className="mt-6 px-5 py-2">
        <div className="border-line flex items-center gap-3.5 border-b py-3">
          <Avatar name={name(e.paidBy)} size={40} />
          <div className="flex-1">
            <div className="text-body-lg font-medium">
              {e.paidBy === money.meId ? "You" : name(e.paidBy)} paid
            </div>
            {left(e.paidBy) && <div className="text-caption text-ink-2">left the group</div>}
          </div>
          <Amount minor={e.amount} currency={money.currency} className="text-body-lg font-semibold" />
        </div>
        <SectionHeader title={<span className="text-body text-ink-2 font-medium">Shared by</span>} />
        {e.splits.map((s) => (
          <div key={s.memberId} className="flex items-center gap-3.5 py-2.5">
            <Avatar name={name(s.memberId)} size={36} />
            <div className="min-w-0 flex-1">
              <div className="text-body truncate">
                {s.memberId === money.meId ? "You" : name(s.memberId)}
                {left(s.memberId) && <span className="text-ink-3"> (left)</span>}
              </div>
              {s.percentBp !== null && (
                <div className="text-caption text-ink-2">{formatPercent(s.percentBp)}</div>
              )}
            </div>
            <Amount minor={s.share} currency={money.currency} className="text-body" />
          </div>
        ))}
      </Card>

      {e.paidBy !== money.meId && (
        <Card className="mt-3 px-5 py-4">
          <p className="text-body">
            {between
              ? between.from === money.meId
                ? `Right now you owe ${name(e.paidBy)} ${formatMoney(between.amount, money.currency)} in this group.`
                : `Right now ${name(e.paidBy)} owes you ${formatMoney(between.amount, money.currency)} in this group.`
              : `You and ${name(e.paidBy)} are settled up in this group.`}
          </p>
          {between && !left(e.paidBy) && (
            <ButtonLink
              href={settleHref(money.groupId, between.from, between.to, `/expenses/${e.id}`)}
              variant="secondary"
              full
              className="mt-3"
            >
              {between.from === money.meId ? "Settle up" : "Mark as paid"}
            </ButtonLink>
          )}
        </Card>
      )}

      {e.notes && (
        <Card className="mt-3 px-5 py-4">
          <div className="text-caption text-ink-2">Notes</div>
          <p className="text-body mt-0.5 whitespace-pre-wrap">{e.notes}</p>
        </Card>
      )}

      <p className="text-caption text-ink-3 mt-5 text-center">Added by {mine ? "you" : name(e.createdBy)}</p>

      {mine && (
        <section className="mt-5 flex flex-col gap-3">
          {involvesLeft ? (
            <p className="text-caption text-ink-2 text-center">
              Someone on this expense has left the group, so it can&apos;t be changed anymore.
            </p>
          ) : (
            <>
              <ButtonLink
                href={`/expenses/${e.id}/edit`}
                size="lg"
                full
                icon={<Pencil size={18} aria-hidden="true" />}
              >
                Edit expense
              </ButtonLink>
              <DeleteExpenseButton
                id={e.id}
                groupId={money.groupId}
                currency={money.currency}
                description={e.description}
                effect={deleteEffect}
              />
            </>
          )}
        </section>
      )}
    </>
  );
}
