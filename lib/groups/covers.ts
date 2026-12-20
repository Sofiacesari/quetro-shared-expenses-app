import {
  Briefcase,
  Heart,
  House,
  Mountain,
  PartyPopper,
  Plane,
  Sun,
  TreePalm,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

/** Group types (PRODUCT_SPEC §3.2). Keys match the database check constraint. */
export const GROUP_TYPES = [
  { key: "couple", label: "Couple" },
  { key: "friends", label: "Friends" },
  { key: "trip", label: "Trip" },
  { key: "apartment", label: "Apartment" },
  { key: "holidays", label: "Holidays" },
  { key: "other", label: "Other" },
] as const;
export type GroupType = (typeof GROUP_TYPES)[number]["key"];

/**
 * Curated covers: an icon on a warm tint from the palette (DESIGN_SYSTEM: no photos in v1).
 * Stored in groups.cover by key.
 */
export const COVERS = [
  { key: "heart", icon: Heart, bg: "#F6D9C9", fg: "#A63B0B" },
  { key: "friends", icon: Users, bg: "#ECE4DB", fg: "#25231D" },
  { key: "plane", icon: Plane, bg: "#DCE6DE", fg: "#3F6B4A" },
  { key: "mountain", icon: Mountain, bg: "#E4E0D6", fg: "#4A463D" },
  { key: "beach", icon: TreePalm, bg: "#F3E3C6", fg: "#8A5A12" },
  { key: "sun", icon: Sun, bg: "#F8E2C4", fg: "#C9480B" },
  { key: "home", icon: House, bg: "#E9DDD0", fg: "#6B4A2F" },
  { key: "dinner", icon: UtensilsCrossed, bg: "#F1D5CB", fg: "#9B3214" },
  { key: "party", icon: PartyPopper, bg: "#F5DCD0", fg: "#C9480B" },
  { key: "work", icon: Briefcase, bg: "#E2E2DC", fg: "#25231D" },
] as const satisfies ReadonlyArray<{ key: string; icon: LucideIcon; bg: string; fg: string }>;
export type CoverKey = (typeof COVERS)[number]["key"];

const DEFAULT_COVER: Record<GroupType, CoverKey> = {
  couple: "heart",
  friends: "friends",
  trip: "plane",
  apartment: "home",
  holidays: "beach",
  other: "party",
};

export function coverFor(cover: string | null, type: string) {
  const key = (cover ?? DEFAULT_COVER[type as GroupType] ?? "friends") as CoverKey;
  return COVERS.find((c) => c.key === key) ?? COVERS[1];
}

export const defaultCover = (type: GroupType): CoverKey => DEFAULT_COVER[type];
