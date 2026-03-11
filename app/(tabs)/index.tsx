import { ScrollView, Text, View, TouchableOpacity, ActivityIndicator } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect } from "react";

const CATEGORY_COLORS: Record<string, string> = {
  work:     '#2563EB',
  personal: '#DB2777',
  ideas:    '#D97706',
  health:   '#059669',
  finance:  '#7C3AED',
  learning: '#EA580C',
  creative: '#0891B2',
  archive:  '#6B7280',
};

const PRIORITY_COLORS: Record<string, string> = {
  high:   '#DC2626',
  medium: '#D97706',
  low:    '#059669',
};

export default function HomeScreen() {
  const router = useRouter();
  const { notes, tasks, settings, isLoading } = useAppContext();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const accent = settings.accentColor || '#7C3AED';

  // Live date — updates every minute (must be before any early return)
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  if (isLoading) {
    return (
      <ScreenContainer className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={accent} />
      </ScreenContainer>
    );
  }

  const completedTasks = tasks.filter(t => t.completed).length;
  const recentNotes = [...notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);
  const pendingTasks = tasks.filter(t => !t.completed).slice(0, 3);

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
    <ScreenContainer className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}>
        <View className="flex-1 px-5 py-6 gap-5">

          {/* Date header — live synced */}
          <View className="pt-2">
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: accent }}>AI Diary</Text>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.muted }}>{liveTime}</Text>
            </View>
            <Text className="text-xl font-bold text-foreground">{liveDate}</Text>
          </View>

          {/* Stats Row */}
          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/notes")}
              className="flex-1 bg-surface rounded-2xl p-4 border border-border active:opacity-80"
            >
              <Text className="text-2xl mb-1">📝</Text>
              <Text className="text-2xl font-bold text-foreground">{notes.length}</Text>
              <Text className="text-xs text-muted mt-1">Notes</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/tasks")}
              className="flex-1 bg-surface rounded-2xl p-4 border border-border active:opacity-80"
            >
              <Text className="text-2xl mb-1">✅</Text>
              <Text className="text-2xl font-bold text-foreground">{tasks.length}</Text>
              <Text className="text-xs text-muted mt-1">Tasks</Text>
            </TouchableOpacity>
            <View
              className="flex-1 rounded-2xl p-4"
              style={{ backgroundColor: accent + '18', borderWidth: 1, borderColor: accent + '40' }}
            >
              <Text className="text-2xl mb-1">🎯</Text>
              <Text className="text-2xl font-bold" style={{ color: accent }}>
                {tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0}%
              </Text>
              <Text className="text-xs text-muted mt-1">Done</Text>
            </View>
          </View>

          {/* Progress Bar */}
          {tasks.length > 0 && (
            <View className="bg-surface border border-border rounded-2xl p-4">
              <View className="flex-row justify-between mb-2">
                <Text className="text-sm font-semibold text-foreground">Task Progress</Text>
                <Text className="text-xs text-muted">{completedTasks} of {tasks.length} done</Text>
              </View>
              <View className="h-3 bg-border rounded-full overflow-hidden">
                <View
                  className="h-full rounded-full"
                  style={{
                    width: `${(completedTasks / tasks.length) * 100}%`,
                    backgroundColor: accent,
                  }}
                />
              </View>
            </View>
          )}

          {/* Recent Notes */}
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-bold text-foreground">Recent Notes</Text>
              <TouchableOpacity onPress={() => router.push("/(tabs)/notes")}>
                <Text className="text-sm font-medium" style={{ color: accent }}>See all →</Text>
              </TouchableOpacity>
            </View>

            {recentNotes.length > 0 ? (
              recentNotes.map(note => {
                const catColor = CATEGORY_COLORS[note.category] || accent;
                return (
                  <TouchableOpacity
                    key={note.id}
                    onPress={() => router.push({ pathname: "/(tabs)/note-editor", params: { id: note.id } })}
                    className="bg-surface rounded-xl border border-border overflow-hidden active:opacity-75 flex-row"
                    style={{ borderLeftWidth: 4, borderLeftColor: catColor }}
                  >
                    <View className="flex-1 px-3 py-3">
                      <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                        {note.title || "Untitled"}
                      </Text>
                      <Text className="text-xs text-muted mt-0.5" numberOfLines={1}>
                        {note.content || "No content"}
                      </Text>
                    </View>
                    <Text className="text-xs text-muted self-center pr-3">{formatDate(note.updatedAt)}</Text>
                  </TouchableOpacity>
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
              pendingTasks.map(task => (
                <TouchableOpacity
                  key={task.id}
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
                <View className="bg-surface border border-border rounded-xl p-4 items-center">
                  <Text className="text-2xl mb-1">🎉</Text>
                  <Text className="text-sm font-medium text-foreground">All tasks complete!</Text>
                </View>
              )
            )}
          </View>

          {/* Quick Add Buttons */}
          <View className="flex-row gap-3 pt-2">
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/note-editor")}
              className="flex-1 rounded-2xl py-4 items-center active:opacity-80"
              style={{ backgroundColor: accent }}
            >
              <Text className="text-xl mb-1">📝</Text>
              <Text className="text-sm font-semibold text-white">New Note</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/task-editor")}
              className="flex-1 bg-surface border border-border rounded-2xl py-4 items-center active:opacity-80"
            >
              <Text className="text-xl mb-1">✓</Text>
              <Text className="text-sm font-semibold text-foreground">New Task</Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
