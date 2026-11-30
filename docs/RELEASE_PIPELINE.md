# KITTEN SNACKS — the release pipeline (GitHub) and the in-app updater

The same pipeline and updater as the owner's other games (LIGHTWELL's `docs/RELEASE_PIPELINE.md`, after RAVEFORM's),
for a Capacitor app. Owner, 2026-11-28: "Does the APK have an updater like all of my other games?" ... "Yes".

## Where

- The public repository `rockenrooster/kitten-snacks`. Its `main` is written only by `node tools/publish.mjs` (one
  commit per publish, a check for personal details first); master never leaves the PC.
- The workflow: `.github/workflows/release.yml` ("Release APK"), next to `pages.yml` (the web app).

## What runs, and when

- Every push to `main` (every publish), unless all it changes is documentation (`docs/**`, any `*.md`).
- By hand: `gh workflow run release.yml -R rockenrooster/kitten-snacks`.
- One build at a time: a newer push cancels a build still running.

The job (`ubuntu-24.04`) does what `build-apk.cmd` does on Windows, for the release variant: Node 24 and `npm ci`,
`vite build --mode app`, `cap sync android`, JDK 17 and Gradle `:app:assembleRelease` with `KS_BUILD_NUMBER` (the
commit count of `main`). Then the release `build-<N>` ("Kitten Snacks <versionName> build <N>"), marked latest, with
`kitten-snacks.apk` and `kitten-snacks.apk.sha256`, and the changes since the last release in its notes.

**No release without the release key**: until the key's secrets are set, the run builds a debug-signed APK, keeps it
with the run for 7 days and makes no release (a release signed with a key made by the run could never be updated).

## Downloading

- Newest build: `https://github.com/rockenrooster/kitten-snacks/releases/latest/download/kitten-snacks.apk` (no
  account needed).
- On this PC: `gh release download -R rockenrooster/kitten-snacks -p kitten-snacks.apk`, then
  `adb -s <serial> install -r --user 0 kitten-snacks.apk` (the shared-phone rules of `CLAUDE.md` apply).

## Signing

The workflow signs with the key in four repository secrets (`android/app/build.gradle` reads `KS_KEYSTORE`,
`KS_KEYSTORE_PASSWORD`, `KS_KEY_ALIAS`, `KS_KEY_PASSWORD`):

| Secret | Holds |
|---|---|
| `KS_KEYSTORE_BASE64` | the keystore file, in base64 |
| `KS_KEYSTORE_PASSWORD` | the keystore's password |
| `KS_KEY_ALIAS` | the key's alias |
| `KS_KEY_PASSWORD` | the key's password |

**The owner makes the key** with `pwsh tools\release-key.ps1` (keytool asks for a new password; the script checks it,
sets the four secrets through gh's standard input, prints the certificate's SHA-256 and starts a build; `-Generate`
makes a random password and keeps it beside the keystore instead, `-SecretsOnly` uploads an existing keystore again,
`-NoBuild` starts none). The keystore goes to `keys\kitten-snacks-release.keystore`, ignored by git (so never
published either): never commit, copy or print it. Back it and its password up off this PC: a build signed with another
key cannot update an installed copy.

## The app

- A GitHub build is `dev.crumbkins.game`; the builds made on this PC (`build-apk.cmd`) stay debug builds,
  `dev.crumbkins.game.dev`, version code 1. The two install side by side, each with its own saved progress (the
  web view's storage belongs to the app).
- `versionCode` is the build number on GitHub builds, 1 on PC builds; `versionName` is `android/app/build.gradle`'s.

## The updater

RAVEFORM's in-app updater (`ApkUpdater.java`), reached from the web app through a Capacitor plugin (`UpdaterPlugin.java`,
registered in `MainActivity`).

- A GitHub build asks GitHub once a launch, when the title first shows (`main.ts` `checkForUpdate`,
  `Capacitor.Plugins.Updater.check()`): it reads `https://api.github.com/repos/rockenrooster/kitten-snacks/releases/latest`
  on its own thread and compares the tag's number with its version code. Nothing else is sent; no answer means no
  button. A PC build (version code 1) never asks.
- While GitHub's number is higher, the title shows a gold "New version! Tap to update" button. Tapping it: Android's
  "Install unknown apps" the first time (allow, come back, tap again); then the APK downloads into the cache
  ("Downloading 42%"), is checked (size, the SHA-256 file, same package, higher version code, same signing key) and
  opens in Android's installer (a FileProvider link: "update this app?", then "App installed" with Done and Open). A
  failed check is a Toast and nothing installed; the button is free again once the installer has it (a cancel there
  answers nothing).
- **Open, not a restart by itself** (owner, 2026-11-30: "the android updater doesn't seem to successfully re-launch the
  app after an update"). Android closes the app to replace it and does not let it open itself afterwards: on the
  emulator (API 35) the old `PackageInstaller` session's success broadcast, `MY_PACKAGE_REPLACED` and an activity link
  from the session were all refused ("Background activity launch blocked", BAL_BLOCK). The installer's own screen
  outlives the app and ends on "App installed", whose Open brings the updated game straight back (build 40; with the
  session the confirmation closed and left the home screen).
- `REQUEST_INSTALL_PACKAGES` lives in `android/app/src/github/AndroidManifest.xml`, merged only into a release built
  with a build number. A Play build must be built without `KS_BUILD_NUMBER`.

## Cost

GitHub's standard runners are free for a public repository; release files count toward no quota.
