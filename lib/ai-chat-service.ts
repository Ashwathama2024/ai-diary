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
    timeframe?: 'today' | 'this_week' | 'overdue';
    completed?: boolean;
  };
}

function classifyQuery(query: string): QueryClassification {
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
  for (const cat of cats) { if (q.includes(cat)) { filters.category = cat; break; } }

  if (q.includes('today') || q.includes("today's") || q.includes('morning')) filters.timeframe = 'today';
  else if (q.includes('this week') || q.includes('week')) filters.timeframe = 'this_week';
  else if (q.includes('overdue') || q.includes('late') || q.includes('missed')) filters.timeframe = 'overdue';

  if (q.includes('completed') || q.includes('done') || q.includes('finished')) filters.completed = true;

  return { scope, filters };
}

// ─── Context builder ───────────────────────────────────────────────────────

function buildContext(
  notes: Note[],
  tasks: Task[],
  subFolders: SubFolder[],
  cls: QueryClassification,
): string {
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
    if (cls.filters.category) filteredNotes = filteredNotes.filter(n => n.category === cls.filters.category);

    const limit = cls.filters.category ? 30 : 20;
    const recentNotes = filteredNotes.slice(0, limit);
    const notesSummary = recentNotes.map(n => {
      const date = new Date(n.updatedAt);
      const dateStr = date.getTime() >= todayStart ? 'today' : date.getTime() >= yesterdayStart ? 'yesterday' : date.toLocaleDateString();
      const sf = n.subfolderId ? subFolders.find(s => s.id === n.subfolderId)?.name : null;
      return `- [${n.id}] "${n.title}" (${n.category}${sf ? '/' + sf : ''}, ${dateStr}): ${n.content.substring(0, 120)}...`;
    }).join('\n');

    result += `\nNotes (${notes.length} total${cls.filters.category ? ', filtered: ' + cls.filters.category : ''}):\n${notesSummary || '(no matching notes)'}\n`;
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
    if (cls.filters.category) filteredTasks = filteredTasks.filter(t => t.category === cls.filters.category);

    if (cls.filters.timeframe === 'today') {
      filteredTasks = filteredTasks.filter(t => t.dueDate && t.dueDate >= todayStart && t.dueDate < todayEnd);
    } else if (cls.filters.timeframe === 'this_week') {
      const weekEnd = todayStart + 7 * 86400000;
      filteredTasks = filteredTasks.filter(t => t.dueDate && t.dueDate >= todayStart && t.dueDate < weekEnd);
    } else if (cls.filters.timeframe === 'overdue') {
      filteredTasks = filteredTasks.filter(t => t.dueDate && t.dueDate < todayStart && !t.completed);
    }

    const limit = cls.filters.category || cls.filters.priority ? 30 : 20;
    const tasksSummary = filteredTasks.slice(0, limit).map(t => {
      const sub = tasks.filter(s => s.parentTaskId === t.id);
      const subInfo = sub.length > 0 ? ` (${sub.filter(s => s.completed).length}/${sub.length} subtasks)` : '';
      const due = t.dueDate ? `, due: ${new Date(t.dueDate).toLocaleDateString()}` : '';
      const sf = t.subfolderId ? subFolders.find(s => s.id === t.subfolderId)?.name : null;
      return `- [${t.id}] "${t.title}" (${t.category}${sf ? '/' + sf : ''}, ${t.priority}${due})${subInfo}`;
    }).join('\n');

    // Always include today's tasks even if filter is different
    const todayTasks = tasks.filter(t => t.dueDate && t.dueDate >= todayStart && t.dueDate < todayEnd && !t.completed);

    // Always surface high-priority and overdue tasks (regardless of filters)
    const highPriorityAll = tasks.filter(t => !t.parentTaskId && !t.completed && t.priority === 'high');
    const overdueTasks = tasks.filter(t => !t.parentTaskId && !t.completed && t.dueDate && t.dueDate < todayStart);

    result += `\nPending Tasks (${filteredTasks.length} matching${cls.filters.priority ? ', ' + cls.filters.priority + ' priority' : ''}${cls.filters.category ? ', ' + cls.filters.category : ''}):\n${tasksSummary || '(no matching tasks)'}\n`;
    result += `\nTasks due today: ${todayTasks.length > 0 ? todayTasks.map(t => `"${t.title}" [${t.id}]`).join(', ') : 'none'}`;
    result += `\n\nALL High Priority Tasks (${highPriorityAll.length}): ${highPriorityAll.length > 0 ? highPriorityAll.map(t => `"${t.title}" [${t.id}] (${t.category}${t.dueDate ? ', due: ' + new Date(t.dueDate).toLocaleDateString() : ''})`).join(', ') : 'none'}`;
    result += `\n\nOverdue Tasks (${overdueTasks.length}): ${overdueTasks.length > 0 ? overdueTasks.map(t => `"${t.title}" [${t.id}] (was due: ${new Date(t.dueDate!).toLocaleDateString()})`).join(', ') : 'none'}\n`;
  }

  // ── Subfolders & categories (always include) ──
  const foldersList = subFolders.map(sf => `- "${sf.name}" in ${sf.category}`).join('\n');
  result += `\nSubfolders:\n${foldersList || '(none created yet)'}`;
  result += `\n\nCategories available: work, personal, ideas, health, finance, learning, creative, archive`;

  return result;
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

4. Show tasks (use IDs from context):
{"action":"show_tasks","text":"Here are your pending tasks:","taskIds":["123","456"]}

5. Show notes (use IDs from context):
{"action":"show_notes","text":"Here are your notes:","noteIds":["123","456"]}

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

  const classification = classifyQuery(userMessage);
  const context = buildContext(notes, tasks, subFolders, classification);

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
        return { type: 'message', text: textMatch[1] };
      }
      // Strip any JSON artifacts and show clean text
      const cleaned = raw.replace(/[{}[\]"]/g, '').replace(/action\s*:\s*\w+/g, '').replace(/,\s*/g, ' ').trim();
      return { type: 'message', text: cleaned || 'Sorry, I had trouble processing that. Could you try again?' };
    }

    switch (parsed.action) {
      case 'create_note':
        return {
          type: 'create_note',
          text: parsed.text || 'Note created!',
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
          text: parsed.text || 'Task created!',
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
          text: parsed.text || 'Here are the tasks:',
          taskIds: parsed.taskIds || [],
        };
      case 'show_notes':
        return {
          type: 'show_notes',
          text: parsed.text || 'Here are the notes:',
          noteIds: parsed.noteIds || [],
        };
      default:
        return { type: 'message', text: parsed.text || raw.trim() };
    }
  } catch (error: any) {
    console.error('AI Chat error:', error);
    throw new Error(error?.message || 'Failed to get AI response.');
  }
}
