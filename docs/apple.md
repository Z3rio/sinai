# iPhone and Mac

Sinai runs on the iPhone and the Mac from the same code as on Windows: Tauri 2 wraps the same
Rust core and the same interface. Apple only lets you build for its systems on a Mac, so most
of this page is done on a Mac, from a clone of the repository. Without one, see
[No Mac at hand](#no-mac-at-hand): GitHub builds the app, and Windows puts it on the phone; or
[TestFlight from GitHub](#testflight-from-github), where GitHub signs it and TestFlight does.

In short, once the tools are in place:

```sh
pnpm install
pnpm ios:init      # once: makes the Xcode project in apps/desktop/src-tauri/gen/apple
pnpm ios:run       # puts a release build on the iPhone plugged into the Mac
pnpm mac:build     # makes Sinai.app and a .dmg for the Mac
```

| Command          | What it does                                                        |
| ---------------- | ------------------------------------------------------------------- |
| `pnpm ios:init`  | Make the Xcode project, with the app icons and the widgets. Once    |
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

`ios:init` writes the Xcode project to `apps/desktop/src-tauri/gen/apple`, puts the Sinai icon
into it (the project Tauri makes starts with Tauri's own icon) and adds [the widgets](#the-widgets).
Commit that folder,
as Tauri recommends: it is meant to be edited and kept, like any other source. Its own
`.gitignore` leaves out the build output, and the Bible modules copied into
`gen/apple/assets` and the widgets' files copied into `gen/apple/Widgets` are left out too:
`ios:init` puts them back.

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

## TestFlight from a Mac

TestFlight puts the app on other people's phones (or your own, without the 7-day limit). It
needs the paid Apple Developer Program. GitHub can do all of this without a Mac: see
[TestFlight from GitHub](#testflight-from-github).

1. Do steps 1 to 3 of [TestFlight from GitHub](#testflight-from-github): the App ID, the app
   in App Store Connect, and an API key. Save the `.p8` file as
   `~/.appstoreconnect/private_keys/AuthKey_<key id>.p8`.
2. Build and upload. Each upload needs a higher build number than the last; the time, as
   GitHub's builds use, always is:

   ```sh
   echo "{\"bundle\":{\"iOS\":{\"bundleVersion\":\"$(date -u +%Y%m%d%H%M)\"}}}" > /tmp/build.json
   pnpm ios:build --export-method app-store-connect --config /tmp/build.json
   xcrun altool --upload-app --type ios \
     --file apps/desktop/src-tauri/gen/apple/build/arm64/Sinai.ipa \
     --apiKey <key id> --apiIssuer <issuer id>
   ```

   Tauri's own `--build-number` is no help here: it adds to the version, making 0.1.0.2, and
   Apple takes at most three numbers. Apple's Transporter app can upload the same `.ipa`
   instead of `altool`.
3. Answer the questions about encryption: see step 7 of
   [TestFlight from GitHub](#testflight-from-github).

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

## The widgets

The verse for today is also a widget, on the home screen and the lock screen (how they look is in
DESIGN.md under Widgets; how to add one is in [guide.md](guide.md#widgets-on-an-iphone)). The
system draws a widget, not the app, from a small program of its own that the app carries inside
it: an extension, written in SwiftUI, in `apps/desktop/src-tauri/ios/Widgets`.

- `VerseWidget.swift`: the widget, its settings (the translation) and its timeline, a week of
  days, each from its midnight, and a new week when they run out.
- `VerseView.swift`, `Look.swift` and `Verses.swift`: how a verse is set in each size, the
  colours and typefaces, and the year's verses.
- `Info.plist` and `Widgets.entitlements`: what the extension is. It asks for nothing: no App
  Group, no network, no storage shared with the app.

A press on a widget opens the app at the verse. The widget's link is the verse's address on the
web under the app's own scheme, `sinai://read/kjv/john/3#v16` (`bible build-widget` writes the
address beside each verse; `apps/desktop/src/address.ts` reads it). Tauri's deep-link plugin
hands it to the interface, on phones only. The scheme is named twice, and the two must agree
(`address.test.ts` sees to it): in `plugins.deep-link` in `tauri.conf.json`, for the plugin, and
in `src-tauri/Info.ios.plist`, which Tauri adds to the app's `Info.plist` at every build. The
plugin writes it there as well, but only while the plugin itself is compiled: a build that has
it compiled already, as GitHub's cache gives a release, would name no scheme (0.3.24's iPhone
build did not). A scheme asks nothing of the Apple account: no associated domain, no capability.

Tauri knows nothing of extensions, so `apps/desktop/scripts/ios.mjs` adds this one to the
project that `tauri ios init` makes; `pnpm ios:init` and the iPhone workflow both run it. It
copies the sources into `gen/apple/Widgets` with the two typeface files the app itself loads
and `verses.json`, the verse for every day in every bundled translation, which
`bible build-widget` looks up from the list Today reads (`apps/desktop/src/data/daily.json`)
and the modules. Then it adds a target called Widgets to `gen/apple/project.yml`, embedded in
the app, and has `xcodegen` write the project again. After a change to the widgets' sources or
to the list, run `pnpm ios:init` again, or only `node scripts/ios.mjs` in `apps/desktop`.

What that target needs, and why:

- **Its identifier** is the app's with `.widgets` after it: `dev.sinai.bible.widgets`. Like
  the app's, it has to be registered in the Apple account by hand before GitHub can sign a
  build: step 1 of [TestFlight from GitHub](#testflight-from-github).
- **Its version and build number** have to be the app's, or Apple refuses the upload. Tauri
  writes the app's into `gen/apple/<app>_iOS/Info.plist` before Xcode starts, and a build phase
  of the target copies them from there. The iPhone workflow checks that they agree before it
  sends a build to TestFlight.
- **An entitlements file with nothing in it.** Building for the App Store with an API key,
  Tauri signs the app with a stand-in certificate before Xcode signs it for real, and first
  every extension that has an entitlements file. An extension without one would be left
  unsigned, and an app cannot be signed around unsigned code.
- **A name without `_iOS` in it:** Tauri finds the app's own build settings by that.
- **The signing team**, on a Mac: `ios.mjs` gives the widgets the team `ios:init` knew (see
  [The Xcode project](#the-xcode-project)). GitHub's build needs none there: Xcode signs the
  app and what is inside it when it exports.

No Mac or iPhone is needed to see them. The **Widgets** workflow
(`.github/workflows/widgets.yml`) runs when what they are made from changes, or by hand
(`gh workflow run widgets.yml`): it compiles all but `VerseWidget.swift` on a Mac of GitHub's
with `ios/pictures.swift`, checks that every day has a verse, that the day is the one where the
phone is and that a long verse is cut at a word, and keeps a picture of every widget for a
handful of days as the run's artifact (`gh run download <run> -n Sinai-widgets-<commit>`). The
home screen's are as an iPhone draws them; the lock screen's are a likeness, white over grey,
since only a phone tints them.

## The reminder

The day's reminder (DESIGN.md, The reminder; [guide.md](guide.md#a-reminder-each-day)) is the
iPhone's own local notices, set from Rust: `src-tauri/src/notices.rs` has the three commands the
page calls (`src/reminder.ts`), and `src-tauri/src/notices/phone.rs` talks to
`UNUserNotificationCenter` through the `objc2` crates Tauri already uses. There is no Swift for
it and nothing for `ios.mjs` to add: a local notice needs no capability, no entitlement, no line
in `Info.plist` and no new identifier. The one thing the Xcode project needs is Apple's
`UserNotifications` among the frameworks the app links, which `bundle.iOS.frameworks` in
`tauri.conf.json` asks for. Rust finds Apple's classes by name when the app runs, so nothing at
build time says a framework is missing: without that line the app could stop at its start.

- **Leave is asked when the reader turns it on**, in Settings or in the welcome, and never at
  the start. The phone puts its question once; after a no, only the phone's own settings
  (Notifications, Sinai) change it, and the page says so.
- **Fourteen notices at a time**, one for each coming day at the reader's hour, each with that
  day's verse in the translation being read, in place of those set before. They are set each
  time Sinai is opened or comes to the front, and when the hour, the translation or what was read
  today changes. Each is set as a number of seconds from now rather than as a date, so the hour
  is worked out by the page on each day's own clock, through a change of the clocks. An iPhone
  keeps at most 64 for an app.
- **A press** comes to `phone.rs`'s delegate, which tells the page the address `sinai://today`
  the way a widget's press arrives (`deep-link://new-url`). A press that starts Sinai tells
  nobody, and needs not: Sinai starts on Today. A notice due while Sinai is in front is shown
  all the same.
- **Checking it** needs a phone or a simulator: `phone.rs` is only compiled for the iPhone, so
  the checks on Windows and Linux do not see it. It can be type-checked anywhere, though, since
  it uses nothing of the app: `rustup target add aarch64-apple-ios`, then `cargo check --target
  aarch64-apple-ios` on a crate holding that one file and its four crates. The iPhone workflow
  builds it for real.

## No Mac at hand

GitHub builds Sinai for the iPhone on one of its own Macs: the **iPhone** workflow
(`.github/workflows/ios.yml`). It runs when started by hand (Actions, iPhone, Run workflow, or
`gh workflow run ios.yml`), when the workflow itself changes, for each release, and with the
installers on `main` (docs/release.md). Until the
Apple secrets of [TestFlight from GitHub](#testflight-from-github) are set, it makes
**Sinai.ipa**, an unsigned app, kept for 90 days as the run's artifact. With the secrets set, a
run by hand can still ask for the unsigned app, and then sends nothing to TestFlight: tick
**unsigned**, or `gh workflow run ios.yml -f unsigned=true`.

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
Developer Program, the workflow signs the app itself and sends it to TestFlight, and no cable
or Windows tool is needed at all. That is the next section.

## TestFlight from GitHub

With the paid Apple Developer Program, the iPhone workflow signs Sinai for the App Store and
sends it to TestFlight by itself, for a release and when run by hand (a push to `main` only builds
it): no Mac, no certificate to export, no cable. All it needs is one App Store Connect API key. On GitHub's Mac, Xcode uses that key to make the
distribution certificate and provisioning profile it signs with (Apple keeps the certificate
for you, in the cloud), and `altool` uses the same key to upload.

Once, in this order:

1. **Register the two identifiers.** On [developer.apple.com](https://developer.apple.com/account),
   Certificates, Identifiers & Profiles, Identifiers, add an App ID: App, Explicit, bundle ID
   `dev.sinai.bible`, description Sinai. Then a second the same way for
   [the widgets](#the-widgets): bundle ID `dev.sinai.bible.widgets`, description Sinai Widgets.
   Neither needs any capabilities. Xcode makes the certificate and the profiles by itself, but
   with an API key it cannot register an identifier.
2. **Make the app in App Store Connect.** In [App Store Connect](https://appstoreconnect.apple.com),
   Apps, the + button, New App: iOS, the name, your language, the bundle ID `dev.sinai.bible`,
   and any SKU (`sinai` will do). The name is the one on the App Store and has to be free there;
   if Sinai is taken, choose another. The app on the phone is still called Sinai.
3. **Make an API key.** In App Store Connect, Users and Access, Integrations, App Store Connect
   API. The first time, the Account Holder has to request access. Under Team Keys, add a key
   called GitHub with **Admin** access: Xcode needs it to make the distribution certificate.
   Download the key, `AuthKey_<key id>.p8`. Apple lets you download it **once** (the button
   shows after a reload of the page). Note the **Key ID** in its row and the **Issuer ID**
   above the table.
4. **Find your team ID**: developer.apple.com, Account, Membership details. Ten letters and
   digits.
5. **Give the four to GitHub**, from the repository folder:

   ```sh
   gh secret set APPLE_TEAM_ID --body "<team id>"
   gh secret set APPLE_API_KEY_ID --body "<key id>"
   gh secret set APPLE_API_ISSUER --body "<issuer id>"
   gh secret set APPLE_API_KEY_P8 < AuthKey_<key id>.p8
   ```

   The last line reads the file in Git Bash or a Mac terminal; in PowerShell it is
   `Get-Content AuthKey_<key id>.p8 -Raw | gh secret set APPLE_API_KEY_P8`. Then keep the
   `.p8` somewhere safe or delete it: it gives admin access to your App Store Connect account.
   The workflow signs only when all four are set. Without them it builds the unsigned
   `Sinai.ipa` as before, with a warning on the run if some are set but not all.
6. **Run it**: Actions, iPhone, Run workflow, or `gh workflow run ios.yml`. Releases run it
   too. Apple then processes the build for a few minutes to half an hour and sends an email;
   it shows up in App Store Connect, in the app's TestFlight tab.
7. **Answer the questions about encryption.** Every new build waits as "Missing Compliance"
   until you do. Sinai does use encryption: the reader's notes are sealed with
   XChaCha20-Poly1305 before they go to the sync server, and the app reaches that server over
   HTTPS. Both are standard, published algorithms, but they come from Rust libraries inside
   the app, not only from the encryption built into iOS. Apple asks which kind of encryption
   the app uses and whether it is offered in France, which wants a declaration of its own.
   The first build (0.1.0, December 2026) was answered: **standard encryption algorithms**,
   and **not** distributed in France. Apple counts that as no encryption needing documents, so
   `apps/desktop/src-tauri/Info.ios.plist` (which Tauri adds to the app's own) says
   `ITSAppUsesNonExemptEncryption` is false, and later builds skip the question. Before the
   app is offered in France, that has to change: France wants a declaration of its own
   (ANSSI), which Apple asks to see under App Encryption Documentation, and then gives a
   code for `ITSEncryptionExportComplianceCode`. Leave France out of the App Store's
   availability until then.
8. **Add testers.** In the TestFlight tab, make an Internal Testing group and add yourself
   and anyone else on your team. Install Apple's **TestFlight** app on the phone and accept
   the invitation; new builds then arrive by themselves. Testers outside your team (by email or
   a public link) need Apple's beta review once per version.
9. **Put it on the App Store.** Fill in the listing from [app-store.md](app-store.md) (the
   texts, the screenshots, the privacy answers), choose the TestFlight build, and send it for
   review.

Each build's number is the time it was made, in UTC: App Store Connect shows
`0.1.0 (202612211530)`. Apple wants every upload of a version higher than the last, and a later
time always is, whichever workflow made the build. The version itself is `version` in
`tauri.conf.json`; once a version is out on the App Store, the next one has to be higher.

**"Cannot determine the Apple ID from Bundle ID"**, or an upload that lands on the wrong app:
some versions of `altool` need the app's Apple ID, the number under App Information in App
Store Connect. It is not a secret: `gh variable set APPLE_APP_ID --body "<number>"`.

**"No profiles for 'dev.sinai.bible' were found"** or a cloud signing error: the API key needs
Admin access, and the App ID has to be registered (steps 1 and 3).

**"Automatic signing cannot register bundle identifier "dev.sinai.bible.widgets""**, with "No
profiles for 'dev.sinai.bible.widgets' were found", after `BUILD SUCCEEDED`: the widgets'
identifier is not registered (step 1). Register it and run the workflow again; nothing else
has to change.

**"Not all four Apple secrets are set"**, and no build in TestFlight: `gh secret list` shows
which are there; set the missing ones (step 5).
