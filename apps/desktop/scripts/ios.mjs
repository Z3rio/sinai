// Adds the widgets to the Xcode project that `tauri ios init` makes. Their sources
// (`src-tauri/ios/Widgets`) are copied in with the app's own typefaces and the verse for every
// day of the year in every bundled translation, and the project gets an extension that builds
// them, embedded in the app. Run by `pnpm ios:init` and by the iPhone workflow.
//
// With a folder named, the files are only gathered there: what the Widgets workflow draws its
// pictures from.

import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const apple = here("../src-tauri/gen/apple");
const widgets = resolve(process.argv[2] ?? join(apple, "Widgets"));

mkdirSync(widgets, { recursive: true });
cpSync(here("../src-tauri/ios/Widgets"), widgets, { recursive: true });
// The files the app itself loads (`main.tsx`), in the Latin they hold.
for (const font of [
  "literata/files/literata-latin-opsz-normal.woff2",
  "inter/files/inter-latin-wght-normal.woff2",
]) {
  cpSync(here(`../node_modules/@fontsource-variable/${font}`), join(widgets, basename(font)));
}
// A widget cannot open a module: its verses are looked up now.
execFileSync(
  "cargo",
  [
    ...["run", "--release", "-p", "bible-cli", "--", "build-widget"],
    ...["--verses", here("../src/data/daily.json")],
    ...["--modules", here("../src-tauri/resources/modules")],
    ...["--out", join(widgets, "verses.json")],
  ],
  { cwd: here(".."), stdio: "inherit" },
);

if (process.argv[2] === undefined) {
  const file = join(apple, "project.yml");
  let project = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  if (!project.includes("\n  Widgets:\n")) {
    const app = /^ {2}(\S+_iOS):$/m.exec(project)?.[1];
    const identifier = /^ {6}PRODUCT_BUNDLE_IDENTIFIER: (\S+)$/m.exec(project)?.[1];
    // Known here only when `tauri ios init` knew it: see "Signing" in docs/apple.md.
    const team = /^ {6}DEVELOPMENT_TEAM: (\S+)$/m.exec(project)?.[1];
    const dependencies = "\n    dependencies:\n";
    if (app === undefined || identifier === undefined || !project.includes(dependencies)) {
      throw new Error("Tauri's Xcode project has changed.");
    }
    // The app builds the widgets first and carries them inside it.
    project = project.replace(dependencies, `${dependencies}      - target: Widgets\n`);
    // Not a name with `_iOS` in it: Tauri finds the app's own settings by that.
    project = `${project.trimEnd()}
  Widgets:
    type: app-extension
    platform: iOS
    sources:
      - path: Widgets
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: ${identifier}.widgets
        INFOPLIST_FILE: Widgets/Info.plist
        CODE_SIGN_ENTITLEMENTS: Widgets/Widgets.entitlements
        SKIP_INSTALL: true
        SWIFT_VERSION: "5.0"${team === undefined ? "" : `\n        DEVELOPMENT_TEAM: ${team}`}
    dependencies:
      - sdk: SwiftUI.framework
      - sdk: WidgetKit.framework
    postBuildScripts:
      # Apple refuses an upload whose extension is not of the app's version and build. Tauri
      # writes both into the app's Info.plist before Xcode starts; this copies them over.
      - name: The app's version
        script: |
          for key in CFBundleShortVersionString CFBundleVersion; do
            /usr/libexec/PlistBuddy -c "Set :$key $(/usr/libexec/PlistBuddy -c "Print :$key" "$PROJECT_DIR/${app}/Info.plist")" "$TARGET_BUILD_DIR/$INFOPLIST_PATH"
          done
        inputFiles:
          - $(PROJECT_DIR)/${app}/Info.plist
          - $(TARGET_BUILD_DIR)/$(INFOPLIST_PATH)
        basedOnDependencyAnalysis: false
`;
    writeFileSync(file, project);
  }
  execFileSync("xcodegen", ["generate", "--spec", file], { stdio: "inherit" });
}
