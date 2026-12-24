import { FC, memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Alert,
  TextInput,
  TextInputInstance,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native"
import type { NativeStackScreenProps } from "@react-navigation/native-stack"
import { useFocusEffect } from "@react-navigation/native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import DraggableFlatList, { RenderItemParams, ScaleDecorator } from "react-native-draggable-flatlist"

import { InputDialog } from "@/components/InputDialog"
import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { UndoBar } from "@/components/UndoBar"
import type { AppStackParamList } from "@/navigators/navigationTypes"
import { colors } from "@/theme/colors"
import {
  addToDoListToDB,
  addToDoItemToDB,
  deleteToDoItemFromDB,
  getToDoListById,
  getToDoItemsByListId,
  reorderToDoItemsInDB,
  restoreToDoItemInDB,
  updateToDoListTitleInDB,
  updateToDoItemCompletedInDB,
  updateToDoItemContentInDB,
} from "@/utils/database"
import type { IToDoItem } from "types/types"

type AddEditToDoListScreenProps = NativeStackScreenProps<AppStackParamList, "AddEditToDoList">

interface ToDoItemRowProps {
  item: IToDoItem
  isActive: boolean
  onLongPress: () => void
  onPress: (item: IToDoItem) => void
  onDelete: (item: IToDoItem) => void
  onToggleComplete: (itemId: number, checked: boolean) => void
}

const SWIPE_DELETE_THRESHOLD = -60
const SWIPE_MAX = -180

const ToDoItemRow = memo(function ToDoItemRow({
  item,
  isActive,
  onLongPress,
  onPress,
  onDelete,
  onToggleComplete,
}: ToDoItemRowProps) {
  const translateX = useSharedValue(0)
  const opacity = useSharedValue(1)

  const handleDelete = useCallback(() => {
    const direction = translateX.get() > 0 ? 1 : -1
    translateX.set(withTiming(direction * 500, { duration: 240 }))
    opacity.set(withTiming(0, { duration: 220 }, (finished) => {
      if (finished) runOnJS(onDelete)(item)
    }))
  }, [item, onDelete, opacity, translateX])

  const resetPosition = useCallback(() => {
    translateX.set(withSpring(0, { stiffness: 100, damping: 15 }))
  }, [translateX])

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!isActive)
        .activeOffsetX([-5, 5])
        .failOffsetY([-10, 10])
        .onUpdate((event) => {
          if (event.translationX > Math.abs(SWIPE_MAX)) {
            translateX.set(Math.abs(SWIPE_MAX))
          } else if (event.translationX < SWIPE_MAX) {
            translateX.set(SWIPE_MAX)
          } else {
            translateX.set(event.translationX)
          }
        })
        .onEnd((event) => {
          if (
            event.translationX < SWIPE_DELETE_THRESHOLD ||
            event.translationX > Math.abs(SWIPE_DELETE_THRESHOLD)
          ) {
            runOnJS(handleDelete)()
          } else {
            runOnJS(resetPosition)()
          }
        }),
    [handleDelete, isActive, resetPosition, translateX],
  )

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: translateX.get() }],
      opacity: opacity.get(),
    }
  })

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={animatedStyle}>
        <TouchableOpacity
          style={[
            $itemRow,
            {
              backgroundColor: item.completed ? colors.palette.neutral200 : colors.palette.neutral100,
              borderBottomColor: colors.border,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => onPress(item)}
          onLongPress={onLongPress}
          disabled={isActive}
        >
          <TouchableOpacity
            style={[
              $checkbox,
              {
                borderColor: item.completed ? colors.tint : colors.border,
                backgroundColor: item.completed ? colors.tint : colors.transparent,
              },
            ]}
            activeOpacity={0.8}
            onPress={() => onToggleComplete(item.id, item.completed !== 1)}
            hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
          >
            {item.completed === 1 ? <Text text="✓" style={$checkboxTick} /> : null}
          </TouchableOpacity>

          <Text
            text={item.content}
            numberOfLines={1}
            style={[
              $itemText,
              item.completed === 1 && {
                color: colors.textDim,
                textDecorationLine: "line-through",
              },
            ]}
          />
        </TouchableOpacity>
      </Animated.View>
    </GestureDetector>
  )
})

