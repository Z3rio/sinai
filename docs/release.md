# Releases and updates

How a new version of Sinai gets from `main` to people's computers and phones. One workflow,
**Installers** (`.github/workflows/release.yml`), builds everything; it calls **Android**
(`android.yml`) and **iPhone** (`ios.yml`) for the phones.

| Where   | What the reader gets                    | How it updates                                          |
| ------- | --------------------------------------- | ------------------------------------------------------- |
| Windows | `Sinai_<version>_x64-setup.exe` or .msi | By itself: the window bar's Update, or Settings, About  |
| Mac     | `Sinai_<version>_universal.dmg`         | By itself, the same way                                 |
| Linux   | `.AppImage` or `.deb`                   | The AppImage by itself; the .deb by installing the next |
| Android | `Sinai_<version>_android.apk`           | By installing the next APK over it (Google Play later)  |
| iPhone  | TestFlight                              | TestFlight, then the App Store                          |

## Making a release

1. Set the new version in `apps/desktop/src-tauri/tauri.conf.json` (`"version": "0.2.0"`).
   That is the version the app reports and compares with; the workflow refuses a tag that
   does not match it. Say what is new in it at the top of `apps/desktop/src/news.ts`, under
   the same version: two or three lines, each with a way to the thing. Today shows them once
   to a reader who has updated; without them it says nothing.
2. Commit, then tag and push:

   ```powershell
   git tag v0.2.0
   git push origin main v0.2.0
   ```

3. Wait for **Installers** to put every installer, the APK and `latest.json` on a **draft** release
   (Actions tab). It also opens each computer's installer on a clean machine, and the APK on an
   emulated phone (`try.yml`), and keeps pictures of the app as artifacts of the run
   (**Pictures-…**). The iPhone build goes to TestFlight by itself. The draft waits for neither.
4. Look the draft over on GitHub (Releases), and the pictures: a job under **Try** that failed is an
   app that did not open, or on the phone a place that never showed what it should. The phone's
   pictures (**Pictures-Android**) are of Today, the question a film asks before it is fetched
   (`android-watch.png`), Explore, Yours, a chapter, a verse selected, shared, made into a picture
   and that shared, Stats at Milestones once the chapter is marked as read, and listening. Each
   is taken only once what it is of has come, so a page still loading in one is a fault to look
   into, not bad timing; `android-stuck.png` is the screen the try-out stopped at, waiting for
   something that never came, with `logcat-stuck.txt` beside it. The phone has to be online before
   Sinai is opened on it, for the voices a film needs: an emulated phone that finds no internet is
   made to join its Wi-Fi again once, and a try-out that then says it has none is GitHub's fault,
   to be run again. A computer's picture is of the welcome alone. The Mac is tried on
   an Intel one and an Apple silicon one, and one of them is enough when GitHub has no machine
   for the other. Then write a few lines on what changed, and press **Publish**. Only then do
   installed copies see it: a computer looks once a day, or at once with Settings, About Sinai,
   Check now. Where the release has a new film, or one drawn anew, see
   first that CI on `main` has put the web version online (below): the apps fetch a film's
   drawings from it (`/read/films/`), and until they are there the film says it needs a newer
   Sinai. `cargo test -p bible-desktop the_site -- --ignored` fetches every film as the app does.
5. See that installed copies really get it: `gh workflow run update.yml -f from=v0.2.0`, with the
   release before this one. It installs that one on a clean Windows and a clean Linux, presses its
   Update button, and keeps pictures from before and after. A Mac is not covered: try that by hand.

A run started by hand (Actions, Installers, Run workflow) builds everything but publishes
nothing: the installers stay on the run as artifacts for 90 days, to try before a release.

