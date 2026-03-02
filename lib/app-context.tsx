import React, { createContext, useContext, useEffect, useState } from 'react';
import { Note, Task, Category, AppSettings } from '@/types';
import {
  getNotes,
  getTasks,
  getCategories,
  getSettings,
  saveNote,
  deleteNote,
  saveTask,
  deleteTask,
  saveCategory,
  deleteCategory,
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
  const [settings, setSettings] = useState<AppSettings>({ theme: 'auto', defaultFontSize: 16, defaultFontFamily: 'default' });
  const [isLoading, setIsLoading] = useState(true);

  // Load initial data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [notesData, tasksData, categoriesData, settingsData] = await Promise.all([
          getNotes(),
          getTasks(),
          getCategories(),
          getSettings(),
        ]);
        setNotes(notesData);
        setTasks(tasksData);
        setCategories(categoriesData);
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
    setTasks(prev => prev.filter(t => t.id !== id));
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
