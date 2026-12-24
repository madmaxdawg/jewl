// iPhone photos (HEIC). Electron can't read them, so Jewl turns them into a JPG with its own ffmpeg.
// Most iPhone photos are a grid of 512×512 tiles that ffmpeg 7.0 doesn't put together itself,
// so this reads the layout from the file and has ffmpeg join the tiles, crop, and turn the picture upright.
import { execFile } from 'node:child_process';

/** Reads the parts of a HEIF file that say how to build its main picture. Returns null if it isn't one. */
export function parseHeif(buf) {
  const u8 = (o) => buf[o], u16 = (o) => buf.readUInt16BE(o), u32 = (o) => buf.readUInt32BE(o);
  const num = (o, n) => (n === 0 ? 0 : n === 2 ? u16(o) : n === 4 ? u32(o) : n === 8 ? Number(buf.readBigUInt64BE(o)) : NaN);
  function* boxes(o, end) {
    while (o + 8 <= end) {
      let size = u32(o), head = 8;
      const type = buf.toString('latin1', o + 4, o + 8);
      if (size === 1) { size = Number(buf.readBigUInt64BE(o + 8)); head = 16; } else if (size === 0) size = end - o;
      if (size < head || o + size > end) return;
      yield { type, start: o + head, end: o + size };
      o += size;
    }
  }
  const find = (o, end, type) => { for (const b of boxes(o, end)) if (b.type === type) return b; return null; };
  if (find(0, buf.length, 'ftyp') === null) return null;
  const meta = find(0, buf.length, 'meta');
  if (!meta) return null;
  const m0 = meta.start + 4; // meta is a "full box": version and flags first
  const items = new Map(); // id → { type, props: [], dimg: [], data: [[offset, length]], method }
  const item = (id) => { if (!items.has(id)) items.set(id, { type: '', props: [], dimg: [], data: [], method: 0 }); return items.get(id); };
  let primary = null, idat = null;
  const props = [];
  for (const b of boxes(m0, meta.end)) {
    const v = u8(b.start), p = b.start + 4;
    if (b.type === 'pitm') primary = v === 0 ? u16(p) : u32(p);
    else if (b.type === 'idat') idat = b;
    else if (b.type === 'iinf') {
      for (const e of boxes(p + (v === 0 ? 2 : 4), b.end)) {
        if (e.type !== 'infe' || u8(e.start) < 2) continue;
        const ev = u8(e.start), q = e.start + 4, id = ev === 2 ? u16(q) : u32(q), t = q + (ev === 2 ? 2 : 4) + 2;
        item(id).type = buf.toString('latin1', t, t + 4);
      }
    } else if (b.type === 'iref') {
      const n = v === 0 ? 2 : 4;
      for (const r of boxes(p, b.end)) {
        if (r.type !== 'dimg') continue;
        const from = num(r.start, n), count = u16(r.start + n);
        for (let i = 0; i < count; i++) item(from).dimg.push(num(r.start + n + 2 + i * n, n));
      }
    } else if (b.type === 'iloc') {
      const offSize = u8(p) >> 4, lenSize = u8(p) & 15, baseSize = u8(p + 1) >> 4, indexSize = v >= 1 ? u8(p + 1) & 15 : 0;
      let q = p + 2;
      const count = v < 2 ? u16(q) : u32(q);
      q += v < 2 ? 2 : 4;
      for (let i = 0; i < count; i++) {
        const id = v < 2 ? u16(q) : u32(q);
        q += v < 2 ? 2 : 4;
        let method = 0;
        if (v >= 1) { method = u16(q) & 15; q += 2; }
        q += 2; // data reference index
        const base = num(q, baseSize);
        q += baseSize;
        const extents = u16(q);
        q += 2;
        const it = item(id);
        it.method = method;
        for (let x = 0; x < extents; x++) {
          q += indexSize;
          const off = num(q, offSize); q += offSize;
          const len = num(q, lenSize); q += lenSize;
          it.data.push([base + off, len]);
        }
      }
    } else if (b.type === 'iprp') {
      const ipco = find(b.start, b.end, 'ipco'), ipma = find(b.start, b.end, 'ipma');
      if (ipco) for (const pr of boxes(ipco.start, ipco.end)) props.push(pr);
      if (ipma) {
        const mv = u8(ipma.start), wide = u8(ipma.start + 3) & 1;
        let q = ipma.start + 4;
        const count = u32(q);
        q += 4;
        for (let i = 0; i < count; i++) {
          const id = mv < 1 ? u16(q) : u32(q);
          q += mv < 1 ? 2 : 4;
          const n = u8(q++);
          for (let k = 0; k < n; k++) {
            const index = wide ? u16(q) & 0x7fff : u8(q) & 0x7f;
            q += wide ? 2 : 1;
            if (index) item(id).props.push(index - 1);
          }
        }
      }
    }
  }
  if (primary == null || !items.has(primary)) return null;
  const size = (id) => {
    for (const i of items.get(id)?.props || []) { const pr = props[i]; if (pr?.type === 'ispe') return { w: u32(pr.start + 4), h: u32(pr.start + 8) }; }
    return null;
  };
  // Turning and mirroring, in the order the file lists them.
  const turns = [];
  for (const i of items.get(primary).props) {
    const pr = props[i];
    if (pr?.type === 'irot') turns.push({ rot: u8(pr.start) & 3 });
    else if (pr?.type === 'imir') turns.push({ mirror: u8(pr.start) & 1 });
  }
  const main = items.get(primary), out = { primary, type: main.type, turns, size: size(primary) };
  if (main.type === 'grid') {
    let data = null;
    if (main.data.length) {
      const [off, len] = main.data[0];
      data = main.method === 1 && idat ? buf.subarray(idat.start + off, idat.start + off + len) : main.method === 0 ? buf.subarray(off, off + len) : null;
    }
    if (!data || data.length < 8) return null;
    const big = data[1] & 1;
    out.grid = {
      rows: data[2] + 1, cols: data[3] + 1,
      w: big ? data.readUInt32BE(4) : data.readUInt16BE(4), h: big ? data.readUInt32BE(8) : data.readUInt16BE(6),
      tiles: main.dimg, tile: size(main.dimg[0]),
    };
    if (!out.grid.tile || out.grid.tiles.length < out.grid.rows * out.grid.cols) return null;
  }
  return out;
}

