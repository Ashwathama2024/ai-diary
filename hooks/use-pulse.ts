import { useCallback, useEffect, useMemo, useState } from "react";

import { useAppContext } from "@/lib/app-context";
import { generateHeuristicNudges } from "@/lib/pulse";
import { generateAiNudges } from "@/lib/pulse-ai";
import {
  getDismissedNudges,
  getPulseAiCache,
  saveDismissedNudges,
  savePulseAiCache,
} from "@/lib/storage";
import type { Nudge } from "@/types";

export interface UsePulse {
  nudges: Nudge[];
  aiLoading: boolean;
  lastRun?: number;
  hasKey: boolean;
  enabled: boolean;
  refresh: () => Promise<void>;
  dismiss: (id: string) => void;
}

/**
 * The Pulse layer: always-on heuristic nudges merged with cached on-demand AI
 * nudges, minus anything the user dismissed. AI runs only when `refresh()` is
 * called (cost control), and its results persist via AsyncStorage.
 */
export function usePulse(): UsePulse {
  const { notes, tasks, settings } = useAppContext();
  const [aiNudges, setAiNudges] = useState<Nudge[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [lastRun, setLastRun] = useState<number | undefined>(undefined);

  const enabled = settings.pulseEnabled !== false;
  const hasKey = !!settings.openaiApiKey;

  useEffect(() => {
    let active = true;
    (async () => {
      const [cache, dismissedIds] = await Promise.all([getPulseAiCache(), getDismissedNudges()]);
      if (!active) return;
      if (cache) {
        setAiNudges(cache.nudges);
        setLastRun(cache.lastRun);
      }
      setDismissed(dismissedIds);
    })();
    return () => {
      active = false;
    };
  }, []);

  const heuristic = useMemo(
    () => (enabled ? generateHeuristicNudges(notes, tasks) : []),
    [enabled, notes, tasks],
  );

  const nudges = useMemo(() => {
    if (!enabled) return [];
    const dismissedSet = new Set(dismissed);
    return [...heuristic, ...aiNudges]
      .filter((n) => !dismissedSet.has(n.id))
      .sort((a, b) => b.priority - a.priority);
  }, [enabled, heuristic, aiNudges, dismissed]);

  const dismiss = useCallback(
    (id: string) => {
      setDismissed((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        void saveDismissedNudges(next);
        return next;
      });
    },
    [],
  );

  const refresh = useCallback(async () => {
    if (!hasKey || aiLoading) return;
    setAiLoading(true);
    try {
      const fresh = await generateAiNudges(notes, tasks, settings.openaiApiKey!);
      const run = Date.now();
      setAiNudges(fresh);
      setLastRun(run);
      await savePulseAiCache({ nudges: fresh, lastRun: run });
    } catch (err) {
      console.error("Pulse refresh failed:", err);
    } finally {
      setAiLoading(false);
    }
  }, [hasKey, aiLoading, notes, tasks, settings.openaiApiKey]);

  return { nudges, aiLoading, lastRun, hasKey, enabled, refresh, dismiss };
}
