# RedCat Spookkasteel ports

Three projects bring the same Dutch Windows game to different runtimes. Choose the codebase that implements the behavior you want to change.

| Port | Runtime and source | Contributor guide |
| --- | --- | --- |
| Recompiled web, desktop and Android edition | `RcHcGame.dat` runs as WebAssembly. This repository's `main` branch contains the recompiler, Windows host, render driver and browser frontend. Its web deployment is `/redcatspookkasteel/`. | [Guide in this checkout](../AGENTS.md) |
| Classic web, desktop and Android edition | A JavaScript/Three.js reconstruction executes the original Davi-Script programs. Its source lives on the `javascript-port` branch, with the browser edition under `/redcatspookkasteel/classic/`. | [GitHub guide](https://github.com/NostalgiaRealm/RedCat-Spookkasteel/blob/javascript-port/AGENTS.md) · [GitLab guide](https://gitlab.com/Nostalgia_Realm/RedCat-Spookkasteel/-/blob/javascript-port/AGENTS.md) |
| Nintendo DS edition | The separate DS repository contains the C engine, BlocksDS build and NitroFS converters that read assets from the classic port. | [GitHub guide](https://github.com/NostalgiaRealm/RedCat-Spookkasteel-DS/blob/main/AGENTS.md) · [GitLab guide](https://gitlab.com/Nostalgia_Realm/RedCat-Spookkasteel-DS/-/blob/main/AGENTS.md) |

The local Rebuilds workspace keeps these projects beside one another as `RCSPOOK_MAIN/`, `RCSPOOK_NEW/` and `RCSPOOK_DS/`. For a hosted checkout, [the preserved originals and analysis index](../RC_ORIGINAL_DECOMPILED/README.md) and [input resolver](../tools/inputs.mjs) identify the files used by the recompiled edition. The local workspace also contains historical release material and a website file list. Small actor, coin and shove probes belong to the classic port. Record changes and test evidence in the implementation you exercised.
