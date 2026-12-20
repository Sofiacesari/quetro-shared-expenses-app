import { cn } from "@/lib/cn";

/** Loading placeholder block (no spinners — PRODUCT_SPEC §4.4). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("rounded-field bg-sunken animate-pulse", className)} />;
}
