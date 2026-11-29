// Builds icon.ico + renderer/icon.png from assets/icon-source.jpg.
// The source JPG has a fake "transparency" checkerboard baked in, so we find the rounded square,
// cut it out with an anti-aliased rounded-rectangle mask, and export several sizes.
// Run with:  npx electron assets/make-icon.cjs
const { app, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

app.whenReady().then(() => {
  const root = path.join(__dirname, '..');
  const src = nativeImage.createFromPath(path.join(__dirname, 'icon-source.jpg'));
  const { width: W, height: H } = src.getSize();
  const bmp = src.toBitmap(); // BGRA
  const px = (x, y) => { const i = (y * W + x) * 4; return [bmp[i + 2], bmp[i + 1], bmp[i]]; };
  // Checkerboard = light, low-saturation pixels. The icon background is saturated dark blue/purple.
  const isChecker = (x, y) => {
    const [r, g, b] = px(x, y);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return mx > 150 && mx - mn < 40;
  };

  // Flood-fill the checkerboard from the image border so the white diamond inside isn't touched.
  const bg = new Uint8Array(W * H);
  const stack = [];
  for (let x = 0; x < W; x++) { stack.push(x, 0, x, H - 1); }
  for (let y = 0; y < H; y++) { stack.push(0, y, W - 1, y); }
  while (stack.length) {
    const y = stack.pop(), x = stack.pop();
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const k = y * W + x;
    if (bg[k] || !isChecker(x, y)) continue;
    bg[k] = 1;
    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }

  // Bounding box of the icon (non-background pixels), robust to stray pixels.
  const rowCount = (y) => { let n = 0; for (let x = 0; x < W; x++) if (!bg[y * W + x]) n++; return n; };
  const colCount = (x) => { let n = 0; for (let y = 0; y < H; y++) if (!bg[y * W + x]) n++; return n; };
  let top = 0; while (rowCount(top) < W * 0.3) top++;
  let bottom = H - 1; while (rowCount(bottom) < W * 0.3) bottom--;
  let left = 0; while (colCount(left) < H * 0.3) left++;
  let right = W - 1; while (colCount(right) < H * 0.3) right--;
  // Corner radius: how far in from the left edge the top row starts.
  const midY = Math.round((top + bottom) / 2);
  let firstX = left; while (bg[(top + 2) * W + firstX] && firstX < right) firstX++;
  const radius = Math.max(40, (firstX - left) * 1.15);
  console.log({ W, H, top, bottom, left, right, radius: Math.round(radius), midY });

  // Square crop (centered) with an anti-aliased rounded-rect alpha mask, inset 3px to drop the halo.
  const inset = 3;
  const x0 = left + inset, y0 = top + inset, x1 = right - inset, y1 = bottom - inset;
  const side = Math.max(x1 - x0, y1 - y0) + 1;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2, hh = (y1 - y0) / 2, r = radius - inset;
  const out = Buffer.alloc(side * side * 4);
  for (let oy = 0; oy < side; oy++) {
    for (let ox = 0; ox < side; ox++) {
      const sx = Math.round(cx - side / 2 + ox), sy = Math.round(cy - side / 2 + oy);
      const o = (oy * side + ox) * 4;
      if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
      // signed distance to the rounded rectangle
      const dx = Math.abs(sx - cx) - (hw - r), dy = Math.abs(sy - cy) - (hh - r);
      const dist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
      const alpha = Math.max(0, Math.min(1, 0.5 - dist / 1.5));
      if (!alpha) continue;
      const i = (sy * W + sx) * 4;
      out[o] = bmp[i]; out[o + 1] = bmp[i + 1]; out[o + 2] = bmp[i + 2]; out[o + 3] = Math.round(alpha * 255);
    }
  }
  const full = nativeImage.createFromBitmap(out, { width: side, height: side });

  // Export PNGs and a multi-size ICO (PNG-compressed entries, supported since Windows Vista).
  const sizes = [256, 128, 64, 48, 32, 24, 16];
  const pngs = sizes.map((s) => full.resize({ width: s, height: s, quality: 'best' }).toPNG());
  fs.writeFileSync(path.join(root, 'renderer', 'icon.png'), full.resize({ width: 512, height: 512, quality: 'best' }).toPNG());
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((s, k) => {
    const e = 6 + k * 16;
    header.writeUInt8(s >= 256 ? 0 : s, e); header.writeUInt8(s >= 256 ? 0 : s, e + 1);
    header.writeUInt8(0, e + 2); header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(pngs[k].length, e + 8); header.writeUInt32LE(offset, e + 12);
    offset += pngs[k].length;
  });
  fs.writeFileSync(path.join(root, 'icon.ico'), Buffer.concat([header, ...pngs]));
  console.log('wrote icon.ico and renderer/icon.png');
  app.quit();
});
