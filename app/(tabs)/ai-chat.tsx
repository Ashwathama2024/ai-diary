import {
  Text, View, TouchableOpacity, TextInput, FlatList, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useColors } from "@/hooks/use-colors";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Note, Task, CategoryType } from "@/types";
import { sendChatMessage, ChatMessage, ChatAction } from "@/lib/ai-chat-service";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Haptics from "expo-haptics";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { speakText, stopSpeaking } from "@/lib/voice-service";
import { PRIORITY_COLORS, contrastText } from "@/lib/category-colors";
import { SwipePages } from "@/components/swipe-pages";
import { PulseFeed } from "@/components/pulse-feed";
import { SemanticSearch } from "@/components/semantic-search";
import { LENSES, type Lens } from "@/lib/lenses";

const SUGGESTIONS = [
  { label: "Today's plan", icon: 'today' as const, msg: "What's my plan for today? Show me today's tasks and recent notes." },
  { label: 'Morning brief', icon: 'wb-sunny' as const, msg: "Give me a morning briefing: pending tasks, upcoming deadlines, and recent notes." },
  { label: 'Quick note', icon: 'edit-note' as const, msg: 'Note this in personal: ' },
  { label: 'Add task', icon: 'add-task' as const, msg: 'Add task: ' },
  { label: 'Summarize', icon: 'summarize' as const, msg: 'Summarize my recent notes' },
  { label: 'By category', icon: 'category' as const, msg: 'Give me a summary of my tasks grouped by category' },
  { label: 'High priority', icon: 'priority-high' as const, msg: 'Show me all my high priority tasks' },
  { label: 'Overdue', icon: 'warning' as const, msg: 'Do I have any overdue or missed tasks?' },
];

