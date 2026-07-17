import { afterEach, describe, expect, it, vi } from "vitest";
import { sendChatMessage } from "@/lib/ai-chat-service";
import type { Note, SubFolder, Task } from "@/types";

/** Real ids are Date.now() strings — the 13-digit numbers that leaked into briefings. */
const NOTE_ID = "1752739200000";
const TASK_ID = "1752739300000";

const collegeFolder: SubFolder = {
  id: "sf-college",
  name: "College",
  category: "learning",
  createdAt: 0,
};

const note = (over: Partial<Note> = {}): Note => ({
  id: NOTE_ID,
  title: "Thermodynamics assignment",
  content: "Problem set 4 due Friday. Covers entropy and the second law.",
  category: "learning",
  subfolderId: collegeFolder.id,
  textColor: "#000",
  backgroundColor: "#fff",
  fontStyle: "regular",
  fontFamily: "default",
  fontSize: 16,
  createdAt: 0,
  updatedAt: Date.now(),
  ...over,
});

const task = (over: Partial<Task> = {}): Task => ({
  id: TASK_ID,
  title: "Submit lab report",
  description: "",
  category: "learning",
  subfolderId: collegeFolder.id,
  priority: "high",
  completed: false,
  createdAt: 0,
  updatedAt: Date.now(),
  ...over,
});

/** Mocks the OpenAI call and captures the system prompt the model actually receives. */
function mockOpenAI(reply: Record<string, unknown>) {
  const captured: { system?: string } = {};
  const fetchMock = vi.fn(async (_url: string, init: any) => {
    const body = JSON.parse(init.body);
    captured.system = body.messages.find((m: any) => m.role === "system")?.content;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }),
    };
  });
  vi.stubGlobal("fetch", fetchMock);
  return captured;
}

afterEach(() => vi.unstubAllGlobals());

describe("context building", () => {
  it("never exposes raw Date.now() ids to the model", async () => {
    const captured = mockOpenAI({ action: "message", text: "ok" });

    await sendChatMessage("morning briefing", [], [note()], [task()], [collegeFolder], "key");

    expect(captured.system).toBeDefined();
    expect(captured.system).not.toContain(NOTE_ID);
    expect(captured.system).not.toContain(TASK_ID);
    // Nothing that looks like a timestamp id at all.
    expect(captured.system).not.toMatch(/\b\d{10,}\b/);
    // Opaque tokens are used instead.
    expect(captured.system).toContain("[n1]");
  });

  it("matches a category only on a word boundary, so 'workout' is not 'work'", async () => {
    const captured = mockOpenAI({ action: "message", text: "ok" });
    const workNote = note({ id: "1", title: "Q3 planning", category: "work", subfolderId: undefined });

    await sendChatMessage("log my workout", [], [workNote], [], [], "key");

    // 'workout' must not narrow the context to the work category.
    expect(captured.system).not.toContain("filtered: work");
  });

  it("scopes to a named subfolder rather than guessing from the category", async () => {
    const captured = mockOpenAI({ action: "message", text: "ok" });
    const unrelated = note({ id: "999", title: "Grocery list", category: "personal", subfolderId: undefined });

    await sendChatMessage("review my College folder", [], [note(), unrelated], [], [collegeFolder], "key");

    expect(captured.system).toContain("folder: College");
    expect(captured.system).toContain("Thermodynamics assignment");
    expect(captured.system).not.toContain("Grocery list");
  });

  it("flags an empty result set instead of silently offering nothing", async () => {
    const captured = mockOpenAI({ action: "message", text: "ok" });

    await sendChatMessage("what is in my finance notes?", [], [], [], [], "key");

    expect(captured.system).toContain("NO MATCHES");
    expect(captured.system).toContain("Do NOT invent items");
  });
});

describe("response sanitising", () => {
  it("strips leaked reference tokens and raw ids from briefing text", async () => {
    mockOpenAI({
      action: "message",
      text: `Good morning! • [n1] Thermodynamics assignment • Submit lab report ${TASK_ID}`,
    });

    const result = await sendChatMessage("morning briefing", [], [note()], [task()], [collegeFolder], "key");

    expect(result.text).not.toContain("[n1]");
    expect(result.text).not.toContain(TASK_ID);
    expect(result.text).not.toMatch(/\b\d{10,}\b/);
    // The useful prose survives.
    expect(result.text).toContain("Thermodynamics assignment");
    expect(result.text).toContain("Submit lab report");
  });

  it("resolves tokens back to real ids so cards still open the right item", async () => {
    mockOpenAI({ action: "show_notes", text: "Here are your notes:", noteIds: ["n1"] });

    const result = await sendChatMessage("show my notes", [], [note()], [], [collegeFolder], "key");

    expect(result.type).toBe("show_notes");
    if (result.type !== "show_notes") throw new Error("wrong action");
    expect(result.noteIds).toEqual([NOTE_ID]);
  });

  it("drops invented ids rather than rendering dead cards", async () => {
    mockOpenAI({
      action: "show_tasks",
      text: "Here are your tasks:",
      taskIds: ["t1", "t47", "1699999999999"],
    });

    const result = await sendChatMessage("show my tasks", [], [], [task()], [collegeFolder], "key");

    if (result.type !== "show_tasks") throw new Error("wrong action");
    expect(result.taskIds).toEqual([TASK_ID]);
  });
});