export const AddEditToDoListScreen: FC<AddEditToDoListScreenProps> = function AddEditToDoListScreen({
  route,
  navigation,
}) {
  const { listId, tabId } = route.params
  const [currentListId, setCurrentListId] = useState<number | null>(listId ?? null)
  const [listTitle, setListTitle] = useState("")
  const [titleInput, setTitleInput] = useState("")
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [showCreateListModal, setShowCreateListModal] = useState(listId == null)
  const [items, setItems] = useState<IToDoItem[]>([])
  const [showItemDialog, setShowItemDialog] = useState(false)
  const [editingItem, setEditingItem] = useState<IToDoItem | null>(null)
  const [deletedItem, setDeletedItem] = useState<IToDoItem | null>(null)

  const editTitleInputRef = useRef<TextInputInstance>(null)

  useEffect(() => {
    if (isEditingTitle) {
      setTimeout(() => editTitleInputRef.current?.focus(), 150)
    }
  }, [isEditingTitle])

  const loadItems = useCallback(() => {
    if (!currentListId) {
      setItems([])
      return
    }

    const listRow = getToDoListById(currentListId) as { title?: string } | null
    if (listRow?.title) {
      setListTitle(listRow.title)
      setTitleInput(listRow.title)
    }

    const rows = getToDoItemsByListId(currentListId) as IToDoItem[]
    setItems(rows)
  }, [currentListId])

  useFocusEffect(
    useCallback(() => {
      loadItems()
    }, [loadItems]),
  )

  const closeItemDialog = () => {
    setShowItemDialog(false)
    setEditingItem(null)
  }

  const handleSaveItem = (content: string) => {
    if (!currentListId) return
    if (editingItem) updateToDoItemContentInDB(editingItem.id, content)
    else addToDoItemToDB(currentListId, content)
    closeItemDialog()
    loadItems()
  }

  const handleCreateList = (title: string) => {
    setCurrentListId(addToDoListToDB(tabId, title))
    setListTitle(title)
    setTitleInput(title)
    setShowCreateListModal(false)
  }

  const saveEditedTitle = () => {
    if (!currentListId) return

    const trimmed = titleInput.trim()
    if (trimmed.length < 1) {
      Alert.alert("Geçersiz başlık", "Liste başlığı en az 1 karakter olmalı.")
      setTitleInput(listTitle)
      setIsEditingTitle(false)
      return
    }

    updateToDoListTitleInDB(currentListId, trimmed)
    setListTitle(trimmed)
    setTitleInput(trimmed)
    setIsEditingTitle(false)
  }

  const handleDeleteItem = useCallback((item: IToDoItem) => {
    deleteToDoItemFromDB(item.id)
    setItems((prev) => prev.filter((it) => it.id !== item.id))
    setDeletedItem(item)
  }, [])

  const hideUndo = useCallback(() => setDeletedItem(null), [])
  const handleUndo = () => {
    if (deletedItem) restoreToDoItemInDB(deletedItem)
    hideUndo()
    loadItems()
  }

  const handleEditItem = useCallback((item: IToDoItem) => {
    setEditingItem(item)
    setShowItemDialog(true)
  }, [])

  const handleReorder = useCallback(
    (reordered: IToDoItem[]) => {
      if (!currentListId) return
      // Keep order_index current: undo puts a deleted row back at its order_index
      setItems(reordered.map((item, index) => ({ ...item, order_index: index })))
      reorderToDoItemsInDB(currentListId, reordered)
    },
    [currentListId],
  )

  const handleToggleComplete = useCallback((itemId: number, checked: boolean) => {
    updateToDoItemCompletedInDB(itemId, checked)
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, completed: checked ? 1 : 0 } : it)),
    )
  }, [])

  const renderItem = ({ item, drag, isActive }: RenderItemParams<IToDoItem>) => {
    return (
      <ScaleDecorator>
        <ToDoItemRow
          item={item}
          isActive={isActive}
          onLongPress={drag}
          onPress={handleEditItem}
          onDelete={handleDeleteItem}
          onToggleComplete={handleToggleComplete}
        />
      </ScaleDecorator>
    )
  }

  return (
    <Screen safeAreaEdges={["top", "bottom"]} contentContainerStyle={$container}>
      <View style={$titleContainer}>
        {isEditingTitle ? (
          <TextInput
            ref={editTitleInputRef}
            value={titleInput}
            onChangeText={setTitleInput}
            style={[$titleInput, { color: colors.text, borderColor: colors.border }]}
            maxLength={120}
            returnKeyType="done"
            onBlur={saveEditedTitle}
          />
        ) : (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              if (!currentListId) return
              setTitleInput(listTitle)
              setIsEditingTitle(true)
            }}
            disabled={!currentListId}
          >
            <Text text={listTitle || "Liste Başlığı"} weight="bold" size="md" />
          </TouchableOpacity>
        )}
      </View>

      <DraggableFlatList
        data={items}
        onDragEnd={({ data }) => handleReorder(data)}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        containerStyle={$listContainer}
        contentContainerStyle={$listContent}
        ListEmptyComponent={
          <View style={$emptyContainer}>
            <Text text="Henüz öğe yok." style={{ color: colors.textDim }} />
          </View>
        }
      />

      <TouchableOpacity
        style={[$fab, { backgroundColor: colors.tint }]}
        activeOpacity={0.85}
        onPress={() => {
          if (!currentListId) {
            setShowCreateListModal(true)
            return
          }
          setShowItemDialog(true)
        }}
      >
        <Text text="+" style={$fabText} />
      </TouchableOpacity>

      {deletedItem && <UndoBar key={deletedItem.id} onUndo={handleUndo} onHide={hideUndo} />}

      {showCreateListModal && (
        <InputDialog
          title="Liste Başlığı"
          placeholder="Liste başlığı yaz..."
          confirmLabel="Liste Ekle"
          onConfirm={handleCreateList}
          onCancel={() => navigation.goBack()}
        />
      )}

      {showItemDialog && (
        <InputDialog
          title={editingItem ? "Satırı Düzenle" : "Yeni Satır"}
          initialValue={editingItem?.content}
          confirmLabel={editingItem ? "Güncelle" : "Ekle"}
          onConfirm={handleSaveItem}
          onCancel={closeItemDialog}
        />
      )}
    </Screen>
  )
}

