"use client";

import { useOffline } from "next/offline";
import { WifiOff } from "lucide-react";

/**
 * A strip above the tab bar while the connection is gone. Anything you were doing (opening a
 * screen, saving an expense) waits and carries on by itself when the connection is back.
 */
export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div
      role="status"
      className="bg-inverse text-caption sticky bottom-16 z-30 mx-auto flex w-full max-w-md items-center gap-2 px-5 py-2.5 text-white"
    >
      <WifiOff size={16} aria-hidden="true" />
      You&apos;re offline. Quetro will carry on when you&apos;re back.
    </div>
  );
}
