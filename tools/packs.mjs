// Packs: the original files a world reads together, joined into one file each, so that a world
// starts with a few requests instead of more than five hundred (docs/hosting.md, "Requests").
// Made from public/game/preload.json (tools/build-preload.mjs):
//   common       what every world reads at its start
//   w<N>         what world N reads at its start besides that
//   w<N>-later   the sounds and voices world N names that it did not read at its start
// A pack is the files one after the other, nothing in between. Its name holds the hash of its
// content (data/packs/<group>.<hash>.pack), so a pack that did not change keeps its address from
// one release to the next and the browser's copy stays good. game/packs.json says which file lies
// where; the game thread reads them (source/web/worker.js). The original files stay in data/ as well:
// a file that is in no pack, and every file of a server without packs, is fetched by itself.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

/** -> { index (packs.json), packs: [{ rel (below data/), bytes }] } */
export function makePacks(preload, manifest, originals) {
  const sizes = new Map(manifest.files);
  const groups = [['common', preload.common]];
  for (const [world, lists] of Object.entries(preload.worlds)) {
    groups.push([`w${world}`, lists.start]);
    if (lists.later && lists.later.length) groups.push([`w${world}-later`, lists.later]);
  }
  const index = { version: 1, packs: {} };
  const packs = [];
  for (const [name, list] of groups) {
    const names = [...new Set(list)].filter((n) => sizes.has(n));
    if (!names.length) continue;
    const parts = [], files = [];
    let at = 0;
    for (const n of names) {
      const data = fs.readFileSync(path.join(originals, n));
      if (data.length !== sizes.get(n)) throw new Error(`${n}: ${data.length} bytes, files.json says ${sizes.get(n)}`);
      parts.push(data); files.push([n, at, data.length]); at += data.length;
    }
    const bytes = Buffer.concat(parts);
    const rel = `packs/${name}.${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}.pack`;
    index.packs[name] = { url: rel, size: bytes.length, files };
    packs.push({ rel, bytes });
  }
  return { index, packs };
}
