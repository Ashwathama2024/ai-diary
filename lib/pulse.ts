import type { Note, Task, Nudge, NudgeKind } from "@/types";
import { computeInsights, startOfDay } from "./insights";

const DAY = 86_400_000;

// ── helpers ──────────────────────────────────────────────────────────────────

/** Deterministic id so the same nudge stays dismissed until its contents change. */
function nudgeId(kind: NudgeKind, refIds: string[]): string {
  return `${kind}:${[...refIds].sort().join(",")}`;
}

function titleList(items: { title: string }[], max = 3): string {
  const names = items.slice(0, max).map((i) => `"${i.title || "Untitled"}"`);
  const extra = items.length - names.length;
  return names.join(", ") + (extra > 0 ? ` and ${extra} more` : "");
}

const STOPWORDS = new Set([
  "the", "and", "for", "you", "your", "with", "this", "that", "have", "has", "had",
  "are", "was", "were", "will", "would", "should", "could", "from", "into", "about",
  "they", "them", "then", "than", "what", "when", "where", "which", "while", "there",
  "here", "just", "like", "want", "need", "make", "made", "some", "more", "very",
  "note", "task", "todo", "today", "tomorrow", "still", "also", "been", "over",
]);

function topKeyword(notes: Note[]): { word: string; notes: Note[] } | null {
  const byWord = new Map<string, Set<string>>();
  const noteById = new Map(notes.map((n) => [n.id, n]));
  for (const n of notes) {
    const seen = new Set<string>();
    const words = `${n.title} ${n.content}`.toLowerCase().match(/[a-z]{4,}/g) ?? [];
    for (const w of words) {
      if (STOPWORDS.has(w) || seen.has(w)) continue;
      seen.add(w);
      if (!byWord.has(w)) byWord.set(w, new Set());
      byWord.get(w)!.add(n.id);
    }
  }
  let best: { word: string; ids: Set<string> } | null = null;
  for (const [word, ids] of byWord) {
    if (ids.size >= 3 && (!best || ids.size > best.ids.size)) best = { word, ids };
  }
  if (!best) return null;
  return { word: best.word, notes: [...best.ids].map((id) => noteById.get(id)!).filter(Boolean) };
}

// ── heuristic nudges (free, instant, no AI) ──────────────────────────────────

/**
 * Generates proactive nudges from local data only. Cheap enough to run on every
 * render via useMemo. The AI digest (lib/pulse-ai.ts) adds richer nudges on demand.
 */