GitHub has few Macs, and when they are all busy it can drop a Mac or iPhone job without ever
starting it ("The job was not acquired by Runner"). The **Try again** workflow notices and runs
the dropped jobs again, twice at most; a draft that waited for a Mac job follows once it passes.
A job that failed on its own is not tried again: read its log. One failure is tried again in the
job itself: the Mac's build, once, when making the disk image stops with `hdiutil: … Resource
busy`, which is the Mac letting go of the image too slowly.

## What keeps it quick

- The compiled crates are kept between runs. A tag can read only what a run on `main` kept, so
  **Installers** also runs on `main` when `Cargo.lock`, a `Cargo.toml` or the Rust version changes. GitHub throws away
  what nobody has used for a week: the first release after a quiet spell takes longer.
- The Bible modules are made once for all systems, and only when what they are made from has changed
  (`.github/actions/modules`).
- Each build puts the library together in the one form its system uses, not all three.
- The Mac's installers are built on an Intel Mac, for both kinds of Mac. It is slower than an Apple
  silicon one, but GitHub has them to spare. The iPhone app needs an Xcode that GitHub has on Apple
  silicon only.

## What the updater checks

A copy on a computer asks
`https://github.com/Z3rio/sinai/releases/latest/download/latest.json` for the newest published
version. If it is newer, the window bar offers it; the installer is downloaded only when the
reader presses Update, and installed only if its signature matches the update key's public half,
which is built into the app. A copy built by hand (`pnpm build`, `pnpm dev`) has no key and never
looks. The look sends nothing about the reader, and About Sinai turns it off.

## The secrets, once

Every secret is optional: without one, that part still builds, the way it did before. Set them
with the GitHub CLI from the repository folder (`gh auth login` first). A command without
`--body` asks for the value, which keeps passwords out of the shell's history.

### The update key (computers)

