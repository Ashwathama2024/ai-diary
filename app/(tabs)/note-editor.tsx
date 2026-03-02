import {
  ScrollView, Text, View, TouchableOpacity, TextInput,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useEffect } from "react";
import { Note, CategoryType } from "@/types";
import * as Haptics from "expo-haptics";
import { executeNoteCommand, NoteCommandAction } from "@/lib/openai-service";

const CATEGORY_COLORS: Record<string, string> = {
  work: '#3B82F6',
  personal: '#EC4899',
  ideas: '#F59E0B',
  health: '#10B981',
  finance: '#8B5CF6',
  learning: '#F97316',
  creative: '#06B6D4',
  archive: '#6B7280',
};

const FONT_FAMILIES = ['default', 'serif', 'monospace', 'handwriting'] as const;
const FONT_STYLES = ['regular', 'bold', 'italic', 'monospace'] as const;

const QUICK_COMMANDS = [
  { label: '✨ Enhance', cmd: 'enhance and improve this note' },
  { label: '📋 Summarize', cmd: 'summarize this note in 3 bullet points' },
  { label: '✂️ Shorter', cmd: 'make this shorter and more concise' },
  { label: '🔤 Fix grammar', cmd: 'fix spelling and grammar' },
  { label: '📝 Formal', cmd: 'rewrite in a formal professional tone' },
  { label: '🎯 Tasks', cmd: 'extract action items as tasks' },
  { label: '🏷️ Auto-folder', cmd: 'move to the best matching category folder' },
  { label: '💡 Expand', cmd: 'expand with more detail and examples' },
];

