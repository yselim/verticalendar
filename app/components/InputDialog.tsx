import { useRef, useState } from "react"
import {
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  TextInputInstance,
  TextStyle,
  TouchableOpacity,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native"

import { Text } from "@/components/Text"
import { colors } from "@/theme/colors"

interface InputDialogProps {
  title: string
  initialValue?: string
  placeholder?: string
  confirmLabel: string
  /** Called with the trimmed text; never called with an empty one. */
  onConfirm: (value: string) => void
  onCancel: () => void
}

/**
 * One-line text input in the middle of the screen. Mount it only while open.
 *
 * The dialog has a fixed distance from the top instead of being centered with flexbox, so it stays
 * exactly where it is when the keyboard opens and resizes the window. Don't add keyboard avoidance.
 */
export function InputDialog({
  title,
  initialValue = "",
  placeholder,
  confirmLabel,
  onConfirm,
  onCancel,
}: InputDialogProps) {
  const [value, setValue] = useState(initialValue)
  const inputRef = useRef<TextInputInstance>(null)
  const { height } = useWindowDimensions()

  const handleConfirm = () => {
    const trimmed = value.trim()
    if (trimmed) onConfirm(trimmed)
  }

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onCancel}
      // Android only opens the keyboard once the modal's window has focus
      onShow={() => {
        setTimeout(() => inputRef.current?.focus(), 100)
      }}
    >
      <View style={[$overlay, { paddingTop: height * DIALOG_TOP }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={$dialog}>
          <Text text={title} weight="medium" style={$title} />
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={setValue}
            placeholder={placeholder}
            placeholderTextColor={colors.textDim}
            style={$input}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={handleConfirm}
          />
          <View style={$buttonsRow}>
            <TouchableOpacity
              style={[$button, $cancelButton]}
              onPress={onCancel}
              activeOpacity={0.85}
            >
              <Text text="İptal" style={$cancelText} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[$button, $confirmButton]}
              onPress={handleConfirm}
              activeOpacity={0.85}
            >
              <Text text={confirmLabel} style={$confirmText} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

/** Top edge of the dialog as a fraction of the window height; leaves room for the keyboard. */
const DIALOG_TOP = 0.28

const $overlay: ViewStyle = {
  flex: 1,
  paddingHorizontal: 16,
  backgroundColor: "rgba(0, 0, 0, 0.35)",
}

const $dialog: ViewStyle = {
  backgroundColor: "#fff",
  borderRadius: 16,
  padding: 16,
}

const $title: TextStyle = {
  marginBottom: 12,
}

const $input: TextStyle = {
  minHeight: 44,
  borderWidth: 1,
  borderRadius: 10,
  paddingHorizontal: 12,
  marginBottom: 12,
  fontSize: 16,
  color: colors.text,
  borderColor: colors.border,
  backgroundColor: colors.background,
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

const $confirmButton: ViewStyle = {
  backgroundColor: "#22C55E",
}

const $cancelText: TextStyle = {
  fontSize: 15,
  fontWeight: "600",
}

const $confirmText: TextStyle = {
  color: "#fff",
  fontSize: 15,
  fontWeight: "600",
}
