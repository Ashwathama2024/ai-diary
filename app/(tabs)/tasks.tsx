import { ScrollView, Text, View, TouchableOpacity, FlatList, TextInput, Alert, Modal, ActivityIndicator } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useMemo } from "react";
import { Task, SubFolder } from "@/types";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CATEGORY_COLORS, CATEGORY_ICONS, PRIORITY_COLORS, PRIORITY_ICONS, categoryColor, categoryIcon, contrastText } from "@/lib/category-colors";
import { GradientButton } from "@/components/gradient-button";
import { SwipePages } from "@/components/swipe-pages";
import { AnimatedListItem } from "@/components/animated-list-item";
import { useInfiniteWindow } from "@/hooks/use-infinite-window";

type SortOption = 'newest' | 'oldest' | 'priority' | 'title';

export default function TasksScreen() {
  const router = useRouter();
  const { tasks, updateTask, removeTask, subFolders, addSubFolder, updateSubFolder, removeSubFolder } = useAppContext();
  const { settings } = useAppContext();
  const colors = useColors();
  const accent = settings.accentColor || colors.primary;

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubfolder, setSelectedSubfolder] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolder, setEditingFolder] = useState<SubFolder | null>(null);

  const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };

  const categorySubfolders = useMemo(() => {
    if (!selectedCategory) return [];
    return subFolders.filter(sf => sf.category === selectedCategory);
  }, [subFolders, selectedCategory]);

  // Only show parent tasks (not subtasks) in the main list
  const filteredTasks = useMemo(() => {
    let result = tasks.filter(task => {
      if (task.parentTaskId) return false; // subtasks shown under parent
      const matchesCategory = !selectedCategory || task.category === selectedCategory;
      const matchesSubfolder = selectedSubfolder === null
        ? true
        : selectedSubfolder === '__none__'
          ? !task.subfolderId
          : task.subfolderId === selectedSubfolder;
      const matchesCompleted = showCompleted || !task.completed;
      const matchesSearch = task.title.toLowerCase().includes(searchText.toLowerCase()) ||
                            task.description.toLowerCase().includes(searchText.toLowerCase());
      return matchesCategory && matchesSubfolder && matchesCompleted && matchesSearch;
    });

    switch (sortBy) {
      case 'newest': return result.sort((a, b) => b.createdAt - a.createdAt);
      case 'oldest': return result.sort((a, b) => a.createdAt - b.createdAt);
      case 'priority': return result.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
      case 'title': return result.sort((a, b) => a.title.localeCompare(b.title));
      default: return result;
    }
  }, [tasks, selectedCategory, selectedSubfolder, showCompleted, searchText, sortBy]);

  // Yellow accent needs dark text/icons for contrast.
  const onAccent = contrastText(accent);

  // Infinite scroll window — resets when the filter/search/sort changes.
  const { visible: visibleTasks, hasMore, onEndReached } = useInfiniteWindow(
    filteredTasks,
    20,
    `${selectedCategory}|${selectedSubfolder}|${showCompleted}|${searchText}|${sortBy}`,
  );

  const categories = useMemo(() => {
    const unique = new Set(tasks.filter(t => !t.parentTaskId).map(t => t.category));
    return Array.from(unique);
  }, [tasks]);

  const completedCount = tasks.filter(t => t.completed).length;
  const totalTasks = tasks.length;

  const getSubtasks = (parentId: string) => tasks.filter(t => t.parentTaskId === parentId);

  const handleToggleTask = async (task: Task) => {
    await updateTask({ ...task, completed: !task.completed, updatedAt: Date.now() });
  };

  const toggleExpand = (taskId: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const sortLabels: Record<SortOption, string> = {
    newest: 'Newest first',
    oldest: 'Oldest first',
    priority: 'By priority',
    title: 'A → Z',
  };

  const handleCreateSubfolder = async () => {
    if (!newFolderName.trim() || !selectedCategory) return;
    if (editingFolder) {
      await updateSubFolder({ ...editingFolder, name: newFolderName.trim() });
    } else {
      const sf: SubFolder = {
        id: Date.now().toString(),
        name: newFolderName.trim(),
        category: selectedCategory as any,
        createdAt: Date.now(),
      };
      await addSubFolder(sf);
    }
    setNewFolderName('');
    setShowNewFolder(false);
    setEditingFolder(null);
  };

  const handleDeleteSubfolder = (sf: SubFolder) => {
    Alert.alert(
      'Delete Subfolder',
      `Delete "${sf.name}"? Tasks inside will be moved to the main category.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
          removeSubFolder(sf.id);
          if (selectedSubfolder === sf.id) setSelectedSubfolder(null);
        }},
      ]
    );
  };

  const getSubfolderName = (sfId?: string) => {
    if (!sfId) return null;
    return subFolders.find(s => s.id === sfId)?.name || null;
  };

  const renderSubtaskRow = (subtask: Task) => {
    return (
      <View
        key={subtask.id}
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 8,
          paddingVertical: 7, paddingHorizontal: 12,
          marginLeft: 28,
          borderLeftWidth: 2, borderLeftColor: accent + '30',
        }}
      >
        <TouchableOpacity
          onPress={() => handleToggleTask(subtask)}
          style={{
            width: 18, height: 18, borderRadius: 9,
            borderWidth: 2, alignItems: 'center', justifyContent: 'center',
            backgroundColor: subtask.completed ? '#22C55E' : 'transparent',
            borderColor: subtask.completed ? '#22C55E' : colors.border,
          }}
        >
          {subtask.completed && <MaterialIcons name="check" size={10} color="#fff" />}
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push({ pathname: "/(tabs)/task-editor", params: { id: subtask.id } })}
          style={{ flex: 1 }}
        >
          <Text
            style={{
              fontSize: 12, color: subtask.completed ? colors.muted : colors.foreground,
              textDecorationLine: subtask.completed ? 'line-through' : 'none',
            }}
            numberOfLines={1}
          >
            {subtask.title}
          </Text>
        </TouchableOpacity>
        <View style={{
          paddingHorizontal: 5, paddingVertical: 1, borderRadius: 8,
          backgroundColor: PRIORITY_COLORS[subtask.priority] + '18',
        }}>
          <MaterialIcons name={PRIORITY_ICONS[subtask.priority]} size={9} color={PRIORITY_COLORS[subtask.priority]} />
        </View>
        <TouchableOpacity onPress={() => removeTask(subtask.id)} style={{ padding: 3 }}>
          <MaterialIcons name="close" size={12} color={colors.muted} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderTaskCard = ({ item, index }: { item: Task; index: number }) => {
    const catColor = CATEGORY_COLORS[item.category] || accent;
    const subtasks = getSubtasks(item.id);
    const completedSub = subtasks.filter(t => t.completed).length;
    const isExpanded = expandedTasks.has(item.id);
    const sfName = getSubfolderName(item.subfolderId);

    return (
      <AnimatedListItem
        index={index}
        style={{
          backgroundColor: 'rgba(255,255,255,0.055)',
          borderRadius: 14,
          marginBottom: 8,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
          borderLeftWidth: 3,
          borderLeftColor: PRIORITY_COLORS[item.priority],
          overflow: 'hidden',
        }}
      >
        <View style={{ padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {/* Checkbox */}
          <TouchableOpacity
            onPress={() => handleToggleTask(item)}
            style={{
              width: 24, height: 24, borderRadius: 12,
              borderWidth: 2, alignItems: 'center', justifyContent: 'center',
              backgroundColor: item.completed ? '#22C55E' : 'transparent',
              borderColor: item.completed ? '#22C55E' : colors.border,
            }}
          >
            {item.completed && <MaterialIcons name="check" size={12} color="#fff" />}
          </TouchableOpacity>

          {/* Content */}
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/(tabs)/task-editor", params: { id: item.id } })}
            style={{ flex: 1 }}
          >
            <Text
              style={{
                fontSize: 14, fontWeight: '600', marginBottom: 2,
                color: item.completed ? colors.muted : colors.foreground,
                textDecorationLine: item.completed ? 'line-through' : 'none',
              }}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            {item.description !== '' && (
              <Text style={{ fontSize: 12, color: colors.muted, lineHeight: 18, marginBottom: 4 }} numberOfLines={1}>
                {item.description}
              </Text>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, backgroundColor: catColor + '18' }}>
                <MaterialIcons name={CATEGORY_ICONS[item.category] || 'folder'} size={9} color={catColor} />
                <Text style={{ fontSize: 9, fontWeight: '700', color: catColor, textTransform: 'capitalize' }}>
                  {item.category}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, backgroundColor: PRIORITY_COLORS[item.priority] + '18' }}>
                <MaterialIcons name={PRIORITY_ICONS[item.priority]} size={9} color={PRIORITY_COLORS[item.priority]} />
                <Text style={{ fontSize: 9, fontWeight: '700', color: PRIORITY_COLORS[item.priority], textTransform: 'capitalize' }}>
                  {item.priority}
                </Text>
              </View>
              {sfName && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, backgroundColor: accent + '12' }}>
                  <MaterialIcons name="folder-open" size={9} color={accent} />
                  <Text style={{ fontSize: 9, fontWeight: '700', color: accent }}>{sfName}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>

          {/* Remind toggle */}
          <TouchableOpacity
            onPress={() => updateTask({ ...item, remind: !item.remind, updatedAt: Date.now() })}
            accessibilityLabel={item.remind ? 'Remove reminder' : 'Remind me'}
            style={{ padding: 4 }}
          >
            <MaterialIcons name={item.remind ? 'alarm-on' : 'add-alarm'} size={16} color={item.remind ? accent : colors.muted} />
          </TouchableOpacity>

          {/* Delete */}
          <TouchableOpacity onPress={() => removeTask(item.id)} style={{ padding: 4 }}>
            <MaterialIcons name="delete-outline" size={16} color={colors.muted} />
          </TouchableOpacity>
        </View>

        {/* Subtasks section */}
        {subtasks.length > 0 && (
          <View>
            <TouchableOpacity
              onPress={() => toggleExpand(item.id)}
              style={{
                flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                paddingHorizontal: 10, paddingVertical: 6,
                borderTopWidth: 1, borderTopColor: colors.border,
                backgroundColor: accent + '06',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <MaterialIcons name="subdirectory-arrow-right" size={12} color={accent} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>
                  {completedSub}/{subtasks.length} subtasks
                </Text>
                {/* Mini progress */}
                <View style={{ width: 32, height: 3, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
                  <View style={{ width: `${(completedSub / subtasks.length) * 100}%`, height: '100%', borderRadius: 2, backgroundColor: accent }} />
                </View>
              </View>
              <MaterialIcons name={isExpanded ? 'expand-less' : 'expand-more'} size={16} color={accent} />
            </TouchableOpacity>

            {isExpanded && subtasks.map(renderSubtaskRow)}
          </View>
        )}

        {/* Add subtask button */}
        <TouchableOpacity
          onPress={() => router.push({ pathname: "/(tabs)/task-editor", params: { parentId: item.id, parentCategory: item.category } })}
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 5,
            paddingHorizontal: 10, paddingVertical: 5,
            borderTopWidth: 1, borderTopColor: colors.border,
          }}
        >
          <MaterialIcons name="add-task" size={12} color={accent + '70'} />
          <Text style={{ fontSize: 10, color: accent + '70', fontWeight: '500' }}>Add subtask</Text>
        </TouchableOpacity>
      </AnimatedListItem>
    );
  };

  return (
    <ScreenContainer className="flex-1">
      <SwipePages>
      <View className="flex-1">
        {/* Header */}
        <View className="px-6 py-4 border-b border-border">
          <View className="flex-row items-center justify-between mb-4">
            <View>
              <Text className="text-2xl font-bold text-foreground">Tasks</Text>
              <Text className="text-xs text-muted mt-0.5">
                {completedCount}/{totalTasks} completed
              </Text>
            </View>
            <GradientButton
              colorway="task"
              icon="add"
              radius={22}
              style={{ width: 48, height: 48 }}
              onPress={() => router.push("/(tabs)/task-editor")}
              accessibilityLabel="New task"
            />
          </View>

          {/* Progress Bar */}
          {totalTasks > 0 && (
            <View
              style={{
                borderRadius: 14, padding: 12, marginBottom: 12,
                backgroundColor: accent + '15',
                borderWidth: 1, borderColor: accent + '30',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.foreground }}>Progress</Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: accent }}>
                  {Math.round((completedCount / totalTasks) * 100)}%
                </Text>
              </View>
              <View style={{ height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' }}>
                <View
                  style={{
                    width: `${(completedCount / totalTasks) * 100}%`,
                    height: '100%', borderRadius: 3,
                    backgroundColor: accent,
                  }}
                />
              </View>
            </View>
          )}

          {/* Search */}
          <View style={{
            backgroundColor: colors.surface,
            borderWidth: 1, borderColor: colors.border, borderRadius: 14,
            paddingHorizontal: 12, paddingVertical: 8,
            flexDirection: 'row', alignItems: 'center', gap: 8,
          }}>
            <MaterialIcons name="search" size={18} color={colors.muted} />
            <TextInput
              placeholder="Search tasks..."
              placeholderTextColor={colors.muted}
              value={searchText}
              onChangeText={setSearchText}
              style={{ flex: 1, color: colors.foreground, fontSize: 14 }}
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => setSearchText('')}>
                <MaterialIcons name="close" size={18} color={colors.muted} />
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
                onPress={() => { setSelectedCategory(null); setSelectedSubfolder(null); }}
                className="px-3 py-1.5 rounded-full mr-2"
                style={{
                  backgroundColor: selectedCategory === null ? accent : colors.surface,
                  borderWidth: 1,
                  borderColor: selectedCategory === null ? accent : colors.border,
                }}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: selectedCategory === null ? onAccent : colors.foreground }}
                >
                  All ({tasks.filter(t => !t.parentTaskId).length})
                </Text>
              </TouchableOpacity>
              {categories.map(cat => {
                const count = tasks.filter(t => t.category === cat && !t.parentTaskId).length;
                const icon = CATEGORY_ICONS[cat] || 'folder';
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => { setSelectedCategory(cat); setSelectedSubfolder(null); }}
                    style={{
                      flexDirection: 'row', alignItems: 'center', gap: 4,
                      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginRight: 8,
                      backgroundColor: selectedCategory === cat ? accent : colors.surface,
                      borderWidth: 1,
                      borderColor: selectedCategory === cat ? accent : colors.border,
                    }}
                  >
                    <MaterialIcons name={icon} size={12} color={selectedCategory === cat ? onAccent : colors.foreground} />
                    <Text
                      style={{
                        fontSize: 11, fontWeight: '600', textTransform: 'capitalize',
                        color: selectedCategory === cat ? onAccent : colors.foreground,
                      }}
                    >
                      {cat} ({count})
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {/* Show/Hide completed toggle */}
              <TouchableOpacity
                onPress={() => setShowCompleted(!showCompleted)}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginRight: 8,
                  backgroundColor: showCompleted ? colors.surface : '#22C55E20',
                  borderWidth: 1,
                  borderColor: showCompleted ? colors.border : '#22C55E',
                }}
              >
                <MaterialIcons name={showCompleted ? 'visibility' : 'visibility-off'} size={12} color={showCompleted ? colors.foreground : '#22C55E'} />
                <Text
                  style={{
                    fontSize: 11, fontWeight: '600',
                    color: showCompleted ? colors.foreground : '#22C55E',
                  }}
                >
                  {showCompleted ? 'Hide done' : 'Show done'}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            {/* Sort Button */}
            <TouchableOpacity onPress={() => setShowSortMenu(!showSortMenu)} className="py-2 px-2">
              <MaterialIcons name="sort" size={20} color={colors.muted} />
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
                  {sortBy === opt && <MaterialIcons name="check" size={16} color={accent} />}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Subfolder Bar */}
        {selectedCategory && (
          <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface + '80' }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8, flexDirection: 'row', alignItems: 'center' }}
            >
              <TouchableOpacity
                onPress={() => setSelectedSubfolder(null)}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
                  backgroundColor: selectedSubfolder === null ? accent : colors.background,
                  borderWidth: 1, borderColor: selectedSubfolder === null ? accent : colors.border,
                }}
              >
                <MaterialIcons name="folder" size={12} color={selectedSubfolder === null ? onAccent : colors.muted} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: selectedSubfolder === null ? onAccent : colors.foreground }}>All</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setSelectedSubfolder('__none__')}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
                  backgroundColor: selectedSubfolder === '__none__' ? accent : colors.background,
                  borderWidth: 1, borderColor: selectedSubfolder === '__none__' ? accent : colors.border,
                }}
              >
                <MaterialIcons name="inbox" size={12} color={selectedSubfolder === '__none__' ? onAccent : colors.muted} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: selectedSubfolder === '__none__' ? onAccent : colors.foreground }}>Unfiled</Text>
              </TouchableOpacity>

              {categorySubfolders.map(sf => (
                <TouchableOpacity
                  key={sf.id}
                  onPress={() => setSelectedSubfolder(sf.id)}
                  onLongPress={() => {
                    Alert.alert(sf.name, 'Choose an action', [
                      { text: 'Rename', onPress: () => { setEditingFolder(sf); setNewFolderName(sf.name); setShowNewFolder(true); } },
                      { text: 'Delete', style: 'destructive', onPress: () => handleDeleteSubfolder(sf) },
                      { text: 'Cancel', style: 'cancel' },
                    ]);
                  }}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 4,
                    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
                    backgroundColor: selectedSubfolder === sf.id ? accent : colors.background,
                    borderWidth: 1,
                    borderColor: selectedSubfolder === sf.id ? accent : colors.border,
                  }}
                >
                  <MaterialIcons name="folder-open" size={12} color={selectedSubfolder === sf.id ? onAccent : colors.muted} />
                  <Text style={{ fontSize: 11, fontWeight: '600', color: selectedSubfolder === sf.id ? onAccent : colors.foreground }}>
                    {sf.name}
                  </Text>
                  <Text style={{ fontSize: 10, color: selectedSubfolder === sf.id ? onAccent : colors.muted }}>
                    ({tasks.filter(t => t.subfolderId === sf.id && !t.parentTaskId).length})
                  </Text>
                </TouchableOpacity>
              ))}

              <TouchableOpacity
                onPress={() => { setEditingFolder(null); setNewFolderName(''); setShowNewFolder(true); }}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
                  backgroundColor: colors.background,
                  borderWidth: 1, borderColor: accent + '40',
                  borderStyle: 'dashed',
                }}
              >
                <MaterialIcons name="create-new-folder" size={13} color={accent} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>New Folder</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}

        {/* New Folder Modal */}
        <Modal visible={showNewFolder} transparent animationType="fade">
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => { setShowNewFolder(false); setEditingFolder(null); }}
            style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}
          >
            <TouchableOpacity
              activeOpacity={1}
              style={{
                width: '85%', backgroundColor: colors.background,
                borderRadius: 20, padding: 24, gap: 16,
                shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.2, shadowRadius: 20, elevation: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MaterialIcons name={editingFolder ? 'edit' : 'create-new-folder'} size={20} color={accent} />
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.foreground }}>
                  {editingFolder ? 'Rename Folder' : 'New Subfolder'}
                </Text>
              </View>
              {selectedCategory && (
                <View style={{
                  flexDirection: 'row', alignItems: 'center', gap: 6,
                  paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12,
                  backgroundColor: categoryColor(selectedCategory, accent) + '15',
                  alignSelf: 'flex-start',
                }}>
                  <MaterialIcons name={categoryIcon(selectedCategory)} size={12} color={categoryColor(selectedCategory, accent)} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: categoryColor(selectedCategory, accent), textTransform: 'capitalize' }}>
                    in {selectedCategory}
                  </Text>
                </View>
              )}
              <TextInput
                autoFocus
                placeholder="Folder name..."
                placeholderTextColor={colors.muted}
                value={newFolderName}
                onChangeText={setNewFolderName}
                onSubmitEditing={handleCreateSubfolder}
                style={{
                  fontSize: 16, color: colors.foreground,
                  backgroundColor: colors.surface,
                  borderWidth: 1, borderColor: colors.border,
                  borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
                }}
              />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => { setShowNewFolder(false); setEditingFolder(null); }}
                  style={{
                    flex: 1, paddingVertical: 12, borderRadius: 12,
                    backgroundColor: colors.surface, alignItems: 'center',
                    borderWidth: 1, borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.muted }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleCreateSubfolder}
                  style={{
                    flex: 1, paddingVertical: 12, borderRadius: 12,
                    backgroundColor: accent, alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: onAccent }}>
                    {editingFolder ? 'Rename' : 'Create'}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Tasks List */}
        {filteredTasks.length > 0 ? (
          <FlatList
            data={visibleTasks}
            renderItem={renderTaskCard}
            keyExtractor={item => item.id}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 }}
            scrollEnabled={true}
            onEndReached={onEndReached}
            onEndReachedThreshold={0.5}
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={11}
            removeClippedSubviews
            ListFooterComponent={hasMore ? (
              <View style={{ paddingVertical: 16 }}>
                <ActivityIndicator size="small" color={colors.muted} />
              </View>
            ) : null}
          />
        ) : (
          <View className="flex-1 items-center justify-center px-6">
            <MaterialIcons name="task-alt" size={48} color={colors.muted} />
            <Text className="text-lg font-semibold text-foreground mb-2 mt-4">
              {searchText ? 'No results found' : 'No tasks'}
            </Text>
            <Text className="text-sm text-muted text-center">
              {searchText ? `No tasks match "${searchText}"` : 'Tap + to add your first task'}
            </Text>
          </View>
        )}
      </View>
      </SwipePages>
    </ScreenContainer>
  );
}
