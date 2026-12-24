// Makes the files to share on GitHub Releases:
//   dist/Jewl-Setup.exe     installer (recommended): installs for the current user, adds Start menu + desktop shortcuts and an uninstaller
//   dist/Jewl-windows.zip   portable: unzip anywhere and run Jewl.exe
// File names stay the same every release so `releases/latest/download/<name>` links keep working.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { packJewl, root } from './pack.mjs';

const distDir = path.join(root, 'dist');
const KEEP = ['Jewl-Setup.exe', 'Jewl-windows.zip'];
// Leave other builds in dist alone (the Linux AppImage lives there too).
const linuxFiles = new Set(fs.existsSync(distDir) ? fs.readdirSync(distDir).filter((f) => f.includes('linux')) : []);
for (const f of KEEP.concat('Jewl', 'work')) fs.rmSync(path.join(distDir, f), { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

// Built on Linux or macOS, the packaged copy needs Windows' ffmpeg.exe in place of this PC's ffmpeg.
const windowsFfmpeg = async ({ buildPath }) => {
  if (process.platform === 'win32') return;
  const dir = path.join(buildPath, 'node_modules', 'ffmpeg-static');
  for (const f of fs.readdirSync(dir)) if (/^ffmpeg($|\.)/.test(f)) fs.rmSync(path.join(dir, f));
  console.log('Getting ffmpeg for Windows...');
  execFileSync(process.execPath, ['install.js'], { cwd: dir, stdio: 'inherit', env: { ...process.env, npm_config_platform: 'win32', npm_config_arch: 'x64' } });
  if (!fs.existsSync(path.join(dir, 'ffmpeg.exe'))) throw new Error("Couldn't download ffmpeg for Windows");
};

const work = path.join(distDir, 'work');
console.log('Packaging...');
const out = await packJewl(work, 'win32', [windowsFfmpeg]);
const folder = path.join(distDir, 'Jewl');
fs.renameSync(out, folder);
fs.rmSync(work, { recursive: true, force: true });

console.log('Building the installer...');
const builder = path.join(root, 'node_modules', 'electron-builder', 'cli.js');
execFileSync(process.execPath, [builder, '--win', 'nsis', '--x64', '--prepackaged', folder, '--publish', 'never'], { cwd: root, stdio: 'inherit' });

console.log('Zipping...');
const zip = path.join(distDir, 'Jewl-windows.zip');
// tar.exe ships with Windows 10+ and writes real .zip files with -a. Elsewhere, zip does it.
if (process.platform === 'win32') execFileSync('tar.exe', ['-a', '-c', '-f', zip, '-C', distDir, 'Jewl'], { stdio: 'inherit' });
else execFileSync('zip', ['-q', '-r', '-y', zip, 'Jewl'], { cwd: distDir, stdio: 'inherit' });

// Keep only the two files to upload (and any Linux build that was already there).
for (const f of fs.readdirSync(distDir)) if (!KEEP.includes(f) && !linuxFiles.has(f)) fs.rmSync(path.join(distDir, f), { recursive: true, force: true });
for (const f of KEEP) console.log(`Done: dist/${f} (${(fs.statSync(path.join(distDir, f)).size / 1048576).toFixed(0)} MB)`);
