import React from "react";
import {
  type GestureResponderEvent,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type AnimatedPressProps = Omit<PressableProps, "style"> & {
  children: React.ReactNode;
  scaleTo?: number;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Lightweight scale-on-press wrapper for list rows / chips — cheaper than the
 * magnetic button. Degrades to opacity feedback under reduced motion.
 */
export function AnimatedPress({
  children,
  scaleTo = 0.97,
  haptic = false,
  style,
  onPress,
  ...rest
}: AnimatedPressProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = (e: GestureResponderEvent) => {
    if (haptic && Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress?.(e);
  };

  if (reduced) {
    return (
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [style, { opacity: pressed ? 0.7 : 1 }]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <AnimatedPressable
      onPressIn={() => {
        scale.value = withTiming(scaleTo, { duration: 90 });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 130 });
      }}
      onPress={handlePress}
      style={[style, animatedStyle]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
