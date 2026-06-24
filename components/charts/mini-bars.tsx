import React from "react";
import { Text, View } from "react-native";

type MiniBarsDatum = { label: string; value: number };

type MiniBarsProps = {
  data: MiniBarsDatum[];
  /** Color for the largest bar (the rest use mutedColor). */
  accent: string;
  trackColor: string;
  labelColor: string;
  mutedColor: string;
};

/** Greyscale horizontal bars with the top item highlighted in the yellow accent. */
export function MiniBars({ data, accent, trackColor, labelColor, mutedColor }: MiniBarsProps) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ gap: 8 }}>
      {data.map((d, i) => (
        <View key={d.label} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            style={{ width: 72, fontSize: 11, color: labelColor, textTransform: "capitalize" }}
            numberOfLines={1}
          >
            {d.label}
          </Text>
          <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: trackColor, overflow: "hidden" }}>
            <View
              style={{
                width: `${(d.value / max) * 100}%`,
                height: "100%",
                borderRadius: 4,
                backgroundColor: i === 0 ? accent : mutedColor,
              }}
            />
          </View>
          <Text style={{ width: 24, textAlign: "right", fontSize: 11, color: mutedColor }}>{d.value}</Text>
        </View>
      ))}
    </View>
  );
}