export default function AIChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ voiceMessage?: string; seed?: string; seedTitle?: string; seedRefs?: string; seedType?: string }>();
  const insets = useSafeAreaInsets();
  const { notes, tasks, subFolders, settings, addNote, addTask } = useAppContext();
  const colors = useColors();
  const accent = settings.accentColor || colors.primary;
  const onAccent = contrastText(accent);
  const apiKey = settings.openaiApiKey || '';

  // AI-proposed note/task creations wait for the user to Add or Dismiss (no auto-apply).
  const [actionStatus, setActionStatus] = useState<Record<string, 'added' | 'dismissed'>>({});

  // Tab bar height (must match _layout.tsx calculation)
  const tabBarHeight = 64 + (Platform.OS === 'web' ? 12 : Math.max(insets.bottom, 8));

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [voiceModeEnabled, setVoiceModeEnabled] = useState(false);
  // Tier 2: which notes/tasks the conversation is focused on (from a Pulse nudge).
  const [context, setContext] = useState<{ title: string; refIds: string[]; refType: string } | null>(null);
  const [activeLens, setActiveLens] = useState<Lens | null>(null);
  const flatListRef = useRef<FlatList>(null);

  const contextItems = useMemo(() => {
    if (!context) return [] as { id: string; title: string; kind: 'note' | 'task' }[];
    return context.refIds
      .map((id) => {
        const n = notes.find((x) => x.id === id);
        if (n) return { id, title: n.title || 'Untitled', kind: 'note' as const };
        const t = tasks.find((x) => x.id === id);
        if (t) return { id, title: t.title || 'Untitled', kind: 'task' as const };
        return null;
      })
      .filter(Boolean) as { id: string; title: string; kind: 'note' | 'task' }[];
  }, [context, notes, tasks]);

  // Voice recorder hook
  const { voiceState, recordingDuration, startRecording, stopRecording, cancelRecording } =
    useVoiceRecorder({
      apiKey,
      whisperModel: settings.whisperModel,
      onTranscription: (text: string) => {
        send(text);
      },
      onError: (error: string) => {
        Alert.alert('Voice Error', error);
      },
    });

  // Handle voice message from home screen FAB
  useEffect(() => {
    if (params.voiceMessage && apiKey) {
      setVoiceModeEnabled(true);
      send(params.voiceMessage);
      router.setParams({ voiceMessage: '' });
    }
  }, [params.voiceMessage]);

  // Handle a Pulse nudge tap → open primed to discuss that context.
  useEffect(() => {
    if (!params.seed) return;
    if (params.seedTitle || params.seedRefs) {
      setContext({
        title: params.seedTitle || 'Focus',
        refIds: (params.seedRefs || '').split(',').filter(Boolean),
        refType: params.seedType || 'theme',
      });
    }
    if (apiKey) {
      send(params.seed);
    } else {
      setInput(params.seed);
    }
    router.setParams({ seed: '', seedTitle: '', seedRefs: '', seedType: '' });
  }, [params.seed]);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardVisible(false),
    );
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  const scrollToEnd = useCallback(() => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  }, []);

  const handleCreateNote = async (action: ChatAction & { type: 'create_note' }) => {
    const note: Note = {
      id: Date.now().toString(),
      title: action.note.title,
      content: action.note.content,
      category: action.note.category,
      subfolderId: action.note.subfolderId,
      textColor: '#11181C',
      backgroundColor: '#FFFFFF',
      fontStyle: 'regular',
      fontFamily: 'default',
      fontSize: 16,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await addNote(note);
  };

  const handleCreateTask = async (action: ChatAction & { type: 'create_task' }) => {
    let dueDate: number | undefined;
    if (action.task.dueDate) {
      const d = new Date(action.task.dueDate);
      if (!isNaN(d.getTime())) dueDate = d.getTime();
    }
    const task: Task = {
      id: Date.now().toString(),
      title: action.task.title,
      description: action.task.description,
      category: action.task.category,
      priority: action.task.priority,
      completed: false,
      dueDate,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await addTask(task);
  };

  const applyChatNote = async (msgId: string, action: ChatAction & { type: 'create_note' }) => {
    await handleCreateNote(action);
    setActionStatus(s => ({ ...s, [msgId]: 'added' }));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const applyChatTask = async (msgId: string, action: ChatAction & { type: 'create_task' }) => {
    await handleCreateTask(action);
    setActionStatus(s => ({ ...s, [msgId]: 'added' }));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const dismissAction = (msgId: string) => {
    setActionStatus(s => ({ ...s, [msgId]: 'dismissed' }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const send = async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg) return;
    if (!apiKey) {
      Alert.alert('API Key Required', 'Go to Settings and add your OpenAI API key to use the AI assistant.');
      return;
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: msg,
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    scrollToEnd();

    try {
      const action = await sendChatMessage(msg, messages, notes, tasks, subFolders, apiKey, activeLens?.hint);

      // Note: create_note / create_task are NOT auto-applied — the user confirms
      // via the Add / Dismiss buttons on the action card (user freedom of choice).

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: action.type === 'message' ? action.text : action.text,
        action,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, aiMsg]);

      // Speak AI response if voice mode is enabled
      if (voiceModeEnabled) {
        speakText(action.text);
      }
    } catch (err: any) {
      const errMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: err.message || 'Something went wrong.',
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  };

  const renderActionButtons = (
    msgId: string,
    status: 'added' | 'dismissed' | undefined,
    onApply: () => void,
    kind: 'note' | 'task',
  ) => {
    if (status === 'added') {
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 }}>
          <MaterialIcons name="check-circle" size={14} color={colors.success} />
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.success }}>Added to your {kind}s</Text>
        </View>
      );
    }
    if (status === 'dismissed') {
      return <Text style={{ fontSize: 12, color: colors.muted, marginTop: 10 }}>Dismissed</Text>;
    }
    return (
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <TouchableOpacity
          onPress={onApply}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8, borderRadius: 10, backgroundColor: accent }}
          activeOpacity={0.85}
        >
          <MaterialIcons name="add" size={16} color={onAccent} />
          <Text style={{ fontSize: 13, fontWeight: '700', color: onAccent }}>Add {kind}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => dismissAction(msgId)}
          style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
          activeOpacity={0.85}
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.muted }}>Dismiss</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderActionCard = (action: ChatAction, msgId: string, status?: 'added' | 'dismissed') => {
    if (action.type === 'create_note') {
      return (
        <View style={{
          marginTop: 8, borderRadius: 12, padding: 12,
          backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <MaterialIcons name="note-add" size={14} color={accent} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: accent, textTransform: 'uppercase' }}>Suggested note</Text>
          </View>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground }}>{action.note.title}</Text>
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }} numberOfLines={2}>{action.note.content}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: colors.surface }}>
              <Text style={{ fontSize: 10, fontWeight: '600', color: colors.muted, textTransform: 'capitalize' }}>{action.note.category}</Text>
            </View>
          </View>
          {renderActionButtons(msgId, status, () => applyChatNote(msgId, action), 'note')}
        </View>
      );
    }
    if (action.type === 'create_task') {
      const pColor = PRIORITY_COLORS[action.task.priority];
      return (
        <View style={{
          marginTop: 8, borderRadius: 12, padding: 12,
          backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <MaterialIcons name="add-task" size={14} color={accent} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: accent, textTransform: 'uppercase' }}>Suggested task</Text>
          </View>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground }}>{action.task.title}</Text>
          {action.task.description ? <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }} numberOfLines={2}>{action.task.description}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: pColor + '20' }}>
              <Text style={{ fontSize: 10, fontWeight: '600', color: pColor, textTransform: 'capitalize' }}>{action.task.priority}</Text>
            </View>
            {action.task.dueDate && (
              <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: colors.surface }}>
                <Text style={{ fontSize: 10, fontWeight: '600', color: colors.muted }}>{action.task.dueDate}</Text>
              </View>
            )}
          </View>
          {renderActionButtons(msgId, status, () => applyChatTask(msgId, action), 'task')}
        </View>
      );
    }
    if (action.type === 'show_tasks' && action.taskIds.length > 0) {
      const shown = tasks.filter(t => action.taskIds.includes(t.id)).slice(0, 5);
      if (shown.length === 0) return null;
      return (
        <View style={{ marginTop: 8, gap: 6 }}>
          {shown.map(t => {
            const pColor = PRIORITY_COLORS[t.priority];
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => router.push({ pathname: '/(tabs)/task-editor', params: { id: t.id } })}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 8,
                  borderRadius: 10, padding: 10,
                  backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
                }}
              >
                <View style={{
                  width: 8, height: 8, borderRadius: 4, backgroundColor: pColor,
                }} />
                <Text style={{ flex: 1, fontSize: 13, fontWeight: '500', color: colors.foreground }} numberOfLines={1}>
                  {t.title}
                </Text>
                <MaterialIcons name="chevron-right" size={16} color={colors.muted} />
              </TouchableOpacity>
            );
          })}
        </View>
      );
    }
    if (action.type === 'show_notes' && action.noteIds.length > 0) {
      const shown = notes.filter(n => action.noteIds.includes(n.id)).slice(0, 5);
      if (shown.length === 0) return null;
      return (
        <View style={{ marginTop: 8, gap: 6 }}>
          {shown.map(n => (
            <TouchableOpacity
              key={n.id}
              onPress={() => router.push({ pathname: '/(tabs)/note-editor', params: { id: n.id } })}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 8,
                borderRadius: 10, padding: 10,
                backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
              }}
            >
              <MaterialIcons name="description" size={14} color={accent} />
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '500', color: colors.foreground }} numberOfLines={1}>
                {n.title}
              </Text>
              <MaterialIcons name="chevron-right" size={16} color={colors.muted} />
            </TouchableOpacity>
          ))}
        </View>
      );
    }
    return null;
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    return (
      <View style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        maxWidth: '85%',
        marginBottom: 12,
      }}>
        {!isUser && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <View style={{
              width: 24, height: 24, borderRadius: 12,
              backgroundColor: accent, alignItems: 'center', justifyContent: 'center',
            }}>
              <MaterialIcons name="auto-awesome" size={14} color={onAccent} />
            </View>
            <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>Lumi</Text>
          </View>
        )}
        <View style={{
          borderRadius: 16,
          paddingHorizontal: 14, paddingVertical: 10,
          backgroundColor: isUser ? accent : colors.surface,
          borderWidth: isUser ? 0 : 1,
          borderColor: colors.border,
          borderTopRightRadius: isUser ? 4 : 16,
          borderTopLeftRadius: isUser ? 16 : 4,
        }}>
          <Text style={{
            fontSize: 14, lineHeight: 20,
            color: isUser ? onAccent : colors.foreground,
          }}>
            {item.content}
          </Text>
          {item.action && renderActionCard(item.action, item.id, actionStatus[item.id])}
        </View>
        <Text style={{
          fontSize: 10, color: colors.muted, marginTop: 3,
          alignSelf: isUser ? 'flex-end' : 'flex-start',
          marginHorizontal: 4,
        }}>
          {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    );
  };

  return (
    <ScreenContainer style={{ flex: 1 }}>
      <SwipePages>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
        keyboardVerticalOffset={tabBarHeight}
      >
        {/* Header — compact */}
        <View style={{
          paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10,
          borderBottomWidth: 1, borderBottomColor: colors.border,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={{
                width: 36, height: 36, borderRadius: 18,
                backgroundColor: accent, alignItems: 'center', justifyContent: 'center',
              }}>
                <MaterialIcons name="auto-awesome" size={18} color={onAccent} />
              </View>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.foreground }}>AI Assistant</Text>
                {!keyboardVisible && (
                  <Text style={{ fontSize: 11, color: colors.muted }}>
                    {apiKey ? 'Ask me anything about your diary' : 'Add API key in Settings'}
                  </Text>
                )}
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {/* Voice mode toggle */}
              <TouchableOpacity
                onPress={() => {
                  const newState = !voiceModeEnabled;
                  setVoiceModeEnabled(newState);
                  if (!newState) stopSpeaking();
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                style={{
                  width: 36, height: 36, borderRadius: 18,
                  backgroundColor: voiceModeEnabled ? accent + '25' : colors.surface,
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: 1, borderColor: voiceModeEnabled ? accent : colors.border,
                }}
                activeOpacity={0.7}
              >
                <MaterialIcons
                  name={voiceModeEnabled ? "volume-up" : "volume-off"}
                  size={18}
                  color={voiceModeEnabled ? accent : colors.muted}
                />
              </TouchableOpacity>
              {/* Refresh / New Chat button */}
              <TouchableOpacity
                onPress={() => {
                  setMessages([]);
                  stopSpeaking();
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                disabled={messages.length === 0}
                style={{
                  width: 36, height: 36, borderRadius: 18,
                  backgroundColor: messages.length > 0 ? colors.surface : colors.surface + '60',
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: 1, borderColor: colors.border,
                }}
                activeOpacity={0.7}
              >
                <MaterialIcons name="refresh" size={18} color={messages.length > 0 ? accent : colors.muted} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Context bar — what the conversation is focused on (from a Pulse nudge) */}
        {context && (
          <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialIcons name="my-location" size={14} color={accent} />
              <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: colors.foreground }} numberOfLines={1}>
                In focus: {context.title}
              </Text>
              <TouchableOpacity onPress={() => setContext(null)} hitSlop={8} accessibilityLabel="Clear focus">
                <MaterialIcons name="close" size={16} color={colors.muted} />
              </TouchableOpacity>
            </View>

            {contextItems.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {contextItems.map((it) => (
                  <TouchableOpacity
                    key={it.id}
                    onPress={() => router.push({ pathname: it.kind === 'note' ? '/(tabs)/note-editor' : '/(tabs)/task-editor', params: { id: it.id } })}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
                  >
                    <MaterialIcons name={it.kind === 'note' ? 'description' : 'check-circle-outline'} size={12} color={accent} />
                    <Text style={{ fontSize: 11, color: colors.foreground, maxWidth: 150 }} numberOfLines={1}>{it.title}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {([
                { label: 'Plan', icon: 'event-note', prompt: 'Help me turn this into a concrete plan with next steps.' },
                { label: 'Break into tasks', icon: 'account-tree', prompt: 'Break this down into a few actionable tasks I can add.' },
                { label: 'Summarize', icon: 'summarize', prompt: 'Summarize what these are about in a few bullets.' },
                { label: 'Conclude', icon: 'lightbulb', prompt: 'What did I conclude or decide across these? What is still open?' },
              ] as const).map((q) => {
                const titles = contextItems.map((i) => `"${i.title}"`).join(', ');
                const prompt = titles ? `${q.prompt} Focus on: ${titles}.` : q.prompt;
                return (
                  <TouchableOpacity
                    key={q.label}
                    onPress={() => send(prompt)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: accent + '1A', borderWidth: 1, borderColor: accent + '40' }}
                  >
                    <MaterialIcons name={q.icon as any} size={12} color={accent} />
                    <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>{q.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Messages */}
        {messages.length === 0 ? (
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1, justifyContent: keyboardVisible ? 'flex-start' : 'center',
              alignItems: 'center', paddingHorizontal: 24, paddingTop: 20, paddingBottom: 28,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {!keyboardVisible && (
              <>
                <MaterialIcons name="auto-awesome" size={48} color={accent + '40'} />
                <Text style={{ fontSize: 17, fontWeight: '700', color: colors.foreground, marginTop: 12, textAlign: 'center' }}>
                  Hi! I'm Lumi, your AI assistant
                </Text>
                <Text style={{ fontSize: 13, color: colors.muted, marginTop: 6, textAlign: 'center', lineHeight: 20 }}>
                  Create notes & tasks, get your daily plan, summarize your diary, and more.
                </Text>

                {/* Prominent Morning Briefing button */}
                <TouchableOpacity
                  onPress={() => send("Give me a morning briefing: pending tasks, upcoming deadlines, and recent notes.")}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 8,
                    marginTop: 20, paddingHorizontal: 18, paddingVertical: 12,
                    borderRadius: 14, backgroundColor: accent,
                    shadowColor: accent, shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: 0.25, shadowRadius: 6, elevation: 4,
                  }}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="wb-sunny" size={18} color={onAccent} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: onAccent }}>Get Today's Briefing</Text>
                </TouchableOpacity>
              </>
            )}

            {/* Semantic search — search the second brain by meaning */}
            <View style={{ width: '100%', maxWidth: 520, marginTop: keyboardVisible ? 8 : 20 }}>
              <SemanticSearch />
            </View>

            {/* Pulse — proactive insights to jump into */}
            {!keyboardVisible && (
              <View style={{ width: '100%', maxWidth: 520, marginTop: 20 }}>
                <PulseFeed hideWhenEmpty limit={3} />
              </View>
            )}

            {/* Domain lenses — focus a part of your life */}
            {!keyboardVisible && (
              <View style={{ width: '100%', maxWidth: 520, marginTop: 18, gap: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.muted, textAlign: 'center' }}>Focus a lens</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
                  {LENSES.map((l) => {
                    const on = activeLens?.id === l.id;
                    return (
                      <TouchableOpacity
                        key={l.id}
                        onPress={() => setActiveLens(on ? null : l)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: on ? l.color : colors.surface, borderWidth: 1, borderColor: on ? l.color : colors.border }}
                      >
                        <MaterialIcons name={l.icon as any} size={14} color={on ? contrastText(l.color) : l.color} />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: on ? contrastText(l.color) : colors.foreground }}>{l.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Suggestion chips — swap to the active lens's prompts */}
            <View style={{
              flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
              gap: 8, marginTop: keyboardVisible ? 8 : 16,
            }}>
              {(activeLens ? activeLens.prompts : SUGGESTIONS.filter(s => s.label !== 'Morning brief')).map((s: any) => (
                <TouchableOpacity
                  key={s.msg}
                  onPress={() => {
                    if (s.msg.endsWith(': ')) {
                      setInput(s.msg);
                    } else {
                      send(s.msg);
                    }
                  }}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 5,
                    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18,
                    backgroundColor: activeLens ? activeLens.color + '1A' : colors.surface,
                    borderWidth: 1, borderColor: activeLens ? activeLens.color + '40' : colors.border,
                  }}
                >
                  <MaterialIcons name={s.icon as any} size={14} color={activeLens ? activeLens.color : accent} />
                  <Text style={{ fontSize: 12, fontWeight: '500', color: colors.foreground }}>{s.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={item => item.id}
            contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16 }}
            onContentSizeChange={scrollToEnd}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {/* Loading indicator */}
        {loading && (
          <View style={{
            flexDirection: 'row', alignItems: 'center', gap: 6,
            paddingHorizontal: 16, paddingVertical: 6,
          }}>
            <ActivityIndicator size="small" color={accent} />
            <Text style={{ fontSize: 11, color: colors.muted }}>AI is thinking...</Text>
          </View>
        )}

        {/* Quick action chips (visible during conversation, hidden when keyboard is open) */}
        {messages.length > 0 && !loading && !keyboardVisible && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            // No maxHeight: the chips grow with the user's font scale, and a fixed cap
            // clipped them. flexGrow/flexShrink 0 keeps the row hugging its content
            // instead of stretching into the message list.
            style={{ flexGrow: 0, flexShrink: 0, marginBottom: 8 }}
            contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 2, gap: 6, flexDirection: 'row', alignItems: 'center' }}
          >
            {SUGGESTIONS.slice(0, 5).map(s => (
              <TouchableOpacity
                key={s.msg}
                onPress={() => {
                  if (s.msg.endsWith(': ')) setInput(s.msg);
                  else send(s.msg);
                }}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14,
                  backgroundColor: colors.surface,
                  borderWidth: 1, borderColor: colors.border,
                }}
              >
                <MaterialIcons name={s.icon} size={12} color={accent} />
                <Text style={{ fontSize: 11, fontWeight: '500', color: colors.foreground }}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Voice recording/transcribing banner */}
        {voiceState === 'recording' && (
          <View style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            gap: 8, paddingVertical: 6, backgroundColor: '#EF4444' + '12',
          }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444' }} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#EF4444' }}>
              Recording... {Math.floor(recordingDuration / 60)}:{String(recordingDuration % 60).padStart(2, '0')}
            </Text>
            <TouchableOpacity onPress={cancelRecording}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.muted }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
        {voiceState === 'transcribing' && (
          <View style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            gap: 8, paddingVertical: 6, backgroundColor: accent + '10',
          }}>
            <ActivityIndicator size="small" color={accent} />
            <Text style={{ fontSize: 12, fontWeight: '500', color: accent }}>
              Transcribing your voice...
            </Text>
          </View>
        )}

        {/* Input bar — snug against keyboard, scrollable for long text */}
        <View style={{
          flexDirection: 'row', alignItems: 'flex-end', gap: 8,
          paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10,
          borderTopWidth: voiceState !== 'idle' ? 0 : 1, borderTopColor: colors.border,
          backgroundColor: colors.background,
        }}>
          <View style={{
            flex: 1, flexDirection: 'row', alignItems: 'flex-end',
            backgroundColor: colors.surface,
            borderWidth: 1, borderColor: colors.border,
            borderRadius: 22, paddingHorizontal: 14, paddingVertical: 6,
            minHeight: 40, maxHeight: 140,
          }}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={voiceState === 'recording' ? 'Listening...' : 'Ask AI or give a command...'}
              placeholderTextColor={colors.muted}
              multiline
              scrollEnabled
              textAlignVertical="center"
              editable={voiceState === 'idle'}
              style={{
                flex: 1, fontSize: 14, color: colors.foreground,
                maxHeight: 120, paddingVertical: Platform.OS === 'ios' ? 4 : 2,
              }}
              onSubmitEditing={() => send()}
              blurOnSubmit={false}
            />
          </View>
          {/* Mic button */}
          <TouchableOpacity
            onPress={() => {
              if (voiceState === 'idle') {
                startRecording();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              } else if (voiceState === 'recording') {
                stopRecording();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
            }}
            disabled={voiceState === 'transcribing' || loading}
            style={{
              width: 40, height: 40, borderRadius: 20,
              backgroundColor:
                voiceState === 'recording' ? '#EF4444' :
                voiceState === 'transcribing' ? accent + '40' :
                colors.surface,
              alignItems: 'center', justifyContent: 'center',
              borderWidth: voiceState === 'idle' ? 1 : 0,
              borderColor: colors.border,
            }}
          >
            {voiceState === 'transcribing' ? (
              <ActivityIndicator size="small" color={accent} />
            ) : (
              <MaterialIcons
                name={voiceState === 'recording' ? 'stop' : 'mic'}
                size={20}
                color={voiceState === 'recording' ? '#fff' : accent}
              />
            )}
          </TouchableOpacity>
          {/* Send button */}
          <TouchableOpacity
            onPress={() => send()}
            disabled={loading || !input.trim() || voiceState !== 'idle'}
            style={{
              width: 40, height: 40, borderRadius: 20,
              backgroundColor: input.trim() && !loading && voiceState === 'idle' ? accent : accent + '40',
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            {loading
              ? <ActivityIndicator size="small" color={onAccent} />
              : <MaterialIcons name="send" size={18} color={onAccent} />
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
      </SwipePages>
    </ScreenContainer>
  );
}