export default function NoteEditorScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { notes, addNote, updateNote, addTask, settings } = useAppContext();
  const colors = useColors();
  const accent = settings.accentColor || colors.primary;

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<CategoryType>('personal');
  const [fontStyle, setFontStyle] = useState<'regular' | 'bold' | 'italic' | 'monospace'>('regular');
  const [fontFamily, setFontFamily] = useState<'default' | 'serif' | 'monospace' | 'handwriting'>('default');
  const [fontSize, setFontSize] = useState(settings.defaultFontSize || 16);

  const [showAI, setShowAI] = useState(false);
  const [aiCommand, setAiCommand] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<NoteCommandAction | null>(null);

  useEffect(() => {
    if (id) {
      const note = notes.find(n => n.id === id);
      if (note) {
        setTitle(note.title);
        setContent(note.content);
        setCategory(note.category);
        setFontStyle(note.fontStyle);
        setFontFamily(note.fontFamily);
        setFontSize(note.fontSize);
      }
    }
  }, [id, notes]);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a note title');
      return;
    }
    const note: Note = {
      id: id || Date.now().toString(),
      title: title.trim(),
      content,
      category,
      textColor: '#11181C',
      backgroundColor: '#FFFFFF',
      fontStyle,
      fontFamily,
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

  const runAiCommand = async (cmd: string) => {
    if (!cmd.trim()) return;
    const apiKey = settings.openaiApiKey;
    if (!apiKey) {
      Alert.alert(
        'API Key Required',
        'Add your OpenAI API key in Settings → AI Assistant to use this feature.',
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
      Alert.alert('AI Error', err.message || 'Something went wrong. Check your API key.');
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
      Alert.alert('Tasks Created', `${aiResult.tasks.length} task(s) added to your Tasks tab.`);
    }
    setAiResult(null);
    setAiCommand('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <ScreenContainer className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View className="flex-1 px-5 py-4 gap-5">

            {/* Header */}
            <View className="flex-row items-center justify-between">
              <TouchableOpacity onPress={() => router.back()} className="active:opacity-70">
                <Text className="text-base font-semibold" style={{ color: accent }}>← Back</Text>
              </TouchableOpacity>
              <View className="flex-row items-center gap-2">
                <TouchableOpacity
                  onPress={() => { setShowAI(!showAI); setAiResult(null); }}
                  className="px-3 py-2 rounded-full flex-row items-center gap-1"
                  style={{
                    backgroundColor: showAI ? accent : accent + '20',
                    borderWidth: 1,
                    borderColor: accent,
                  }}
                >
                  <Text className="text-sm">✨</Text>
                  <Text className="text-xs font-bold" style={{ color: showAI ? '#fff' : accent }}>AI</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSave}
                  className="px-5 py-2 rounded-full"
                  style={{ backgroundColor: accent }}
                >
                  <Text className="text-sm font-semibold text-white">Save</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Title */}
            <TextInput
              placeholder="Note title..."
              placeholderTextColor={colors.muted}
              value={title}
              onChangeText={setTitle}
              className="text-2xl font-bold text-foreground border-b border-border pb-2"
            />

            {/* Content */}
            <TextInput
              placeholder="Write your note here..."
              placeholderTextColor={colors.muted}
              value={content}
              onChangeText={setContent}
              multiline
              textAlignVertical="top"
              className="text-foreground leading-relaxed min-h-40"
              style={{
                fontSize,
                fontWeight: fontStyle === 'bold' ? 'bold' : 'normal',
                fontStyle: fontStyle === 'italic' ? 'italic' : 'normal',
              }}
            />

            {/* ── AI Command Bar ─────────────────────────────────── */}
            {showAI && (
              <View
                className="rounded-2xl overflow-hidden"
                style={{ borderWidth: 1.5, borderColor: accent }}
              >
                {/* Banner */}
                <View
                  className="px-4 py-3 flex-row items-center gap-2"
                  style={{ backgroundColor: accent + '18' }}
                >
                  <Text>✨</Text>
                  <Text className="text-sm font-bold flex-1" style={{ color: accent }}>
                    AI Assistant
                  </Text>
                  {!settings.openaiApiKey && (
                    <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: '#EF444420' }}>
                      <Text className="text-xs font-semibold" style={{ color: '#EF4444' }}>
                        Add key in Settings
                      </Text>
                    </View>
                  )}
                  {settings.openaiApiKey && (
                    <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: '#10B98120' }}>
                      <Text className="text-xs font-semibold" style={{ color: '#10B981' }}>Active</Text>
                    </View>
                  )}
                </View>

                <View className="p-4 gap-3 bg-surface">
                  {/* Quick chip commands */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View className="flex-row gap-2">
                      {QUICK_COMMANDS.map(({ label, cmd }) => (
                        <TouchableOpacity
                          key={cmd}
                          onPress={() => runAiCommand(cmd)}
                          disabled={aiLoading}
                          className="px-3 py-2 rounded-full border border-border bg-background active:opacity-70"
                        >
                          <Text className="text-xs font-medium text-foreground">{label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>

                  {/* Custom command input */}
                  <View className="flex-row gap-2 items-center">
                    <TextInput
                      value={aiCommand}
                      onChangeText={setAiCommand}
                      placeholder='"put in work folder", "translate to French"...'
                      placeholderTextColor={colors.muted}
                      className="flex-1 bg-background border border-border rounded-xl px-3 py-2.5 text-foreground text-sm"
                      onSubmitEditing={() => runAiCommand(aiCommand)}
                      returnKeyType="send"
                    />
                    <TouchableOpacity
                      onPress={() => runAiCommand(aiCommand)}
                      disabled={aiLoading || !aiCommand.trim()}
                      className="w-11 h-11 rounded-xl items-center justify-center"
                      style={{ backgroundColor: aiCommand.trim() ? accent : accent + '50' }}
                    >
                      {aiLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <Text className="text-white font-bold text-lg">→</Text>
                      }
                    </TouchableOpacity>
                  </View>

                  {/* Loading state */}
                  {aiLoading && (
                    <View className="flex-row items-center gap-2 py-1">
                      <ActivityIndicator size="small" color={accent} />
                      <Text className="text-xs text-muted">AI is thinking...</Text>
                    </View>
                  )}

                  {/* Result preview */}
                  {aiResult && (
                    <View
                      className="rounded-xl p-3 gap-2"
                      style={{ backgroundColor: accent + '10', borderWidth: 1, borderColor: accent + '40' }}
                    >
                      <Text className="text-xs font-bold" style={{ color: accent }}>
                        AI Suggestion:
                      </Text>

                      {(aiResult.type === 'update_content' || aiResult.type === 'update_both') && (
                        <Text className="text-sm text-foreground leading-relaxed" numberOfLines={6}>
                          {aiResult.type === 'update_content' ? aiResult.content : aiResult.content}
                        </Text>
                      )}
                      {(aiResult.type === 'update_category' || aiResult.type === 'update_both') && (
                        <Text className="text-sm text-foreground">
                          📁 Move to{' '}
                          <Text
                            className="font-bold"
                            style={{ color: CATEGORY_COLORS[aiResult.category] }}
                          >
                            {aiResult.category}
                          </Text>
                          {' '}folder
                        </Text>
                      )}
                      {aiResult.type === 'create_tasks' && (
                        <View className="gap-1">
                          {aiResult.tasks.map((t, i) => (
                            <Text key={i} className="text-sm text-foreground">• {t.title}</Text>
                          ))}
                        </View>
                      )}
                      {aiResult.type === 'answer' && (
                        <Text className="text-sm text-foreground leading-relaxed">{aiResult.text}</Text>
                      )}

                      {aiResult.type !== 'answer' && (
                        <View className="flex-row gap-2 mt-1">
                          <TouchableOpacity
                            onPress={applyAiResult}
                            className="flex-1 py-2.5 rounded-lg items-center"
                            style={{ backgroundColor: accent }}
                          >
                            <Text className="text-xs font-bold text-white">✓ Apply</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setAiResult(null)}
                            className="flex-1 py-2.5 rounded-lg items-center bg-background border border-border"
                          >
                            <Text className="text-xs font-medium text-muted">✕ Discard</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Folder (Category) */}
            <View>
              <Text className="text-xs font-semibold text-muted mb-2 uppercase tracking-wide">Folder</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {(['work', 'personal', 'ideas', 'health', 'finance', 'learning', 'creative', 'archive'] as CategoryType[]).map(cat => (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setCategory(cat)}
                      className="px-3 py-2 rounded-full"
                      style={{
                        backgroundColor: category === cat ? CATEGORY_COLORS[cat] : CATEGORY_COLORS[cat] + '20',
                        borderWidth: 1.5,
                        borderColor: category === cat ? CATEGORY_COLORS[cat] : 'transparent',
                      }}
                    >
                      <Text
                        className="text-xs font-semibold capitalize"
                        style={{ color: category === cat ? '#fff' : CATEGORY_COLORS[cat] }}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>

            {/* Font Style */}
            <View>
              <Text className="text-xs font-semibold text-muted mb-2 uppercase tracking-wide">Style</Text>
              <View className="flex-row gap-2">
                {FONT_STYLES.map(style => (
                  <TouchableOpacity
                    key={style}
                    onPress={() => setFontStyle(style)}
                    className="flex-1 py-2 rounded-lg border items-center"
                    style={{
                      borderColor: fontStyle === style ? accent : colors.border,
                      backgroundColor: fontStyle === style ? accent + '18' : colors.surface,
                    }}
                  >
                    <Text
                      className="text-xs capitalize"
                      style={{
                        color: fontStyle === style ? accent : colors.foreground,
                        fontWeight: style === 'bold' ? 'bold' : '500',
                        fontStyle: style === 'italic' ? 'italic' : 'normal',
                      }}
                    >
                      {style}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Font Size */}
            <View className="pb-4">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-xs font-semibold text-muted uppercase tracking-wide">Font Size</Text>
                <Text className="text-xs font-bold" style={{ color: accent }}>{fontSize}px</Text>
              </View>
              <View className="flex-row items-center gap-3">
                <TouchableOpacity
                  onPress={() => setFontSize(Math.max(12, fontSize - 2))}
                  className="w-9 h-9 rounded-lg items-center justify-center border border-border bg-surface"
                >
                  <Text className="text-base font-bold text-foreground">−</Text>
                </TouchableOpacity>
                <View className="flex-1 h-2 bg-border rounded-full overflow-hidden">
                  <View
                    className="h-full rounded-full"
                    style={{ width: `${((fontSize - 12) / 16) * 100}%`, backgroundColor: accent }}
                  />
                </View>
                <TouchableOpacity
                  onPress={() => setFontSize(Math.min(28, fontSize + 2))}
                  className="w-9 h-9 rounded-lg items-center justify-center border border-border bg-surface"
                >
                  <Text className="text-base font-bold text-foreground">+</Text>
                </TouchableOpacity>
              </View>
            </View>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
