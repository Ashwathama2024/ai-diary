import { CategoryType, AIModel } from '@/types';

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_MODEL: AIModel = 'gpt-5-nano-2025-08-07';

// Module-level model that can be set from Settings
let _currentModel: AIModel = DEFAULT_MODEL;

export function setAIModel(model: AIModel): void {
  _currentModel = model;
}

export function getAIModel(): AIModel {
  return _currentModel;
}

interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function getApiKey(runtimeKey?: string): string {
  const key = runtimeKey || process.env.EXPO_PUBLIC_OPENAI_API_KEY || '';
  if (!key) throw new Error('OpenAI API key not configured. Add it in Settings → AI Assistant.');
  return key;
}

async function callOpenAI(messages: OpenAIMessage[], _temperature?: number, apiKey?: string): Promise<string> {
  const key = getApiKey(apiKey);

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: _currentModel,
        messages,
        max_completion_tokens: 4096,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'OpenAI API error');
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  } catch (error) {
    console.error('OpenAI API error:', error);
    throw error;
  }
}

/**
 * Generate a smart category suggestion based on note content
 */
export async function suggestCategory(title: string, content: string): Promise<CategoryType> {
  const prompt = `Based on this note, suggest ONE category from: work, personal, ideas, health, finance, learning, creative, archive.

Title: "${title}"
Content: "${content}"

Respond with ONLY the category name, nothing else.`;

  try {
    const response = await callOpenAI([
      {
        role: 'system',
        content: 'You are a helpful assistant that categorizes notes. Always respond with only the category name.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ]);

    const category = response.toLowerCase().trim() as CategoryType;
    const validCategories: CategoryType[] = ['work', 'personal', 'ideas', 'health', 'finance', 'learning', 'creative', 'archive'];
    
    return validCategories.includes(category) ? category : 'personal';
  } catch (error) {
    console.error('Error suggesting category:', error);
    return 'personal';
  }
}

/**
 * Generate task suggestions from natural language
 */
export async function generateTasksFromText(text: string): Promise<Array<{ title: string; description: string; priority: 'high' | 'medium' | 'low' }>> {
  const prompt = `Convert this text into structured tasks. Extract up to 3 actionable tasks.

Text: "${text}"

Respond in JSON format:
[
  { "title": "task title", "description": "brief description", "priority": "high|medium|low" }
]

Respond with ONLY valid JSON, no other text.`;

  try {
    const response = await callOpenAI([
      {
        role: 'system',
        content: 'You are a task generation assistant. Always respond with valid JSON only.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ], 0.5);

    const tasks = safeParseJSON(response);
    return Array.isArray(tasks) ? tasks.slice(0, 3) : [];
  } catch (error) {
    console.error('Error generating tasks:', error);
    return [];
  }
}

/**
 * Enhance note content with AI suggestions
 */
export async function enhanceNoteContent(title: string, content: string): Promise<string> {
  const prompt = `Enhance and improve this note while keeping the original meaning. Make it more clear, organized, and professional.

Title: "${title}"
Content: "${content}"

Provide only the enhanced content, no explanations.`;

  try {
    const response = await callOpenAI([
      {
        role: 'system',
        content: 'You are a writing assistant that enhances notes. Respond with only the enhanced content.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ]);

    return response;
  } catch (error) {
    console.error('Error enhancing note:', error);
    return content;
  }
}

/**
 * Summarize long note content
 */
export async function summarizeNote(content: string): Promise<string> {
  const prompt = `Summarize this note in 2-3 sentences:

"${content}"

Provide only the summary, no explanations.`;

  try {
    const response = await callOpenAI([
      {
        role: 'system',
        content: 'You are a summarization assistant. Respond with only the summary.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ]);

    return response;
  } catch (error) {
    console.error('Error summarizing note:', error);
    return content.substring(0, 100) + '...';
  }
}

/**
 * Suggest task priority based on content
 */
export async function suggestTaskPriority(title: string, description: string): Promise<'high' | 'medium' | 'low'> {
  const prompt = `Based on this task, suggest a priority level: high, medium, or low.

Title: "${title}"
Description: "${description}"

Respond with ONLY the priority level (high, medium, or low), nothing else.`;

  try {
    const response = await callOpenAI([
      {
        role: 'system',
        content: 'You are a task priority assistant. Always respond with only: high, medium, or low.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ]);

    const priority = response.toLowerCase().trim();
    return (priority === 'high' || priority === 'medium' || priority === 'low') ? priority : 'medium';
  } catch (error) {
    console.error('Error suggesting priority:', error);
    return 'medium';
  }
}

/**
 * Generate creative ideas based on a topic
 */
export async function generateIdeas(topic: string): Promise<string[]> {
  const prompt = `Generate 5 creative ideas related to: "${topic}"

Respond in JSON format:
["idea 1", "idea 2", "idea 3", "idea 4", "idea 5"]

Respond with ONLY valid JSON, no other text.`;

  try {
    const response = await callOpenAI([
      {
        role: 'system',
        content: 'You are a creative ideation assistant. Always respond with valid JSON array only.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ]);

    const ideas = safeParseJSON(response);
    return Array.isArray(ideas) ? ideas : [];
  } catch (error) {
    console.error('Error generating ideas:', error);
    return [];
  }
}

// ─── Safe JSON parser ──────────────────────────────────────────────────────

export function safeParseJSON(raw: string): any {
  // Strip markdown code fences
  let cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  // Try direct parse
  try { return JSON.parse(cleaned); } catch {}
  // Try extracting first JSON object
  const objStart = cleaned.indexOf('{');
  const objEnd = cleaned.lastIndexOf('}');
  if (objStart !== -1 && objEnd > objStart) {
    try { return JSON.parse(cleaned.slice(objStart, objEnd + 1)); } catch {}
  }
  // Try extracting JSON array
  const arrStart = cleaned.indexOf('[');
  const arrEnd = cleaned.lastIndexOf(']');
  if (arrStart !== -1 && arrEnd > arrStart) {
    try { return JSON.parse(cleaned.slice(arrStart, arrEnd + 1)); } catch {}
  }
  return null;
}

// ─── AI Command Bar ────────────────────────────────────────────────────────

export type NoteCommandAction =
  | { type: 'update_content'; content: string }
  | { type: 'update_category'; category: CategoryType }
  | { type: 'update_both'; content: string; category: CategoryType }
  | { type: 'create_tasks'; tasks: Array<{ title: string; description: string; priority: 'high' | 'medium' | 'low' }> }
  | { type: 'answer'; text: string };

/**
 * Natural language command interpreter for notes.
 * Handles commands like "put in work folder", "summarize this",
 * "make it shorter", "fix grammar", "translate to French", etc.
 */
export async function executeNoteCommand(
  command: string,
  title: string,
  content: string,
  category: string,
  apiKey: string,
): Promise<NoteCommandAction> {
  const VALID_CATEGORIES = ['work', 'personal', 'ideas', 'health', 'finance', 'learning', 'creative', 'archive'];

  const systemPrompt = `You are an AI assistant built into a notes app. The user can give you natural language commands about their note.

You must respond with ONLY a valid JSON object. No other text.

Available actions:
1. update_content — rewrite / edit the note text
2. update_category — move the note to a category
3. update_both — change both text and category
4. create_tasks — extract tasks from the note
5. answer — answer a question about the note

Valid categories: ${VALID_CATEGORIES.join(', ')}

Response format (always valid JSON, no markdown):
{ "action": "update_content", "content": "new note text here" }
{ "action": "update_category", "category": "work" }
{ "action": "update_both", "content": "new text", "category": "work" }
{ "action": "create_tasks", "tasks": [{ "title": "...", "description": "...", "priority": "high|medium|low" }] }
{ "action": "answer", "text": "answer here" }`;

  const userPrompt = `Current note:
Title: "${title}"
Category: "${category}"
Content: "${content}"

User command: "${command}"`;

  try {
    const raw = await callOpenAI(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      0.4,
      apiKey,
    );

    const parsed = safeParseJSON(raw);
    if (!parsed) {
      // Could not parse JSON — treat raw text as a plain answer
      return { type: 'answer', text: raw.trim() || 'AI returned an unexpected response.' };
    }

    switch (parsed.action) {
      case 'update_content':
        return { type: 'update_content', content: parsed.content };
      case 'update_category':
        if (VALID_CATEGORIES.includes(parsed.category)) {
          return { type: 'update_category', category: parsed.category as CategoryType };
        }
        break;
      case 'update_both':
        if (VALID_CATEGORIES.includes(parsed.category)) {
          return { type: 'update_both', content: parsed.content, category: parsed.category as CategoryType };
        }
        return { type: 'update_content', content: parsed.content };
      case 'create_tasks':
        return { type: 'create_tasks', tasks: parsed.tasks || [] };
      case 'answer':
        return { type: 'answer', text: parsed.text };
    }

    return { type: 'answer', text: 'Done! No changes needed.' };
  } catch (error: any) {
    console.error('executeNoteCommand error:', error);
    throw new Error(error?.message || 'AI command failed. Check your API key in Settings.');
  }
}

// ─── AI Command Bar for Tasks ───────────────────────────────────────────────

export type TaskCommandAction =
  | { type: 'update_description'; description: string }
  | { type: 'update_priority'; priority: 'high' | 'medium' | 'low' }
  | { type: 'update_category'; category: CategoryType }
  | { type: 'create_subtasks'; subtasks: Array<{ title: string; description: string; priority: 'high' | 'medium' | 'low' }> }
  | { type: 'update_all'; description?: string; priority?: 'high' | 'medium' | 'low'; category?: CategoryType }
  | { type: 'answer'; text: string };

export async function executeTaskCommand(
  command: string,
  title: string,
  description: string,
  category: string,
  priority: string,
  apiKey: string,
): Promise<TaskCommandAction> {
  const VALID_CATEGORIES = ['work', 'personal', 'ideas', 'health', 'finance', 'learning', 'creative', 'archive'];

  const systemPrompt = `You are an AI assistant built into a task management app. The user gives natural language commands about their task.

You must respond with ONLY a valid JSON object. No other text.

Available actions:
1. update_description — rewrite/add/improve the task description
2. update_priority — change the task priority
3. update_category — move the task to a different category
4. create_subtasks — break the task into subtasks
5. update_all — change multiple fields at once
6. answer — answer a question about the task

Valid categories: ${VALID_CATEGORIES.join(', ')}
Valid priorities: high, medium, low

Response format (always valid JSON, no markdown):
{ "action": "update_description", "description": "new description here" }
{ "action": "update_priority", "priority": "high" }
{ "action": "update_category", "category": "work" }
{ "action": "create_subtasks", "subtasks": [{ "title": "...", "description": "...", "priority": "medium" }] }
{ "action": "update_all", "description": "...", "priority": "high", "category": "work" }
{ "action": "answer", "text": "answer here" }`;

  const userPrompt = `Current task:
Title: "${title}"
Description: "${description}"
Category: "${category}"
Priority: "${priority}"

User command: "${command}"`;

  try {
    const raw = await callOpenAI(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      0.4,
      apiKey,
    );

    const parsed = safeParseJSON(raw);
    if (!parsed) {
      return { type: 'answer', text: raw.trim() || 'AI returned an unexpected response.' };
    }

    switch (parsed.action) {
      case 'update_description':
        return { type: 'update_description', description: parsed.description };
      case 'update_priority': {
        const p = parsed.priority?.toLowerCase();
        if (p === 'high' || p === 'medium' || p === 'low') return { type: 'update_priority', priority: p };
        break;
      }
      case 'update_category':
        if (VALID_CATEGORIES.includes(parsed.category)) return { type: 'update_category', category: parsed.category as CategoryType };
        break;
      case 'create_subtasks':
        return { type: 'create_subtasks', subtasks: parsed.subtasks || [] };
      case 'update_all':
        return {
          type: 'update_all',
          description: parsed.description,
          priority: ['high', 'medium', 'low'].includes(parsed.priority) ? parsed.priority : undefined,
          category: VALID_CATEGORIES.includes(parsed.category) ? parsed.category as CategoryType : undefined,
        };
      case 'answer':
        return { type: 'answer', text: parsed.text };
    }

    return { type: 'answer', text: 'Done! No changes needed.' };
  } catch (error: any) {
    console.error('executeTaskCommand error:', error);
    throw new Error(error?.message || 'AI command failed. Check your API key in Settings.');
  }
}
