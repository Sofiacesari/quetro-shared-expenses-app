"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Pill track; the selected option is a charcoal pill (moodboard "Equal / Custom"). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: Array<{ value: T; label: string; icon?: ReactNode }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("bg-sunken flex gap-1 rounded-full p-1", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "text-body flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full font-semibold transition-colors duration-150",
              active ? "bg-inverse text-white" : "text-ink-2 hover:text-ink",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
