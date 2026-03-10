import {
  Text, View, TouchableOpacity, TextInput, FlatList, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useColors } from "@/hooks/use-colors";
import { useRouter } from "expo-router";
import { useState, useRef, useCallback, useEffect } from "react";
import { Note, Task, CategoryType } from "@/types";
import { sendChatMessage, ChatMessage, ChatAction } from "@/lib/ai-chat-service";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Haptics from "expo-haptics";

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
  const insets = useSafeAreaInsets();
  const { notes, tasks, subFolders, settings, addNote, addTask } = useAppContext();
  const colors = useColors();
  const accent = settings.accentColor || colors.primary;
  const apiKey = settings.openaiApiKey || '';

  // Tab bar height (must match _layout.tsx calculation)
  const tabBarHeight = 64 + (Platform.OS === 'web' ? 12 : Math.max(insets.bottom, 8));

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const flatListRef = useRef<FlatList>(null);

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
      const action = await sendChatMessage(msg, messages, notes, tasks, subFolders, apiKey);

      // Execute side effects
      if (action.type === 'create_note') await handleCreateNote(action);
      if (action.type === 'create_task') await handleCreateTask(action);

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: action.type === 'message' ? action.text : action.text,
        action,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, aiMsg]);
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

  const renderActionCard = (action: ChatAction) => {
    if (action.type === 'create_note') {
      return (
        <View style={{
          marginTop: 8, borderRadius: 12, padding: 12,
          backgroundColor: '#EC4899' + '15', borderWidth: 1, borderColor: '#EC4899' + '30',
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <MaterialIcons name="note-add" size={14} color="#EC4899" />
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#EC4899', textTransform: 'uppercase' }}>Note Created</Text>
          </View>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground }}>{action.note.title}</Text>
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }} numberOfLines={2}>{action.note.content}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: '#EC4899' + '20' }}>
              <Text style={{ fontSize: 10, fontWeight: '600', color: '#EC4899', textTransform: 'capitalize' }}>{action.note.category}</Text>
            </View>
          </View>
        </View>
      );
    }
    if (action.type === 'create_task') {
      const pColor = action.task.priority === 'high' ? '#EF4444' : action.task.priority === 'medium' ? '#F59E0B' : '#10B981';
      return (
        <View style={{
          marginTop: 8, borderRadius: 12, padding: 12,
          backgroundColor: pColor + '10', borderWidth: 1, borderColor: pColor + '30',
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <MaterialIcons name="add-task" size={14} color={pColor} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: pColor, textTransform: 'uppercase' }}>Task Created</Text>
          </View>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground }}>{action.task.title}</Text>
          {action.task.description ? <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }} numberOfLines={2}>{action.task.description}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: pColor + '20' }}>
              <Text style={{ fontSize: 10, fontWeight: '600', color: pColor, textTransform: 'capitalize' }}>{action.task.priority}</Text>
            </View>
            {action.task.dueDate && (
              <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: accent + '15' }}>
                <Text style={{ fontSize: 10, fontWeight: '600', color: accent }}>{action.task.dueDate}</Text>
              </View>
            )}
          </View>
        </View>
      );
    }
    if (action.type === 'show_tasks' && action.taskIds.length > 0) {
      const shown = tasks.filter(t => action.taskIds.includes(t.id)).slice(0, 5);
      if (shown.length === 0) return null;
      return (
        <View style={{ marginTop: 8, gap: 6 }}>
          {shown.map(t => {
            const pColor = t.priority === 'high' ? '#EF4444' : t.priority === 'medium' ? '#F59E0B' : '#10B981';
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
              <MaterialIcons name="auto-awesome" size={14} color="#fff" />
            </View>
            <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>AI Diary</Text>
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
            color: isUser ? '#fff' : colors.foreground,
          }}>
            {item.content}
          </Text>
          {item.action && renderActionCard(item.action)}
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
    <ScreenContainer style={{ flex: 1, backgroundColor: colors.background }}>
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
                <MaterialIcons name="auto-awesome" size={18} color="#fff" />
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
            {/* Refresh / New Chat button */}
            <TouchableOpacity
              onPress={() => {
                setMessages([]);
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

        {/* Messages */}
        {messages.length === 0 ? (
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1, justifyContent: keyboardVisible ? 'flex-start' : 'center',
              alignItems: 'center', paddingHorizontal: 24, paddingVertical: 20,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {!keyboardVisible && (
              <>
                <MaterialIcons name="auto-awesome" size={48} color={accent + '40'} />
                <Text style={{ fontSize: 17, fontWeight: '700', color: colors.foreground, marginTop: 12, textAlign: 'center' }}>
                  Hi! I'm your AI Diary assistant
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
                  <MaterialIcons name="wb-sunny" size={18} color="#fff" />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>Get Today's Briefing</Text>
                </TouchableOpacity>
              </>
            )}

            {/* Suggestion chips */}
            <View style={{
              flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
              gap: 8, marginTop: keyboardVisible ? 8 : 16,
            }}>
              {SUGGESTIONS.filter(s => s.label !== 'Morning brief').map(s => (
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
                    backgroundColor: colors.surface,
                    borderWidth: 1, borderColor: colors.border,
                  }}
                >
                  <MaterialIcons name={s.icon} size={14} color={accent} />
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
            contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}
            onContentSizeChange={scrollToEnd}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {/* Loading indicator */}
        {loading && (
          <View style={{
            flexDirection: 'row', alignItems: 'center', gap: 6,
            paddingHorizontal: 16, paddingVertical: 4,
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
            style={{ maxHeight: 36 }}
            contentContainerStyle={{ paddingHorizontal: 12, gap: 6, flexDirection: 'row', alignItems: 'center' }}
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

        {/* Input bar — snug against keyboard, scrollable for long text */}
        <View style={{
          flexDirection: 'row', alignItems: 'flex-end', gap: 8,
          paddingHorizontal: 12, paddingTop: 6, paddingBottom: 6,
          borderTopWidth: 1, borderTopColor: colors.border,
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
              placeholder="Ask AI or give a command..."
              placeholderTextColor={colors.muted}
              multiline
              scrollEnabled
              textAlignVertical="center"
              style={{
                flex: 1, fontSize: 14, color: colors.foreground,
                maxHeight: 120, paddingVertical: Platform.OS === 'ios' ? 4 : 2,
              }}
              onSubmitEditing={() => send()}
              blurOnSubmit={false}
            />
          </View>
          <TouchableOpacity
            onPress={() => send()}
            disabled={loading || !input.trim()}
            style={{
              width: 40, height: 40, borderRadius: 20,
              backgroundColor: input.trim() && !loading ? accent : accent + '40',
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            {loading
              ? <ActivityIndicator size="small" color="#fff" />
              : <MaterialIcons name="send" size={18} color="#fff" />
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
