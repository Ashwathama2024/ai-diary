import { ScrollView, Text, View, TouchableOpacity } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useAppContext } from "@/lib/app-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { GlassCard } from "@/components/glass-card";
import { contrastText } from "@/lib/category-colors";

type Feature = {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  what: string;
  how: string[];
};

const SECTIONS: { heading: string; color: string; features: Feature[] }[] = [
  {
    heading: "Capture anything",
    color: "#6366F1",
    features: [
      { icon: "edit-note", title: "Notes", what: "A fast, distraction-free diary.", how: ["Tap New Note on Home or the + on Diary", "Select text, then B / I to bold or italicize just that part", "Attach a PDF or DOCX — tap it later to read it, scrollable"] },
      { icon: "add-task", title: "Tasks & subtasks", what: "Track to-dos with priority & due dates.", how: ["New Task on Home or + on Tasks", "Set priority and a due date", "Break big tasks into subtasks"] },
      { icon: "mic", title: "Voice capture", what: "Speak instead of type.", how: ["Tap the mic on Home or in AI", "Lumi transcribes and routes it to the AI", "Needs an OpenAI key (Settings)"] },
    ],
  },
  {
    heading: "Your AI second brain",
    color: "#F59E0B",
    features: [
      { icon: "auto-awesome", title: "AI assistant", what: "Chat over your own notes & tasks.", how: ["Ask things like “what's my plan today?”", "Say “note this…” or “add task…” to create", "You approve every change — Add or Dismiss"] },
      { icon: "filter-center-focus", title: "Lenses", what: "Focus Lumi on a part of your life.", how: ["Pick Learning, Dev, Office, or Personal on the AI page", "Suggestions retune to that mode", "The AI's tone adapts too"] },
      { icon: "travel-explore", title: "Semantic search", what: "Search by meaning, not keywords.", how: ["Use the search box on the AI page", "Finds related notes/tasks even with different words", "Needs an OpenAI key"] },
    ],
  },
  {
    heading: "Lumi works for you",
    color: "#34D399",
    features: [
      { icon: "graphic-eq", title: "Pulse", what: "Proactive nudges — Lumi notices things.", how: ["See “what Lumi noticed” on Home & AI", "Forgotten tasks, unfollowed ideas, themes", "Tap a nudge to discuss it with full context"] },
      { icon: "alarm-on", title: "Reminders", what: "Pin anything to a reminders board.", how: ["Tap the alarm icon on a note or task", "Open Reminders on Home to see them all", "Summarize with AI for quick lines"] },
      { icon: "notifications-active", title: "Task reminders", what: "Phone alerts for what's due.", how: ["Turn on “Remind me” when a task has a due date", "Get a notification at the due time", "Tapping it opens the task"] },
      { icon: "hub", title: "Smart connections", what: "Lumi links related notes.", how: ["Open a note to see “Related notes”", "Surfaces ideas that share themes", "Jump between connected thoughts"] },
    ],
  },
  {
    heading: "Make it yours",
    color: "#A78BFA",
    features: [
      { icon: "palette", title: "Themes", what: "Pick your metallic-dark look.", how: ["Settings → Theme", "Choose Gold, Aurora, Violet, or Ember", "Everything recolors instantly"] },
      { icon: "swipe", title: "Swipe & flow", what: "Move fast between sections.", how: ["Swipe left/right to switch pages", "Lists load more as you scroll", "Buttons respond to your touch"] },
    ],
  },
  {
    heading: "Private by design",
    color: "#22D3EE",
    features: [
      { icon: "lock", title: "Your data stays yours", what: "Local-first, no Lumi server holds your content.", how: ["Notes, tasks & files live on your device", "AI runs through your own OpenAI key", "Turn AI features off anytime in Settings"] },
    ],
  },
];

export default function GuideScreen() {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings } = useAppContext();
  const accent = settings.accentColor || colors.primary;
  const hasKey = !!settings.openaiApiKey;

  return (
    <ScreenContainer className="flex-1">
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
          <MaterialIcons name="arrow-back" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: "800", color: colors.foreground }}>What Lumi can do</Text>
          <Text style={{ fontSize: 12, color: colors.muted }}>Your guide to every feature</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 18 }} showsVerticalScrollIndicator={false}>
        {/* Intro */}
        <GlassCard tint={accent + "14"} borderColor={accent + "33"} style={{ padding: 18, gap: 6 }}>
          <Text style={{ fontSize: 22, fontWeight: "800", color: accent }}>Meet Lumi</Text>
          <Text style={{ fontSize: 13, color: colors.foreground, lineHeight: 20 }}>
            A second brain for a hectic life. Dump whatever's on your mind — Lumi organizes it, notices
            what matters, and helps you act. Here's everything it can do and how.
          </Text>
        </GlassCard>

        {SECTIONS.map((section) => (
          <View key={section.heading} style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: section.color }} />
              <Text style={{ fontSize: 16, fontWeight: "800", color: colors.foreground }}>{section.heading}</Text>
            </View>

            {section.features.map((f) => (
              <GlassCard key={f.title} style={{ padding: 14, gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: section.color + "22" }}>
                    <MaterialIcons name={f.icon} size={20} color={section.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }}>{f.title}</Text>
                    <Text style={{ fontSize: 12, color: colors.muted }}>{f.what}</Text>
                  </View>
                </View>
                <View style={{ gap: 4, paddingLeft: 4 }}>
                  {f.how.map((step, i) => (
                    <View key={i} style={{ flexDirection: "row", alignItems: "flex-start", gap: 7 }}>
                      <MaterialIcons name="chevron-right" size={14} color={section.color} style={{ marginTop: 2 }} />
                      <Text style={{ flex: 1, fontSize: 12.5, color: colors.foreground, lineHeight: 18 }}>{step}</Text>
                    </View>
                  ))}
                </View>
              </GlassCard>
            ))}
          </View>
        ))}

        {/* CTA */}
        {!hasKey && (
          <TouchableOpacity onPress={() => router.push("/(tabs)/settings")} activeOpacity={0.85}>
            <GlassCard tint={accent + "1A"} borderColor={accent + "40"} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
              <MaterialIcons name="vpn-key" size={22} color={accent} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "800", color: colors.foreground }}>Unlock the AI features</Text>
                <Text style={{ fontSize: 12, color: colors.muted }}>Add your OpenAI key in Settings to enable chat, Pulse AI & search.</Text>
              </View>
              <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
            </GlassCard>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={() => router.push("/(tabs)")}
          activeOpacity={0.85}
          style={{ borderRadius: 16, paddingVertical: 15, alignItems: "center", backgroundColor: accent }}
        >
          <Text style={{ fontSize: 15, fontWeight: "800", color: contrastText(accent) }}>Start using Lumi</Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
}
