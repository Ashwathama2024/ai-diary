import React, { createContext, useContext, useEffect, useState } from 'react';
import { Note, Task, Category, SubFolder, AppSettings } from '@/types';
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
  const [settings, setSettings] = useState<AppSettings>({ theme: 'auto', defaultFontSize: 16, defaultFontFamily: 'default' });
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
    await deleteNote(id);
    setNotes(prev => prev.filter(n => n.id !== id));
  };

  // Tasks operations
  const addTask = async (task: Task) => {
    await saveTask(task);
    setTasks(prev => [...prev, task]);
  };

  const updateTask = async (task: Task) => {
    await saveTask(task);
    setTasks(prev => prev.map(t => t.id === task.id ? task : t));
  };

  const removeTask = async (id: string) => {
    await deleteTask(id);
    // Also remove child subtasks
    const childIds = tasks.filter(t => t.parentTaskId === id).map(t => t.id);
    for (const cid of childIds) {
      await deleteTask(cid);
    }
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
