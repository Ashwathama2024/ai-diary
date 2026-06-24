import { ScrollView, Text, View, TouchableOpacity, TextInput, Alert, Switch, Platform } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useRouter } from "expo-router";
import { useAppContext } from "@/lib/app-context";
import { useColors } from "@/hooks/use-colors";
import { useState, useEffect } from "react";
import { AIModel, WhisperModel } from "@/types";
import { setAIModel } from "@/lib/openai-service";
import { contrastText } from "@/lib/category-colors";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SwipePages } from "@/components/swipe-pages";
import { THEMES, DEFAULT_THEME_ID } from "@/lib/themes";
import { requestNotificationPermissions } from "@/lib/notifications";

const AI_MODELS: { value: AIModel; label: string; desc: string }[] = [
  { value: 'gpt-5-nano-2025-08-07',    label: 'GPT-5 Nano',     desc: 'Fastest, cheapest' },
  { value: 'gpt-4.1-nano-2025-04-14',  label: 'GPT-4.1 Nano',   desc: 'Fast, affordable' },
  { value: 'gpt-4o-mini',              label: 'GPT-4o Mini',     desc: 'Balanced speed & quality' },
  { value: 'gpt-4.1-mini-2025-04-14',  label: 'GPT-4.1 Mini',   desc: 'Smart, efficient' },
  { value: 'gpt-4o',                   label: 'GPT-4o',          desc: 'High quality' },
  { value: 'gpt-4.1-2025-04-14',       label: 'GPT-4.1',        desc: 'Most capable' },
];

const WHISPER_MODELS: { value: WhisperModel; label: string; desc: string }[] = [
  { value: 'whisper-1',              label: 'Whisper V2',         desc: 'Fast, cheap ($0.006/min)' },
  { value: 'gpt-4o-mini-transcribe', label: 'GPT-4o Mini Trans', desc: 'Better accuracy' },
  { value: 'gpt-4o-transcribe',      label: 'GPT-4o Transcribe', desc: 'Best accuracy' },
];

