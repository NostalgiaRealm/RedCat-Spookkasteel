# Hosting this port

How to build the folder a web server needs, what the server has to send with it, and how to put
it in the place of the JavaScript port at **https://games.nostalgiarealm.com/redcatspookkasteel/**
without anybody losing a saved game. Nothing in this project uploads or changes anything on a
server: the steps under "Putting it on the site" are for you to carry out.

What visitors of the JavaScript port keep, and why the address must stay the same, is in
[`legacy-saves.md`](legacy-saves.md).

## Build and check

```bash
npm run package
```

```bash
npm run package:check
```

`npm run package` (`tools/package.mjs`, a few seconds) writes `dist/site/` and copies the three
server configuration files next to it. `npm run package:check` (`tools/package-check.mjs`, about
three minutes) serves that folder below `/redcatspookkasteel/` and uses it as a browser would;
see "Checked" at the end. Both read the original game files and the menu's assets from
`../RCSPOOK_NEW` (`RC_ORIGINALS`, `RC_MENU_ASSETS` name other folders) and write only under
`dist/` and `tools/out/`.

Before packaging, when they are out of date:

| Command | Needed after |
|---|---|
| `npm run recompile` | a change in `tools/recomp/` |
| `node tools/build-manifest.mjs` | a change in which original files exist |
| `npm run preload` (`tools/build-preload.mjs`, 15 seconds) | either of the two above, or a change in how the host reads files |

## What is in `dist/site/`

```text
site/
├── index.html, build.json    the page; what was built (revision, date, sizes)
├── app/<revision>/
│   ├── source/               the scripts and style sheets of the page and of the game thread
│   └── game/                 spook.wasm (the recompiled game module), its tables, files.json, preload.json, packs.json, art.json
├── assets/                   the menu's artwork, voices, music, the three movies, the help text
└── data/                     the original game files the game module reads (1,435 files), and packs/ (tools/packs.mjs)
```

About 141 MB, 184 MB on disk with the `.gz` copies. No program of the original game is in it
(`RedCat.exe`, the DLLs, `RcHcGame.dat` and `RcHcMenu.dat` are not needed and not copied), and no
tool, test or note of this project.

- **`app/<revision>/`**. The revision is twelve hex digits made from the content of everything
  below it. Another script or another game module gives another folder name; `index.html` names
  the folder it belongs to. So a browser can never combine the scripts of two builds (the fault
  that broke a saved game on the site on 20 October 2026, see the JavaScript port's
  `docs/nginx-hosting.md`), files below `app/` can be kept by browsers for good, and a page that
  is open while a new build is uploaded keeps finding its own files as long as its folder is
  left on the server. A visitor's save state belongs to the build that made it: after a
  build with another game module (`spook.meta.json`) or another `STATE_ABI` his saved place is
  dropped and he starts the world his adventure is at, with a line that says so
  (`docs/LLM_GUIDE.md`, "Save states"); players, progress and scores are not affected.
- **`.gz` copies**. Next to every file that gzip makes at least a tenth smaller lies `<file>.gz`
  (1,460 of them). nginx sends the copy to a browser that accepts it (`gzip_static`). The game
  module goes from 13 MB to 1.8 MB, what a world needs at its start from 17–23 MB to 11–14 MB
  (measured for the smallest and the largest, worlds 1 and 3).
- **`assets/`** holds only what this port's menu uses (27.5 MB of the JavaScript port's 114 MB).

## How the game's files reach the browser

The game module reads its files as the original did: it opens one, reads it, goes on. In a
browser every first read would be a request with the game thread waiting: a world reads 526 to
615 files when it starts. Since 2.0.3 those files come in **packs** (`tools/packs.mjs`): the files
a world reads together, joined into one file, under `data/packs/<group>.<hash>.pack`, with the
list of which file lies where in `app/<revision>/game/packs.json`.

| Pack | Size | Holds |
| --- | --- | --- |
| `common` | 8.0 MB (4.8 MB as `.gz`) | the 471 files every world reads at its start |
| `w1` … `w5` | 9.2 to 15.0 MB | what that world reads at its start besides |
| `w1-later` … `w5-later` | 1.9 to 6.1 MB | the sounds and voices the world's level files name that it does not read at its start |

- **At the start of a world** the game thread fetches `common` and the world's pack together,
  then starts the game (`source/web/worker.js`; the status line shows "Het spel laden… 40%"). The
  lists come from `game/preload.json`, measured by running each world for 90 seconds of game time
  in the Node runner (`tools/build-preload.mjs`).
