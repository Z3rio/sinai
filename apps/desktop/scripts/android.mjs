// Finishes the Android project that `tauri android init` makes: Sinai's own resources, and what
// its manifest leaves out. Run by `pnpm android:init` and by the Android workflow.

import { cpSync, readFileSync, writeFileSync } from "node:fs";

const main = new URL("../src-tauri/gen/android/app/src/main/", import.meta.url);
cpSync(new URL("../src-tauri/android/res/", import.meta.url), new URL("res/", main), {
  recursive: true,
});

const ADDED = [
  // Given without asking. Sinai knows by it when the phone is on mobile data, and then the voices
  // wait for Wi-Fi.
  [
    "    <application\n",
    '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n\n    <application\n',
  ],
  // What the phone's own backup takes along.
  [
    "    <application\n",
    `    <application
        android:allowBackup="@bool/backup"
        android:fullBackupContent="@xml/backup_rules"
        android:dataExtractionRules="@xml/data_extraction_rules"
`,
  ],
];

const file = new URL("AndroidManifest.xml", main);
let manifest = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
if (!manifest.includes("@bool/backup")) {
  for (const [before, after] of ADDED) {
    if (!manifest.includes(before)) throw new Error("Tauri's Android manifest has changed.");
    manifest = manifest.replace(before, after);
  }
  writeFileSync(file, manifest);
}
