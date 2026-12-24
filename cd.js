// Audio CDs: notices discs, works out which album it is, and streams the audio to the player.
// The drive itself is handled by a small helper program (native/jewl-cd.c). Linux only for now.
//
// The whole disc is served as one long WAV file (media://cd/<disc id>), and songs are just positions in it.
// That's how a real CD works too: one continuous track, so albums play without any gaps.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';

export const SECTOR = 2352;      // bytes of audio per sector
export const PER_SECOND = 75;    // sectors per second
const CHUNK = 75;                // sectors read at a time (1 second)
const AHEAD = 25;                // seconds to read ahead, so a scratch or a slow drive isn't heard
const KEEP = 90;                 // seconds of audio kept in memory
const SESSION_GAP = 11400;       // sectors between the music and the computer part of an "enhanced" CD

// ---------- working out what's on the disc ----------
/** Turns the helper's track list into the songs on the disc. Data tracks are left out. */
export function parseDisc({ tracks, leadout }) {
  const songs = [];
  tracks.forEach((t, i) => {
    if (!t.audio) return;
    const following = tracks[i + 1];
    let end = following ? following.lba : leadout;
    if (following && !following.audio && end - SESSION_GAP > t.lba) end -= SESSION_GAP;
    songs.push({ n: t.n, lba: t.lba, sectors: end - t.lba });
  });
  if (!songs.length) return null;
  const first = songs[0].lba, last = songs.at(-1);
  const end = last.lba + last.sectors;
  return {
    id: discId(songs, end), first, sectors: end - first,
    toc: [songs[0].n, last.n, end + 150, ...songs.map((s) => s.lba + 150)],
    tracks: songs.map((s) => ({ n: s.n, start: (s.lba - first) / PER_SECOND, duration: s.sectors / PER_SECOND })),
  };
}
/** MusicBrainz disc ID: a fingerprint of where the songs start. The same album pressing always has the same one. */
export function discId(songs, end) {
  const hex = (v, n) => v.toString(16).toUpperCase().padStart(n, '0');
  const at = new Map(songs.map((s) => [s.n, s.lba + 150]));
  let s = hex(songs[0].n, 2) + hex(songs.at(-1).n, 2) + hex(end + 150, 8);
  for (let i = 1; i <= 99; i++) s += hex(at.get(i) || 0, 8);
  return crypto.createHash('sha1').update(s).digest('base64').replace(/\+/g, '.').replace(/\//g, '_').replace(/=/g, '-');
}

/** CD-Text: song names stored on some discs. Returns { title, artist, tracks: Map(n -> {title, artist}) } or null. */
export function parseCdText(hex) {
  const b = Buffer.from(hex || '', 'hex');
  const text = { 0x80: [], 0x81: [] };
  for (let p = 4; p + 18 <= b.length; p += 18) {
    const type = b[p], flags = b[p + 3];
    if (!text[type] || flags & 0xf0) continue; // only the first language, and not double-byte text
    text[type].push({ track: b[p + 1] & 0x7f, data: b.subarray(p + 4, p + 16) });
  }
  const names = (packs) => {
    const out = new Map();
    if (!packs.length) return out;
    const parts = Buffer.concat(packs.map((p) => p.data)).toString('latin1').split('\0');
    parts.pop(); // whatever follows the last terminator is padding
    let prev = '';
    parts.forEach((s, i) => { const v = s === '\t' ? prev : s.trim(); prev = v; if (v) out.set(packs[0].track + i, v); });
    return out;
  };
  const titles = names(text[0x80]), artists = names(text[0x81]);
  if (!titles.size) return null;
  const tracks = new Map();
  for (const n of new Set([...titles.keys(), ...artists.keys()])) if (n) tracks.set(n, { title: titles.get(n) || '', artist: artists.get(n) || '' });
  return { title: titles.get(0) || '', artist: artists.get(0) || '', tracks };
}

/** Finds the disc in a scan: its middle and radius in pixels. `px` is 4 bytes per pixel. Falls back to the middle of the picture. */
export function findDisc(px, w, h) {
  const guess = { x: w / 2, y: h / 2, r: Math.min(w, h) / 2, found: false };
  const at = (x, y) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  // The background is whatever is in the corners, where a round disc can't reach.
  const c = Math.max(2, Math.round(Math.min(w, h) * 0.03)), corner = [[], [], []];
  for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) for (const p of [at(x, y), at(w - 1 - x, y), at(x, h - 1 - y), at(w - 1 - x, h - 1 - y)]) p.forEach((v, k) => corner[k].push(v));
  const bg = corner.map((l) => l.sort((a, b) => a - b)[l.length >> 1]);
  const cols = new Uint32Array(w), rows = new Uint32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y);
    if (Math.max(Math.abs(p[0] - bg[0]), Math.abs(p[1] - bg[1]), Math.abs(p[2] - bg[2])) > 45) { cols[x]++; rows[y]++; }
  }
  const ends = (l, need) => [l.findIndex((n) => n >= need), l.length - 1 - [...l].reverse().findIndex((n) => n >= need)];
  const [x0, x1] = ends(cols, Math.max(2, h * 0.03)), [y0, y1] = ends(rows, Math.max(2, w * 0.03));
  if (x0 < 0 || y0 < 0) return guess;
  const dw = x1 - x0 + 1, dh = y1 - y0 + 1;
  if (Math.abs(dw - dh) > 0.05 * Math.max(dw, dh) || Math.max(dw, dh) < 0.3 * Math.min(w, h)) return guess;
  return { x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, r: (dw + dh) / 4, found: true };
}

