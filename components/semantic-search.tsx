import React, { useMemo, useState } from "react";
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

import { useColors } from "@/hooks/use-colors";
import { useAppContext } from "@/lib/app-context";
import { semanticSearch, type SearchItem, type SearchResult } from "@/lib/vector-store";
import { stripMarkdown } from "@/components/rich-text";

/** Global "search your second brain" by meaning (OpenAI embeddings). */
export function SemanticSearch() {
  const router = useRouter();
  const colors = useColors();
  const { notes, tasks, settings } = useAppContext();
  const accent = settings.accentColor || colors.primary;
  const hasKey = !!settings.openaiApiKey;

  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);

  const items: SearchItem[] = useMemo(
    () => [
      ...notes.map((n) => ({ id: n.id, kind: "note" as const, title: n.title || "Untitled", text: `${n.title}\n${n.content}` })),
      ...tasks
        .filter((t) => !t.parentTaskId)
        .map((t) => ({ id: t.id, kind: "task" as const, title: t.title || "Untitled", text: `${t.title}\n${t.description}` })),
    ],
    [notes, tasks],
  );

  const run = async () => {
    if (!q.trim() || !hasKey || loading) return;
    setLoading(true);
    try {
      setResults(await semanticSearch(q.trim(), items, settings.openaiApiKey!, 8));
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const open = (r: SearchResult) =>
    router.push({ pathname: r.kind === "note" ? "/(tabs)/note-editor" : "/(tabs)/task-editor", params: { id: r.id } });

  return (
    <View style={{ width: "100%", maxWidth: 520, gap: 10 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 16,
          paddingHorizontal: 14,
          paddingVertical: 10,
        }}
      >
        <MaterialIcons name="travel-explore" size={18} color={accent} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onSubmitEditing={run}
          placeholder="Search your second brain by meaning…"
          placeholderTextColor={colors.muted}
          editable={hasKey}
          returnKeyType="search"
          style={{ flex: 1, color: colors.foreground, fontSize: 14 }}
        />
        {loading ? (
          <ActivityIndicator size="small" color={accent} />
        ) : q.length > 0 ? (
          <TouchableOpacity onPress={run} accessibilityLabel="Search">
            <MaterialIcons name="arrow-forward" size={18} color={accent} />
          </TouchableOpacity>
        ) : null}
      </View>

      {!hasKey && (
        <Text style={{ fontSize: 11, color: colors.muted, textAlign: "center" }}>
          Add an OpenAI key in Settings to search by meaning.
        </Text>
      )}

      {results &&
        (results.length === 0 ? (
          <Text style={{ fontSize: 12, color: colors.muted, textAlign: "center" }}>No matches found.</Text>
        ) : (
          <View style={{ gap: 6 }}>
            {results.map((r) => (
              <TouchableOpacity
                key={r.kind + r.id}
                onPress={() => open(r)}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
              >
                <MaterialIcons name={r.kind === "note" ? "description" : "check-circle-outline"} size={16} color={accent} />
                <Text style={{ flex: 1, fontSize: 13, color: colors.foreground }} numberOfLines={1}>
                  {stripMarkdown(r.title)}
                </Text>
                <Text style={{ fontSize: 10, color: colors.muted }}>{Math.round(r.score * 100)}%</Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
    </View>
  );
}
