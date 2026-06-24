import {
  ScrollView, Text, View, TouchableOpacity, TextInput, Alert,
  KeyboardAvoidingView, Platform, Modal, ActivityIndicator, Animated, Switch,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useEffect, useRef, useCallback } from "react";
import { Task, CategoryType, SubFolder } from "@/types";
import * as Haptics from "expo-haptics";
import { executeTaskCommand, TaskCommandAction } from "@/lib/openai-service";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CATEGORY_COLORS, CATEGORY_META, PRIORITY_META, contrastText } from "@/lib/category-colors";
import { RemindToggle } from "@/components/remind-toggle";

const TASK_QUICK_COMMANDS = [
  { label: 'Subtasks', icon: 'account-tree' as const, cmd: 'break this task into 3-5 actionable subtasks' },
  { label: 'Set priority', icon: 'flag' as const, cmd: 'analyze this task and suggest the best priority level' },
  { label: 'Description', icon: 'description' as const, cmd: 'write a clear, detailed description for this task' },
  { label: 'Time estimate', icon: 'timer' as const, cmd: 'estimate how long this task will take and add it to the description' },
  { label: 'Move category', icon: 'drive-file-move' as const, cmd: 'suggest the best category for this task' },
  { label: 'Simplify', icon: 'compress' as const, cmd: 'simplify and clarify this task description' },
];

