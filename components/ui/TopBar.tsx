import type { ReactNode } from "react";

/** Back/close · centred title · trailing action. Transparent over the canvas. */
export function TopBar({
  leading,
  title,
  trailing,
  titleAs = "h1",
}: {
  leading?: ReactNode;
  title?: ReactNode;
  trailing?: ReactNode;
  /** "p" when the page has its own main heading (one h1 per page). */
  titleAs?: "h1" | "p";
}) {
  const Title = title ? titleAs : "div";
  return (
    <header className="grid h-14 grid-cols-[48px_1fr_48px] items-center">
      <div className="justify-self-start">{leading}</div>
      <Title className="text-title-sm truncate text-center font-semibold">{title}</Title>
      <div className="justify-self-end">{trailing}</div>
    </header>
  );
}