/** Parses "bytes=a-b". Returns [start, end], null for "everything", or false if it's outside the file. */
export function parseRange(header, size) {
  const m = /bytes=(\d*)-(\d*)/.exec(header || '');
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? +m[1] : Math.max(0, size - +m[2]);
  const end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return start >= size || end < start ? false : [start, end];
}
export function wavHeader(bytes) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + bytes, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(bytes, 40);
  return h;
}

// ---------- the drive ----------
export class CdDrive extends EventEmitter {
  /** @param {{helper: string, fake?: string}} opts `fake`: a folder that stands in for a drive (testing). */
  constructor({ helper, fake }) {
    super();
    Object.assign(this, { helper, fake, state: 0, disc: null, raw: null, proc: null, stopped: false, starts: 0 });
    this.resetReads();
  }
  resetReads() {
    this.pending?.forEach((p) => p.reject(new Error('disc removed')));
    this.chunks = new Map();  // chunk number -> Buffer, oldest first
    this.pending = new Map(); // chunk number -> { promise, resolve, reject }
    this.wanted = [];         // chunks the player is waiting for
    this.aheadFrom = -1;
    this.reading = null;
  }

  start() {
    if (this.proc || this.stopped) return;
    const p = spawn(this.helper, this.fake ? ['--fake', this.fake] : [], { stdio: ['pipe', 'pipe', 'inherit'] });
    this.proc = p;
    this.buf = Buffer.alloc(0);
    this.seq = 0;
    p.stdin.on('error', () => {});
    p.on('error', (e) => { console.warn('cd helper', e.message); this.stopped = true; });
    p.stdout.on('data', (d) => this.receive(d));
    p.on('exit', () => {
      this.proc = null;
      this.ejecting?.(false);
      this.update({ state: 0, tracks: [] });
      // If it ever crashes, try again a few times.
      if (!this.stopped && this.starts++ < 5) setTimeout(() => this.start(), 3000);
    });
  }
  stop() { this.stopped = true; this.proc?.stdin.end(); this.proc?.kill(); }

