import React, { useCallback } from "react";
import {
  Platform,
  Pressable,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

const SPRING = { damping: 14, stiffness: 220, mass: 0.5 };

type MagneticPressableProps = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Max px the content drifts toward the pointer/finger. */
  strength?: number;
  /** Scale applied while pressed. */
  scaleTo?: number;
  disabled?: boolean;
  haptic?: boolean;
  hitSlop?: number;
  accessibilityLabel?: string;
};

function clamp(value: number, max: number): number {
  "worklet";
  return Math.max(-max, Math.min(max, value));
}

/**
 * A button whose content is magnetically pulled toward the pointer (web hover)
 * or finger (native drag), springing back on release with a subtle press scale.
 * Falls back to a plain opacity Pressable under reduced-motion or when disabled.
 */
export function MagneticPressable({
  children,
  onPress,
  style,
  strength = 12,
  scaleTo = 0.96,
  disabled = false,
  haptic = true,
  hitSlop = 6,
  accessibilityLabel,
}: MagneticPressableProps) {
  const reduced = useReducedMotion();
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  const fireHaptic = useCallback(() => {
    if (haptic && Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, [haptic]);

  const handlePress = useCallback(() => {
    fireHaptic();
    onPress?.();
  }, [fireHaptic, onPress]);

  // Reduced motion or disabled → no transforms, opacity feedback only.
  if (reduced || disabled) {
    return (
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        onPress={disabled ? undefined : handlePress}
        disabled={disabled}
        hitSlop={hitSlop}
        style={({ pressed }) => [style, { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 }]}
      >
        {children}
      </Pressable>
    );
  }

  // Web: pointer-driven hover magnetism + press scale, native click via Pressable.
  if (Platform.OS === "web") {
    const onPointerMove = (e: any) => {
      const rect = e.currentTarget?.getBoundingClientRect?.();
      if (!rect) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      tx.value = withSpring(clamp((e.clientX - cx) * 0.3, strength), SPRING);
      ty.value = withSpring(clamp((e.clientY - cy) * 0.3, strength), SPRING);
    };
    const reset = () => {
      tx.value = withSpring(0, SPRING);
      ty.value = withSpring(0, SPRING);
      scale.value = withSpring(1, SPRING);
    };
    return (
      <Animated.View
        style={animatedStyle}
        onPointerMove={onPointerMove}
        onPointerLeave={reset}
      >
        <Pressable
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="button"
          onPress={handlePress}
          onPressIn={() => {
            scale.value = withSpring(scaleTo, SPRING);
          }}
          onPressOut={() => {
            scale.value = withSpring(1, SPRING);
          }}
          hitSlop={hitSlop}
          style={style}
        >
          {children}
        </Pressable>
      </Animated.View>
    );
  }

  // Native: pan tracks the finger (magnetic), tap fires the press.
  const pan = Gesture.Pan()
    .onBegin(() => {
      scale.value = withSpring(scaleTo, SPRING);
    })
    .onUpdate((e) => {
      tx.value = clamp(e.translationX * 0.4, strength);
      ty.value = clamp(e.translationY * 0.4, strength);
    })
    .onFinalize(() => {
      tx.value = withSpring(0, SPRING);
      ty.value = withSpring(0, SPRING);
      scale.value = withSpring(1, SPRING);
    });

  const tap = Gesture.Tap()
    .maxDistance(strength + 10)
    .onStart(() => {
      runOnJS(handlePress)();
    });

  const gesture = Gesture.Simultaneous(pan, tap);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        style={[style, animatedStyle]}
      >
        <View pointerEvents="box-none">{children}</View>
      </Animated.View>
    </GestureDetector>
  );
}
