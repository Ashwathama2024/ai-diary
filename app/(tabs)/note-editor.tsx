import {
  ScrollView, Text, View, TouchableOpacity, TextInput,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
  Animated,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useEffect, useRef, useCallback } from "react";
import { Note, CategoryType, SubFolder, Attachment } from "@/types";
import * as Haptics from "expo-haptics";
import { executeNoteCommand, NoteCommandAction } from "@/lib/openai-service";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CATEGORY_COLORS, CATEGORY_META, contrastText } from "@/lib/category-colors";
import { AttachmentChip } from "@/components/attachment-chip";
import { pickAttachment } from "@/lib/attachments";
import { RemindToggle } from "@/components/remind-toggle";
import { RichText } from "@/components/rich-text";
import { relatedNotes } from "@/lib/connections";

const QUICK_COMMANDS = [
  { label: 'Enhance', icon: 'auto-fix-high' as const, cmd: 'enhance and improve this note' },
  { label: 'Summarize', icon: 'summarize' as const, cmd: 'summarize this note in 3 bullet points' },
  { label: 'Shorter', icon: 'compress' as const, cmd: 'make this shorter and more concise' },
  { label: 'Fix grammar', icon: 'spellcheck' as const, cmd: 'fix spelling and grammar' },
  { label: 'Formal', icon: 'business-center' as const, cmd: 'rewrite in a formal professional tone' },
  { label: 'Extract tasks', icon: 'task-alt' as const, cmd: 'extract action items as tasks' },
  { label: 'Auto-folder', icon: 'folder-special' as const, cmd: 'move to the best matching category folder' },
  { label: 'Expand', icon: 'expand' as const, cmd: 'expand with more detail and examples' },
];

