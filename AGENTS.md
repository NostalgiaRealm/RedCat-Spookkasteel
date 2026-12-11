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

## Run and check

From this checkout, use Node.js 24 and Python 3 with Capstone. `npm run recompile` names the workstation's analysis Python. On another host use that interpreter's equivalent to run `python3 -I tools/recomp/build.py --out public/game`. Start the local WebGL 2 build with:

```sh
npm run recompile
node tools/build-manifest.mjs
npm run preload
node tools/serve.mjs
```

Open `http://127.0.0.1:4221/`. The server sets the cross-origin isolation headers used by the workers. Regenerate `public/game/` and `tools/out/` from source. Treat original files and their decompilation as read-only.

Use `tools/run-headless.mjs` for a scripted world, and choose a matching check under `tools/` for the layer changed. For example, `tools/memory-check.mjs` and `tools/gpu-memory-check.mjs` address separate allocation paths. Browser checks use Playwright as described in the README. A passing headless scenario establishes that scenario's behavior. Record the world, browser and inputs actually exercised. Keep guide paths and commands current.
