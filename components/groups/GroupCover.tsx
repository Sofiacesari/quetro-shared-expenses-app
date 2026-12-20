import { coverFor } from "@/lib/groups/covers";
import { cn } from "@/lib/cn";

/** Rounded tile with the group's cover icon on its tint. */
export function GroupCover({
  cover,
  type,
  size = 56,
  className,
}: {
  cover: string | null;
  type: string;
  size?: number;
  className?: string;
}) {
  const c = coverFor(cover, type);
  const Icon = c.icon;
  return (
    <span
      aria-hidden="true"
      className={cn("flex shrink-0 items-center justify-center rounded-[28%]", className)}
      style={{ width: size, height: size, background: c.bg, color: c.fg }}
    >
      <Icon size={Math.round(size * 0.44)} strokeWidth={1.75} />
    </span>
  );
}
