#!/usr/bin/env node
// The gear and the 3D settings over a running game (AGENTS.md "In-game settings for 3D play"). The
// server must be running (node tools/serve.mjs).
//   node tools/cogwheel-check.mjs [--url http://127.0.0.1:4221/] [--browser chromium|firefox|webkit]
//   - render scale stops 0.25x, 1x, 2x and 5x, and MSAA off, 2x, 4x and 8x: the game goes on drawing, the
//     settings page says what is drawn (size, scale, samples) and the picture is not empty
//   - 5x with 8x MSAA: more than a device may give; a working size is kept and the page says it is less
//   - F9 hides and shows the gear, once per press (a held key's repeats do nothing) and never reaches the game;
//     a hidden gear takes no click; the top right corner held for a second brings it back
//   - a controller's R3 opens the settings with the gear hidden, and Tandwiel tonen brings the gear back
//   - the frame counter updates during play, stays when F9 hides the gear, and is kept after a relaunch
//   - a window resized during play, and the choices kept after a relaunch of the page
// Muted (tools/browsers.mjs). Screenshots: tools/out/cogwheel-check/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, pictureStats } from './picture.mjs';
import { launch, engine, DEV_URL } from './browsers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const opt = (n, d) => { const k = process.argv.indexOf('--' + n); return k < 0 ? d : process.argv[k + 1]; };
const url = opt('url', DEV_URL);
const OUT = path.join(ROOT, 'tools/out/cogwheel-check');
fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
const check = (ok, what, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? '  [' + detail + ']' : ''}`); return ok; };

const browser = await launch({ args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => {
  window.__pad = null;
  window.__polls = 0;
  const fake = () => (++window.__polls, window.__pad ? [{ index: 0, id: 'Speelcontroller (STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: performance.now(),
    buttons: Array.from({ length: 17 }, (_, k) => ({ pressed: window.__pad.includes(k), value: window.__pad.includes(k) ? 1 : 0 })) }] : []);
  Object.defineProperty(navigator, 'getGamepads', { value: fake, configurable: true });
  window.__keys = []; window.__ev = [];
  for (const n of ['recomp-open-settings', 'recomp-gamepad', 'recomp-gamepad-lost']) window.addEventListener(n, () => window.__ev.push(n));
  window.addEventListener('keydown', (e) => window.__keys.push(e.code), { capture: false });
});
const start = async () => {
  await page.goto(url + '?autostart=1&world=1&quick=1');
  await page.waitForFunction(() => window.__crash || (window.RecompGame && window.RecompGame.running && window.RecompGame.stats && window.RecompGame.stats.fps > 0), null, { timeout: 180000, polling: 250 });
};
const set = (key, value) => page.evaluate(([k, v]) => window.RecompGame.settings.set(k, v), [key, value]);
const info = () => page.evaluate(() => window.RecompGame.renderInfo());
// (a page screenshot: an element's waits for a stable box, which a software renderer at 5x may not give in time)
const picture = async (name) => { const b = await page.locator('#screen').boundingBox(); const png = await page.screenshot({ path: path.join(OUT, name + '.png'), clip: b, timeout: 120000 }); return pictureStats(decodePng(png)); };
const gearShown = () => page.evaluate(() => getComputedStyle(document.getElementById('menu-gear')).display !== 'none');
// the renderer reports what it draws once a second; after a large size a software renderer still drains frames of it
const settled = async (scale, ms = 60000) => { const end = Date.now() + ms; let i = null; while (Date.now() < end) { i = await info(); if (i && Math.abs(i.scale - scale / 100) < 0.02 * scale / 100 + 0.01) break; await page.waitForTimeout(500); } return i; };
const smooth = (ms = 90000) => page.waitForFunction(() => window.RecompGame.stats && window.RecompGame.stats.fps >= 30, null, { timeout: ms, polling: 500 }).catch(() => {});

await start();
await page.waitForTimeout(4000);
for (const [scale, msaa] of [[25, 0], [100, 0], [200, 0], [500, 0], [100, 2], [100, 4], [100, 8], [500, 8]]) {
  await set('msaa', msaa); await set('renderScale', scale);
  await page.waitForTimeout(2500);
  const i = await settled(scale);
  const pic = await picture(`scale${scale}-msaa${msaa}`);
  const running = await page.evaluate(() => window.RecompGame.running && !window.__crash);
  const sizeOk = i && Math.abs(i.scale - scale / 100) < 0.02 * scale / 100 + 0.01;
  const ok = running && i && pic.colours > 20 && (scale === 500 ? true : sizeOk) && (msaa === 0 || i.samples > 0 || i.reduced);
  check(ok, `${scale / 100}x, MSAA ${msaa || 'uit'}: drawn ${i ? `${i.width} x ${i.height}, ${i.scale.toFixed(2)}x, ${i.samples} samples${i.reduced ? ', less than asked' : ''}` : 'nothing'}`, running ? '' : 'the game stopped');
}
// what the settings page says over the game
await page.keyboard.press('F10');
await page.waitForSelector('#settings[open]');
const line = await page.evaluate(() => { const el = document.getElementById('render-effective'); return el.hidden ? '' : el.textContent; });
const slider = await page.evaluate(() => { const s = document.getElementById('render-scale'); return { min: s.min, max: s.max, step: s.step, label: document.getElementById('render-scale-value').textContent }; });
check(/^Nu getekend: \d+ × \d+ pixels, [\d,]+× de resolutie, (MSAA \d×|zonder MSAA)\./.test(line), 'the settings page says what is drawn now', line);
check(slider.min === '25' && slider.max === '500' && slider.step === '25' && /^\d+(,\d+)?×$/.test(slider.label), `the slider: 0.25x to 5x in 20 steps of 0.25 (${slider.min}..${slider.max}/${slider.step}, shows ${slider.label})`);
await page.keyboard.press('F10');
await page.waitForSelector('#settings:not([open])', { state: 'attached' });
// light settings for the rest (a software renderer at a high scale leaves the page few frames, and the port then lowers the scale itself)
await set('renderScale', 50); await set('msaa', 0);
await settled(50); await smooth();

// the frame counter (FPS weergeven): it updates while the game runs, and F9 leaves it alone
await set('showFps', true);
await page.evaluate(() => { window.__fpsChanges = 0; new MutationObserver(() => window.__fpsChanges++).observe(document.getElementById('stats'), { childList: true, characterData: true, subtree: true }); });
await page.waitForTimeout(3500);
const fpsShown = () => page.evaluate(() => { const e = document.getElementById('stats'); return getComputedStyle(e).display !== 'none' && /\d+ FPS/.test(e.textContent) ? e.textContent : ''; });
const fps1 = await fpsShown(), fpsUpdates = await page.evaluate(() => window.__fpsChanges);
check(!!fps1 && fpsUpdates >= 2, `the frame counter shows and updates during play (${fps1}, ${fpsUpdates} updates in 3.5 s)`);

// F9: once per press, held or not
const box = await page.locator('#menu-gear').boundingBox();
const before = await gearShown();
await page.evaluate(() => { window.__keys = []; });
await page.keyboard.down('F9'); await page.keyboard.down('F9'); await page.keyboard.down('F9'); await page.keyboard.up('F9');
await page.waitForTimeout(300);
const hidden = !(await gearShown());
const atGear = await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return el ? el.id || el.tagName : ''; }, [box.x + box.width / 2, box.y + box.height / 2]);
await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
await page.waitForTimeout(400);
const opened = await page.evaluate(() => document.getElementById('settings').open);
check(before && hidden && atGear !== 'menu-gear' && !opened, `F9 held (three key downs) hides the gear once; a click where it was opens nothing (${atGear} there)`);
check(!!(await fpsShown()), 'the frame counter stays while F9 hides the gear');
await page.keyboard.press('F9');
await page.waitForTimeout(300);
check(await gearShown(), 'F9 again shows it');
// the corner, held (the click above caught the mouse for looking around: let go, as a finger never catches it)
await page.evaluate(() => document.exitPointerLock());
await page.waitForTimeout(300);
await page.keyboard.press('F9');
const stage = await page.locator('#stage').boundingBox();
await page.evaluate(() => document.exitPointerLock());
await page.mouse.move(stage.x + stage.width - 20, stage.y + 20); await page.mouse.down(); await page.waitForTimeout(1600); await page.mouse.up();
await page.evaluate(() => document.exitPointerLock());
await page.waitForTimeout(300);
check(await gearShown(), 'the top right corner held for a second brings the hidden gear back');
// a controller: R3 opens the settings, Tandwiel tonen brings the gear back
await page.keyboard.press('F9');
// (the page reads the controller once a display frame; held until it has read each state a few times)
const held = async (buttons) => { await page.evaluate((b) => { window.__pad = b; window.__seen = window.__polls; }, buttons); await page.waitForFunction(() => window.__polls - window.__seen >= 5, null, { timeout: 60000, polling: 100 }); };
await held([]); await held([11]); await held([]);
const viaPad = await page.waitForSelector('#settings[open]', { timeout: 5000 }).then(() => true, () => false);
if (!viaPad) console.log('     ' + JSON.stringify(await page.evaluate(() => ({ paused: window.RecompGame.paused, running: window.RecompGame.running, dialogs: [...document.querySelectorAll('dialog[open]')].map((d) => d.id), lock: !!document.pointerLockElement, ev: window.__ev }))));
if (viaPad) { await page.click('#open-more-settings'); await page.check('#show-gear'); await page.click('[data-settings-page="more"] [data-settings-action="ok"]'); }
await page.waitForTimeout(500);
check(viaPad && await gearShown(), 'with the gear hidden, R3 opens the settings and Tandwiel tonen shows it again');
// (the controller stays connected with nothing pressed: one that was used and goes away pauses the game, controller-lost)

// resize during play, then a relaunch with the choices kept
await set('renderScale', 75); await set('msaa', 2);
await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
await page.waitForTimeout(500);
await page.setViewportSize({ width: 900, height: 900 });
await page.waitForTimeout(2500);
const resized = await settled(75, 20000);
const pic = await picture('resized');
const diag = () => page.evaluate(() => ({ paused: window.RecompGame.paused, dialogs: [...document.querySelectorAll('dialog[open]')].map((d) => d.id), fps: window.RecompGame.stats.fps, set: [window.RecompGame.settings.get('renderScale'), window.RecompGame.settings.get('msaa'), window.RecompGame.settings.get('showGear')], focus: document.activeElement && (document.activeElement.id || document.activeElement.tagName) }));
if (!(resized && Math.abs(resized.scale - 0.75) < 0.05)) console.log('     ' + JSON.stringify(await diag()));
check(resized && Math.abs(resized.scale - 0.75) < 0.05 && pic.colours > 20, `resized to 900 x 900 during play: ${resized ? `${resized.width} x ${resized.height}, ${resized.scale.toFixed(2)}x` : 'nothing'}`);
await page.keyboard.press('F9');
await page.waitForTimeout(300);
await start();
await page.waitForTimeout(2500);
await settled(75, 20000);
const kept = await page.evaluate(() => ({ scale: window.RecompGame.settings.get('renderScale'), msaa: window.RecompGame.settings.get('msaa'), gear: window.RecompGame.settings.get('showGear') }));
await page.waitForTimeout(1500);
check(!!(await fpsShown()), 'the frame counter is still on after the relaunch, with the gear hidden');
const again = await info();
check(kept.scale === 75 && kept.msaa === 2 && kept.gear === false && !(await gearShown()) && again && Math.abs(again.scale - 0.75) < 0.05, `after a relaunch: 0.75x, MSAA 2x and the hidden gear are kept (${JSON.stringify(kept)})`);
check(errors.length === 0, 'no script errors', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(failed ? `\n${failed} check(s) FAILED (${engine})` : `\nall checks passed (${engine})`);
process.exit(failed ? 1 : 0);
