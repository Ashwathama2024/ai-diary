import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

/**
 * Returns true when the user has requested reduced motion.
 * - Web: `prefers-reduced-motion: reduce` media query.
 * - Native: AccessibilityInfo reduce-motion setting.
 * Animation primitives use this to degrade gracefully (opacity-only / no entrance).
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;

    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !window.matchMedia) return;
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      const update = () => {
        if (mounted) setReduced(mq.matches);
      };
      update();
      mq.addEventListener?.("change", update);
      return () => {
        mounted = false;
        mq.removeEventListener?.("change", update);
      };
    }

    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (mounted) setReduced(v);
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => {
      if (mounted) setReduced(v);
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
