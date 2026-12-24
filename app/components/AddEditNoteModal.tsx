import { InputDialog } from "@/components/InputDialog"
import { useNotesStore } from "@/stores/notesStore"
import { DAY_NAMES_FULL, MONTH_NAMES_FULL } from "@/utils/constants"
import { parseDateKey } from "@/utils/date"
import type { INote } from "types/types"

interface AddEditNoteModalProps {
  /** Day of the item as "YYYY-MM-DD". */
  dateKey: string
  /** The item to edit, or null to add a new one. */
  note: INote | null
  onClose: () => void
}

/** Dialog for adding or editing a day item. Mount it only while open. */
export function AddEditNoteModal({ dateKey, note, onClose }: AddEditNoteModalProps) {
  const addNote = useNotesStore((state) => state.addNote)
  const updateNote = useNotesStore((state) => state.updateNote)

  const date = parseDateKey(dateKey)
  const title = `${date.getDate()} ${MONTH_NAMES_FULL[date.getMonth()]} ${date.getFullYear()} ${DAY_NAMES_FULL[date.getDay()]}`

  const handleConfirm = (description: string) => {
    if (note) updateNote(note.id, { description })
    else addNote(dateKey, description)
    onClose()
  }

  return (
    <InputDialog
      title={title}
      initialValue={note?.description}
      confirmLabel="Kaydet"
      onConfirm={handleConfirm}
      onCancel={onClose}
    />
  )
}
