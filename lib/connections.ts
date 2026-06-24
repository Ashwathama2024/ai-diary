import type { Note } from "@/types";

const STOP = new Set([
  "the", "and", "for", "you", "your", "with", "this", "that", "have", "has", "had",
  "are", "was", "were", "will", "would", "should", "could", "from", "into", "about",
  "they", "them", "then", "than", "what", "when", "where", "which", "while", "there",
  "here", "just", "like", "want", "need", "make", "made", "some", "more", "very",
  "note", "task", "todo", "today", "tomorrow", "still", "also", "been", "over",
]);

function keywords(note: Note): Set<string> {
  const words = `${note.title} ${note.content}`.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const set = new Set<string>();
  for (const w of words) if (!STOP.has(w)) set.add(w);
  return set;
}

/**
 * Finds notes related to `target` by shared-keyword overlap (lexical, no
 * embeddings). Cheap second-brain "smart connections". Returns highest overlap
 * first, requiring at least `minShared` shared keywords.
 */
export function relatedNotes(
  target: Note,
  all: Note[],
  limit = 3,
  minShared = 2,
): { note: Note; score: number }[] {
  const tw = keywords(target);
  if (tw.size === 0) return [];
  return all
    .filter((n) => n.id !== target.id)
    .map((n) => {
      const kw = keywords(n);
      let shared = 0;
      for (const w of tw) if (kw.has(w)) shared++;
      return { note: n, score: shared };
    })
    .filter((x) => x.score >= minShared)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
