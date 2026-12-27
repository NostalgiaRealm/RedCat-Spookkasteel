# Functional parity, bugs and release evidence

What this port does differently from the original game, which bugs were found and fixed, what is
still open, and the evidence each release was checked with. The testing scope follows the shared
rule of 2026-12-20 (`/home/rick/Documents/Work/Ports/preferences/functional-parity.md`): the
port's own checks of the shared layers, one representative level played for real, a smoke test of
the other worlds, the configurations, and for a website release the upgrade and request-limit
checks. **Full functional parity was never tested**: not every world, difficulty, ending or secret
route was played through.

Where the rest is:

| What | Where |
|---|---|
| Every intentional difference (additions, adaptations, omissions) | [`intentional-differences.md`](intentional-differences.md) |
| Faults of the original and how the port fixes them, with evidence | [`research/original-fixes.md`](research/original-fixes.md) (`source/host/fixes.js`, one flag each) |
| Open gaps and what was never verified, by milestone | [`../PLAN.md`](../PLAN.md), "Not verified" and "Known gaps" |
| Hosting, request counts, a host with a request limit | [`hosting.md`](hosting.md) |
| The edition compared against | `RcHcGame.dat` of the Dutch release with the June 2001 Windows 98 patch (`RC_ORIGINAL_DECOMPILED/README.md`) |

## 2.0.5 (2026-12-25)

Two small corrections of 2.0.4.

| What | 2.0.4 | 2.0.5 |
| --- | --- | --- |
| Castle, the two potions of the throne room's aisles hover lower than all others | a potion hovers 18 above its floor; these two hovered 1 above theirs. In sight and taken as usual | at the same height as the others (`reachPotions`: 113 instead of 96) |
| A loud horn at a locked door (`ErrorSound.wav`) | heard at the doors to Max (Castle, Caves) and the Castle's mirror door, which 2.0.4 locks. The original has it too, at the Caves' doors to the Tower while Max lives | never heard, in any world (`errorSound`). The doors stay locked |

The 96 came from a RedCat who had been put inside the platform. He stands 54.2 above a floor (8.2 on -46 at the start of the
Castle, 118.2 on the hall's 64), and 167.2 on the platform, so its top is 113, as in the level's own geometry. `fixes-check.mjs`
now also requires RedCat to stand on top. Checked with keys only on both sides, with the two aisle doors opened by the command
their buttons give: over the pit, up the ramp, over the gap, to the potion. Original: 0 potions. Now: 1 on each side. The deck
of the Graveyard's drawbridge (528) was measured the same way and is right.

The horn: a player reported it, and the owner remembers it from the original. Reproduced with the flag off in all five worlds (six
doors, `fixes-check.mjs --only errorSound`). With it on, nothing of it reaches the sound output: not when the door is used,
not after a skipped scene, not from a restored save state. The game itself plays it
as often as before. Chromium, at the Castle's door to Max: the page's mixer has `ERRORSOUND.WAV` with the flag off and never with it
on, with the other sounds there in both. Where the horn comes from: `research/original-fixes.md` 12.

### Checks (2026-12-24)

Only what belongs to the two changes was run, on the code that was released. The round of 2.0.4 below was not repeated.

| Check | Result |
| --- | --- |
| `fixes-check --only errorSound` | 3 of 3. Six doors: the two to Max and one to the Tower (Caves), and one each in the Forest, the Graveyard and the Tower, which the test locked itself |
| `fixes-check --only potionGates,castleExit,cavesExit` | 5 of 5: the doors still lock and open as in 2.0.4 |
| `fixes-check --only reachPotions,doorSound,musicContinuity` | 9 of 9 |
| `savestate-check --only node` | 50 of 50 |
| Chromium, the Castle's door to Max | horn in the mixer with the flag off, absent with it on |

**Not run for 2.0.5:** Firefox, WebKit, a start of the desktop and Android packages, and the website upgrade with a returning
player or an open tab. The way the site is updated is the one of 2.0.4.

### Website and release files (2026-12-25)

- **Website, 00:11:** https://games.nostalgiarealm.com/redcatspookkasteel/ went from `3138caa741d5` (2.0.4) to `7c666fdac02a`
  (2.0.5) through `tools/deploy-site.sh`: 24 files sent, the page last. Its closing `site-check` of every public file passed, the
  Classic version included. `app/3138caa741d5/` stays on the server for tabs that are still open.
- **Packages:** the six desktop zips, the APK and the AAB all hold `7c666fdac02a`. They were not started.
- **GitHub and GitLab:** nine files each. Sizes and SHA-256 in both hosts' own listings are those of the local files (nothing was
  downloaded again). Tag `v2.0.5` is the same commit on both (`e1d8b0ede`).

## 2.0.4 (2026-12-24)

A player's list of 2026-12-24: ten things that the original has too, all changed as proposed.
What the original does, what the port does now and the evidence per item: `research/original-fixes.md` 1 and 12.