  receive(d) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    for (;;) {
      const nl = this.buf.indexOf(10);
      if (nl < 0) return;
      const line = this.buf.toString('latin1', 0, nl);
      const [cmd, a, b] = line.split(' ');
      let used = nl + 1;
      if (cmd === 'D') {
        const n = +b;
        if (this.buf.length < used + n) return;
        const data = Buffer.from(this.buf.subarray(used, used + n));
        used += n;
        this.buf = this.buf.subarray(used);
        this.gotChunk(+a, data);
        continue;
      }
      this.buf = this.buf.subarray(used);
      if (cmd === 'E') this.gotChunk(+a, null);
      else if (cmd === 'X') this.ejecting?.(a === '1');
      else if (cmd === 'S') { try { this.update(JSON.parse(line.slice(2))); } catch (e) { console.warn('cd helper', e.message); } }
    }
  }

  update(s) {
    const disc = s.state === 3 ? parseDisc(s) : null;
    this.state = s.state;
    if (disc?.id !== this.disc?.id) this.resetReads();
    this.disc = disc;
    this.emit('change', { state: s.state, disc, cdtext: s.cdtext || '' });
  }

  // Reading: one second of audio at a time. What the player needs comes first, then reading ahead.
  chunkSize(i) { return Math.min(CHUNK, this.disc.sectors - i * CHUNK); }
  chunk(i) {
    const have = this.chunks.get(i);
    this.aheadFrom = i + 1;
    if (have) { this.chunks.delete(i); this.chunks.set(i, have); this.pump(); return Promise.resolve(have); }
    let p = this.pending.get(i);
    if (!p) {
      p = {};
      p.promise = new Promise((resolve, reject) => Object.assign(p, { resolve, reject }));
      p.promise.catch(() => {});
      this.pending.set(i, p);
    }
    this.wanted = [i, ...this.wanted.filter((x) => x !== i)];
    this.pump();
    return p.promise;
  }
  pump() {
    if (this.reading || !this.disc || !this.proc) return;
    let i = this.wanted.find((x) => !this.chunks.has(x));
    if (i == null && this.aheadFrom >= 0) {
      const total = Math.ceil(this.disc.sectors / CHUNK);
      for (let k = this.aheadFrom; k < Math.min(total, this.aheadFrom + AHEAD); k++) if (!this.chunks.has(k)) { i = k; break; }
    }
    if (i == null) return;
    this.reading = { seq: ++this.seq, i };
    this.proc.stdin.write(`r ${this.seq} ${this.disc.first + i * CHUNK} ${this.chunkSize(i)}\n`);
  }
  gotChunk(seq, data) {
    if (this.reading?.seq !== seq) return; // from a disc that's gone
    const { i } = this.reading;
    this.reading = null;
    this.wanted = this.wanted.filter((x) => x !== i);
    const p = this.pending.get(i);
    this.pending.delete(i);
    if (!data) { this.aheadFrom = -1; p?.reject(new Error('Couldn’t read the disc')); this.pump(); return; }
    this.chunks.set(i, data);
    while (this.chunks.size > KEEP) this.chunks.delete(this.chunks.keys().next().value);
    p?.resolve(data);
    this.pump();
  }

  eject() {
    if (!this.proc) return Promise.resolve(false);
    return new Promise((resolve) => {
      const done = (ok) => { clearTimeout(t); this.ejecting = null; resolve(ok); };
      const t = setTimeout(() => done(false), 25000);
      this.ejecting = done;
      this.wanted = []; this.aheadFrom = -1;
      this.proc.stdin.write('e\n');
    });
  }

  /** Answers the player's request for (part of) the disc. */
  serve(id, rangeHeader, headers = {}) {
    const disc = this.disc;
    if (!disc || disc.id !== id) return new Response('No such disc', { status: 404, headers });
    const audio = disc.sectors * SECTOR, size = 44 + audio;
    const range = parseRange(rangeHeader, size);
    if (range === false) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } });
    const [start, end] = range || [0, size - 1];
    const head = wavHeader(audio), chunkBytes = CHUNK * SECTOR;
    let pos = start;
    const body = new ReadableStream({
      pull: async (c) => {
        try {
          if (this.disc?.id !== id) throw new Error('disc removed');
          let part;
          if (pos < 44) part = head.subarray(pos, Math.min(44, end + 1));
          else {
            const i = Math.floor((pos - 44) / chunkBytes), from = (pos - 44) % chunkBytes;
            const data = await this.chunk(i);
            part = data.subarray(from, Math.min(data.length, from + end + 1 - pos));
          }
          pos += part.length;
          c.enqueue(new Uint8Array(part));
          if (pos > end) c.close();
        } catch (e) { try { c.error(e); } catch {} }
      },
    }, { highWaterMark: 1 });
    return new Response(body, {
      status: range ? 206 : 200,
      headers: {
        ...headers, 'Content-Type': 'audio/wav', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'Content-Length': String(end - start + 1),
        ...(range ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}),
      },
    });
  }
}

// ---------- album details, remembered per disc ----------
export class CdInfo {
  constructor(dir) { this.dir = dir; }
  file(id, ext) { return path.join(this.dir, id.replace(/[^\w.-]/g, '_') + ext); }
  load(id) { try { return JSON.parse(fs.readFileSync(this.file(id, '.json'), 'utf8')); } catch { return null; } }
  save(id, meta) {
    fs.mkdirSync(this.dir, { recursive: true });
    fs.writeFileSync(this.file(id, '.json'), JSON.stringify(meta));
  }
  cover(id) { const f = this.file(id, '.jpg'); return fs.existsSync(f) ? f : null; }
  saveCover(id, data) { fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(this.file(id, '.jpg'), data); }
  // What's shown on the spinning disc: { mode: 'auto' | 'cover' | 'silver', source: 'archive' | 'own', triedAt }, plus a picture of the real disc.
  face(id) { try { return JSON.parse(fs.readFileSync(this.file(id, '.face.json'), 'utf8')); } catch { return { mode: 'auto' }; } }
  saveFace(id, face) { fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(this.file(id, '.face.json'), JSON.stringify(face)); }
  scan(id) { const f = this.file(id, '.disc.jpg'); return fs.existsSync(f) ? f : null; }
  saveScan(id, data) { fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(this.file(id, '.disc.jpg'), data); }
  removeScan(id) { fs.rmSync(this.file(id, '.disc.jpg'), { force: true }); }
  removeCover(id) { fs.rmSync(this.file(id, '.jpg'), { force: true }); }
}
