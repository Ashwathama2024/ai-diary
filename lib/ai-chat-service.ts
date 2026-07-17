import { Note, Task, SubFolder, CategoryType } from '@/types';
import { safeParseJSON, getAIModel } from './openai-service';

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

// ─── Types ─────────────────────────────────────────────────────────────────

export type ChatAction =
  | { type: 'message'; text: string }
  | { type: 'create_note'; text: string; note: { title: string; content: string; category: CategoryType; subfolderId?: string } }
  | { type: 'create_task'; text: string; task: { title: string; description: string; category: CategoryType; priority: 'high' | 'medium' | 'low'; dueDate?: string } }
  | { type: 'show_tasks'; text: string; taskIds: string[] }
  | { type: 'show_notes'; text: string; noteIds: string[] };

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: ChatAction;
  timestamp: number;
}

// ─── Query classification (semantic lookup) ──────────────────────────────

type QueryScope = 'notes_only' | 'tasks_only' | 'both';

interface QueryClassification {
  scope: QueryScope;
  filters: {
    priority?: 'high' | 'medium' | 'low';
    category?: string;
    subfolderId?: string;
    /** Human-readable name of the folder the user asked about, for the context header. */
    subfolderName?: string;
    timeframe?: 'today' | 'this_week' | 'overdue';
    completed?: boolean;
  };
}