| Item | Player impact in the original and in 2.0.3 | Status |
|---|---|---|
| Graveyard maze shut after it was finished | a potion out of reach until the world is restarted; the fix of 2.0 covered only an unfinished maze | fixed (`mazeReset`) |
| Castle, last two potions under the platforms | not visible | fixed (`reachPotions`) |
| Graveyard, potion in the depth under the drawbridge | hard or impossible to get | fixed (`reachPotions`) |
| Camera shots in the Caves and the Graveyard | could not be skipped | fixed (`shotSkip`) |
| Tower rooms, fight music, potion gates, Castle and Caves exit doors | not faults as such | changed on purpose |
| Enemy totals on the results screen | Caves 42 and Tower 11; the levels hold 43 and 16, counted at run time | fixed (`enemyTotals`) |
| "55 enemies" in the Graveyard | the results screen says 59 in the original too, and there are 59 | not reproduced, origin of the 55 unknown |
| Enemies that cannot be reached or beaten | none found: all 162 beaten with RedCat's own shots from places he can get to; some are easy to miss (hidden, or behind a door that shuts for good) | same as the original, nothing changed; [`research/enemies.md`](research/enemies.md) |
| Touching an enemy that has not noticed RedCat yet | the game ends with an error; seldom, found while counting | fixed (`enemyTouch`) |
| The replaced fight music kept its sound channels until the next world | none heard; about 3 MB more memory at the peak (2.0.4 candidate only, found by `memory-check`) | fixed before release: they are let go at once |

### Enemy count and reach (2026-12-24)

Full account with all 162 enemies: [`research/enemies.md`](research/enemies.md). There each claim is marked confirmed, inferred or unresolved.

| World | In the level files, in the running level and in the kill counter | Original's results screen | Reached from the start | Reached another way |
|---|---|---|---|---|
| Forest | 4 | 4 | 1 | 3 from the save point |
| Castle | 40 | 40 | 36 | 3 behind `secretdoor04`, 1 behind `secretdoor02` |
| Graveyard | 59 | 59 | 28 | 27 from the save point, 4 from the ferries |
| Caves | 43 | 42 | 20 | 13 in Water, 7 in Air, 3 over Fire's bridges |
| Tower | 16 | 11 | 10 | 5 through the teleporters, Grizella |

- **Count:** three independent counts agree for all 162, on every difficulty. In 150 s of standing still nothing disappears or counts by itself.
- **Beaten:** all 162 with RedCat's own shots, bosses included, from places he can get to. The test put him there and kept him alive.
- **Reach:** mapped with the game's own collision and a normal jump. Lifts, ferries, wind and water rest on the JavaScript port's earned campaign, which used ordinary keys.
- **Easy to miss, as in the original:**
  - Forest: `plant_1`.
  - Castle: 3 knights and `spider02` behind secret doors that open when walked into.
  - Graveyard: `frogzom1` to `frogzom3` (come out when RedCat passes), `frogzom4` (hidden switch `easterknop1_tr`) and the chain `zombie5` → `ghost1` → `ghost2` → `zombie6`. All must be beaten before Brutus' door shuts.
  - Tower: the 5 bats and 5 guards at the bottom. The teleporters only lead up.

### Testing round (2026-12-24, site `3138caa741d5`)

| Check | Result |
|---|---|
| `npm run play:forest` (Node runner, keys only, Normal) | 128 steps, one death and retry, 15 potions, score 610, mirror 1, on into world 2; 765 s of game time, no error |
| `fixes-check` | 77 of 77 |
| `skip-check` (all cases) | 183 of 183 |
| `savestate-check --only node` | 50 of 50; README pair `e2c2bcda` (fixes on), `83b18d29` (fixes off) |
| `input-check --only node`, `--only touch` | 26 of 26, 20 of 20 |
| `memory-check` | 9 of 9 after the fix above (8 of 9 before it): peak 67.9 MB, 91.0 MB of address space left at the witch, 0.6 to 1.5 MB growth per world change |
| `menu-check`, `--only stopnested` | 134 of 134, 4 of 4 |
| `cogwheel-check`, `render-check --only lostpaused` | 20 of 20, 6 of 6 |
| `screens-check` (overlaps of controls, title and game text, all shapes) | 398 of 398 |
| `rate-limit-check --limit 10/10` (local server) | 22 of 22: nothing breaks at 10 requests per 10 s with 429 or 503; world 1 from an empty cache is playable after 26 to 34 s, world 2 after 15 to 21 s; when the server refuses everything and comes back, "Opnieuw proberen" goes on |
| `package-check` on `dist/site` | 62 of 62 |
| `phone-check` | 25 of 25 |
| `save-hitch-check --only phone` (page thread four times slower) | 6 of 6: the game thread stood still for a median of 8.8 ms per state (worst 14.7), the tick was at most 24.3 ms late |

`menu-check`, `cogwheel-check`, `render-check` and `input-check --only touch` started before the sound-channel fix went in. That fix changes only when the replaced fight music's channels are let go.

#### Smoke test of the other worlds

`tools/worlds-check.mjs`, Castle, Graveyard, Caves and Tower, each in a new profile: in control, picture drawn, sound heard, Up moves RedCat (speed 156.8), no error, every file from the same origin.

| Browser | Result |
|---|---|
| Chromium (Playwright) | 24 of 24 |
| Firefox (Playwright) | 24 of 24 |
| WebKit (Playwright, Linux; not Safari) | 24 of 24, Caves included. In one earlier run the web process died in the Graveyard and the check hung: the known crash of this engine build (PLAN.md milestone 31) |

