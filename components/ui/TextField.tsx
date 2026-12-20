import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Single-line field: sunken pill, optional leading icon, 16px+ text (no iOS zoom). */
export function TextField({
  icon,
  label,
  className,
  ...props
}: { icon?: ReactNode; label: string } & ComponentProps<"input">) {
  return (
    <label
      className={cn(
        "bg-sunken focus-within:ring-brand flex h-13 items-center gap-3 rounded-full px-5 focus-within:ring-2",
        className,
      )}
    >
      {icon && (
        <span className="text-ink" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="sr-only">{label}</span>
      <input
        className="text-body-lg text-ink placeholder:text-ink-3 h-full min-w-0 flex-1 bg-transparent outline-none"
        {...props}
      />
    </label>
  );
}

export function FieldLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between">
      <span className="text-body text-ink font-semibold">{children}</span>
      {action}
    </div>
  );
}
