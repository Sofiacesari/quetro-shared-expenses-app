/** "2026-12-20" → "20 Dec" (or "20 Dec 2025" when not this year). Date-only, no time zones. */
export function formatDay(iso: string, now = new Date()): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(y !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

/** "2026-12-20" → "Sunday, 20 December 2026". */
export function formatLongDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Quetro's friends are in Argentina: times of day (joins, renames) are shown in this zone. */
export const APP_TIME_ZONE = "America/Argentina/Buenos_Aires";

/** A timestamp's calendar day in APP_TIME_ZONE, as "YYYY-MM-DD". */
export function dayOf(timestamp: string | Date): string {
  return new Date(timestamp).toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });
}

/** "Today", "Yesterday", or "Friday, 18 December" (with the year when it isn't this year). */
export function dayHeading(iso: string, now = new Date()): string {
  const today = dayOf(now);
  const yesterday = dayOf(new Date(now.getTime() - 86_400_000));
  if (iso === today) return "Today";
  if (iso === yesterday) return "Yesterday";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(y !== Number(today.slice(0, 4)) ? { year: "numeric" } : {}),
  });
}

/** "21:05" in APP_TIME_ZONE. */
export function timeOf(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString("en-GB", {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}
