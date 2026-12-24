const { withDangerousMod, withGradleProperties } = require("expo/config-plugins")
const fs = require("fs")
const path = require("path")

const GRADLE_PROPERTIES = {
  // R8 runs out of memory with the template's default of 512 MB metaspace
  "org.gradle.jvmargs": "-Xmx3072m -XX:MaxMetaspaceSize=1g",
  // The app only shows PNG images, so the native GIF and WebP decoders can be left out
  "expo.gif.enabled": "false",
  "expo.webp.enabled": "false",
}

// Reminder sounds are looked up by name at runtime. Without this, resource shrinking may treat
// them as unused and remove them, and reminders would play the default sound.
// The name must not be keep.xml: React Native generates a raw/keep.xml that would replace it.
const KEEP_FILE = "keep_reminder_sounds.xml"
const KEEP_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@raw/notif_*" />
`

module.exports = function withAndroidSizeOptimizations(config) {
  config = withGradleProperties(config, (config) => {
    config.modResults = config.modResults.filter(
      (item) => !(item.type === "property" && item.key in GRADLE_PROPERTIES),
    )
    for (const [key, value] of Object.entries(GRADLE_PROPERTIES)) {
      config.modResults.push({ type: "property", key, value })
    }
    return config
  })
  return withDangerousMod(config, [
    "android",
    (config) => {
      const rawDir = path.join(config.modRequest.platformProjectRoot, "app/src/main/res/raw")
      fs.mkdirSync(rawDir, { recursive: true })
      fs.writeFileSync(path.join(rawDir, KEEP_FILE), KEEP_XML)
      return config
    },
  ])
}
