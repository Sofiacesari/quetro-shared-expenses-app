import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

/**
 * Initials avatar (photos come later). Selected = orange ring + check badge, as on the
 * moodboard's participant picker; `dimmed` = not selected.
 */
export function Avatar({
  name,
  size = 40,
  selected,
  dimmed,
  className,
}: {
  name: string;
  size?: number;
  selected?: boolean;
  dimmed?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn("relative inline-flex shrink-0 transition-opacity", dimmed && "opacity-55", className)}
      style={{ width: size, height: size }}
    >
      <span
        className={cn(
          "bg-sand-200 flex size-full items-center justify-center rounded-full font-semibold text-neutral-800",
          selected && "ring-brand ring-offset-surface ring-2 ring-offset-2",
        )}
        style={{ fontSize: Math.round(size * 0.36) }}
        aria-hidden="true"
      >
        {initials(name)}
      </span>
      {selected && (
        <span className="border-surface bg-brand absolute -right-0.5 -bottom-0.5 flex size-[18px] items-center justify-center rounded-full border-2 text-white">
          <Check size={10} strokeWidth={3.5} />
        </span>
      )}
    </span>
  );
}