- **While it runs** the page fetches the world's `-later` pack in the background, so that the
  game's own request for a voice is answered from the browser's cache.
- **A change of world** in an adventure: the first file of the next world that the game asks for
  brings that world's pack, with the game's loading screen on. One request.
- **Anything else** is fetched by itself on its first use, with the game waiting: a file in no
  pack, and every file on a server without the packs (the original files stay in `data/` too).
- **A file is not kept in memory** after the game has read it (the game has its own copy; on a
  phone the 17 to 24 MB matter). Should the game read it again, its pack is fetched again, from
  the browser's cache when the server lets `data/` be kept (the `Cache-Control` rule below).
  The sounds of a `-later` pack stay.
- **The page** is one script (`app/<revision>/source/web/page.js`), one style sheet, and the three
  workers' scripts, each bundled with esbuild (`tools/package.mjs`). The menu's 125 pictures come
  as one file, `assets/menu/menu.<hash>.pack` (`source/menu/art.js`), apart from those the first
  screen shows before any script runs.

Packs and bundles are named by their content, so an unchanged pack keeps its address and the
browser's copy from one release to the next. The desktop and Android packages leave the packs
out: there every file is at hand.

### Requests, and a host with a request limit

Measured with `node tools/rate-limit-check.mjs` (headless Chromium, the packaged site from
`tools/serve-site.mjs`, an empty cache; 2.0.3):

| From an empty cache | Requests |
| --- | --- |
| to the menu | 35 |
| into world 1 (Avontuur) to playable input, plus 8 s of play | 31 |
| the change to world 2, plus 8 s of play | 1 |

Up to 2.0.2 the same start into world 1 made 168 requests and the world's own files another 526
to 615. Shared hosting often answers HTTP 429 when one visitor asks for too much in a short time.
Every download of the game goes through one gate (`source/web/fetch-gate.js`), in the page and in
the game thread alike, which share it: on 429 or 503 all downloads wait, for the `Retry-After`
the server sends or else 1, 2, 4, 8, 16 and 30 s, then go on, three at a time. An answer is only
taken with the expected status and length, so an error page never becomes game data. The player
sees "De server is even bezet…" while it waits. When the game thread waits for a file and the
server still refuses after those waits, the game stands still and asks: "Opnieuw proberen", with
the file and the answer named; progress is kept. Not through the gate, because the browser
fetches them before any script runs: `index.html`, the page's script and style sheet, the
pictures of the first screen and the icon. The movies and the menu's voices are elements of the
page: a movie that fails while the server refuses is asked for once more after the wait; a menu
voice that fails is left out.

A low limit makes loading slow, not impossible: with 10 requests per 10 seconds world 1 was
playable after 26 to 34 s (simulated, see `docs/functional-parity.md`). If your host lets you,
raise the limit for the game's folder. Needed besides: `application/wasm` for `.wasm`, byte
ranges for the movies, and the isolation headers below.

## The server as it is, and what changes

Looked at on 13 November 2026, from outside and from the location block of the live server:

| | Now |
|---|---|
| Server | nginx 1.26.3, HTTP/2 |
| The game's location | `location /redcatspookkasteel/` with `alias /var/www/games.nostalgiarealm.com/redcatspookkasteel/redcat-website/` (written in the server block itself, not in a snippet) |
| Headers | `Cache-Control: no-cache` on every answer, 404s included (set above the location); nothing else: no isolation headers, no security headers |
| Compression | the page only (`gzip on` for `text/html`); scripts go out as they are |
| The live build | `index.html` and `src/game.bundle.js` are byte for byte the ones in `../RCSPOOK_NEW` |
| The address above it | `https://games.nostalgiarealm.com/` sends on to `/redcatspookkasteel/` |

What this port needs on top of that:

| Change | Why |
|---|---|
| `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` on every answer of this port | The page, the game thread and the render thread share memory, which a browser allows only on an isolated page. **Without them the game does not start**; the page says so |
| `Cache-Control` by folder: `app/` and `data/` a year and `immutable`, `assets/` a day, the rest `no-cache` as now | `index.html` must be asked for at every visit; what it names never changes under its name. A second visit then needs one request before the game starts |
| `gzip_static on` | Sends the `.gz` copies (optional: the site works without) |

The old version needs nothing new: it gets its own location and is answered exactly as today.
No `Cross-Origin-Resource-Policy` header is sent: everything the page loads is its own origin's,
and the header would stop other sites of yours from showing a picture that lives here.

