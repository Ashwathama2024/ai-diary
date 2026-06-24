import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Platform, View } from "react-native";
import { useColors } from "@/hooks/use-colors";
import { useAppContext } from "@/lib/app-context";
import { HapticTab } from "@/components/haptic-tab";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

// Pill-style colored tab icon
function TabIcon({
  name,
  focused,
  activeColor,
  inactiveColor,
}: {
  name: keyof typeof MaterialIcons.glyphMap;
  focused: boolean;
  activeColor: string;
  inactiveColor: string;
}) {
  return (
    <View style={{
      alignItems: 'center', justifyContent: 'center',
      width: 44, height: 30, borderRadius: 15,
      backgroundColor: focused ? activeColor + '22' : 'transparent',
    }}>
      <MaterialIcons
        name={name}
        size={24}
        color={focused ? activeColor : inactiveColor}
      />
    </View>
  );
}

export default function TabLayout() {
  const colors = useColors();
  const { settings } = useAppContext();
  const insets = useSafeAreaInsets();
  const bottomPadding = Platform.OS === "web" ? 12 : Math.max(insets.bottom, 8);
  const tabBarHeight = 64 + bottomPadding;
  const accent = settings.accentColor || colors.primary;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: accent,
        tabBarInactiveTintColor: colors.muted,
        headerShown: false,
        animation: "shift",
        tabBarButton: HapticTab,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 1,
        },
        tabBarStyle: {
          paddingTop: 8,
          paddingBottom: bottomPadding,
          height: tabBarHeight,
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: 0.5,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
        },
      }}
    >
      {/* ── Main Tabs ─────────────────────────────────────── */}
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="cottage" focused={focused} activeColor={accent} inactiveColor={colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="notes"
        options={{
          title: "Diary",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="auto-stories" focused={focused} activeColor={accent} inactiveColor={colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="ai-chat"
        options={{
          title: "AI",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="auto-awesome" focused={focused} activeColor={accent} inactiveColor={colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: "Tasks",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="check-circle" focused={focused} activeColor={accent} inactiveColor={colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="tune" focused={focused} activeColor={accent} inactiveColor={colors.muted} />
          ),
        }}
      />

      {/* ── Hidden screens (full-screen, not tabs) ─── */}
      <Tabs.Screen name="note-editor" options={{ href: null }} />
      <Tabs.Screen name="task-editor" options={{ href: null }} />
      <Tabs.Screen name="guide" options={{ href: null }} />
    </Tabs>
  );
}
