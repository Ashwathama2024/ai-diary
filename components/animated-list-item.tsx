import React from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

type AnimatedListItemProps = {
  children: React.ReactNode;
  /** Position in the list — drives a small staggered delay (capped). */
  index?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Wraps a list row in a staggered fade/slide-in entrance. The stagger is capped
 * so long lists don't accumulate delay. No-ops under reduced motion.
 */
export function AnimatedListItem({ children, index = 0, style }: AnimatedListItemProps) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <Animated.View style={style}>{children}</Animated.View>;
  }
  const delay = Math.min(index, 8) * 40;
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(18)} style={style}>
      {children}
    </Animated.View>
  );
}
