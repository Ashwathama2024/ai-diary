import { Note, Task, SubFolder, CategoryType } from '@/types';
import { safeParseJSON } from './openai-service';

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

// ─── Context builder ───────────────────────────────────────────────────────

function buildContext(notes: Note[], tasks: Task[], subFolders: SubFolder[]): string {
  const now = new Date();
  const todayStr = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const todayEnd = todayStart + 86400000;
  const yesterdayStart = todayStart - 86400000;

  // Summarize notes (last 20)
  const recentNotes = [...notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 20);
  const notesSummary = recentNotes.map(n => {
    const date = new Date(n.updatedAt);
    const dateStr = date.getTime() >= todayStart ? 'today' : date.getTime() >= yesterdayStart ? 'yesterday' : date.toLocaleDateString();
    const sf = n.subfolderId ? subFolders.find(s => s.id === n.subfolderId)?.name : null;
    return `- [${n.id}] "${n.title}" (${n.category}${sf ? '/' + sf : ''}, ${dateStr}): ${n.content.substring(0, 80)}...`;
  }).join('\n');

  // Summarize tasks
  const pendingTasks = tasks.filter(t => !t.completed && !t.parentTaskId);
  const todayTasks = tasks.filter(t => t.dueDate && t.dueDate >= todayStart && t.dueDate < todayEnd && !t.completed);
  const tasksSummary = pendingTasks.slice(0, 20).map(t => {
    const sub = tasks.filter(s => s.parentTaskId === t.id);
    const subInfo = sub.length > 0 ? ` (${sub.filter(s => s.completed).length}/${sub.length} subtasks)` : '';
    const due = t.dueDate ? `, due: ${new Date(t.dueDate).toLocaleDateString()}` : '';
    const sf = t.subfolderId ? subFolders.find(s => s.id === t.subfolderId)?.name : null;
    return `- [${t.id}] "${t.title}" (${t.category}${sf ? '/' + sf : ''}, ${t.priority}${due})${subInfo}`;
  }).join('\n');

  // Subfolders
  const foldersList = subFolders.map(sf => `- "${sf.name}" in ${sf.category}`).join('\n');

  return `Today is ${todayStr}. Current time: ${now.toLocaleTimeString()}.

USER'S DIARY DATA:

Notes (${notes.length} total, showing recent):
${notesSummary || '(no notes yet)'}

Pending Tasks (${pendingTasks.length} pending, ${tasks.filter(t => t.completed).length} completed):
${tasksSummary || '(no pending tasks)'}

Tasks due today: ${todayTasks.length > 0 ? todayTasks.map(t => `"${t.title}"`).join(', ') : 'none'}

Subfolders:
${foldersList || '(none created yet)'}

Categories available: work, personal, ideas, health, finance, learning, creative, archive`;
}

// ─── System prompt ─────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are the AI assistant inside "AI Diary", a personal notes and tasks app. You help the user manage their diary, notes, and tasks through natural conversation.

You MUST respond with ONLY a valid JSON object. No markdown, no extra text.

Available actions:

1. message — reply with text (for questions, summaries, suggestions)
   { "action": "message", "text": "your response here" }

2. create_note — create a new note for the user
   { "action": "create_note", "text": "confirmation message", "note": { "title": "...", "content": "...", "category": "work" } }

3. create_task — create a new task
   { "action": "create_task", "text": "confirmation message", "task": { "title": "...", "description": "...", "category": "work", "priority": "medium", "dueDate": "2026-03-06" } }
   dueDate is optional, use ISO date format YYYY-MM-DD.

4. show_tasks — highlight specific tasks from the user's list (use their IDs)
   { "action": "show_tasks", "text": "Here are your tasks for today...", "taskIds": ["id1", "id2"] }

5. show_notes — highlight specific notes (use their IDs)
   { "action": "show_notes", "text": "Here are your recent work notes...", "noteIds": ["id1", "id2"] }

Guidelines:
- When the user says "note this" or "write down" → create_note
- When the user says "add task" or "remind me" → create_task
- When asking about "today's plan", "what's up today", "my schedule" → show relevant tasks/notes
- When asking "what did I write" → show relevant notes
- When asking to summarize → message with summary text
- Pick the best category from context. Default to "personal" if unclear.
- Draft proper well-written content for notes, not just raw user input.
- Be warm, helpful, and concise.`;

// ─── Main chat function ────────────────────────────────────────────────────

export async function sendChatMessage(
  userMessage: string,
  chatHistory: ChatMessage[],
  notes: Note[],
  tasks: Task[],
  subFolders: SubFolder[],
  apiKey: string,
): Promise<ChatAction> {
  if (!apiKey) throw new Error('OpenAI API key not configured. Add it in Settings.');

  const context = buildContext(notes, tasks, subFolders);

  // Build conversation messages
  const messages: Array<{ role: string; content: string }> = [
    { role: 'system', content: SYSTEM_PROMPT + '\n\n' + context },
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
        model: 'gpt-5-nano-2025-08-07',
        messages,
        max_completion_tokens: 2048,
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
      return { type: 'message', text: raw.trim() || 'I got a bit confused. Could you try rephrasing?' };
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
