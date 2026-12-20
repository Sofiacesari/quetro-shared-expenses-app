import { redirect } from "next/navigation";

// The real Home dashboard arrives with balances (Phase 5); until then, start at Groups.
// The design preview of Home lives at /preview/home.
export default function Home() {
  redirect("/groups");
}
