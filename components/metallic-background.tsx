import React from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useAppContext } from "@/lib/app-context";
import { getTheme } from "@/lib/themes";

/**
 * Full-screen shiny metallic-dark backdrop driven by the active theme.
 * Layers: a diagonal base gradient, a subtle metallic sheen streak, and a
 * faint top highlight for depth. Sits behind all screen content.
 */
export function MetallicBackground() {
  const { settings } = useAppContext();
  const theme = getTheme(settings);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={theme.bg}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* metallic sheen streak */}
      <LinearGradient
        colors={["transparent", theme.glow + "12", "transparent"]}
        locations={[0.32, 0.5, 0.72]}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      {/* top highlight for sheen depth */}
      <LinearGradient
        colors={["rgba(255,255,255,0.05)", "transparent"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.45 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
