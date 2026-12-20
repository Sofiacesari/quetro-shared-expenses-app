import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

/** A row of filter chips that scrolls sideways on small screens. */
export function Chips({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      className="-mx-5 mt-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-5 pb-1 [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </nav>
  );
}

/** One filter chip: a link, charcoal when selected. */
export function Chip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "text-body flex h-9 shrink-0 items-center rounded-full px-4 font-medium whitespace-nowrap transition-colors",
        active ? "bg-inverse text-white" : "border-line-strong text-ink hover:bg-sunken border",
      )}
    >
      {children}
    </Link>
  );
}
