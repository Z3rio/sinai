// Finishes the Android project that `tauri android init` makes: Sinai's own resources and classes,
// what the widget needs, and what its manifest leaves out. Run by `pnpm android:init` and by the
// Android workflow.

import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import wawoff2 from "wawoff2";

const main = new URL("../src-tauri/gen/android/app/src/main/", import.meta.url);
for (const folder of ["res/", "java/"]) {
  cpSync(new URL(`../src-tauri/android/${folder}`, import.meta.url), new URL(folder, main), {
    recursive: true,
  });
}

// The widget (`VerseWidget.kt`) cannot open a module: its verses are looked up now, as the
// iPhone's are (`ios.mjs`).
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
for (const folder of ["res/raw/", "res/font/"])
  mkdirSync(new URL(folder, main), { recursive: true });
execFileSync(
  "cargo",
  [
    ...["run", "--release", "-p", "bible-cli", "--", "build-widget"],
    ...["--verses", here("../src/data/daily.json")],
    ...["--modules", here("../src-tauri/resources/modules")],
    ...["--out", fileURLToPath(new URL("res/raw/verses.json", main))],
  ],
  { cwd: here(".."), stdio: "inherit" },
);
// And it is set in the file the app itself loads (`main.tsx`), unpacked: Android reads a
// typeface as TrueType, not as the web packs it.
writeFileSync(
  new URL("res/font/literata.ttf", main),
  await wawoff2.decompress(
    readFileSync(
      here("../node_modules/@fontsource-variable/literata/files/literata-latin-opsz-normal.woff2"),
    ),
  ),
);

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
}
// The verse for today, small and wide. Each is told of a new clock, time zone or language, which
// may make it another day or another translation.
if (!manifest.includes(".VerseWidget")) {
  const widget = (name, size) => `        <receiver
            android:name=".${name}"
            android:exported="false"
            android:label="@string/verse_widget">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
                <action android:name="android.intent.action.LOCALE_CHANGED" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/verse_widget_${size}" />
        </receiver>
`;
  const end = "    </application>";
  if (!manifest.includes(end)) throw new Error("Tauri's Android manifest has changed.");
  manifest = manifest.replace(
    end,
    `${widget("VerseWidget", "small")}${widget("WideVerseWidget", "wide")}${end}`,
  );
}
// A widget's own settings (`VerseWidgetSettings.kt`), which the launcher, another app, opens for a
// widget held on the home screen.
if (!manifest.includes(".VerseWidgetSettings")) {
  const end = "    </application>";
  if (!manifest.includes(end)) throw new Error("Tauri's Android manifest has changed.");
  manifest = manifest.replace(
    end,
    `        <activity
            android:name=".VerseWidgetSettings"
            android:exported="true"
            android:label="@string/verse_widget"
            android:theme="@android:style/Theme.DeviceDefault.NoActionBar">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_CONFIGURE" />
            </intent-filter>
        </activity>
${end}`,
  );
}
// The day's reminder (`Reminder.kt`): the phone's leave to show a notice, which the reader is
// asked for, and word of a restart or an update, which forget the notice waited for.
if (!manifest.includes(".Reminder")) {
  const application = "    <application\n";
  const end = "    </application>";
  if (!manifest.includes(application) || !manifest.includes(end)) {
    throw new Error("Tauri's Android manifest has changed.");
  }
  manifest = manifest
    .replace(
      application,
      `    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />

${application}`,
    )
    .replace(
      end,
      `        <receiver
            android:name=".Reminder"
            android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
${end}`,
    );
}
writeFileSync(file, manifest);
