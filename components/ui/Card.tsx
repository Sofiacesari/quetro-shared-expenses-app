import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Off-white card on the ivory canvas, 24px corners, barely-there shadow. */
export function Card({ className, glow, ...props }: ComponentProps<"div"> & { glow?: boolean }) {
  return (
    <div
      className={cn("rounded-card bg-surface shadow-card p-5", glow && "glow-card", className)}
      {...props}
    />
  );
}
