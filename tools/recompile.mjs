#!/usr/bin/env node
// npm run recompile: tools/recomp/build.py with a Python that has Capstone (tools/recomp/requirements.txt).
// Which Python: RC_PYTHON, else this folder's .venv (python3 -m venv .venv && .venv/bin/pip install -r
// tools/recomp/requirements.txt), else the maintainer's analysis environment, else python3 on the PATH.
// Arguments after -- go to build.py (default: --out public/game).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const candidates = [
  process.env.RC_PYTHON,
  path.join(ROOT, '.venv', win ? 'Scripts/python.exe' : 'bin/python'),
  process.env.HOME && path.join(process.env.HOME, '.local/share/reverse-engineering/python-analysis/bin/python'),
].filter(Boolean);
const python = candidates.find((p) => fs.existsSync(p)) || (win ? 'python' : 'python3');
const probe = spawnSync(python, ['-I', '-c', 'import capstone; print(capstone.__version__)'], { encoding: 'utf8' });
if (probe.status !== 0) {
  console.error(`recompile: ${python} has no Capstone. Make an environment for it:\n  python3 -m venv .venv\n  .venv/bin/pip install -r tools/recomp/requirements.txt\n(or name a Python with RC_PYTHON)`);
  process.exit(1);
}
const args = process.argv.slice(2);
console.log(`recompile: ${python} (Capstone ${probe.stdout.trim()})`);
const r = spawnSync(python, ['-I', path.join(ROOT, 'tools/recomp/build.py'), ...(args.length ? args : ['--out', 'public/game'])], { cwd: ROOT, stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