const $container: ViewStyle = {
  flex: 1,
}

const $titleContainer: ViewStyle = {
  minHeight: 48,
  justifyContent: "center",
  alignItems: "center",
  paddingHorizontal: 16,
}

const $titleInput: TextStyle = {
  minWidth: "80%",
  textAlign: "center",
  fontSize: 18,
  fontWeight: "700",
  borderBottomWidth: 1,
  paddingVertical: 4,
}

const $listContent: ViewStyle = {
  paddingBottom: 96,
}

const $listContainer: ViewStyle = {
  flex: 1,
}

const $itemRow: ViewStyle = {
  minHeight: 40,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  borderBottomWidth: 1,
  paddingHorizontal: 16,
}

const $checkbox: ViewStyle = {
  width: 20,
  height: 20,
  borderRadius: 6,
  borderWidth: 1.5,
  alignItems: "center",
  justifyContent: "center",
  marginRight: 10,
}

const $checkboxTick: TextStyle = {
  color: "#fff",
  fontSize: 13,
  lineHeight: 14,
  fontWeight: "700",
}

const $itemText: TextStyle = {
  flex: 1,
  fontSize: 14,
  lineHeight: 20,
}

const $emptyContainer: ViewStyle = {
  paddingHorizontal: 16,
  paddingVertical: 24,
}

const $fab: ViewStyle = {
  position: "absolute",
  right: 20,
  bottom: 24,
  width: 56,
  height: 56,
  borderRadius: 28,
  justifyContent: "center",
  alignItems: "center",
  elevation: 6,
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.3,
  shadowRadius: 4,
}

const $fabText: TextStyle = {
  color: "#fff",
  fontSize: 32,
  lineHeight: 34,
  fontWeight: "700",
}
