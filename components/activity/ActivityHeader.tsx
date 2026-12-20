import Link from "next/link";
import { cn } from "@/lib/cn";

/** Activity tab title + History / Insights switch (PRODUCT_SPEC §4.1). */
export function ActivityHeader({ active }: { active: "history" | "insights" }) {
  const seg = (key: "history" | "insights", href: string, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={cn(
        "text-body flex h-10 flex-1 items-center justify-center rounded-full font-semibold transition-colors",
        active === key ? "bg-inverse text-white" : "text-ink-2 hover:text-ink",
      )}
    >
      {label}
    </Link>
  );
  return (
    <>
      <header className="pt-6">
        <h1 className="text-title-lg font-semibold">Activity</h1>
      </header>
      <nav aria-label="Activity sections" className="bg-sunken mt-4 flex gap-1 rounded-full p-1">
        {seg("history", "/activity", "History")}
        {seg("insights", "/activity/insights", "Insights")}
      </nav>
    </>
  );
}
