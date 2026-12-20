import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { DuckMark } from "@/components/brand/DuckMark";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Offline" };

/** Shown by the service worker when a page can't be reached (no connection). Static. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-3 px-5 text-center">
      <DuckMark size={56} />
      <h1 className="text-title-md mt-2 flex items-center gap-2 font-semibold">
        <WifiOff size={22} aria-hidden="true" /> You&apos;re offline
      </h1>
      <p className="text-body text-ink-2">
        Quetro needs a connection to show balances, so they&apos;re never out of date. Connect to Wi-Fi or
        mobile data and try again.
      </p>
      <div className="mt-3 w-full">
        {/* A plain link (full page load), so it works even if the app's scripts couldn't load offline. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={buttonClasses({ full: true })}>
          Try again
        </a>
      </div>
    </main>
  );
}