export default function TaskEditorScreen() {
  const router = useRouter();
  const { id, parentId, parentCategory } = useLocalSearchParams<{ id?: string; parentId?: string; parentCategory?: string }>();
  const { tasks, addTask, updateTask, settings, subFolders } = useAppContext();
  const colors = useColors();
  const accent = settings.accentColor || colors.primary;
  const onAccent = contrastText(accent);

  // ── Core state ──
  const [title, setTitle]           = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory]     = useState<CategoryType>(parentCategory as CategoryType || 'personal');
  const [subfolderId, setSubfolderId] = useState<string | undefined>(undefined);
  const [parentTaskId, setParentTaskId] = useState<string | undefined>(parentId || undefined);
  const [priority, setPriority]     = useState<'high' | 'medium' | 'low'>('medium');
  const [dueDate, setDueDate]       = useState<number | undefined>(undefined);
  const [notify, setNotify]         = useState(false);
  const [remind, setRemind]         = useState(false);
  const [completed, setCompleted]   = useState(false);

  // ── View / Edit mode ──
  const [viewMode, setViewMode] = useState<'view' | 'edit'>(id ? 'view' : 'edit');

  // ── AI state ──
  const [showAI, setShowAI] = useState(false);
  const [aiCommand, setAiCommand] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<TaskCommandAction | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!settings.openaiApiKey) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.12, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [settings.openaiApiKey]);

  // Reset on every focus so opening "New task" is always blank (never the last edited).
  useFocusEffect(
    useCallback(() => {
      if (id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
          setTitle(task.title);
          setDescription(task.description);
          setCategory(task.category);
          setSubfolderId(task.subfolderId);
          setParentTaskId(task.parentTaskId);
          setPriority(task.priority);
          setDueDate(task.dueDate);
          setNotify(task.notify ?? false);
          setRemind(task.remind ?? false);
          setCompleted(task.completed);
          setViewMode('view');
        }
      } else {
        setTitle('');
        setDescription('');
        setCategory(parentCategory as CategoryType || 'personal');
        setSubfolderId(undefined);
        setParentTaskId(parentId || undefined);
        setPriority('medium');
        setDueDate(undefined);
        setNotify(false);
        setRemind(false);
        setCompleted(false);
        setShowAI(false);
        setAiResult(null);
        setAiCommand('');
        setViewMode('edit');
      }
    }, [id, parentId, parentCategory]),
  );

  // Cold deep-link safety: hydrate when data loads after focus (e.g. notification
  // tap on a cold start). View mode only — never clobbers in-progress edits.
  useEffect(() => {
    if (!id || viewMode !== 'view') return;
    const task = tasks.find(t => t.id === id);
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setCategory(task.category);
      setSubfolderId(task.subfolderId);
      setParentTaskId(task.parentTaskId);
      setPriority(task.priority);
      setDueDate(task.dueDate);
      setNotify(task.notify ?? false);
      setRemind(task.remind ?? false);
      setCompleted(task.completed);
    }
  }, [id, tasks, viewMode]);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please enter a task title');
      return;
    }
    const task: Task = {
      id: id || Date.now().toString(),
      title: title.trim(),
      description,
      category,
      subfolderId,
      parentTaskId,
      priority,
      dueDate,
      notify,
      remind,
      completed,
      createdAt: id ? (tasks.find(t => t.id === id)?.createdAt || Date.now()) : Date.now(),
      updatedAt: Date.now(),
    };
    try {
      if (id) { await updateTask(task); } else { await addTask(task); }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save task');
    }
  };

  // Pin/unpin to the Reminders board. Persists immediately for an existing task.
  const toggleRemind = () => {
    const next = !remind;
    setRemind(next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (id) {
      const existing = tasks.find(t => t.id === id);
      if (existing) updateTask({ ...existing, remind: next, updatedAt: Date.now() });
    }
  };

  // ── AI functions ──
  const runAiCommand = async (cmd: string) => {
    if (!cmd.trim()) return;
    const apiKey = settings.openaiApiKey;
    if (!apiKey) {
      Alert.alert('API Key Required', 'Go to Settings and add your OpenAI API key.');
      return;
    }
    setAiLoading(true);
    setAiResult(null);
    try {
      const result = await executeTaskCommand(cmd, title, description, category, priority, apiKey);
      setAiResult(result);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (err: any) {
      Alert.alert('AI Error', err.message || 'Something went wrong.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiResult = async () => {
    if (!aiResult) return;
    if (aiResult.type === 'update_description') {
      setDescription(aiResult.description);
    } else if (aiResult.type === 'update_priority') {
      setPriority(aiResult.priority);
    } else if (aiResult.type === 'update_category') {
      setCategory(aiResult.category);
    } else if (aiResult.type === 'update_all') {
      if (aiResult.description) setDescription(aiResult.description);
      if (aiResult.priority) setPriority(aiResult.priority);
      if (aiResult.category) setCategory(aiResult.category);
    } else if (aiResult.type === 'create_subtasks') {
      for (const st of aiResult.subtasks) {
        await addTask({
          id: Date.now().toString() + Math.random(),
          title: st.title,
          description: st.description,
          category,
          parentTaskId: id || undefined,
          priority: st.priority,
          completed: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
      Alert.alert('Subtasks Created', `${aiResult.subtasks.length} subtask(s) added.`);
    }
    setAiResult(null);
    setAiCommand('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const priorityMeta = PRIORITY_META[priority];

  // ═══════════════════════════════════════════════════════════════════════════
  // ── RENDER ─────────────────────────────────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════════════

  return (
    <ScreenContainer style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* ── HEADER ─────────────────────────────────────────── */}
        <View style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10,
          borderBottomWidth: 1, borderBottomColor: colors.border,
          backgroundColor: colors.background,
        }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: 40, height: 40, borderRadius: 20,
              backgroundColor: colors.surface,
              alignItems: 'center', justifyContent: 'center',
            }}
            activeOpacity={0.7}
          >
            <MaterialIcons name="arrow-back" size={22} color={colors.foreground} />
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MaterialIcons name="task-alt" size={16} color={accent} />
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.foreground }}>
              {viewMode === 'view' ? 'Task Details' : id ? 'Edit Task' : parentTaskId ? 'New Subtask' : 'New Task'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <RemindToggle active={remind} accent={accent} onToggle={toggleRemind} />
            {viewMode === 'view' ? (
              <TouchableOpacity
                onPress={() => setViewMode('edit')}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 6,
                  paddingHorizontal: 16, paddingVertical: 10,
                  borderRadius: 20, backgroundColor: accent,
                }}
                activeOpacity={0.8}
              >
                <MaterialIcons name="edit" size={16} color={onAccent} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: onAccent }}>Edit</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={handleSave}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 6,
                  paddingHorizontal: 16, paddingVertical: 10,
                  borderRadius: 20, backgroundColor: accent,
                }}
                activeOpacity={0.8}
              >
                <MaterialIcons name="check" size={16} color={onAccent} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: onAccent }}>Save</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* ── VIEW MODE ─────────────────────────────────────────────── */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        {viewMode === 'view' ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, padding: 20, gap: 16, paddingBottom: 40 }}>
            {/* Title */}
            <Text style={{ fontSize: 22, fontWeight: '700', color: colors.foreground }}>{title || 'Untitled'}</Text>

            {/* Metadata badges */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 4,
                paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
                backgroundColor: priorityMeta.color + '20',
              }}>
                <MaterialIcons name={priorityMeta.icon} size={14} color={priorityMeta.color} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: priorityMeta.color }}>{priorityMeta.label} Priority</Text>
              </View>
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 4,
                paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
                backgroundColor: (CATEGORY_COLORS[category] || accent) + '20',
              }}>
                <MaterialIcons name={CATEGORY_META[category]?.icon || 'folder'} size={14} color={CATEGORY_COLORS[category] || accent} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: CATEGORY_COLORS[category] || accent, textTransform: 'capitalize' }}>{category}</Text>
              </View>
              {dueDate && (
                <View style={{
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
                  backgroundColor: accent + '15',
                }}>
                  <MaterialIcons name="event" size={14} color={accent} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: accent }}>
                    {new Date(dueDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </Text>
                </View>
              )}
            </View>

            {/* Status */}
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 8,
              padding: 12, borderRadius: 12,
              backgroundColor: completed ? '#10B981' + '12' : colors.surface,
              borderWidth: 1, borderColor: completed ? '#10B981' : colors.border,
            }}>
              <MaterialIcons
                name={completed ? 'check-circle' : 'radio-button-unchecked'}
                size={20} color={completed ? '#10B981' : colors.muted}
              />
              <Text style={{ fontSize: 14, fontWeight: '600', color: completed ? '#10B981' : colors.foreground }}>
                {completed ? 'Completed' : 'Pending'}
              </Text>
            </View>

            {/* Description */}
            {description ? (
              <View style={{
                backgroundColor: colors.surface, borderRadius: 16,
                borderWidth: 1, borderColor: colors.border, padding: 16,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <MaterialIcons name="notes" size={14} color={colors.muted} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>Description</Text>
                </View>
                <Text style={{ fontSize: 15, color: colors.foreground, lineHeight: 24 }}>{description}</Text>
              </View>
            ) : (
              <View style={{
                backgroundColor: colors.surface, borderRadius: 16,
                borderWidth: 1, borderColor: colors.border, padding: 16,
                alignItems: 'center',
              }}>
                <Text style={{ fontSize: 13, color: colors.muted, fontStyle: 'italic' }}>No description added</Text>
              </View>
            )}

            {/* Subfolder */}
            {subfolderId && (() => {
              const sf = subFolders.find(s => s.id === subfolderId);
              return sf ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MaterialIcons name="folder-open" size={14} color={accent} />
                  <Text style={{ fontSize: 13, color: accent, fontWeight: '500' }}>{sf.name}</Text>
                </View>
              ) : null;
            })()}

            {/* Subtasks */}
            {(() => {
              const subtasks = tasks.filter(t => t.parentTaskId === id);
              if (subtasks.length === 0) return null;
              return (
                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>
                    Subtasks ({subtasks.filter(s => s.completed).length}/{subtasks.length})
                  </Text>
                  {subtasks.map(st => (
                    <TouchableOpacity
                      key={st.id}
                      onPress={() => router.push({ pathname: '/(tabs)/task-editor', params: { id: st.id } })}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 4 }}
                    >
                      <MaterialIcons
                        name={st.completed ? 'check-circle' : 'radio-button-unchecked'}
                        size={18} color={st.completed ? '#10B981' : colors.muted}
                      />
                      <Text style={{
                        flex: 1, fontSize: 14, color: st.completed ? colors.muted : colors.foreground,
                        textDecorationLine: st.completed ? 'line-through' : 'none',
                      }}>{st.title}</Text>
                      <MaterialIcons name="chevron-right" size={16} color={colors.muted} />
                    </TouchableOpacity>
                  ))}
                </View>
              );
            })()}

            {/* Parent task */}
            {parentTaskId && (() => {
              const parent = tasks.find(t => t.id === parentTaskId);
              return parent ? (
                <View style={{
                  flexDirection: 'row', alignItems: 'center', gap: 8,
                  backgroundColor: accent + '0D', borderRadius: 12, padding: 12,
                  borderWidth: 1, borderColor: accent + '25',
                }}>
                  <MaterialIcons name="subdirectory-arrow-right" size={16} color={accent} />
                  <Text style={{ fontSize: 13, color: accent }}>Subtask of: </Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.foreground }}>{parent.title}</Text>
                </View>
              ) : null;
            })()}
          </ScrollView>

        ) : (
        /* ═══════════════════════════════════════════════════════════════ */
        /* ── EDIT MODE ──────────────────────────────────────────────── */
        /* ═══════════════════════════════════════════════════════════════ */
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, padding: 20, gap: 20, paddingBottom: 100 }}
          keyboardShouldPersistTaps="handled"
        >

          {/* ── TITLE ─────────────────────────────────────────── */}
          <View style={{
            backgroundColor: colors.surface, borderRadius: 16,
            borderWidth: 1, borderColor: colors.border, overflow: 'hidden',
          }}>
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 8,
              paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4,
            }}>
              <MaterialIcons name="edit" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>Task Title</Text>
            </View>
            <TextInput
              placeholder="What do you need to do?"
              placeholderTextColor={colors.muted}
              value={title}
              onChangeText={setTitle}
              style={{ fontSize: 18, fontWeight: '600', color: colors.foreground, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4 }}
            />
          </View>

          {/* ── DESCRIPTION ───────────────────────────────────── */}
          <View style={{
            backgroundColor: colors.surface, borderRadius: 16,
            borderWidth: 1, borderColor: colors.border, overflow: 'hidden',
          }}>
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 8,
              paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4,
            }}>
              <MaterialIcons name="notes" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>Description</Text>
            </View>
            <TextInput
              placeholder="Add details, steps, or notes..."
              placeholderTextColor={colors.muted}
              value={description}
              onChangeText={setDescription}
              multiline numberOfLines={4} textAlignVertical="top"
              style={{ fontSize: 15, color: colors.foreground, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4, minHeight: 100, lineHeight: 22 }}
            />
          </View>

          {/* ── PRIORITY (compact pills) ──────────────────────── */}
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialIcons name="flag" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>Priority</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(Object.entries(PRIORITY_META) as [string, typeof PRIORITY_META.high][]).map(([p, meta]) => {
                const sel = priority === p;
                return (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setPriority(p as 'high' | 'medium' | 'low')}
                    style={{
                      flexDirection: 'row', alignItems: 'center', gap: 6,
                      paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20,
                      backgroundColor: sel ? meta.color : meta.color + '15',
                      borderWidth: 1.5, borderColor: sel ? meta.color : 'transparent',
                    }}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons name={meta.icon} size={14} color={sel ? '#fff' : meta.color} />
                    <Text style={{ fontSize: 13, fontWeight: '600', color: sel ? '#fff' : meta.color }}>{meta.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* ── CATEGORY ──────────────────────────────────────── */}
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialIcons name="folder" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>Category</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(Object.keys(CATEGORY_META) as CategoryType[]).map(cat => {
                  const sel = category === cat;
                  const c = CATEGORY_COLORS[cat];
                  const meta = CATEGORY_META[cat];
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={{
                        flexDirection: 'row', alignItems: 'center', gap: 6,
                        paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20,
                        backgroundColor: sel ? c : c + '15',
                        borderWidth: 1.5, borderColor: sel ? c : 'transparent',
                      }}
                      activeOpacity={0.7}
                    >
                      <MaterialIcons name={meta.icon} size={14} color={sel ? '#fff' : c} />
                      <Text style={{ fontSize: 13, fontWeight: '600', textTransform: 'capitalize', color: sel ? '#fff' : c }}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          {/* ── DUE DATE ───────────────────────────────────────── */}
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialIcons name="event" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>Due Date</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              {[
                { label: 'Today', days: 0 },
                { label: 'Tomorrow', days: 1 },
                { label: '+3 days', days: 3 },
                { label: '+1 week', days: 7 },
              ].map(opt => {
                const target = new Date();
                target.setDate(target.getDate() + opt.days);
                target.setHours(23, 59, 59, 999);
                const targetTs = target.getTime();
                const isSelected = dueDate && Math.abs(dueDate - targetTs) < 86400000 && new Date(dueDate).getDate() === target.getDate();
                return (
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => setDueDate(targetTs)}
                    style={{
                      paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14,
                      backgroundColor: isSelected ? accent : colors.surface,
                      borderWidth: 1, borderColor: isSelected ? accent : colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: isSelected ? onAccent : colors.foreground }}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
              {dueDate && (
                <TouchableOpacity onPress={() => setDueDate(undefined)} style={{ padding: 4 }}>
                  <MaterialIcons name="close" size={16} color={colors.muted} />
                </TouchableOpacity>
              )}
            </View>
            {dueDate && (
              <Text style={{ fontSize: 12, color: accent, fontWeight: '500' }}>
                Due: {new Date(dueDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </Text>
            )}
            {dueDate && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' }}>
                <MaterialIcons name="notifications-active" size={18} color={notify ? accent : colors.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.foreground }}>Remind me on phone</Text>
                  <Text style={{ fontSize: 11, color: colors.muted }}>Get a notification when this task is due</Text>
                </View>
                <Switch
                  value={notify}
                  onValueChange={setNotify}
                  trackColor={{ true: accent, false: colors.border }}
                  thumbColor={'#FFFFFF'}
                />
              </View>
            )}
          </View>

          {/* ── SUBFOLDER ──────────────────────────────────────── */}
          {(() => {
            const catFolders = subFolders.filter(sf => sf.category === category);
            if (catFolders.length === 0) return null;
            return (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MaterialIcons name="folder-open" size={14} color={colors.muted} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>Subfolder</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setSubfolderId(undefined)}
                      style={{
                        flexDirection: 'row', alignItems: 'center', gap: 5,
                        paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
                        backgroundColor: !subfolderId ? accent : accent + '15',
                        borderWidth: 1.5, borderColor: !subfolderId ? accent : 'transparent',
                      }}
                    >
                      <MaterialIcons name="inbox" size={14} color={!subfolderId ? '#fff' : accent} />
                      <Text style={{ fontSize: 12, fontWeight: '600', color: !subfolderId ? '#fff' : accent }}>None</Text>
                    </TouchableOpacity>
                    {catFolders.map(sf => {
                      const sel = subfolderId === sf.id;
                      return (
                        <TouchableOpacity
                          key={sf.id}
                          onPress={() => setSubfolderId(sf.id)}
                          style={{
                            flexDirection: 'row', alignItems: 'center', gap: 5,
                            paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
                            backgroundColor: sel ? accent : accent + '15',
                            borderWidth: 1.5, borderColor: sel ? accent : 'transparent',
                          }}
                        >
                          <MaterialIcons name="folder-open" size={14} color={sel ? '#fff' : accent} />
                          <Text style={{ fontSize: 12, fontWeight: '600', color: sel ? '#fff' : accent }}>{sf.name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            );
          })()}

          {/* ── PARENT TASK ─────────────────────────────────────── */}
          {parentTaskId && (() => {
            const parent = tasks.find(t => t.id === parentTaskId);
            if (!parent) return null;
            return (
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 10,
                backgroundColor: accent + '0D', borderRadius: 14, padding: 14,
                borderWidth: 1, borderColor: accent + '25',
              }}>
                <MaterialIcons name="subdirectory-arrow-right" size={18} color={accent} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: accent, textTransform: 'uppercase', letterSpacing: 0.5 }}>Subtask of</Text>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground, marginTop: 2 }}>{parent.title}</Text>
                </View>
                <TouchableOpacity onPress={() => setParentTaskId(undefined)} style={{ padding: 4 }}>
                  <MaterialIcons name="close" size={16} color={colors.muted} />
                </TouchableOpacity>
              </View>
            );
          })()}

          {/* ── STATUS ────────────────────────────────────────── */}
          <TouchableOpacity
            onPress={() => { setCompleted(!completed); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            style={{
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
              backgroundColor: completed ? '#10B981' + '12' : colors.surface,
              borderRadius: 16, padding: 16,
              borderWidth: 1.5, borderColor: completed ? '#10B981' : colors.border,
            }}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{
                width: 44, height: 44, borderRadius: 22,
                backgroundColor: completed ? '#10B981' : colors.border + '40',
                alignItems: 'center', justifyContent: 'center',
              }}>
                <MaterialIcons name={completed ? 'check-circle' : 'radio-button-unchecked'} size={26} color={completed ? '#fff' : colors.muted} />
              </View>
              <View>
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.foreground }}>{completed ? 'Completed ✓' : 'Mark as Complete'}</Text>
                <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>{completed ? 'Great job! Tap to undo' : 'Tap when done'}</Text>
              </View>
            </View>
            <MaterialIcons name={completed ? 'toggle-on' : 'toggle-off'} size={36} color={completed ? '#10B981' : colors.muted} />
          </TouchableOpacity>

          {/* ── AI PANEL ──────────────────────────────────────── */}
          {showAI && (
            <View style={{
              borderRadius: 20, overflow: 'hidden',
              borderWidth: 1.5, borderColor: accent,
              shadowColor: accent, shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.2, shadowRadius: 12, elevation: 8,
            }}>
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 8,
                padding: 14, backgroundColor: accent,
              }}>
                <MaterialIcons name="auto-awesome" size={18} color={onAccent} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: onAccent, flex: 1 }}>AI Assistant</Text>
                {!settings.openaiApiKey ? (
                  <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.25)' }}>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: onAccent }}>⚠ Add key in Settings</Text>
                  </View>
                ) : (
                  <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.25)' }}>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: onAccent }}>● Active</Text>
                  </View>
                )}
                <TouchableOpacity onPress={() => { setShowAI(false); setAiResult(null); }}>
                  <MaterialIcons name="close" size={20} color="rgba(255,255,255,0.8)" />
                </TouchableOpacity>
              </View>

              <View style={{ padding: 14, gap: 12, backgroundColor: colors.surface }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {TASK_QUICK_COMMANDS.map(({ label, icon, cmd }) => (
                      <TouchableOpacity
                        key={cmd}
                        onPress={() => runAiCommand(cmd)}
                        disabled={aiLoading}
                        style={{
                          flexDirection: 'row', alignItems: 'center', gap: 5,
                          paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
                          backgroundColor: colors.background,
                          borderWidth: 1, borderColor: colors.border,
                        }}
                        activeOpacity={0.7}
                      >
                        <MaterialIcons name={icon} size={14} color={accent} />
                        <Text style={{ fontSize: 12, fontWeight: '500', color: colors.foreground }}>{label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <View style={{
                    flex: 1, flexDirection: 'row', alignItems: 'center',
                    backgroundColor: colors.background,
                    borderWidth: 1, borderColor: colors.border,
                    borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, gap: 8,
                  }}>
                    <MaterialIcons name="chat" size={16} color={colors.muted} />
                    <TextInput
                      value={aiCommand}
                      onChangeText={setAiCommand}
                      placeholder='"break into steps", "set high priority"...'
                      placeholderTextColor={colors.muted}
                      style={{ flex: 1, fontSize: 13, color: colors.foreground }}
                      onSubmitEditing={() => runAiCommand(aiCommand)}
                      returnKeyType="send"
                    />
                  </View>
                  <TouchableOpacity
                    onPress={() => runAiCommand(aiCommand)}
                    disabled={aiLoading || !aiCommand.trim()}
                    style={{
                      width: 44, height: 44, borderRadius: 14,
                      alignItems: 'center', justifyContent: 'center',
                      backgroundColor: aiCommand.trim() ? accent : accent + '40',
                    }}
                    activeOpacity={0.8}
                  >
                    {aiLoading ? <ActivityIndicator size="small" color={onAccent} /> : <MaterialIcons name="send" size={18} color={onAccent} />}
                  </TouchableOpacity>
                </View>

                {aiLoading && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
                    <ActivityIndicator size="small" color={accent} />
                    <Text style={{ fontSize: 12, color: colors.muted }}>AI is thinking...</Text>
                  </View>
                )}

                {aiResult && (
                  <View style={{
                    borderRadius: 14, padding: 14, gap: 10,
                    backgroundColor: accent + '0D', borderWidth: 1, borderColor: accent + '30',
                  }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <MaterialIcons name="auto-awesome" size={14} color={accent} />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: accent }}>AI Suggestion</Text>
                    </View>

                    {aiResult.type === 'update_description' && (
                      <Text style={{ fontSize: 13, color: colors.foreground, lineHeight: 20 }} numberOfLines={6}>{aiResult.description}</Text>
                    )}
                    {aiResult.type === 'update_priority' && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <MaterialIcons name={PRIORITY_META[aiResult.priority].icon} size={16} color={PRIORITY_META[aiResult.priority].color} />
                        <Text style={{ fontSize: 13, color: colors.foreground }}>
                          Set to <Text style={{ fontWeight: '700', color: PRIORITY_META[aiResult.priority].color }}>{aiResult.priority}</Text> priority
                        </Text>
                      </View>
                    )}
                    {aiResult.type === 'update_category' && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <MaterialIcons name={CATEGORY_META[aiResult.category]?.icon || 'folder'} size={16} color={CATEGORY_COLORS[aiResult.category]} />
                        <Text style={{ fontSize: 13, color: colors.foreground }}>
                          Move to <Text style={{ fontWeight: '700', color: CATEGORY_COLORS[aiResult.category], textTransform: 'capitalize' }}>{aiResult.category}</Text>
                        </Text>
                      </View>
                    )}
                    {aiResult.type === 'create_subtasks' && (
                      <View style={{ gap: 4 }}>
                        {aiResult.subtasks.map((st, i) => (
                          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <MaterialIcons name="task-alt" size={14} color={accent} />
                            <Text style={{ fontSize: 13, color: colors.foreground }}>{st.title}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                    {aiResult.type === 'update_all' && (
                      <Text style={{ fontSize: 13, color: colors.foreground, lineHeight: 20 }}>{aiResult.description || 'Multiple fields updated'}</Text>
                    )}
                    {aiResult.type === 'answer' && (
                      <Text style={{ fontSize: 13, color: colors.foreground, lineHeight: 20 }}>{aiResult.text}</Text>
                    )}

                    {aiResult.type !== 'answer' && (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          onPress={applyAiResult}
                          style={{
                            flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                            paddingVertical: 10, borderRadius: 10, gap: 6, backgroundColor: accent,
                          }}
                        >
                          <MaterialIcons name="check" size={16} color={onAccent} />
                          <Text style={{ fontSize: 13, fontWeight: '700', color: onAccent }}>Apply</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setAiResult(null)}
                          style={{
                            flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                            paddingVertical: 10, borderRadius: 10, gap: 6,
                            backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
                          }}
                        >
                          <MaterialIcons name="close" size={16} color={colors.muted} />
                          <Text style={{ fontSize: 13, color: colors.muted }}>Discard</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            </View>
          )}

          {/* ── TIP CARD ──────────────────────────────────────── */}
          <View style={{
            flexDirection: 'row', gap: 12, alignItems: 'flex-start',
            backgroundColor: accent + '0D', borderRadius: 14, padding: 14,
            borderWidth: 1, borderColor: accent + '25',
          }}>
            <MaterialIcons name="tips-and-updates" size={20} color={accent} />
            <Text style={{ flex: 1, fontSize: 13, color: colors.foreground, lineHeight: 20 }}>
              <Text style={{ fontWeight: '700', color: accent }}>Tip: </Text>
              Use the AI button to break tasks into subtasks, add descriptions, or change priority automatically.
            </Text>
          </View>

        </ScrollView>
        )}

        {/* ── FLOATING AI BUTTON (edit mode only) ───────────── */}
        {!showAI && viewMode === 'edit' && (
          <View style={{ position: 'absolute', bottom: 28, right: 20, alignItems: 'center' }}>
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <TouchableOpacity
                onPress={() => { setShowAI(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
                style={{
                  width: 60, height: 60, borderRadius: 30,
                  backgroundColor: accent, alignItems: 'center', justifyContent: 'center',
                  shadowColor: accent, shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.5, shadowRadius: 12, elevation: 12,
                }}
                activeOpacity={0.85}
              >
                <MaterialIcons name="auto-awesome" size={28} color={onAccent} />
              </TouchableOpacity>
            </Animated.View>
            <Text style={{ fontSize: 10, fontWeight: '700', color: accent, marginTop: 4, letterSpacing: 0.5 }}>AI</Text>
          </View>
        )}

      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
