import { Alert, Linking, Platform } from "react-native"
import * as Notifications from "expo-notifications"

import { getItemById, getItemsWithTime } from "@/utils/database"
import { parseReminderDate } from "@/utils/date"
import { getReminderSoundFilename } from "@/utils/reminderSounds"
import type { INote } from "types/types"

/**
 * Reminders are derived from the database: every item with a future date + time has exactly one
 * scheduled notification whose identifier is `note-<item id>`. After any change, call
 * `syncReminder(id)`; it re-reads the item and schedules, replaces or cancels accordingly.
 */
const REMINDER_ID_PREFIX = "note-"

const CHANNEL_PREFIX = "reminder-"
// Android never changes the sound of an existing channel. Bump this when channel settings change.
const CHANNEL_VERSION = "v3"

// How notifications are shown while the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

// Native calls run one at a time, so quick successive edits can't finish out of order
let queue: Promise<unknown> = Promise.resolve()

function enqueue(task: () => Promise<unknown>) {
  queue = queue.then(task).catch((error) => console.warn("Reminder sync failed:", error))
}

const reminderId = (noteId: number) => `${REMINDER_ID_PREFIX}${noteId}`

/** Creates the channel for a sound (the channel, not the notification, decides the sound on Android). */
async function ensureChannel(soundFilename: string): Promise<string> {
  const soundKey = soundFilename.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
  const channelId = `${CHANNEL_PREFIX}${soundKey}-${CHANNEL_VERSION}`
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: "Hatırlatmalar",
      importance: Notifications.AndroidImportance.MAX,
      sound: soundFilename,
      enableVibrate: true,
      vibrationPattern: [0, 250, 250, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    })
  }
  return channelId
}

async function deleteOldChannels(currentChannelId: string) {
  if (Platform.OS !== "android") return
  const channels = await Notifications.getNotificationChannelsAsync()
  for (const { id } of channels) {
    if (id.startsWith(CHANNEL_PREFIX) && id !== currentChannelId) {
      await Notifications.deleteNotificationChannelAsync(id)
    }
  }
}

function getReminderDate(note: INote | null): Date | null {
  if (!note?.note_time) return null
  const date = parseReminderDate(note.note_date, note.note_time)
  return date.getTime() > Date.now() ? date : null
}

/** Scheduling with an existing identifier replaces the previous notification. */
async function schedule(note: INote, date: Date, channelId: string, sound: string) {
  await Notifications.scheduleNotificationAsync({
    identifier: reminderId(note.id),
    content: {
      title: "VertiCalendar",
      body: note.description,
      sound,
      data: { noteDate: note.note_date, noteId: note.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      // Must be on the trigger: a channelId inside `content` is silently ignored
      channelId,
      // Uses AlarmManager.setAlarmClock(), which Doze and battery savers don't postpone
      delivery: "alarmClock",
    },
  })
}

export async function requestNotificationPermissions(): Promise<boolean> {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync()
  if (granted) return true
  if (!canAskAgain) return false
  return (await Notifications.requestPermissionsAsync()).granted
}

async function warnIfNotPermitted(): Promise<boolean> {
  const granted = await requestNotificationPermissions()
  if (!granted) {
    Alert.alert("Bildirimler kapalı", "Hatırlatmaların çalması için bildirimlere izin ver.", [
      { text: "Vazgeç", style: "cancel" },
      { text: "Ayarları Aç", onPress: () => Linking.openSettings() },
    ])
  }
  return granted
}

/** Brings the scheduled notification of one item in line with the database. */
export function syncReminder(noteId: number) {
  enqueue(async () => {
    const note = getItemById(noteId)
    const date = getReminderDate(note)
    if (!note || !date) {
      await Notifications.cancelScheduledNotificationAsync(reminderId(noteId))
      return
    }
    const sound = getReminderSoundFilename()
    await schedule(note, date, await ensureChannel(sound), sound)
    await warnIfNotPermitted()
  })
}

/**
 * Rebuilds all reminders. Runs on launch (Android drops alarms after a force stop), after a
 * restore and after the reminder sound changes.
 */
export function syncAllReminders() {
  enqueue(async () => {
    const sound = getReminderSoundFilename()
    const channelId = await ensureChannel(sound)

    const wantedIds = new Set<string>()
    for (const note of getItemsWithTime()) {
      const date = getReminderDate(note)
      if (!date) continue
      wantedIds.add(reminderId(note.id))
      await schedule(note, date, channelId, sound)
    }

    for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
      if (!wantedIds.has(identifier)) {
        await Notifications.cancelScheduledNotificationAsync(identifier)
      }
    }

    await deleteOldChannels(channelId)
  })
}

/** Plays a sound by showing a real notification, so the preview is exactly what a reminder does. */
export function previewReminderSound(filename: string, label: string) {
  enqueue(async () => {
    if (!(await warnIfNotPermitted())) return
    const channelId = await ensureChannel(filename)
    await Notifications.scheduleNotificationAsync({
      identifier: "sound-preview",
      content: { title: "VertiCalendar", body: label, sound: filename },
      trigger: Platform.OS === "android" ? { channelId } : null,
    })
  })
}
