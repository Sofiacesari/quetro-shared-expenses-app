import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { FormNotice } from "@/components/auth/FormBits";
import { HeroAmount } from "@/components/money/HeroAmount";
import { CancelSettlementButton } from "@/components/settle/CancelSettlementButton";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { TopBar } from "@/components/ui/TopBar";
import { formatLongDay } from "@/lib/dates";
import { getGroupMoney, groupOfSettlement } from "@/lib/expenses/queries";
import { formatMoney } from "@/lib/money/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Payment" };

export default function SettlementPage({ params, searchParams }: PageProps<"/settlements/[id]">) {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-16">
      <Suspense fallback={<Skeleton className="rounded-card mt-16 h-80" />}>
        <Settlement params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Settlement({ params, searchParams }: PageProps<"/settlements/[id]">) {
  const { id } = await params;
  const { cancelled, settled } = await searchParams;
  const groupId = await groupOfSettlement(id);
  const money = groupId ? await getGroupMoney(groupId) : null;
  const s = money?.settlements.find((x) => x.id === id);
  if (!money || !s) notFound();

  const member = (m: string) => money.members.find((x) => x.id === m);
  const name = (m: string) => member(m)?.name ?? "Someone";
  const shown = (m: string) => (m === money.meId ? "You" : name(m));
  const isCancelled = s.cancelledAt !== null;
  const bothActive = Boolean(member(s.from)?.active && member(s.to)?.active);
  const canCancel = !isCancelled && s.recordedBy === money.meId && bothActive;
  const title = `${shown(s.from)} paid ${s.to === money.meId ? "you" : name(s.to)}`;
  const summary = `${title} ${formatMoney(s.amount, money.currency)}`;

  return (
    <>
      <TopBar
        leading={
          <Link
            href={`/groups/${money.groupId}/balances`}
            aria-label={`Back to ${money.groupName} balances`}
            className="hover:bg-sunken flex size-10 items-center justify-center rounded-full"
          >
            <ChevronLeft size={24} aria-hidden="true" />
          </Link>
        }
        title="Payment"
      />

      {(cancelled || settled) && (
        <div className="mt-2">
          <FormNotice>
            {cancelled ? "Payment cancelled. Balances are up to date." : "Payment recorded."}
          </FormNotice>
        </div>
      )}

      <section className="flex flex-col items-center pt-4 text-center">
        <div className="flex items-center gap-3">
          <Avatar name={name(s.from)} size={52} />
          <ArrowRight size={22} className="text-ink-3" aria-hidden="true" />
          <Avatar name={name(s.to)} size={52} />
        </div>
        <p className="text-body-lg mt-4 font-medium">{title}</p>
        <HeroAmount
          minor={s.amount}
          currency={money.currency}
          className={cn("mt-1", isCancelled && "text-ink-3 line-through")}
        />
        <p className="text-body text-ink-2 mt-1">
          {formatLongDay(s.date)} · {money.groupName}
        </p>
        {isCancelled && (
          <span className="bg-sunken text-caption text-ink-2 mt-3 rounded-full px-3 py-1 font-medium">
            Cancelled by {shown(s.cancelledBy ?? "")}
          </span>
        )}
      </section>

      <Card className="mt-6 px-5 py-2">
        <Row label="Paid by" value={shown(s.from)} />
        <Row label="Received by" value={shown(s.to)} />
        <Row label="Recorded by" value={shown(s.recordedBy)} />
        {s.note && <Row label="Note" value={s.note} />}
      </Card>

      <p className="text-caption text-ink-3 mt-3 px-1">
        Payments are separate from expenses: editing an expense never changes a payment.
      </p>

      {canCancel && (
        <div className="mt-8">
          <CancelSettlementButton id={s.id} currency={money.currency} summary={summary} />
        </div>
      )}
      {!isCancelled && s.recordedBy === money.meId && !bothActive && (
        <p className="text-caption text-ink-3 mt-8 text-center">
          This payment can&apos;t be cancelled because someone in it left the group.
        </p>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-line flex items-baseline justify-between gap-4 border-b py-3 last:border-b-0">
      <span className="text-body text-ink-2">{label}</span>
      <span className="text-body text-right font-medium break-words">{value}</span>
    </div>
  );
}
