import { ScrollView, Text, View, TouchableOpacity, FlatList, TextInput } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useMemo } from "react";
import { Task } from "@/types";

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

const PRIORITY_COLORS: Record<string, string> = {
  high: '#EF4444',
  medium: '#F59E0B',
  low: '#10B981',
};

const PRIORITY_LABELS: Record<string, string> = {
  high: '🔴 High',
  medium: '🟡 Medium',
  low: '🟢 Low',
};

type SortOption = 'newest' | 'oldest' | 'priority' | 'title';

export default function TasksScreen() {
  const router = useRouter();
  const { tasks, updateTask, removeTask } = useAppContext();
  const { settings } = useAppContext();
  const colors = useColors();
  const accent = settings.accentColor || colors.primary;

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showSortMenu, setShowSortMenu] = useState(false);

  const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };

  const filteredTasks = useMemo(() => {
    let result = tasks.filter(task => {
      const matchesCategory = !selectedCategory || task.category === selectedCategory;
      const matchesCompleted = showCompleted || !task.completed;
      const matchesSearch = task.title.toLowerCase().includes(searchText.toLowerCase()) ||
                            task.description.toLowerCase().includes(searchText.toLowerCase());
      return matchesCategory && matchesCompleted && matchesSearch;
    });

    switch (sortBy) {
      case 'newest': return result.sort((a, b) => b.createdAt - a.createdAt);
      case 'oldest': return result.sort((a, b) => a.createdAt - b.createdAt);
      case 'priority': return result.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
      case 'title': return result.sort((a, b) => a.title.localeCompare(b.title));
      default: return result;
    }
  }, [tasks, selectedCategory, showCompleted, searchText, sortBy]);

  const categories = useMemo(() => {
    const unique = new Set(tasks.map(t => t.category));
    return Array.from(unique);
  }, [tasks]);

  const completedCount = tasks.filter(t => t.completed).length;

  const handleToggleTask = async (task: Task) => {
    await updateTask({ ...task, completed: !task.completed });
  };

  const sortLabels: Record<SortOption, string> = {
    newest: 'Newest first',
    oldest: 'Oldest first',
    priority: 'By priority',
    title: 'A → Z',
  };

  const renderTaskCard = ({ item }: { item: Task }) => {
    const catColor = CATEGORY_COLORS[item.category] || accent;
    return (
      <View
        className="bg-surface rounded-2xl mb-3 border border-border overflow-hidden"
        style={{ borderLeftWidth: 4, borderLeftColor: PRIORITY_COLORS[item.priority] }}
      >
        <View className="p-4 flex-row items-start gap-3">
          {/* Checkbox */}
          <TouchableOpacity
            onPress={() => handleToggleTask(item)}
            className="w-7 h-7 rounded-full border-2 items-center justify-center mt-0.5 flex-shrink-0"
            style={{
              backgroundColor: item.completed ? '#22C55E' : 'transparent',
              borderColor: item.completed ? '#22C55E' : colors.border,
            }}
          >
            {item.completed && <Text className="text-white text-xs font-bold">✓</Text>}
          </TouchableOpacity>

          {/* Content */}
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/(tabs)/task-editor", params: { id: item.id } })}
            className="flex-1"
          >
            <Text
              className={`text-base font-semibold mb-1 ${item.completed ? 'text-muted line-through' : 'text-foreground'}`}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            {item.description !== '' && (
              <Text className="text-sm text-muted leading-relaxed mb-2" numberOfLines={2}>
                {item.description}
              </Text>
            )}
            <View className="flex-row items-center gap-2 flex-wrap">
              <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: catColor + '20' }}>
                <Text className="text-xs font-medium" style={{ color: catColor }}>
                  {CATEGORY_EMOJIS[item.category]} {item.category}
                </Text>
              </View>
              <View
                className="px-2 py-0.5 rounded-full"
                style={{ backgroundColor: PRIORITY_COLORS[item.priority] + '20' }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: PRIORITY_COLORS[item.priority] }}
                >
                  {PRIORITY_LABELS[item.priority]}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Delete */}
          <TouchableOpacity
            onPress={() => removeTask(item.id)}
            className="active:opacity-60 p-1"
          >
            <Text className="text-base">🗑️</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <ScreenContainer className="flex-1 bg-background">
      <View className="flex-1">
        {/* Header */}
        <View className="px-6 py-4 border-b border-border">
          <View className="flex-row items-center justify-between mb-4">
            <View>
              <Text className="text-2xl font-bold text-foreground">Tasks</Text>
              <Text className="text-xs text-muted mt-0.5">
                {completedCount}/{tasks.length} completed
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/task-editor")}
              className="w-11 h-11 rounded-full items-center justify-center active:opacity-80"
              style={{ backgroundColor: accent }}
            >
              <Text className="text-2xl text-white font-bold leading-none">+</Text>
            </TouchableOpacity>
          </View>

          {/* Progress Bar */}
          {tasks.length > 0 && (
            <View
              className="rounded-xl p-3 mb-3"
              style={{ backgroundColor: accent + '15', borderWidth: 1, borderColor: accent + '30' }}
            >
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-xs font-semibold text-foreground">Progress</Text>
                <Text className="text-xs font-bold" style={{ color: accent }}>
                  {Math.round((completedCount / tasks.length) * 100)}%
                </Text>
              </View>
              <View className="h-2 bg-border rounded-full overflow-hidden">
                <View
                  className="h-full rounded-full"
                  style={{
                    width: `${(completedCount / tasks.length) * 100}%`,
                    backgroundColor: accent,
                  }}
                />
              </View>
            </View>
          )}

          {/* Search */}
          <View className="bg-surface border border-border rounded-xl px-3 py-2.5 flex-row items-center gap-2">
            <Text className="text-base">🔍</Text>
            <TextInput
              placeholder="Search tasks..."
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

        {/* Category Filter + Sort + Show Completed */}
        <View className="border-b border-border">
          <View className="flex-row items-center pr-4">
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
                  All ({tasks.length})
                </Text>
              </TouchableOpacity>
              {categories.map(cat => {
                const count = tasks.filter(t => t.category === cat).length;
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

              {/* Show/Hide completed toggle */}
              <TouchableOpacity
                onPress={() => setShowCompleted(!showCompleted)}
                className="px-3 py-1.5 rounded-full mr-2"
                style={{
                  backgroundColor: showCompleted ? colors.surface : '#22C55E20',
                  borderWidth: 1,
                  borderColor: showCompleted ? colors.border : '#22C55E',
                }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: showCompleted ? colors.foreground : '#22C55E' }}
                >
                  {showCompleted ? '👁 Hide done' : '👁 Show done'}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            {/* Sort Button */}
            <TouchableOpacity onPress={() => setShowSortMenu(!showSortMenu)} className="py-2 px-2">
              <Text className="text-lg">↕️</Text>
            </TouchableOpacity>
          </View>

          {/* Sort Dropdown */}
          {showSortMenu && (
            <View className="mx-4 mb-3 bg-surface border border-border rounded-xl overflow-hidden">
              {(['newest', 'oldest', 'priority', 'title'] as SortOption[]).map((opt, i) => (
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

        {/* Tasks List */}
        {filteredTasks.length > 0 ? (
          <FlatList
            data={filteredTasks}
            renderItem={renderTaskCard}
            keyExtractor={item => item.id}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 }}
            scrollEnabled={true}
          />
        ) : (
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-5xl mb-4">✅</Text>
            <Text className="text-lg font-semibold text-foreground mb-2">
              {searchText ? 'No results found' : 'No tasks'}
            </Text>
            <Text className="text-sm text-muted text-center">
              {searchText ? `No tasks match "${searchText}"` : 'Tap + to add your first task'}
            </Text>
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}
