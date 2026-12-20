# RedCat Spookkasteel — classic JavaScript edition

This is the Three.js/WebGL 2 reconstruction, served under `/redcatspookkasteel/classic/` and also packaged in Electron and Android wrappers. The JavaScript engine consumes the original game's imported maps, actors, textures, models and Dutch audio. A local VM executes the original Davi-Script programs that drive puzzles and level events. The original-game comparison in this project uses the June 2001 Windows 98 patch. The [Spookkasteel port index](https://github.com/NostalgiaRealm/RedCat-Spookkasteel/blob/main/docs/ports.md) points to the Wasm and DS editions.

Start with [LOCAL_LLM_INSTRUCTIONS](LOCAL_LLM_INSTRUCTIONS). It records the owner's focused-test and build policy, the retained project evidence under `temp_work/`, and the read-only status of original installs and the website snapshot. [README.md](README.md) introduces the game. [docs/native-parity-audit.md](docs/native-parity-audit.md) records evidence and outstanding behavioral differences.

| Change or question | Start here |
| --- | --- |
| Gameplay, scene updates and scripts | [source/main.js](source/main.js) starts the engine. [source/world.js](source/world.js) handles the world and [source/davi-vm.js](source/davi-vm.js) executes scripts. Other modules are grouped by gameplay feature in `source/`. |
| Rendering or display settings | [source/msaa-renderer.js](source/msaa-renderer.js), [source/render-quality.js](source/render-quality.js) and [docs/msaa-rendering.md](docs/msaa-rendering.md). |
| Assets or original behavior | `assets/` and `data/` are the runtime inputs. [docs/asset-formats.md](docs/asset-formats.md) and [the original decompilation](RC_ORIGINAL_DECOMPILED/README.md) describe their formats and the comparison corpus. |
| Page, wrappers and distribution | `index.html` loads the generated `src/game.bundle.js` and CSS in `src/`. [source/README.md](source/README.md) explains the edit and bundle path. `electron/`, `android/`, [docs/building.md](docs/building.md) and [ANDROID.md](ANDROID.md) cover packaging. |

## Public source builds and independent hosting

For each release, verify a fresh clone of the public GitHub tag can build a playable browser export and personal Windows, Linux and macOS packages using its documented public inputs. Keep the GitLab mirror equivalent. Include the required runtime assets, dependency locks, packaging configuration and restoration steps. Check large inputs by hash. Document any missing public inputs or unverified platforms. Keep personal packaging independent of maintainer credentials, signing and upload steps.

Document how to serve the complete browser export on a separate website. Record the output directory, base path and required MIME types, HTTPS, ranges, headers and cache settings. Test the export from a separate origin with a clean profile through a real gameplay action with sound and save/reopen where supported. Verify the same files are served without depending on the maintainer’s site or original CD. Link the build commands, hosting steps and evidence from README.md and the release notes. [Shared porting rule](/home/rick/Documents/Work/Ports/preferences/source-builds-and-self-hosting.md)

## Standing rules for port changes

Fix every bug you find in the port, including defects inherited from the original game. Correct behavior takes priority over reproducing a native bug. Cover visual glitches, audio, video and synchronization problems, input, gameplay, saves, crashes, deadlocks and softlocks. Preserve intended mechanics and keep the original files unchanged.

Record every difference you find between the original and the port in the parity report, even outside planned tests. Describe both behaviors, the affected edition and platform, the player impact and the reason if known. Include intentional changes, additions, omissions, fixes to original bugs and unresolved discrepancies. Link existing evidence, flag uncertain comparisons and update the status after fixes and retests. For each bug, include reproduction steps, the intended outcome and the verified fix. Add a regression check and replay the failing path through the next milestone, including save and reload where applicable. Verify that play can continue. Keep unresolved defects open even when the original has the same problem.

### Testing scope

Follow [the shared testing rule](/home/rick/Documents/Work/Ports/preferences/functional-parity.md) (2026-12-20). Full functional parity testing (every level, difficulty, ending and secret route) is not required and not offered by default; Rick asks for deeper testing when he wants it. A change or release is done when these pass and no crash, hang, softlock or progression blocker is open:

