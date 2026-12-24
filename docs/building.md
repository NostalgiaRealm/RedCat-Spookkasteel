# Building

What is built from this folder, with which command, and what each needs. Nothing here uploads,
publishes, tags or commits anything.

| What | Command | Result |
|---|---|---|
| The game module | `npm run recompile` | `public/game/spook.wasm` and its tables ([`recompiler.md`](recompiler.md)) |
| The list of game files, the start lists | `node tools/build-manifest.mjs`, `npm run preload` | `public/game/files.json`, `preload.json` |
| The site for a web server | `npm run package` | `dist/site/` ([`hosting.md`](hosting.md)) |
| The desktop packages | `npm run build:desktop` | `dist/desktop/*.zip`, `SHA256SUMS.txt` (below) |

## From a fresh clone of a release tag

Every input is in the repository: the original game files (`RC_ORIGINAL_DECOMPILED/originals/`,
1,453 files, their SHA-256 in `RC_ORIGINAL_DECOMPILED/ARTIFACT_SHA256SUMS.txt`), the tables of the
analysis the recompiler reads (`RC_ORIGINAL_DECOMPILED/decompiled/`), and the menu's artwork,
voices, movies and icons (`assets/`). No CD, no other folder and no account is needed.

Public tools: Node.js 22.12 or newer (24 is used here) with npm; Python 3.10 or newer with
`venv` and pip (for the game module); for the Windows packages on Linux or macOS, Wine; for the
Android app, a JDK 21 (Eclipse Temurin) and the Android SDK (below).

```bash
git clone --branch v2.0.5 https://github.com/NostalgiaRealm/RedCat-Spookkasteel.git
cd RedCat-Spookkasteel
npm ci
python3 -m venv .venv && .venv/bin/pip install -r tools/recomp/requirements.txt
npm run recompile
npm run package
npm run build:desktop
```

(On Windows: `.venv\Scripts\pip`.) `npm ci` installs the versions in `package-lock.json`:
Electron 44.3.0, electron-builder 26.15.3, esbuild 0.28.2 and Playwright 1.58.2 (its browsers,
for the checks only: `npm run browsers:install`). `npm run recompile` takes the Python of `.venv`
(or `RC_PYTHON`; `tools/recompile.mjs`) and writes `public/game/spook.wasm` and its two tables;
the build's identity is printed at the end and is the same as the release's when the inputs are.
The site is then `dist/site/` (put it on any web server: [`hosting.md`](hosting.md)), the desktop
packages `dist/desktop/*.zip`. Nothing is signed (below); a personal build needs no key.

The GitLab mirror (`https://gitlab.com/Nostalgia_Realm/RedCat-Spookkasteel.git`) holds the same
tags and builds the same way.

In the maintainer's checkout, where this port is a folder beside the JavaScript port, the tools
take the game files and the assets from `../RCSPOOK_NEW` when they are not in this folder
(`tools/inputs.mjs`); nothing is ever written there.

## The site

```bash
npm run package
```

```bash
npm run package:check
```

See [`hosting.md`](hosting.md), "Build and check", for what must be rebuilt first after which
change, and for what is in `dist/site/`.

## The desktop packages

```bash
npm run build:desktop
```

`tools/package-desktop.mjs` builds the site from the source (its own copy, in
`tools/out/desktop/site-build/`; `dist/site/` is not touched), puts it with `electron/` and the
icons in `tools/out/desktop/stage/`, and lets electron-builder make an unpacked application for
each of six targets, which it then zips. About two minutes when the Electron of every target has
been fetched before.

| ZIP in `dist/desktop/` | Holds | Unpacked copy in `dist/desktop/unpacked/` |
|---|---|---|
| `RedCat-Spookkasteel-<version>-linux-x64.zip` | `linux-unpacked/` with `redcat-spookkasteel` | `linux-unpacked/` |
| `RedCat-Spookkasteel-<version>-linux-arm64.zip` | `linux-arm64-unpacked/` | `linux-arm64-unpacked/` |
| `RedCat-Spookkasteel-<version>-windows-x64.zip` | `win-unpacked/` with `RedCat Spookkasteel.exe` | `win-unpacked/` |
| `RedCat-Spookkasteel-<version>-windows-arm64.zip` | `win-arm64-unpacked/` | `win-arm64-unpacked/` |
| `RedCat-Spookkasteel-<version>-mac-x64.zip` | `mac/RedCat Spookkasteel.app` | `mac/` |
| `RedCat-Spookkasteel-<version>-mac-arm64.zip` | `mac-arm64/RedCat Spookkasteel.app` | `mac-arm64/` |

