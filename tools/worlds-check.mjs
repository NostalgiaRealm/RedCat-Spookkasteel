#!/usr/bin/env node
// A short smoke test of the worlds besides the Forest (the testing rule: each other level entered briefly; the Forest
// itself is played through by tools/forest-plugin.mjs). Per world, in a new browser profile: started from the page
// (?autostart=1&world=N, the same start the menu's world choice makes), the opening scene skipped by a two-second
// hold of E as a player would, then:
//   - the world runs and RedCat is in control, no crash, no error on the page
//   - the picture is drawn (a screenshot of the page: lit and many colours)
//   - sound is heard (the game's sounds through the page: one at least with a gain)
//   - input: Up held for two seconds moves RedCat (the speed the page is told)
// The server must be running (node tools/serve.mjs).
//   node tools/worlds-check.mjs [--url http://127.0.0.1:4221/] [--browser chromium|firefox|webkit] [--worlds 2,3,4,5] [--out tools/out/worlds]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, DEV_URL, engine, webProcessDeaths } from './browsers.mjs';
import { decodePng, pictureStats } from './picture.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const opt = (n, d) => { const k = process.argv.indexOf('--' + n); return k < 0 ? d : process.argv[k + 1]; };
const url = opt('url', DEV_URL), out = path.resolve(opt('out', path.join(ROOT, 'tools/out/worlds')));
const worlds = opt('worlds', '2,3,4,5').split(',').map(Number);
const NAMES = { 1: 'Bos', 2: 'Kasteel', 3: 'Kerkhof', 4: 'Grotten', 5: 'Toren' };
fs.mkdirSync(out, { recursive: true });
let failed = 0;
const check = (ok, what, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? '  [' + detail + ']' : ''}`); };

const browser = await launch({ args: engine === 'chromium' ? ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] });
async function smoke(w) {
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 200)); });
  // a copy on another website: everything from that website (blob: and data: are made by the page itself)
  const origin = new URL(url).origin, elsewhere = [];
  let fromHere = 0;
  page.on('response', (r) => { const u = new URL(r.url()); if (u.protocol === 'blob:' || u.protocol === 'data:') return; if (u.origin === origin) fromHere++; else elsewhere.push(r.url()); });
  const name = `world ${w} (${NAMES[w]})`;
  const t0 = Date.now();
  await page.goto(`${url}?autostart=1&world=${w}`);
  const inControl = () => page.evaluate(() => { const g = window.RecompGame; return !!(g && g.running && g.stats && g.stats.control && g.stats.cheats && g.stats.cheats.world); });
  let control = false;
  for (let k = 0; k < 90 && !control; k++) {
    if (await page.evaluate(() => !!window.__crash)) break;
    // twice, two seconds apart and with no scene: the game reports control for a moment before an opening scene begins
    if (await inControl()) { await page.waitForTimeout(2000); control = await inControl() && await page.evaluate(() => window.RecompGame.scene().cut === 0); }
    if (control) break;
    // a scene: the port's skip (hold E two seconds), as a player would
    if (k >= 6 && k % 6 === 0 && await page.evaluate(() => { const g = window.RecompGame; return !!(g && g.running && g.scene && (g.scene().cut === 1 || g.scene().cut === 2) && !g.scene().nested); })) {
      await page.keyboard.down('KeyE'); await page.waitForTimeout(2300); await page.keyboard.up('KeyE');
    }
    await page.waitForTimeout(2000);
  }
  const crash = await page.evaluate(() => window.__crash ? window.__crash.message : null);
  check(control && !crash, `${name}: loads and RedCat is in control`, `${((Date.now() - t0) / 1000).toFixed(0)} s${crash ? ', crash: ' + crash : ''}`);
  if (!control) { await page.screenshot({ path: path.join(out, `world${w}-no-control.png`) }); await context.close(); return; }
  await page.waitForTimeout(1500);
  const shot = path.join(out, `world${w}.png`);
  await page.screenshot({ path: shot });
  const pic = pictureStats(decodePng(fs.readFileSync(shot)));
  check(pic.lit > 40 && pic.colours > 60, `${name}: the picture is drawn`, `${pic.lit}% lit, ${pic.colours} colours, ${path.relative(ROOT, shot)}`);
  const heard = await page.evaluate(() => window.RecompGame.audioState().filter((s) => s.gain > 0.0001).map((s) => s.name.split('\\').pop().toLowerCase()));
  check(heard.length > 0, `${name}: sound is heard`, heard.slice(0, 5).join(' '));
  let speed = 0;
  await page.keyboard.down('ArrowUp');
  for (let k = 0; k < 20; k++) { await page.waitForTimeout(100); speed = Math.max(speed, await page.evaluate(() => (window.RecompGame.stats && window.RecompGame.stats.speed) || 0)); }
  await page.keyboard.up('ArrowUp');
  check(speed > 100, `${name}: Up moves RedCat`, `speed up to ${speed}`);
  await page.waitForTimeout(500);
  check(problems.length === 0 && await page.evaluate(() => window.RecompGame.running && !window.__crash), `${name}: still running, no error on the page`, problems.slice(0, 3).join(' | '));
  check(elsewhere.length === 0, `${name}: every file from ${origin}`, elsewhere.length ? elsewhere.slice(0, 3).join(' | ') : `${fromHere} answers`);
  await context.close();
}
// Playwright's Linux WebKit loses its web process at random while a world is drawn (docs/functional-parity.md, PLAN.md
// milestone 31; not Safari): such a world is tried once more, and the loss is said
for (const w of worlds) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const deaths = webProcessDeaths(), before = failed;
    try { await smoke(w); break; } catch (e) {
      if (webProcessDeaths() > deaths && attempt === 1) { failed = before; console.log(`     world ${w}: the web process died (${engine}), tried again`); continue; }
      check(false, `world ${w}: the check could not go on`, e.message.split('\n')[0]);
      break;
    }
  }
}
await browser.close();
console.log(failed ? `${failed} check(s) failed (${engine})` : `all checks passed (${engine})`);
process.exit(failed ? 1 : 0);
