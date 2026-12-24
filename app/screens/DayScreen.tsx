import { FC, useCallback, useEffect, useState } from "react"
import { ViewStyle, View, TextStyle, TouchableOpacity } from "react-native"
import type { NativeStackScreenProps } from "@react-navigation/native-stack"

import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { Note } from "@/components/Note"
import { UndoBar } from "@/components/UndoBar"
import { AddEditNoteModal } from "@/components/AddEditNoteModal"
import { useNotesStore } from "@/stores/notesStore"
import type { AppStackParamList } from "@/navigators/navigationTypes"
import { MONTH_NAMES_FULL, DAY_NAMES_FULL } from "@/utils/constants"
import { parseDateKey } from "@/utils/date"
import { INote } from "types/types"
import Ionicons from "@react-native-vector-icons/ionicons"
import DraggableFlatList, { ScaleDecorator, RenderItemParams } from "react-native-draggable-flatlist"

type DayScreenProps = NativeStackScreenProps<AppStackParamList, "Day">

const NO_NOTES: INote[] = []

export const DayScreen: FC<DayScreenProps> = function DayScreen({ route }) {
  const { date: dateKey } = route.params
  const fetchNotes = useNotesStore((state) => state.fetchNotes)
  const deleteNote = useNotesStore((state) => state.deleteNote)
  const restoreNote = useNotesStore((state) => state.restoreNote)
  const reorderNotes = useNotesStore((state) => state.reorderNotes)
  const [modalVisible, setModalVisible] = useState(false)
  const [deletedNote, setDeletedNote] = useState<INote | null>(null)
  const [editingNote, setEditingNote] = useState<INote | null>(null)

  const currentDate = parseDateKey(dateKey)
  const dayNotes = useNotesStore((state) => state.notes[dateKey]) ?? NO_NOTES

  useEffect(() => {
    fetchNotes(dateKey)
  }, [dateKey, fetchNotes])

  const dayNumber = currentDate.getDate()
  const monthName = MONTH_NAMES_FULL[currentDate.getMonth()]
  const year = currentDate.getFullYear()
  const dayName = DAY_NAMES_FULL[currentDate.getDay()]

  const handleAddPress = () => {
    setEditingNote(null)
    setModalVisible(true)
  }

  // Stable callbacks so memoized <Note> rows don't re-render on every screen render
  const handleEditNote = useCallback((note: INote) => {
    setEditingNote(note)
    setModalVisible(true)
  }, [])

  const handleDeleteNote = useCallback(
    (noteId: number) => setDeletedNote(deleteNote(noteId)),
    [deleteNote],
  )
  const hideUndo = useCallback(() => setDeletedNote(null), [])
  const handleUndo = () => {
    if (deletedNote) restoreNote(deletedNote)
    hideUndo()
  }

  const handleCloseModal = () => {
    setModalVisible(false)
    setEditingNote(null)
  }

  const renderItem = useCallback(
    ({ item, drag, isActive }: RenderItemParams<INote>) => (
      <ScaleDecorator>
        <Note
          note={item}
          onDelete={handleDeleteNote}
          onEdit={handleEditNote}
          onLongPress={drag}
          disabled={isActive}
        />
      </ScaleDecorator>
    ),
    [handleDeleteNote, handleEditNote],
  )

  return (
    <Screen safeAreaEdges={["top", "bottom"]} contentContainerStyle={$container}>
      <View style={$titleContainer}>
        <Text text={`${dayNumber} ${monthName} ${year}`} preset="heading" style={$dateText} />
        <Text text={dayName} preset="heading" style={$dayNameText} />
      </View>
      <DraggableFlatList
        data={dayNotes}
        onDragEnd={({ data }) => reorderNotes(dateKey, data)}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        containerStyle={$notesContainer}
        contentContainerStyle={{ paddingBottom: 100 }}
      />
      <TouchableOpacity style={$fab} onPress={handleAddPress} activeOpacity={0.8}>
        <Ionicons name="add" size={36} color="#fff" />
      </TouchableOpacity>
      {deletedNote && <UndoBar key={deletedNote.id} onUndo={handleUndo} onHide={hideUndo} />}
      {modalVisible && (
        <AddEditNoteModal dateKey={dateKey} note={editingNote} onClose={handleCloseModal} />
      )}
    </Screen>
  )
}

const $container: ViewStyle = {
  flex: 1,
  padding: 16,
}

const $titleContainer: ViewStyle = {
  marginBottom: 8,
  alignItems: "center",
}

const $dateText: TextStyle = {
  fontSize: 22,
}

const $dayNameText: TextStyle = {
  color: "#666",
  fontSize: 22,
}

const $notesContainer: ViewStyle = {
  flex: 1,
  marginTop: 16,
}

const $fab: ViewStyle = {
  position: "absolute",
  bottom: 24,
  right: 24,
  width: 56,
  height: 56,
  borderRadius: 28,
  backgroundColor: "#007AFF",
  justifyContent: "center",
  alignItems: "center",
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.25,
  shadowRadius: 4,
  elevation: 5,
}