Nothing is moved on the server. The new port goes into a folder of its own beside the old one:

```text
/var/www/games.nostalgiarealm.com/redcatspookkasteel/
├── redcat-website/     the JavaScript port, where it is now      ->  /redcatspookkasteel/classic/
└── redcat-recomp/      this port (the content of dist/site)      ->  /redcatspookkasteel/
```

The switch is a change of the nginx configuration and a reload; going back is the old
configuration and a reload. The JavaScript port's own `tools/deploy-website.sh` keeps working on
`redcat-website/` (set `REDCAT_DEPLOY_URL=https://games.nostalgiarealm.com/redcatspookkasteel/classic/`
in `~/.config/redcat-spookkasteel/deploy.env`, or its check of the public address reports a
difference).

Three configuration files, all in `dist/` after packaging (their sources are in this folder):

| File | Goes to | What it is |
|---|---|---|
| `nginx-redcatspookkasteel-cache.conf` | `/etc/nginx/conf.d/redcatspookkasteel-recomp-cache.conf` (the `http` block) | What a browser may keep, by folder |
| `nginx-redcatspookkasteel-test.conf` | `/etc/nginx/snippets/redcatspookkasteel-recomp-test.conf` | A temporary address, `/redcatspookkasteel-test/`, to try the upload on the real server |
| `nginx-redcatspookkasteel.conf` | `/etc/nginx/snippets/redcatspookkasteel-recomp.conf` | The two final locations: this port, and the old one at `classic/` |

**Security headers (since 2026-11-16).** The server's security headers (HSTS, CSP, X-Frame-Options, …) live in
`/etc/nginx/snippets/security-headers.conf` and are included at server level of the games site. nginx does not pass
server-level `add_header` lines into a location that has `add_header` lines of its own, so the port's location (and the
test location) include that snippet again: `include /etc/nginx/snippets/security-headers.conf;`. Keep that line when
these files change; without it nginx raises no error, but this game's pages lose the security headers. The snippet must
exist on the server (`nginx -t` fails otherwise). Background: `Selfhost website/DigiAdvies/server-tls/README.md`.

**Not run through nginx here**: none is installed on the development machine. The package was
checked behind a stand-in server that answers as these files describe (`tools/serve-site.mjs`),
which says nothing about nginx accepting them. That is what the temporary address is for:
`npm run site:check -- --url …` (`tools/site-check.mjs`) asks the real server for every file of
the package and compares status, size, headers and, for the scripts and the game module, bytes.

## Putting it on the site

`SERVER` is your SSH name for the web server. Commands marked *server* are run there, the others
in this project's folder on your computer.

**1. A folder for the new port** (*server*). It gets the owner of the folder that is live now.

```bash
cd /var/www/games.nostalgiarealm.com/redcatspookkasteel && sudo install -d -m 755 redcat-recomp && sudo chown --reference=redcat-website redcat-recomp && df -h . && ls -ld redcat-website redcat-recomp
```

The package needs 185 MB there.

**2. Upload.**

```bash
npm run package && rsync -a --chmod=D755,F644 --info=progress2 dist/site/ SERVER:/var/www/games.nostalgiarealm.com/redcatspookkasteel/redcat-recomp/
```

```bash
rsync -a dist/nginx-redcatspookkasteel-cache.conf dist/nginx-redcatspookkasteel-test.conf dist/nginx-redcatspookkasteel.conf SERVER:
```

If the first is refused for lack of permission, the live folder is not owned by your account:
add `--rsync-path="sudo rsync"` to it.

**3. The temporary address** (*server*). The live game is not touched.

```bash
ls /etc/nginx/conf.d/ /etc/nginx/snippets/ | grep -i recomp; sudo cp ~/nginx-redcatspookkasteel-cache.conf /etc/nginx/conf.d/redcatspookkasteel-recomp-cache.conf && sudo cp ~/nginx-redcatspookkasteel-test.conf /etc/nginx/snippets/redcatspookkasteel-recomp-test.conf && sudo cp ~/nginx-redcatspookkasteel.conf /etc/nginx/snippets/redcatspookkasteel-recomp.conf
```

```bash
sudo grep -rln 'redcat-website' /etc/nginx/
```

The first part of the first command lists files that would be overwritten: it should print
nothing. The second command names the file with the server block (`SITEFILE` below). Keep a copy
and open it:

```bash
sudo cp SITEFILE ~/games-site.before-recomp.conf
```

