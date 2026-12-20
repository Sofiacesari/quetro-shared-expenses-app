"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Share, X } from "lucide-react";
import { DuckMark } from "@/components/brand/DuckMark";
import { Button } from "@/components/ui/Button";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const KEY = "quetro-install-hint-dismissed";
const noop = () => () => {};

/** Where the hint can show: not already installed, and not dismissed before. Client only. */
function useEligible(): "ios" | "other" | null {
  return useSyncExternalStore(
    noop,
    () => {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (standalone || localStorage.getItem(KEY)) return null;
      return /iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "other";
    },
    () => null,
  );
}

/**
 * "Add Quetro to your home screen" card on Home. Android/desktop Chrome: an Install button
 * (the browser's own prompt). iPhone: the Share → Add to Home Screen steps, since Safari has no
 * prompt. Hidden once installed or dismissed.
 */
export function InstallHint() {
  const eligible = useEligible();
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (hidden || !eligible || (eligible === "other" && !prompt)) return null;
  const dismiss = () => {
    localStorage.setItem(KEY, "1");
    setHidden(true);
  };

  return (
    <aside
      className="bg-surface shadow-card rounded-card relative mt-6 flex gap-4 p-4 pr-10"
      aria-label="Install Quetro"
    >
      <span className="bg-canvas flex size-12 shrink-0 items-center justify-center rounded-[28%]">
        <DuckMark size={34} />
      </span>
      <div className="min-w-0">
        <p className="text-body font-semibold">Add Quetro to your home screen</p>
        {eligible === "ios" ? (
          <p className="text-caption text-ink-2 mt-0.5">
            Tap <Share size={14} className="inline align-[-2px]" aria-label="Share" /> in Safari, then “Add to
            Home Screen”. It opens like an app.
          </p>
        ) : (
          <>
            <p className="text-caption text-ink-2 mt-0.5">It opens like an app, full screen.</p>
            <Button
              size="md"
              className="mt-2.5"
              onClick={async () => {
                await prompt!.prompt();
                await prompt!.userChoice;
                dismiss();
              }}
            >
              Install
            </Button>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="text-ink-2 hover:bg-sunken absolute top-2 right-2 flex size-9 items-center justify-center rounded-full"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </aside>
  );
}
