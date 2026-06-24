import type { Note, Task, Nudge, NudgeKind } from "@/types";
import { safeParseJSON, getAIModel } from "./openai-service";

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";
const DAY = 86_400_000;

const KIND_ICON: Record<string, string> = {
  ai_theme: "hub",
  ai_followup: "history",
  ai_suggestion: "auto-awesome",
};

function buildDigest(notes: Note[], tasks: Task[], now: number): string {
  const recentNotes = [...notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 30);
  const openTasks = tasks.filter((t) => !t.completed && !t.parentTaskId).slice(0, 30);

  const ageDays = (ts: number) => Math.round((now - ts) / DAY);

  const notesBlock = recentNotes
    .map((n) => `- [${n.id}] "${n.title}" (${n.category}, ${ageDays(n.createdAt)}d old): ${n.content.slice(0, 120)}`)
    .join("\n") || "(none)";

  const tasksBlock = openTasks
    .map((t) => {
      const due = t.dueDate ? `, due ${new Date(t.dueDate).toLocaleDateString()}` : "";
      return `- [${t.id}] "${t.title}" (${t.category}, ${t.priority}${due})`;
    })
    .join("\n") || "(none)";

  return `NOTES (most recent):\n${notesBlock}\n\nOPEN TASKS:\n${tasksBlock}`;
}

const SYSTEM_PROMPT = `You are "Pulse", the proactive insight engine inside the Lumi diary app.
Analyze the user's notes and tasks and surface 2-4 genuinely useful, SPECIFIC insights that
prompt reflection or action — e.g. ideas they never followed up on, recurring themes that connect
multiple notes, tasks that seem forgotten, or a suggested next step. Be warm and concise, like a
sharp second brain. Reference the user's actual content.

Respond ONLY with valid JSON in this exact shape:
{"insights":[{"kind":"ai_theme|ai_followup|ai_suggestion","title":"under 6 words","body":"one short sentence","refIds":["<ids from the data>"],"starterPrompt":"a first-person question that opens a chat to discuss this"}]}

Rules:
- Use ONLY note/task ids that appear in the data.
- starterPrompt is written as if the USER is asking the assistant (first person).
- No markdown, no commentary, JSON only. If there is nothing useful, return {"insights":[]}.`;

/**
 * On-demand AI synthesis. Costs one model call (the user's key). Called from the
 * "Refresh insights" action, not automatically. Returns [] on any failure.
 */
export async function generateAiNudges(
  notes: Note[],
  tasks: Task[],
  apiKey: string,
  now = Date.now(),
): Promise<Nudge[]> {
  if (!apiKey) throw new Error("OpenAI API key not configured. Add it in Settings.");
  if (notes.length === 0 && tasks.length === 0) return [];

  const digest = buildDigest(notes, tasks, now);

  const response = await fetch(OPENAI_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: getAIModel(),
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: digest },
      ],
      max_completion_tokens: 1200,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error?.message || "Pulse AI request failed");
  }

  const data = await response.json();
  const raw = data.choices?.[0]?.message?.content || "";
  const parsed = safeParseJSON(raw);
  const insights: any[] = Array.isArray(parsed?.insights) ? parsed.insights : [];

  const validIds = new Set([...notes.map((n) => n.id), ...tasks.map((t) => t.id)]);

  return insights.slice(0, 4).map((ins, i): Nudge => {
    const kind: NudgeKind = ["ai_theme", "ai_followup", "ai_suggestion"].includes(ins?.kind)
      ? ins.kind
      : "ai_suggestion";
    const refIds: string[] = Array.isArray(ins?.refIds)
      ? ins.refIds.filter((id: unknown) => typeof id === "string" && validIds.has(id))
      : [];
    return {
      id: `ai:${now}:${i}`,
      kind,
      source: "ai",
      icon: KIND_ICON[kind] ?? "auto-awesome",
      title: String(ins?.title ?? "Insight").slice(0, 60),
      body: String(ins?.body ?? "").slice(0, 160),
      refType: refIds.length > 1 ? "cluster" : refIds.length === 1 ? "note" : "theme",
      refIds,
      starterPrompt: String(ins?.starterPrompt ?? ins?.title ?? "Let's talk about this."),
      priority: 60 - i,
      createdAt: now,
    };
  });
}
