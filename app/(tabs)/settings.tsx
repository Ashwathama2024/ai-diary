import { ScrollView, Text, View, TouchableOpacity, TextInput, Alert } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useColors } from "@/hooks/use-colors";
import { useState } from "react";

const ACCENT_COLORS = [
  { name: 'Violet',  value: '#7C3AED' },  // default AI diary
  { name: 'Pink',    value: '#DB2777' },
  { name: 'Sky',     value: '#0284C7' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Orange',  value: '#EA580C' },
  { name: 'Gold',    value: '#D97706' },
  { name: 'Rose',    value: '#E11D48' },
  { name: 'Cyan',    value: '#0891B2' },
];

export default function SettingsScreen() {
  const { settings, updateSettings } = useAppContext();
  const colors = useColors();

  const accent = settings.accentColor || '#7C3AED';
  const fontSize = settings.defaultFontSize;
  const fontFamily = settings.defaultFontFamily;
  const [apiKeyInput, setApiKeyInput] = useState(settings.openaiApiKey || '');
  const [showKey, setShowKey] = useState(false);

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'auto') => {
    updateSettings({ ...settings, theme: newTheme });
  };

  const handleFontSizeChange = (size: number) => {
    updateSettings({ ...settings, defaultFontSize: size });
  };

  const handleFontFamilyChange = (family: 'default' | 'serif' | 'monospace' | 'handwriting') => {
    updateSettings({ ...settings, defaultFontFamily: family });
  };

  const handleAccentChange = (color: string) => {
    updateSettings({ ...settings, accentColor: color });
  };

  return (
    <ScreenContainer className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 px-6 py-6 gap-6">
          {/* Header */}
          <View>
            <Text className="text-3xl font-bold text-foreground">Settings</Text>
            <Text className="text-sm text-muted mt-2">Customize your app experience</Text>
          </View>

          {/* Accent Color Section */}
          <View className="gap-3">
            <Text className="text-lg font-semibold text-foreground">Accent Color</Text>
            <View className="bg-surface border border-border rounded-2xl p-4">
              <Text className="text-xs text-muted mb-3">Choose your app's main color</Text>
              <View className="flex-row flex-wrap gap-3">
                {ACCENT_COLORS.map(({ name, value }) => (
                  <TouchableOpacity
                    key={value}
                    onPress={() => handleAccentChange(value)}
                    className="items-center gap-1"
                  >
                    <View
                      className="w-12 h-12 rounded-full items-center justify-center"
                      style={{
                        backgroundColor: value,
                        borderWidth: accent === value ? 3 : 0,
                        borderColor: colors.foreground,
                      }}
                    >
                      {accent === value && (
                        <Text className="text-white text-base font-bold">✓</Text>
                      )}
                    </View>
                    <Text className="text-xs text-muted">{name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          {/* Theme Section */}
          <View className="gap-3">
            <Text className="text-lg font-semibold text-foreground">Appearance</Text>
            <View className="bg-surface border border-border rounded-2xl overflow-hidden">
              {(['light', 'dark', 'auto'] as const).map((t, index) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => handleThemeChange(t)}
                  className={`px-4 py-4 flex-row items-center justify-between ${
                    index !== 2 ? 'border-b border-border' : ''
                  }`}
                >
                  <View className="flex-row items-center gap-3">
                    <Text className="text-lg">
                      {t === 'light' ? '☀️' : t === 'dark' ? '🌙' : '⚙️'}
                    </Text>
                    <View>
                      <Text className="text-base font-medium text-foreground capitalize">
                        {t === 'auto' ? 'Auto (System)' : `${t} Mode`}
                      </Text>
                      <Text className="text-xs text-muted mt-1">
                        {t === 'light' ? 'Always light theme' : t === 'dark' ? 'Always dark theme' : 'Follow system settings'}
                      </Text>
                    </View>
                  </View>
                  <View
                    className="w-5 h-5 rounded-full border-2 items-center justify-center"
                    style={{
                      borderColor: settings.theme === t ? accent : colors.border,
                      backgroundColor: settings.theme === t ? accent : 'transparent',
                    }}
                  >
                    {settings.theme === t && <Text className="text-white text-xs font-bold">✓</Text>}
                  </View>
                </TouchableOpacity>
              ))}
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
                    {fontFamily === family && <Text className="text-white text-xs font-bold">✓</Text>}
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
                <Text className="text-sm font-semibold text-white">Save API Key</Text>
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

          {/* About Section */}
          <View className="gap-3 pt-4">
            <Text className="text-lg font-semibold text-foreground">About</Text>
            <View
              className="rounded-2xl p-4 gap-3"
              style={{ backgroundColor: accent + '18', borderWidth: 1, borderColor: accent + '40' }}
            >
              <View>
                <Text className="text-sm font-medium text-foreground">Notes & Tasks</Text>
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
    </ScreenContainer>
  );
}
