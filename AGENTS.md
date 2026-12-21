# RedCat Spookkasteel — recompiled edition

This is the browser, desktop and Android edition built around the original `RcHcGame.dat`. At build time its x86 functions are translated to Wasm. At runtime the original game, Genesis3D engine and Davi-Script interpreter execute in the game worker. Browser code supplies Windows services, audio, input and rendering. The outer player and main menus draw on the classic port. For the other implementations, see the [Spookkasteel port index](docs/ports.md).

Read [the developer guide](docs/LLM_GUIDE.md) for the address map, save format and working instructions, [PLAN.md](PLAN.md) for implementation and verification status, and [the README](README.md) for build, controls and observed limitations.

| Change or question | Start here |
| --- | --- |
| Native function, hook or Wasm translation | [docs/recompiler.md](docs/recompiler.md), [tools/recomp/build.py](tools/recomp/build.py), and the exports in `RC_ORIGINAL_DECOMPILED/decompiled/`. Match the original address to the implementation and record its contract. |
| Windows service, frame loop, save snapshot or driver call | [source/host/runtime.js](source/host/runtime.js) creates the instance. `machine.js`, `mainloop.js`, `snapshot.js` and `gdriver.js` in the same folder cover memory, frames, saves and graphics-driver calls. |
| Browser input, graphics, menu or persistence | [source/web/main.js](source/web/main.js) opens the page, [source/web/worker.js](source/web/worker.js) runs the game and [source/render/webgl.js](source/render/webgl.js) renders the scene. The outer menus live in [source/menu/](source/menu/) and [docs/menu.md](docs/menu.md) explains them. `source/web/persist.js` handles browser persistence. |
| Inputs and compatibility | [tools/inputs.mjs](tools/inputs.mjs) resolves originals, Ghidra exports and menu assets locally or from the neighboring classic project. [Legacy saves](docs/legacy-saves.md) explains how the browser carries classic progress forward. |
| Distribution | [docs/building.md](docs/building.md) and [docs/hosting.md](docs/hosting.md). `electron/` and `android/` host the packaged site. |

## Public source builds and independent hosting

For each release, verify a fresh clone of the public GitHub tag can build a playable browser export and personal Windows, Linux and macOS packages using its documented public inputs. Keep the GitLab mirror equivalent. Include the required runtime assets, dependency locks, packaging configuration and restoration steps. Check large inputs by hash. Document any missing public inputs or unverified platforms. Keep personal packaging independent of maintainer credentials, signing and upload steps.

Document how to serve the complete browser export on a separate website. Record the output directory, base path and required MIME types, HTTPS, ranges, headers and cache settings. Test the export from a separate origin with a clean profile through a real gameplay action with sound and save/reopen where supported. Verify the same files are served without depending on the maintainer’s site or original CD. Link the build commands, hosting steps and evidence from README.md and the release notes. [Shared porting rule](/home/rick/Documents/Work/Ports/preferences/source-builds-and-self-hosting.md)

## Standing rules for port changes

Fix every bug you find in the port, including defects inherited from the original game. Correct behavior takes priority over reproducing a native bug. Cover visual glitches, audio, video and synchronization problems, input, gameplay, saves, crashes, deadlocks and softlocks. Preserve intended mechanics and keep the original files unchanged.

Record every difference you find between the original and the port in the parity report, even outside planned tests. Describe both behaviors, the affected edition and platform, the player impact and the reason if known. Include intentional changes, additions, omissions, fixes to original bugs and unresolved discrepancies. Link existing evidence, flag uncertain comparisons and update the status after fixes and retests. For each bug, include reproduction steps, the intended outcome and the verified fix. Add a regression check and replay the failing path through the next milestone, including save and reload where applicable. Verify that play can continue. Keep unresolved defects open even when the original has the same problem.

### Testing scope

Follow [the shared testing rule](/home/rick/Documents/Work/Ports/preferences/functional-parity.md) (2026-12-20). Full functional parity testing (every world, difficulty, ending and branch) is not required and not offered by default; Rick asks for deeper testing when he wants it. A change or release is done when these pass and no crash, hang, softlock or progression blocker is open:

- Shared layers: the project's checks under `tools/` for loading, rendering, sound, input, save states and settings.
- Representative level: world 1 (Forest) in Avontuur from a new Normal game to the mirror into world 2, with one death and retry, an F5 save, exit and relaunch with progress and settings kept.
- Smoke: worlds 2–5 entered briefly (`--world N`, Snelspel or a save state): load, render, sound and input without a crash.
- Configurations: Playwright Chromium, Firefox and WebKit; Android Chrome (touch targets, both orientations, resize during play, input alignment); the Electron packages and Android app launching to a visible first screen (Windows in a fresh Wine prefix, see `wine-startup.md` next to the shared rule); fullscreen and resize; the cogwheel at representative scale stops and each MSAA level.
- Website releases: the upgrade and request-limit checks below. Heap headroom at the heaviest transition and the slow Android CPU check on a representative world (`tools/memory-check.mjs`, `tools/gpu-memory-check.mjs`).