Without it the installers work but never update themselves. Make it once and keep it safe: if
it is lost, installed copies cannot update and everyone has to download the next version by
hand.

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.tauri"
```

```powershell
pnpm --filter desktop tauri signer generate -w "$env:USERPROFILE\.tauri\sinai-updater.key"
```

It asks for a password. Then:

```powershell
gh secret set TAURI_SIGNING_PRIVATE_KEY --body ((Get-Content -Raw "$env:USERPROFILE\.tauri\sinai-updater.key").Trim())
```

```powershell
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD
```

```powershell
gh variable set TAURI_UPDATER_PUBKEY --body ((Get-Content -Raw "$env:USERPROFILE\.tauri\sinai-updater.key.pub").Trim())
```

The public half is a variable, not a secret: anyone may see it. Keep the `.key` file and its
password in a password manager as well; never commit them.

### The Mac (Developer ID)

Without these the Mac app is signed with no name on it: the first time, the Mac refuses to open it
until the reader chooses **Open Anyway** in System Settings, Privacy & Security. With them it is
signed with a Developer ID and notarized by Apple, and opens like any other app; then take the
note about it out of the README and the site's downloads.

1. On [developer.apple.com](https://developer.apple.com/account/resources/certificates/list),
   Certificates, **+**, **Developer ID Application** (only the account holder can make one). It
   asks for a certificate signing request. Without a Mac, make one with the OpenSSL that comes
   with Git for Windows:

   ```powershell
   & "C:\Program Files\Git\usr\bin\openssl.exe" req -new -newkey rsa:2048 -nodes -keyout "$env:USERPROFILE\.tauri\developer-id.key" -out "$env:USERPROFILE\.tauri\developer-id.csr" -subj "/CN=Sinai Developer ID"
   ```

2. Upload the `.csr`, download the certificate (`developerID_application.cer`), and pack it with
   its key into a `.p12`, which asks for an export password:

   ```powershell
   & "C:\Program Files\Git\usr\bin\openssl.exe" x509 -inform DER -in "$env:USERPROFILE\Downloads\developerID_application.cer" -out "$env:USERPROFILE\.tauri\developer-id.pem"
   ```

   ```powershell
   & "C:\Program Files\Git\usr\bin\openssl.exe" pkcs12 -export -legacy -inkey "$env:USERPROFILE\.tauri\developer-id.key" -in "$env:USERPROFILE\.tauri\developer-id.pem" -out "$env:USERPROFILE\.tauri\developer-id.p12"
   ```

3. Store it, its password, and its name exactly as the certificate list shows it, such as
   `Developer ID Application: Your Name (ABCDE12345)`:

   ```powershell
   gh secret set APPLE_DEVELOPER_ID_CERTIFICATE --body ([Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.tauri\developer-id.p12")))
   ```

   ```powershell
   gh secret set APPLE_DEVELOPER_ID_CERTIFICATE_PASSWORD
   ```

   ```powershell
   gh secret set APPLE_DEVELOPER_ID_IDENTITY
   ```

Notarizing uses the same App Store Connect API key as TestFlight (`APPLE_API_KEY_ID`,
`APPLE_API_ISSUER`, `APPLE_API_KEY_P8`): see
[TestFlight from GitHub](apple.md#testflight-from-github). With the certificate but no API key,
the app is signed but not notarized, and the Mac still warns once.

### Android

Without these the APK is signed with a key made for that one run: it installs, but a later APK
signed differently will not install over it. With them every APK is signed with the same release
key and installs over the last.

```powershell
keytool -genkeypair -v -keystore "$env:USERPROFILE\sinai-release.jks" -alias sinai -keyalg RSA -keysize 4096 -validity 10000
```

It asks for a password and a name. Then:

```powershell
gh secret set ANDROID_KEYSTORE_BASE64 --body ([Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\sinai-release.jks")))
```

```powershell
gh secret set ANDROID_KEYSTORE_PASSWORD
```

```powershell
gh secret set ANDROID_KEY_ALIAS --body sinai
```

```powershell
gh secret set ANDROID_KEY_PASSWORD
```

The key password is the keystore password (a PKCS12 keystore has one). If the `.jks` or its
password is lost, no APK can ever update the copies already installed: back both up, and never
commit the `.jks`. When Sinai goes on Google Play, give Play this same key ("use my own key"),
so copies from Play and from the APK can update each other.

### iPhone

See [TestFlight from GitHub](apple.md#testflight-from-github).

### Sinai on the web

Not a release: every push to `main` that passes CI puts the web version online, as the Vercel
project `sinai-read`. Readers find it at www.sinaibible.com/read: the site's own project passes
that folder on to `sinai-read` (`rewrites` in `apps/site/vercel.json`), so the reader and the
site share one address, which is what search engines rank best. The build therefore sits in a
folder called `read` in `sinai-read` too, and every address in it starts with `/read/`. It needs
a Vercel token. On vercel.com, Account Settings, Tokens: make one whose scope is the team that
owns the project (ZerioAB), then:

```powershell
gh secret set VERCEL_TOKEN
```

Without it the job only notes that there is no token. The first deploy creates the project.
read.sinaibible.com, where Sinai on the web was first, is still one of its domains, and only
sends on to www.sinaibible.com/read.

A page for every book and chapter, for Learn and for each of its questions is written into the
build (`bible build-pages`, the last step of `web:build`), with `sitemap.xml` beside them. Home's
other places (`/read/watch`, `/read/explore`, `/read/plans`, `/read/stats`, `/read/yours`) have no
page of their own: the deploy's routes hand them the first page, where the app reads which was
asked for. Search engines are told of both sitemaps in
`apps/site/public/robots.txt`. The domain is also registered in Google Search Console, where
both sitemaps were handed in once: the `google-site-verification` TXT record in its DNS on
Vercel is what proves it is ours, so it has to stay. Bing Webmaster Tools has `www.sinaibible.com`
and the same two sitemaps; there the proof is the `msvalidate.01` tag in `apps/site/index.html`.

## Not covered yet

- Windows is not signed: SmartScreen says "unknown publisher" the first time.
- An Android APK does not look for updates; a newer one is installed from the release page.
- Linux builds are opened on GitHub's Ubuntu before a release, but not tried by hand on a desktop.
- The APK is opened on an emulated Pixel with Android 15 before a release, but not tried by hand on
  a phone.
