"use client";

import { useSyncExternalStore } from "react";

/** Today's date on this device (YYYY-MM-DD). Empty during server rendering, so no time-zone guesswork. */
export function useToday(): string {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },
    () => "",
  );
}
