const EMBED_URL = "https://api.openai.com/v1/embeddings";
const MODEL = "text-embedding-3-small";

/** Embed one or more texts via OpenAI. Returns a vector per input (order preserved). */
export async function embedTexts(texts: string[], apiKey: string): Promise<number[][]> {
  if (!apiKey) throw new Error("OpenAI API key not configured. Add it in Settings.");
  if (texts.length === 0) return [];

  const response = await fetch(EMBED_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: MODEL, input: texts }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error?.message || "Embedding request failed");
  }

  const data = await response.json();
  // Sort by index to be safe, then map to the raw vectors.
  return (data.data ?? [])
    .slice()
    .sort((a: any, b: any) => a.index - b.index)
    .map((d: any) => d.embedding as number[]);
}

/** Cosine similarity of two equal-length vectors (0..1 for typical embeddings). */
export function cosine(a: number[], b: number[]): number {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}
