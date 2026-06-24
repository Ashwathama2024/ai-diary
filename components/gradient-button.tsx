import React from "react";
import { Platform, Pressable, Text, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Haptics from "expo-haptics";

import { BUTTON_GRADIENTS, type ButtonColorway } from "@/lib/themes";
import { contrastText } from "@/lib/category-colors";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type GradientButtonProps = {
  colorway: ButtonColorway;
  label?: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Pill vs square radius. */
  radius?: number;
  size?: "sm" | "md" | "lg";
  haptic?: boolean;
  accessibilityLabel?: string;
};

const PAD = { sm: { v: 8, h: 12, f: 13, i: 16 }, md: { v: 13, h: 16, f: 14, i: 18 }, lg: { v: 16, h: 20, f: 15, i: 20 } };

/** A vibrant gradient button — each action gets its own colorway. */
export function GradientButton({
  colorway,
  label,
  icon,
  onPress,
  style,
  radius = 16,
  size = "md",
  haptic = true,
  accessibilityLabel,
}: GradientButtonProps) {
  const reduced = useReducedMotion();
  const colors = BUTTON_GRADIENTS[colorway];
  const fg = contrastText(colors[0]);
  const p = PAD[size];
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    if (haptic && Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.();
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={() => { if (!reduced) scale.value = withTiming(0.96, { duration: 90 }); }}
      onPressOut={() => { if (!reduced) scale.value = withTiming(1, { duration: 130 }); }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[{ borderRadius: radius, overflow: "hidden" }, animatedStyle, style]}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          paddingVertical: p.v,
          paddingHorizontal: p.h,
          borderRadius: radius,
        }}
      >
        {icon ? <MaterialIcons name={icon} size={p.i} color={fg} /> : null}
        {label ? <Text style={{ fontSize: p.f, fontWeight: "700", color: fg }}>{label}</Text> : null}
      </LinearGradient>
    </AnimatedPressable>
  );
}
