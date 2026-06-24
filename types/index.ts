// Note types
export type CategoryType = 'work' | 'personal' | 'ideas' | 'health' | 'finance' | 'learning' | 'creative' | 'archive';

export interface Category {
  id: string;
  name: string;
  color: CategoryType;
  createdAt: number;
}

export interface SubFolder {
  id: string;
  name: string;
  category: CategoryType;
  icon?: string;
  color?: string;
  createdAt: number;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size?: number;
  /** Local file uri (native) or blob/data uri (web). */
  uri: string;
  createdAt: number;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: CategoryType;
  subfolderId?: string;
  attachments?: Attachment[];
  /** Pinned to the Reminders board on the dashboard. */
  remind?: boolean;
  textColor: string;
  backgroundColor: string;
  fontStyle: 'regular' | 'bold' | 'italic' | 'monospace';
  fontFamily: 'default' | 'serif' | 'monospace' | 'handwriting';
  fontSize: number;
  createdAt: number;
  updatedAt: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  category: CategoryType;
  subfolderId?: string;
  parentTaskId?: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  dueDate?: number;
  /** When true (and a due date is set), schedule a phone reminder. */
  notify?: boolean;
  /** Pinned to the Reminders board on the dashboard. */
  remind?: boolean;
  /** Id of the scheduled local notification. */
  notificationId?: string;
  createdAt: number;
  updatedAt: number;
}

export type AIModel =
  | 'gpt-5-nano-2025-08-07'
  | 'gpt-4.1-nano-2025-04-14'
  | 'gpt-4o-mini'
  | 'gpt-4o'
  | 'gpt-4.1-mini-2025-04-14'
  | 'gpt-4.1-2025-04-14';

export type WhisperModel = 'whisper-1' | 'gpt-4o-transcribe' | 'gpt-4o-mini-transcribe';

export interface AppSettings {
  theme: 'light' | 'dark' | 'auto';
  /** Predefined visual theme id (see lib/themes.ts). */
  themeId?: string;
  /** Master switch for task reminder notifications. */
  notificationsEnabled?: boolean;
  /** Master switch for the proactive Pulse layer. */
  pulseEnabled?: boolean;
  /** True once the user has seen the first-run guide. */
  onboarded?: boolean;
  defaultFontSize: number;
  defaultFontFamily: 'default' | 'serif' | 'monospace' | 'handwriting';
  accentColor?: string;
  openaiApiKey?: string;
  aiModel?: AIModel;
  whisperModel?: WhisperModel;
}

// ─── Pulse (proactive second-brain layer) ───────────────────────────────────
export type NudgeKind =
  | 'forgotten_tasks'
  | 'unfollowed_ideas'
  | 'stale_notes'
  | 'topic_burst'
  | 'momentum'
  | 'resurface'
  | 'ai_theme'
  | 'ai_followup'
  | 'ai_suggestion';

/** A single proactive insight Lumi surfaces and the user can tap to discuss. */
export interface Nudge {
  id: string;
  kind: NudgeKind;
  source: 'heuristic' | 'ai';
  /** MaterialIcons glyph name. */
  icon: string;
  title: string;
  body: string;
  refType: 'note' | 'task' | 'cluster' | 'theme';
  /** Ids of the notes/tasks this nudge is about. */
  refIds: string[];
  /** Opening message the AI page sends when the nudge is tapped. */
  starterPrompt: string;
  /** Higher sorts first. */
  priority: number;
  createdAt: number;
}
