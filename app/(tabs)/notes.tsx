import { ScrollView, Text, View, TouchableOpacity, FlatList, TextInput, Alert, Modal, ActivityIndicator } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useAppContext } from "@/lib/app-context";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { useState, useMemo } from "react";
import { Note, SubFolder } from "@/types";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CATEGORY_COLORS, CATEGORY_ICONS, categoryColor, categoryIcon, contrastText } from "@/lib/category-colors";
import { GradientButton } from "@/components/gradient-button";
import { SwipePages } from "@/components/swipe-pages";
import { AnimatedListItem } from "@/components/animated-list-item";
import { RemindToggle } from "@/components/remind-toggle";
import { stripMarkdown } from "@/components/rich-text";
import { useInfiniteWindow } from "@/hooks/use-infinite-window";

type SortOption = 'newest' | 'oldest' | 'title' | 'category';

export default function NotesScreen() {
  const router = useRouter();
  const { notes, removeNote, updateNote, subFolders, addSubFolder, updateSubFolder, removeSubFolder } = useAppContext();
  const colors = useColors();
  const { settings } = useAppContext();
  const accent = settings.accentColor || colors.primary;

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubfolder, setSelectedSubfolder] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolder, setEditingFolder] = useState<SubFolder | null>(null);

  // Subfolders for the selected category
  const categorySubfolders = useMemo(() => {
    if (!selectedCategory) return [];
    return subFolders.filter(sf => sf.category === selectedCategory);
  }, [subFolders, selectedCategory]);

  const filteredNotes = useMemo(() => {
    let result = notes.filter(note => {
      const matchesCategory = !selectedCategory || note.category === selectedCategory;
      const matchesSubfolder = selectedSubfolder === null
        ? true
        : selectedSubfolder === '__none__'
          ? !note.subfolderId
          : note.subfolderId === selectedSubfolder;
      const matchesSearch = note.title.toLowerCase().includes(searchText.toLowerCase()) ||
                           note.content.toLowerCase().includes(searchText.toLowerCase());
      return matchesCategory && matchesSubfolder && matchesSearch;
    });

    switch (sortBy) {
      case 'newest': return result.sort((a, b) => b.updatedAt - a.updatedAt);
      case 'oldest': return result.sort((a, b) => a.updatedAt - b.updatedAt);
      case 'title': return result.sort((a, b) => a.title.localeCompare(b.title));
      case 'category': return result.sort((a, b) => a.category.localeCompare(b.category));
      default: return result;
    }
  }, [notes, selectedCategory, selectedSubfolder, searchText, sortBy]);

  // Yellow accent needs dark text/icons for contrast.
  const onAccent = contrastText(accent);

  // Infinite scroll window — resets when the filter/search/sort changes.
  const { visible: visibleNotes, hasMore, onEndReached } = useInfiniteWindow(
    filteredNotes,
    20,
    `${selectedCategory}|${selectedSubfolder}|${searchText}|${sortBy}`,
  );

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
      `Delete "${sf.name}"? Notes inside will be moved to the main category.`,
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
    const sf = subFolders.find(s => s.id === sfId);
    return sf?.name || null;
  };

  const handleDeleteNote = (note: Note) => {
    Alert.alert(
      'Delete Note',
      `Delete "${note.title || 'Untitled'}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeNote(note.id) },
      ]
    );
  };

  const renderNoteCard = ({ item, index }: { item: Note; index: number }) => {
    const catColor = CATEGORY_COLORS[item.category] || accent;
    const catIcon = CATEGORY_ICONS[item.category] || 'folder';
    const sfName = getSubfolderName(item.subfolderId);
    return (
      <AnimatedListItem index={index} style={{
        flexDirection: 'row', alignItems: 'stretch',
        marginBottom: 12,
      }}>
        <TouchableOpacity
          onPress={() => router.push({ pathname: "/(tabs)/note-editor", params: { id: item.id } })}
          style={{
            flex: 1,
            backgroundColor: catColor + '12',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.12)',
            borderLeftWidth: 4,
            borderLeftColor: catColor,
            overflow: 'hidden',
          }}
        >
          <View style={{ padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.foreground, flex: 1, marginRight: 8 }} numberOfLines={1}>
                {item.title || "Untitled"}
              </Text>
              <MaterialIcons name={catIcon} size={18} color={catColor} />
            </View>
            <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 20, marginBottom: 10 }} numberOfLines={2}>
              {stripMarkdown(item.content) || "No content"}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View
                  style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, backgroundColor: catColor + '20' }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '600', color: catColor, textTransform: 'capitalize' }}>
                    {item.category}
                  </Text>
                </View>
                {sfName && (
                  <View
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, backgroundColor: accent + '15' }}
                  >
                    <MaterialIcons name="folder-open" size={10} color={accent} />
                    <Text style={{ fontSize: 10, fontWeight: '600', color: accent }}>
                      {sfName}
                    </Text>
                  </View>
                )}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {wordCount(item.content) !== '' && (
                  <Text style={{ fontSize: 11, color: colors.muted }}>{wordCount(item.content)}</Text>
                )}
                <Text style={{ fontSize: 11, color: colors.muted }}>{formatDate(item.updatedAt)}</Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>

        {/* Remind toggle */}
        <View style={{ width: 36, alignItems: 'center', justifyContent: 'center', marginLeft: 6 }}>
          <RemindToggle
            size="sm"
            active={!!item.remind}
            accent={accent}
            onToggle={() => updateNote({ ...item, remind: !item.remind, updatedAt: Date.now() })}
          />
        </View>

        {/* Delete button */}
        <TouchableOpacity
          onPress={() => handleDeleteNote(item)}
          style={{
            width: 36, alignItems: 'center', justifyContent: 'center',
            marginLeft: 6,
          }}
        >
          <View style={{
            width: 30, height: 30, borderRadius: 15,
            backgroundColor: '#EF4444' + '15',
            alignItems: 'center', justifyContent: 'center',
          }}>
            <MaterialIcons name="close" size={16} color="#EF4444" />
          </View>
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
              <Text className="text-2xl font-bold text-foreground">Notes</Text>
              <Text className="text-xs text-muted mt-0.5">{notes.length} note{notes.length !== 1 ? 's' : ''}</Text>
            </View>
            <GradientButton
              colorway="note"
              icon="add"
              radius={22}
              style={{ width: 48, height: 48 }}
              onPress={() => router.push("/(tabs)/note-editor")}
              accessibilityLabel="New note"
            />
          </View>

          {/* Search Bar */}
          <View style={{
            backgroundColor: colors.surface,
            borderWidth: 1, borderColor: colors.border, borderRadius: 14,
            paddingHorizontal: 12, paddingVertical: 8,
            flexDirection: 'row', alignItems: 'center', gap: 8,
          }}>
            <MaterialIcons name="search" size={18} color={colors.muted} />
            <TextInput
              placeholder="Search notes..."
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

        {/* Category Filter + Sort */}
        <View className="border-b border-border">
          <View className="flex-row items-center justify-between pr-4">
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
                  All ({notes.length})
                </Text>
              </TouchableOpacity>
              {categories.map(cat => {
                const count = notes.filter(n => n.category === cat).length;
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
            </ScrollView>

            {/* Sort Button */}
            <TouchableOpacity
              onPress={() => setShowSortMenu(!showSortMenu)}
              className="py-2 px-2"
            >
              <MaterialIcons name="sort" size={20} color={colors.muted} />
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
                  {sortBy === opt && <MaterialIcons name="check" size={16} color={accent} />}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Subfolder Bar - shows when a category is selected */}
        {selectedCategory && (
          <View style={{
            borderBottomWidth: 1, borderBottomColor: colors.border,
            backgroundColor: colors.surface + '80',
          }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8, flexDirection: 'row', alignItems: 'center' }}
            >
              {/* All in category */}
              <TouchableOpacity
                onPress={() => setSelectedSubfolder(null)}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
                  backgroundColor: selectedSubfolder === null ? accent : colors.background,
                  borderWidth: 1,
                  borderColor: selectedSubfolder === null ? accent : colors.border,
                }}
              >
                <MaterialIcons name="folder" size={12} color={selectedSubfolder === null ? onAccent : colors.muted} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: selectedSubfolder === null ? onAccent : colors.foreground }}>
                  All
                </Text>
              </TouchableOpacity>

              {/* Unfiled */}
              <TouchableOpacity
                onPress={() => setSelectedSubfolder('__none__')}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 4,
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
                  backgroundColor: selectedSubfolder === '__none__' ? accent : colors.background,
                  borderWidth: 1,
                  borderColor: selectedSubfolder === '__none__' ? accent : colors.border,
                }}
              >
                <MaterialIcons name="inbox" size={12} color={selectedSubfolder === '__none__' ? onAccent : colors.muted} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: selectedSubfolder === '__none__' ? onAccent : colors.foreground }}>
                  Unfiled
                </Text>
              </TouchableOpacity>

              {/* Existing subfolders */}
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
                  <Text style={{
                    fontSize: 11, fontWeight: '600',
                    color: selectedSubfolder === sf.id ? onAccent : colors.foreground,
                  }}>
                    {sf.name}
                  </Text>
                  <Text style={{
                    fontSize: 10, fontWeight: '500',
                    color: selectedSubfolder === sf.id ? onAccent : colors.muted,
                  }}>
                    ({notes.filter(n => n.subfolderId === sf.id).length})
                  </Text>
                </TouchableOpacity>
              ))}

              {/* Add subfolder button */}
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
                <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>
                  New Folder
                </Text>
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

        {/* Notes List */}
        {filteredNotes.length > 0 ? (
          <FlatList
            data={visibleNotes}
            renderItem={renderNoteCard}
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
            <MaterialIcons name="note-add" size={48} color={colors.muted} />
            <Text className="text-lg font-semibold text-foreground mb-2 mt-4">
              {searchText ? 'No results found' : 'No notes yet'}
            </Text>
            <Text className="text-sm text-muted text-center">
              {searchText ? `No notes match "${searchText}"` : 'Tap + to create your first note'}
            </Text>
          </View>
        )}
      </View>
      </SwipePages>
    </ScreenContainer>
  );
}