### In-game settings for 3D play

- Put all applicable gameplay and graphics settings added by the port in one in-game cogwheel menu. Press **F9** to hide or show the cogwheel once per press. Ignore key repeat and consume the key so gameplay gets no stray action. A hidden cogwheel must stop intercepting input. Let players open settings and restore the cogwheel with touch or a controller without a keyboard.
- Offer Auto/native and preset rendering resolutions, a **0.25× to 5× render-scale slider in 0.25× steps** (20 stops including 0.75×), and independent **MSAA Off, 2×, 4× and 8×**. At the default 1×, use the viewport size times device pixel ratio for Auto, or the selected preset at the current aspect ratio. Scale both internal 3D dimensions. Render above native and downsample to the viewport while keeping the HUD, text and input coordinates aligned.
- Apply and remember choices without losing progress. Show the effective resolution, scale and sample count. Explain unsupported combinations and keep a working configuration if allocation fails. Test a representative set of scale stops (for example 0.25×, 1×, 2× and 5×), each MSAA level, F9 visibility, touch and controller access, live resize, rotation, fullscreen and relaunch.

### Website upgrades for returning players and open tabs

Before publication, rehearse the upgrade from the previous release on the same HTTPS origin and release URLs ([website-updates.md](/home/rick/Documents/Work/Ports/preferences/website-updates.md)) and run the local request-limit test ([web-host-request-limits.md](/home/rick/Documents/Work/Ports/preferences/web-host-request-limits.md)). Simulate an update locally for a first release. Use separate disposable persistent browser profiles with real HTTP and disk caching. Protect real saves. Test three paths on staging and again across the authorized live switch. Prepare the returning profiles and open tabs before switching. Keep local-only tasks on staging.

1. Launch the new build in a clean profile as a control.
2. Play the old build, create a guest where supported, change settings, earn progress and save. Partially cache media through gameplay. Close the browser before the switch and reopen the same profile and URL afterwards.
3. Repeat the setup in another profile. Leave the old tab and its workers running through the switch. Continue without reloading. Clearing or disabling caches, injecting saves or mocking responses alone cannot prove an upgrade.

Enter previously unvisited content, read new ranges of partially cached archives where applicable, play media, advance, save, exit and restart on the new version. Verify settings and progress. Leave Avontuur open and cross into a new world with the old worker. Check scripted events, audio, F5 saves, autosaves and restoration after relaunch.

In staging, change validators on byte-identical media. Record `Range`, `If-Range`, `ETag`, `Last-Modified`, status, `Content-Range` and actual transferred bytes. Verify exact `206` ranges and lengths on range hosts. Handle legitimate full `200` responses safely without mixing versions. Fail stale or mixed code or media, worker crashes, stalls, lost state and unnecessary full downloads even when play continues.

Use versioned URLs or equivalent and retain assets needed by old tabs. Preserve validators only for verified byte-identical media on independent staging copies when needed. Never reuse validators for changed bytes. Record reproducible per-version evidence, gaps, fixes and retests in `docs/functional-parity.md`. Distinguish staged results from live verification.

## Run and check

From this checkout, use Node.js 24 with `npm ci`, and Python 3 with Capstone. `npm run recompile` (`tools/recompile.mjs`) takes `RC_PYTHON`, this folder's `.venv` (`pip install -r tools/recomp/requirements.txt`) or the workstation's analysis Python. A fresh clone builds as `docs/building.md` describes. Start the local WebGL 2 build with:

```sh
npm run recompile
node tools/build-manifest.mjs
npm run preload
node tools/serve.mjs
```

Open `http://127.0.0.1:4221/`. The server sets the cross-origin isolation headers used by the workers. Regenerate `public/game/` and `tools/out/` from source. Treat original files and their decompilation as read-only.

Use `tools/run-headless.mjs` for a scripted world, and choose a matching check under `tools/` for the layer changed. For example, `tools/memory-check.mjs` and `tools/gpu-memory-check.mjs` address separate allocation paths. Browser checks use Playwright as described in the README. A passing headless scenario establishes that scenario's behavior. Record the world, browser and inputs actually exercised. Keep guide paths and commands current.
