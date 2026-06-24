import AsyncStorage from "@react-native-async-storage/async-storage";

import { cosine, embedTexts } from "./embeddings";

const INDEX_KEY = "lumi_vectors";

export interface SearchItem {
  id: string;
  kind: "note" | "task";
  title: string;
  /** Full text used for embedding (title + body). */
  text: string;
}

export interface SearchResult {
  id: string;
  kind: "note" | "task";
  title: string;
  score: number;
}

interface Entry {
  hash: string;
  vector: number[];
  kind: "note" | "task";
  title: string;
  updatedAt: number;
}

type Index = Record<string, Entry>;

/** djb2 — cheap content hash so we only re-embed items whose text changed. */
function hashText(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return String(h >>> 0);
}

async function loadIndex(): Promise<Index> {
  try {
    const raw = await AsyncStorage.getItem(INDEX_KEY);
    return raw ? (JSON.parse(raw) as Index) : {};
  } catch {
    return {};
  }
}

async function saveIndex(idx: Index): Promise<void> {
  try {
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(idx));
  } catch {
    // storage full / unavailable
  }
}

/**
 * Ensures every item has an up-to-date embedding (embedding only new/changed
 * items, in one batched request), prunes deleted items, and persists the index.
 * Returns how many items were (re)embedded — useful for a status line.
 */
export async function syncEmbeddings(items: SearchItem[], apiKey: string): Promise<number> {
  const idx = await loadIndex();

  const stale = items.filter((it) => {
    const e = idx[it.id];
    return !e || e.hash !== hashText(it.text);
  });

  if (stale.length > 0) {
    const vectors = await embedTexts(
      stale.map((it) => it.text.slice(0, 2000)),
      apiKey,
    );
    stale.forEach((it, i) => {
      if (vectors[i]) {
        idx[it.id] = { hash: hashText(it.text), vector: vectors[i], kind: it.kind, title: it.title, updatedAt: Date.now() };
      }
    });
  }

  // Prune entries whose source item no longer exists.
  const present = new Set(items.map((i) => i.id));
  for (const key of Object.keys(idx)) {
    if (!present.has(key)) delete idx[key];
  }

  await saveIndex(idx);
  return stale.length;
}

/**
 * Semantic search by meaning. Embeds the query, ensures item embeddings are
 * current, and ranks by cosine similarity. One embedding call for the query plus
 * (only) any changed items.
 */
export async function semanticSearch(
  query: string,
  items: SearchItem[],
  apiKey: string,
  limit = 8,
): Promise<SearchResult[]> {
  if (!apiKey) throw new Error("OpenAI API key not configured. Add it in Settings.");
  if (!query.trim() || items.length === 0) return [];

  await syncEmbeddings(items, apiKey);
  const idx = await loadIndex();

  const [qvec] = await embedTexts([query], apiKey);
  if (!qvec) return [];

  return items
    .map((it) => {
      const e = idx[it.id];
      return e ? { id: it.id, kind: it.kind, title: it.title, score: cosine(qvec, e.vector) } : null;
    })
    .filter((r): r is SearchResult => r !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
