// Shared packaging settings for `npm run build` (install on this PC) and `npm run dist` (zip for sharing).
import { packager } from '@electron/packager';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

/** Packages Jewl into `outDir` and returns the folder that contains Jewl.exe (or `jewl` on Linux). */
export async function packJewl(outDir, platform = 'win32', afterCopy = []) {
  const win = platform === 'win32';
  fs.rmSync(outDir, { recursive: true, force: true });
  const [out] = await packager({
    dir: root,
    out: outDir,
    name: 'Jewl',
    executableName: win ? 'Jewl' : 'jewl',
    platform,
    arch: 'x64',
    ...(win ? { icon: path.join(root, 'icon.ico') } : {}),
    overwrite: true,
    afterCopy,
    prune: true,
    // ffmpeg and the CD helper must live outside the asar archive so they can be run.
    asar: { unpack: '{**/node_modules/ffmpeg-static/**,**/bin/jewl-cd}' },
    ignore: [
      /^\/scripts($|\/)/, /^\/assets($|\/)/, /^\/docs($|\/)/, /^\/dist($|\/)/, /^\/README\.md$/, /^\/LICENSE$/, /^\/\.gitignore$/,
      /^\/native($|\/)/, ...(win ? [/^\/bin($|\/)/] : []),
      /^\/make-icon\.ps1$/, /^\/\.claude($|\/)/, /^\/\.git($|\/)/,
      // sql.js ships debug/browser builds we don't use; keep only sql-wasm.js + sql-wasm.wasm
      /^\/node_modules\/sql\.js\/dist\/(?!sql-wasm\.(js|wasm)$)/,
      /^\/node_modules\/node-taglib-sharp\/src($|\/)/,
    ],
    appVersion: pkg.version,
    appCopyright: `© ${new Date().getFullYear()} Jewl`,
    win32metadata: {
      CompanyName: 'Jewl',
      FileDescription: 'Jewl',
      ProductName: 'Jewl',
      InternalName: 'Jewl',
      OriginalFilename: 'Jewl.exe',
    },
  });
  return out;
}
