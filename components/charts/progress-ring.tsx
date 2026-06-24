import React from "react";
import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

type ProgressRingProps = {
  /** 0..1 */
  progress: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  trackColor: string;
  textColor: string;
  label: string;
  sublabel?: string;
};

/** Lightweight SVG progress ring for the dashboard hero (no chart library). */
export function ProgressRing({
  progress,
  size = 124,
  strokeWidth = 10,
  color,
  trackColor,
  textColor,
  label,
  sublabel,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const dashoffset = circumference * (1 - clamped);
  const center = size / 2;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <View style={{ alignItems: "center" }}>
        <Text style={{ fontSize: size * 0.26, fontWeight: "800", color: textColor }}>{label}</Text>
        {sublabel ? (
          <Text style={{ fontSize: 11, color: textColor, opacity: 0.6, marginTop: 2 }}>{sublabel}</Text>
        ) : null}
      </View>
    </View>
  );
}
