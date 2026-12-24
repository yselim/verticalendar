import { Modal, Pressable, TextStyle, TouchableOpacity, View, ViewStyle } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Text } from "@/components/Text"

interface ConfirmDeleteSheetProps {
  title: string
  onConfirm: () => void
  onCancel: () => void
}

/** Bottom sheet with "Vazgeç" / "Sil", kept above the system navigation bar. Mount only while open. */
export function ConfirmDeleteSheet({ title, onConfirm, onCancel }: ConfirmDeleteSheetProps) {
  const { bottom } = useSafeAreaInsets()

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onCancel}
    >
      <Pressable style={$overlay} onPress={onCancel}>
        <Pressable style={[$sheet, { paddingBottom: bottom + 16 }]} onPress={() => {}}>
          <Text text={title} weight="medium" style={$title} />
          <View style={$buttonsRow}>
            <TouchableOpacity
              style={[$button, $cancelButton]}
              onPress={onCancel}
              activeOpacity={0.85}
            >
              <Text text="Vazgeç" style={$cancelText} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[$button, $deleteButton]}
              onPress={onConfirm}
              activeOpacity={0.85}
            >
              <Text text="Sil" style={$deleteText} />
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const $overlay: ViewStyle = {
  flex: 1,
  backgroundColor: "rgba(0, 0, 0, 0.35)",
  justifyContent: "flex-end",
}

const $sheet: ViewStyle = {
  backgroundColor: "#fff",
  borderTopLeftRadius: 16,
  borderTopRightRadius: 16,
  paddingHorizontal: 16,
  paddingTop: 16,
}

const $title: TextStyle = {
  marginBottom: 14,
}

const $buttonsRow: ViewStyle = {
  flexDirection: "row",
  gap: 12,
}

const $button: ViewStyle = {
  flex: 1,
  minHeight: 46,
  borderRadius: 10,
  alignItems: "center",
  justifyContent: "center",
}

const $cancelButton: ViewStyle = {
  backgroundColor: "#E5E7EB",
}

const $deleteButton: ViewStyle = {
  backgroundColor: "#DC2626",
}

const $cancelText: TextStyle = {
  fontSize: 15,
  fontWeight: "600",
}

const $deleteText: TextStyle = {
  color: "#fff",
  fontSize: 15,
  fontWeight: "600",
}
