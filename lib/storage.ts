import AsyncStorage from '@react-native-async-storage/async-storage';
import { Note, Task, Category, SubFolder, AppSettings, Nudge } from '@/types';

const NOTES_KEY = 'notes_app_notes';
const TASKS_KEY = 'notes_app_tasks';
const CATEGORIES_KEY = 'notes_app_categories';
const SUBFOLDERS_KEY = 'notes_app_subfolders';
const SETTINGS_KEY = 'notes_app_settings';
const PULSE_AI_KEY = 'lumi_pulse_ai';
const PULSE_DISMISSED_KEY = 'lumi_pulse_dismissed';

// Default categories
const DEFAULT_CATEGORIES: Category[] = [
  { id: '1', name: 'Work', color: 'work', createdAt: Date.now() },
  { id: '2', name: 'Personal', color: 'personal', createdAt: Date.now() },
  { id: '3', name: 'Ideas', color: 'ideas', createdAt: Date.now() },
  { id: '4', name: 'Health', color: 'health', createdAt: Date.now() },
];

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  defaultFontSize: 16,
  defaultFontFamily: 'default',
};

// Notes operations
export async function getNotes(): Promise<Note[]> {
  try {
    const data = await AsyncStorage.getItem(NOTES_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error reading notes:', error);
    return [];
  }
}

export async function saveNote(note: Note): Promise<void> {
  try {
    const notes = await getNotes();
    const index = notes.findIndex(n => n.id === note.id);
    if (index >= 0) {
      notes[index] = note;
    } else {
      notes.push(note);
    }
    await AsyncStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch (error) {
    console.error('Error saving note:', error);
  }
}

export async function deleteNote(id: string): Promise<void> {
  try {
    const notes = await getNotes();
    const filtered = notes.filter(n => n.id !== id);
    await AsyncStorage.setItem(NOTES_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error deleting note:', error);
  }
}

// Tasks operations
export async function getTasks(): Promise<Task[]> {
  try {
    const data = await AsyncStorage.getItem(TASKS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error reading tasks:', error);
    return [];
  }
}

export async function saveTask(task: Task): Promise<void> {
  try {
    const tasks = await getTasks();
    const index = tasks.findIndex(t => t.id === task.id);
    if (index >= 0) {
      tasks[index] = task;
    } else {
      tasks.push(task);
    }
    await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  } catch (error) {
    console.error('Error saving task:', error);
  }
}

export async function deleteTask(id: string): Promise<void> {
  try {
    const tasks = await getTasks();
    const filtered = tasks.filter(t => t.id !== id);
    await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error deleting task:', error);
  }
}

// Categories operations
export async function getCategories(): Promise<Category[]> {
  try {
    const data = await AsyncStorage.getItem(CATEGORIES_KEY);
    if (data) {
      return JSON.parse(data);
    }
    // Initialize with default categories
    await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(DEFAULT_CATEGORIES));
    return DEFAULT_CATEGORIES;
  } catch (error) {
    console.error('Error reading categories:', error);
    return DEFAULT_CATEGORIES;
  }
}

export async function saveCategory(category: Category): Promise<void> {
  try {
    const categories = await getCategories();
    const index = categories.findIndex(c => c.id === category.id);
    if (index >= 0) {
      categories[index] = category;
    } else {
      categories.push(category);
    }
    await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
  } catch (error) {
    console.error('Error saving category:', error);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    const categories = await getCategories();
    const filtered = categories.filter(c => c.id !== id);
    await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error deleting category:', error);
  }
}

// SubFolder operations
export async function getSubFolders(): Promise<SubFolder[]> {
  try {
    const data = await AsyncStorage.getItem(SUBFOLDERS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error reading subfolders:', error);
    return [];
  }
}

export async function saveSubFolder(subfolder: SubFolder): Promise<void> {
  try {
    const subfolders = await getSubFolders();
    const index = subfolders.findIndex(s => s.id === subfolder.id);
    if (index >= 0) {
      subfolders[index] = subfolder;
    } else {
      subfolders.push(subfolder);
    }
    await AsyncStorage.setItem(SUBFOLDERS_KEY, JSON.stringify(subfolders));
  } catch (error) {
    console.error('Error saving subfolder:', error);
  }
}

export async function deleteSubFolder(id: string): Promise<void> {
  try {
    const subfolders = await getSubFolders();
    const filtered = subfolders.filter(s => s.id !== id);
    await AsyncStorage.setItem(SUBFOLDERS_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error deleting subfolder:', error);
  }
}

// Settings operations
export async function getSettings(): Promise<AppSettings> {
  try {
    const data = await AsyncStorage.getItem(SETTINGS_KEY);
    return data ? JSON.parse(data) : DEFAULT_SETTINGS;
  } catch (error) {
    console.error('Error reading settings:', error);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Error saving settings:', error);
  }
}

// ─── Pulse (cached AI nudges + dismissed ids) ────────────────────────────────
export interface PulseAiCache {
  nudges: Nudge[];
  lastRun: number;
}

export async function getPulseAiCache(): Promise<PulseAiCache | null> {
  try {
    const data = await AsyncStorage.getItem(PULSE_AI_KEY);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('Error reading pulse cache:', error);
    return null;
  }
}

export async function savePulseAiCache(cache: PulseAiCache): Promise<void> {
  try {
    await AsyncStorage.setItem(PULSE_AI_KEY, JSON.stringify(cache));
  } catch (error) {
    console.error('Error saving pulse cache:', error);
  }
}

export async function getDismissedNudges(): Promise<string[]> {
  try {
    const data = await AsyncStorage.getItem(PULSE_DISMISSED_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error reading dismissed nudges:', error);
    return [];
  }
}

export async function saveDismissedNudges(ids: string[]): Promise<void> {
  try {
    // keep the list bounded so it can't grow forever
    const bounded = ids.slice(-200);
    await AsyncStorage.setItem(PULSE_DISMISSED_KEY, JSON.stringify(bounded));
  } catch (error) {
    console.error('Error saving dismissed nudges:', error);
  }
}
