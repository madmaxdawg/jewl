// Packages Jewl as its own Jewl.exe (name + diamond icon) and installs it to %LOCALAPPDATA%\Programs\Jewl.
// Usage: `npm run build` (a running Jewl is closed automatically).
import fs from 'node:fs';
import path from 'node:path';
import { execFile, execSync } from 'node:child_process';
import { packJewl } from './pack.mjs';

const programs = path.join(process.env.LOCALAPPDATA, 'Programs');
const buildDir = path.join(programs, 'Jewl-build');
const target = path.join(programs, 'Jewl');

// Quit a running installed Jewl first (it may be hiding in the tray), so its files can be replaced.
const exe = path.join(target, 'Jewl.exe');
const jewlRunning = () => { try { return /Jewl\.exe/i.test(execSync('tasklist /FI "IMAGENAME eq Jewl.exe" /NH', { encoding: 'utf8' })); } catch { return false; } };
if (fs.existsSync(exe) && jewlRunning()) {
  console.log('Closing the running Jewl...');
  execFile(exe, ['--quit']).unref();
  for (let i = 0; i < 20 && jewlRunning(); i++) await new Promise((r) => setTimeout(r, 500));
  if (jewlRunning()) { console.error('Jewl is still running. Quit it from the tray icon (right-click > Quit Jewl), then run the build again.'); process.exit(1); }
}

console.log('Packaging...');
const out = await packJewl(buildDir);
console.log('Installing to', target);
fs.rmSync(target, { recursive: true, force: true });
fs.renameSync(out, target);
fs.rmSync(buildDir, { recursive: true, force: true });
console.log('Done:', path.join(target, 'Jewl.exe'));
