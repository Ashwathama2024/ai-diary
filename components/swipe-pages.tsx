import React from "react";
import { View } from "react-native";
import { usePathname, useRouter, type Href } from "expo-router";
import { Directions, Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";

// Tab order — left/right swipes move between these in sequence.
const ROUTES: Href[] = ["/", "/notes", "/ai-chat", "/tasks", "/settings"];

/**
 * Wraps a tab screen so a horizontal fling navigates to the adjacent tab.
 * Uses the current pathname to locate position (no manual index needed); a
 * non-tab route (e.g. an editor) disables swiping.
 */
export function SwipePages({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const index = ROUTES.indexOf((pathname || "/") as Href);

  const go = (i: number) => {
    if (i >= 0 && i < ROUTES.length) router.navigate(ROUTES[i]);
  };

  if (index === -1) return <>{children}</>;

  const flingLeft = Gesture.Fling()
    .direction(Directions.LEFT)
    .onEnd(() => runOnJS(go)(index + 1));
  const flingRight = Gesture.Fling()
    .direction(Directions.RIGHT)
    .onEnd(() => runOnJS(go)(index - 1));
  const gesture = Gesture.Exclusive(flingLeft, flingRight);

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ flex: 1 }}>{children}</View>
    </GestureDetector>
  );
}
