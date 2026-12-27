#!/usr/bin/env node
// Website upgrade rehearsal (AGENTS.md "Website upgrades for returning players and open tabs"; the shared rule
// website-updates.md). Chromium with a persistent disposable profile (real HTTP and disk cache, muted) on the real
// address https://games.nostalgiarealm.com/redcatspookkasteel/. With --map that host goes to a local staging server
// (a browser-only host rule; its throwaway certificate trusted by SPKI, so the disk cache works as on the site);
// without --map it is the live site. Real clicks and keys through the page's own menu; no injected saves, no mocked
// answers. Which build a page runs: the revision in its scripts' address (app/<revision>/).
//   --step old     the old build: the two movies cut short by a key and a click (part of each cached); a new player
//                  "Upgrade"; Instellingen: MSAA 2x (Geavanceerd) and the frame counter (Meer instellingen); Avontuur on Normaal,
//                  the Forest's opening scene skipped, RedCat walked, the supplies cheat through the settings (score
//                  and potions to keep), F5, Spel stoppen; the browser closed
//   --step tab     another profile, player "Tab", the Forest in an adventure, then left open (--wait-file: the switch
//                  happens meanwhile); then without a reload: walk, F5, Spel stoppen, the cheat that opens all
//                  Griezelplekken, Snelspel in the Graveyard (never loaded in this profile): all from the old build's
//                  files; then a reload, which must bring the new build
//   --step return  the "old" profile after the switch: the new build; player, settings and the saved place kept;
//                  the movies played longer (new ranges); Avontuur goes on from the old build's save state with its score;
//                  walk, F5, Spel stoppen; the browser closed and opened again (kept again); then Snelspel in the
//                  Caves (never loaded) with the cheat
//   --step again   the "old" profile once more after the movies' validators changed on the same bytes: the movies,
//                  Avontuur on from the saved place
//   --step clean   a new profile on the new build: a new player, the Forest in an adventure, walk, F5
//   node tools/upgrade-check.mjs --step S --profile DIR --out DIR --old REV --new REV [--map 127.0.0.1:8446 --spki B64]
//        [--wait-file F]
import fs from 'node:fs';
import path from 'node:path';
import { playwright } from './browsers.mjs';

