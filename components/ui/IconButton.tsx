import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** 40px circle (44px touch area). `tone="brand"` = orange circle, e.g. the balance card arrow. */
export function IconButton({
  label,
  tone = "plain",
  className,
  children,
  ...props
}: { label: string; tone?: "plain" | "surface" | "brand" } & ComponentProps<"button">) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-transform duration-150 active:scale-95",
        "after:absolute after:-inset-0.5 after:content-['']",
        tone === "plain" && "text-ink hover:bg-sunken",
        tone === "surface" && "border-line bg-surface text-ink hover:bg-sunken border",
        tone === "brand" && "bg-action hover:bg-action-hover text-white",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
