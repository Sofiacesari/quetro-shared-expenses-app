import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ExpenseForm } from "@/components/expenses/ExpenseForm";
import { FormSkeleton } from "@/components/expenses/FormSkeleton";
import { getGroupMoney, groupOfExpense } from "@/lib/expenses/queries";

export const metadata: Metadata = { title: "Edit expense" };

export default function EditExpensePage({ params }: PageProps<"/expenses/[id]/edit">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <EditExpense params={params} />
    </Suspense>
  );
}

async function EditExpense({ params }: Pick<PageProps<"/expenses/[id]/edit">, "params">) {
  const { id } = await params;
  const groupId = await groupOfExpense(id);
  const money = groupId ? await getGroupMoney(groupId) : null;
  const expense = money?.expenses.find((e) => e.id === id);
  if (!money || !expense) notFound();
  // Only the person who added it can edit (D6); the database enforces this too.
  if (expense.createdBy !== money.meId) redirect(`/expenses/${id}`);
  return (
    <ExpenseForm
      groupId={money.groupId}
      groupName={money.groupName}
      currency={money.currency}
      meId={money.meId}
      members={money.members}
      ledger={money.ledger}
      initial={{
        id: expense.id,
        updatedAt: expense.updatedAt,
        description: expense.description,
        amount: expense.amount,
        date: expense.date,
        category: expense.category,
        paidBy: expense.paidBy,
        method: expense.method,
        splits: expense.splits,
        notes: expense.notes ?? "",
      }}
    />
  );
}
