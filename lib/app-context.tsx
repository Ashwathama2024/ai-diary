import React, { createContext, useContext, useEffect, useState } from 'react';
import { Note, Task, Category, SubFolder, AppSettings } from '@/types';
import { Platform } from 'react-native';
import { setAIModel } from './openai-service';
import { cancelTaskNotification, scheduleTaskNotification, scheduleResurfaceDigest, cancelResurfaceDigest } from './notifications';
import { deleteAttachmentFiles } from './attachments';
import {
  getNotes,
  getTasks,
  getCategories,
  getSubFolders,
  getSettings,
  saveNote,
  deleteNote,
  saveTask,
  deleteTask,
  saveCategory,
  deleteCategory,
  saveSubFolder,
  deleteSubFolder,
  saveSettings,
} from './storage';

interface AppContextType {
  // Notes
  notes: Note[];
  addNote: (note: Note) => Promise<void>;
  updateNote: (note: Note) => Promise<void>;
  removeNote: (id: string) => Promise<void>;

  // Tasks
  tasks: Task[];
  addTask: (task: Task) => Promise<void>;
  updateTask: (task: Task) => Promise<void>;
  removeTask: (id: string) => Promise<void>;

  // Categories
  categories: Category[];
  addCategory: (category: Category) => Promise<void>;
  updateCategory: (category: Category) => Promise<void>;
  removeCategory: (id: string) => Promise<void>;

  // SubFolders
  subFolders: SubFolder[];
  addSubFolder: (subfolder: SubFolder) => Promise<void>;
  updateSubFolder: (subfolder: SubFolder) => Promise<void>;
  removeSubFolder: (id: string) => Promise<void>;

  // Settings
  settings: AppSettings;
  updateSettings: (settings: AppSettings) => Promise<void>;

  // Loading state
  isLoading: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subFolders, setSubFolders] = useState<SubFolder[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ theme: 'dark', defaultFontSize: 16, defaultFontFamily: 'default' });
  const [isLoading, setIsLoading] = useState(true);

  // Load initial data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [notesData, tasksData, categoriesData, subFoldersData, settingsData] = await Promise.all([
          getNotes(),
          getTasks(),
          getCategories(),
          getSubFolders(),
          getSettings(),
        ]);
        setNotes(notesData);
        setTasks(tasksData);
        setCategories(categoriesData);
        setSubFolders(subFoldersData);
        setSettings(settingsData);
        // Sync AI model on startup
        if (settingsData.aiModel) setAIModel(settingsData.aiModel);
        // Spaced resurfacing daily push (opt-in via notifications + pulse toggles)
        if (Platform.OS !== 'web') {
          if (settingsData.notificationsEnabled !== false && settingsData.pulseEnabled !== false) {
            scheduleResurfaceDigest();
          } else {
            cancelResurfaceDigest();
          }
        }
      } catch (error) {
        console.error('Error loading app data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  // Notes operations
  const addNote = async (note: Note) => {
    await saveNote(note);
    setNotes(prev => [...prev, note]);
  };

  const updateNote = async (note: Note) => {
    await saveNote(note);
    setNotes(prev => prev.map(n => n.id === note.id ? note : n));
  };

  const removeNote = async (id: string) => {
    const target = notes.find(n => n.id === id);
    await deleteAttachmentFiles(target?.attachments);
    await deleteNote(id);
    setNotes(prev => prev.filter(n => n.id !== id));
  };

  // Tasks operations — schedule/cancel a phone reminder when the task opts in
  // (task.notify) and reminders are enabled globally.
  const remindersOn = () => settings.notificationsEnabled !== false;

  const addTask = async (task: Task) => {
    const notificationId = remindersOn() ? await scheduleTaskNotification(task) : undefined;
    const finalTask = notificationId ? { ...task, notificationId } : task;
    await saveTask(finalTask);
    setTasks(prev => [...prev, finalTask]);
  };

  const updateTask = async (task: Task) => {
    const existing = tasks.find(t => t.id === task.id);
    await cancelTaskNotification(existing?.notificationId);
    const notificationId = remindersOn() ? await scheduleTaskNotification(task) : undefined;
    const finalTask = { ...task, notificationId };
    await saveTask(finalTask);
    setTasks(prev => prev.map(t => t.id === task.id ? finalTask : t));
  };

  const removeTask = async (id: string) => {
    const target = tasks.find(t => t.id === id);
    await cancelTaskNotification(target?.notificationId);
    // Also remove child subtasks (and their reminders)
    const children = tasks.filter(t => t.parentTaskId === id);
    for (const child of children) {
      await cancelTaskNotification(child.notificationId);
      await deleteTask(child.id);
    }
    await deleteTask(id);
    setTasks(prev => prev.filter(t => t.id !== id && t.parentTaskId !== id));
  };

  // Categories operations
  const addCategory = async (category: Category) => {
    await saveCategory(category);
    setCategories(prev => [...prev, category]);
  };

  const updateCategory = async (category: Category) => {
    await saveCategory(category);
    setCategories(prev => prev.map(c => c.id === category.id ? category : c));
  };

  const removeCategory = async (id: string) => {
    await deleteCategory(id);
    setCategories(prev => prev.filter(c => c.id !== id));
  };

  // SubFolder operations
  const addSubFolder = async (subfolder: SubFolder) => {
    await saveSubFolder(subfolder);
    setSubFolders(prev => [...prev, subfolder]);
  };

  const updateSubFolder = async (subfolder: SubFolder) => {
    await saveSubFolder(subfolder);
    setSubFolders(prev => prev.map(s => s.id === subfolder.id ? subfolder : s));
  };

  const removeSubFolder = async (id: string) => {
    await deleteSubFolder(id);
    setSubFolders(prev => prev.filter(s => s.id !== id));
    // Clear subfolderId from notes/tasks that used this subfolder
    const affectedNotes = notes.filter(n => n.subfolderId === id);
    for (const n of affectedNotes) {
      const updated = { ...n, subfolderId: undefined };
      await saveNote(updated);
    }
    setNotes(prev => prev.map(n => n.subfolderId === id ? { ...n, subfolderId: undefined } : n));
    const affectedTasks = tasks.filter(t => t.subfolderId === id);
    for (const t of affectedTasks) {
      const updated = { ...t, subfolderId: undefined };
      await saveTask(updated);
    }
    setTasks(prev => prev.map(t => t.subfolderId === id ? { ...t, subfolderId: undefined } : t));
  };

  // Settings operations
  const updateSettings = async (newSettings: AppSettings) => {
    await saveSettings(newSettings);
    setSettings(newSettings);
  };

  const value: AppContextType = {
    notes,
    addNote,
    updateNote,
    removeNote,
    tasks,
    addTask,
    updateTask,
    removeTask,
    categories,
    addCategory,
    updateCategory,
    removeCategory,
    subFolders,
    addSubFolder,
    updateSubFolder,
    removeSubFolder,
    settings,
    updateSettings,
    isLoading,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within AppProvider');
  }
  return context;
}
