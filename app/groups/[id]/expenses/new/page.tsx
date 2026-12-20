import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/expenses/ExpenseForm";
import { FormSkeleton } from "@/components/expenses/FormSkeleton";
import { getGroupMoney } from "@/lib/expenses/queries";

export const metadata: Metadata = { title: "Add expense" };

export default function NewExpensePage({ params }: PageProps<"/groups/[id]/expenses/new">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <NewExpense params={params} />
    </Suspense>
  );
}

async function NewExpense({ params }: Pick<PageProps<"/groups/[id]/expenses/new">, "params">) {
  const { id } = await params;
  const money = await getGroupMoney(id);
  if (!money) notFound();
  return (
    <ExpenseForm
      groupId={money.groupId}
      groupName={money.groupName}
      currency={money.currency}
      meId={money.meId}
      members={money.members}
      ledger={money.ledger}
    />
  );
}
