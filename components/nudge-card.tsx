import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Haptics from "expo-haptics";

import { GlassCard } from "@/components/glass-card";
import { useColors } from "@/hooks/use-colors";
import type { Nudge } from "@/types";

type NudgeCardProps = {
  nudge: Nudge;
  accent: string;
  onDismiss: (id: string) => void;
};

/** A single Pulse insight. Tap → opens the AI page primed to discuss it. */
export function NudgeCard({ nudge, accent, onDismiss }: NudgeCardProps) {
  const router = useRouter();
  const colors = useColors();
  const isAi = nudge.source === "ai";
  const hue = isAi ? accent : colors.muted;

  const open = () => {
    Haptics.selectionAsync().catch(() => {});
    router.push({
      pathname: "/(tabs)/ai-chat",
      params: {
        seed: nudge.starterPrompt,
        seedTitle: nudge.title,
        seedRefs: nudge.refIds.join(","),
        seedType: nudge.refType,
      },
    });
  };

  return (
    <GlassCard tint={hue + "12"} borderColor={hue + "33"} style={{ padding: 12 }}>
      <TouchableOpacity
        onPress={open}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`Discuss: ${nudge.title}`}
        style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: hue + "22",
          }}
        >
          <MaterialIcons name={nudge.icon as any} size={20} color={hue} />
        </View>

        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={{ flex: 1, fontSize: 14, fontWeight: "700", color: colors.foreground }} numberOfLines={1}>
              {nudge.title}
            </Text>
            {isAi ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                <MaterialIcons name="auto-awesome" size={10} color={accent} />
                <Text style={{ fontSize: 9, fontWeight: "700", color: accent }}>AI</Text>
              </View>
            ) : null}
          </View>
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }} numberOfLines={2}>
            {nudge.body}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3, marginTop: 6 }}>
            <MaterialIcons name="forum" size={12} color={accent} />
            <Text style={{ fontSize: 11, fontWeight: "600", color: accent }}>Discuss with Lumi</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => onDismiss(nudge.id)}
          hitSlop={10}
          accessibilityLabel="Dismiss"
          style={{ padding: 2, alignSelf: "flex-start" }}
        >
          <MaterialIcons name="close" size={16} color={colors.muted} />
        </TouchableOpacity>
      </TouchableOpacity>
    </GlassCard>
  );
}