Add one line directly above `include /etc/nginx/snippets/barbiepaardrijclub.conf;`:

```nginx
    include /etc/nginx/snippets/redcatspookkasteel-recomp-test.conf;
```

```bash
nginx -V 2>&1 | grep -o http_gzip_static_module; grep -n 'conf.d' /etc/nginx/nginx.conf; sudo nginx -t && sudo systemctl reload nginx
```

- `nginx -t` says `unknown directive "gzip_static"`: remove the `gzip_static on;` line from both
  snippets.
- `nginx -t` says `unknown "redcat_cache_control" variable`: `conf.d` is not read by your
  `nginx.conf` (the `grep` then printed nothing); add
  `include /etc/nginx/conf.d/redcatspookkasteel-recomp-cache.conf;` inside its `http { }` block.

**4. Check the real server.**

```bash
npm run site:check -- --url https://games.nostalgiarealm.com/redcatspookkasteel-test/
```

```bash
node tools/browser-check.mjs --url https://games.nostalgiarealm.com/redcatspookkasteel-test/ --world 1 --out tools/out/live-test
```

The first must end with `all checks passed`; a `note` is something that works but could be
better (it says what). The second starts world 1 from the real server in headless Chromium and
saves two pictures. Then open the address in your own browser and play a minute: this is the
first time the port runs from the real server in a real browser, with sound. Use a private
window for it: your normal window would take over your own old players at this temporary address
already, and you would not see the notice at the real one.

Before going on, look for anything on the server that counts requests: a cold start into a world
is about 65 requests in a few seconds from one address (35 for the menu, 31 for the world).

```bash
sudo grep -rn 'limit_req\|limit_conn' /etc/nginx/ ; sudo fail2ban-client status 2>/dev/null
```