- Shared layers: the focused checks in [package.json](package.json) for loading, rendering, audio, input, saves and settings.
- Representative level: Forest from a new Normal adventure to its mirror exit, with one death and retry, a save, exit and relaunch with progress and settings kept.
- Smoke: Castle, Graveyard, Caves and Tower entered briefly (chapter unlock cheat or a save): load, render, sound and input without a crash.
- Configurations: Playwright Chromium, Firefox and WebKit; Android Chrome (touch targets, both orientations, resize during play, input alignment); the Electron packages and Android APK launching to a visible first screen (Windows in a fresh Wine prefix, see `wine-startup.md` next to the shared rule); fullscreen and resize; the cogwheel at representative scale stops and each MSAA level.
- Website releases: the upgrade and request-limit checks below. Heap headroom at the heaviest transition and the slow Android CPU check on a representative level.

### In-game settings for 3D play

- Put all applicable gameplay and graphics settings added by the port in one in-game cogwheel menu. Press **F9** to hide or show the cogwheel once per press. Ignore key repeat and consume the key so gameplay gets no stray action. A hidden cogwheel must stop intercepting input. Let players open settings and restore the cogwheel with touch or a controller without a keyboard.
- Offer Auto/native and preset rendering resolutions, a **0.25× to 5× render-scale slider in 0.25× steps** (20 stops including 0.75×), and independent **MSAA Off, 2×, 4× and 8×**. At the default 1×, use the viewport size times device pixel ratio for Auto, or the selected preset at the current aspect ratio. Scale both internal 3D dimensions. Render above native and downsample to the viewport while keeping the HUD, text and input coordinates aligned.
- Apply and remember choices without losing progress. Show the effective resolution, scale and sample count. Explain unsupported combinations and keep a working configuration if allocation fails. Test a representative set of scale stops (for example 0.25×, 1×, 2× and 5×), each MSAA level, F9 visibility, touch and controller access, live resize, rotation, fullscreen and relaunch.

### Website upgrades for returning players and open tabs

Before publication, rehearse the upgrade from the previous release on the same HTTPS origin and release URLs ([website-updates.md](/home/rick/Documents/Work/Ports/preferences/website-updates.md)) and run the local request-limit test ([web-host-request-limits.md](/home/rick/Documents/Work/Ports/preferences/web-host-request-limits.md)). Simulate an update locally for a first release. Use separate disposable persistent browser profiles with real HTTP and disk caching. Protect real saves. Test three paths on staging and again across the authorized live switch. Prepare the returning profiles and open tabs before switching. Keep local-only tasks on staging.

1. Launch the new build in a clean profile as a control.
2. Play the old build, create a guest where supported, change settings, earn progress and save. Partially cache media through gameplay. Close the browser before the switch and reopen the same profile and URL afterwards.
3. Repeat the setup in another profile. Leave the old tab and its workers running through the switch. Continue without reloading. Clearing or disabling caches, injecting saves or mocking responses alone cannot prove an upgrade.

Enter previously unvisited content, read new ranges of partially cached archives where applicable, play media, advance, save, exit and restart on the new version. Verify settings and progress. Use the Classic website path. Cross a world boundary and play a scripted scene. Verify the earned progress after saving and reopening the Classic game.

In staging, change validators on byte-identical media. Record `Range`, `If-Range`, `ETag`, `Last-Modified`, status, `Content-Range` and actual transferred bytes. Verify exact `206` ranges and lengths on range hosts. Handle legitimate full `200` responses safely without mixing versions. Fail stale or mixed code or media, worker crashes, stalls, lost state and unnecessary full downloads even when play continues.

Use versioned URLs or equivalent and retain assets needed by old tabs. Preserve validators only for verified byte-identical media on independent staging copies when needed. Never reuse validators for changed bytes. Record reproducible per-version evidence, gaps, fixes and retests in `docs/functional-parity.md`. Distinguish staged results from live verification.

## Running and checking a change

Use Node.js 22.12+ and `npm ci` in a fresh checkout. When the task calls for running the game, `npm run serve` refreshes the browser bundle and opens a server at `http://127.0.0.1:4173/`. `npm start` starts the Electron build. Imported assets must already be present, or prepared as the build guide describes.

Edit the JavaScript in `source/`. Run `npm run web:refresh` to regenerate the bundle, source map and cache revision. `dist/` contains packaged outputs. Choose checks in [package.json](package.json) for the behavior touched, for example `npm run test:audio` or `npm run test:doors`. The `RC_ACTOR_TEST/`, `RC_COIN_TEST/` and `RC_SHOVE_TEST/` directories are small diagnostic projects for particular mechanics. Record results for the tested scene and platform. Update this guide when the project workflow changes.