export default function NoteEditorScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { notes, addNote, updateNote, addTask, settings, subFolders } = useAppContext();
  const colors = useColors();
  const accent = settings.accentColor || colors.primary;
  const onAccent = contrastText(accent);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<CategoryType>('personal');
  const [subfolderId, setSubfolderId] = useState<string | undefined>(undefined);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [remind, setRemind] = useState(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [fontStyle, setFontStyle] = useState<'regular' | 'bold' | 'italic' | 'monospace'>('regular');
  const [fontSize, setFontSize] = useState(settings.defaultFontSize || 16);

  // ── View / Edit mode ──
  const [viewMode, setViewMode] = useState<'view' | 'edit'>(id ? 'view' : 'edit');

  const [showAI, setShowAI] = useState(false);
  const [aiCommand, setAiCommand] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<NoteCommandAction | null>(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulse animation for AI button when no key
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

  // Reset on every focus so opening "New note" is always blank (never the last edited).
  useFocusEffect(
    useCallback(() => {
      if (id) {
        const note = notes.find(n => n.id === id);
        if (note) {
          setTitle(note.title);
          setContent(note.content);
          setCategory(note.category);
          setSubfolderId(note.subfolderId);
          setAttachments(note.attachments ?? []);
          setRemind(note.remind ?? false);
          setFontStyle(note.fontStyle);
          setFontSize(note.fontSize);
          setViewMode('view');
        }
      } else {
        // Reset all fields for a brand-new note
        setTitle('');
        setContent('');
        setCategory('personal');
        setSubfolderId(undefined);
        setAttachments([]);
        setRemind(false);
        setFontStyle('regular');
        setFontSize(settings.defaultFontSize || 16);
        setShowAI(false);
        setAiResult(null);
        setAiCommand('');
        setViewMode('edit');
      }
    }, [id]),
  );

  // Cold deep-link safety: if data loads AFTER focus (e.g. notification tap on a
  // cold start), hydrate the note once it appears. View mode only — never clobbers edits.
  useEffect(() => {
    if (!id || viewMode !== 'view') return;
    const note = notes.find(n => n.id === id);
    if (note) {
      setTitle(note.title);
      setContent(note.content);
      setCategory(note.category);
      setSubfolderId(note.subfolderId);
      setAttachments(note.attachments ?? []);
      setRemind(note.remind ?? false);
      setFontStyle(note.fontStyle);
      setFontSize(note.fontSize);
    }
  }, [id, notes, viewMode]);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please enter a note title');
      return;
    }
    const note: Note = {
      id: id || Date.now().toString(),
      title: title.trim(),
      content,
      category,
      subfolderId,
      attachments,
      remind,
      textColor: '#11181C',
      backgroundColor: '#FFFFFF',
      fontStyle,
      fontFamily: 'default',
      fontSize,
      createdAt: id ? (notes.find(n => n.id === id)?.createdAt || Date.now()) : Date.now(),
      updatedAt: Date.now(),
    };
    try {
      if (id) { await updateNote(note); } else { await addNote(note); }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save note');
    }
  };

  // Pin/unpin to the Reminders board. Persists immediately for an existing note.
  const toggleRemind = () => {
    const next = !remind;
    setRemind(next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (id) {
      const existing = notes.find(n => n.id === id);
      if (existing) updateNote({ ...existing, remind: next, updatedAt: Date.now() });
    }
  };

  // Wrap the current text selection in markdown markers (so only the selected
  // text becomes bold/italic, not the whole note).
  const wrapSelection = (marker: string) => {
    const s = Math.min(selection.start, selection.end);
    const e = Math.max(selection.start, selection.end);
    if (s === e) {
      setContent(content.slice(0, s) + marker + marker + content.slice(s));
    } else {
      setContent(content.slice(0, s) + marker + content.slice(s, e) + marker + content.slice(e));
    }
    Haptics.selectionAsync().catch(() => {});
  };

  const runAiCommand = async (cmd: string) => {
    if (!cmd.trim()) return;
    const apiKey = settings.openaiApiKey;
    if (!apiKey) {
      Alert.alert(
        '🔑 API Key Required',
        'Go to Settings → AI Assistant and add your OpenAI API key to use this feature.',
        [{ text: 'Got it' }]
      );
      return;
    }
    setAiLoading(true);
    setAiResult(null);
    try {
      const result = await executeNoteCommand(cmd, title, content, category, apiKey);
      setAiResult(result);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (err: any) {
      Alert.alert('AI Error', err.message || 'Something went wrong. Check your API key in Settings.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiResult = async () => {
    if (!aiResult) return;
    if (aiResult.type === 'update_content') {
      setContent(aiResult.content);
    } else if (aiResult.type === 'update_category') {
      setCategory(aiResult.category);
    } else if (aiResult.type === 'update_both') {
      setContent(aiResult.content);
      setCategory(aiResult.category);
    } else if (aiResult.type === 'create_tasks') {
      for (const t of aiResult.tasks) {
        await addTask({
          id: Date.now().toString() + Math.random(),
          title: t.title,
          description: t.description,
          category,
          priority: t.priority,
          completed: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
      Alert.alert('✅ Tasks Created', `${aiResult.tasks.length} task(s) added to your Tasks tab.`);
    }
    setAiResult(null);
    setAiCommand('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleAddAttachment = async () => {
    try {
      const att = await pickAttachment();
      if (att) {
        setAttachments(prev => [...prev, att]);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch {
      Alert.alert('Error', 'Could not add that file.');
    }
  };

  const handleRemoveAttachment = (att: Attachment) => {
    setAttachments(prev => prev.filter(a => a.id !== att.id));
  };

  const catColor = CATEGORY_COLORS[category];
  const currentNote = id ? notes.find(n => n.id === id) : undefined;
  const related = currentNote ? relatedNotes(currentNote, notes, 3) : [];

  return (
    <ScreenContainer style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* ── TOP HEADER BAR ─────────────────────────────────── */}
        <View style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10,
          borderBottomWidth: 1, borderBottomColor: colors.border,
          backgroundColor: colors.background,
        }}>
          {/* Back */}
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

          {/* Title + Category pill */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MaterialIcons name="description" size={16} color={accent} />
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.foreground }}>
              {viewMode === 'view' ? 'Note' : id ? 'Edit Note' : 'New Note'}
            </Text>
          </View>

          {/* Remind + Edit / Save */}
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
                backgroundColor: catColor + '20',
              }}>
                <MaterialIcons name={CATEGORY_META[category]?.icon || 'folder'} size={14} color={catColor} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: catColor, textTransform: 'capitalize' }}>{category}</Text>
              </View>
              {subfolderId && (() => {
                const sf = subFolders.find(s => s.id === subfolderId);
                return sf ? (
                  <View style={{
                    flexDirection: 'row', alignItems: 'center', gap: 4,
                    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
                    backgroundColor: accent + '15',
                  }}>
                    <MaterialIcons name="folder-open" size={14} color={accent} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: accent }}>{sf.name}</Text>
                  </View>
                ) : null;
              })()}
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 4,
                paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
                backgroundColor: colors.surface,
              }}>
                <MaterialIcons name="access-time" size={14} color={colors.muted} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.muted }}>
                  {id ? new Date(notes.find(n => n.id === id)?.updatedAt || Date.now()).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'New'}
                </Text>
              </View>
            </View>

            {/* Content */}
            {content ? (
              <View style={{
                backgroundColor: colors.surface, borderRadius: 16,
                borderWidth: 1, borderColor: colors.border, padding: 16,
              }}>
                <RichText text={content} style={{
                  fontSize,
                  color: colors.foreground,
                  lineHeight: fontSize * 1.6,
                  fontFamily: fontStyle === 'monospace' ? 'monospace' : undefined,
                }} />
              </View>
            ) : (
              <View style={{
                backgroundColor: colors.surface, borderRadius: 16,
                borderWidth: 1, borderColor: colors.border, padding: 16,
                alignItems: 'center',
              }}>
                <Text style={{ fontSize: 13, color: colors.muted, fontStyle: 'italic' }}>No content</Text>
              </View>
            )}

            {/* Attachments */}
            {attachments.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.foreground }}>
                  Attachments ({attachments.length})
                </Text>
                {attachments.map(att => (
                  <AttachmentChip key={att.id} attachment={att} />
                ))}
              </View>
            )}

            {/* Smart connections — related notes by shared keywords */}
            {related.length > 0 && (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MaterialIcons name="hub" size={14} color={accent} />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.foreground }}>Related notes</Text>
                </View>
                {related.map(({ note: rn }) => (
                  <TouchableOpacity
                    key={rn.id}
                    onPress={() => router.push({ pathname: '/(tabs)/note-editor', params: { id: rn.id } })}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
                  >
                    <MaterialIcons name={CATEGORY_META[rn.category]?.icon || 'folder'} size={16} color={CATEGORY_COLORS[rn.category] || accent} />
                    <Text style={{ flex: 1, fontSize: 13, color: colors.foreground }} numberOfLines={1}>{rn.title || 'Untitled'}</Text>
                    <MaterialIcons name="chevron-right" size={16} color={colors.muted} />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>
        ) : (

        /* ═══════════════════════════════════════════════════════════════ */
        /* ── EDIT MODE ──────────────────────────────────────────────── */
        /* ═══════════════════════════════════════════════════════════════ */
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flex: 1, padding: 20, gap: 16 }}>

            {/* Title */}
            <TextInput
              placeholder="Note title..."
              placeholderTextColor={colors.muted}
              value={title}
              onChangeText={setTitle}
              style={{
                fontSize: 26, fontWeight: '700',
                color: colors.foreground,
                borderBottomWidth: 2, borderBottomColor: accent + '40',
                paddingBottom: 10,
              }}
            />

            {/* Formatting toolbar */}
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 4,
              paddingVertical: 8, paddingHorizontal: 4,
              backgroundColor: colors.surface,
              borderRadius: 12,
            }}>
              {/* Bold — wraps the selected text */}
              <TouchableOpacity
                onPress={() => wrapSelection('**')}
                accessibilityLabel="Bold selected text"
                style={{ width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcons name="format-bold" size={20} color={colors.foreground} />
              </TouchableOpacity>
              {/* Italic — wraps the selected text */}
              <TouchableOpacity
                onPress={() => wrapSelection('*')}
                accessibilityLabel="Italicize selected text"
                style={{ width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcons name="format-italic" size={20} color={colors.foreground} />
              </TouchableOpacity>

              {/* Hint */}
              <Text style={{ fontSize: 10, color: colors.muted, marginLeft: 2 }}>select text →</Text>

              {/* Divider */}
              <View style={{ width: 1, height: 24, backgroundColor: colors.border, marginHorizontal: 4 }} />

              {/* Font size - */}
              <TouchableOpacity
                onPress={() => setFontSize(Math.max(12, fontSize - 2))}
                style={{ width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcons name="text-decrease" size={20} color={colors.muted} />
              </TouchableOpacity>
              <View style={{
                paddingHorizontal: 8, paddingVertical: 4,
                borderRadius: 8, backgroundColor: accent + '15',
              }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: accent }}>{fontSize}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setFontSize(Math.min(28, fontSize + 2))}
                style={{ width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcons name="text-increase" size={20} color={colors.muted} />
              </TouchableOpacity>
            </View>

            {/* Content */}
            <TextInput
              placeholder="Start writing..."
              placeholderTextColor={colors.muted}
              value={content}
              onChangeText={setContent}
              onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
              multiline
              textAlignVertical="top"
              style={{
                fontSize,
                color: colors.foreground,
                lineHeight: fontSize * 1.6,
                minHeight: 200,
                fontWeight: fontStyle === 'bold' ? 'bold' : 'normal',
                fontStyle: fontStyle === 'italic' ? 'italic' : 'normal',
                fontFamily: fontStyle === 'monospace' ? 'monospace' : undefined,
              }}
            />

            {/* ── Attachments ─────────────────────────────────── */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.foreground }}>Attachments</Text>
                <TouchableOpacity
                  onPress={handleAddAttachment}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 4,
                    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
                    backgroundColor: accent + '15', borderWidth: 1, borderColor: accent + '40',
                  }}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="attach-file" size={16} color={accent} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: accent }}>Add PDF / DOCX</Text>
                </TouchableOpacity>
              </View>
              {attachments.length === 0 ? (
                <Text style={{ fontSize: 12, color: colors.muted }}>No files attached yet.</Text>
              ) : (
                attachments.map(att => (
                  <AttachmentChip key={att.id} attachment={att} onRemove={handleRemoveAttachment} />
                ))
              )}
            </View>

            {/* ── AI Panel (when open) ────────────────────────── */}
            {showAI && (
              <View style={{
                borderRadius: 20, overflow: 'hidden',
                borderWidth: 1.5, borderColor: accent,
                shadowColor: accent, shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.2, shadowRadius: 12, elevation: 8,
              }}>
                {/* AI Header */}
                <View style={{
                  flexDirection: 'row', alignItems: 'center', gap: 8,
                  padding: 14, backgroundColor: accent,
                }}>
                  <MaterialIcons name="auto-awesome" size={18} color={onAccent} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: onAccent, flex: 1 }}>
                    AI Assistant
                  </Text>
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
                  {/* Quick command chips */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {QUICK_COMMANDS.map(({ label, icon, cmd }) => (
                        <TouchableOpacity
                          key={cmd}
                          onPress={() => runAiCommand(cmd)}
                          disabled={aiLoading}
                          style={{
                            flexDirection: 'row', alignItems: 'center', gap: 5,
                            paddingHorizontal: 12, paddingVertical: 8,
                            borderRadius: 20,
                            backgroundColor: colors.background,
                            borderWidth: 1, borderColor: colors.border,
                          }}
                          activeOpacity={0.7}
                        >
                          <MaterialIcons name={icon} size={14} color={accent} />
                          <Text style={{ fontSize: 12, fontWeight: '500', color: colors.foreground }}>
                            {label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>

                  {/* Custom command input */}
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <View style={{
                      flex: 1, flexDirection: 'row', alignItems: 'center',
                      backgroundColor: colors.background,
                      borderWidth: 1, borderColor: colors.border,
                      borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10,
                      gap: 8,
                    }}>
                      <MaterialIcons name="chat" size={16} color={colors.muted} />
                      <TextInput
                        value={aiCommand}
                        onChangeText={setAiCommand}
                        placeholder='"put in work folder", "translate to French"...'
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
                      {aiLoading
                        ? <ActivityIndicator size="small" color={onAccent} />
                        : <MaterialIcons name="send" size={18} color={onAccent} />
                      }
                    </TouchableOpacity>
                  </View>

                  {/* Loading */}
                  {aiLoading && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
                      <ActivityIndicator size="small" color={accent} />
                      <Text style={{ fontSize: 12, color: colors.muted }}>AI is thinking...</Text>
                    </View>
                  )}

                  {/* Result preview */}
                  {aiResult && (
                    <View style={{
                      borderRadius: 14, padding: 14, gap: 10,
                      backgroundColor: accent + '0D',
                      borderWidth: 1, borderColor: accent + '30',
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <MaterialIcons name="auto-awesome" size={14} color={accent} />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: accent }}>
                          AI Suggestion
                        </Text>
                      </View>

                      {(aiResult.type === 'update_content' || aiResult.type === 'update_both') && (
                        <Text style={{ fontSize: 13, color: colors.foreground, lineHeight: 20 }} numberOfLines={8}>
                          {aiResult.type === 'update_content' ? aiResult.content : aiResult.content}
                        </Text>
                      )}
                      {(aiResult.type === 'update_category' || aiResult.type === 'update_both') && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <MaterialIcons name="folder-special" size={16} color={CATEGORY_COLORS[aiResult.category]} />
                          <Text style={{ fontSize: 13, color: colors.foreground }}>
                            Move to{' '}
                            <Text style={{ fontWeight: '700', color: CATEGORY_COLORS[aiResult.category], textTransform: 'capitalize' }}>
                              {aiResult.category}
                            </Text>
                          </Text>
                        </View>
                      )}
                      {aiResult.type === 'create_tasks' && (
                        <View style={{ gap: 4 }}>
                          {aiResult.tasks.map((t, i) => (
                            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <MaterialIcons name="task-alt" size={14} color={accent} />
                              <Text style={{ fontSize: 13, color: colors.foreground }}>{t.title}</Text>
                            </View>
                          ))}
                        </View>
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
                              paddingVertical: 10, borderRadius: 10, gap: 6,
                              backgroundColor: accent,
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
                              backgroundColor: colors.background,
                              borderWidth: 1, borderColor: colors.border,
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

            {/* Folder (Category) */}
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MaterialIcons name="folder" size={14} color={colors.muted} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Folder
                </Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(Object.keys(CATEGORY_META) as CategoryType[]).map(cat => {
                    const meta = CATEGORY_META[cat];
                    const selected = category === cat;
                    const c = CATEGORY_COLORS[cat];
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => setCategory(cat)}
                        style={{
                          flexDirection: 'row', alignItems: 'center', gap: 6,
                          paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
                          backgroundColor: selected ? c : c + '15',
                          borderWidth: 1.5,
                          borderColor: selected ? c : 'transparent',
                        }}
                        activeOpacity={0.7}
                      >
                        <MaterialIcons name={meta.icon} size={14} color={selected ? '#fff' : c} />
                        <Text style={{
                          fontSize: 12, fontWeight: '600', textTransform: 'capitalize',
                          color: selected ? '#fff' : c,
                        }}>
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {/* Subfolder Picker */}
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

          </View>
        </ScrollView>
        )}

        {/* ── FLOATING AI BUTTON (only in edit mode) ──────────── */}
        {viewMode === 'edit' && !showAI && (
          <View style={{
            position: 'absolute', bottom: 28, right: 20,
            alignItems: 'center',
          }}>
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <TouchableOpacity
                onPress={() => {
                  setShowAI(true);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                }}
                style={{
                  width: 60, height: 60, borderRadius: 30,
                  backgroundColor: accent,
                  alignItems: 'center', justifyContent: 'center',
                  shadowColor: accent,
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.5,
                  shadowRadius: 12,
                  elevation: 12,
                }}
                activeOpacity={0.85}
              >
                <MaterialIcons name="auto-awesome" size={28} color={onAccent} />
              </TouchableOpacity>
            </Animated.View>
            <Text style={{ fontSize: 10, fontWeight: '700', color: accent, marginTop: 4, letterSpacing: 0.5 }}>
              AI
            </Text>
          </View>
        )}

      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