`SHA256SUMS.txt` in the same folder has one line per ZIP, as `sha256sum` writes and checks them:

```bash
cd dist/desktop && sha256sum --check SHA256SUMS.txt
```

Names, folder layout, product name (`RedCat Spookkasteel`), application id
(`local.redcat.spookkasteel`), executable name and icons are those of the JavaScript port's
releases (its `package.json` "build" and `PUBLISH_CURRENT_BUILD`, step 2), so a release of this
port can carry the same six files.

- **Version.** The version in `package.json`. Another one for one build: `npm run build:desktop -- --version 2.0.1`
  or `REDCAT_PACKAGE_VERSION=2.0.1`.
- **Some targets only**: `npm run build:desktop -- --only linux-x64,windows-x64`. `SHA256SUMS.txt`
  then lists every ZIP of that version that is in the folder. `--no-zip` stops after the unpacked
  folders, `--no-site` uses the site built the last time.
- **Electron and electron-builder** come from this project's `node_modules` (`npm ci`; Electron
  44.3.0, electron-builder 26.15.3, pinned in `package.json` since 2.0.3); `REDCAT_DESKTOP_TOOLS`
  names another `node_modules` folder that has both. Keep Electron the same as the JavaScript
  port's last release or newer:
  the two applications share a profile folder, and Chromium does not open a profile written by a
  newer version of itself.
- **Downloads.** The builder fetches the Electron of a target it has not built before from
  Electron's releases on GitHub into `~/.cache/electron/` (about 100 MB per target, once).
- **Windows packages on Linux**: the builder sets the icon and the version of the `.exe` with its
  own tool, which runs under Wine. Wine must be installed.
- **Nothing is signed.** As in the JavaScript port's procedure: `win.signExecutable: false`, and
  the builder skips signing a macOS bundle when it runs on Linux (`mac.notarize: false`). A Mac
  will refuse the unsigned application until its user allows it; a signed and notarized build
  needs a Mac and is not set up.
- **The ZIPs of the macOS bundles keep symbolic links** (`zip -y`): the frameworks inside the
  bundle need them.

### What is in a package

`resources/app.asar` holds `electron/` (the shell), `site/` (the site without its `.gz` copies:
`index.html`, `app/<revision>/`, `assets/`, `data/`), `assets/icons/` and a `package.json`. No
program of the original game is in it.

### How the application shows the page

`electron/main.cjs` opens one window on `redcat://game/index.html`. The scheme `redcat` is
registered as a standard, secure origin and answered by the application itself from `site/`: no
network port is opened and nothing is fetched from the network. Every answer, an error too,
carries `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`,
so the page is isolated and may share memory with its game thread, as on a web server set up
after [`hosting.md`](hosting.md).

- **Stoppen > Ja** ends the program: the page calls `window.desktop.quit()`
  (`electron/preload.cjs`; `source/menu/menu.js`, `closeGame`). In a browser the same button shows
  "Je kunt dit venster sluiten."
- **Full screen** is the page's own setting: the shell makes the window full screen when the page
  asks for it. Esc leaves full screen, as in a browser.
- **Exporteren and Importeren** in the Spelerlijst use the page's download and file input; the
  shell shows the system's file windows for them.
- A second start brings the running window forward. A link to an `https:` address opens in the
  system browser; the window itself shows nothing but the game.
- Linux: when the window stays empty, start with `--ozone-platform=x11` (the JavaScript port's
  launcher did that by itself; there is no launcher script in these packages). `REDCAT_GPU`
  chooses ANGLE's backend (default `gl`), `REDCAT_VSYNC=0` lifts the limit of the display's
  refresh rate.

