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

export interface Note {
  id: string;
  title: string;
  content: string;
  category: CategoryType;
  subfolderId?: string;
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
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'auto';
  defaultFontSize: number;
  defaultFontFamily: 'default' | 'serif' | 'monospace' | 'handwriting';
  accentColor?: string;
  openaiApiKey?: string;
}
