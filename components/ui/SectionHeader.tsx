import type { ReactNode } from "react";

export function SectionHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center justify-between">
      <h2 className="text-title-sm font-semibold">{title}</h2>
      {action}
    </div>
  );
}
