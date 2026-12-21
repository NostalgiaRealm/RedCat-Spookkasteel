#!/usr/bin/env node
// The game on a host with a request limit (docs/hosting.md "Requests", the shared rule
// web-host-request-limits.md). A SIMULATED limit: the packaged site (dist/site) served by
// tools/serve-site.mjs, which answers 429 or 503 past a number of requests per time window. Never
// run anything like this against the live site or someone else's host.
//   1. counts, without a limit: a cold start to the menu, a cold start into world 1 (Avontuur) up
//      to the running game, and the change to world 2 (the game's own "nextsave", cheats.js NEXT)
//   2. with a limit well below the cold start: 429 without Retry-After, 429 with Retry-After, 503.
//      Each run starts world 1 from an empty cache, plays on while the background download of its
//      later sounds is refused too, goes to world 2, plays there and saves (F5). Then every file the
//      game was given is read back from the browser's cache and compared with the site's file byte
//      for byte (no error page kept), and the files fetched one by one are counted against the run
//      without a limit
//   3. the server refuses everything during the change of world, until the game gives up and asks
//      the player; the server comes back, "Opnieuw proberen", world 2 runs
//   node tools/rate-limit-check.mjs [--site dist/site] [--limit 30/10] [--only counts,429,retry-after,503,all] [--out tools/out/rate-limit]
// Needs Playwright (tools/browsers.mjs). Muted, headless Chromium unless --browser says otherwise.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { serveSite } from './serve-site.mjs';
import { launch, engine, playwright } from './browsers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const k = args.indexOf('--' + n); return k >= 0 ? args[k + 1] : d; };
const SITE = path.resolve(ROOT, opt('site', 'dist/site'));
const OUT = path.resolve(ROOT, opt('out', 'tools/out/rate-limit'));
const [MAX, WINDOW_S] = String(opt('limit', '30/10')).split('/').map(Number);
const ONLY = String(opt('only', 'counts,429,retry-after,503,all')).split(',');
const PREFIX = '/redcatspookkasteel/';
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (ok, what, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? '  [' + detail + ']' : ''}`); return ok; };
const results = { engine, limit: { max: MAX, windowS: WINDOW_S }, runs: {} };

// A profile of its own on disk for each run (removed afterwards), with the browser's disk cache as a visitor has it: a
// context without a profile keeps its cache in memory and leaves out large answers such as the packs.
const ARGS = ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const persistent = engine === 'chromium' || engine === 'firefox';
const browser = persistent ? null : await launch({ args: ARGS });
const profiles = [];
const open = async () => {
  let context;
  if (persistent) {
    const dir = fs.mkdtempSync(path.join(OUT, 'profile-')); profiles.push(dir);
    context = await playwright()[engine].launchPersistentContext(dir, { headless: true, viewport: { width: 1024, height: 768 }, ...(engine === 'chromium' ? { args: ARGS } : { firefoxUserPrefs: { 'webgl.force-enabled': true, 'media.volume_scale': '0.0', 'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0 } }) });
  } else context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = context.pages()[0] || await context.newPage();
  const seen = { errors: [], stalled: 0 };
  page.on('pageerror', (e) => seen.errors.push(e.message));
  return { context, page, seen };
};
const state = (page) => page.evaluate(() => ({
  running: !!(window.RecompGame && window.RecompGame.running), crash: window.__crash ? window.__crash.message : null,
  fps: window.RecompGame && window.RecompGame.stats ? window.RecompGame.stats.fps : 0,
  world: window.RecompGame && window.RecompGame.cheats.state ? window.RecompGame.cheats.state.world : false,
  dialog: document.getElementById('server-wait') && document.getElementById('server-wait').open ? document.getElementById('server-wait-message').textContent : '',          // (a build before 2.0.3 has no such dialog)
  notice: (document.getElementById('game-notice') || {}).textContent || '',
}));
const counts = (log, from = 0, to = log.length) => {
  const part = log.slice(from, to);
  return { all: part.length, refused: part.filter((r) => r.status === 429 || r.status === 503).length, data: part.filter((r) => r.path.startsWith('data/')).length, single: part.filter((r) => r.path.startsWith('data/') && !r.path.startsWith('data/packs/') && r.status === 200).length };
};
/** Starts world 1 of an adventure and waits until it is played (the game's state 3) with frames. */
const startWorld1 = async (t, url, timeout) => {
  const t0 = Date.now();
  await t.page.goto(`${url}?autostart=1&world=1`);
  await t.page.waitForFunction(() => window.__crash || (window.RecompGame && window.RecompGame.running && window.RecompGame.cheats.state && window.RecompGame.cheats.state.world && window.RecompGame.stats && window.RecompGame.stats.fps > 0), null, { timeout, polling: 250 });
  return Date.now() - t0;
};
/** The game's "nextsave", then the fire key now and then for the results screen, until the next world is played. */
const nextWorld = async (t, site, timeout, onTick = null) => {
  const from = site.log.length;
  await t.page.evaluate(() => window.RecompGame.cheats.nextWorld());
  const t0 = Date.now();
  let left = false;
  while (Date.now() - t0 < timeout) {
    await t.page.waitForTimeout(1000);
    const s = await state(t.page);
    if (s.crash || !s.running) return { ok: false, why: s.crash || 'the game stopped', ms: Date.now() - t0 };
    if (onTick) await onTick(s);
    const w2 = site.log.slice(from).some((r) => /^data\/(packs\/w2\.|Levels\/lvl02)/i.test(r.path) && r.status === 200);
    if (!s.world) left = true;
    if (left && s.world && w2 && s.fps > 0) return { ok: true, ms: Date.now() - t0 };
    if (!s.dialog) { await t.page.keyboard.down('Control'); await t.page.waitForTimeout(150); await t.page.keyboard.up('Control'); }
  }
  return { ok: false, why: 'world 2 was not reached in time', ms: Date.now() - t0 };
};
const save = async (t) => {
  await t.page.keyboard.press('F5');
  const ok = await t.page.waitForFunction(() => /Opgeslagen/.test(document.body.innerText), null, { timeout: 60000 }).then(() => true, () => false);
  return ok;
};
/** Every file the game was given, read back from the browser's cache and compared with the site's own. */
const sameBytes = async (t, log) => {
  const paths = [...new Set(log.filter((r) => r.status === 200 && r.method === 'GET' && /^(data|app\/[^/]+\/game)\//.test(r.path)).map((r) => r.path))];
  const got = await t.page.evaluate(async (list) => {
    const out = {};
    for (const p of list) {
      try {
        const r = await fetch(p.split('/').map(encodeURIComponent).join('/'), { cache: 'only-if-cached', mode: 'same-origin' });
        if (!r.ok) { out[p] = 'HTTP ' + r.status; continue; }
        const sum = await crypto.subtle.digest('SHA-256', await r.arrayBuffer());
        out[p] = [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch (e) { out[p] = 'not in the cache'; }
    }
    return out;
  }, paths);
  const wrong = paths.filter((p) => got[p] !== createHash('sha256').update(fs.readFileSync(path.join(SITE, p))).digest('hex'));
  return { files: paths.length, wrong: wrong.map((p) => `${p}: ${got[p]}`) };
};

if (ONLY.includes('counts')) {
  console.log(`requests without a limit (${engine})`);
  const site = await serveSite({ root: SITE, port: 0, prefix: PREFIX });
  let t = await open();
  await t.page.goto(site.url + '?skipintro');
  await t.page.waitForFunction(() => window.__menu && window.__menu.mode === 'menu', null, { timeout: 60000 });
  await t.page.waitForTimeout(3000);
  const menu = counts(site.log);
  await t.context.close();
  t = await open();
  const mark = site.log.length;
  const ms = await startWorld1(t, site.url, 120000);
  await t.page.waitForTimeout(8000);
  const start = counts(site.log, mark);
  const mark2 = site.log.length;
  const change = await nextWorld(t, site, 120000);
  await t.page.waitForTimeout(8000);
  const toWorld2 = counts(site.log, mark2);
  const saved = await save(t);
  check(change.ok && saved, `cold start to the menu: ${menu.all} requests; into world 1 to playable input and 8 s of play: ${start.all} requests (${start.data} of game files, ${(ms / 1000).toFixed(1)} s); the change to world 2 and 8 s there: ${toWorld2.all} (${toWorld2.single} single game files); saved`, change.why || (saved ? '' : 'F5 did not save'));
  results.runs.counts = { menu, start, toWorld2, startMs: ms };
  results.baselineSingle = start.single + toWorld2.single;
  fs.writeFileSync(path.join(OUT, 'counts-log.json'), JSON.stringify(site.log));
  await t.context.close(); await site.close();
}

for (const [name, limit] of [['429', { status: 429 }], ['retry-after', { status: 429, retryAfter: 3 }], ['503', { status: 503 }]]) {
  if (!ONLY.includes(name)) continue;
  console.log(`\nlimit ${MAX} requests per ${WINDOW_S} s, answer ${limit.status}${limit.retryAfter ? ' with Retry-After: ' + limit.retryAfter : ' without Retry-After'} (simulated)`);
  const site = await serveSite({ root: SITE, port: 0, prefix: PREFIX, limit: { max: MAX, windowMs: WINDOW_S * 1000, ...limit } });
  const t = await open();
  let ms = 0, err = '';
  try { ms = await startWorld1(t, site.url, 600000); } catch (e) { err = e.message.split('\n')[0]; }
  let s = await state(t.page);
  const start = counts(site.log);
  check(!err && !s.crash && s.running, `world 1 from an empty cache reaches playable input: ${start.all} requests, ${start.refused} of them refused, ${(ms / 1000).toFixed(0)} s`, err || s.crash || '');
  await t.page.waitForTimeout(15000);          // the later sounds are fetched in the background meanwhile, refused as well
  // the window's requests used up just before the change, so that the change itself is refused first
  await t.page.evaluate(async (n) => { for (let k = 0; k < n; k++) await fetch('build.json?x=' + k, { cache: 'no-store' }).catch(() => {}); }, MAX + 2);
  const mark = site.log.length;
  const change = await nextWorld(t, site, 600000);
  await t.page.waitForTimeout(10000);
  s = await state(t.page);
  const toWorld2 = counts(site.log, mark);
  check(change.ok && s.running && !s.crash, `the change to world 2 under the limit: ${toWorld2.all} requests, ${toWorld2.refused} refused, ${(change.ms / 1000).toFixed(0)} s; world 2 is played`, change.why || s.crash || '');
  const saved = await save(t);
  check(saved, 'F5 saves in world 2');
  site.limit.max = 1e9;          // reading the cache back is no part of the test
  const same = await sameBytes(t, site.log);
  check(same.wrong.length === 0, `every game file given to the game (${same.files}) is in the browser's cache byte for byte as on the server; no error page was kept`, same.wrong.slice(0, 3).join(' | '));
  const single = start.single + toWorld2.single;
  if (results.baselineSingle !== undefined) check(single <= results.baselineSingle, `files fetched one by one (the game waiting for each): ${single}, without a limit ${results.baselineSingle}`);
  const busySeen = start.refused > 0;
  check(busySeen, 'requests were really refused in this run');
  results.runs[name] = { start, toWorld2, startMs: ms, changeMs: change.ms, saved, same: same.files, single };
  await t.context.close(); await site.close();
}

