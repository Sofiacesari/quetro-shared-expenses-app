import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * The moodboard's list pattern: round icon well · title + caption · amount + caption.
 * Rows inside a <ListGroup> get hairline dividers inset from the left.
 */
export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  trailingCaption,
  muted,
  className,
}: {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  trailingCaption?: ReactNode;
  muted?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-16 items-center gap-3.5 py-2.5", muted && "opacity-50", className)}>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="text-body-lg text-ink truncate font-medium">{title}</div>
        {subtitle && <div className="text-caption text-ink-2 truncate">{subtitle}</div>}
      </div>
      {(trailing || trailingCaption) && (
        <div className="shrink-0 text-right">
          {trailing && <div className="tabular text-body-lg text-ink font-medium">{trailing}</div>}
          {trailingCaption && <div className="text-caption text-ink-2">{trailingCaption}</div>}
        </div>
      )}
    </div>
  );
}

export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "[&>*+*]:before:bg-line [&>*+*]:relative [&>*+*]:before:absolute [&>*+*]:before:top-0 [&>*+*]:before:right-0 [&>*+*]:before:left-[58px] [&>*+*]:before:h-px [&>*+*]:before:content-['']",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** 44px circular icon well (neutral), e.g. a category icon. */
export function IconWell({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "owed" }) {
  return (
    <span
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-full",
        tone === "neutral" && "bg-sunken text-ink",
        tone === "owed" && "bg-owed-soft text-green-700",
      )}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}
