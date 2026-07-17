import React from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

import { MagneticPressable } from "@/components/magnetic-pressable";
import { useColors } from "@/hooks/use-colors";
import { useAppContext } from "@/lib/app-context";
import { contrastText } from "@/lib/category-colors";

type AccentActionButtonProps = {
  /** Omit for an icon-only button — pass accessibilityLabel instead. */
  label?: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  /**
   * "primary" fills with the accent; "secondary" is an accent-tinted ghost.
   * Peer actions are told apart by icon and label — never by hue alone — so the
   * whole pair stays on the single theme accent.
   */
  variant?: "primary" | "secondary";
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/**
 * Primary dashboard CTA, derived entirely from the active theme accent so it
 * follows Midnight Gold / Graphite Aurora / Obsidian Violet / Steel Ember
 * instead of hardcoding a hue.
 */
export function AccentActionButton({
  label,
  icon,
  onPress,
  variant = "primary",
  style,
  accessibilityLabel,
}: AccentActionButtonProps) {
  const colors = useColors();
  const { settings } = useAppContext();
  const accent = settings.accentColor || colors.primary;
  const isPrimary = variant === "primary";
  const iconOnly = !label;

  const fg = isPrimary ? contrastText(accent) : accent;

  return (
    <MagneticPressable
      onPress={onPress}
      strength={8}
      scaleTo={0.97}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        {
          borderRadius: 18,
          // Filled accent reads as the primary act; the ghost sits back without
          // introducing a second colour.
          backgroundColor: isPrimary ? accent : accent + "14",
          borderWidth: 1,
          borderColor: isPrimary ? accent : accent + "59",
          // Minimal glow — enough to lift off OLED black, not a halo.
          shadowColor: accent,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isPrimary ? 0.3 : 0.12,
          shadowRadius: 12,
          elevation: isPrimary ? 6 : 2,
        },
        style,
      ]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: iconOnly ? 0 : 8,
          // Padding alone sizes the button: icon-only lands at 20+14*2 = 48px,
          // labelled at 20+16*2 = 52px. Both clear the 44px minimum touch target.
          paddingVertical: iconOnly ? 14 : 16,
          paddingHorizontal: iconOnly ? 14 : 18,
        }}
      >
        <MaterialIcons name={icon} size={20} color={fg} />
        {label ? (
          <Text style={{ fontSize: 15, fontWeight: "700", color: fg }} numberOfLines={1}>
            {label}
          </Text>
        ) : null}
      </View>
    </MagneticPressable>
  );
}
