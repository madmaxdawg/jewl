// Compiles bin/jewl-cd, the small Linux helper that reads audio CDs. Needs gcc (or any C compiler as `cc`).
// `npm start` and `npm run dist:linux` run this for you. On Windows there's nothing to build.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'native', 'jewl-cd.c'), out = path.join(root, 'bin', 'jewl-cd');

export function buildCdHelper() {
  if (process.platform !== 'linux') return false;
  if (fs.existsSync(out) && fs.statSync(out).mtimeMs > fs.statSync(src).mtimeMs) return true;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync(process.env.CC || 'cc', ['-O2', '-std=gnu11', '-Wall', '-Wextra', '-s', '-o', out, src], { stdio: 'inherit' });
  return true;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { if (buildCdHelper()) console.log('CD helper ready: bin/jewl-cd'); } catch (e) { console.warn(`Couldn't build the CD helper, so CDs won't work: ${e.message}`); }
}
