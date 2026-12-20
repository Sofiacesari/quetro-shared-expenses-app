import type { Metadata } from "next";
import { AddExpensePreview } from "./AddExpensePreview";

export const metadata: Metadata = { title: "Add expense (preview)" };

export default function Page() {
  return <AddExpensePreview />;
}
