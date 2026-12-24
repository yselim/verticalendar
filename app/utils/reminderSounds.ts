import { loadString, saveString } from "@/utils/storage"

const REMINDER_SOUND_KEY = "reminder_sound_filename"

/**
 * Files in app/assets/notifications. The expo-notifications plugin (app.json) copies them into the
 * native project, so they are not bundled a second time with require().
 */
export const reminderSoundFilenames = [
  "notif_ebcrosby_notification_1.wav",
  "notif_jfrecords_vmax_sourcream.wav",
  "notif_nevak36_bird_notification.mp3",
  "notif_nevak36_notification.mp3",
  "notif_allesyt_studio_grand_notification.wav",
]

export function getReminderSoundFilename(): string {
  const stored = loadString(REMINDER_SOUND_KEY)
  return stored && reminderSoundFilenames.includes(stored) ? stored : reminderSoundFilenames[0]
}

export function setReminderSoundFilename(filename: string): void {
  saveString(REMINDER_SOUND_KEY, filename)
}