No output, or no jail that watches the web server's request rate: nothing to do. Otherwise try
it from your own address first, `npm run site:check -- --url … --burst` (a world's start, twice),
and raise the limit if it refuses.

**5. The switch** (*server*). In `SITEFILE`:

- remove the line added in step 3;
- replace the whole block `location /redcatspookkasteel/ { … }` (the one with `alias …/redcat-website/;`)
  by the single line

```nginx
    include /etc/nginx/snippets/redcatspookkasteel-recomp.conf;
```

  and leave the two locations above it (`location = /redcatspookkasteel` and the one against
  dotfiles) as they are.

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Do it at a quiet moment. A reload drops no connection, but somebody who has the old game open
at that moment keeps only what the page has loaded: the next file it asks for (another world, a
sound not heard yet) is no longer at its old address, and the game stops until the page is
loaded again, which brings this port. The saved game is in the browser, not in that page, and is
taken over. Everybody else gets this port at the next visit, because the old page was always
sent with `no-cache`.

**6. Check the public address.**

```bash
npm run site:check -- --url https://games.nostalgiarealm.com/redcatspookkasteel/ --classic
```

```bash
node tools/legacy-check.mjs --url https://games.nostalgiarealm.com/redcatspookkasteel/
```

The second runs the whole take-over on the real address in a throwaway headless browser: old
storage of every generation, then the old version itself at `classic/`, its save, this port
taking it over, and the old version loading its own save again. It writes nothing on the server.
Then, in a browser that played the JavaScript port there: the notice names the players that were
taken over, **Verder spelen** starts their world, and the link in the notice (also under
Instellingen → Meer instellingen) opens the old version with its own saved game.

**Going back** (*server*):

In `SITEFILE`, put the old location block back in place of the line
`include /etc/nginx/snippets/redcatspookkasteel-recomp.conf;` (the block is in the JavaScript
port's `docs/nginx-hosting.md`, with `alias …/redcat-website/;`), then:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Do not copy `~/games-site.before-recomp.conf` back over the site file: it was saved on
2026-11-15, and the server's configuration has changed since (the security headers on
2026-11-16, other games), which that copy would undo.

Nothing in a visitor's browser has to be undone: this port never changes the old version's data.
Files a browser kept from this port lie under other addresses than the old port's and are not
used by it.

## On another website

`dist/site/` is the whole browser version. It needs no source tree, original CD, account or service of
this project's site. Upload all of it, including `app/`, `assets/`, `data/` and the `.gz` copies, to a
folder of your server. A smaller example uses nginx with the folder at `/redcatspookkasteel/`. Any
other path works the same way: change the prefix in all three places, including the cache `map`. The
same block works at a domain root with `location /` and `alias` replaced by `root`.

```nginx
# in the http block
map $uri $redcat_cache_control {
    default                                  "no-cache";
    ~^/redcatspookkasteel/app/               "public, max-age=31536000, immutable";
    ~^/redcatspookkasteel/data/              "public, max-age=31536000, immutable";
    ~^/redcatspookkasteel/assets/            "public, max-age=86400";
}
# in the server block
location = /redcatspookkasteel { return 301 /redcatspookkasteel/; }
location /redcatspookkasteel/ {
    alias /srv/www/redcatspookkasteel/;          # the contents of dist/site/
    index index.html;
    include /etc/nginx/mime.types;               # needs application/wasm and application/javascript
    types { audio/wav wav; }
    add_header Cross-Origin-Opener-Policy   "same-origin"  always;
    add_header Cross-Origin-Embedder-Policy "require-corp" always;
    add_header Cache-Control $redcat_cache_control;
    gzip_static on;
}
```

- **HTTPS is required**, except on `localhost`. The game threads need `SharedArrayBuffer`, which a
  browser allows only in a secure context with these two isolation headers. Without them, the page
  says so and does not start.
- **Byte ranges** for the movies in `assets/media/` are nginx's default. Other servers must answer
  `Range` with `206`.
- **Caching:** `no-cache` for the page, so a new build is seen at once. Use `immutable` below `app/` and
  `data/`, whose names change with their content, and one day for `assets/`. For a new build,
  upload `app/<revision>/` first, then `index.html`. Leave the previous `app/<revision>/` folder for
  pages that are still open ("A later build").
- **Saves** stay in the visitor's browser, per website address. A copy on another address starts with
  its own empty players and saves.
- **Check it:** `npm run site:check -- --url https://your.site/redcatspookkasteel/`. It compares every
  file and header with your `dist/site/`. Then run
  `node tools/worlds-check.mjs --url https://your.site/redcatspookkasteel/ --worlds 1`. It plays a world
  for a moment with sound and checks that every file came from your address.

Tested on 2026-12-21 with nginx 1.22.1 on `http://localhost:4380/redcatspookkasteel/`. That is a separate
origin from the project's development server, with this block and a hard-linked copy of `dist/site/`
alone. Results: `site:check` passed. `worlds-check` passed for the Forest and the Graveyard: control,
picture, sound, input, and all 34 answers from that address.

Save and continue were checked on the same copy:
- `menu-check --only desktop` (83 ok) covered a new player, the volumes written to the player file, a game, Spel stoppen
  leaving a save state, and an adventure continued from it.
- `savestate-check --only valid` and `--only reload` (8 of 8 each) covered a saved state, the page opened again with
  `continue=1`, and F8 three times.

Not applicable to a copy:
- The page's look for a JavaScript port at `classic/` (a 404 in the console when there is none; the page then shows no
  link).
- The checks that patch the development server's loose `worker.js` (`menu-check`'s Tower ending,
  `savestate-check --only ends-early`), which a package bundles.

More in `docs/functional-parity.md`, "Testing round".

## A later build

```bash
tools/deploy-site.sh --dry-run
```

```bash
tools/deploy-site.sh
```

