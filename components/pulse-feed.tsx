import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

import { NudgeCard } from "@/components/nudge-card";
import { useColors } from "@/hooks/use-colors";
import { usePulse } from "@/hooks/use-pulse";
import { useAppContext } from "@/lib/app-context";

type PulseFeedProps = {
  /** Max nudges to show (the feed itself sorts by priority). */
  limit?: number;
  /** Hide the "All clear" placeholder when empty (e.g. on the AI screen). */
  hideWhenEmpty?: boolean;
};

/** "Lumi noticed…" — the proactive Pulse feed of tappable insights. */
export function PulseFeed({ limit = 4, hideWhenEmpty = false }: PulseFeedProps) {
  const colors = useColors();
  const { settings } = useAppContext();
  const accent = settings.accentColor || colors.primary;
  const { nudges, aiLoading, hasKey, enabled, refresh, dismiss } = usePulse();

  if (!enabled) return null;
  if (hideWhenEmpty && nudges.length === 0 && !aiLoading) return null;

  const shown = nudges.slice(0, limit);

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <MaterialIcons name="graphic-eq" size={18} color={accent} />
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.foreground }}>Pulse</Text>
          <Text style={{ fontSize: 12, color: colors.muted }}>· what Lumi noticed</Text>
        </View>
        {hasKey ? (
          <TouchableOpacity
            onPress={refresh}
            disabled={aiLoading}
            accessibilityLabel="Refresh AI insights"
            style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 12, backgroundColor: accent + "1A" }}
          >
            {aiLoading ? (
              <ActivityIndicator size="small" color={accent} />
            ) : (
              <MaterialIcons name="auto-awesome" size={14} color={accent} />
            )}
            <Text style={{ fontSize: 11, fontWeight: "700", color: accent }}>
              {aiLoading ? "Thinking" : "Refresh"}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {shown.length > 0 ? (
        shown.map((n) => <NudgeCard key={n.id} nudge={n} accent={accent} onDismiss={dismiss} />)
      ) : (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            padding: 14,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.border,
            borderStyle: "dashed",
          }}
        >
          <MaterialIcons name="check-circle" size={18} color={colors.muted} />
          <Text style={{ flex: 1, fontSize: 12, color: colors.muted }}>
            All clear. Capture notes & tasks and Lumi will surface what needs attention.
          </Text>
        </View>
      )}
    </View>
  );
}
