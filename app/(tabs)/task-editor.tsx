import {
  ScrollView, Text, View, TouchableOpacity, TextInput, Alert,
  KeyboardAvoidingView, Platform, Modal,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useEffect } from "react";
import { Task, CategoryType, SubFolder } from "@/types";
import * as Haptics from "expo-haptics";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

const CATEGORY_COLORS: Record<string, string> = {
  work:     '#3B82F6',
  personal: '#EC4899',
  ideas:    '#F59E0B',
  health:   '#10B981',
  finance:  '#8B5CF6',
  learning: '#F97316',
  creative: '#06B6D4',
  archive:  '#6B7280',
};

const CATEGORY_META: Record<string, { icon: keyof typeof MaterialIcons.glyphMap }> = {
  work:     { icon: 'work' },
  personal: { icon: 'person' },
  ideas:    { icon: 'lightbulb' },
  health:   { icon: 'favorite' },
  finance:  { icon: 'account-balance-wallet' },
  learning: { icon: 'school' },
  creative: { icon: 'palette' },
  archive:  { icon: 'inventory-2' },
};

const PRIORITY_META = {
  high:   { color: '#EF4444', bg: '#FEF2F2', icon: 'local-fire-department' as const, label: 'High',   desc: 'Urgent' },
  medium: { color: '#F59E0B', bg: '#FFFBEB', icon: 'schedule'              as const, label: 'Medium', desc: 'Soon' },
  low:    { color: '#10B981', bg: '#F0FDF4', icon: 'eco'                   as const, label: 'Low',    desc: 'Later' },
};

