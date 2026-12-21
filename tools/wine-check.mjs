#!/usr/bin/env node
// The Windows package's first screen under Wine, in a prefix of its own:
// the ZIP is unpacked, a new Wine prefix is made for it, and the program is started as a player would, on its own
// X display (Xvfb), with Wine's sound drivers switched off (nothing may play). Before any input, screenshots of the
// whole display are taken at fixed times after the launch; the first screen counts as seen when the picture has more
// than a few colours. Then the program is ended and started again in the same prefix (a returning launch).
//   node tools/wine-check.mjs [--zip dist/desktop/RedCat-Spookkasteel-<v>-windows-x64.zip] [--launches 2] [--seconds 40]
// Output: tools/out/wine-check/ (screenshots, wine.log, report.json). Needs wine, Xvfb and ImageMagick's import. In a
// distrobox/toolbox container they are run on the host through distrobox-host-exec, with every variable passed on.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { decodePng, pictureStats } from './picture.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const opt = (n, d) => { const k = process.argv.indexOf('--' + n); return k < 0 ? d : process.argv[k + 1]; };
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const ZIP = path.resolve(opt('zip', path.join(ROOT, `dist/desktop/RedCat-Spookkasteel-${version}-windows-x64.zip`)));
const LAUNCHES = Number(opt('launches', 2)), SECONDS = Number(opt('seconds', 40));
const OUT = path.join(ROOT, 'tools/out/wine-check');
const SHOTS = [1, 2, 3, 5, 8, 12, 20, 30, 40, 60].filter((s) => s <= SECONDS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (!fs.existsSync(ZIP)) { console.error('wine-check: no ' + ZIP); process.exit(1); }
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const report = { zip: path.basename(ZIP), sha256: createHash('sha256').update(fs.readFileSync(ZIP)).digest('hex'), wine: '', launches: [] };
const PKG = path.join(OUT, 'package');
spawnSync('unzip', ['-q', ZIP, '-d', PKG], { stdio: 'inherit' });
const exe = spawnSync('find', [PKG, '-name', 'RedCat Spookkasteel.exe'], { encoding: 'utf8' }).stdout.trim().split('\n')[0];
if (!exe) { console.error('wine-check: no RedCat Spookkasteel.exe in the ZIP'); process.exit(1); }

// Inside a distrobox the `wine` on the PATH may be a wrapper that runs the host's wine through distrobox-host-exec,
// which passes no environment: such a run used the user's own ~/.wine, the desktop's display and its sound (2026-12-21).
// So every program here is started through one function that hands the variables over explicitly, on the host when
// there is one, and nothing is launched unless the new prefix exists in this check's own folder.
const onHost = fs.existsSync('/run/.containerenv') || !!process.env.CONTAINER_ID;
const PREFIX = path.join(OUT, 'prefix');
const DISPLAY = ':' + (90 + (process.pid % 9));
const vars = { DISPLAY, WINEPREFIX: PREFIX, WINEDEBUG: '-all', WINEDLLOVERRIDES: 'winepulse.drv,winealsa.drv,wineoss.drv,winecoreaudio.drv=d;mscoree,mshtml=', WAYLAND_DISPLAY: '', PULSE_SERVER: 'unix:/nonexistent', HOME: process.env.HOME };
const run = (cmd, args, o = {}) => (onHost ? [ 'distrobox-host-exec', ['env', '-i', 'PATH=/usr/local/bin:/usr/bin:/bin', ...Object.entries(vars).map(([k, v]) => `${k}=${v}`), cmd, ...args] ] : [cmd, args]).concat([{ ...o, env: { ...process.env, ...vars } }]);
const sync = (cmd, args, o) => spawnSync(...run(cmd, args, { encoding: 'utf8', ...o }));
report.wine = sync('wine', ['--version']).stdout.trim();
const stopX = () => { xvfb.kill(); if (onHost) sync('pkill', ['-f', `^Xvfb ${DISPLAY} `]); };
const xvfb = spawn(...run('Xvfb', [DISPLAY, '-screen', '0', '1280x800x24', '-nolisten', 'tcp'], { stdio: 'ignore' }));
await sleep(2000);
console.log(`${report.zip}  sha256 ${report.sha256}\n${report.wine}${onHost ? ' (the host\'s, from a container)' : ''}, new prefix ${PREFIX}, display ${DISPLAY} 1280x800, sound drivers off`);
const boot = Date.now();
const made = sync('wineboot', ['-i'], { timeout: 180000 });
sync('wineserver', ['-w'], { timeout: 120000 });          // (the registry files are written when the wine server ends)
if (!fs.existsSync(path.join(PREFIX, 'system.reg')) || !fs.existsSync(path.join(PREFIX, 'drive_c'))) {
  console.error((made.stdout || '') + (made.stderr || '') + (made.error ? String(made.error) : ''));
  console.error('wine-check: the new prefix was not made in ' + PREFIX + ': nothing is launched (a wine that drops WINEPREFIX would use the user\'s own)');
  stopX(); process.exit(1);
}
console.log(`prefix made in ${((Date.now() - boot) / 1000).toFixed(0)} s`);
const log = fs.openSync(path.join(OUT, 'wine.log'), 'a');

let failed = 0;
for (let n = 1; n <= LAUNCHES; n++) {
  const t0 = Date.now();
  const p = spawn(...run('wine', [exe], { cwd: path.dirname(exe), stdio: ['ignore', log, log] }));
  const shots = [];
  for (const s of SHOTS) {
    await sleep(Math.max(0, t0 + s * 1000 - Date.now()));
    const file = path.join(OUT, `launch${n}-${String(s).padStart(2, '0')}s.png`);
    sync('import', ['-display', DISPLAY, '-window', 'root', file], { timeout: 20000 });
    let stats = null; try { stats = pictureStats(decodePng(fs.readFileSync(file))); } catch (e) { /* no picture */ }
    shots.push({ s, colours: stats ? stats.colours : 0, file: path.basename(file) });
  }
  const first = shots.find((q) => q.colours > 50);
  const last = shots[shots.length - 1];
  const rec = { launch: n, kind: n === 1 ? 'cold, new prefix' : 'again, same prefix', firstVisibleS: first ? first.s : null, stillVisible: last.colours > 50, shots };
  report.launches.push(rec);
  const ok = !!first && rec.stillVisible;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} launch ${n} (${rec.kind}): first screen ${first ? `seen ${first.s} s after the launch (${first.file})` : 'never seen'}, ${rec.stillVisible ? 'still shown' : 'gone'} at ${last.s} s  [colours ${shots.map((q) => q.colours).join(' ')}]`);
  sync('wineserver', ['-k']);
  await new Promise((r) => { if (p.exitCode !== null) r(); else { p.once('exit', r); setTimeout(r, 10000); } });
}
stopX();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(failed ? `\n${failed} launch(es) FAILED` : '\nall launches showed the first screen');
process.exit(failed ? 1 : 0);
