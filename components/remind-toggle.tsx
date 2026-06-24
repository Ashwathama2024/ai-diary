import React from "react";
import { Text, TouchableOpacity } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

import { useColors } from "@/hooks/use-colors";
import { contrastText } from "@/lib/category-colors";

type RemindToggleProps = {
  active: boolean;
  onToggle: () => void;
  accent: string;
  size?: "sm" | "md";
  showLabel?: boolean;
};

/**
 * Distinctive "Remind me" pin. When active it glows in the accent with a filled
 * alarm; tapping pins/unpins the note or task to the Reminders board.
 */
export function RemindToggle({ active, onToggle, accent, size = "md", showLabel = false }: RemindToggleProps) {
  const colors = useColors();
  const dim = size === "sm" ? 30 : 38;
  const iconSize = size === "sm" ? 16 : 18;
  const fg = active ? contrastText(accent) : colors.muted;

  return (
    <TouchableOpacity
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={active ? "Remove from reminders" : "Remind me"}
      activeOpacity={0.8}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        height: dim,
        width: showLabel ? undefined : dim,
        paddingHorizontal: showLabel ? 12 : 0,
        borderRadius: dim / 2,
        backgroundColor: active ? accent : colors.surface,
        borderWidth: 1,
        borderColor: active ? accent : colors.border,
      }}
    >
      <MaterialIcons name={active ? "alarm-on" : "add-alarm"} size={iconSize} color={fg} />
      {showLabel ? (
        <Text style={{ fontSize: 12, fontWeight: "700", color: active ? contrastText(accent) : colors.foreground }}>
          {active ? "Reminding" : "Remind me"}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}
