import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Sunken box with an info icon, e.g. "Each person will owe $ 420". */
export function InfoBox({
  label,
  value,
  tone = "neutral",
  className,
}: {
  label: ReactNode;
  value?: ReactNode;
  tone?: "neutral" | "danger" | "owed";
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "rounded-field bg-sunken flex items-start gap-3 px-4 py-3.5",
        tone === "danger" && "text-danger",
        tone === "owed" && "text-owed",
        className,
      )}
    >
      <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>
        <div className={cn("text-caption", tone === "neutral" && "text-ink-2")}>{label}</div>
        {value && <div className="tabular text-title-sm font-semibold">{value}</div>}
      </div>
    </div>
  );
}
