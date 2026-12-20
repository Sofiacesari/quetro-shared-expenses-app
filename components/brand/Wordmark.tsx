import { cn } from "@/lib/cn";
import { DuckMark } from "./DuckMark";

/** "quetro." — lowercase, extra-bold, tight tracking, optional duck beside it. */
export function Wordmark({
  size = "md",
  withDuck = false,
  className,
}: {
  size?: "sm" | "md" | "lg";
  withDuck?: boolean;
  className?: string;
}) {
  const text = { sm: "text-[1.375rem]", md: "text-[2rem]", lg: "text-[3.5rem]" }[size];
  const duck = { sm: 26, md: 38, lg: 68 }[size];
  return (
    <span className={cn("text-ink inline-flex items-center gap-2", className)}>
      <span className={cn(text, "leading-none font-extrabold tracking-[-0.045em]")}>quetro.</span>
      {withDuck && <DuckMark size={duck} />}
    </span>
  );
}
