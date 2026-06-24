import MaterialIcons from "@expo/vector-icons/MaterialIcons";

import type { CategoryType } from "@/types";

type MaterialIconName = keyof typeof MaterialIcons.glyphMap;
type PriorityType = "high" | "medium" | "low";

/**
 * Lumi design identity: OLED black + single yellow accent.
 * Categories are intentionally MONOCHROME — distinguished by their icon, not hue.
 * A muted greyscale ramp keeps cards calm on black (reduced cognitive load).
 * Yellow (the global accent / theme primary) is reserved for the active/selected
 * state by the screens themselves; it is NOT baked into these category colors.
 */
// Subtle, distinct per-category colors for placards (cards, left borders,
// icons, badges). Medium-bright so they read on the metallic-dark background
// without overpowering it. The yellow theme accent still marks active/selected.
export const CATEGORY_COLORS: Record<CategoryType, string> = {
  work: "#60A5FA",     // blue
  personal: "#F472B6", // pink
  ideas: "#FBBF24",    // amber
  health: "#34D399",   // emerald
  finance: "#A78BFA",  // violet
  learning: "#FB923C", // orange
  creative: "#22D3EE", // cyan
  archive: "#94A3B8",  // slate
};

export const CATEGORY_ICONS: Record<CategoryType, MaterialIconName> = {
  work: "work",
  personal: "person",
  ideas: "lightbulb",
  health: "favorite",
  finance: "account-balance-wallet",
  learning: "school",
  creative: "palette",
  archive: "inventory-2",
};

export const CATEGORY_EMOJI: Record<CategoryType, string> = {
  work: "💼",
  personal: "👤",
  ideas: "💡",
  health: "❤️",
  finance: "💰",
  learning: "📚",
  creative: "🎨",
  archive: "📦",
};

export const CATEGORY_META: Record<
  CategoryType,
  { color: string; icon: MaterialIconName; emoji: string }
> = (Object.keys(CATEGORY_COLORS) as CategoryType[]).reduce(
  (acc, cat) => {
    acc[cat] = {
      color: CATEGORY_COLORS[cat],
      icon: CATEGORY_ICONS[cat],
      emoji: CATEGORY_EMOJI[cat],
    };
    return acc;
  },
  {} as Record<CategoryType, { color: string; icon: MaterialIconName; emoji: string }>,
);

/**
 * Priority keeps meaningful signal: high = yellow (demands attention),
 * medium/low fade into greyscale. Destructive red stays out of priority.
 */
export const PRIORITY_COLORS: Record<PriorityType, string> = {
  high: "#FACC15",
  medium: "#A1A1AA",
  low: "#71717A",
};

export const PRIORITY_ICONS: Record<PriorityType, MaterialIconName> = {
  high: "local-fire-department",
  medium: "schedule",
  low: "eco",
};

export const PRIORITY_META: Record<
  PriorityType,
  { color: string; bg: string; icon: MaterialIconName; label: string; desc: string }
> = {
  high: { color: "#FACC15", bg: "#FACC1518", icon: "local-fire-department", label: "High", desc: "Urgent" },
  medium: { color: "#A1A1AA", bg: "#A1A1AA18", icon: "schedule", label: "Medium", desc: "Soon" },
  low: { color: "#71717A", bg: "#71717A18", icon: "eco", label: "Low", desc: "Later" },
};

/** Returns a category color, falling back to the supplied accent for unknown keys. */
export function categoryColor(category: string, fallback: string): string {
  return CATEGORY_COLORS[category as CategoryType] ?? fallback;
}

/** Returns a category icon name, falling back to a generic folder. */
export function categoryIcon(category: string): MaterialIconName {
  return CATEGORY_ICONS[category as CategoryType] ?? "folder";
}

/**
 * Returns black or white — whichever reads on top of `hex`. Used for text/icons
 * placed on the yellow accent (where white would fail contrast).
 */
export function contrastText(hex: string): string {
  const c = hex.replace("#", "");
  if (c.length < 6) return "#000000";
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#000000" : "#FFFFFF";
}