**The check was too lenient and is stricter now.** It accepted the moment of control just before an opening scene, and a speed above 20. The Castle in Chromium and the Graveyard in Firefox passed with speed 32 that way. It now wants control twice, two seconds apart and without a scene, and a speed above 100. All results above are from the stricter check.

#### Desktop and Android packages

| Check | Result |
|---|---|
| `package-desktop` (six zips, Wine for the icon in its own prefix) | built, checksums verified |
| `desktop-check` (Linux x64) | 15 of 15: world 1 draws (34 → 656 frames in 20 s), Stoppen → Ja exits 0 |
| `desktop:check:wine` (Windows x64 zip, new prefix, sound drivers off) | first screen seen 12 s after a cold and a second launch, still shown at 40 s |
| `build-android` | signed APK and AAB (versionCode 24), plus the x86_64 debug APK |
| `android-check` on the `RedCat_Phone` emulator (Android 15, GeckoView 160) | world 1 at 60 fps, cross-origin isolated, WebGL 2 in the worker, touch controls shown, PSS 642 MB |
| Same emulator, by hand through adb | the stick follows the finger; turned to landscape during play: HUD and touch buttons in place, play went on |

#### Not tested

- A world played from start to finish with every enemy beaten in one go.
- The Castle, Graveyard, Caves and Tower played through with these changes.
- How hard the fights are.
- Real Safari, macOS, Windows on real hardware, the arm64 packages beyond their build, a real Android phone.

### Website upgrade from 2.0.3

**Staged rehearsal, 2026-12-24** (`tools/rehearse-upgrade.sh`, set-up as described under 2.0.3). Evidence in `tools/out/upgrade/run204/`.

| | |
|---|---|
| Versions | 2.0.3 (`a5ec529c806a`, a copy of the live folder; the server was only read) to 2.0.4 (`3138caa741d5`) |
| Switch | 32 new files, 0 changed; no old file's size or time changed |
| Result | 27 of 27: the returning player keeps player, settings, score and saved place; the tab left open plays on with the old build's files into a world it had not loaded; a clean profile starts |
| Requests | 180 in all, 49 ranges, all answered `206`; no movie fetched whole, no error answer |

**`upgrade-check` was too lenient too:** it accepted the moment of control before the Forest's opening scene (speed 32).
In the rehearsal that touched two steps: the open tab's first start on 2.0.3, and the new profile on 2.0.4. The open tab
walked at 156.8 after the switch. The check is now as strict as `worlds-check`, and the new profile was repeated on the live site.

### Live switch to 2.0.4 (2026-12-24, 21:02 to 21:05)

Live verification, separate from the rehearsal. https://games.nostalgiarealm.com/redcatspookkasteel/ went from
`a5ec529c806a` (2.0.3) to `3138caa741d5` (2.0.4) through `tools/deploy-site.sh`. The returning profile and the open tab
were prepared on 2.0.3 before the switch. Evidence: `tools/out/upgrade/live204/` (not committed).

**Results: 24 of 24 passed.** Three starts in it had the lenient pass (speed 32): two on 2.0.3 before the switch, and the
open tab's Graveyard. The new profile had it as well and was repeated with the stricter check.
- *Deploy:* 32 files sent, the page last. `app/a5ec529c806a/` stays on the server for open tabs.
- *Open tab:* it stayed on 2.0.3, walked on (156.8) and saved with F5. The Graveyard, new to this profile, loaded from the
  old build's files. A reload brought 2.0.4 with the player kept.
- *Returning profile:* player, settings and saved place kept. The 2.0.3 save state continued with its score and potions
  (156.8), F5 worked, all kept after closing and reopening. The Caves loaded from the new packs (156.8).
- *New profile, stricter check:* the Forest's scene skipped, walking at 156.8, sound, packs and F5: 3 of 3.
- *site-check:* all passed, the Classic version included.

### Release files (2026-12-24)

- GitHub and GitLab: nine files each, downloaded again from both. All eight packages match `SHA256SUMS.txt`.
- A fresh clone of the public tag `v2.0.4` with the documented commands gives the same `dist/site` file for file (all but
  `build.json`, which holds the build time) and builds all six desktop zips. The Android build was not repeated from the clone.

## 2.0.3 (released 2026-12-21)

### Changes the player sees

| Change | Original | Port before | Port now | Evidence |
|---|---|---|---|---|
| Downloads survive a host with a request limit | reads from disk | a refused file (HTTP 429/503) could end the game | one gate for all downloads, waits (`Retry-After`, else 1 to 30 s), a line for the player, "Opnieuw proberen" when the server keeps refusing; files in world packs | `tools/rate-limit-check.mjs`, below |
| Render scale | (none) | 0.25× to 2× | 0.25× to 5× in steps of 0.25; the settings page says what is drawn now | `tools/cogwheel-check.mjs` |
| F9 | in the original one of its debug keys (immortality; `intentional-differences.md`, Cheats) | loaded the saved place | hides and shows the gear; F8 loads the saved place; a held finger in the top right corner and R3 bring the gear back | `tools/cogwheel-check.mjs`, `tools/savestate-check.mjs` |
| Auto-quality after a settings change | (none) | could lower a scale the player had just chosen while frames of the old size still drained | waits eight seconds after such a change | `tools/cogwheel-check.mjs` (0.5× kept after 5× with MSAA) |

