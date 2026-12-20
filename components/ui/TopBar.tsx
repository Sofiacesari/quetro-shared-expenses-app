import type { ReactNode } from "react";

/** Back/close · centred title · trailing action. Transparent over the canvas. */
export function TopBar({
  leading,
  title,
  trailing,
}: {
  leading?: ReactNode;
  title?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <header className="grid h-14 grid-cols-[48px_1fr_48px] items-center">
      <div className="justify-self-start">{leading}</div>
      <h1 className="text-title-sm truncate text-center font-semibold">{title}</h1>
      <div className="justify-self-end">{trailing}</div>
    </header>
  );
}
