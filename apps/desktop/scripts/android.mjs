// Finishes the Android project that `tauri android init` makes: Sinai's own resources and classes,
// and what its manifest leaves out. Run by `pnpm android:init` and by the Android workflow.

import { cpSync, readFileSync, writeFileSync } from "node:fs";

const main = new URL("../src-tauri/gen/android/app/src/main/", import.meta.url);
for (const folder of ["res/", "java/"]) {
  cpSync(new URL(`../src-tauri/android/${folder}`, import.meta.url), new URL(folder, main), {
    recursive: true,
  });
}

const ADDED = [
  // Given without asking. Sinai knows by it when the phone is on mobile data, and then the voices
  // wait for Wi-Fi.
  [
    "    <application\n",
    '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n\n    <application\n',
  ],
  // Given without asking. The short tap as a chapter is marked read (`components/Reader.tsx`).
  [
    "    <application\n",
    '    <uses-permission android:name="android.permission.VIBRATE" />\n\n    <application\n',
  ],
  // A chapter read aloud goes on while Sinai is not in front (`ReadingService.kt`).
  [
    "    <application\n",
    `    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />

    <application
`,
  ],
  [
    "    </application>",
    `        <service
            android:name=".ReadingService"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
    </application>`,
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
