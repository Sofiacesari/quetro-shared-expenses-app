import Link from "next/link";
import { ChartColumn, House, User, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type Tab = { key: string; label: string; icon: LucideIcon; href?: string };

const TABS: Tab[] = [
  { key: "home", label: "Home", icon: House, href: "/" },
  { key: "groups", label: "Groups", icon: Users, href: "/groups" },
  { key: "activity", label: "Activity", icon: ChartColumn, href: "/activity" },
  { key: "profile", label: "Profile", icon: User, href: "/account" },
];

/**
 * Bottom navigation (4 tabs, moodboard). Tabs without an `href` aren't built yet
 * yet and render as inert items.
 */
export function TabBar({ active }: { active: string }) {
  return (
    <nav
      aria-label="Main"
      className="border-line bg-surface/95 sticky bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-4">
        {TABS.map(({ key, label, icon: Icon, href }) => {
          const isActive = key === active;
          const content = (
            <>
              <Icon
                size={22}
                strokeWidth={1.75}
                aria-hidden="true"
                className={isActive ? "text-brand" : undefined}
              />
              <span className={cn("text-micro font-medium", isActive && "text-orange-700")}>{label}</span>
            </>
          );
          const cls = cn(
            "flex h-full flex-col items-center justify-center gap-1",
            isActive ? "font-semibold" : "text-ink-2",
          );
          return (
            <li key={key}>
              {href ? (
                <Link href={href} className={cls} aria-current={isActive ? "page" : undefined}>
                  {content}
                </Link>
              ) : (
                <span className={cn(cls, "opacity-60")} title="Coming in a later phase">
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