### Bugs fixed

1. **"Spel stoppen" inside the game's own Esc menu, pause or retry screen did nothing.**
   - *Reproduce (2.0.2):* in a game, press Esc (or P), open the gear, Spel stoppen. The line "Het
     spel wordt opgeslagen en gestopt…" stays and the game runs on behind it (seen 2026-11-14 in
     headless Chromium and Playwright's WebKit).
   - *Intended:* back to the menu; progress kept.
   - *Cause:* the game's own loops do not take the window's close request (what the original does
     with one there was not looked up; on Windows the request is the title bar's close button).
   - *Fix:* `game.stop()` (`source/web/game.js`) ends such a game from the page after one second, in
     the same way as the game's own end: its player file is already stored (every write is), no
     state can be taken inside those loops, so the last stored state stays unless the file has moved
     past it. A game in its main loop ends as before; any game after 15 s.
   - *Check:* `node tools/menu-check.mjs --only stopnested` (Chromium, 2026-12-21): world 1, Esc held
     (the game's menu, `scene().nested`), gear, Spel stoppen: menu back after 5.2 s, ended by the page; the
     same from P (its pause): 5.2 s. No error on the page. (The same section with a plain key press never
     reached the nested loop: the game reads the keys' state.)
2. **A WebGL context lost and given back under a paused game left the canvas black** until the game
   went on.
   - *Fix:* the paused game thread lets one pass through when the context comes back
     (`checkPause` in `source/web/worker.js`), after starting the renderer anew, and waits again.
   - *Check:* `node tools/render-check.mjs --only lostpaused` now demands the picture while paused
     and no further pass: all passed (Chromium, 2026-12-21).
3. **DirectSound buffer objects were never given back** (16 bytes of the host's low area each,
   about 42 per world load; 20,000 in all before "low area full").
   - *Fix:* released objects are reused (`machine.js` `releaseObject`); part of a save state.
   - *Check:* low area flat from world 2 on (529,504 bytes after worlds 2 and 3,
     `tools/memory-plugin.mjs`); save and restore still agree (README pair, now `3cf0acad` /
     `83b18d29`, before `8f54e89b` / `307574ef`). `savestate-check --only node` 50 of 50, `fixes-check`
     56 of 56 (2026-12-21).
4. **A file read again after it was let go fetched its whole world pack every time** (2.0.3 candidate only,
   never released).
   - *Reproduce:* `node tools/phone-check.mjs`, files part. The Forest's level file was read at passes 100, 900,
     910 and 1500. At 1500 it had been let go again and was fetched again.
   - *Intended:* a file read again after it was let go is kept from then on, so the wait comes once (as in 2.0.2).
   - *Cause:* with the packs, a file is taken back out of its pack, and only a later pack's files were marked to
     keep. The rule `keep = dropped` was applied only to a file fetched by itself.
   - *Fix:* `source/web/worker.js` also keeps the file that was asked for when it had been let go before.
   - *Check:* `phone-check` passed 25 of 25 (2026-12-21 17:19). The pass-1500 read fetched nothing and the file stayed held.
5. **The Graveyard wall-strip check failed** (`tools/fixes-check.mjs`, wallTrim, 1 of 2): not the fix.
   The port's camera rises over RedCat with his back to the wall, and from there sees one strip
   (a 360-degree sweep: at most one a frame). The check now looks in first person: 2 of 2.

### Still open

| Defect | Impact | Status |
|---|---|---|
| 0.6 to 1.5 MB of bitmaps kept per change of world (Genesis3D body loader `FUN_005b72f0`, `FUN_005c1140`, `CAdamBitmap`), also in the original | the heap holds over 80 more changes after a whole adventure; a relaunch starts afresh | open, call paths in `research/original-fixes.md` 11 |
| Firefox: one frame of 33 ms at a save (Playwright's build) | none from the save: re-measured 2026-12-21 (`save-hitch-check --browser firefox --only desktop`), the longest frame in the second *before* each request is the same, 33.2 to 34.2 ms, as after it, 33.1 to 35.2 ms; the game thread stood still 12.4 ms (median), the page tick at most 18 ms late. It is headless Firefox's frame pacing (47 to 60 frames a second without a save) | not a defect of the save; all checks passed |
| Frame counter on a phone held upright, and the HUD | none: measured on 390 x 844 (Chromium, Android user agent, touch) the counter is at 165 to 193 px down, below the Camera button; the game's HUD band ends at 61 px (`--pic-u` 292 px x 0.21). input-check took the whole screen height as the picture's on a picture higher than 4:3 | not a defect; the check now uses the height of the game's 480 lines (`tools/input-check.mjs`) |

### The "Known gaps" of PLAN.md, sorted (2026-12-21)

One is a crash, outside the port: Playwright's Linux WebKit build loses its web process at random
while a world is drawn (native heap corruption, no JavaScript error; real Safari was never run, see
PLAN.md "Not verified"). No other is a crash, hang, softlock or progression blocker seen in play.
One could end a game: a C++ exception that leaves a main-loop pass of a *restored* game ends it
with the error dialog instead of reaching the original's handler (`mainloop.js`); no such
exception was seen.

| Kind | Gaps |
|---|---|
| Fixed in 2.0.3 | "Spel stoppen" inside the game's own loops; the black canvas after a context loss under a pause; the DirectSound objects of the low area |
| Limits of the platform or of save states, kept on purpose | the fixed 192 MB of address space; no WebGL 2 in a worker before Firefox 105 / Safari 17 (the old version is offered); fonts from the browser; no save state inside the game's own menu, pause or while RedCat lies dead; state size (46 MB, 23 compressed) and recovery points that do not survive a build with another game module; a Snelspel not continued after its tab closed; no frame watchdog |
| Small, left as they are | the skip key E outside the keys form; the keys form's one key per action; the left stick in the game's menus only up and down; arrows also pressed by the d-pad; no save or load button on a controller or the touch controls (the gear has them); full screen `false` kept from settings stored before 2026-11-14; the camera lift's one 17-unit step; the look-around gaps (one frame without RedCat at a camera cut, level shots); the game's menu sending 14 bitmaps a frame (slow with software WebGL only); the unused depth buffer with MSAA (2 MB); volumes over a running game taking effect when it goes on; two tabs writing the same player; the legacy `[Level1] Completed` key nothing reads; no page with the privacy text, donation addresses and links of the JavaScript port's Over; the field of view fixed per game |
| Other engines (not changed on purpose) | the Linux WebKit crash above and its late garbage collection; Firefox's `load` event of a page opened right after a game ended |
| Not verified rather than wrong | phones held upright with a notch; the fixes of milestone 25 seen only in the Node runner; x87 precision of the original; cutscene cameras with their own field of view; hosting in real Firefox and Safari; the restored game's C++ exception path above |

### Editions

- **The Windows XP update** (`Redcat Spookkasteel XP patch.exe`, Internet Archive item
  `redcatspookkasteelupdate`, SHA-1 `90e7555c…ab1906`; a Wise installer) holds a different
  `RcHcGame.dat`: 4,431,872 bytes, linked 2004-12-20, version resource `RedCatHCD.exe` 1.0.0.1,
  entry point 0x2F7F24, SHA-256 `5262a6b3…fab0ef11`. The port recompiles the 98 update's
  `RcHcGame.dat` (2,842,624 bytes, linked 2000-11-27, SHA-256 `e30781fc…cb29dba5`). Extracted
  here on 2026-12-21 (deflate streams with CRC-32 after the installer's stub; the file list of the
  open-source RCSpookKasteelPatcher, `docs/TECHNISCH.md`, says the XP update changes only that
  file and that every address moved). Not adopted: every hook, fix and address of this port is
  for the 2000 build. The XP build is said to fix a crash when the Caves' wall of crates is blown
  up (the Archive item's uploader); the 98 build in this port blew up a Caves crate in the Node
  runner without one (`research/original-fixes.md` 4). Whether the XP build changes anything else
  was not compared.
- **Other languages:** none found (MobyGames, the Internet Archive, catalogue sites: only the
  Dutch release of 2000, Davilex). Not exhaustive.

### Controller vibration

The original has none: `RcHcGame.dat` creates DirectInput devices for the keyboard and the mouse
only, and has no force-feedback call or string (`CreateEffect`, `DIEFF*`; checked in its imports,
strings and decompilation). No console version of the game is known. The port gives none either.

### Request limits (simulated, local server only)

`node tools/rate-limit-check.mjs --limit 10/10` against `dist/site` revision `d35106ca19bf`, Chromium, served by
`tools/serve-site.mjs` (a stand-in for nginx). Output `tools/out/rate-limit/run-chromium.txt`.

| Case | Result |
|---|---|
| No limit | menu 35 requests, world 1 to playable input plus 8 s 31 (4 single game files, 2.6 s), change to world 2 plus 8 s: 1 |
| 429 without Retry-After, 10 per 10 s | world 1 from an empty cache playable: 54 requests, 31 refused, 35 s; change to world 2: 5 requests, 4 refused, 19 s; F5 saves |
| 429 with Retry-After: 3 | world 1: 49 requests, 26 refused, 26 s; world 2: 4 requests, 3 refused, 15 s; F5 saves |
| 503 without Retry-After | world 1: 54 / 31 refused, 34 s; world 2: 5 / 4 refused, 19 s; F5 saves |
| Server refuses everything during the change of world, then comes back | after the waits the player gets "Het spel wacht op data/packs/w2.….pack: HTTP 429 …"; "Opnieuw proberen" after the server is back: world 2 is played (96 s in all), F5 saves |

The same limit on 2.0.2 (`--site tools/out/v202/dist/site --only 429`): 25 of the first 35 requests refused, among
them the page's own scripts (`source/web/main.js`, `game.js`, `players.js`, …, loaded one by one then); after 60 s
and after 10 minutes the page was black, without the game and without a message. 2.0.3 loads the page as one
bundle and its game files in packs.

In every limited case all 12 game files the game received are in the browser cache byte for byte as on the server, no
error page was cached, and the game never waited on more than one single file at a time. Never run against the live
site.

### Testing round

#### Representative level: the Forest played through (2026-12-21)

`npm run play:forest` (`tools/run-headless.mjs` with `tools/forest-plugin.mjs`): the Node runner, which runs the
recompiled original game on the port's own host code without a picture, on a virtual clock.

- **From a new adventure on Normal** (`--fresh --difficulty 1`), **keys only**. The plugin reads RedCat's position
  and heading to steer and only presses keys: Up, Left, Right, Space and Ctrl, the original's own bindings in
  `PLAYER1.INI`. It never writes the game's memory. The route comes from the JavaScript port's earned campaign of
  2026-10-15 (same map units) and was corrected where this game's collision differs.
- **Played:**
  - Fleurifee's long first talk.
  - The first gate passed by the south.
  - All 15 potions.
  - The crate `wkrat_1` and the crate before the floor button `knop_mc`, which opens `knopdeur`.
  - The plant `plant_1`.
  - The shoot button `schietknop_mc`, after which the stepping stones rise.
  - The two frogs.
  - Brutus: the score goes from 535 to 610 and his scene plays.
  - The two hearts and the mirror, then the debriefing and control in world 2. The mirror is taken only when RedCat
    stands on it; 27 units away was not enough.
- **One death and retry:** a deliberate walk into the pond before its stones are up (step `die@1560,-3250`). The
  game itself brings RedCat back at (-3353, 1283). The route goes on from its nearest earlier place and is played
  again from there.
- **Result:** 128 steps done, 1 death, 15 potions, score 610, mirror 1. That took 766 s of game time, 1.5 minutes
  on this desktop.
- **Saved by the game:** `PLAYER1.INI` holds `[Level1] Completed=1`, `CurrentSubLevel=SubLevel1_2` and
  `[SubLevel1_1] Completed=1`.
- **Relaunch:**
  - A new run on the same files (no `--fresh`) starts with the mirror part kept.
  - A save state taken in world 2 (`tools/out/forest/world2.bin`) restores there: (-415, 2647), mirror 1, in control
    after the opening scene.
- **Not shown by this run:**
  - Picture and sound, which the runner does not draw or play.
  - The page's own F5, exit and relaunch path. The browser checks below cover that: `menu-check`, `savestate-check`,
    `cogwheel-check`.
  - A human player's timing.
- **Recommended:** a hand play of the Forest in a real browser before the release.

#### Smoke test of the other worlds (2026-12-21)

`node tools/worlds-check.mjs [--browser …]` covers Castle, Graveyard, Caves and Tower. Each world is started in a new
profile with `?autostart=1&world=N`. The opening scene is skipped by holding E. Each world is then checked for:
RedCat in control, a drawn picture, sound heard, Up moving RedCat, and no error.

| Browser | Result |
|---|---|
| Chromium (Playwright, SwiftShader) | all 20 passed: control after 4 to 17 s, 65 to 98 % lit, the world's music heard, speed 156.8 |
| Firefox (Playwright) | all 20 passed |
| Chromium, self-hosted copy (nginx 1.22.1, `localhost:4380`, `docs/hosting.md` "On another website") | Forest and Graveyard: all passed, every answer from that origin |
| WebKit (Playwright, Linux; not Safari) | Castle, Graveyard, Tower: all passed. Caves from the development server: the web process died 4 times out of 4. The 2.0.3 package behind `serve-site.mjs` (35 answers instead of 190 loose files): passed 3 of 3. 2.0.2's package: passed 2 of 2. This is the known death of that engine build's in-process WebGL (above, PLAN.md milestone 31). It was not seen with the package that is released. |

#### Phone, slow CPU and heap (2026-12-21, after 17:15)

| Check | Result |
|---|---|
| `phone-check` (resolution budget on a phone in both orientations, step-down on software WebGL, 120 Hz, save cadence, no full screen, held files, sound) | 25 of 25, after the held-file fix above |
| `save-hitch-check --only phone` (phone shape, the page's thread four times slower by CDP) | all passed: the game thread stood still for a median of 9 ms per state (worst 10), the tick was at most 24 ms late, and no frames were lost. Chromium does not slow workers, so a real phone's game thread is not measured. |
| `memory-check` (worlds 1 to 5 in one game, on to the witch; the Tower restarted 5 times; a state carrying the old leak) | 9 of 9: a peak of 68.1 MB with 90.7 MB of address space left at the witch, and 0.6 to 1.5 MB growth per world change |

#### Desktop and Android packages (2026-12-21, site `a5ec529c806a`)

| Check | Result |
|---|---|
| `package-desktop` (six zips; Wine for the Windows icon in its own prefix, never `~/.wine`) | built; checksums in `dist/desktop/SHA256SUMS.txt` |
| `desktop-check` (Linux x64, unpacked) | all passed: world 1 draws (33 → 998 frames in 20 s), byte ranges 206, Stoppen → Ja exits 0. It logs a 404 for `game/art.json`: the desktop copy has no menu art pack, so the menu loads the single pictures. |
| `desktop:check:wine` (Windows x64 zip, new prefix, sound drivers off) | first screen after 5 s on a cold and a second launch, still shown at 40 s |
| `build-android` | signed APK and AAB, plus the x86_64 debug APK. Gradle runs through `distrobox-host-exec`: inside the app's cgroup, the JVM's cgroup warnings break Gradle's Java version probe. |
| `android-check` on the `RedCat_Phone` emulator (Android 15, GeckoView 160) | world 1 runs at 60 fps, cross-origin isolated, WebGL 2 in the worker, touch controls shown, PSS 712 MB. The check now uses `window.RecompGame`, because 2.0.3 has no `main.js`/`game.js` modules. |
| Same emulator, by hand through adb | the stick moved RedCat (speed 55.6). Rotated to landscape during play: window 920x414, picture 1073x483, HUD and touch buttons in place, play went on. |

Not covered: a real phone, macOS, Windows on real hardware, and the arm64 packages beyond their build.

#### Browser checks of the shared layers (2026-12-21, Chromium unless named)

| Check | Result |
|---|---|
| `menu-check` (all parts: desktop with Spel stoppen and the continued game, finishing the Tower, phone, portrait phone, without isolation, sound refused before a click, two tabs) | 134 ok, all passed |
| `menu-check --only stopnested` | all passed |
| `input-check --only touch` (phone both ways, frame counter, touch targets, subtitles, hints) | 20 of 20 |
| `cogwheel-check` (scale stops 0.25, 1, 2, 5; MSAA off/2/4/8; F9; corner hold; controller R3; resize; relaunch; frame counter) | all passed |
| `render-check --only lostpaused` | all passed |
| `save-hitch-check --browser firefox --only desktop` | all passed |
| `rate-limit-check --limit 10/10` | all passed |
| `savestate-check --only node`, `fixes-check` | 50 of 50; 56 of 56 |

### Website upgrade from 2.0.2

**Staged rehearsal, 2026-12-21. This is not the live switch.** Reproduce with
`tools/rehearse-upgrade.sh STAGING_DIR OUT_DIR`. The script's header explains how to make STAGING_DIR.

| | |
|---|---|
| Versions | 2.0.2 (`c53c1aaf57c8`, the live folder) to 2.0.3 candidate (`a5ec529c806a`, `dist/site` of 2026-12-21 17:2x; run 5 was on `6f90d8d1d1b3`, before the held-file fix below) |
| Staging | `rsync -a` of the live folder, keeping its file times. The server was only read. nginx 1.22.1 used the live server block's parts for this port: `snippets/redcatspookkasteel-recomp.conf`, the cache `map`, the security headers, the redirect and the dot-file rule. It had HTTP/2 and a throwaway certificate. |
| Address | `https://games.nostalgiarealm.com/redcatspookkasteel/`, with the host mapped in Chromium only (`--host-resolver-rules`, the certificate trusted by SPKI) |
| Browser | Chromium 145.0.7632.6 (Playwright), headless and muted, with three persistent disposable profiles and normal HTTP and disk caching |
| Switch | `tools/deploy-site.sh`'s two rsync steps into the staging copy: everything but the page, then `index.html`, `index.html.gz` and `build.json`. That was 47 new files and 0 changed. |
| Steps | `tools/upgrade-check.mjs` drives the page's own menu with real clicks and keys. No save is injected and no answer is mocked. |
| Evidence | `tools/out/upgrade/run6/`: `rehearsal.log`, per-step JSON with every request, screenshots, nginx access logs and `tools/upgrade-log.mjs` summaries. |

**Results: 27 of 27 checks passed (runs 5 and 6).**

1. **Returning player** (profile closed through the switch).
   - **On 2.0.2:**
     - the movies were cut short by a key and a click, so they are partly cached;
     - a new player "Upgrade" was made;
     - MSAA was set to 2× and the frame counter switched on through the settings;
     - an adventure on Normaal was started: the Forest, its scene skipped, walking, sound;
     - the supplies cheat gave score 9000 and 100 potions;
     - F5, then Spel stoppen.
   - **After the switch, the same profile:**
     - 2.0.3 runs;
     - player, MSAA 2× and the frame counter are kept;
     - Avontuur goes to Startinfo, and the **2.0.2 save state continues in 2.0.3** with its score and potions (new build's files only);
     - F5 works.
   - **Closed and opened again:** everything is kept.
   - **Snelspel in the Caves**, never loaded in this profile: world 4's packs (1.4 MB) were fetched, with control, walking and sound.
2. **Open tab.**
   - **Before the switch:** 2.0.2 in the Forest, left running through the switch.
   - **After the switch, without a reload:**
     - still 2.0.2 and running;
     - walking and F5 work;
     - Spel stoppen;
     - the unlock-all cheat through the settings;
     - **Snelspel in the Graveyard**, never loaded here: 674 requests, all to 2.0.2's own files, which the deploy keeps (`app/c53c1aaf57c8/` and the loose `data/` files). Control, walking and sound all worked.
   - **A reload** brings 2.0.3, with player "Tab" kept.
3. **Clean control.** A new profile on 2.0.3: a new player, the Forest in an adventure (packs `common`, `w1`, `w1-later`), control, walking, sound and F5.
4. **Validators changed on the same bytes.** The movies were touched and the returning profile was opened once more: the movies played, the adventure went on, and there was no error. Only the page was asked again (one 304), because the profile's movie parts covered what was played. An If-Range mismatch was seen in run 1 (below): a whole 200 for `intronl.webm`, which played correctly. That is the safe fallback, not mixed bytes.

**Network.** Per `tools/upgrade-log.mjs`:
- All 66 range requests were answered with exactly the 206 range asked.
- No movie was fetched whole.
- No If-Range was refused after the fixed switch.
- The old build's code was only requested by the old tab.

**Defect found and fixed:**
- *What happened (run 1):* the switch gave all 3,040 byte-identical files the new build's file times. `deploy-site.sh` used `rsync -a --checksum`; `-a` sets times even when no byte is sent. That changed every ETag and Last-Modified under `assets/` and `data/`. The returning profile's partly cached `intronl.webm` then failed its If-Range and came again whole (5.8 MB). On the live site, every visitor would have downloaded the unchanged menu art, music and movies again once their one-day cache ran out.
- *Fix:* `tools/deploy-site.sh` (and the rehearsal's copy of its step) uses `-rlpD --checksum`, without times. A file with unchanged bytes keeps its time and validators; a new or changed file gets the upload time.
- *Retest:* runs 2 to 6 showed "old files whose size or time changed: 0" and no If-Range mismatch.

**Not covered:**
- Firefox and WebKit profiles.
- A finished world crossing in the open tab. The old tab entered a new world through Snelspel, not through the end of a world.
- Real Android Chrome.

### Live switch to 2.0.3 (2026-12-21, 18:30 to 18:33)

Live verification, separate from the staged runs above. https://games.nostalgiarealm.com/redcatspookkasteel/ went
from `c53c1aaf57c8` (2.0.2) to `a5ec529c806a` (2.0.3) through `tools/deploy-site.sh`. The same `upgrade-check.mjs`
steps ran without `--map`, against the real site, in Chromium with disposable profiles. The returning profile and the
open tab were prepared on 2.0.2 before the switch. Evidence: `tools/out/upgrade/live/` (`live.log`, step JSON files and
screenshots; not committed).

**Results: 24 of 24 passed.** That is the 27 of the rehearsal without the three of the "again" step, which touches the
movies and was not run against the live files.
- *Deploy:* 47 files sent. The page, `index.html.gz` and `build.json` were switched last. The old `app/c53c1aaf57c8/`
  stays on the server for open tabs.
- *Open tab:* it stayed on 2.0.2 through the switch and walked on. F5 saved. Snelspel loaded the Graveyard, which this
  profile had never loaded, from the old build's files. A reload brought 2.0.3 with the player kept.
- *Returning profile:* the player, MSAA 2× and the frame counter were kept. The 2.0.2 save state continued in 2.0.3 with
  its score and potions. F5 worked, and everything was kept after closing and reopening the browser. The Caves loaded
  from the new packs with sound and walking.
- *New profile:* a new player started the Forest with packs and F5 on 2.0.3.
- *No page errors* in any step.

**site-check after the switch:** the deploy's step 3 first reported 2 failures. The server file is byte-identical to
`dist/site/index.html`. Since 2026-12-07, the server's `snippets/game-previews.conf` puts each game's social preview tags
before `</head>` (sub_filter, 1,325 bytes, 16 meta tags), so the page comes without a length. `tools/site-check.mjs` now
accepts an insertion at that point only and compares the rest byte for byte. Rerun: all checks passed.

**Not covered live:** HTTP range and validator details (the server's access log was not read), Firefox, WebKit, and a
real phone.

## Downloads that end early (26 December 2026)

- Symptom: A download that ended early (a 200 or 206 with too few bytes, or a broken connection) was not asked for again by itself. The port stopped with an error, asked the player or used the short data. Servers that limit requests cause this: Chromium joins a cached piece with a refused one and reports no error.
- Correction: Too few bytes now count as a refusal: all downloads wait 1, 2, 4, 8, 16 and 30 seconds (or as long as Retry-After asks) and the file is asked for again, past the browser's cache. The player is asked only after the last attempt. Synchronous reads add `retry=...` to the address, because they cannot pass the cache in every browser.
- Check: `node tools/check-short-answers.mjs [chromium|firefox|webkit]` runs the port's own download functions against a local server that cuts the first one or three answers. Passed in Playwright Chromium, Firefox and WebKit.
- In the game: The counting run of `tools/rate-limit-check.mjs` passed with one data answer cut in half (local server, Chromium). The game loads too few separate files for more.
- Second round, start-up files: The first check used one data file only and missed this. A cut program, code map, player template or list was not noticed. All are now checked by size, parsing or validation. The code map's size is in `public/game/files.json`, because the metadata's hash belongs to saved states. The sounds fetched ahead for later are checked too. Check: the first answer of every whole data file was cut half-way without a length, or refused with 429 or 503 (Chromium), or the connection was broken (Chromium and Firefox). The port asked for each again by itself and started. Cut answers were tested in Playwright Chromium and Firefox. `tools/rate-limit-check.mjs` passed on a package of this version. In WebKit only the first files were checked: the web process of this test build crashes when the game starts (PLAN.md milestone 31). Local server. Android was not tested.
- Released in 2.0.6 on 27 December 2026.
- Desktop packages of 2.0.6: The Linux app started and played under Xvfb. The Windows x64 package started and showed the opening film (Wine 11.23, fresh prefixes, first screen photographed without input). No level was played in it. Native Windows and the macOS packages were not started by hand.
- Website update to 2.0.6, on a local copy of the live site in Chromium: Passed. The saved place, player and settings were kept. The first run reported a lost MSAA setting. The old version itself had switched it off, as it does below 30 pictures a second. `tools/upgrade-check.mjs` now compares with what the old version left.
- The Android packages were built and signed, not started.