if (ONLY.includes('all')) {
  console.log('\nthe server refuses everything during the change of world, then comes back (simulated)');
  const site = await serveSite({ root: SITE, port: 0, prefix: PREFIX, limit: { max: 1e9, windowMs: 1000 } });
  const t = await open();
  await startWorld1(t, site.url, 120000);
  await t.page.waitForTimeout(5000);
  let asked = '';
  site.limit.all = true;
  const change = await nextWorld(t, site, 400000, async (s) => {
    if (s.dialog && !asked) {
      asked = s.dialog;
      await t.page.screenshot({ path: path.join(OUT, 'server-wait.png') });
      site.limit.all = false;
      await t.page.click('#server-wait-retry');
    }
  });
  check(!!asked && /data\//.test(asked), 'after the waits the player is asked, with the file named', asked);
  check(change.ok, `"Opnieuw proberen" after the server came back: world 2 is played (${(change.ms / 1000).toFixed(0)} s in all)`, change.why || '');
  const saved = await save(t);
  check(saved, 'F5 saves in world 2');
  results.runs.all = { asked, changeMs: change.ms, saved };
  await t.context.close(); await site.close();
}

if (browser) await browser.close();
for (const dir of profiles) fs.rmSync(dir, { recursive: true, force: true });
fs.writeFileSync(path.join(OUT, `results-${engine}.json`), JSON.stringify(results, null, 1));
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
