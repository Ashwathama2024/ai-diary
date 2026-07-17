import React, { useMemo, useState } from "react";
import { ActivityIndicator, Modal, Platform, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BlurView } from "expo-blur";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Haptics from "expo-haptics";

import { useColors } from "@/hooks/use-colors";
import { useAppContext } from "@/lib/app-context";
import { CATEGORY_COLORS, PRIORITY_COLORS, categoryIcon } from "@/lib/category-colors";
import { stripMarkdown } from "@/components/rich-text";
import { summarizeReminders, type ReminderItem } from "@/lib/reminders-ai";

type RemindersModalProps = {
  visible: boolean;
  onClose: () => void;
};

const isAndroid = Platform.OS === "android";
/**
 * Only iOS gets a real occluding native blur. Android no-ops unless dimezisBlurView is
 * opted into, and web's backdrop-filter is far weaker than the native effect — so both
 * lean on a heavier scrim to stop the page behind reading through.
 */
const hasNativeBlur = Platform.OS === "ios";
const SCRIM = hasNativeBlur ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.82)";

/** Glassmorphed board of pinned notes & tasks, optionally AI-summarized. */
export function RemindersModal({ visible, onClose }: RemindersModalProps) {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { notes, tasks, settings, updateNote, updateTask } = useAppContext();
  const accent = settings.accentColor || colors.primary;
  const hasKey = !!settings.openaiApiKey;

  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const remindNotes = useMemo(() => notes.filter((n) => n.remind), [notes]);
  const remindTasks = useMemo(() => tasks.filter((t) => t.remind), [tasks]);
  const total = remindNotes.length + remindTasks.length;

  const summarize = async () => {
    if (!hasKey || loading) return;
    setLoading(true);
    try {
      const items: ReminderItem[] = [
        ...remindNotes.map((n) => ({ id: n.id, kind: "note" as const, title: n.title, detail: n.content })),
        ...remindTasks.map((t) => ({ id: t.id, kind: "task" as const, title: t.title, detail: t.description, due: t.dueDate })),
      ];
      setSummaries(await summarizeReminders(items, settings.openaiApiKey!));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      // ignore — fall back to raw content
    } finally {
      setLoading(false);
    }
  };

  const openItem = (kind: "note" | "task", id: string) => {
    onClose();
    router.push({ pathname: kind === "note" ? "/(tabs)/note-editor" : "/(tabs)/task-editor", params: { id } });
  };

  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}>
      <BlurView
        intensity={hasNativeBlur ? 40 : 60}
        tint="dark"
        experimentalBlurMethod={isAndroid ? "dimezisBlurView" : undefined}
        style={{ flex: 1 }}
      >
        <View style={{ flex: 1, backgroundColor: SCRIM, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12, paddingHorizontal: 16 }}>
          {/* Header */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <MaterialIcons name="alarm-on" size={24} color={accent} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 22, fontWeight: "800", color: "#FFFFFF" }}>Reminders</Text>
              <Text style={{ fontSize: 12, color: colors.muted }}>{total} pinned · active until you unpin</Text>
            </View>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close" style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.08)" }}>
              <MaterialIcons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* AI summarize */}
          {total > 0 && hasKey && (
            <TouchableOpacity
              onPress={summarize}
              disabled={loading}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 14, backgroundColor: accent + "1A", borderWidth: 1, borderColor: accent + "40", marginBottom: 14 }}
            >
              {loading ? <ActivityIndicator size="small" color={accent} /> : <MaterialIcons name="auto-awesome" size={16} color={accent} />}
              <Text style={{ fontSize: 13, fontWeight: "700", color: accent }}>
                {loading ? "Summarizing…" : Object.keys(summaries).length ? "Re-summarize with AI" : "Summarize with AI"}
              </Text>
            </TouchableOpacity>
          )}

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 20 }}>
            {total === 0 ? (
              <View style={{ alignItems: "center", paddingTop: 60, gap: 10 }}>
                <MaterialIcons name="add-alarm" size={44} color={colors.muted} />
                <Text style={{ fontSize: 14, color: colors.muted, textAlign: "center", paddingHorizontal: 24 }}>
                  Nothing pinned yet. Tap the alarm icon on any note or task to keep it here.
                </Text>
              </View>
            ) : (
              <>
                {remindTasks.map((t) => {
                  const c = PRIORITY_COLORS[t.priority];
                  return (
                    <ReminderCard
                      key={t.id}
                      color={c}
                      icon="check-circle-outline"
                      tag={t.priority}
                      title={t.title}
                      subtitle={summaries[t.id] || t.description || "Task"}
                      due={t.dueDate}
                      onOpen={() => openItem("task", t.id)}
                      onUnpin={() => updateTask({ ...t, remind: false, updatedAt: Date.now() })}
                    />
                  );
                })}
                {remindNotes.map((n) => {
                  const c = CATEGORY_COLORS[n.category] || accent;
                  return (
                    <ReminderCard
                      key={n.id}
                      color={c}
                      icon={categoryIcon(n.category)}
                      tag={n.category}
                      title={n.title || "Untitled"}
                      subtitle={summaries[n.id] || stripMarkdown(n.content) || "Note"}
                      onOpen={() => openItem("note", n.id)}
                      onUnpin={() => updateNote({ ...n, remind: false, updatedAt: Date.now() })}
                    />
                  );
                })}
              </>
            )}
          </ScrollView>
        </View>
      </BlurView>
    </Modal>
  );
}

function ReminderCard({
  color, icon, tag, title, subtitle, due, onOpen, onUnpin,
}: {
  color: string;
  icon: any;
  tag: string;
  title: string;
  subtitle: string;
  due?: number;
  onOpen: () => void;
  onUnpin: () => void;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onOpen}
      activeOpacity={0.85}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: 16,
        backgroundColor: color + "18",
        borderWidth: 1,
        borderColor: color + "44",
        borderLeftWidth: 4,
        borderLeftColor: color,
      }}
    >
      <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: color + "22" }}>
        <MaterialIcons name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }} numberOfLines={1}>{title}</Text>
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }} numberOfLines={2}>{subtitle}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: color + "22" }}>
            <Text style={{ fontSize: 10, fontWeight: "700", color, textTransform: "capitalize" }}>{tag}</Text>
          </View>
          {due ? (
            <Text style={{ fontSize: 10, color: colors.muted }}>{new Date(due).toLocaleDateString()}</Text>
          ) : null}
        </View>
      </View>
      <TouchableOpacity onPress={onUnpin} hitSlop={10} accessibilityLabel="Unpin reminder" style={{ padding: 4 }}>
        <MaterialIcons name="alarm-off" size={18} color={colors.muted} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}
