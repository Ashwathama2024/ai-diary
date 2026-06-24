import type { AppSettings } from "@/types";

export type ThemeId = "gold" | "aurora" | "violet" | "ember";

export interface ThemePreset {
  id: ThemeId;
  name: string;
  description: string;
  /** Primary highlight / selection color. */
  accent: string;
  /** Metallic dark background gradient (top → mid → bottom). */
  bg: [string, string, string];
  /** Soft sheen color layered into the metallic background. */
  glow: string;
}

export const THEMES: ThemePreset[] = [
  { id: "gold",   name: "Midnight Gold",   description: "Black & warm yellow", accent: "#FACC15", bg: ["#1B1B20", "#070708", "#0F0F14"], glow: "#FACC15" },
  { id: "aurora", name: "Graphite Aurora", description: "Steel & mint",        accent: "#34D399", bg: ["#141A1B", "#060708", "#0B1113"], glow: "#34D399" },
  { id: "violet", name: "Obsidian Violet", description: "Ink & violet",        accent: "#A78BFA", bg: ["#191622", "#070608", "#110E18"], glow: "#A78BFA" },
  { id: "ember",  name: "Steel Ember",     description: "Charcoal & ember",    accent: "#FB923C", bg: ["#1C1714", "#080706", "#130E0B"], glow: "#FB923C" },
];

export const DEFAULT_THEME_ID: ThemeId = "gold";

export function getTheme(settings: Pick<AppSettings, "themeId">): ThemePreset {
  return THEMES.find((t) => t.id === settings.themeId) ?? THEMES[0];
}

/** Vibrant, semantic gradients — each action button gets its own colorway. */
export const BUTTON_GRADIENTS = {
  note: ["#6366F1", "#8B5CF6"] as [string, string],     // indigo → violet
  task: ["#0EA5E9", "#22D3EE"] as [string, string],     // sky → cyan
  ai: ["#F59E0B", "#FACC15"] as [string, string],       // amber → gold
  voice: ["#EC4899", "#F472B6"] as [string, string],    // pink
  positive: ["#10B981", "#34D399"] as [string, string], // emerald
  danger: ["#EF4444", "#F87171"] as [string, string],   // red
  neutral: ["#3F3F46", "#52525B"] as [string, string],  // graphite
};
export type ButtonColorway = keyof typeof BUTTON_GRADIENTS;
