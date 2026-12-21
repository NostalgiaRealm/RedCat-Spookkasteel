// Plugin for tools/run-headless.mjs (--plugin): plays the Forest (world 1) with keys, as a player would, along a route
// of places. The places come from the JavaScript port's earned Normal campaign of 2026-10-15 (RCSPOOK_NEW/temp_work/
// campaign-validation-2026-10-15, the same map units) and were adjusted where this game's collision differs.
// Only keys reach the game (host.input.poll, as the page's keys do); memory is read to steer, never written.
//   --forest-route "x,z;x,z,jump;..."   a route of its own instead of the built-in one (for trying a piece)
//   --forest-out file.json              the record of every step and the player's state
//   --forest-from N                     start at step N of the built-in route (after a --restore)
//   --forest-save file                  a save state when the route is over
import fs from 'node:fs';

const UP = 38, DOWN = 40, LEFT = 37, RIGHT = 39, CTRL = 17, SPACE = 32;

export default function ({ m, host, opt, atEnd, stop, time }) {
  const { u8, u32, i32, f32 } = m;
  const rd = () => {
    const app = u32[0x6B915C >> 2], game = app ? u32[(app + 0x3A4) >> 2] : 0, sub = game ? u32[(game + 0x60) >> 2] : 0, player = sub ? u32[(sub + 0x360) >> 2] : 0;
    if (!player) return game ? { state: i32[(game + 0x98) >> 2] } : null;
    const input = u32[(player + 0xF8) >> 2], dop = u32[(player + 0x250) >> 2];
    return {
      state: i32[(game + 0x98) >> 2], controlled: u8[player + 0x104], cutscene: i32[(player + 0x300) >> 2], mode: dop ? i32[(dop + 0x450) >> 2] : 0,
      pos: [f32[(player + 0x198) >> 2], f32[(player + 0x19C) >> 2], f32[(player + 0x1A0) >> 2]],
      vel: [f32[(player + 0x180) >> 2], f32[(player + 0x184) >> 2], f32[(player + 0x188) >> 2]],
      heading: input ? f32[(input + 0x18) >> 2] : 0,
    };
  };
  const pending = [], down = new Set();
  const prevPoll = host.input.poll;
  host.input.poll = () => { const a = prevPoll() || []; while (pending.length) a.push(pending.shift()); return a.length ? a : null; };
  const key = (vk, on) => { if (on === down.has(vk)) return; if (on) down.add(vk); else down.delete(vk); pending.push(on ? { type: 'keydown', vk, ch: vk === SPACE ? 32 : 0 } : { type: 'keyup', vk }); };
  const release = () => { for (const k of [...down]) key(k, false); };
  const log = [];
  const r3 = (v) => Math.round(v * 10) / 10;
  const note = (what, extra = {}) => { const r = rd(); const c = host.cheats.state(); const e = { t: r3(time() / 1000), pass: host.mainLoop.passes, potions: c ? c.potions : null, mirror: c ? c.mirror : null, score: c ? c.score : null, what, pos: r && r.pos ? r.pos.map(r3) : null, ...extra }; log.push(e); console.log('[forest]', JSON.stringify(e)); };

  let mirrorsAtStart = 0;
  const ready = (r) => r && r.state === 3 && r.controlled && r.cutscene === 0 && r.mode === 5;
  function* passes(n) { for (let k = 0; k < n; k++) yield; }
  function* untilReady(max = 60 * 60) { for (let k = 0; k < max; k++) { if (ready(rd())) return true; release(); yield; } return false; }

  // walk to x,z: Up held, Left or Right while the direction of movement (or, standing, the heading) is off
  function* go(x, z, { r = 30, max = 20, jump = false, fire = false } = {}) {
    go.prev = null;
    let active = 0, prevT = time();          // time in control spent on this step (a scene in between does not count)
    let lastMove = time(), lastPos = null, tries = 0, jumpUntil = 0;
    for (;;) {
      const p = rd(), dt = time() - prevT; prevT = time();
      if (!p || !p.pos) { release(); yield; continue; }
      if (!ready(p)) { release(); lastMove = time(); if (time() - (go.lastNote || 0) > 5000) { go.lastNote = time(); note('not in control', { state: p.state, controlled: p.controlled, cutscene: p.cutscene, mode: p.mode }); } yield; continue; }
      if (go.prev && Math.hypot(p.pos[0] - go.prev[0], p.pos[2] - go.prev[2]) > 400) {
        go.prev = p.pos.slice(); release();
        const c = host.cheats.state();          // somewhere else with a mirror part more: the next world, not a death
        return c && c.mirror > mirrorsAtStart ? { ok: true, d: 0, world: true } : { ok: false, died: true, d: 0 };
      }
      go.prev = p.pos.slice();
      const tx = x - p.pos[0], tz = z - p.pos[2], d = Math.hypot(tx, tz);
      if (d < r) { release(); return { ok: true, d }; }
      active += dt;
      if (active > max * 1000) { release(); return { ok: false, d, why: 'timeout' }; }
      // facing = -heading - 90 degrees (atan2(z, x)); more than 30 degrees off: turn on the spot, else walk and correct
      const face = -p.heading - Math.PI / 2, want = Math.atan2(tz, tx);
      const diff = Math.atan2(Math.sin(want - face), Math.cos(want - face));
      key(UP, Math.abs(diff) < 0.5);
      key(LEFT, diff < -0.06); key(RIGHT, diff > 0.06);
      const f = Math.floor(time() / (1000 / 60));
      key(SPACE, (jump && f % 45 < 10) || (time() < jumpUntil));          // taps: 10 frames held, every 45 (with jump), or one when stuck
      if (fire) key(CTRL, f % 16 < 8);
      if (!lastPos || Math.hypot(p.pos[0] - lastPos[0], p.pos[2] - lastPos[2]) > 20) { lastPos = p.pos.slice(); lastMove = time(); }
      else if (time() - lastMove > 2500) { tries++; lastMove = time(); note('stuck', { target: [x, z], vel: p.vel.map(r3), heading: r3(p.heading), tries }); jumpUntil = time() + 170; }
      yield;
    }
  }

  // stand, turn to face x,z (facing = -heading - 90 degrees in atan2(z, x), from the velocity walking west, south and east), then fire
  function* fireAt(x, z, frames = 250) {
    yield* untilReady();
    for (let k = 0; k < 400; k++) {
      const p = rd(); if (!ready(p)) { release(); yield; continue; }
      const face = -p.heading - Math.PI / 2, want = Math.atan2(z - p.pos[2], x - p.pos[0]);
      const diff = Math.atan2(Math.sin(want - face), Math.cos(want - face));
      if (Math.abs(diff) < 0.05) break;
      key(LEFT, diff < 0); key(RIGHT, diff > 0); yield;
    }
    key(LEFT, false); key(RIGHT, false);
    // `frames` is the number of presses: the key held for 8 passes and let go for 8
    for (let k = 0; k < frames * 16; k++) { key(CTRL, k % 16 < 8); yield; }
    release();
    return { ok: true, d: 0 };
  }
  // a jump onto x,z (a stepping stone): face it standing, run, jump when `lead` units are covered, keep running until
  // within r of it, then stop
  function* turnTo(x, z) {
    for (let k = 0; k < 400; k++) {
      const p = rd(); if (!ready(p)) { release(); yield; continue; }
      const face = -p.heading - Math.PI / 2, want = Math.atan2(z - p.pos[2], x - p.pos[0]);
      const diff = Math.atan2(Math.sin(want - face), Math.cos(want - face));
      if (Math.abs(diff) < 0.03) break;
      key(LEFT, diff < 0); key(RIGHT, diff > 0); yield;
    }
    key(LEFT, false); key(RIGHT, false);
  }
  function* hop(x, z, { lead = 40, r = 25 } = {}) {
    yield* untilReady();
    yield* turnTo(x, z);
    const a = rd().pos;
    let jumped = 0;
    for (let k = 0; k < 240; k++) {
      const p = rd();
      const d = Math.hypot(x - p.pos[0], z - p.pos[2]), gone = Math.hypot(p.pos[0] - a[0], p.pos[2] - a[2]);
      key(UP, true);
      if (!jumped && gone >= lead) jumped = k;
      key(SPACE, jumped > 0 && k - jumped < 12);
      if (jumped && k - jumped > 12 && d < r) { release(); yield* passes(20); return { ok: true, d }; }
      yield;
    }
    release(); yield* passes(20);
    const p = rd();
    // past the stone is fine as long as he stands (a fall into the water sends him back to a far place)
    return { ok: ready(p) && Math.hypot(p.pos[0] - a[0], p.pos[2] - a[2]) < 1000, d: Math.hypot(x - p.pos[0], z - p.pos[2]) };
  }
  // the end of the world: the mirror taken, the debriefing (the game's own loop, no main-loop passes), then the next world
  // in control somewhere else
  function* nextWorld(maxPasses = 60 * 180) {
    for (let k = 0; k < maxPasses; k++) {
      const p = rd(), c = host.cheats.state();
      if (ready(p) && c && c.mirror > mirrorsAtStart) return { ok: true, d: 0 };
      release(); yield;
    }
    return { ok: false, d: 0 };
  }
  function* waitPasses(n) { release(); yield* passes(n); return { ok: true, d: 0 }; }
  const parse = (txt) => txt.split(';').filter(Boolean).map((q) => {
    const [a, ...rest] = q.split(','), f = rest.filter((c) => !/^-?[\d.]+$/.test(c)), n = rest.filter((c) => /^-?[\d.]+$/.test(c)).map(Number);
    if (a.startsWith('fire@')) return { kind: 'fire', at: [Number(a.slice(5)), n[0]], frames: n[1] || 3, text: q };          // frames: shots
    if (a === 'nextworld') return { kind: 'next', text: q };
    if (a === 'wait') return { kind: 'wait', frames: n[0] || 60, text: q };
    if (a.startsWith('die@')) return { kind: 'die', at: [Number(a.slice(4)), n[0]], text: q };
    if (a.startsWith('hop@')) return { kind: 'hop', at: [Number(a.slice(4)), n[0]], lead: n[1] ?? 40, text: q };
    const rr = f.find((c) => c.startsWith('r='));
    return { kind: 'go', at: [Number(a), n[0]], jump: f.includes('jump'), fire: f.includes('fire'), max: f.includes('long') ? 60 : 20, r: rr ? Number(rr.slice(2)) : 30, text: q };
  });
  // The route that played the Forest through on 2026-12-21 (Node runner, Normal, keys only). Kinds of step:
  //   x,z[,r=R][,jump][,fire][,long]   walk there (within R, 30); jump taps; fire taps; 60 s instead of 20 in control
  //   fire@x,z,N                       stand, face x,z, N presses of the fire key (8 passes down, 8 up)
  //   hop@x,z,L                        face x,z, run, jump after L units
  //   wait,N                           N passes without keys
  //   die@x,z                          walk into the water there once: a life lost, the game's own start again
  //   nextworld                        wait for the next world (mirror, debriefing) and control there
  const FOREST = [
    // the start, Fleurifee's long first talk at -1872,3480 (a scene: the steps' clocks wait for it)
    '-1100,3450', '-1760,3500', '-2250,3500', '-2250,2400', '-3350,2400', '-3351,1286',
    // round the first gate by the south (the JavaScript run's second attempt, its commands 26 and 27)
    '-3399,1214', '-3399,1050', '-3303,470,r=60', '-3279,446', '-2367,446', '-2199,830', '-2199,974', '-1959,1286', '-1900,1280',
    // up the steps, the heart at -1099,1358, down to the potions (seven round -1100,100)
    '-1680,1280,jump,r=150', '-1100,1300,jump,r=60', 'wait,40', '-1099,1358,jump,r=20', '-1100,700,r=60', '-1100,250',
    '-1255,231,r=20', '-1278,-63,r=20', '-1255,46,r=20', '-1133,194,r=20', '-1051,38,r=20', '-1122,-39,r=20', '-971,-25,r=20', '-863,107,r=20', '-954,179,r=20', '-958,322,r=20',
    '-1100,150', '-510,150', '100,150', '171,412,r=20', '280,294,r=20', '240,46',
    // the crate wkrat_1 (28,-128), the crate before the button, the floor button knop_mc (358,-980) that opens knopdeur
    '35,90', 'fire@28,-128,25', '30,-500,fire', '30,-930', '130,-980', 'fire@280,-987,16', '350,-980', '365,-980,r=8', '0,-1300', '0,-2110',
    // east: a potion, the plant plant_1 (1264,-2201), three potions to the pond
    '-184,-2136,r=20', '0,-2180', '1100,-2180,fire', 'fire@1264,-2201,22', '1424,-2024,r=20', '1200,-2450', '1200,-3100', '960,-3112,r=20', '1320,-3468,r=20', '1505,-3250,r=10',
    // one death: into the pond before its stones are up (the required loss; the route goes on from where he comes back)
    'die@1560,-3250',
    // the shoot button schietknop_mc (2023,-3128): the stones rise; across; the two frogs; to the boss Brutus
    'fire@2023,-3128,30', 'wait,240', '1495,-3267,r=12', 'hop@1628,-3277,45', '2110,-3262',
    'fire@2252,-3318,12', 'fire@2360,-3112,12', '2328,-3196,r=20', '2376,-2487', '2432,-2183',
    '2395,-1800,long', 'fire@2396,-1495,40', 'fire@2396,-1600,40', 'wait,120',
    // the two hearts and the mirror (2340,-1158; taken only when he stands on it, not 27 units away): the debriefing, world 2
    'wait,60', '1884,-1520,long', '2208,-1052,long', '2340,-1158,r=6', 'nextworld',
  ].join(';');
  const ROUTE = parse(opt('forest-route', '') || FOREST);
  function* run() {
    note('waiting for control');
    yield* untilReady();
    mirrorsAtStart = host.cheats.state().mirror;
    note('control');
    let deaths = 0, died = false;
    for (let k = Number(opt('forest-from', 0)); k < ROUTE.length; k++) {
      const s = ROUTE[k];
      if (s.kind === 'die' && died) continue;          // once
      const before = rd().pos.slice();
      const res = s.kind === 'die' ? yield* go(s.at[0], s.at[1], { r: 5, max: 20 })
        : s.kind === 'next' ? yield* nextWorld() : s.kind === 'hop' ? yield* hop(s.at[0], s.at[1], s) : s.kind === 'fire' ? yield* fireAt(s.at[0], s.at[1], s.frames) : s.kind === 'wait' ? yield* waitPasses(s.frames) : yield* go(s.at[0], s.at[1], s);
      const now = rd();
      if (res.died || (now.pos && Math.hypot(now.pos[0] - before[0], now.pos[2] - before[2]) > 1200 && s.kind !== 'go' && s.kind !== 'next')) {
        deaths++; if (s.kind === 'die') died = true;
        yield* untilReady();
        const at = rd().pos;
        // on from the walk step before this one that lies nearest to where he is now
        let best = 0, bd = Infinity;
        for (let j = 0; j <= k; j++) if (ROUTE[j].kind === 'go') { const dd = Math.hypot(ROUTE[j].at[0] - at[0], ROUTE[j].at[1] - at[2]); if (dd < bd) { bd = dd; best = j; } }
        note('died', { step: k, s: s.text, deaths, back: at.map(r3), from: best, fromStep: ROUTE[best].text });
        if (deaths > 3) { note('FAILED', { why: 'more than three deaths' }); break; }
        k = best - 1;
        continue;
      }
      note(res.ok ? 'done' : 'FAILED', { step: k, s: s.text, d: r3(res.d) });
      if (!res.ok) break;
    }
    yield* passes(30);
    note('end', { player: rd() });
  }
  // --forest-save file: a save state when the route is over (to go on from there with --restore)
  let saveNow = false;
  const prevOnPass = host.mainLoop.onPass;
  host.mainLoop.onPass = (esp) => { if (prevOnPass) prevOnPass(esp); if (saveNow) { saveNow = false; fs.writeFileSync(opt('forest-save'), host.snap.pack(host.snap.save(esp))); console.log('[forest] state saved to ' + opt('forest-save')); stop(); } };
  let g = null, over = false;
  host.mainLoop.beforePass.push(() => { if (over) return; if (!g) g = run(); if (g.next().done) { over = true; if (opt('forest-save', null)) saveNow = true; else stop(); } });
  atEnd(() => { if (opt('forest-out', null)) fs.writeFileSync(opt('forest-out'), JSON.stringify(log, null, 1)); });
}
