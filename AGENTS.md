# RedCat Spookkasteel — classic JavaScript edition

This is the Three.js/WebGL 2 reconstruction, served under `/redcatspookkasteel/classic/` and also packaged in Electron and Android wrappers. The JavaScript engine consumes the original game's imported maps, actors, textures, models and Dutch audio. A local VM executes the original Davi-Script programs that drive puzzles and level events. The original-game comparison in this project uses the June 2001 Windows 98 patch. The [Spookkasteel port index](https://github.com/NostalgiaRealm/RedCat-Spookkasteel/blob/main/docs/ports.md) points to the Wasm and DS editions.

Start with [LOCAL_LLM_INSTRUCTIONS](LOCAL_LLM_INSTRUCTIONS). It records the owner's focused-test and build policy, the retained project evidence under `temp_work/`, and the read-only status of original installs and the website snapshot. [README.md](README.md) introduces the game. [docs/native-parity-audit.md](docs/native-parity-audit.md) records evidence and outstanding behavioral differences.

| Change or question | Start here |
| --- | --- |
| Gameplay, scene updates and scripts | [source/main.js](source/main.js) starts the engine. [source/world.js](source/world.js) handles the world and [source/davi-vm.js](source/davi-vm.js) executes scripts. Other modules are grouped by gameplay feature in `source/`. |
| Rendering or display settings | [source/msaa-renderer.js](source/msaa-renderer.js), [source/render-quality.js](source/render-quality.js) and [docs/msaa-rendering.md](docs/msaa-rendering.md). |
| Assets or original behavior | `assets/` and `data/` are the runtime inputs. [docs/asset-formats.md](docs/asset-formats.md) and [the original decompilation](RC_ORIGINAL_DECOMPILED/README.md) describe their formats and the comparison corpus. |
| Page, wrappers and distribution | `index.html` loads the generated `src/game.bundle.js` and CSS in `src/`. [source/README.md](source/README.md) explains the edit and bundle path. `electron/`, `android/`, [docs/building.md](docs/building.md) and [ANDROID.md](ANDROID.md) cover packaging. |

## Running and checking a change

Use Node.js 22.12+ and `npm ci` in a fresh checkout. When the task calls for running the game, `npm run serve` refreshes the browser bundle and opens a server at `http://127.0.0.1:4173/`. `npm start` starts the Electron build. Imported assets must already be present, or prepared as the build guide describes.

Edit the JavaScript in `source/`. Run `npm run web:refresh` to regenerate the bundle, source map and cache revision. `dist/` contains packaged outputs. Choose checks in [package.json](package.json) for the behavior touched, for example `npm run test:audio` or `npm run test:doors`. The `RC_ACTOR_TEST/`, `RC_COIN_TEST/` and `RC_SHOVE_TEST/` directories are small diagnostic projects for particular mechanics. Record results for the tested scene and platform. Update this guide when the project workflow changes.
