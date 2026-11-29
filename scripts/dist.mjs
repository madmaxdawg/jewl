// Makes the files to share on GitHub Releases:
//   dist/Jewl-Setup.exe     installer (recommended): installs for the current user, adds Start menu + desktop shortcuts and an uninstaller
//   dist/Jewl-windows.zip   portable: unzip anywhere and run Jewl.exe
// File names stay the same every release so `releases/latest/download/<name>` links keep working.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { packJewl, root } from './pack.mjs';

const distDir = path.join(root, 'dist');
fs.rmSync(distDir, { recursive: true, force: true });
const work = path.join(distDir, 'work');
console.log('Packaging...');
const out = await packJewl(work);
const folder = path.join(distDir, 'Jewl');
fs.renameSync(out, folder);
fs.rmSync(work, { recursive: true, force: true });

console.log('Building the installer...');
const builder = path.join(root, 'node_modules', 'electron-builder', 'cli.js');
execFileSync(process.execPath, [builder, '--win', 'nsis', '--x64', '--prepackaged', folder, '--publish', 'never'], { cwd: root, stdio: 'inherit' });

console.log('Zipping...');
const zip = path.join(distDir, 'Jewl-windows.zip');
// tar.exe ships with Windows 10+ and writes real .zip files with -a.
execFileSync('tar.exe', ['-a', '-c', '-f', zip, '-C', distDir, 'Jewl'], { stdio: 'inherit' });

// Keep only the two files to upload.
for (const f of fs.readdirSync(distDir)) if (!['Jewl-Setup.exe', 'Jewl-windows.zip'].includes(f)) fs.rmSync(path.join(distDir, f), { recursive: true, force: true });
for (const f of fs.readdirSync(distDir)) console.log(`Done: dist\\${f} (${(fs.statSync(path.join(distDir, f)).size / 1048576).toFixed(0)} MB)`);
