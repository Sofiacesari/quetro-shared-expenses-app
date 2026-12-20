import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** 72px square tile; selected = orange fill (moodboard "Food"). */
export function CategoryTile({
  icon: Icon,
  label,
  selected,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "rounded-field text-caption flex size-[4.5rem] shrink-0 flex-col items-center justify-center gap-1.5 border font-medium transition-colors duration-150",
        selected ? "border-action bg-action text-white" : "border-line bg-surface text-ink hover:bg-sunken",
      )}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      {label}
    </button>
  );
}
