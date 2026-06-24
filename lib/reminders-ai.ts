import { safeParseJSON, getAIModel } from "./openai-service";

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";

export interface ReminderItem {
  id: string;
  kind: "note" | "task";
  title: string;
  detail: string;
  due?: number;
}

/**
 * Turns pinned notes/tasks into short, action-oriented reminder lines
 * (e.g. "Fill gas cylinder by Tuesday"). On-demand; returns {} on failure.
 */
export async function summarizeReminders(
  items: ReminderItem[],
  apiKey: string,
): Promise<Record<string, string>> {
  if (!apiKey || items.length === 0) return {};

  const list = items
    .map((i) => {
      const due = i.due ? `, due ${new Date(i.due).toLocaleDateString()}` : "";
      return `- [${i.id}] (${i.kind}) "${i.title}"${due}: ${i.detail.slice(0, 140)}`;
    })
    .join("\n");

  const system = `You convert the user's pinned notes/tasks into short, action-oriented reminder lines — max ~8 words each, imperative voice, include timing when known (e.g. "Fill gas cylinder by Tuesday").
Respond ONLY with JSON: {"summaries":{"<id>":"short line", ...}} using exactly the ids provided.`;

  const response = await fetch(OPENAI_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: getAIModel(),
      messages: [
        { role: "system", content: system },
        { role: "user", content: list },
      ],
      max_completion_tokens: 700,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error?.message || "Reminder summary failed");
  }

  const data = await response.json();
  const parsed = safeParseJSON(data.choices?.[0]?.message?.content || "");
  const summaries = parsed?.summaries ?? {};
  const out: Record<string, string> = {};
  for (const key of Object.keys(summaries)) {
    if (typeof summaries[key] === "string") out[key] = summaries[key];
  }
  return out;
}