### Players and saved games of the JavaScript port's desktop application

The desktop application of the JavaScript port (versions up to 1.0.8) kept its players and saves
in its Electron profile, as the storage of the page `redcat://game/index.html`:

| | JavaScript port's application | This one |
|---|---|---|
| Page address | `redcat://game/index.html` (`../RCSPOOK_NEW/electron/main.cjs`) | the same |
| Profile folder | `redcat-spookkasteel-port` in the system's folder for application data: Electron names it after the `name` of the packaged `package.json`, which has no `productName` | set by name in `electron/main.cjs` |

Same profile and same origin, so this page finds the old application's `redcat.…` keys and
`redcat-recovery-saves…` databases in its own storage and takes them over at its first start,
exactly as on the web site ([`legacy-saves.md`](legacy-saves.md)): settings, players, progress and
scores; a game saved inside a world continues at the start of that world. The old data is only
read, so the old application keeps working with it, exact place included. Without the old
application's profile on the machine (another computer, a removed profile), a file made with
**Exporteren** in the old version can be read with **Importeren** in the Spelerlijst.

Do not run the two applications at the same time: they would open the same profile.

### Checking a package

```bash
npm run desktop:check
```

`tools/desktop-check.mjs` starts `dist/desktop/unpacked/linux-unpacked/redcat-spookkasteel` under
`xvfb-run`, muted, with software WebGL and a new profile folder below `tools/out/desktop/`, and
reports: the page's origin and isolation, the headers of the shell's answers, a byte range of a
movie, world 1 starting and still drawing after twenty seconds (with a screenshot in
`tools/out/desktop/check/`), and Stoppen > Ja ending the program. It never opens the profile of an
installed game.

```bash
npm run desktop:check:wine
```

`tools/wine-check.mjs` unpacks the Windows x64 ZIP, makes a new Wine prefix for it below
`tools/out/wine-check/`, and starts the program twice (a first and a returning launch) on its own
Xvfb display with Wine's sound drivers off. It passes when screenshots before any input show the
first screen, still there after 40 seconds. It never uses `~/.wine` or another existing prefix: in
a distrobox or toolbox container, where `wine` may be a wrapper that runs the host's Wine without
the caller's environment, it runs Wine, Xvfb and `import` on the host with every variable passed
explicitly, and refuses to launch when the new prefix was not made where it should be.

The take-over, on a profile that the JavaScript port's own application wrote
(`../RCSPOOK_NEW/dist/build-1.0.8/` here) and that is filled with a constructed storage dump:

```bash
node tools/desktop-check.mjs --exe ../RCSPOOK_NEW/dist/build-1.0.8/linux-unpacked/redcat-spookkasteel --profile tools/out/desktop/profile-old --seed tests/fixtures/legacy/gen5-v1.0.8-two-players.json
```

```bash
node tools/desktop-check.mjs --profile tools/out/desktop/profile-old --legacy --no-world --no-quit
```

Only the Linux x64 package can be run on the development machine. The other five are built by
the same tool from the same files and are not run by anything here.

## The Android app

```bash
npm run package
JAVA_HOME=/path/to/jdk-21 ANDROID_HOME=$HOME/Android/Sdk npm run build:android:debug
```

`tools/build-android.mjs` puts `dist/site` into `android/` (a GeckoView shell) and runs the Gradle
wrapper (`android/gradlew`, which fetches Gradle 9.8.2 from services.gradle.org on its first run;
GeckoView comes from Mozilla's Maven repository). Public tools: a JDK 17 or newer (Eclipse
Temurin 21 is used), the Android SDK with platform 37 and build tools 36.1.0 (`sdkmanager
"platforms;android-37" "build-tools;36.1.0"`). The result is
`dist/android/<version>/RedCat-Spookkasteel-<version>-android-debug.apk`, signed with the SDK's
debug key and with an application id of its own, so it installs beside the released app. A
release build (`npm run build:android`) needs the maintainer's upload key
(`REDCAT_ANDROID_SIGNING_PROPERTIES`) and is not needed for a personal copy.