One command builds the site, checks the package, uploads and checks the public address
(`tools/deploy-site.sh`; settings in `~/.config/redcat-spookkasteel/deploy-site.env` if the
server's name or folder ever differ). It needs no `sudo`: the folder `redcat-recomp/` on the
server belongs to your account.

- The new `app/<revision>/` is uploaded beside the one in use, and of `assets/` and `data/` only
  files whose content changed are sent. A file with unchanged bytes also keeps its time on the server
  (`--checksum` without `-t`), and so its ETag and Last-Modified. Then a browser's cached part of a movie stays
  valid. Up to 2.0.2 `-a` gave every file the new build's time: rehearsal of 2026-12-21,
  `docs/functional-parity.md` "Website upgrade from 2.0.2". Then `index.html`, `index.html.gz` and `build.json` go
  together: that is the switch. nginx sends the `.gz` copy without comparing it with the file, so
  those two must never be uploaded apart.
- Rehearse a switch first on a staging copy of the live folder: `tools/rehearse-upgrade.sh` (a returning
  player, an open tab, a new profile, changed validators; Chromium at the real address on a local nginx).
- Nothing is deleted on the server. `tools/deploy-site.sh --prune` removes the revisions under
  `app/` that the live page no longer names; leave a day between an update and a prune, so pages
  that are still open keep finding their files.
- The old version in `redcat-website/` (served at `classic/`) is never touched by it. The
  JavaScript port's own `tools/deploy-website.sh` still updates only that folder.
- A change of the nginx files themselves still needs `sudo` on the server, as at the first time.

## Checked

On 13 November 2026, on the development machine, package revision `4a03abf07c8a`:

- **The folder** (`npm run package:check`): the revision is its content's; every file that
  `index.html`, the 48 scripts reachable from it (the game thread and the host among them), the
  style sheets and the game's two lists refer to is there, at the listed size for the 1,435 game
  files; the `.gz` copies unpack to exactly their files; no program, tool or hidden file is in
  it. File names: letters, digits, space, `_`, `-` and `.` only; no two differ only in case.
- **The stand-in server's answers**: the redirect, the two isolation headers, the cache rule of
  each folder, `.gz` to a client that accepts it and the file itself to one that does not, 304
  for a copy that is still good, byte ranges for a movie, 404 without a cache rule for a missing
  script, nothing outside the prefix; `classic/` answered as the site answers today.
- **Headless Chromium, 25 ms before every answer** (software rendering): the menu comes up with
  every picture; each of the five worlds runs, 3.1 to 3.5 s after opening the address; its start
  files (526 to 615) are fetched before the game thread starts and the game thread itself waits
  for none in its first twelve seconds; nothing is asked for that is missing or outside
  `/redcatspookkasteel/`. A second visit fetches no script, game module or game file again and
  reaches the running game in 0.5 s. Without the lists the same world's start files arrive one
  after the other: the last after about 16 s instead of 3 s.
- **A server that refuses requests**: with every game file answered 503 once, the start files
  are asked for again and the world runs; the same for files the waiting game thread asks for
  itself, and for the player template the page fetches when it opens.
- **The menu and the take-over on the package**, with the JavaScript port served at `classic/`
  below the same prefix as the site serves it today (`node tools/serve-site.mjs --port 4196
  --classic ../RCSPOOK_NEW`): `tools/menu-check.mjs` on a desktop, a phone, a portrait phone,
  without isolation (the notice and its link to the old version) and with sound refused before
  a click; `tools/legacy-check.mjs`, 100 checks, with the old port driven at
  `/redcatspookkasteel/classic/` and loading its own save there afterwards.
- **The server check itself** (`tools/site-check.mjs`): passes against the stand-in server, and
  reports a server that sends no isolation headers and one that refuses `.ini` files (196 of
  them, named by extension).
- **The live site, from outside**: what the table under "The server as it is" says; that no file
  type of the package is answered 403 there today; that the main site's front page neither
  frames the game nor shows a picture from it.

Not checked:

- Steps 1 to 6 were carried out on 2026-11-15: nginx accepted the configuration, and
  `tools/site-check.mjs` and `tools/legacy-check.mjs` passed against the public address. Later
  updates went through `tools/deploy-site.sh` (2.0.1, 2.0.2).
- **Firefox and Safari**: neither was run. Playwright's Firefox 146 and its Linux build of WebKit 26
  (Safari's engine, not Safari) were, once, against the development server and the packaged site
  behind `tools/serve-site.mjs` (2026-11-14): both got the page isolated and a world on screen from
  the package. To do on a real Mac and a real iPhone before the site goes live: **every world for
  ten minutes with the memory watched**. Three things were left as they are until then, because
  they were only seen in that Linux build: its web process dying while a world is drawn, its
  game-thread memory growing to about 1.7 GB before it is collected (a 32 MB allocation per second
  made it collect sooner there; not applied), and WebGL 2 in a worker being switched off in it
  (Safari 17 and later should have it). Details: `PLAN.md`, "Not verified".
- **A page that waits for its `load` event** before starting a game: do not add that. In Firefox
  the event can stay away after a page that just stopped a game, and the game then never starts.
- **The development port**: 4190 cannot be opened by Firefox or Safari (a restricted port); the
  development server now uses 4221. The public site on 443 is not affected.
- **A real network**. The delay was a fixed 25 ms per answer on one machine, with no limit on
  speed. About 11 to 14 MB have to arrive before a world starts.
- **Whether the server limits requests** (`limit_req`, fail2ban): not visible from outside.
- **Later in a world, and the change to the next world**: which files the game then waits for.
- This port has no page with the privacy text, the donation addresses and the links to website,
  YouTube and GitHub that the JavaScript port shows under Over. The old version keeps it.