export function generateHeuristicNudges(notes: Note[], tasks: Task[], now = Date.now()): Nudge[] {
  const todayStart = startOfDay(now);
  const out: Nudge[] = [];

  // 1) Forgotten tasks — overdue, or open with no activity for 7+ days.
  const forgotten = tasks.filter(
    (t) =>
      !t.completed &&
      !t.parentTaskId &&
      ((t.dueDate !== undefined && t.dueDate < todayStart) ||
        (t.dueDate === undefined && t.updatedAt < now - 7 * DAY)),
  );
  if (forgotten.length > 0) {
    const refIds = forgotten.map((t) => t.id);
    out.push({
      id: nudgeId("forgotten_tasks", refIds),
      kind: "forgotten_tasks",
      source: "heuristic",
      icon: "schedule",
      title: `${forgotten.length} task${forgotten.length > 1 ? "s" : ""} went quiet`,
      body: `Did you forget ${titleList(forgotten)}?`,
      refType: "task",
      refIds,
      starterPrompt: `Some of my tasks have gone quiet: ${titleList(forgotten, 5)}. Help me decide what to reschedule, finish, or drop.`,
      priority: 100,
      createdAt: now,
    });
  }

  // 2) Unfollowed ideas — captured 5+ days ago and never revisited.
  const ideas = notes.filter(
    (n) => n.category === "ideas" && n.createdAt < now - 5 * DAY,
  );
  if (ideas.length > 0) {
    const refIds = ideas.map((n) => n.id);
    out.push({
      id: nudgeId("unfollowed_ideas", refIds),
      kind: "unfollowed_ideas",
      source: "heuristic",
      icon: "lightbulb",
      title: `${ideas.length} idea${ideas.length > 1 ? "s" : ""} worth revisiting`,
      body: `You captured ${titleList(ideas)} but haven't acted on ${ideas.length > 1 ? "them" : "it"}.`,
      refType: "note",
      refIds,
      starterPrompt: `Last week I had some ideas I never followed up on: ${titleList(ideas, 5)}. Which are worth pursuing, and what would the first step be?`,
      priority: 80,
      createdAt: now,
    });
  }

  // 3) Topic burst — a theme keeps showing up across recent notes.
  const recentNotes = notes.filter((n) => n.updatedAt >= now - 7 * DAY);
  const burst = topKeyword(recentNotes);
  if (burst) {
    const refIds = burst.notes.map((n) => n.id);
    out.push({
      id: nudgeId("topic_burst", refIds),
      kind: "topic_burst",
      source: "heuristic",
      icon: "hub",
      title: `You keep returning to "${burst.word}"`,
      body: `${burst.notes.length} recent notes touch on this.`,
      refType: "cluster",
      refIds,
      starterPrompt: `I've written several notes about "${burst.word}" recently: ${titleList(burst.notes, 5)}. Can you connect the dots and summarize what I'm working toward?`,
      priority: 70,
      createdAt: now,
    });
  }

  // 4) Stale notes — untouched for 30+ days (excluding archive).
  const stale = notes.filter(
    (n) => n.category !== "archive" && n.updatedAt < now - 30 * DAY,
  );
  if (stale.length >= 2) {
    const refIds = stale.map((n) => n.id);
    out.push({
      id: nudgeId("stale_notes", refIds),
      kind: "stale_notes",
      source: "heuristic",
      icon: "auto-stories",
      title: `${stale.length} notes gathering dust`,
      body: `Untouched for a month — archive or revisit?`,
      refType: "note",
      refIds,
      starterPrompt: `These notes haven't been touched in a month: ${titleList(stale, 5)}. Help me decide what to archive, update, or turn into tasks.`,
      priority: 40,
      createdAt: now,
    });
  }

  // 5.5) Spaced resurfacing — bring back one older note (14–30d) to revisit.
  const resurface = notes
    .filter((n) => n.category !== "archive" && n.updatedAt < now - 14 * DAY && n.updatedAt > now - 30 * DAY)
    .sort((a, b) => a.updatedAt - b.updatedAt);
  if (resurface.length > 0) {
    const pick = resurface[0];
    const days = Math.round((now - pick.updatedAt) / DAY);
    out.push({
      id: nudgeId("resurface", [pick.id]),
      kind: "resurface",
      source: "heuristic",
      icon: "history",
      title: `Revisit "${pick.title || "a note"}"`,
      body: `From ${days} days ago — still relevant?`,
      refType: "note",
      refIds: [pick.id],
      starterPrompt: `Let's revisit my note "${pick.title}" from ${days} days ago. Is it still relevant, and what should I do with it now?`,
      priority: 50,
      createdAt: now,
    });
  }

  // 5) Momentum — celebrate an active streak.
  const { streak } = computeInsights(notes, tasks, now);
  if (streak >= 3) {
    out.push({
      id: nudgeId("momentum", [String(streak)]),
      kind: "momentum",
      source: "heuristic",
      icon: "local-fire-department",
      title: `${streak}-day streak — keep it up`,
      body: `You've shown up ${streak} days running.`,
      refType: "theme",
      refIds: [],
      starterPrompt: `I'm on a ${streak}-day streak. Help me plan today so I keep the momentum going.`,
      priority: 30,
      createdAt: now,
    });
  }

  return out.sort((a, b) => b.priority - a.priority);
}
