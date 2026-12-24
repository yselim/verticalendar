import { useEffect } from "react"
import { TurboModuleRegistry } from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context"

import { AppNavigator } from "./navigators/AppNavigator"
import { initDatabase } from "./utils/database"
import { requestNotificationPermissions, syncAllReminders } from "./utils/notifications"

// Create/migrate tables before anything renders: child effects (e.g. DayRow fetching notes)
// run before parent effects, so this must not live in a useEffect.
initDatabase()

// GestureHandlerRootView crashes ("non-existent registry") if it mounts before this native module
// exists. With inlineRequires (metro.config.js) nothing else loads it before the first render.
TurboModuleRegistry.get("RNGestureHandlerModule")

/**
 * Root component. Fonts are embedded natively and the database opens synchronously,
 * so there is nothing to wait for before the first render.
 */
export function App() {
  useEffect(() => {
    requestNotificationPermissions().finally(syncAllReminders)
  }, [])

  return (
    <GestureHandlerRootView style={$root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <AppNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const $root = { flex: 1 }
