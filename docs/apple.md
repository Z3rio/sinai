# iPhone and Mac

Sinai runs on the iPhone and the Mac from the same code as on Windows: Tauri 2 wraps the same
Rust core and the same interface. Apple only lets you build for its systems on a Mac, so most
of this page is done on a Mac, from a clone of the repository. Without one, see
[No Mac at hand](#no-mac-at-hand): GitHub builds the app, and Windows puts it on the phone.

In short, once the tools are in place:

```sh
pnpm install
pnpm ios:init      # once: makes the Xcode project in apps/desktop/src-tauri/gen/apple
pnpm ios:run       # puts a release build on the iPhone plugged into the Mac
pnpm mac:build     # makes Sinai.app and a .dmg for the Mac
```

| Command          | What it does                                                        |
| ---------------- | ------------------------------------------------------------------- |
| `pnpm ios:init`  | Make the Xcode project, with the app icons. Once, then commit it    |
| `pnpm ios:run`   | Build a release and run it on a phone or simulator. Works unplugged |
| `pnpm ios:dev`   | Run on a phone or simulator with live reload from the Mac           |
| `pnpm ios:build` | Build an `.ipa` (an iPhone app package)                             |
| `pnpm mac:build` | Build the Mac app for Apple silicon and Intel, as `.app` and `.dmg` |
| `pnpm icons`     | Make the icons again from `apps/desktop/src-tauri/icons/source`     |

The `ios:` and `mac:` commands build the Bible modules first, as `pnpm dev` does. Anything
after the command is handed on to Tauri: `pnpm ios:dev "iPhone 16"`, `pnpm ios:build --export-method debugging`.

## What to install

1. **Xcode**, from the App Store. Open it once and let it install its components, including
   the iOS platform (Xcode, Settings, Components). Then point the command-line tools at it:

   ```sh
   sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer
   ```

2. **Homebrew** ([brew.sh](https://brew.sh)). Tauri uses it to fetch `xcodegen`, which writes
   the Xcode project. Then CocoaPods, which Tauri still lists as needed for iOS:

   ```sh
   brew install cocoapods
   ```

3. **Rust** from [rustup.rs](https://rustup.rs), then the Apple targets. Run this **inside the
   repository folder**: the Rust version is pinned in `rust-toolchain.toml`, and the targets
   have to be added to that version.

   ```sh
   cd sinai
   rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
   rustup target add aarch64-apple-darwin x86_64-apple-darwin
   ```

   The first line is for the iPhone and the simulator, the second for a Mac build that runs
   on both Apple silicon and Intel Macs.

4. **Node.js** 22 or newer and **pnpm** 9 (`brew install node pnpm`, or `corepack enable`).

## The Xcode project

```sh
git clone https://github.com/Z3rio/sinai.git
cd sinai
pnpm install
pnpm ios:init
```

`ios:init` writes the Xcode project to `apps/desktop/src-tauri/gen/apple` and then puts the
Sinai icon into it (the project Tauri makes starts with Tauri's own icon). Commit that folder,
as Tauri recommends: it is meant to be edited and kept, like any other source. Its own
`.gitignore` leaves out the build output, and the Bible modules copied into
`gen/apple/assets` are left out too.

`ios:init` needs to know your signing team (see below). If it says "No code signing
certificates found", do the signing steps first and run it again; or give it the team now:

```sh
APPLE_DEVELOPMENT_TEAM=ABCDE12345 pnpm ios:init
```

The team ID is ten letters and digits. Xcode shows it under Settings, Accounts (select the
team), and `pnpm --filter desktop tauri info` lists the ones on your Mac. It is kept in the
generated project, not in `tauri.conf.json`. It is not a secret, but it is yours: keep it out
of `tauri.conf.json` so the repository does not depend on one person's account.

## Signing

Every app on an iPhone is signed. There are two kinds of Apple account for that.

- **A free Apple ID** (a "personal team") is enough to put Sinai on your own phone. In Xcode,
  Settings, Accounts, add your Apple ID; select the personal team, choose Manage
  Certificates, and add an "Apple Development" certificate. Apps signed this way **stop
  opening after 7 days**: plug the phone in and run `pnpm ios:run` again to renew it. A free
  team can have only three such apps on a phone at a time, and can register ten new bundle
  identifiers a week.
- **The Apple Developer Program** (paid, yearly) is needed for TestFlight and the App Store,
  and its builds last a year.

The app's bundle identifier is `dev.sinai.bible` (`identifier` in
`apps/desktop/src-tauri/tauri.conf.json`). An identifier belongs to the first team that
registers it, across all of Apple. If Xcode says it "is not available" or "cannot be
registered", change it there, delete `gen/apple` and run `pnpm ios:init` again, before you
commit the folder.

If you open the project in Xcode, check the target's Signing & Capabilities tab: "Automatically
manage signing" on, and your team chosen.

## On your iPhone

1. Plug the phone into the Mac with a cable and unlock it. Tap **Trust** when it asks whether
   to trust this computer.
2. Open Xcode once with the phone plugged in (Window, Devices and Simulators) so it can
   prepare the phone. This takes a few minutes the first time.
3. Turn on **Developer Mode** on the phone: Settings, Privacy & Security, Developer Mode. The
   phone restarts and asks you to confirm. The switch only appears once the phone has been
   plugged into a Mac running Xcode.
4. Run:

   ```sh
   pnpm ios:run
   ```

   Pick your phone from the list, or name it as Xcode lists it: `pnpm ios:run "iPhone name"`.
   This builds a release with the interface built in, so the app keeps working after you
   unplug the phone. The command stays running to show the app's log; stop it with Ctrl C.
   The app stays on the phone: open it from the home screen.
5. The first time, the phone refuses to open the app: "Untrusted Developer". Go to Settings,
   General, VPN & Device Management, choose your Apple ID under Developer App, and tap
   **Trust**. Then open Sinai from the home screen.

### Working on the app

`pnpm ios:dev` runs a debug build that loads the interface from the Mac, so changes show on
the phone as you save. The phone and the Mac must be on the same network, and the phone asks
for permission to find devices on the local network the first time: allow it. The app shows
nothing without the Mac, so use `ios:run` for a copy to keep.

`pnpm ios:dev --open` opens the project in Xcode instead, to run and debug from there. Keep
the terminal running while you do: Xcode's build calls back into it. To inspect the web view,
turn on Safari's developer features (Safari, Settings, Advanced) and find the phone in
Safari's Develop menu.

The simulator needs no signing: `pnpm ios:dev` and pick an iPhone from the list.

## On the Mac

```sh
pnpm mac:build
```

This builds one app for both Apple silicon and Intel Macs. It ends up in the workspace's
`target` folder:

- `target/universal-apple-darwin/release/bundle/macos/Sinai.app`
- `target/universal-apple-darwin/release/bundle/dmg/Sinai_0.1.0_universal.dmg`

Drag `Sinai.app` to Applications. A build you made yourself opens without complaint on the
Mac that built it. On another Mac, Gatekeeper stops it, because it is not signed with a
Developer ID or notarised: try to open it once, then go to System Settings, Privacy &
Security, and choose **Open Anyway**. Signing and notarising for others needs the paid
programme; that is for later.

For a quick build for this Mac only, `pnpm --filter desktop tauri build --bundles app` skips
the second architecture and the `.dmg`.

The Mac app keeps its notes in `~/Library/Application Support/dev.sinai.bible`.

## TestFlight, later

TestFlight puts the app on other people's phones (or your own, without the 7-day limit). It
needs the paid Apple Developer Program.

1. In the developer account, register the App ID `dev.sinai.bible`. In App Store Connect,
   create the app with that bundle identifier.
2. In App Store Connect, Users and Access, Integrations, make an API key. Save the `.p8` file
   as `~/.appstoreconnect/private_keys/AuthKey_<key id>.p8`.
3. Build and upload:

   ```sh
   pnpm ios:build --export-method app-store-connect
   xcrun altool --upload-app --type ios \
     --file apps/desktop/src-tauri/gen/apple/build/arm64/Sinai.ipa \
     --apiKey <key id> --apiIssuer <issuer id>
   ```

   Apple's Transporter app can upload the same `.ipa` instead. Each upload needs a higher
   build number: add `--build-number 2` (then 3, and so on) to `ios:build`, or raise
   `version` in `tauri.conf.json`.
4. App Store Connect asks about encryption for every build. Sinai uses HTTPS and standard
   encryption (XChaCha20-Poly1305, for sync) to protect the reader's own notes. Read Apple's
   questions carefully and answer them for what the app does; once you know the answer,
   `ITSAppUsesNonExemptEncryption` in an `Info.plist` stops the question coming back.

## Which systems

The iPhone app needs **iOS 17.5** or newer, and the Mac app **macOS 12** or newer with Safari
17.5 or newer installed (`bundle.iOS` and `bundle.macOS` in `tauri.conf.json`). The interface
draws its colours with CSS `light-dark()`, which Apple's web view supports from 17.5; on older
systems the colours break. The Mac's web view is the one in Safari, so an older macOS works as
long as Safari is up to date.

## When something goes wrong

**`xcrun: error: unable to find utility "xcodebuild"`**: the command-line tools point at the
Command Line Tools package, not Xcode. Run the `xcode-select --switch` line above.

**`can't find crate for core`, or "target may not be installed"**: the Apple targets were added
to another Rust version. Run the `rustup target add` lines again from inside the repository.

**"No code signing certificates found"**: add your Apple ID in Xcode and make a certificate
(see Signing), or pass `APPLE_DEVELOPMENT_TEAM`.

**"Failed to register bundle identifier" or "is not available"**: another team has
`dev.sinai.bible`. Choose another identifier (see Signing).

**"Developer Mode disabled" or the phone is "not available"**: turn on Developer Mode, unlock
the phone, and check that Xcode lists it under Devices and Simulators without a warning.

**"Untrusted Developer"** when opening the app: trust your Apple ID under Settings, General,
VPN & Device Management.

**The app opened before but now will not**: a free team's build has passed its 7 days. Run
`pnpm ios:run` again.

**"The device's iOS is too old"** (or Xcode says the deployment target is higher): update the
phone to iOS 17.5 or newer.

**A white screen with `ios:dev`**: the phone cannot reach the Mac. Use the same Wi-Fi, allow
local network access (Settings, Privacy & Security, Local Network, Sinai), or run
`pnpm ios:dev --force-ip-prompt` and pick the Mac's Wi-Fi address. `ios:run` does not need the
Mac at all.

**"No Bible module was found"**: the modules were not copied into the app. Build with the
`pnpm ios:*` commands rather than from Xcode alone; they run `pnpm modules` and copy the files
into `gen/apple/assets`.

**`pnpm: command not found` or `node: No such file` in Xcode's "Build Rust Code" step**:
Xcode does not see the paths your shell sets up (common with nvm or fnm). Start Xcode with
`pnpm ios:dev --open` from the terminal, or install Node with Homebrew so it is in
`/opt/homebrew/bin`.

**A build error in `aws-lc-sys`** (the TLS library sync uses): `brew install cmake` and try
again.

**`xcodegen: command not found`** during `ios:init`: `brew install xcodegen`.

**`mac:build` fails at the `.dmg` step** ("error running bundle_dmg.sh"): the Mac blocked the
script that lays out the disk image window. Allow your terminal under System Settings, Privacy
& Security, Automation, or skip the `.dmg`: `pnpm mac:build --bundles app`.

**The Xcode project went stale** after a Tauri upgrade or a change to `tauri.conf.json` that
`ios:dev` does not pick up: delete `gen/apple`, run `pnpm ios:init`, and compare with
`git diff` before you commit.

## The icon

The icon is the Sinai mountain in its colours for dark backgrounds, cream and gold, on the
deep ink of the light theme. The sources are in `apps/desktop/src-tauri/icons/source`:

- `app-icon.svg` and `app-icon.png`: the square, opaque icon every platform starts from;
- `app-icon-macos.svg` and `app-icon-macos.png`: the same on the macOS grid, a rounded square
  with a margin, made into `icons/macos/icon.icns` (`tauri.macos.conf.json` uses it);
- `android-foreground.svg`: the mountain alone, inside the safe area of an Android icon;
- `icons.json`: what `pnpm icons` reads.

After changing `app-icon`, export the PNG at 1024 × 1024 and run `pnpm icons`. The macOS icon
is made apart from that:

```sh
cd apps/desktop
pnpm tauri icon src-tauri/icons/source/app-icon-macos.png -o /tmp/sinai-macos
cp /tmp/sinai-macos/icon.icns src-tauri/icons/macos/icon.icns
```

## No Mac at hand

GitHub builds Sinai for the iPhone on one of its own Macs: the **iPhone** workflow
(`.github/workflows/ios.yml`). It runs when started by hand (Actions, iPhone, Run workflow, or
`gh workflow run ios.yml`) and when the workflow itself changes. It makes **Sinai.ipa**, an
unsigned app, kept for 90 days as the run's artifact.

An iPhone only opens signed apps, so the app is signed on its way onto the phone, from Windows,
with your own Apple ID. [Sideloadly](https://sideloadly.io) does that:

1. Install Apple's **iTunes** for Windows (it brings the driver Windows needs to talk to an
   iPhone), then Sideloadly.
2. Download the artifact from the latest successful iPhone run (`gh run download -n
   Sinai-iPhone-<commit>`, or the run's page on GitHub) and unzip it to get `Sinai.ipa`.
3. Plug the phone in with a cable, unlock it, and tap **Trust**.
4. In Sideloadly, choose the phone, drop `Sinai.ipa` in, enter your Apple ID, and Start. It
   signs the app with a free development certificate made for that Apple ID. You can use a
   second Apple ID made for this, if you would rather not use your own.
5. On the phone, turn on **Developer Mode** (Settings, Privacy & Security; the phone restarts),
   then trust your Apple ID under Settings, General, VPN & Device Management. Open Sinai.

As with any free Apple ID, the app stops opening after **7 days**: run Sideloadly again with the
same file to renew it. Your notes stay; they live in the app's data, not in the app.

This is a stopgap. With a Mac, `pnpm ios:run` does the same in one step; with the paid Apple
Developer Program, the workflow can sign the app itself and send it to TestFlight, and no
cable or Windows tool is needed at all.
