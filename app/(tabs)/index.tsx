import { ScrollView, Text, View, TouchableOpacity, ActivityIndicator, Alert } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect, useMemo } from "react";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Haptics from "expo-haptics";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { CATEGORY_COLORS, PRIORITY_COLORS, contrastText } from "@/lib/category-colors";
import { computeInsights } from "@/lib/insights";
import { ProgressRing } from "@/components/charts/progress-ring";
import { MiniBars } from "@/components/charts/mini-bars";
import { MagneticPressable } from "@/components/magnetic-pressable";
import { AnimatedListItem } from "@/components/animated-list-item";
import { SwipePages } from "@/components/swipe-pages";
import { GlassCard } from "@/components/glass-card";
import { AccentActionButton } from "@/components/accent-action-button";
import { PulseFeed } from "@/components/pulse-feed";
import { RemindersModal } from "@/components/reminders-modal";
import { stripMarkdown } from "@/components/rich-text";

export default function HomeScreen() {
  const router = useRouter();
  const { notes, tasks, settings, isLoading, updateSettings } = useAppContext();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const accent = settings.accentColor || colors.primary;
  const onAccent = contrastText(accent);

  // Live date — updates every minute (must be before any early return)
  const [now, setNow] = useState(new Date());
  const [showReminders, setShowReminders] = useState(false);

  // First run → open the guide once.
  useEffect(() => {
    if (!isLoading && settings.onboarded !== true) {
      updateSettings({ ...settings, onboarded: true });
      router.push("/(tabs)/guide");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const insights = useMemo(
    () => computeInsights(notes, tasks, now.getTime()),
    [notes, tasks, now],
  );

  // Voice recorder for quick voice commands from home
  const { voiceState, recordingDuration, startRecording, stopRecording, cancelRecording } =
    useVoiceRecorder({
      apiKey: settings.openaiApiKey || '',
      whisperModel: settings.whisperModel,
      onTranscription: (text: string) => {
        router.push({
          pathname: '/(tabs)/ai-chat',
          params: { voiceMessage: text },
        });
      },
      onError: (error: string) => {
        Alert.alert('Voice Error', error);
      },
    });

  if (isLoading) {
    return (
      <ScreenContainer className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={accent} />
      </ScreenContainer>
    );
  }

  const pendingTasks = tasks.filter(t => !t.completed).slice(0, 3);
  const remindCount = notes.filter(n => n.remind).length + tasks.filter(t => t.remind).length;
  const attention = insights.overdue.length + insights.dueToday.length;
  const topCategories = insights.categoryBreakdown.slice(0, 5).map(c => ({ label: c.category, value: c.count }));

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const diff = now.getTime() - d.getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return d.toLocaleDateString();
  };

  const liveDate = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const liveTime = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  return (
    <ScreenContainer className="flex-1">
      <SwipePages>
      {/* Clears the floating mic FAB: it sits at bottom insets.bottom + 80 and is 56px
          tall, so its top edge is insets.bottom + 136 — content must stop above that. */}
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 152 }}>
        <View className="flex-1 px-5 py-6 gap-5">

          {/* Header — brand + live date */}
          <View className="pt-2">
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 26, fontWeight: '800', color: accent, letterSpacing: -0.5 }}>Lumi</Text>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.muted }}>{liveTime}</Text>
            </View>
            <Text className="text-xl font-bold text-foreground">{liveDate}</Text>
          </View>

          {/* Reminders board button */}
          <TouchableOpacity onPress={() => setShowReminders(true)} activeOpacity={0.85}>
            <GlassCard tint={accent + '14'} borderColor={accent + '33'} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: accent + '22' }}>
                <MaterialIcons name="alarm-on" size={20} color={accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.foreground }}>Reminders</Text>
                <Text style={{ fontSize: 12, color: colors.muted }}>
                  {remindCount > 0 ? `${remindCount} pinned · tap to view` : 'Pin notes & tasks to keep them here'}
                </Text>
              </View>
              {remindCount > 0 && (
                <View style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: accent }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: onAccent }}>{remindCount}</Text>
                </View>
              )}
              <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
            </GlassCard>
          </TouchableOpacity>

          {/* Hero — completion ring + streak + counts */}
          <GlassCard radius={24} style={{ flexDirection: 'row', alignItems: 'center', gap: 18, padding: 20 }}>
            <ProgressRing
              progress={insights.completionPct / 100}
              color={accent}
              trackColor={colors.border}
              textColor={colors.foreground}
              label={`${insights.completionPct}%`}
              sublabel="done"
            />
            <View style={{ flex: 1, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MaterialIcons name="local-fire-department" size={20} color={accent} />
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.foreground }}>
                  {insights.streak} day{insights.streak !== 1 ? 's' : ''} streak
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <View>
                  <Text style={{ fontSize: 20, fontWeight: '800', color: colors.foreground }}>{insights.openTasks}</Text>
                  <Text style={{ fontSize: 11, color: colors.muted }}>Open tasks</Text>
                </View>
                <View>
                  <Text style={{ fontSize: 20, fontWeight: '800', color: colors.foreground }}>{insights.totalNotes}</Text>
                  <Text style={{ fontSize: 11, color: colors.muted }}>Notes</Text>
                </View>
              </View>
            </View>
          </GlassCard>

          {/* Attention card — overdue / due today (only when relevant) */}
          {attention > 0 && (
            <MagneticPressable
              onPress={() => router.push("/(tabs)/tasks")}
              accessibilityLabel="View tasks needing attention"
              strength={8}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 12,
                backgroundColor: accent, borderRadius: 18, padding: 16,
              }}
            >
              <MaterialIcons name="bolt" size={24} color={onAccent} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: onAccent }}>
                  {insights.overdue.length > 0 ? `${insights.overdue.length} overdue` : `${insights.dueToday.length} due today`}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '600', color: onAccent, opacity: 0.8 }}>
                  {insights.overdue.length > 0 && insights.dueToday.length > 0
                    ? `+ ${insights.dueToday.length} due today · tap to review`
                    : 'Tap to review your tasks'}
                </Text>
              </View>
              <MaterialIcons name="chevron-right" size={22} color={onAccent} />
            </MagneticPressable>
          )}

          {/* Pulse — proactive insights */}
          <PulseFeed limit={4} />

          {/* Stats Row — glass placards, each its own subtle color */}
          <View className="flex-row gap-3">
            <TouchableOpacity style={{ flex: 1 }} activeOpacity={0.85} onPress={() => router.push("/(tabs)/notes")}>
              <GlassCard tint="#60A5FA1A" borderColor="#60A5FA40" style={{ padding: 16 }}>
                <MaterialIcons name="description" size={22} color="#60A5FA" />
                <Text className="text-2xl font-bold text-foreground mt-2">{notes.length}</Text>
                <Text className="text-xs text-muted mt-1">Notes</Text>
              </GlassCard>
            </TouchableOpacity>
            <TouchableOpacity style={{ flex: 1 }} activeOpacity={0.85} onPress={() => router.push("/(tabs)/tasks")}>
              <GlassCard tint="#22D3EE1A" borderColor="#22D3EE40" style={{ padding: 16 }}>
                <MaterialIcons name="check-circle-outline" size={22} color="#22D3EE" />
                <Text className="text-2xl font-bold text-foreground mt-2">{tasks.length}</Text>
                <Text className="text-xs text-muted mt-1">Tasks</Text>
              </GlassCard>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <GlassCard tint={accent + '1A'} borderColor={accent + '40'} style={{ padding: 16 }}>
                <MaterialIcons name="flag" size={22} color={accent} />
                <Text className="text-2xl font-bold mt-2" style={{ color: accent }}>
                  {insights.highPriorityOpen.length}
                </Text>
                <Text className="text-xs text-muted mt-1">High prio</Text>
              </GlassCard>
            </View>
          </View>

          {/* Focus areas — category breakdown */}
          {topCategories.length > 0 && (
            <GlassCard style={{ padding: 16, gap: 12 }}>
              <Text className="text-sm font-semibold text-foreground">Focus areas</Text>
              <MiniBars
                data={topCategories}
                accent={accent}
                trackColor={colors.border}
                labelColor={colors.foreground}
                mutedColor={colors.muted}
              />
            </GlassCard>
          )}

          {/* Recent Notes */}
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-bold text-foreground">Recent Notes</Text>
              <TouchableOpacity onPress={() => router.push("/(tabs)/notes")}>
                <Text className="text-sm font-medium" style={{ color: accent }}>See all →</Text>
              </TouchableOpacity>
            </View>

            {insights.recentNotes.length > 0 ? (
              insights.recentNotes.slice(0, 3).map((note, i) => {
                const catColor = CATEGORY_COLORS[note.category] || accent;
                return (
                  <AnimatedListItem key={note.id} index={i}>
                    <TouchableOpacity
                      onPress={() => router.push({ pathname: "/(tabs)/note-editor", params: { id: note.id } })}
                      className="bg-surface rounded-xl border border-border overflow-hidden active:opacity-75 flex-row"
                      style={{ borderLeftWidth: 4, borderLeftColor: catColor }}
                    >
                      <View className="flex-1 px-3 py-3">
                        <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                          {note.title || "Untitled"}
                        </Text>
                        <Text className="text-xs text-muted mt-0.5" numberOfLines={1}>
                          {stripMarkdown(note.content) || "No content"}
                        </Text>
                      </View>
                      <Text className="text-xs text-muted self-center pr-3">{formatDate(note.updatedAt)}</Text>
                    </TouchableOpacity>
                  </AnimatedListItem>
                );
              })
            ) : (
              <TouchableOpacity
                onPress={() => router.push("/(tabs)/note-editor")}
                className="bg-surface border border-dashed border-border rounded-xl p-4 items-center"
              >
                <Text className="text-sm text-muted">Tap to write your first note</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Pending Tasks */}
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-bold text-foreground">Pending Tasks</Text>
              <TouchableOpacity onPress={() => router.push("/(tabs)/tasks")}>
                <Text className="text-sm font-medium" style={{ color: accent }}>See all →</Text>
              </TouchableOpacity>
            </View>

            {pendingTasks.length > 0 ? (
              pendingTasks.map((task, i) => (
                <AnimatedListItem key={task.id} index={i}>
                  <TouchableOpacity
                    onPress={() => router.push({ pathname: "/(tabs)/task-editor", params: { id: task.id } })}
                    className="bg-surface rounded-xl border border-border flex-row items-center active:opacity-75"
                    style={{ borderLeftWidth: 3, borderLeftColor: PRIORITY_COLORS[task.priority], paddingVertical: 8, paddingHorizontal: 10, gap: 8 }}
                  >
                    <View
                      style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: PRIORITY_COLORS[task.priority] }}
                    />
                    <Text className="flex-1 text-sm font-medium text-foreground" numberOfLines={1}>
                      {task.title}
                    </Text>
                    <View
                      style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10, backgroundColor: PRIORITY_COLORS[task.priority] + '18' }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '700', textTransform: 'capitalize', color: PRIORITY_COLORS[task.priority] }}>
                        {task.priority}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </AnimatedListItem>
              ))
            ) : (
              tasks.length === 0 ? (
                <TouchableOpacity
                  onPress={() => router.push("/(tabs)/task-editor")}
                  className="bg-surface border border-dashed border-border rounded-xl p-4 items-center"
                >
                  <Text className="text-sm text-muted">Tap to add your first task</Text>
                </TouchableOpacity>
              ) : (
                <View className="bg-surface border border-border rounded-xl p-4 flex-row items-center justify-center gap-2">
                  <MaterialIcons name="celebration" size={18} color={accent} />
                  <Text className="text-sm font-medium text-foreground">All tasks complete!</Text>
                </View>
              )
            )}
          </View>

          {/* Quick Add — both derived from the theme accent, told apart by icon + label */}
          <View className="flex-row gap-3 pt-2">
            <View style={{ flex: 1 }}>
              <AccentActionButton
                variant="primary"
                icon="edit-note"
                label="New Note"
                onPress={() => router.push("/(tabs)/note-editor")}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AccentActionButton
                variant="secondary"
                icon="add-task"
                label="New Task"
                onPress={() => router.push("/(tabs)/task-editor")}
              />
            </View>
          </View>

        </View>
      </ScrollView>
      </SwipePages>

      {/* Voice FAB — quick voice command from home */}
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
        disabled={voiceState === 'transcribing'}
        style={{
          position: 'absolute',
          right: 20,
          bottom: insets.bottom + 80,
          width: 56, height: 56, borderRadius: 28,
          backgroundColor: voiceState === 'recording' ? colors.error : accent,
          alignItems: 'center', justifyContent: 'center',
          shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
        }}
        activeOpacity={0.8}
      >
        {voiceState === 'transcribing' ? (
          <ActivityIndicator size="small" color={onAccent} />
        ) : (
          <MaterialIcons
            name={voiceState === 'recording' ? 'stop' : 'mic'}
            size={26}
            color={voiceState === 'recording' ? '#fff' : onAccent}
          />
        )}
      </TouchableOpacity>

      {/* Recording overlay above FAB */}
      {voiceState === 'recording' && (
        <View style={{
          position: 'absolute', right: 20, bottom: insets.bottom + 142,
          backgroundColor: colors.error, borderRadius: 16,
          paddingHorizontal: 12, paddingVertical: 6,
          flexDirection: 'row', alignItems: 'center', gap: 6,
          shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.15, shadowRadius: 4, elevation: 4,
        }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' }} />
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>
            {Math.floor(recordingDuration / 60)}:{String(recordingDuration % 60).padStart(2, '0')}
          </Text>
          <TouchableOpacity onPress={cancelRecording} style={{ marginLeft: 4 }}>
            <MaterialIcons name="close" size={14} color="#fff" />
          </TouchableOpacity>
        </View>
      )}

      <RemindersModal visible={showReminders} onClose={() => setShowReminders(false)} />
    </ScreenContainer>
  );
}
