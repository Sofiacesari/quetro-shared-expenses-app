import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FormSkeleton } from "@/components/expenses/FormSkeleton";
import { SettleForm } from "@/components/settle/SettleForm";
import { getGroupMoney } from "@/lib/expenses/queries";

export const metadata: Metadata = { title: "Settle up" };

export default function SettlePage({ params, searchParams }: PageProps<"/groups/[id]/settle">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Settle params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Settle({ params, searchParams }: PageProps<"/groups/[id]/settle">) {
  const { id } = await params;
  const q = await searchParams;
  const money = await getGroupMoney(id);
  if (!money) notFound();
  const from = typeof q.from === "string" ? q.from : "";
  const to = typeof q.to === "string" ? q.to : "";
  if (!money.members.some((m) => m.id === from) || !money.members.some((m) => m.id === to)) notFound();
  const back = typeof q.back === "string" && q.back.startsWith("/") ? q.back : `/groups/${id}/balances`;
  return (
    <SettleForm
      groupId={money.groupId}
      groupName={money.groupName}
      currency={money.currency}
      meId={money.meId}
      names={Object.fromEntries(money.members.map((m) => [m.id, m.name]))}
      ledger={money.ledger}
      from={from}
      to={to}
      back={back}
    />
  );
}