export default function SettingsScreen() {
  const { settings, updateSettings } = useAppContext();
  const colors = useColors();
  const router = useRouter();

  const accent = settings.accentColor || colors.primary;
  const onAccent = contrastText(accent);
  const fontSize = settings.defaultFontSize;
  const fontFamily = settings.defaultFontFamily;
  const [apiKeyInput, setApiKeyInput] = useState(settings.openaiApiKey || '');
  const [showKey, setShowKey] = useState(false);

  // Sync model selection to the openai-service module
  useEffect(() => {
    setAIModel(settings.aiModel || 'gpt-5-nano-2025-08-07');
  }, [settings.aiModel]);

  const handleFontSizeChange = (size: number) => {
    updateSettings({ ...settings, defaultFontSize: size });
  };

  const handleFontFamilyChange = (family: 'default' | 'serif' | 'monospace' | 'handwriting') => {
    updateSettings({ ...settings, defaultFontFamily: family });
  };

  const handleThemeSelect = (themeId: string, accentColor: string) => {
    updateSettings({ ...settings, themeId, accentColor });
  };

  const handleToggleNotifications = async (value: boolean) => {
    if (value) {
      const granted = await requestNotificationPermissions();
      updateSettings({ ...settings, notificationsEnabled: true });
      if (!granted && Platform.OS !== 'web') {
        Alert.alert('Allow notifications', 'Enable notifications for Lumi in your device settings to receive task reminders.');
      }
    } else {
      updateSettings({ ...settings, notificationsEnabled: false });
    }
  };

  const handleTogglePulse = (value: boolean) => {
    updateSettings({ ...settings, pulseEnabled: value });
  };

  return (
    <ScreenContainer className="flex-1">
      <SwipePages>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 px-6 py-6 gap-6">
          {/* Header */}
          <View>
            <Text className="text-3xl font-bold text-foreground">Settings</Text>
            <Text className="text-sm text-muted mt-2">Customize your app experience</Text>
          </View>

          {/* Theme Section — predefined metallic-dark themes */}
          <View className="gap-3">
            <Text className="text-lg font-semibold text-foreground">Theme</Text>
            <View className="flex-row flex-wrap gap-3">
              {THEMES.map((t) => {
                const selected = (settings.themeId || DEFAULT_THEME_ID) === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => handleThemeSelect(t.id, t.accent)}
                    activeOpacity={0.85}
                    style={{ width: '47%' }}
                  >
                    <View style={{
                      borderRadius: 16, padding: 14, gap: 10,
                      borderWidth: selected ? 2 : 1,
                      borderColor: selected ? t.accent : 'rgba(255,255,255,0.12)',
                      backgroundColor: 'rgba(255,255,255,0.05)',
                    }}>
                      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: t.accent }} />
                        <View style={{ flexDirection: 'row', gap: 3 }}>
                          {t.bg.map((c, i) => (
                            <View key={i} style={{ width: 9, height: 26, borderRadius: 3, backgroundColor: c, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }} />
                          ))}
                        </View>
                        {selected && <MaterialIcons name="check-circle" size={18} color={t.accent} style={{ marginLeft: 'auto' }} />}
                      </View>
                      <View>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.foreground }}>{t.name}</Text>
                        <Text style={{ fontSize: 11, color: colors.muted }}>{t.description}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Notifications */}
          <View className="gap-3">
            <Text className="text-lg font-semibold text-foreground">Notifications</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' }}>
              <MaterialIcons name="notifications-active" size={20} color={accent} />
              <View style={{ flex: 1 }}>
                <Text className="text-base font-medium text-foreground">Task reminders</Text>
                <Text className="text-xs text-muted mt-1">Get a phone alert when a task you marked is due.</Text>
              </View>
              <Switch
                value={settings.notificationsEnabled !== false}
                onValueChange={handleToggleNotifications}
                trackColor={{ true: accent, false: colors.border }}
                thumbColor={'#FFFFFF'}
              />
            </View>
          </View>

          {/* Pulse — proactive second brain */}
          <View className="gap-3">
            <Text className="text-lg font-semibold text-foreground">Pulse</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' }}>
              <MaterialIcons name="graphic-eq" size={20} color={accent} />
              <View style={{ flex: 1 }}>
                <Text className="text-base font-medium text-foreground">Proactive insights</Text>
                <Text className="text-xs text-muted mt-1">Lumi notices forgotten tasks, unfollowed ideas & recurring themes — then starts the conversation. AI synthesis runs only when you tap Refresh.</Text>
              </View>
              <Switch
                value={settings.pulseEnabled !== false}
                onValueChange={handleTogglePulse}
                trackColor={{ true: accent, false: colors.border }}
                thumbColor={'#FFFFFF'}
              />
            </View>
          </View>

          {/* Font Size Section */}
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-semibold text-foreground">Default Font Size</Text>
              <Text className="text-sm font-bold" style={{ color: accent }}>{fontSize}px</Text>
            </View>
            <View className="bg-surface border border-border rounded-2xl p-4 gap-3">
              <View className="flex-row items-center gap-4">
                <TouchableOpacity
                  onPress={() => handleFontSizeChange(Math.max(12, fontSize - 2))}
                  className="w-10 h-10 rounded-lg items-center justify-center active:opacity-70"
                  style={{ backgroundColor: accent + '20', borderWidth: 1, borderColor: accent }}
                >
                  <Text className="text-lg font-bold" style={{ color: accent }}>−</Text>
                </TouchableOpacity>
                <View className="flex-1 h-2 bg-border rounded-full overflow-hidden">
                  <View
                    className="h-full rounded-full"
                    style={{
                      width: `${((fontSize - 12) / (28 - 12)) * 100}%`,
                      backgroundColor: accent,
                    }}
                  />
                </View>
                <TouchableOpacity
                  onPress={() => handleFontSizeChange(Math.min(28, fontSize + 2))}
                  className="w-10 h-10 rounded-lg items-center justify-center active:opacity-70"
                  style={{ backgroundColor: accent + '20', borderWidth: 1, borderColor: accent }}
                >
                  <Text className="text-lg font-bold" style={{ color: accent }}>+</Text>
                </TouchableOpacity>
              </View>
              <Text
                className="text-center text-foreground leading-relaxed"
                style={{ fontSize }}
              >
                Preview text at your selected size
              </Text>
            </View>
          </View>

          {/* Font Family Section */}
          <View className="gap-3">
            <Text className="text-lg font-semibold text-foreground">Default Font Family</Text>
            <View className="bg-surface border border-border rounded-2xl overflow-hidden">
              {(['default', 'serif', 'monospace', 'handwriting'] as const).map((family, index) => (
                <TouchableOpacity
                  key={family}
                  onPress={() => handleFontFamilyChange(family)}
                  className={`px-4 py-4 flex-row items-center justify-between ${
                    index !== 3 ? 'border-b border-border' : ''
                  }`}
                >
                  <Text className="text-base font-medium text-foreground capitalize">{family}</Text>
                  <View
                    className="w-5 h-5 rounded-full border-2 items-center justify-center"
                    style={{
                      borderColor: fontFamily === family ? accent : colors.border,
                      backgroundColor: fontFamily === family ? accent : 'transparent',
                    }}
                  >
                    {fontFamily === family && <Text style={{ color: onAccent, fontSize: 12, fontWeight: '700' }}>✓</Text>}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* AI Assistant Section */}
          <View className="gap-3">
            <View className="flex-row items-center gap-2">
              <Text className="text-lg font-semibold text-foreground">AI Assistant</Text>
              <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: accent + '20' }}>
                <Text className="text-xs font-bold" style={{ color: accent }}>✨ NEW</Text>
              </View>
            </View>
            <View className="bg-surface border border-border rounded-2xl p-4 gap-3">
              <Text className="text-xs text-muted leading-relaxed">
                Add your OpenAI API key to unlock AI commands in notes. Type things like "put in work folder", "summarize", "fix grammar", "make shorter".
              </Text>
              <View className="flex-row items-center gap-2">
                <View className="flex-1 bg-background border border-border rounded-xl px-3 py-2.5 flex-row items-center gap-2">
                  <Text className="text-sm">🔑</Text>
                  <TextInput
                    value={apiKeyInput}
                    onChangeText={setApiKeyInput}
                    placeholder="sk-..."
                    placeholderTextColor={colors.muted}
                    secureTextEntry={!showKey}
                    autoCapitalize="none"
                    autoCorrect={false}
                    className="flex-1 text-foreground text-sm"
                  />
                  <TouchableOpacity onPress={() => setShowKey(!showKey)}>
                    <Text className="text-muted text-sm">{showKey ? '🙈' : '👁'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => {
                  const trimmed = apiKeyInput.trim();
                  if (trimmed && !trimmed.startsWith('sk-')) {
                    Alert.alert('Invalid Key', 'OpenAI API keys start with "sk-"');
                    return;
                  }
                  updateSettings({ ...settings, openaiApiKey: trimmed || undefined });
                  Alert.alert('Saved', trimmed ? 'API key saved! AI features are now enabled.' : 'API key cleared.');
                }}
                className="rounded-xl py-3 items-center"
                style={{ backgroundColor: accent }}
              >
                <Text className="text-sm font-semibold" style={{ color: onAccent }}>Save API Key</Text>
              </TouchableOpacity>
              {settings.openaiApiKey ? (
                <View className="flex-row items-center gap-2">
                  <Text className="text-green-500 text-sm">✓</Text>
                  <Text className="text-xs text-muted">API key saved — AI commands are active</Text>
                </View>
              ) : (
                <Text className="text-xs text-muted text-center">
                  Get a key at platform.openai.com
                </Text>
              )}
            </View>
          </View>

          {/* AI Chat Model Section */}
          {settings.openaiApiKey ? (
            <View className="gap-3">
              <Text className="text-lg font-semibold text-foreground">AI Chat Model</Text>
              <View className="bg-surface border border-border rounded-2xl overflow-hidden">
                {AI_MODELS.map((m, index) => (
                  <TouchableOpacity
                    key={m.value}
                    onPress={() => updateSettings({ ...settings, aiModel: m.value })}
                    className={`px-4 py-3.5 flex-row items-center justify-between ${
                      index !== AI_MODELS.length - 1 ? 'border-b border-border' : ''
                    }`}
                  >
                    <View className="flex-1">
                      <Text className="text-sm font-medium text-foreground">{m.label}</Text>
                      <Text className="text-xs text-muted mt-0.5">{m.desc}</Text>
                    </View>
                    <View
                      className="w-5 h-5 rounded-full border-2 items-center justify-center"
                      style={{
                        borderColor: (settings.aiModel || 'gpt-5-nano-2025-08-07') === m.value ? accent : colors.border,
                        backgroundColor: (settings.aiModel || 'gpt-5-nano-2025-08-07') === m.value ? accent : 'transparent',
                      }}
                    >
                      {(settings.aiModel || 'gpt-5-nano-2025-08-07') === m.value && (
                        <Text style={{ color: onAccent, fontSize: 12, fontWeight: '700' }}>✓</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {/* Voice Transcription Model Section */}
          {settings.openaiApiKey ? (
            <View className="gap-3">
              <Text className="text-lg font-semibold text-foreground">Voice Model</Text>
              <View className="bg-surface border border-border rounded-2xl overflow-hidden">
                {WHISPER_MODELS.map((m, index) => (
                  <TouchableOpacity
                    key={m.value}
                    onPress={() => updateSettings({ ...settings, whisperModel: m.value })}
                    className={`px-4 py-3.5 flex-row items-center justify-between ${
                      index !== WHISPER_MODELS.length - 1 ? 'border-b border-border' : ''
                    }`}
                  >
                    <View className="flex-1">
                      <Text className="text-sm font-medium text-foreground">{m.label}</Text>
                      <Text className="text-xs text-muted mt-0.5">{m.desc}</Text>
                    </View>
                    <View
                      className="w-5 h-5 rounded-full border-2 items-center justify-center"
                      style={{
                        borderColor: (settings.whisperModel || 'whisper-1') === m.value ? accent : colors.border,
                        backgroundColor: (settings.whisperModel || 'whisper-1') === m.value ? accent : 'transparent',
                      }}
                    >
                      {(settings.whisperModel || 'whisper-1') === m.value && (
                        <Text style={{ color: onAccent, fontSize: 12, fontWeight: '700' }}>✓</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {/* How to use Lumi */}
          <View className="gap-3">
            <Text className="text-lg font-semibold text-foreground">Help</Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/guide")} activeOpacity={0.85}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' }}>
                <MaterialIcons name="auto-stories" size={20} color={accent} />
                <View style={{ flex: 1 }}>
                  <Text className="text-base font-medium text-foreground">How to use Lumi</Text>
                  <Text className="text-xs text-muted mt-1">A guided tour of every feature.</Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
              </View>
            </TouchableOpacity>
          </View>

          {/* About Section */}
          <View className="gap-3 pt-4">
            <Text className="text-lg font-semibold text-foreground">About</Text>
            <View
              className="rounded-2xl p-4 gap-3"
              style={{ backgroundColor: accent + '18', borderWidth: 1, borderColor: accent + '40' }}
            >
              <View>
                <Text className="text-sm font-medium text-foreground">Lumi</Text>
                <Text className="text-xs text-muted mt-1">Version 1.0.0</Text>
              </View>
              <View className="pt-2" style={{ borderTopWidth: 1, borderTopColor: accent + '30' }}>
                <Text className="text-xs text-muted leading-relaxed">
                  A beautiful personal notes and task tracker with multi-color categories, rich text editing, and custom themes.
                </Text>
              </View>
            </View>
          </View>

          <View className="pt-4 pb-8">
            <Text className="text-xs text-muted text-center">Made with ❤️ for productivity</Text>
          </View>
        </View>
      </ScrollView>
      </SwipePages>
    </ScreenContainer>
  );
}