/** The ffmpeg arguments that turn a HEIF picture (described by parseHeif) into one JPG on stdout. */
export function heifArgs(file, h) {
  const turn = h.turns.map((t) => ('rot' in t ? ['', 'transpose=2', 'hflip,vflip', 'transpose=1'][t.rot] : t.mirror ? 'vflip' : 'hflip')).filter(Boolean);
  let graph;
  if (h.grid) {
    const { rows, cols, w, h: gh, tiles, tile } = h.grid, n = rows * cols;
    const inputs = tiles.slice(0, n).map((id) => `[0:i:${id}]`).join('');
    const layout = Array.from({ length: n }, (_, i) => `${(i % cols) * tile.w}_${Math.floor(i / cols) * tile.h}`).join('|');
    graph = `${inputs}${n > 1 ? `xstack=inputs=${n}:layout=${layout},` : 'null,'}crop=${w}:${gh}:0:0${turn.length ? `,${turn.join(',')}` : ''}[out]`;
  } else graph = `[0:i:${h.primary}]${turn.length ? turn.join(',') : 'null'}[out]`;
  return ['-v', 'error', '-noautorotate', '-i', file, '-filter_complex', graph, '-map', '[out]', '-frames:v', '1', '-q:v', '2', '-f', 'image2pipe', '-c:v', 'mjpeg', '-'];
}

/** An iPhone photo as JPG bytes, made with ffmpeg at `ffmpeg`. Null if it can't. */
export function heicToJpeg(ffmpeg, file, buf) {
  let h = null;
  try { h = parseHeif(buf); } catch {}
  if (!h || !ffmpeg) return Promise.resolve(null);
  return new Promise((resolve) => execFile(ffmpeg, heifArgs(file, h), { encoding: 'buffer', maxBuffer: 256 * 1024 * 1024, timeout: 60000 },
    (err, out) => resolve(err || !out?.length ? null : out)));
}
