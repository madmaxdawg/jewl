// Makes the Linux file to share on GitHub Releases:
//   dist/Jewl-linux.AppImage   one file: make it runnable (chmod +x) and double-click it. Works on most Linux systems.
// The name stays the same every release so `releases/latest/download/Jewl-linux.AppImage` keeps working.
// Run this on Linux. (The Windows files come from `npm run dist` on Windows.)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { packJewl, root } from './pack.mjs';
import { buildCdHelper } from './build-cd.mjs';

const distDir = path.join(root, 'dist');
const work = path.join(distDir, 'work-linux');
buildCdHelper(); // reads audio CDs
console.log('Packaging...');
const out = await packJewl(work, 'linux');

console.log('Building the AppImage...');
const builder = path.join(root, 'node_modules', 'electron-builder', 'cli.js');
execFileSync(process.execPath, [builder, '--linux', 'AppImage', '--x64', '--prepackaged', out, '--publish', 'never'], { cwd: root, stdio: 'inherit' });
fs.rmSync(work, { recursive: true, force: true });

// Keep the Windows files if they're here; remove electron-builder's leftovers.
const keep = ['Jewl-Setup.exe', 'Jewl-windows.zip', 'Jewl-linux.AppImage'];
for (const f of fs.readdirSync(distDir)) if (!keep.includes(f)) fs.rmSync(path.join(distDir, f), { recursive: true, force: true });
const file = path.join(distDir, 'Jewl-linux.AppImage');
console.log(`Done: dist/Jewl-linux.AppImage (${(fs.statSync(file).size / 1048576).toFixed(0)} MB)`);
