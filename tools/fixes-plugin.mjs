// Plugin for tools/run-headless.mjs (--plugin), used by tools/fixes-check.mjs: one scenario per run
// (--fx name) for the fixes of source/host/fixes.js. Each scenario makes the original game show the
// fault with the game's own functions and prints one line "[fx] {json}" with what it measured;
// fixes-check.mjs runs it with the fix off and on and judges the two. Nothing here is a second
// implementation of a fix: the scenarios only read game memory, move RedCat (SetPosition
// 0x4DBE20), and call game functions a level would call (the damage dispatch 0x503FC0, Kill
// 0x4DD1A0, the enemies' "a threat begins / ends" 0x422630 / 0x422740).
const APP = 0x6B915C, ENGINE = 0x6C8DE0;

export default function ({ m, host, opt, stop, time }) {
  const { u8, u32, i32 } = m, f32 = new Float32Array(m.u8.buffer), fx = host.fixes;
  const out = (o) => console.log('[fx] ' + JSON.stringify(o));
  const chain = () => { const app = u32[APP >> 2], g = app ? u32[(app + 0x3A4) >> 2] : 0, sub = g ? u32[(g + 0x60) >> 2] : 0, pl = sub ? u32[(sub + 0x360) >> 2] : 0; let props = pl ? u32[(pl + 0x1F0) >> 2] : 0; if (props && u32[props >> 2] !== 0x64C5FC) props = 0; return { app, g, sub, pl, props, state: g ? i32[(g + 0x98) >> 2] : 0, engine: u32[ENGINE >> 2] }; };
  const fbits = (x) => new Uint32Array(new Float32Array([x]).buffer)[0];
  const pos = (k) => [0, 1, 2].map((j) => +f32[(k.pl + 0x198 + j * 4) >> 2].toFixed(1));
  const put = (esp, k, q) => { fx.scratch(esp, (mem) => { for (let j = 0; j < 3; j++) f32[(mem >> 2) + j] = q[j]; m.call(0x4DBE20, [mem], k.pl); }); for (let j = 0; j < 3; j++) f32[(k.pl + 0x1A4 + j * 4) >> 2] = q[j]; };
  const hurt = (esp, target, d) => fx.scratch(esp, () => m.call(0x503FC0, [fbits(d), 0, 0], target));
  const health = (k) => f32[(k.props + 0x3C) >> 2];
  const controlled = (k) => !!u8[k.pl + 0x104] && i32[(k.pl + 0x300) >> 2] === 0;
  // a dose as an explosion's hurt cell hands it over: the dispatch entered with the cell's return address on the stack
  const guard = m.meta.hooks.eh_00503fc0;
  const dose = (esp, target, d) => fx.scratch(esp, (mem) => { const sp = mem - 64; u32[sp >> 2] = 0x4AFF6B; u32[(sp + 4) >> 2] = fbits(d); u32[(sp + 8) >> 2] = 0; u32[(sp + 12) >> 2] = 0; m.thunks[guard.id](sp, target, 0, 0); });

  // the fifteen birth places of each emitter in the list, as one hash (by the emitter's origin, so the same in every run)
  const placesHash = (spouts) => { const o = spouts.map((e) => { let h = 2166136261; for (let j = 0; j < 3; j++) h = Math.imul(h ^ u32[(e + 0x2B4 + j * 4) >> 2], 16777619) >>> 0; for (let q = 0; q < 15; q++) for (let j = 0; j < 3; j++) h = Math.imul(h ^ u32[(e + 0x1498 + q * 0x1C + j * 4) >> 2], 16777619) >>> 0; return h; }).sort((x, y) => x - y); let h = 2166136261; for (const x of o) h = Math.imul(h ^ x, 16777619) >>> 0; return h.toString(16); };
  /** To the moment RedCat is in play: the world's opening scene skipped, the camera behind him. */
  const begin = function* (k, esp) { for (let still = 0; still < 20;) { const c = k.pl ? u32[(k.pl + 0x250) >> 2] : 0; still = c && controlled(k) && [5, 6].includes(i32[(c + 0x450) >> 2]) ? still + 1 : 0; if (!still && !host.skip.active) host.skip.request(); [k, esp] = yield; } return [k, esp]; };
  /** What a script's object.Word() does: the object's vtable slot 6, thiscall(std::string* word, who, arguments). */
  const send = (esp, o, word, who) => fx.scratch(esp, (mem) => { const t = mem + 32; u8[t - 1] = 0xFF; for (let j = 0; j <= word.length; j++) u8[t + j] = j < word.length ? word.charCodeAt(j) : 0; u32[mem >> 2] = 0; u32[(mem + 4) >> 2] = t; u32[(mem + 8) >> 2] = word.length; u32[(mem + 12) >> 2] = word.length; for (let j = 0; j < 4; j++) u32[((mem + 64) >> 2) + j] = 0; return m.call(u32[(u32[o >> 2] + 24) >> 2], [mem, who, mem + 64], o); });
  /** The enemy objects of the loaded level: by their death method (vtable slot 24), the ordinary one or the end bosses'. */
  const enemiesOf = (k) => { const a = []; for (let q = u32[(k.sub + 0x34) >> 2], n = 0; q && n < 20000; q = u32[(q + 4) >> 2], n++) { const o = u32[q >> 2], vt = o ? u32[o >> 2] : 0; if (vt >= 0x64A000 && vt < 0x68B000 && [0x428190, 0x419CA0].includes(u32[(vt + 0x60) >> 2])) a.push(o); } return a; };
  const scenarios = {
    // Snelspel or adventure in the Caves: the skill mask the world starts with
    *skill() { let [k] = yield; out({ skill: u32[(k.props + 0x68) >> 2] }); },

    // Caves: 100 potions, into the fairy's trigger, the skill mask afterwards
    *bigbeng() {
      let [k, esp] = yield;
      while (!controlled(k)) [k, esp] = yield;
      const before = u32[(k.props + 0x68) >> 2];
      m.call(0x439E60, [100], k.props);
      // RedCat enters the fairy's trigger: the trigger's own "somebody triggers me" (0x4D4310, what entering its model and the script's Trigger() end in)
      const trigger = fx.find(esp, 'trigger_cuts04');
      fx.scratch(esp, () => m.call(0x4D4310, [k.pl], trigger));
      for (let j = 0; j < 600 && u32[(k.props + 0x68) >> 2] === before; j++) [k, esp] = yield;
      out({ before, after: u32[(k.props + 0x68) >> 2] });
    },

    // a world that opens with a cutscene: 2 damage while it runs, and 2 after it
    *cutscene() {
      let [k, esp] = yield;
      for (let j = 0; j < 120; j++) [k, esp] = yield;
      const during = i32[(k.pl + 0x300) >> 2], h0 = health(k), byte0 = u8[k.props + 0x14];
      hurt(esp, k.pl, 2);
      const h1 = health(k);
      let n = 0;
      while (!controlled(k) && n++ < 6000) [k, esp] = yield;
      for (let j = 0; j < 5; j++) [k, esp] = yield;
      const byte1 = u8[k.props + 0x14], h2 = health(k);
      hurt(esp, k.pl, 2);
      out({ cutsceneState: during, byteDuring: byte0, lostDuring: h0 - h1, byteAfter: byte1, lostAfter: h2 - health(k) });
    },

    // the Onsterfelijk switch and the original's own toggle while the host protects (a cutscene)
    *godswitch() {
      let [k, esp] = yield;
      for (let j = 0; j < 60; j++) [k, esp] = yield;
      const r = { start: u8[k.props + 0x14] };
      host.cheats.request(3, 1); [k, esp] = yield; [k, esp] = yield; r.switchedOn = u8[k.props + 0x14]; r.stateGod = host.cheats.state().god;
      m.call(0x4DDEC0, [], k.props); r.toggled = u8[k.props + 0x14]; [k, esp] = yield; [k, esp] = yield; r.afterToggle = u8[k.props + 0x14];
      m.call(0x4DDEC0, [], k.props); [k, esp] = yield; [k, esp] = yield; r.afterSecondToggle = u8[k.props + 0x14];
      let n = 0;
      while (!controlled(k) && n++ < 6000) [k, esp] = yield;
      for (let j = 0; j < 5; j++) [k, esp] = yield;
      r.afterCutscene = u8[k.props + 0x14];
      out(r);
    },

    // --enemy name --n 24 --d 0.78: explosion doses for an enemy
    *dose() {
      let [k, esp] = yield;
      for (let j = 0; j < 60; j++) [k, esp] = yield;
      const enemy = fx.find(esp, opt('enemy', 'spider11')), h0 = i32[(enemy + 0x178) >> 2], N = Number(opt('n', 8)), d = Number(opt('d', 0.78));
      for (let j = 0; j < N; j++) dose(esp, enemy, d);
      // the same doses for RedCat (float health) and for an item (no enemy receiver): never changed by the fix
      const before = fx.stats.kept; dose(esp, k.pl, 0.5); dose(esp, k.pl, 0.75);
      out({ enemy: !!enemy, receiver: u32[(u32[enemy >> 2] + 0x1C) >> 2].toString(16), doses: N, each: d, health: [h0, i32[(enemy + 0x178) >> 2]], changedForPlayer: fx.stats.kept - before, player: health(k) });
    },

    // a crate blown up with the dispatch: what its hurt cell hands out per frame
    *blast() {
      let [k, esp] = yield;
      while (!controlled(k)) [k, esp] = yield;
      const doses = [], inner = m.thunks[guard.id];
      m.thunks[guard.id] = (sp, ecx, edx, eax) => { const ret = u32[sp >> 2]; if (ret > 0x4AF180 && ret < 0x4AFFE6) doses.push(f32[(sp + 4) >> 2]); return inner(sp, ecx, edx, eax); };
      u8[k.engine + 0x48] = 0; u8[k.props + 0x14] = 1; put(esp, k, [-1560, 90, -1560]);
      for (let j = 0; j < 30; j++) [k, esp] = yield;
      hurt(esp, fx.find(esp, 'earth_crate'), 1000);
      for (let j = 0; j < Math.round(4000 / Number(opt('step', 1000 / 60))); j++) [k, esp] = yield;
      out({ step: Number(opt('step', 1000 / 60)), doses: doses.length, largest: +Math.max(0, ...doses).toFixed(3), sum: +doses.reduce((a, b) => a + b, 0).toFixed(2) });
    },

    // free flight: --to below | out | floor, [--forget 1]: no places remembered
    *flight() {
      let [k, esp] = yield;
      while (!controlled(k) || host.mainLoop.passes < 700) [k, esp] = yield;
      const P = pos(k), r = { start: P, freeAtStart: fx.freeAt(esp, P) }, applied = [];
      host.cheats.onApplied = (s) => applied.push(s.exit);
      host.cheats.request(2, 1);
      for (let j = 0; j < 5; j++) [k, esp] = yield;
      r.byteFlying = u8[k.props + 0x14]; r.godShown = host.cheats.state().god;
      const h0 = health(k); hurt(esp, k.pl, 2); r.lostFlying = h0 - health(k);
      const to = opt('to', 'below'), q = to === 'below' ? [P[0], P[1] - 300, P[2]] : to === 'out' ? [P[0] + 30000, P[1], P[2]] : [P[0], P[1] - 20, P[2]];
      put(esp, k, q);
      if (opt('forget', '')) { fx.places.ground = null; fx.places.start = null; }
      r.freeThere = fx.freeAt(esp, q);
      for (let j = 0; j < 10; j++) [k, esp] = yield;
      host.cheats.request(2, 0);
      for (let j = 0; j < 180; j++) [k, esp] = yield;
      Object.assign(r, { exit: applied[applied.length - 1], end: pos(k), flying: u8[k.engine + 0x48] === 0, moveState: i32[(k.pl + 0x100) >> 2], byteAfter: u8[k.props + 0x14], freeAtEnd: fx.freeAt(esp, pos(k)) });
      const h1 = health(k); hurt(esp, k.pl, 2); r.lostAfter = h1 - health(k);
      out(r);
    },

    // free flight on, immortality never asked for, and the original's cheat page (--page off | on | none): the game's own
    // menu is opened with Esc; what the page's copy of the god-mode byte says (0x6BA66C, read by the entry's getter
    // 0x534850); the entry set through its own setter 0x534830; the menu closed with Esc, which makes the original call
    // SetGodMode(copy) when the entry was changed (0x532EFB); then flight off and 2 damage
    *godpage() {
      let [k, esp] = yield;
      while (!controlled(k) || host.mainLoop.passes < 700) [k, esp] = yield;
      const r = { start: u8[k.props + 0x14] }, page = opt('page', 'off');
      if (opt('god', '')) host.cheats.request(3, 1);
      host.cheats.request(2, 1); host.cheats.request(4, 1);
      for (let j = 0; j < 10; j++) [k, esp] = yield;
      r.flying = u8[k.props + 0x14];
      const pending = [], poll = host.input.poll;
      host.input.poll = () => { const a = poll() || []; while (pending.length) a.push(pending.shift()); return a.length ? a : null; };
      let up = -1, frames = 0;        // Esc is held for eight frames
      const esc = () => { pending.push({ type: 'keydown', vk: 27, ch: 27 }); up = frames + 8; };
      const frame = host.onFrame; let nested = 0;
      host.onFrame = () => {
        frame();
        if (++frames === up) pending.push({ type: 'keyup', vk: 27 });
        if (host.mainLoop.frames < 2) return;
        nested++;
        if (nested === 30) {
          r.pageCopy = u32[0x6BA66C >> 2]; r.byteInMenu = u8[k.props + 0x14];
          if (page !== 'none') { const want = page === 'on' ? 1 : 0; try { const sp = m.esp; fx.scratch(sp, () => m.call(0x534830, [want])); r.setter = 'called'; } catch (e) { m.esp = m.esp; if (u32[0x6BA66C >> 2] !== want) { u32[0x6BA66C >> 2] = want; u8[0x6BA674] = 1; } r.setter = 'written'; } }
          r.changed = u8[0x6BA674];
        }
        if (nested === 60) esc();
      };
      esc();
      for (let j = 0; j < 30 && !nested; j++) [k, esp] = yield;
      [k, esp] = yield;
      r.menuFrames = nested;
      for (let j = 0; j < 5; j++) [k, esp] = yield;
      r.afterMenu = u8[k.props + 0x14]; r.portSaysGod = host.cheats.state().god;
      host.cheats.request(2, 0);
      for (let j = 0; j < 40; j++) [k, esp] = yield;
      r.afterFlight = u8[k.props + 0x14];
      const h = health(k); hurt(esp, k.pl, 2); r.lostBy2Damage = h - health(k);
      out(r);
    },

    // --door name: asks a door to open (its "open asked" byte, read by the door's state machine 0x4CC580) and lists what it played
    *door() {
      let [k, esp] = yield;
      for (let j = 0; j < 60; j++) [k, esp] = yield;
      host.dsound.events = [];
      const door = fx.find(esp, opt('door', 'doorhallway02_01')), type = i32[(door + 0x18C) >> 2];
      u8[door + 0x171] = 1;
      for (let j = 0; j < 240; j++) [k, esp] = yield;
      out({ door: !!door, type, typeAfter: i32[(door + 0x18C) >> 2], state: i32[(door + 0x16C) >> 2], played: host.dsound.events.filter((e) => e.what === 'play' && /DOOR|EMPTY/i.test(e.file)).map((e) => e.file.split('\\').pop().toUpperCase()) });
    },

    // the Tower: the levels (hundredths of a decibel) the game gives the fire loops after two seconds
    *fire() {
      let [k, esp] = yield;
      for (let j = 0; j < 120; j++) [k, esp] = yield;
      out({ volumes: [...host.dsound.buffers].filter((b) => /LV4SND16/i.test(b.file) && b.playing).map((b) => b.volume).sort((a, b) => a - b) });
    },

    // the Caves: is the fairy's loop (IdleFee1.wav) ever handed to the 3D helper, and does its level follow RedCat's distance?
    // RedCat is put 6000 units away while the fairy of the opening scene is active.
    *fairy() {
      let [k, esp] = yield;
      host.dsound.events = host.dsound.events || [];
      const h = m.meta.hooks.sound3d, inner = m.thunks[h.id]; let through3d = 0, calls = 0;
      m.thunks[h.id] = (sp, ecx, edx, eax) => { calls++; if (u32[sp >> 2] === 0x553296 && /idlefee1/.test(fx.voiceFile(u32[(sp + 4) >> 2] - 0x3C))) through3d++; return inner(sp, ecx, edx, eax); };
      for (let j = 0; j < 150; j++) [k, esp] = yield;
      const P = pos(k); u8[k.engine + 0x48] = 0; put(esp, k, [P[0] + 6000, P[1], P[2]]);
      for (let j = 0; j < 300; j++) [k, esp] = yield;
      const loop = [...host.dsound.buffers].find((b) => /IDLEFEE1/i.test(b.file) && b.playing && b.loop);
      out({ calls3d: calls, fairyThrough3d: through3d, loopPlaying: !!loop, level: loop ? loop.volume : null, levelChanges: host.dsound.events.filter((e) => /IDLEFEE1/i.test(e.file) && e.what === 'volume' && e.playing).length });
    },

    // --enemy name: a fight for the music from second 20 to 35, with an enemy's own threat calls
    *music() {
      let [k, esp] = yield;
      host.dsound.events = [];
      const t0 = time(), sec = () => (time() - t0) / 1000;
      while (sec() < 20) [k, esp] = yield;
      fx.scratch(esp, () => m.call(0x422630, [], fx.find(esp, opt('enemy', 'froga'))));
      while (sec() < 35) [k, esp] = yield;
      fx.scratch(esp, () => m.call(0x422740, [], fx.find(esp, opt('enemy', 'froga'))));
      while (sec() < 45) [k, esp] = yield;
      const ev = host.dsound.events.filter((e) => /LEVEL \d/i.test(e.file) && (e.what === 'play' || e.what === 'stop'));
      const level = [...host.dsound.buffers].find((b) => /LEVEL \d/i.test(b.file));
      out({ events: ev.map((e) => [e.what, e.what === 'play' ? e.from : e.pos]), playing: !!(level && level.playing), bytesPerSecond: level ? level.frequency * level.blockAlign : 0 });
    },

    // the Graveyard: at the wall beside the descending passage, the world polygons the driver marks as "every texel drawn".
    // In first person: the port's third-person camera rises over RedCat with his back to a wall and from there sees one
    // strip, not both (2026-12-21: a 360-degree sweep gave at most 1 a frame; first person at this heading 2)
    *trim() {
      let [k, esp] = yield;
      while (!controlled(k)) [k, esp] = yield;
      u8[k.engine + 0x48] = 0; put(esp, k, [930, 582, -2000]); host.look.turn(Math.PI, 0); host.look.setFirstPerson(true);
      for (let j = 0; j < 120; j++) [k, esp] = yield;
      const before = host.gdriver.trimPolys, frames = host.gdriver.frames;
      for (let j = 0; j < 60; j++) [k, esp] = yield;
      out({ perFrame: (host.gdriver.trimPolys - before) / (host.gdriver.frames - frames), handles: [...host.gdriver.handles.values()].filter((t) => t.trim).length });
    },

    // the hand torches (flag handTorches, source/host/torches.js). --at x,y,z: RedCat is put there with free flight, --turn radians;
    // --hold 1: nothing is measured and the run goes on (for a save-state pair; nothing is done in a restored game).
    // Measured by the plugin itself, with the JavaScript port's numbers: the wick's place of every hand (BONE03 x scale x cap centre,
    // 3 higher), the engine's light table between two passes and while the world is drawn, the polygons the driver is handed,
    // and for the hand nearest RedCat that has an authored flame: its fifteen birth places against the wick
    *torch() {
      let [k, esp] = yield;
      if (opt('restore', '')) for (;;) [k, esp] = yield;
      // the player has the controls and the follow camera (mode 5 or 6 at dop+0x450) for two seconds on end: past a world's opening scene
      for (let held = 0; held < 120;) { const dop = u32[(k.pl + 0x250) >> 2], mode = dop ? i32[(dop + 0x450) >> 2] : 0; held = controlled(k) && (mode === 5 || mode === 6) ? held + 1 : 0; [k, esp] = yield; }
      const CAP = [0.11176367476582527, 0.2269089619318644, 14.135211308797201], LIFT = 3;
      const cstr = (p) => { let t = ''; for (let j = 0; p && j < 32 && u8[p + j]; j++) t += String.fromCharCode(u8[p + j]); return t; };
      const v3 = (p) => [0, 1, 2].map((j) => f32[(p >> 2) + j]);
      const list = () => { const hands = [], spouts = []; for (let q = u32[(k.sub + 0x34) >> 2]; q; q = u32[(q + 4) >> 2]) { const o = u32[q >> 2]; if (!o) continue; if (u32[o >> 2] === 0x64BB14 && /^htorch\.act$/i.test(cstr(u32[(o + 0xFC) >> 2]))) hands.push(o); if (u32[o >> 2] === 0x64D9E4) spouts.push(o); } return { hands, spouts }; };
      const tip = (o) => fx.scratch(esp, (mem) => { 'BONE03'.split('').forEach((c, j) => { u8[mem + j] = c.charCodeAt(0); }); u8[mem + 6] = 0; const xf = mem + 16; if (!(m.call(0x5B44A0, [xf], u32[(o + 0x114) >> 2], mem) & 0xFF)) return null; const M = (j) => f32[(xf >> 2) + j], [x, y, z] = CAP.map((c, j) => c * f32[(o + 0x150 + j * 4) >> 2]); return [M(0) * x + M(1) * y + M(2) * z + M(9), M(3) * x + M(4) * y + M(5) * z + M(10) + LIFT, M(6) * x + M(7) * y + M(8) * z + M(11)]; });
      const table = () => { const w = u32[(k.sub + 0x5C) >> 2], L = w ? u32[(w + 0x3B0) >> 2] : 0; let active = 0, warm = 0; if (L) for (let j = 0; j < 32; j++) { const a = L + 0x3E4 + j * 0x34; if (u32[a >> 2]) { active++; if (f32[(a + 4) >> 2] === 191.25 && f32[(a + 8) >> 2] === 102 && f32[(a + 0x20) >> 2] === 150) warm++; } } return { active, warm, count: L ? i32[(L + 0xA64) >> 2] : -1 }; };
      const at = opt('at', '').split(',').map(Number);
      if (at.length === 3) { u8[k.engine + 0x48] = 0; put(esp, k, at); if (opt('turn', '')) host.look.turn(Number(opt('turn')), 0); }
      for (let j = 0; j < 150; j++) [k, esp] = yield;
      if (opt('hold', '')) for (;;) [k, esp] = yield;
      const { hands, spouts } = list(), P = pos(k);
      // the nearest hand with an emitter within 32 units of its wick at rest (transform +0x168 x the rest point), from memory alone
      const rest = (o) => { const M = (j) => f32[((o + 0x168) >> 2) + j], R = [6.566, -43.946, 16.592]; return [0, 1, 2].map((r) => M(r * 3) * R[0] + M(r * 3 + 1) * R[1] + M(r * 3 + 2) * R[2] + M(9 + r)); };
      const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      let pair = null;
      for (const h of hands) for (const e of spouts) { const d = d3(v3(e + 0x2B4), rest(h)); if (d <= 32 && (!pair || d3(v3(h + 0x18C), P) < pair.far)) pair = { h, e, far: d3(v3(h + 0x18C), P) }; }
      const I = host.gdriver.impl, bw = I.BeginWorld, misc = I.RenderMiscTexturePoly;
      const r = { hands: hands.length, spouts: spouts.length, near: hands.filter((h) => d3(v3(h + 0x18C), P) < 1800).length, frames: 0, between: { active: 0, warm: 0, bad: 0 }, during: { warmMin: 99, warmMax: 0, bad: 0 }, miscPolys: 0, height: [1e9, -1e9], swing: 0 };
      let worlds = 0;
      I.BeginWorld = (...a) => { const q = bw(...a), t = table(); worlds++; r.during.warmMin = Math.min(r.during.warmMin, t.warm); r.during.warmMax = Math.max(r.during.warmMax, t.warm); if (t.active !== t.count) r.during.bad++; return q; };
      I.RenderMiscTexturePoly = (...a) => { r.miscPolys++; return misc(...a); };
      const st0 = host.torches ? { ...host.torches.stats } : null, xs = [], zs = [];
      let off = 0, yErr = 0, away = 0;
      const nearest = hands.slice().sort((a, b) => d3(v3(a + 0x18C), P) - d3(v3(b + 0x18C), P))[0];
      for (let j = 0; j < 240; j++) {
        const t = table(); r.between.active = Math.max(r.between.active, t.active); r.between.warm += t.warm; if (t.active !== t.count) r.between.bad++;
        for (const h of hands) { const q = tip(h); if (q) { const dy = q[1] - LIFT - f32[(h + 0x190) >> 2]; r.height[0] = Math.min(r.height[0], dy); r.height[1] = Math.max(r.height[1], dy); } }
        { const q = tip(nearest); xs.push(q[0]); zs.push(q[2]); }
        if (pair) {
          const q = tip(pair.h), o = v3(pair.e + 0x2B4); away = Math.max(away, Math.hypot(q[0] - o[0], q[2] - o[2]));
          for (let s = 0; s < 15; s++) { const b = v3(pair.e + 0x1498 + s * 0x1C); off = Math.max(off, Math.abs(b[0] - q[0]), Math.abs(b[2] - q[2])); yErr = Math.max(yErr, Math.abs(b[1] - q[1])); }
        }
        r.frames++; [k, esp] = yield;
      }
      I.BeginWorld = bw; I.RenderMiscTexturePoly = misc;
      { const engine = u32[(k.app + 0x3A0) >> 2], cam = engine ? u32[(engine + 0xE0) >> 2] : 0, ge = cam ? u32[(cam + 0x30) >> 2] : 0; if (ge) { r.eye = v3(ge + 0xD0 + 36).map((x) => Math.round(x)); r.forward = [2, 5, 8].map((j) => +(-f32[((ge + 0xD0) >> 2) + j]).toFixed(2)); } r.redcat = pos(k).map(Math.round); }
      r.worlds = worlds; r.height = r.height.map((x) => +x.toFixed(3)); r.miscPolys = +(r.miscPolys / r.frames).toFixed(1);
      r.swing = +Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)).toFixed(2);
      if (pair) Object.assign(r, { pairFar: +pair.far.toFixed(0), wickFromFlameOrigin: +away.toFixed(2), birthFromWick: +off.toFixed(3), birthHeightError: +yErr.toFixed(4) });
      if (st0) { const s1 = host.torches.stats; Object.assign(r, { module: { hands: s1.hands, bound: s1.bound, pools: s1.pools, polys: +((s1.polys - st0.polys) / r.frames).toFixed(1), lights: +((s1.lights - st0.lights) / r.frames).toFixed(2), skipped: s1.skipped, motions: s1.motions } }); }
      // the nearest hand's animator (hand+0x19C): length of its motion name, geMotion*, time factor
      r.nearestHeight = +(tip(nearest)[1] - LIFT - f32[(nearest + 0x190) >> 2]).toFixed(3);
      r.nearestMotion = [u32[(nearest + 0x19C + 0x20) >> 2], u32[(nearest + 0x19C + 0x38) >> 2] ? 1 : 0, +f32[(nearest + 0x19C + 0x40) >> 2].toFixed(3)];
      // --then off: the flag is switched off in the running game; what the nearest hand and the emitters are afterwards
      if (opt('then', '') === 'off') {
        fx.set('handTorches', false);
        for (let j = 0; j < 30; j++) [k, esp] = yield;
        const xs2 = [];
        for (let j = 0; j < 240; j++) { xs2.push(tip(nearest)); [k, esp] = yield; }
        r.off = { motion: [u32[(nearest + 0x19C + 0x20) >> 2], u32[(nearest + 0x19C + 0x38) >> 2] ? 1 : 0, +f32[(nearest + 0x19C + 0x40) >> 2].toFixed(3)], swing: +Math.max(...[0, 2].map((c) => Math.max(...xs2.map((q) => q[c])) - Math.min(...xs2.map((q) => q[c])))).toFixed(2), places: placesHash(list().spouts), height: +(xs2[xs2.length - 1][1] - LIFT - f32[(nearest + 0x190) >> 2]).toFixed(3) };
      }
      out(r);
    },

    // the hand torches, the paths a normal run does not reach (--do):
    //   places  nothing is done: the hash of the birth places of every emitter (with the flag off: the level's own)
    //   shot    the hand nearest RedCat that has an authored flame takes 1000 damage through the game's dispatch and is gone
    //   poke    one float of one bound emitter's birth places is changed, as if the game had written it
    //   full    the engine's light table is filled to 30 of 32 with the game's own geWorld_AddLight 0x5D36A0, and emptied again
    *torchx() {
      let [k, esp] = yield;
      for (let held = 0; held < 120;) { const dop = u32[(k.pl + 0x250) >> 2], mode = dop ? i32[(dop + 0x450) >> 2] : 0; held = controlled(k) && (mode === 5 || mode === 6) ? held + 1 : 0; [k, esp] = yield; }
      const cstr = (p) => { let t = ''; for (let j = 0; p && j < 32 && u8[p + j]; j++) t += String.fromCharCode(u8[p + j]); return t; };
      const v3 = (p) => [0, 1, 2].map((j) => f32[(p >> 2) + j]);
      const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      const list = () => { const hands = [], spouts = []; for (let q = u32[(k.sub + 0x34) >> 2]; q; q = u32[(q + 4) >> 2]) { const o = u32[q >> 2]; if (!o) continue; if (u32[o >> 2] === 0x64BB14 && /^htorch\.act$/i.test(cstr(u32[(o + 0xFC) >> 2]))) hands.push(o); if (u32[o >> 2] === 0x64D9E4) spouts.push(o); } return { hands, spouts }; };
      const table = () => { const w = u32[(k.sub + 0x5C) >> 2], L = w ? u32[(w + 0x3B0) >> 2] : 0; let active = 0, warm = 0; if (L) for (let j = 0; j < 32; j++) { const a = L + 0x3E4 + j * 0x34; if (u32[a >> 2]) { active++; if (f32[(a + 4) >> 2] === 191.25 && f32[(a + 8) >> 2] === 102 && f32[(a + 0x20) >> 2] === 150) warm++; } } return { active, warm, count: L ? i32[(L + 0xA64) >> 2] : -1 }; };
      const at = opt('at', '').split(',').map(Number), what = opt('do', 'places'), T = host.torches;
      u8[k.engine + 0x48] = 0; put(esp, k, at);
      for (let j = 0; j < 150; j++) [k, esp] = yield;
      const P = pos(k), L0 = list();
      const rest = (o) => { const M = (j) => f32[((o + 0x168) >> 2) + j], R = [6.566, -43.946, 16.592]; return [0, 1, 2].map((r) => M(r * 3) * R[0] + M(r * 3 + 1) * R[1] + M(r * 3 + 2) * R[2] + M(9 + r)); };
      let pair = null;
      for (const h of L0.hands) for (const e of L0.spouts) { const d = d3(v3(e + 0x2B4), rest(h)); if (d <= 32 && (!pair || d3(v3(h + 0x18C), P) < pair.far)) pair = { h, e, far: d3(v3(h + 0x18C), P) }; }
      const r = { what, hands: L0.hands.length, all: placesHash(L0.spouts), one: pair ? placesHash([pair.e]) : null, skipped: T.stats.skipped };
      if (what === 'shot') {
        hurt(esp, pair.h, 1000);
        for (let j = 0; j < 60; j++) [k, esp] = yield;
        const L1 = list();
        Object.assign(r, { handsAfter: L1.hands.length, handGone: !L1.hands.includes(pair.h), emitterThere: L1.spouts.includes(pair.e), oneAfter: placesHash([pair.e]), allAfter: placesHash(L1.spouts), moduleHands: T.stats.hands, moduleBound: T.stats.bound });
        const scenes = T.stats.scenes, frames = host.gdriver.frames;
        for (let j = 0; j < 120; j++) [k, esp] = yield;
        Object.assign(r, { framesOn: host.gdriver.frames - frames, scenesOn: T.stats.scenes - scenes, lightsNow: T.stats.lightsNow });
      }
      if (what === 'poke') {
        const truth = new Map([...T.state.emitters].map(([e, q]) => [e, q.orig.slice()])), e = pair.e, kept0 = T.stats.kept;
        f32[(e + 0x1498) >> 2] += 0.5;
        for (let j = 0; j < 5; j++) [k, esp] = yield;
        let floats = 0, worst = 0, others = 0;
        for (const [a, q] of T.state.emitters) { const t = truth.get(a); if (!t) { others++; continue; } q.orig.forEach((x, j) => { if (Math.fround(x) !== Math.fround(t[j])) { floats++; if (a !== e || j !== 0) others++; worst = Math.max(worst, Math.abs(x - t[j])); } }); }
        Object.assign(r, { emitters: T.state.emitters.size, floatsChanged: floats, elsewhere: others, worst: +worst.toFixed(2), keptRecords: T.stats.kept - kept0, skippedBy: T.stats.skipped - r.skipped });
        // and off: every emitter has its own places again, but for the one float the "game" wrote
        fx.set('handTorches', false);
        for (let j = 0; j < 3; j++) [k, esp] = yield;
        let wrong = 0;
        for (const [a, t] of truth) for (let j = 0; j < 45; j++) { const x = f32[(a + 0x1498 + Math.trunc(j / 3) * 0x1C + (j % 3) * 4) >> 2]; if (x !== Math.fround(t[j]) && !(a === e && j === 0)) wrong++; }
        r.wrongAfterOff = wrong; r.allAfterOff = placesHash(list().spouts);
      }
      if (what === 'full') {
        const world = u32[(k.sub + 0x5C) >> 2], mine = [], I = host.gdriver.impl, bw = I.BeginWorld;
        r.before = table();
        while (table().count < 30) mine.push(fx.scratch(esp, () => m.call(0x5D36A0, [world])) >>> 0);
        r.filled = table(); r.during = { warmMin: 99, warmMax: 0, bad: 0, activeMax: 0 };
        I.BeginWorld = (...a) => { const q = bw(...a), t = table(); r.during.warmMin = Math.min(r.during.warmMin, t.warm); r.during.warmMax = Math.max(r.during.warmMax, t.warm); r.during.activeMax = Math.max(r.during.activeMax, t.active); if (t.active !== t.count) r.during.bad++; return q; };
        let between = 0;
        for (let j = 0; j < 120; j++) { const t = table(); if (t.warm || t.active !== t.count || t.active !== 30) between++; [k, esp] = yield; }
        I.BeginWorld = bw;
        for (const l of mine) fx.scratch(esp, () => m.call(0x5D3710, [world, l]));
        r.betweenBad = between; r.after = table();
        for (let j = 0; j < 30; j++) [k, esp] = yield;
        r.lightsNowAfter = T.stats.lightsNow;
      }
      out(r);
    },

    // -- the rules of 2026-12-24 (original-fixes.md 12) --
    // --spots "x,y,z;x,y,z" [--bridge door]: RedCat is put at each place for a second; the potions he has before and after each.
    // --bridge: that door is told to close first, as its button's script does, and three and a half seconds to move
    *potions() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      u8[k.props + 0x14] = 1;
      const have = () => i32[(k.props + 0x58) >> 2], r = { stands: [], moved: 0 }, bridge = opt('bridge', '') ? fx.find(esp, opt('bridge', '')) : 0;
      if (bridge) { r.bridge = [i32[(bridge + 0x16C) >> 2]]; send(esp, bridge, 'Close', k.pl); for (let j = 0; j < 240; j++) [k, esp] = yield; r.bridge.push(i32[(bridge + 0x16C) >> 2]); }
      for (const q of opt('spots', '').split(';').map((x) => x.split(',').map(Number))) {
        let item = 0;
        for (let n = u32[(k.sub + 0x34) >> 2]; n; n = u32[(n + 4) >> 2]) { const o = u32[n >> 2]; if (o && u32[o >> 2] === 0x64C908 && Math.hypot(f32[(o + 0x18C) >> 2] - q[0], f32[(o + 0x194) >> 2] - q[2]) < 20) item = o; }
        const before = have(), y = item ? Math.round(f32[(item + 0x190) >> 2]) : null; put(esp, k, q);
        for (let j = 0; j < 180; j++) [k, esp] = yield;
        r.stands.push([before, have(), pos(k), y]);
      }
      r.moved = fx.stats.potionsMoved || 0;
      out(r);
    },
    // --door name --at x,y,z [--potions n] [--skill n] [--boss name]: does the door open for RedCat put (in the air) in front of it?
    // --boss: afterwards the boss is enabled and gets 100000 damage through the dispatch; the door's state then, and 12 s later
    *gate() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      u8[k.props + 0x14] = 1;
      const door = fx.find(esp, opt('door', '')), q = opt('at', '').split(',').map(Number), at = () => [i32[(door + 0x16C) >> 2], u8[door + 0x172]], r = { found: !!door };
      if (opt('potions', '')) m.call(0x439E60, [Number(opt('potions'))], k.props);
      if (opt('skill', '')) u32[(k.props + 0x68) >> 2] = Number(opt('skill'));
      for (let j = 0; j < 30; j++) [k, esp] = yield;
      r.before = at(); r.seen = [];
      const stand = function* (n) { const seen = new Set(); put(esp, k, q); for (let j = 0; j < n; j++) { [k, esp] = yield; seen.add(at()[0]); } return [...seen]; };
      r.seen = yield* stand(150); r.pos = pos(k); r.opened = r.seen.some((s) => s !== 1);
      if (opt('boss', '')) {
        const boss = fx.find(esp, opt('boss', '')); r.health = [i32[(boss + 0x178) >> 2]];
        const away = opt('away', '').split(',').map(Number); if (away.length === 3) put(esp, k, away);
        for (let j = 0; j < 400; j++) [k, esp] = yield;
        r.beforeBoss = at();
        send(esp, boss, 'Enable', k.pl);
        for (let j = 0; j < 60; j++) [k, esp] = yield;
        hurt(esp, boss, 100000); r.health.push(i32[(boss + 0x178) >> 2]);
        const seen = new Set(); for (let j = 0; j < 720; j++) { [k, esp] = yield; seen.add(at()[0]); }
        r.afterBoss = at(); r.seenAfter = [...seen]; r.after = (yield* stand(150)); r.end = at();
      }
      out(r);
    },
    // --door name[,name] [--at x,y,z] [--lock 1]: RedCat at a locked door (--lock: locked with the level's own command). Without
    // --at the door is asked to open by its own byte (+0x171), what using it sets. What the game
    // plays then, and what reaches the speakers: at once, on from another place, after a skip, and as a restored state starts it
    *horn() {
      let [k, esp] = yield;
      const ds = host.dsound, heard = new Map(), file = (b) => (b.file || '').split('\\').pop().toLowerCase(), byId = () => new Map([...ds.buffers].map((b) => [b.id, b]));
      const none = () => {}; let n = 0;
      host.audio = { data: none, alias: none, stop: none, volume: none, pan: none, frequency: none, free: none, play: (id) => { const b = byId().get(id), f = b ? file(b) : '?'; n++; heard.set(f, (heard.get(f) || 0) + 1); } };
      [k, esp] = yield* begin(k, esp);
      u8[k.props + 0x14] = 1;
      const door = opt('door', '').split(',').map((q) => fx.find(esp, q)).find((o) => o && i32[(o + 0x16C) >> 2] === 1) || 0, r = { found: !!door };      // the first of the names that is shut
      if (!door) { host.audio = null; out(r); return; }
      if (opt('lock', '')) send(esp, door, 'Lock', k.pl);
      for (let j = 0; j < 30; j++) [k, esp] = yield;
      r.locked = u8[door + 0x172]; ds.events = []; heard.clear(); n = 0;
      if (opt('at', '')) put(esp, k, opt('at', '').split(',').map(Number)); else u8[door + 0x171] = 1;
      let horn = null; for (let j = 0; j < 200; j++) { [k, esp] = yield; if (!horn) horn = [...ds.buffers].find((b) => b.playing && file(b) === 'errorsound.wav') || null; if (horn && j > 100) break; }
      r.state = i32[(door + 0x16C) >> 2]; r.game = ds.events.filter((e) => e.what === 'play' && /errorsound\.wav$/i.test(e.file)).length; ds.events = null;
      r.heard = heard.get('errorsound.wav') || 0; r.size = horn ? horn.size : 0;
      if (horn) {
        const ways = { skip: () => { ds.mute(true); ds.mute(false); }, restored: () => { host.snap.load(host.snap.save(esp), esp); ds.resume(); } };        // a real state of this moment
        r.ways = {}; for (const [w, go] of Object.entries(ways)) { for (const b of ds.buffers) if (file(b) === 'errorsound.wav') b.playing = false; horn.playing = true; horn.startPos = 0; horn.startMs = host.nowMs(); heard.clear(); go(); r.ways[w] = heard.get('errorsound.wav') || 0; }
      }
      // another sound of the game still arrives: any other buffer, by the same way
      const other = [...ds.buffers].find((b) => !b.primary && b.size > 1000 && file(b) !== 'errorsound.wav'); if (other) { const was = [other.playing, other.startPos, other.startMs]; other.playing = true; other.startPos = 0; other.startMs = host.nowMs(); heard.clear(); ds.mute(true); ds.mute(false); r.other = [file(other), heard.get(file(other)) || 0]; [other.playing, other.startPos, other.startMs] = was; }
      host.audio = null; out(r);
    },
    // a world's enemy objects, and what the game's own results screen (0x4900D0) says when the level ends then: [found, total].
    // --visit 1: RedCat is put into the Tower's two side rooms first
    *results() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      const enemies = enemiesOf(k).length, r = (s, a) => [i32[(s + a) >> 2], i32[(s + a + 4) >> 2]];
      if (opt('visit', '')) { u8[k.props + 0x14] = 1; for (const y of [[0, 1760, 1008], [0, 1762, 0]]) { put(esp, k, y); for (let j = 0; j < 60; j++) [k, esp] = yield; [k, esp] = yield* begin(k, esp); } }   // each arrival also starts the way out, a shot that has to end first
      // the screen has a loop of its own, so it is read at the input poll
      const poll = host.input.poll; let n = 0, done = false;
      host.input.poll = () => {
        if (!done && ++n % 20 === 0) for (let p = 0x700000 >> 2; p < u32.length; p++) if (u32[p] === 0x64E520 && i32[p + 0x2B] === 3) { const s = p << 2; done = true; out({ enemies, screen: { potions: r(s, 0x208), bags: r(s, 0x248), enemies: r(s, 0x288), secrets: r(s, 0x2C8) } }); stop(); break; }
        return poll();
      };
      const game = u32[(u32[APP >> 2] + 0x3A4) >> 2];
      fx.scratch(esp, () => m.call(0x4040F0, [0x694A68, 8], game + 0x68));   // the state changes to "nextsave", as at a level's mirror
      for (;;) yield;
    },
    // every enemy of a world (--part of --parts): switched on as a script does it, RedCat beside it until it has him as its
    // target, damage until it is dead; how often the game's kill counter (props+0x6C) went up for each
    *kills() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      u8[k.props + 0x14] = 1;
      const all = enemiesOf(k), here = (o) => enemiesOf(k).includes(o), count = () => i32[(k.props + 0x6C) >> 2], wrong = []; let tried = 0, counted = 0;
      const target = (o) => u8[o + 0x170] === 1 && !!u32[(o + 0xF8) >> 2], at = (o) => { let q; fx.scratch(esp, (mem) => { const p = m.call(u32[(u32[o >> 2] + 0x48) >> 2], [mem], o) >> 2; q = [f32[p], f32[p + 1], f32[p + 2]]; }); return q; };
      for (let n = Number(opt('part', '0')); n < all.length; n += Number(opt('parts', '1'))) {
        const o = all[n], before = count(), name = fx.daviName(o) || '#' + n; tried++;
        if (!u8[o + 0x7C]) send(esp, o, 'Enable', k.pl);
        [k, esp] = yield;
        for (const d of [[0, 10, 70], [70, 10, 0], [0, 10, -70], [-70, 10, 0], [0, 20, 180], [180, 20, 0], [0, 20, -180], [-180, 20, 0], [0, 30, 120]]) { if (!here(o) || target(o)) break; const q = at(o); put(esp, k, q.map((v, j) => v + d[j])); for (let j = 0; j < 150 && here(o) && !target(o); j++) [k, esp] = yield; }
        const seen = here(o) && target(o);
        for (let j = 0; j < 150 && here(o) && i32[(o + 0x178) >> 2] > 0; j++) { hurt(esp, o, 3); [k, esp] = yield; [k, esp] = yield; }
        for (let j = 0; j < 10; j++) [k, esp] = yield;
        if (seen && count() === before + 1) counted++; else wrong.push([name, seen, count() - before]);
      }
      out({ enemies: all.length, tried, counted, wrong });
    },
    // an enemy (--enemy) is switched on with RedCat right beside it: it is touched before it has looked for him
    *touch() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      u8[k.props + 0x14] = 1;
      const o = fx.find(esp, opt('enemy', '')); let q;
      send(esp, o, 'Enable', k.pl); [k, esp] = yield;
      const start = [u8[o + 0x170], u32[(o + 0xF8) >> 2]];
      fx.scratch(esp, (mem) => { const p = m.call(u32[(u32[o >> 2] + 0x48) >> 2], [mem], o) >> 2; q = [f32[p], f32[p + 1] + 10, f32[p + 2] + 70]; });
      const poll = host.input.poll; let keys = [{ type: 'keydown', vk: 38 }];
      host.input.poll = () => { const a = [...(poll() || []), ...keys]; keys = []; return a.length ? a : null; };   // he walks: a touch is found by moving
      put(esp, k, q);
      for (let j = 0; j < 150; j++) [k, esp] = yield;
      out({ start, touches: fx.stats.touches, target: u8[o + 0x170] });
    },
    // the Tower: RedCat put into its two side rooms, twice; the objects' "is a secret" and "was counted" bytes
    *secrets() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      u8[k.props + 0x14] = 1;
      const rooms = ['telepoort04a_trigger', 'telepoort05a_trigger'].map((n) => fx.find(esp, n)), before = u32.slice(k.props >> 2, (k.props + 0x80) >> 2);
      const read = () => rooms.map((o) => [u8[o + 0xAA], u8[o + 0xAC]]), r = { before: read() };
      for (const y of opt('order', '') === 'back' ? [[0, 1762, 0], [0, 1760, 1008], [0, 1762, 0]] : [[0, 1760, 1008], [0, 1762, 0], [0, 1760, 1008]]) { put(esp, k, y); for (let j = 0; j < 180; j++) [k, esp] = yield; }
      r.after = read(); r.props = []; for (let j = 0; j < before.length; j++) { const v = u32[(k.props >> 2) + j]; if (v !== before[j] && v < 1000) r.props.push([j * 4, before[j], v]); }
      out(r);
    },
    // which music plays when an ordinary enemy threatens (--enemy) and when an end boss does (0x422880)
    *fight() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      const music = () => [...host.dsound.buffers].filter((b) => b.playing && /ENDBOSSES|SPOOKKORT|LEVEL \d/i.test(b.file)).map((b) => [b.file.split('\\').pop().toLowerCase(), b.volume]), r = {};
      const enemy = fx.find(esp, opt('enemy', ''));
      for (let j = 0; j < 120; j++) [k, esp] = yield;
      r.level = music();
      fx.scratch(esp, () => m.call(0x422630, [], enemy)); for (let j = 0; j < 180; j++) [k, esp] = yield; r.enemy = music();
      fx.scratch(esp, () => m.call(0x422880, [1], enemy)); for (let j = 0; j < 180; j++) [k, esp] = yield; r.boss = music();
      fx.scratch(esp, () => m.call(0x422880, [0], enemy)); fx.scratch(esp, () => m.call(0x422740, [], enemy)); for (let j = 0; j < 180; j++) [k, esp] = yield; r.after = music();
      out(r);
    },
    // --boss name --at x,y,z: RedCat is put there, near an end boss that is enabled as a script does it: does the boss itself ask for the special music?
    *bossfight() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      u8[k.props + 0x14] = 1;
      const boss = fx.find(esp, opt('boss', '')), e = opt('at', '').split(',').map(Number), files = new Set(); let flag = 0;
      put(esp, k, e);
      send(esp, boss, 'Enable', k.pl);
      for (let j = 0; j < 1500 && files.size < 3 && !(flag > 120); j++) { [k, esp] = yield; if (u8[0x6B51B0]) flag++; for (const b of host.dsound.buffers) if (b.playing && /ENDBOSSES|SPOOKKORT/i.test(b.file)) files.add(b.file.split('\\').pop().toLowerCase()); }
      out({ found: !!boss, special: flag > 0, files: [...files] });
    },
    // the Graveyard's maze with its button pressed: the triggers used up, then RedCat outside the maze by its way in, by its exit, and in it again
    *mazeagain() {
      let [k, esp] = yield; [k, esp] = yield* begin(k, esp);
      const T = { heg1_trigger_mc: [-928, 536, -815], heg3_trigger1_mc: [-1296, 536, -576], heg3_trigger2_mc: [-1104, 536, -840], heg2_closetrigger_mc: [-1164, 551, -576], heg5_trigger_mc: [-1500, 552, -960] };
      const n = Object.keys(T), o = n.map((x) => fx.find(esp, x)), hedge = fx.find(esp, 'heg1_mc'), lamp = fx.find(esp, 'mazedeur1_groen');
      const read = () => ({ counts: o.map((x) => i32[(x + 0x174) >> 2]).join(''), wayIn: +f32[(hedge + 0x100) >> 2].toFixed(2), lamp: u8[lamp + 0x7C], resets: fx.stats.mazeResets });
      const walk = function* () { u8[k.engine + 0x48] = 0; for (const x of n) { put(esp, k, T[x]); for (let j = 0; j < 90; j++) [k, esp] = yield; } };
      const r = { start: read() };
      yield* walk(); send(esp, lamp, 'Enable', k.pl); for (let j = 0; j < 30; j++) [k, esp] = yield; r.finished = read();
      put(esp, k, [-930, 560, -440]); for (let j = 0; j < 10; j++) [k, esp] = yield; r.outside = read();
      yield* walk(); r.second = read();
      put(esp, k, [-1563, 560, -1760]); for (let j = 0; j < 10; j++) [k, esp] = yield; r.exit = read();
      out(r);
    },
    // --shot name: a camera trigger of the level is enabled (as its script does); with --skip 1 a skip is asked for half a second later.
    // --until 1: wait up to 15 s for the shot (a motion that switches cameras on). Two damage meanwhile, and how long (game time and passes) RedCat was held
    *shot() {
      let [k, esp] = yield;
      [k, esp] = yield* begin(k, esp);
      for (let j = 0; j < 30; j++) [k, esp] = yield;
      const cam = () => { const c = u32[(k.pl + 0x250) >> 2]; return [i32[(c + 0x450) >> 2], i32[(c + 0x50C) >> 2], u8[k.pl + 0x371]]; }, r = { before: cam() };
      const o = fx.find(esp, opt('shot', '')); r.found = !!o;
      if (opt('how', '') === 'trigger') fx.scratch(esp, () => m.call(0x4D4310, [k.pl], o)); else send(esp, o, 'Enable', k.pl);
      for (let j = 0; j < 30 || (j < 900 && opt('until', '') && !host.skip.shotNow()); j++) [k, esp] = yield;
      r.during = cam(); r.cut = i32[(k.pl + 0x300) >> 2]; r.offered = host.skip.shotNow(); const n0 = host.skip.count;
      if (opt('skip', '')) { host.skip.request(); [k, esp] = yield; r.taken = host.skip.count - n0; r.active = host.skip.active; const h = health(k); hurt(esp, k.pl, 2); r.lost = h - health(k); }
      const t0 = time(); let n = 0; while (([7, 8, 10].includes(cam()[0]) || host.skip.active) && n++ < 3000) [k, esp] = yield;
      Object.assign(r, { passes: n, seconds: +((time() - t0) / 1000).toFixed(1), after: cam(), skip: [host.skip.result, host.skip.tailWhy, host.skip.ms] });
      for (let j = 0; j < 5; j++) [k, esp] = yield;
      const h = health(k); hurt(esp, k.pl, 2); r.lostAfter = h - health(k);
      out(r);
    },

    // the Graveyard maze: the five triggers in order, a death, the five triggers again
    *maze() {
      let [k, esp] = yield;
      while (!controlled(k)) [k, esp] = yield;
      const T = ['heg1_trigger_mc', 'heg2_closetrigger_mc', 'heg3_trigger1_mc', 'heg3_trigger2_mc', 'heg5_trigger_mc'], C = ['heg1_mc', 'heg3_mc', 'heg4_mc', 'heg5_mc'];
      const at = { heg1_trigger_mc: [-928, 536, -815], heg2_closetrigger_mc: [-1164, 551, -576], heg3_trigger1_mc: [-1296, 536, -576], heg3_trigger2_mc: [-1104, 536, -840], heg5_trigger_mc: [-1500, 552, -960] };
      const obj = Object.fromEntries([...T, ...C, 'heg2_mc', 'heg6_mc'].map((n) => [n, fx.find(esp, n)]));
      const read = () => ({ counts: T.map((n) => i32[(obj[n] + 0x174) >> 2]).join(''), enabled: T.map((n) => u8[obj[n] + 0x7C]).join(''), hedges: C.map((n) => +f32[(obj[n] + 0x100) >> 2].toFixed(2)), door: i32[(obj.heg2_mc + 0x16C) >> 2] });
      const walk = function* () { u8[k.engine + 0x48] = 0; for (const n of T) { put(esp, k, at[n]); for (let j = 0; j < 240; j++) [k, esp] = yield; } };
      const r = { start: read() };
      yield* walk(); r.walked = read();
      // a death: collision back on (flight would protect him), then the game's own Kill
      put(esp, k, at.heg1_trigger_mc); u8[k.engine + 0x48] = 1; u8[k.props + 0x14] = 0;
      for (let j = 0; j < 5; j++) [k, esp] = yield;
      const other = +f32[(obj.heg6_mc + 0x100) >> 2].toFixed(2);
      m.call(0x4DD1A0, [], k.pl);
      for (let j = 0; j < 3000 && !(health(k) > 0); j++) [k, esp] = yield;
      for (let j = 0; j < 30; j++) [k, esp] = yield;
      r.afterDeath = read(); r.lives = i32[(k.props + 0x44) >> 2]; r.resets = fx.stats.mazeResets; r.otherHedgeMoved = +f32[(obj.heg6_mc + 0x100) >> 2].toFixed(2) !== other;
      yield* walk(); r.second = read();
      out(r);
    },
  };

  // soundRelease: the adventure goes from the Forest to the Castle with the game's own command "nextsave" (as the
  // savestate check does it; the fire key answers the results screen), then: what the sound manager still holds
  scenarios.sounds = function* () {
    let [k, esp] = yield;
    for (let n = 0; n < 200; n++) [k, esp] = yield;
    const sound = () => {
      const sys = u32[(u32[ENGINE >> 2] + 0xFC) >> 2], sm = u32[(u32[(sys + 0x50) >> 2] + 4) >> 2];
      const held = new Set(); let defs = 0;
      for (let p = u32[(sys + 0x34) >> 2]; p && p < u32[(sys + 0x38) >> 2]; p += 4) { held.add(u32[(u32[p >> 2] + 0x1C) >> 2]); defs++; }
      let channels = 0, loose = 0, looseBytes = 0;
      for (let c = u32[(sm + 0xC) >> 2]; c; c = u32[(c + 0x1C) >> 2]) { channels++; if (!held.has(u32[(c + 4) >> 2])) { loose++; const b = m.objects.get(u32[c >> 2]); looseBytes += (b ? b.size : 0) + (u32[(c + 0x18) >> 2] ? host.heap.sizeOf(u32[(c + 0x18) >> 2]) : 0); } }
      const music = []; for (let p = u32[(sys + 0x74) >> 2]; p && p < u32[(sys + 0x78) >> 2]; p += 4) { const o = u32[p >> 2]; music.push([i32[(o + 0x14) >> 2], u8[o + 0x38]]); }
      return { channels, count: u32[sm >> 2], defs, loose, looseBytes, music, buffers: host.dsound.buffers.size, heap: host.heap.bytesInUse };
    };
    const r = { before: sound() };
    const at = host.mainLoop.passes;
    m.call(0x4040F0, [0x694A68, 8], k.g + 0x68);                 // m_Command = "nextsave"
    const poll = host.input.poll; let lastKey = 0;
    host.input.poll = () => { const now = time(); if (host.mainLoop.passes === at && now - lastKey > 1000) { lastKey = now; return [Math.floor(now / 1000) % 2 === 0 ? { type: 'keydown', vk: 17, ch: 0 } : { type: 'keyup', vk: 17 }]; } return poll(); };
    [k, esp] = yield;
    r.after = sound();
    for (let n = 0; n < 200; n++) [k, esp] = yield;
    r.later = sound(); r.stats = { music: fx.stats.musicReleased, sounds: fx.stats.soundsReleased, bytes: fx.stats.soundBytesReleased };
    out(r);
  };

  // skyBackdrop, smoothSprites, hudShape (picture only): a renderer that takes everything and keeps nothing, so that the driver
  // converts its textures as it does in the browser; the run goes on to its end and then says what the driver did
  scenarios.looker = function* () { for (;;) yield; };
  if (opt('fx', '') === 'looker') {
    host.render = { init() {}, shutdown() {}, beginScene() {}, endScene() {}, uploadTexture() {}, uploadLightmap() {}, destroyTexture() {}, forget() {}, decal() {}, draw() {} };
    process.on('exit', () => console.log('[looker] ' + JSON.stringify({ sky: host.gdriver.skyPolys, smoothed: host.gdriver.smoothed, reshaped: host.gdriver.reshaped, bitmaps: host.gdriver.bitmapsSeen, strangers: host.gdriver.strangers, frames: host.gdriver.frames })));
  }

  const name = opt('fx', '');
  if (!scenarios[name]) throw new Error('fixes-plugin: unknown scenario ' + name);
  let g = null;
  host.mainLoop.beforePass.push((esp) => {
    const k = chain();
    if (!k.pl || !k.props || k.state !== 3) return;
    if (!g) { g = scenarios[name](); g.next(); }
    if (g.next([k, esp]).done) stop();
  });
}
