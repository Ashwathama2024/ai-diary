import { ScrollView, Text, View, TouchableOpacity, FlatList, TextInput } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useMemo } from "react";
import { Note } from "@/types";

const CATEGORY_COLORS: Record<string, string> = {
  work: '#3B82F6',
  personal: '#EC4899',
  ideas: '#F59E0B',
  health: '#10B981',
  finance: '#8B5CF6',
  learning: '#F97316',
  creative: '#06B6D4',
  archive: '#6B7280',
};

const CATEGORY_EMOJIS: Record<string, string> = {
  work: '💼',
  personal: '👤',
  ideas: '💡',
  health: '❤️',
  finance: '💰',
  learning: '📚',
  creative: '🎨',
  archive: '📦',
};

type SortOption = 'newest' | 'oldest' | 'title' | 'category';

export default function NotesScreen() {
  const router = useRouter();
  const { notes, removeNote } = useAppContext();
  const colors = useColors();
  const { settings } = useAppContext();
  const accent = settings.accentColor || colors.primary;

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showSortMenu, setShowSortMenu] = useState(false);

  const filteredNotes = useMemo(() => {
    let result = notes.filter(note => {
      const matchesCategory = !selectedCategory || note.category === selectedCategory;
      const matchesSearch = note.title.toLowerCase().includes(searchText.toLowerCase()) ||
                           note.content.toLowerCase().includes(searchText.toLowerCase());
      return matchesCategory && matchesSearch;
    });

    switch (sortBy) {
      case 'newest': return result.sort((a, b) => b.updatedAt - a.updatedAt);
      case 'oldest': return result.sort((a, b) => a.updatedAt - b.updatedAt);
      case 'title': return result.sort((a, b) => a.title.localeCompare(b.title));
      case 'category': return result.sort((a, b) => a.category.localeCompare(b.category));
      default: return result;
    }
  }, [notes, selectedCategory, searchText, sortBy]);

  const categories = useMemo(() => {
    const unique = new Set(notes.map(n => n.category));
    return Array.from(unique);
  }, [notes]);

  const sortLabels: Record<SortOption, string> = {
    newest: 'Newest first',
    oldest: 'Oldest first',
    title: 'A → Z',
    category: 'Category',
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;
    return d.toLocaleDateString();
  };

  const wordCount = (content: string) => {
    const words = content.trim().split(/\s+/).filter(Boolean).length;
    return words === 0 ? '' : `${words} word${words !== 1 ? 's' : ''}`;
  };

  const renderNoteCard = ({ item }: { item: Note }) => {
    const catColor = CATEGORY_COLORS[item.category] || accent;
    const catEmoji = CATEGORY_EMOJIS[item.category] || '📝';
    return (
      <TouchableOpacity
        onPress={() => router.push({ pathname: "/(tabs)/note-editor", params: { id: item.id } })}
        onLongPress={() => {
          removeNote(item.id);
        }}
        className="bg-surface rounded-2xl mb-3 border border-border overflow-hidden active:opacity-75"
        style={{ borderLeftWidth: 4, borderLeftColor: catColor }}
      >
        <View className="p-4">
          <View className="flex-row items-start justify-between mb-1">
            <Text className="text-base font-semibold text-foreground flex-1 mr-2" numberOfLines={1}>
              {item.title || "Untitled"}
            </Text>
            <Text className="text-base">{catEmoji}</Text>
          </View>
          <Text className="text-sm text-muted leading-relaxed mb-3" numberOfLines={2}>
            {item.content || "No content"}
          </Text>
          <View className="flex-row items-center justify-between">
            <View
              className="px-2 py-0.5 rounded-full"
              style={{ backgroundColor: catColor + '20' }}
            >
              <Text className="text-xs font-medium capitalize" style={{ color: catColor }}>
                {item.category}
              </Text>
            </View>
            <View className="flex-row items-center gap-2">
              {wordCount(item.content) !== '' && (
                <Text className="text-xs text-muted">{wordCount(item.content)}</Text>
              )}
              <Text className="text-xs text-muted">{formatDate(item.updatedAt)}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenContainer className="flex-1 bg-background">
      <View className="flex-1">
        {/* Header */}
        <View className="px-6 py-4 border-b border-border">
          <View className="flex-row items-center justify-between mb-4">
            <View>
              <Text className="text-2xl font-bold text-foreground">Notes</Text>
              <Text className="text-xs text-muted mt-0.5">{notes.length} note{notes.length !== 1 ? 's' : ''}</Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/note-editor")}
              className="w-11 h-11 rounded-full items-center justify-center active:opacity-80"
              style={{ backgroundColor: accent }}
            >
              <Text className="text-2xl text-white font-bold leading-none">+</Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar */}
          <View className="bg-surface border border-border rounded-xl px-3 py-2.5 flex-row items-center gap-2">
            <Text className="text-base">🔍</Text>
            <TextInput
              placeholder="Search notes..."
              placeholderTextColor={colors.muted}
              value={searchText}
              onChangeText={setSearchText}
              className="flex-1 text-foreground text-sm"
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => setSearchText('')}>
                <Text className="text-muted text-base">✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Category Filter + Sort */}
        <View className="border-b border-border">
          <View className="flex-row items-center justify-between pr-4">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="px-4 py-3 flex-1"
            >
              <TouchableOpacity
                onPress={() => setSelectedCategory(null)}
                className="px-3 py-1.5 rounded-full mr-2"
                style={{
                  backgroundColor: selectedCategory === null ? accent : colors.surface,
                  borderWidth: 1,
                  borderColor: selectedCategory === null ? accent : colors.border,
                }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: selectedCategory === null ? '#fff' : colors.foreground }}
                >
                  All ({notes.length})
                </Text>
              </TouchableOpacity>
              {categories.map(cat => {
                const count = notes.filter(n => n.category === cat).length;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    className="px-3 py-1.5 rounded-full mr-2"
                    style={{
                      backgroundColor: selectedCategory === cat ? CATEGORY_COLORS[cat] : colors.surface,
                      borderWidth: 1,
                      borderColor: selectedCategory === cat ? CATEGORY_COLORS[cat] : colors.border,
                    }}
                  >
                    <Text
                      className="text-xs font-semibold capitalize"
                      style={{ color: selectedCategory === cat ? '#fff' : colors.foreground }}
                    >
                      {CATEGORY_EMOJIS[cat]} {cat} ({count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Sort Button */}
            <TouchableOpacity
              onPress={() => setShowSortMenu(!showSortMenu)}
              className="py-2 px-2"
            >
              <Text className="text-lg">↕️</Text>
            </TouchableOpacity>
          </View>

          {/* Sort Dropdown */}
          {showSortMenu && (
            <View className="mx-4 mb-3 bg-surface border border-border rounded-xl overflow-hidden">
              {(['newest', 'oldest', 'title', 'category'] as SortOption[]).map((opt, i) => (
                <TouchableOpacity
                  key={opt}
                  onPress={() => { setSortBy(opt); setShowSortMenu(false); }}
                  className={`px-4 py-3 flex-row items-center justify-between ${i !== 3 ? 'border-b border-border' : ''}`}
                >
                  <Text className="text-sm text-foreground">{sortLabels[opt]}</Text>
                  {sortBy === opt && <Text style={{ color: accent }}>✓</Text>}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Notes List */}
        {filteredNotes.length > 0 ? (
          <FlatList
            data={filteredNotes}
            renderItem={renderNoteCard}
            keyExtractor={item => item.id}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 }}
            scrollEnabled={true}
          />
        ) : (
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-5xl mb-4">📝</Text>
            <Text className="text-lg font-semibold text-foreground mb-2">
              {searchText ? 'No results found' : 'No notes yet'}
            </Text>
            <Text className="text-sm text-muted text-center">
              {searchText ? `No notes match "${searchText}"` : 'Tap + to create your first note'}
            </Text>
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}