export default function TaskEditorScreen() {
  const router = useRouter();
  const { id, parentId, parentCategory } = useLocalSearchParams<{ id?: string; parentId?: string; parentCategory?: string }>();
  const { tasks, addTask, updateTask, settings, subFolders } = useAppContext();
  const colors = useColors();
  const accent = settings.accentColor || colors.primary;

  const [title, setTitle]           = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory]     = useState<CategoryType>(parentCategory as CategoryType || 'personal');
  const [subfolderId, setSubfolderId] = useState<string | undefined>(undefined);
  const [parentTaskId, setParentTaskId] = useState<string | undefined>(parentId || undefined);
  const [priority, setPriority]     = useState<'high' | 'medium' | 'low'>('medium');
  const [dueDate, setDueDate]       = useState<number | undefined>(undefined);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [completed, setCompleted]   = useState(false);

  useEffect(() => {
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
        setCompleted(task.completed);
      }
    }
  }, [id, tasks]);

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

  const priorityMeta = PRIORITY_META[priority];

  return (
    <ScreenContainer style={{ flex: 1, backgroundColor: colors.background }}>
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
              {id ? 'Edit Task' : parentTaskId ? 'New Subtask' : 'New Task'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleSave}
            style={{
              flexDirection: 'row', alignItems: 'center', gap: 6,
              paddingHorizontal: 16, paddingVertical: 10,
              borderRadius: 20, backgroundColor: accent,
            }}
            activeOpacity={0.8}
          >
            <MaterialIcons name="check" size={16} color="#fff" />
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#fff' }}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, padding: 20, gap: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >

          {/* ── TITLE ─────────────────────────────────────────── */}
          <View style={{
            backgroundColor: colors.surface,
            borderRadius: 16,
            borderWidth: 1, borderColor: colors.border,
            overflow: 'hidden',
          }}>
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 8,
              paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4,
            }}>
              <MaterialIcons name="edit" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>
                Task Title
              </Text>
            </View>
            <TextInput
              placeholder="What do you need to do?"
              placeholderTextColor={colors.muted}
              value={title}
              onChangeText={setTitle}
              style={{
                fontSize: 18, fontWeight: '600', color: colors.foreground,
                paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4,
              }}
            />
          </View>

          {/* ── DESCRIPTION ───────────────────────────────────── */}
          <View style={{
            backgroundColor: colors.surface,
            borderRadius: 16,
            borderWidth: 1, borderColor: colors.border,
            overflow: 'hidden',
          }}>
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 8,
              paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4,
            }}>
              <MaterialIcons name="notes" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>
                Description
              </Text>
            </View>
            <TextInput
              placeholder="Add details, steps, or notes..."
              placeholderTextColor={colors.muted}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={{
                fontSize: 15, color: colors.foreground,
                paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4,
                minHeight: 100, lineHeight: 22,
              }}
            />
          </View>

          {/* ── PRIORITY ──────────────────────────────────────── */}
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialIcons name="flag" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>
                Priority
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {(Object.entries(PRIORITY_META) as [string, typeof PRIORITY_META.high][]).map(([p, meta]) => {
                const sel = priority === p;
                return (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setPriority(p as 'high' | 'medium' | 'low')}
                    style={{
                      flex: 1, borderRadius: 14,
                      borderWidth: 2,
                      borderColor: sel ? meta.color : colors.border,
                      backgroundColor: sel ? meta.color + '15' : colors.surface,
                      paddingVertical: 14, alignItems: 'center', gap: 6,
                    }}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons
                      name={meta.icon}
                      size={22}
                      color={sel ? meta.color : colors.muted}
                    />
                    <Text style={{ fontSize: 13, fontWeight: '700', color: sel ? meta.color : colors.muted }}>
                      {meta.label}
                    </Text>
                    <Text style={{ fontSize: 11, color: sel ? meta.color + 'CC' : colors.muted }}>
                      {meta.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* ── CATEGORY ──────────────────────────────────────── */}
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialIcons name="folder" size={14} color={colors.muted} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>
                Category
              </Text>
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
                      <Text style={{
                        fontSize: 13, fontWeight: '600', textTransform: 'capitalize',
                        color: sel ? '#fff' : c,
                      }}>
                        {cat}
                      </Text>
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
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>
                Due Date
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              {/* Quick date buttons */}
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
                const isSelected = dueDate && Math.abs(dueDate - targetTs) < 86400000 &&
                  new Date(dueDate).getDate() === target.getDate();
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
                    <Text style={{ fontSize: 12, fontWeight: '600', color: isSelected ? '#fff' : colors.foreground }}>
                      {opt.label}
                    </Text>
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
          </View>

          {/* ── SUBFOLDER ──────────────────────────────────────── */}
          {(() => {
            const catFolders = subFolders.filter(sf => sf.category === category);
            if (catFolders.length === 0) return null;
            return (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MaterialIcons name="folder-open" size={14} color={colors.muted} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>
                    Subfolder
                  </Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setSubfolderId(undefined)}
                      style={{
                        flexDirection: 'row', alignItems: 'center', gap: 5,
                        paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
                        backgroundColor: !subfolderId ? accent : accent + '15',
                        borderWidth: 1.5,
                        borderColor: !subfolderId ? accent : 'transparent',
                      }}
                    >
                      <MaterialIcons name="inbox" size={14} color={!subfolderId ? '#fff' : accent} />
                      <Text style={{ fontSize: 12, fontWeight: '600', color: !subfolderId ? '#fff' : accent }}>
                        None
                      </Text>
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
                            borderWidth: 1.5,
                            borderColor: sel ? accent : 'transparent',
                          }}
                        >
                          <MaterialIcons name="folder-open" size={14} color={sel ? '#fff' : accent} />
                          <Text style={{ fontSize: 12, fontWeight: '600', color: sel ? '#fff' : accent }}>
                            {sf.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            );
          })()}

          {/* ── PARENT TASK (subtask indicator) ─────────────────── */}
          {parentTaskId && (() => {
            const parent = tasks.find(t => t.id === parentTaskId);
            if (!parent) return null;
            return (
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 10,
                backgroundColor: accent + '0D',
                borderRadius: 14, padding: 14,
                borderWidth: 1, borderColor: accent + '25',
              }}>
                <MaterialIcons name="subdirectory-arrow-right" size={18} color={accent} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: accent, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Subtask of
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground, marginTop: 2 }}>
                    {parent.title}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setParentTaskId(undefined)} style={{ padding: 4 }}>
                  <MaterialIcons name="close" size={16} color={colors.muted} />
                </TouchableOpacity>
              </View>
            );
          })()}

          {/* ── STATUS ────────────────────────────────────────── */}
          <TouchableOpacity
            onPress={() => {
              setCompleted(!completed);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
            style={{
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
              backgroundColor: completed ? '#10B981' + '12' : colors.surface,
              borderRadius: 16, padding: 16,
              borderWidth: 1.5,
              borderColor: completed ? '#10B981' : colors.border,
            }}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{
                width: 44, height: 44, borderRadius: 22,
                backgroundColor: completed ? '#10B981' : colors.border + '40',
                alignItems: 'center', justifyContent: 'center',
              }}>
                <MaterialIcons
                  name={completed ? 'check-circle' : 'radio-button-unchecked'}
                  size={26}
                  color={completed ? '#fff' : colors.muted}
                />
              </View>
              <View>
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.foreground }}>
                  {completed ? 'Completed ✓' : 'Mark as Complete'}
                </Text>
                <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>
                  {completed ? 'Great job! Tap to undo' : 'Tap when done'}
                </Text>
              </View>
            </View>
            <MaterialIcons
              name={completed ? 'toggle-on' : 'toggle-off'}
              size={36}
              color={completed ? '#10B981' : colors.muted}
            />
          </TouchableOpacity>

          {/* ── TIP CARD ──────────────────────────────────────── */}
          <View style={{
            flexDirection: 'row', gap: 12, alignItems: 'flex-start',
            backgroundColor: accent + '0D',
            borderRadius: 14, padding: 14,
            borderWidth: 1, borderColor: accent + '25',
          }}>
            <MaterialIcons name="tips-and-updates" size={20} color={accent} />
            <Text style={{ flex: 1, fontSize: 13, color: colors.foreground, lineHeight: 20 }}>
              <Text style={{ fontWeight: '700', color: accent }}>Tip: </Text>
              Break big goals into small tasks. Use the AI in your notes to auto-extract tasks from braindumps.
            </Text>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
