import type { ReactNode } from "react";
import { OfflineBanner } from "@/components/pwa/OfflineBanner";
import { TabBar } from "./TabBar";

/** A signed-in screen: content column + bottom tabs. */
export function AppScreen({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto w-full max-w-md flex-1 px-5 pb-12">{children}</main>
      <OfflineBanner />
      <TabBar active={tab} />
    </div>
  );
}
