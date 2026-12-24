# Work results (25 December 2026)

Tested with a release build on an Android 17 emulator, updated in place from the old APK. **Not yet tested on a real phone.**

## Requested tasks

| # | Task | Status | Result |
| --- | --- | --- | --- |
| 1 | Update all packages | Done, with limits | Expo SDK 57 → 58, React Native 0.86 → 0.88, and the rest. A few stay below their latest version, see "Not done". |
| 2 | Delete unnecessary files | Done | Removed the empty leftovers `ignite/`, `.maestro/` and `DemoShowroomScreen/`, and replaced the two old ESLint config files with one new one. |
| 3 | Drag-drop order not saved | Done | The main cause was already fixed on 3 November, so a phone with an older build still has the bug. Also fixed: an item moved to another day changed position after a restart. |
| 4 | Undo after swipe-to-delete | Done | "Silindi / Geri Al" shows for 2 seconds for list rows, day items and "Tüm Hatırlatmalar". Undo restores the position and the reminder. |
| 5 | Optimize for a classic Android phone | Done, speed not proven | APK 37.5 → 33.6 MB (-10%). Faster database writes, and one calendar query instead of one per row. Start-up time on the emulator did not measurably change. |
| 6 | Input dialog in the middle, no shift | Done | The calendar dialog did jump with the keyboard. All input dialogs now have a fixed position. |
| 7 | Less padding for list items | Done | Rows inside a list: 56 → 40. Rows in Listeler: 64 → 44. |
| 8 | Item count in the title | Done | Shown as "market (3)". Long titles are shortened, the count stays visible. |
| 9 | Delete confirmation in the safe area | Done | Listeler and Notlar. Checked in Listeler with the 3-button navigation bar; Notlar uses the same component. |
| 10 | Remove unnecessary packages | Done | Removed `expo-audio`, `expo-asset`, `react-test-renderer`, `eslint-plugin-react-native`. |
| 11 | Smaller font in Listeler and Notlar | Done | Rows 16 → 14, headings 20 → 18, tabs 18 → 16, note editor 16 → 15. |
| 12 | Fix notifications | Done | See below. |
| 13 | Review the project and fix bugs | Done | See below. |

## Notifications: what was wrong

- **Late:** the app had no exact-alarm permission, so Android could delay reminders. They are now set as alarm-clock alarms. In the test, with the app closed, a reminder for 02:26:00 arrived at 02:26:00.1.
- **Wrong or no sound:** the sound channel was set in the wrong place and ignored, so your chosen sound was not used.
- **Missing:** setting a time in "Tüm Hatırlatmalar" could do nothing if that day was not loaded in the calendar.
- **Outdated:** editing an item's text did not update its reminder.
- All reminders are now rebuilt every time the app opens.

You will notice:

- Android shows an alarm icon in the status bar while a reminder is pending.
- The play button in Ayarlar shows a real notification, so it is silent if the phone is on silent.
- Notifications now use a bell icon.

## Other bugs fixed

- "Tüm Hatırlatmalar" sorted items into Geçmiş / Gelecek with a 3-hour error.
- Restoring a backup overwrote the open database and needed a restart. It now works immediately and rejects invalid files.
- The clock overlapped the first calendar row.
- The drag-drop library is unmaintained and broke with the new React Native, so it is patched in `patches/`.
- Some English texts are now Turkish.

## Not done

- **Newest versions of some packages:** React Native, React, Gesture Handler, Reanimated, Worklets, the date picker and TypeScript stay at the versions Expo SDK 58 supports. Babel stays on 7 and ESLint on 9, because their tooling does not support newer versions yet.
- **Online updates (`expo-updates`):** they have never worked, because `runtimeVersion` is missing from `app.json`. The package is still installed. Decide whether to set it up or remove it.
- **iOS:** not built or tested. Run `npx expo prebuild --clean -p ios` before the next iOS build.
- **Battery savers:** some brands (Xiaomi, Huawei, Oppo, …) can still block closed apps. If a reminder is missed, set the app's battery usage to "unrestricted" in the phone settings.
- **Formatting:** about 530 old formatting messages from ESLint remain, on purpose, to keep the changes readable.

## Checks

TypeScript 0 errors, 10/10 tests (8 new, for order, undo and reminders), expo-doctor 20/20, all components compile with React Compiler, no crashes in the final build.

## Install

`adb install -r android/app/build/outputs/apk/release/app-release.apk`

This keeps your data if the installed app was built locally with the same key. If Android refuses because of a different signature (for example an EAS build), **do not uninstall first**, because that deletes your data. Make a backup in Ayarlar, or build with `pnpm run build:android:preview`.
