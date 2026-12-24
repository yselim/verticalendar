import { useEffect } from "react"
import { TextStyle, TouchableOpacity, View, ViewStyle } from "react-native"

import { Text } from "@/components/Text"

const VISIBLE_MS = 2000

interface UndoBarProps {
  onUndo: () => void
  /** Called after 2 seconds. Must be a stable function, otherwise the timer restarts. */
  onHide: () => void
}

/**
 * "Silindi / Geri Al" bar at the bottom of a screen. The item is already deleted when this shows;
 * undo puts it back. Give it a `key` per deleted item so each deletion gets its own 2 seconds.
 */
export function UndoBar({ onUndo, onHide }: UndoBarProps) {
  useEffect(() => {
    const timer = setTimeout(onHide, VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [onHide])

  return (
    <View style={$bar}>
      <Text text="Silindi" style={$message} />
      <TouchableOpacity style={$button} onPress={onUndo} activeOpacity={0.7}>
        <Text text="Geri Al" weight="bold" style={$buttonText} />
      </TouchableOpacity>
    </View>
  )
}

// Leaves the right side free for the round "+" button
const $bar: ViewStyle = {
  position: "absolute",
  left: 16,
  right: 96,
  bottom: 26,
  minHeight: 52,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  paddingLeft: 16,
  borderRadius: 12,
  backgroundColor: "#323232",
  elevation: 6,
}

const $message: TextStyle = {
  color: "#fff",
  fontSize: 15,
}

const $button: ViewStyle = {
  minHeight: 52,
  justifyContent: "center",
  paddingHorizontal: 20,
}

const $buttonText: TextStyle = {
  color: "#7DD3A8",
  fontSize: 15,
}