const opt = (n, d) => { const k = process.argv.indexOf('--' + n); return k < 0 ? d : process.argv[k + 1]; };
const step = opt('step'), profile = opt('profile'), out = opt('out', 'tools/out/upgrade'), map = opt('map'), spki = opt('spki');
const waitFile = opt('wait-file'), OLD = opt('old'), NEW = opt('new');
const base = opt('base', 'https://games.nostalgiarealm.com/redcatspookkasteel/');
fs.mkdirSync(out, { recursive: true });
const report = { step, map: map || 'live', started: new Date().toISOString(), checks: [], notes: [], plays: [] };
const check = (name, ok, info) => { report.checks.push({ name, ok: !!ok, info }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${step}: ${name} ${JSON.stringify(info ?? '')}`.slice(0, 700)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ctx, page, requests = [], started = [], mark = 0, smark = 0;   // mark, smark: requests answered and started before the last game's menu choice
const setMark = () => { mark = requests.length; smark = started.length; };
async function launch() {
  const args = ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
  if (map) args.push(`--host-resolver-rules=MAP games.nostalgiarealm.com ${map}`, `--ignore-certificate-errors-spki-list=${spki}`);
  ctx = await playwright().chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 1280, height: 960 }, args });
  page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', (e) => report.notes.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') report.notes.push('console: ' + m.text()); });
  // the page's and the workers' requests (a worker's requests reach the context, not the page)
  // the entry goes in at once, in the order the answers came; its sizes follow (slow for a large pack)
  // started: a world's pack is streamed by the game thread, its request finishes only when that game ends
  ctx.on('request', (req) => started.push(req.url().replace(base, '')));
  ctx.on('requestfinished', async (req) => {
    const e = { url: req.url().replace(base, ''), range: req.headers().range, ifRange: req.headers()['if-range'] };
    requests.push(e);
    const r = await req.response().catch(() => null);
    const s = await req.sizes().catch(() => null);
    const h = r ? await r.allHeaders().catch(() => ({})) : {};
    Object.assign(e, { status: r ? r.status() : null, contentRange: h['content-range'], etag: h.etag, lastModified: h['last-modified'], bytes: s ? s.responseBodySize : null });
  });
  ctx.on('requestfailed', (req) => { if (!/favicon/.test(req.url())) report.notes.push('requestfailed: ' + req.url().replace(base, '') + ' ' + req.failure()?.errorText); });
}
const shot = (name) => page.screenshot({ path: path.join(out, `${step}-${name}.png`) }).catch(() => {});
const revision = () => page.evaluate(() => [...document.scripts].map((s) => s.getAttribute('src') || '').map((s) => (s.match(/app\/([0-9a-f]{12})\//) || [])[1]).find(Boolean) || null);
const until = (fn, arg, timeout = 120000) => page.waitForFunction(fn, arg, { timeout, polling: 200 });
const pageName = () => page.evaluate(() => window.__menu && window.__menu.page);
const act = (sel) => page.click(sel);
const visible = (sel, timeout = 30000) => page.waitForSelector(sel, { state: 'visible', timeout });
async function choose(choice) { await act(`[data-menu-choice="${choice}"]`); await act('#native-next'); }
const settings = () => page.evaluate(() => ({ msaa: window.RecompGame.settings.get('msaa'), showFps: window.RecompGame.settings.get('showFps'), unlockAll: window.RecompGame.settings.get('unlockAll') }));
const player = () => page.evaluate(() => { const g = window.RecompGame, n = g.players.current; return n == null ? null : { n, ...g.players.get(n) }; });
const saveInfo = () => page.evaluate(() => window.RecompGame.saveInfo(window.RecompGame.players.current));
const cheatState = () => page.evaluate(() => window.RecompGame.cheats.state || null);

/** From the address to the Hoofdmenu: the leader cut by a key after `leader` ms, the intro by a click after `intro` ms. */
async function toMenu({ leader = 1500, intro = 2500 } = {}) {
  await until(() => window.__menu && (window.__menu.movies.name || window.__menu.mode === 'menu'), null, 120000);
  report.revision = report.revision || await revision();
  if (await page.evaluate(() => window.__menu.movies.name === 'davilex')) { await sleep(leader); await page.keyboard.press('Shift'); }
  await until(() => window.__menu.movies.name === 'intronl' || window.__menu.mode === 'menu', null, 30000);
  if (await page.evaluate(() => window.__menu.movies.name === 'intronl')) { await sleep(intro); await page.mouse.click(400, 300, { button: 'right' }); }
  await until(() => window.__menu.mode === 'menu', null, 30000);
}
async function newPlayer(name) {
  await visible('#player-name-dialog[open]');
  await page.fill('#player-name', name);
  await act('#player-name-save');
  await visible('#player-list[open] .player-choice');
  await act('#player-select');
  await page.waitForSelector('#player-list:not([open])', { state: 'attached' });
}
/** Instellingen (the menu's): Geavanceerd > MSAA 2x; Meer instellingen > the frame counter; OK; Toepassen. */
async function settingsThroughMenu() {
  await act('#open-settings');
  await act('#open-advanced-settings');
  await page.selectOption('#msaa', '2');
  await shot('geavanceerd');
  await act('[data-settings-page="advanced"] [data-settings-action="back"]');
  await act('#open-more-settings');
  await page.check('#show-fps');
  await shot('meer-instellingen');
  await act('[data-settings-page="more"] [data-settings-action="ok"]');      // keeps and closes the settings
  await sleep(500);
  if (await page.isVisible('#apply-settings')) await act('#apply-settings');
  await page.waitForSelector('#settings:not([open])', { state: 'attached' });
}
/** The cheat page through the settings: the supplies (in a game) or all Griezelplekken (in the menu). */
async function cheat(id) {
  if (await page.evaluate(() => window.__menu.mode === 'game')) { await page.keyboard.press('F10'); await visible('#settings[open] #settings-stop-game'); } else await act('#open-settings');
  await act('#open-cheats');
  if (id === 'cheat-supplies') await act('#cheat-supplies'); else await page.check('#' + id);
  await page.keyboard.press('Escape');
  await visible('#apply-settings');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#settings:not([open])', { state: 'attached' });
}
/** A game started from the menu: running, the world's opening scene skipped by holding E (the port's skip), RedCat in
 *  control; Up held 3 s; what was fetched meanwhile. */
async function play(label) {
  const before = mark, t0 = Date.now();
  await until(() => document.documentElement.classList.contains('game-running'), null, 120000);
  let control = false;
  for (let k = 0; k < 60 && !control; k++) {
    // twice, two seconds apart and with no scene: the game reports control for a moment before an opening scene begins
    const inControl = () => page.evaluate(() => { const g = window.RecompGame; return !!(g.running && g.stats && g.stats.control); });
    if (await inControl()) { await sleep(2000); control = await inControl() && await page.evaluate(() => window.RecompGame.scene().cut === 0); }
    if (control) break;
    if (k >= 3 && k % 3 === 0 && await page.evaluate(() => { const g = window.RecompGame; return !!(g.running && g.scene && (g.scene().cut === 1 || g.scene().cut === 2) && !g.scene().nested); })) {
      await page.keyboard.down('KeyE'); await sleep(2300); await page.keyboard.up('KeyE');
    }
    await sleep(2000);
  }
  const ms = Date.now() - t0;
  let speed = 0;
  await page.keyboard.down('ArrowUp');
  for (let k = 0; k < 30; k++) { await sleep(100); speed = Math.max(speed, await page.evaluate(() => (window.RecompGame.stats && window.RecompGame.stats.speed) || 0)); }
  await page.keyboard.up('ArrowUp');
  const heard = await page.evaluate(() => window.RecompGame.audioState().filter((s) => s.gain > 0.0001).map((s) => s.name.split('\\').pop().toLowerCase()));
  await shot(label);
  const got = requests.slice(before);
  const r = {
    label, control, ms, speed, heard: heard.slice(0, 6), world: worldOf(started.slice(smark)),
    requests: got.length, bytes: got.reduce((s, x) => s + (x.bytes || 0), 0), statuses: got.reduce((m, x) => ((m[x.status] = (m[x.status] || 0) + 1), m), {}),
    revisions: [...new Set(got.filter((x) => x.url.startsWith('app/')).map((x) => x.url.split('/')[1]))],
    packs: started.slice(smark).filter((u) => u.startsWith('data/packs/')).length, dataFiles: got.filter((x) => x.url.startsWith('data/') && !x.url.startsWith('data/packs/')).length,
  };
  report.plays.push(r);
  return r;
}
/** Which world a game start asked for (requests started): its pack (2.0.3: data/packs/wN.<hash>.pack) or its map (2.0.2: data/Levels/lvl0<N-1>a.bsp).
 *  null when it came from the browser's cache only. */
function worldOf(urls) {
  for (const u of urls) { const m = u.match(/^data\/packs\/w(\d)\./) || u.match(/^data\/Levels\/lvl0(\d)a\.bsp/i); if (m) return /packs/.test(u) ? +m[1] : +m[1] + 1; }
  return null;
}
const playOk = (r) => r.control && r.speed > 100 && r.heard.length > 0 && !r.statuses['404'] && !r.statuses['500'];
async function f5() {
  const was = (await saveInfo())?.savedAt || 0;
  await page.keyboard.press('F5');
  for (let k = 0; k < 60; k++) { await sleep(1000); const i = await saveInfo(); if (i && i.savedAt > was) return i; }
  return null;
}
async function stopGame() {
  await act('#menu-gear');
  await visible('#settings[open] #settings-stop-game');
  await act('#settings-stop-game');
  await until(() => window.__menu.mode === 'menu' && !document.getElementById('menu').hidden, null, 90000);
}
async function snelspel(card) {
  setMark();                               // from the choice on: 2.0.3 fetches a world's packs when Startinfo opens
  await choose('quickplay');
  await until(() => [...document.querySelectorAll('#level-list .level-card')].every((x) => !x.disabled), null, 10000).catch(() => {});
  await act(`#level-list .level-card:nth-child(${card})`);
  await act('#native-next');
  if (await pageName() !== 'startinfo') await act('#native-next');
  await act('#native-start');
}
async function adventureNew(difficulty = 1) {
  setMark();
  await choose('adventure');
  if (await pageName() === 'difficulty') { await act(`.native-difficulty[data-difficulty="${difficulty}"]`); await act('#native-next'); }
  await act('#native-start');
}
const mediaRanges = () => requests.filter((x) => /^assets\/media\//.test(x.url)).map((x) => `${x.status} ${x.url.split('/').pop()} ${x.range || 'whole'}${x.ifRange ? ' if-range ' + x.ifRange : ''} -> ${x.contentRange || '-'} ${x.bytes}`);

try {
  await launch();
  await page.goto(base);
  if (step === 'old' || step === 'tab') {
    await toMenu();
    check(`runs the old build (${OLD})`, report.revision === OLD, report.revision);
    await newPlayer(step === 'old' ? 'Upgrade' : 'Tab');
    if (step === 'old') {
      await settingsThroughMenu();
      report.settings = await settings();
      check('old: MSAA 2x and the frame counter set through the settings', Number(report.settings.msaa) === 2 && report.settings.showFps, report.settings);
    }
    await adventureNew(1);
    const a = await play(step + '-forest');
    check(`${step}: the Forest in an adventure on Normaal: control, walking, sound`, playOk(a) && a.revisions.every((x) => x === OLD), a);
    if (step === 'old') {
      await cheat('cheat-supplies');
      await sleep(2500);
      report.cheat = await cheatState();
      report.saved = await f5();
      check('old: supplies (score, potions) and F5: a save state of world 1', report.cheat && report.cheat.potions >= 100 && report.saved && report.saved.world === 1, { cheat: report.cheat, saved: report.saved });
      await stopGame();
      report.savedAfterStop = await saveInfo();
      // what the update must keep: on a slow machine the game itself lowers the render scale and switches MSAA off
      report.settingsAtEnd = await settings();
      report.player = await player();
      check('old: Spel stoppen left the save state; the player file', !!report.savedAfterStop, { save: report.savedAfterStop, player: report.player });
      report.media = mediaRanges();
    } else {
      fs.writeFileSync(path.join(out, 'tab-ready'), new Date().toISOString());
      console.log('tab: the old build is open in the Forest; waiting for the switch');
      while (!fs.existsSync(waitFile)) await sleep(1000);
      report.notes.push('switch seen at ' + new Date().toISOString());
      await sleep(3000);
      const before = requests.length;
      check('open tab: still the old build after the switch, game running', (await revision()) === OLD && await page.evaluate(() => window.RecompGame.running), await revision());
      let speed = 0;
      await page.keyboard.down('ArrowUp');
      for (let k = 0; k < 20; k++) { await sleep(100); speed = Math.max(speed, await page.evaluate(() => (window.RecompGame.stats && window.RecompGame.stats.speed) || 0)); }
      await page.keyboard.up('ArrowUp');
      const saved = await f5();
      check('open tab: the old game goes on (walks) and F5 saves after the switch', speed > 100 && saved && saved.world === 1, { speed, saved });
      await stopGame();
      await cheat('cheat-unlock-levels');
      await snelspel(3);
      const g = await play('tab-graveyard');
      const got = requests.slice(before);
      check('open tab: Snelspel in the Graveyard (never loaded here) from the old build\'s files only', playOk(g) && g.world === 3 && got.filter((x) => x.url.startsWith('app/')).every((x) => x.url.split('/')[1] === OLD), g);
      await stopGame();
      await page.reload();
      await toMenu();
      report.revision = await revision();
      check('open tab: a reload brings the new build, player "Tab" kept', report.revision === NEW && (await player())?.name === 'Tab', { revision: report.revision, player: (await player())?.name });
    }
  } else if (step === 'return') {
    const kept = JSON.parse(fs.readFileSync(path.join(out, 'old.json'), 'utf8')).settingsAtEnd;
    await toMenu({ leader: 6000, intro: 8000 });
    check(`runs the new build (${NEW})`, report.revision === NEW, report.revision);
    report.player = await player();
    report.settings = await settings();
    report.saved = await saveInfo();
    check('returning: player "Upgrade", MSAA and the frame counter as the old build left them, the saved place kept', report.player?.name === 'Upgrade' && Number(report.settings.msaa) === Number(kept.msaa) && report.settings.showFps && !!report.saved, { player: report.player?.name, settings: report.settings, saved: report.saved });
    report.mediaBefore = mediaRanges();
    setMark();
    await choose('adventure');
    check('returning: Avontuur goes straight to Startinfo (a saved adventure)', await pageName() === 'startinfo', await pageName());
    await act('#native-start');
    const c = await play('return-continued');
    await sleep(2500);
    const cs = await cheatState();
    const notice = await page.evaluate(() => document.getElementById('status')?.textContent || '');
    check('returning: the save state of the old build goes on in the new build, with its score and potions, new build only', playOk(c) && cs && cs.potions >= 100 && cs.score >= 9000 && c.revisions.every((x) => x === NEW), { ...c, cheat: cs, notice });
    const saved = await f5();
    check('returning: F5 in the new build', saved && saved.savedAt > (report.saved?.savedAt || 0), saved);
    await stopGame();
    const closed = await settings();
    await ctx.close(); requests = []; started = []; setMark();
    await launch();
    await page.goto(base);
    await toMenu();
    const p2 = await player(), s2 = await settings(), i2 = await saveInfo();
    check('returning: closed and opened again: player, settings, saved place kept', p2?.name === 'Upgrade' && Number(s2.msaa) === Number(closed.msaa) && s2.showFps && i2 && i2.savedAt >= saved.savedAt, { player: p2?.name, settings: s2, saved: i2 });
    await cheat('cheat-unlock-levels');
    await snelspel(4);
    const v = await play('return-caves');
    check('returning: Snelspel in the Caves (never loaded here): packs of the new build, sound, walking', playOk(v) && v.world === 4 && v.packs > 0 && v.revisions.every((x) => x === NEW), v);
    await stopGame();
    report.media = mediaRanges();
  } else if (step === 'again') {
    await toMenu({ leader: 4000, intro: 4000 });
    check(`runs the new build (${NEW})`, report.revision === NEW, report.revision);
    report.media = mediaRanges();
    setMark();
    await choose('adventure');
    await act('#native-start');
    const c = await play('again-continued');
    check('validators changed on the same bytes: the movies play, Avontuur goes on, walking and sound', playOk(c), { ...c, media: report.media });
    await stopGame();
  } else if (step === 'clean') {
    await toMenu();
    check(`runs the new build (${NEW})`, report.revision === NEW, report.revision);
    await newPlayer('Nieuw');
    await adventureNew(1);
    const a = await play('clean-forest');
    const saved = await f5();
    check('clean: a new player, the Forest in an adventure: control, walking, sound, packs, F5', playOk(a) && a.packs > 0 && a.world === 1 && saved && saved.world === 1, { ...a, saved });
    await stopGame();
  }
  const errs = report.notes.filter((n) => /^(pageerror|console)/.test(n) && !/classic\/index\.html/.test(n));
  check('no page errors', errs.length === 0, errs.slice(0, 5));
} catch (e) {
  report.error = e.message;
  check('ran to the end', false, e.message.split('\n')[0]);
  await shot('error');
} finally {
  report.ended = new Date().toISOString();
  report.requests = requests;
  fs.writeFileSync(path.join(out, `${step}.json`), JSON.stringify(report, null, 1));
  await ctx?.close().catch(() => {});
}
process.exit(report.checks.every((c) => c.ok) ? 0 : 1);
