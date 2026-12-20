import {
  CircleEllipsis,
  HeartPulse,
  House,
  Car,
  Plane,
  ShoppingBag,
  ShoppingBasket,
  Ticket,
  Utensils,
  type LucideIcon,
} from "lucide-react";

/** The fixed v1 categories (PRODUCT_SPEC §3.6). Keys match the database check constraint. */
export const CATEGORIES = [
  { key: "food", label: "Food & restaurants", short: "Food", icon: Utensils },
  { key: "groceries", label: "Groceries", short: "Groceries", icon: ShoppingBasket },
  { key: "transport", label: "Transport", short: "Transport", icon: Car },
  { key: "travel", label: "Travel", short: "Travel", icon: Plane },
  { key: "home", label: "Home", short: "Home", icon: House },
  { key: "entertainment", label: "Entertainment", short: "Fun", icon: Ticket },
  { key: "shopping", label: "Shopping", short: "Shopping", icon: ShoppingBag },
  { key: "health", label: "Health", short: "Health", icon: HeartPulse },
  { key: "other", label: "Other", short: "Other", icon: CircleEllipsis },
] as const satisfies ReadonlyArray<{ key: string; label: string; short: string; icon: LucideIcon }>;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];

export function category(key: CategoryKey) {
  return CATEGORIES.find((c) => c.key === key)!;
}
