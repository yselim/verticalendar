import { Alert, Platform } from "react-native"
import * as DocumentPicker from "expo-document-picker"
import * as FileSystem from "expo-file-system/legacy"
import * as Sharing from "expo-sharing"

import { useNotesStore } from "@/stores/notesStore"
import { exportDatabase, importDatabase } from "@/utils/database"
import { toDateKey } from "@/utils/date"
import { syncAllReminders } from "@/utils/notifications"

const MIME_TYPE = "application/x-sqlite3"

/** SQLite functions take plain paths, expo-file-system takes file:// URIs. */
const toPath = (uri: string) => decodeURIComponent(uri.replace(/^file:\/\//, ""))

/** Writes a fresh copy of the database to the cache folder. */
const createBackupFile = () => {
  const now = new Date()
  const timestamp = `${toDateKey(now)}T${now.toTimeString().slice(0, 8).replace(/:/g, "-")}`
  const name = `Verticalendar_backup_${timestamp}.db`
  const uri = `${FileSystem.cacheDirectory}${name}`
  exportDatabase(toPath(uri))
  return { name, uri }
}

/** Opens the share sheet with a backup file. */
export const backupDatabase = async () => {
  try {
    const { uri } = createBackupFile()
    await Sharing.shareAsync(uri, {
      mimeType: MIME_TYPE,
      dialogTitle: "Verileri Paylaş",
      UTI: "com.sqlite.db",
    })
  } catch (error) {
    console.error("Backup Error:", error)
    Alert.alert("Hata", "Paylaşım sırasında bir sorun oluştu.")
  }
}

/** Saves a backup file to a folder chosen by the user. */
export const downloadBackup = async () => {
  if (Platform.OS !== "android") {
    // The iOS share sheet has "Save to Files"
    await backupDatabase()
    return
  }

  try {
    const { StorageAccessFramework, EncodingType } = FileSystem
    const permissions = await StorageAccessFramework.requestDirectoryPermissionsAsync()
    if (!permissions.granted) return

    const { name, uri } = createBackupFile()
    const content = await FileSystem.readAsStringAsync(uri, { encoding: EncodingType.Base64 })
    const targetUri = await StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      name,
      MIME_TYPE,
    )
    await FileSystem.writeAsStringAsync(targetUri, content, { encoding: EncodingType.Base64 })
    await FileSystem.deleteAsync(uri, { idempotent: true })
    Alert.alert("Başarılı", "Yedek dosyası seçtiğiniz klasöre kaydedildi.")
  } catch (error) {
    console.error("Download Error:", error)
    Alert.alert("Hata", "Dosya kaydedilirken bir sorun oluştu.")
  }
}

/** Lets the user pick a backup file and replaces all data with its contents. */
export const restoreDatabase = async () => {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: "*/*",
      copyToCacheDirectory: true,
    })
    if (result.canceled) return

    // A fixed name in our own folder: picked files can have any name
    const fileName = "restore.db"
    const uri = `${FileSystem.cacheDirectory}${fileName}`
    await FileSystem.deleteAsync(uri, { idempotent: true })
    await FileSystem.copyAsync({ from: result.assets[0].uri, to: uri })

    importDatabase(toPath(FileSystem.cacheDirectory ?? "").replace(/\/$/, ""), fileName)
    await FileSystem.deleteAsync(uri, { idempotent: true })

    useNotesStore.getState().reloadAll()
    syncAllReminders()
    Alert.alert("Başarılı", "Veriler başarıyla yüklendi.")
  } catch (error) {
    console.error("Restore Error:", error)
    Alert.alert(
      "Hata",
      "Yedek yüklenemedi. Seçilen dosya geçerli bir VertiCalendar yedeği olmayabilir.",
    )
  }
}
