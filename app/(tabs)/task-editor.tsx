import { ScrollView, Text, View, TouchableOpacity, TextInput, Alert } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useEffect } from "react";
import { Task, CategoryType } from "@/types";
import * as Haptics from "expo-haptics";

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

const PRIORITY_COLORS: Record<string, string> = {
  high: '#EF4444',
  medium: '#F59E0B',
  low: '#10B981',
};

export default function TaskEditorScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { tasks, addTask, updateTask } = useAppContext();
  const colors = useColors();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CategoryType>('personal');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (id) {
      const task = tasks.find(t => t.id === id);
      if (task) {
        setTitle(task.title);
        setDescription(task.description);
        setCategory(task.category);
        setPriority(task.priority);
        setCompleted(task.completed);
      }
    }
  }, [id, tasks]);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a task title');
      return;
    }

    const task: Task = {
      id: id || Date.now().toString(),
      title: title.trim(),
      description,
      category,
      priority,
      completed,
      createdAt: id ? (tasks.find(t => t.id === id)?.createdAt || Date.now()) : Date.now(),
      updatedAt: Date.now(),
    };

    try {
      if (id) {
        await updateTask(task);
      } else {
        await addTask(task);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      Alert.alert('Error', 'Failed to save task');
    }
  };

  return (
    <ScreenContainer className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 px-6 py-4 gap-6">
          {/* Header */}
          <View className="flex-row items-center justify-between">
            <TouchableOpacity onPress={() => router.back()} className="active:opacity-70">
              <Text className="text-lg font-semibold text-primary">← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSave}
              className="bg-primary px-6 py-2 rounded-full active:opacity-80"
            >
              <Text className="text-sm font-semibold text-background">Save</Text>
            </TouchableOpacity>
          </View>

          {/* Title Input */}
          <View>
            <Text className="text-sm font-medium text-muted mb-2">Task Title</Text>
            <TextInput
              placeholder="What do you need to do?"
              placeholderTextColor={colors.muted}
              value={title}
              onChangeText={setTitle}
              className="bg-surface border border-border rounded-lg px-4 py-3 text-foreground text-base font-semibold"
            />
          </View>

          {/* Description Input */}
          <View>
            <Text className="text-sm font-medium text-muted mb-2">Description</Text>
            <TextInput
              placeholder="Add details about this task..."
              placeholderTextColor={colors.muted}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              className="bg-surface border border-border rounded-lg px-4 py-3 text-foreground text-base"
            />
          </View>

          {/* Category Selection */}
          <View>
            <Text className="text-sm font-medium text-muted mb-2">Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="gap-2">
              {(['work', 'personal', 'ideas', 'health', 'finance', 'learning', 'creative', 'archive'] as CategoryType[]).map(cat => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  className={`px-4 py-2 rounded-full ${
                    category === cat ? 'border-2 border-primary' : 'border border-border'
                  }`}
                  style={{
                    backgroundColor: category === cat ? CATEGORY_COLORS[cat] + '20' : colors.surface,
                  }}
                >
                  <Text
                    className="text-sm font-medium capitalize"
                    style={{ color: category === cat ? CATEGORY_COLORS[cat] : colors.foreground }}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Priority Selection */}
          <View>
            <Text className="text-sm font-medium text-muted mb-2">Priority</Text>
            <View className="flex-row gap-2">
              {(['low', 'medium', 'high'] as const).map(p => (
                <TouchableOpacity
                  key={p}
                  onPress={() => setPriority(p)}
                  className={`flex-1 px-4 py-3 rounded-lg border ${
                    priority === p ? 'border-2' : 'border'
                  }`}
                  style={{
                    borderColor: priority === p ? PRIORITY_COLORS[p] : colors.border,
                    backgroundColor: priority === p ? PRIORITY_COLORS[p] + '15' : colors.surface,
                  }}
                >
                  <Text
                    className="text-sm font-semibold text-center capitalize"
                    style={{ color: priority === p ? PRIORITY_COLORS[p] : colors.foreground }}
                  >
                    {p}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Status */}
          <View className="bg-surface border border-border rounded-lg p-4 flex-row items-center justify-between">
            <View>
              <Text className="text-sm font-medium text-foreground">Mark as Complete</Text>
              <Text className="text-xs text-muted mt-1">Check this when done</Text>
            </View>
            <TouchableOpacity
              onPress={() => setCompleted(!completed)}
              className={`w-12 h-12 rounded-full border-2 items-center justify-center ${
                completed
                  ? 'bg-success border-success'
                  : 'border-border'
              }`}
            >
              {completed && <Text className="text-white text-lg font-bold">✓</Text>}
            </TouchableOpacity>
          </View>

          {/* Info */}
          <View className="bg-primary/10 border border-primary/20 rounded-lg p-4">
            <Text className="text-xs font-medium text-primary">💡 Tip</Text>
            <Text className="text-sm text-foreground mt-2 leading-relaxed">
              Break large tasks into smaller ones. This helps you stay motivated and track progress better.
            </Text>
          </View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
