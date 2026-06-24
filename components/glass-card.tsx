import React from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import { BlurView } from "expo-blur";

type GlassCardProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Subtle color overlay (e.g. a category color at low alpha). */
  tint?: string;
  /** Border color; defaults to a faint white edge for the frosted look. */
  borderColor?: string;
  intensity?: number;
  radius?: number;
};

/**
 * Frosted glassmorphism panel. Blurs the metallic background behind it and adds
 * a faint white edge + optional color tint. Use for placards/cards.
 */
export function GlassCard({
  children,
  style,
  tint,
  borderColor,
  intensity = 24,
  radius = 18,
}: GlassCardProps) {
  return (
    <BlurView
      intensity={intensity}
      tint="dark"
      style={[
        {
          overflow: "hidden",
          borderRadius: radius,
          borderWidth: 1,
          borderColor: borderColor ?? "rgba(255,255,255,0.10)",
          backgroundColor: tint ?? "rgba(255,255,255,0.045)",
        },
        style,
      ]}
    >
      {children}
    </BlurView>
  );
}