/** Whole-word match, so "work" no longer matches inside "workout" or "homework". */
function hasWord(haystack: string, needle: string): boolean {
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

function classifyQuery(query: string, subFolders: SubFolder[]): QueryClassification {
  const q = query.toLowerCase();

  // Determine scope
  const noteKw = ['note', 'notes', 'wrote', 'written', 'diary', 'journal', 'write', 'writing', 'documented'];
  const taskKw = ['task', 'tasks', 'todo', 'to-do', 'to do', 'pending', 'due', 'deadline', 'schedule', 'plan', 'remind', 'reminder', 'checklist'];

  const hasNote = noteKw.some(k => q.includes(k));
  const hasTask = taskKw.some(k => q.includes(k));

  let scope: QueryScope = 'both';
  if (hasNote && !hasTask) scope = 'notes_only';
  else if (hasTask && !hasNote) scope = 'tasks_only';

  // Determine filters
  const filters: QueryClassification['filters'] = {};

  if (q.includes('high priority') || q.includes('urgent') || q.includes('important')) filters.priority = 'high';
  else if (q.includes('medium priority')) filters.priority = 'medium';
  else if (q.includes('low priority')) filters.priority = 'low';

  const cats = ['work', 'personal', 'ideas', 'health', 'finance', 'learning', 'creative', 'archive'];
  for (const cat of cats) { if (hasWord(q, cat)) { filters.category = cat; break; } }

  // A named subfolder is more specific than a category, so it wins. Longest name first
  // so "Work Trips" is preferred over a folder merely named "Work".
  const folder = [...subFolders]
    .filter((sf) => sf.name.trim().length > 0)
    .sort((a, b) => b.name.length - a.name.length)
    .find((sf) => hasWord(q, sf.name.toLowerCase()));
  if (folder) {
    filters.subfolderId = folder.id;
    filters.subfolderName = folder.name;
    filters.category = folder.category;
  }

  if (q.includes('today') || q.includes("today's") || q.includes('morning')) filters.timeframe = 'today';
  else if (q.includes('this week') || q.includes('week')) filters.timeframe = 'this_week';
  else if (q.includes('overdue') || q.includes('late') || q.includes('missed')) filters.timeframe = 'overdue';

  if (q.includes('completed') || q.includes('done') || q.includes('finished')) filters.completed = true;

  return { scope, filters };
}

// ─── Context builder ───────────────────────────────────────────────────────

const NO_MATCHES = '(NO MATCHES — say plainly that you found nothing here. Do NOT invent items.)';

/**
 * Real ids are `Date.now()` strings, and the model echoes whatever it is shown into its
 * prose. Handing it short opaque tokens instead means a 13-digit number can never reach a
 * briefing, and ids it invents simply fail to resolve.
 */
interface BuiltContext {
  text: string;
  /** token (n1, t2, …) → real note/task id */
  refMap: Map<string, string>;
}

function buildContext(
  notes: Note[],
  tasks: Task[],
  subFolders: SubFolder[],
  cls: QueryClassification,
): BuiltContext {
  const refMap = new Map<string, string>();
  const tokenFor = new Map<string, string>();
  let noteSeq = 0;
  let taskSeq = 0;

  const ref = (id: string, prefix: 'n' | 't'): string => {
    // Notes and tasks are separate namespaces but can share a Date.now() id.
    const key = `${prefix}:${id}`;
    const existing = tokenFor.get(key);
    if (existing) return existing;
    const token = `${prefix}${prefix === 'n' ? ++noteSeq : ++taskSeq}`;
    tokenFor.set(key, token);
    refMap.set(token, id);
    return token;
  };

  const now = new Date();
  const todayStr = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const todayEnd = todayStart + 86400000;
  const yesterdayStart = todayStart - 86400000;

  let result = `Today is ${todayStr}. Current time: ${now.toLocaleTimeString()}.

IMPORTANT: The data below reflects the LATEST real-time state of the user's notes and tasks. Always base your answers on THIS data, not previous conversation context.

USER'S DIARY DATA:
`;

  // ── Notes section (skip if tasks_only) ──
  if (cls.scope !== 'tasks_only') {
    let filteredNotes = [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
    if (cls.filters.subfolderId) {
      filteredNotes = filteredNotes.filter(n => n.subfolderId === cls.filters.subfolderId);
    } else if (cls.filters.category) {
      filteredNotes = filteredNotes.filter(n => n.category === cls.filters.category);
    }

    const narrowed = !!(cls.filters.category || cls.filters.subfolderId);
    // A 120-char excerpt is too thin to actually summarize, which itself invites guessing.
    const excerptLen = narrowed ? 400 : 120;
    const limit = narrowed ? 30 : 20;
    const recentNotes = filteredNotes.slice(0, limit);
    const notesSummary = recentNotes.map(n => {
      const date = new Date(n.updatedAt);
      const dateStr = date.getTime() >= todayStart ? 'today' : date.getTime() >= yesterdayStart ? 'yesterday' : date.toLocaleDateString();
      const sf = n.subfolderId ? subFolders.find(s => s.id === n.subfolderId)?.name : null;
      const body = n.content.length > excerptLen ? n.content.substring(0, excerptLen) + '…' : n.content;
      return `- [${ref(n.id, 'n')}] "${n.title}" (${n.category}${sf ? '/' + sf : ''}, ${dateStr}): ${body}`;
    }).join('\n');

    const scopeLabel = cls.filters.subfolderName
      ? `, folder: ${cls.filters.subfolderName}`
      : cls.filters.category ? `, filtered: ${cls.filters.category}` : '';
    result += `\nNotes (${notes.length} total${scopeLabel}):\n${notesSummary || NO_MATCHES}\n`;
  }

  // ── Tasks section (skip if notes_only) ──
  if (cls.scope !== 'notes_only') {
    let filteredTasks = tasks.filter(t => !t.parentTaskId);

    if (cls.filters.completed !== undefined) {
      filteredTasks = filteredTasks.filter(t => t.completed === cls.filters.completed);
    } else {
      filteredTasks = filteredTasks.filter(t => !t.completed);
    }

    if (cls.filters.priority) filteredTasks = filteredTasks.filter(t => t.priority === cls.filters.priority);
    if (cls.filters.subfolderId) {
      filteredTasks = filteredTasks.filter(t => t.subfolderId === cls.filters.subfolderId);
    } else if (cls.filters.category) {
      filteredTasks = filteredTasks.filter(t => t.category === cls.filters.category);
    }

    if (cls.filters.timeframe === 'today') {
      filteredTasks = filteredTasks.filter(t => t.dueDate && t.dueDate >= todayStart && t.dueDate < todayEnd);
    } else if (cls.filters.timeframe === 'this_week') {
      const weekEnd = todayStart + 7 * 86400000;
      filteredTasks = filteredTasks.filter(t => t.dueDate && t.dueDate >= todayStart && t.dueDate < weekEnd);
    } else if (cls.filters.timeframe === 'overdue') {
      filteredTasks = filteredTasks.filter(t => t.dueDate && t.dueDate < todayStart && !t.completed);
    }

    const limit = cls.filters.category || cls.filters.subfolderId || cls.filters.priority ? 30 : 20;
    const tasksSummary = filteredTasks.slice(0, limit).map(t => {
      const sub = tasks.filter(s => s.parentTaskId === t.id);
      const subInfo = sub.length > 0 ? ` (${sub.filter(s => s.completed).length}/${sub.length} subtasks)` : '';
      const due = t.dueDate ? `, due: ${new Date(t.dueDate).toLocaleDateString()}` : '';
      const sf = t.subfolderId ? subFolders.find(s => s.id === t.subfolderId)?.name : null;
      return `- [${ref(t.id, 't')}] "${t.title}" (${t.category}${sf ? '/' + sf : ''}, ${t.priority}${due})${subInfo}`;
    }).join('\n');

    // Always include today's tasks even if filter is different
    const todayTasks = tasks.filter(t => t.dueDate && t.dueDate >= todayStart && t.dueDate < todayEnd && !t.completed);

    // Always surface high-priority and overdue tasks (regardless of filters)
    const highPriorityAll = tasks.filter(t => !t.parentTaskId && !t.completed && t.priority === 'high');
    const overdueTasks = tasks.filter(t => !t.parentTaskId && !t.completed && t.dueDate && t.dueDate < todayStart);

    const taskScopeLabel = `${cls.filters.priority ? ', ' + cls.filters.priority + ' priority' : ''}${
      cls.filters.subfolderName ? ', folder: ' + cls.filters.subfolderName : cls.filters.category ? ', ' + cls.filters.category : ''
    }`;
    result += `\nPending Tasks (${filteredTasks.length} matching${taskScopeLabel}):\n${tasksSummary || NO_MATCHES}\n`;
    result += `\nTasks due today: ${todayTasks.length > 0 ? todayTasks.map(t => `"${t.title}" [${ref(t.id, 't')}]`).join(', ') : 'none'}`;
    result += `\n\nALL High Priority Tasks (${highPriorityAll.length}): ${highPriorityAll.length > 0 ? highPriorityAll.map(t => `"${t.title}" [${ref(t.id, 't')}] (${t.category}${t.dueDate ? ', due: ' + new Date(t.dueDate).toLocaleDateString() : ''})`).join(', ') : 'none'}`;
    result += `\n\nOverdue Tasks (${overdueTasks.length}): ${overdueTasks.length > 0 ? overdueTasks.map(t => `"${t.title}" [${ref(t.id, 't')}] (was due: ${new Date(t.dueDate!).toLocaleDateString()})`).join(', ') : 'none'}\n`;
  }

  // ── Subfolders & categories (always include) ──
  const foldersList = subFolders.map(sf => `- "${sf.name}" in ${sf.category}`).join('\n');
  result += `\nSubfolders:\n${foldersList || '(none created yet)'}`;
  result += `\n\nCategories available: work, personal, ideas, health, finance, learning, creative, archive`;

  return { text: result, refMap };
}

// ─── System prompt ─────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are the AI assistant inside "AI Diary". Respond ONLY with valid JSON.

ACTIONS (pick one):

1. Text reply:
{"action":"message","text":"Your helpful reply here. Use short paragraphs. Use bullet format: • item one • item two"}

2. Create note:
{"action":"create_note","text":"Done! Created your note.","note":{"title":"Title","content":"Body text","category":"personal"}}

3. Create task:
{"action":"create_task","text":"Done! Task added.","task":{"title":"Title","description":"Details","category":"work","priority":"medium"}}

4. Show tasks (use reference tokens from context):
{"action":"show_tasks","text":"Here are your pending tasks:","taskIds":["t1","t2"]}

5. Show notes (use reference tokens from context):
{"action":"show_notes","text":"Here are your notes:","noteIds":["n1","n2"]}

GROUNDING (most important — violating these makes you useless):
- The diary data below is your ONLY source of truth. Never invent notes, tasks, folders, or details that are not literally present in it.
- If a section says NO MATCHES or is empty, tell the user plainly that you found nothing there and offer to help. Do NOT substitute a guess, a generic example, or a typical routine.
- NEVER infer content from a folder or category NAME. A folder named "Work" tells you nothing about what is inside it — report only what its listed notes actually say.
- If the data does not answer the question, say so and ask a clarifying question. "I don't have anything on that" is always a better answer than a plausible invention.

REFERENCE TOKENS:
- Items are labelled with internal tokens like [n1] or [t2]. Use these ONLY inside the "noteIds"/"taskIds" arrays.
- NEVER write a token or any numeric ID in the "text" field — not in briefings, not in summaries, not anywhere. Refer to items by their title only.

RULES:
- "text" field must be clear, friendly, and well-formatted using bullet points (• ) for lists.
- For briefings/summaries: start with a one-line greeting mentioning today's date, then use bullets for each item.
- For "today's plan" or "briefing": ALWAYS include ALL high priority tasks and ALL overdue tasks first (regardless of date), then list today's tasks, then recent notes. Group them clearly.
- When user says "note this" or "write down" → create_note.
- When user says "add task" or "remind me" → create_task.
- Categories: work, personal, ideas, health, finance, learning, creative, archive.
- Default category: personal. Default priority: medium.
- Keep replies concise (under 250 words).
- Be date-aware: always know today's date from the context and reference it in time-related answers.
- ONLY output JSON. No markdown fences, no extra text.`;

// ─── Response sanitising ───────────────────────────────────────────────────

/** Belt-and-braces: scrub any reference token or raw id the model still managed to emit. */
function sanitizeText(text: string): string {
  return text
    .replace(/\[[nt]\d+\]/g, '')
    .replace(/\b\d{10,}\b/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([,.;:!?])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .trim();
}

/** Map tokens back to real ids, dropping anything the model invented. */
function resolveRefs(raw: unknown, refMap: Map<string, string>): string[] {
  if (!Array.isArray(raw)) return [];
  const realIds = new Set(refMap.values());
  const out: string[] = [];
  for (const entry of raw) {
    const key = String(entry).trim().replace(/^\[|\]$/g, '');
    const mapped = refMap.get(key);
    if (mapped) out.push(mapped);
    // Tolerate the model echoing a real id straight back.
    else if (realIds.has(key)) out.push(key);
  }
  return [...new Set(out)];
}

// ─── Main chat function ────────────────────────────────────────────────────

export async function sendChatMessage(
  userMessage: string,
  chatHistory: ChatMessage[],
  notes: Note[],
  tasks: Task[],
  subFolders: SubFolder[],
  apiKey: string,
  lensHint?: string,
): Promise<ChatAction> {
  if (!apiKey) throw new Error('OpenAI API key not configured. Add it in Settings.');

  const classification = classifyQuery(userMessage, subFolders);
  const { text: context, refMap } = buildContext(notes, tasks, subFolders, classification);

  // Build conversation messages
  const messages: Array<{ role: string; content: string }> = [
    { role: 'system', content: SYSTEM_PROMPT + (lensHint ? '\n\n' + lensHint : '') + '\n\n' + context },
  ];

  // Include last 6 messages for conversation context
  const recent = chatHistory.slice(-6);
  for (const msg of recent) {
    messages.push({ role: msg.role, content: msg.content });
  }
  messages.push({ role: 'user', content: userMessage });

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: getAIModel(),
        messages,
        max_completion_tokens: 4096,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'OpenAI API error');
    }

    const data = await response.json();
    const raw = data.choices[0]?.message?.content || '';

    const parsed = safeParseJSON(raw);
    if (!parsed || !parsed.action) {
      // Try to extract readable text from malformed response
      const textMatch = raw.match(/"text"\s*:\s*"([^"]+)"/);
      if (textMatch) {
        return { type: 'message', text: sanitizeText(textMatch[1]) };
      }
      // Strip any JSON artifacts and show clean text
      const cleaned = sanitizeText(raw.replace(/[{}[\]"]/g, '').replace(/action\s*:\s*\w+/g, '').replace(/,\s*/g, ' '));
      return { type: 'message', text: cleaned || 'Sorry, I had trouble processing that. Could you try again?' };
    }

    switch (parsed.action) {
      case 'create_note':
        return {
          type: 'create_note',
          text: sanitizeText(parsed.text || '') || 'Note created!',
          note: {
            title: parsed.note?.title || 'Untitled',
            content: parsed.note?.content || '',
            category: parsed.note?.category || 'personal',
            subfolderId: parsed.note?.subfolderId,
          },
        };
      case 'create_task': {
        const dueStr = parsed.task?.dueDate;
        return {
          type: 'create_task',
          text: sanitizeText(parsed.text || '') || 'Task created!',
          task: {
            title: parsed.task?.title || 'Untitled task',
            description: parsed.task?.description || '',
            category: parsed.task?.category || 'personal',
            priority: parsed.task?.priority || 'medium',
            dueDate: dueStr,
          },
        };
      }
      case 'show_tasks':
        return {
          type: 'show_tasks',
          text: sanitizeText(parsed.text || '') || 'Here are the tasks:',
          taskIds: resolveRefs(parsed.taskIds, refMap),
        };
      case 'show_notes':
        return {
          type: 'show_notes',
          text: sanitizeText(parsed.text || '') || 'Here are the notes:',
          noteIds: resolveRefs(parsed.noteIds, refMap),
        };
      default:
        return { type: 'message', text: sanitizeText(parsed.text || raw) };
    }
  } catch (error: any) {
    console.error('AI Chat error:', error);
    throw new Error(error?.message || 'Failed to get AI response.');
  }
}
