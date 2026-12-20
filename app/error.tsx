"use client";

import { useEffect } from "react";
import { DuckMark } from "@/components/brand/DuckMark";
import { Button, ButtonLink } from "@/components/ui/Button";

/**
 * Shown when a screen fails to load (usually no connection, or the database didn't answer).
 * Nothing is lost: whatever was saved is saved. "Try again" re-renders the screen.
 */
export default function ErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-3 px-5 text-center">
      <DuckMark size={56} />
      <h1 className="text-title-md mt-2 font-semibold">Something went wrong</h1>
      <p className="text-body text-ink-2">
        This screen couldn&apos;t load. Check your connection and try again — anything you already saved is
        safe.
      </p>
      <div className="mt-3 flex w-full flex-col gap-2.5">
        <Button full onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/" variant="secondary" full>
          Go to Home
        </ButtonLink>
      </div>
    </main>
  );
}
