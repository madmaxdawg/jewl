// Lyrics lookup: a .lrc file next to the song → lyrics embedded in the file → cache → LRCLIB (free, no account).
import fs from 'node:fs';
import path from 'node:path';
import { net } from 'electron';
import { parseFile } from 'music-metadata';

const UA = 'Jewl/1.0 (desktop music player)';
const RETRY_MISSING_AFTER = 7 * 86400000; // look a song up again after a week if nothing was found

const isSynced = (s) => /\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/.test(s || '');

async function fromSidecar(file) {
  const base = file.slice(0, -path.extname(file).length);
  for (const ext of ['.lrc', '.LRC', '.txt']) {
    try {
      const text = fs.readFileSync(base + ext, 'utf8').replace(/^﻿/, '');
      if (text.trim()) return isSynced(text) ? { synced: text, plain: null, source: 'lrc file' } : { synced: null, plain: text, source: 'text file' };
    } catch {}
  }
  return null;
}

async function fromTags(file) {
  try {
    const m = await parseFile(file, { skipCovers: true, duration: false });
    for (const l of m.common.lyrics || []) {
      if (l.syncText?.length) {
        const synced = l.syncText.map((s) => {
          const ms = s.timestamp ?? 0, mm = Math.floor(ms / 60000), ss = ((ms % 60000) / 1000).toFixed(2).padStart(5, '0');
          return `[${String(mm).padStart(2, '0')}:${ss}]${s.text}`;
        }).join('\n');
        return { synced, plain: null, source: 'file tags' };
      }
      const text = typeof l === 'string' ? l : l.text;
      if (text?.trim()) return isSynced(text) ? { synced: text, plain: null, source: 'file tags' } : { synced: null, plain: text, source: 'file tags' };
    }
  } catch {}
  return null;
}

async function lrclib(pathAndQuery) {
  const res = await net.fetch(`https://lrclib.net${pathAndQuery}`, { headers: { 'User-Agent': UA } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`LRCLIB ${res.status}`);
  return res.json();
}
const asResult = (r) => r && {
  synced: r.syncedLyrics || null, plain: r.plainLyrics || null, instrumental: !!r.instrumental, source: 'LRCLIB',
  id: r.id, title: r.trackName, artist: r.artistName, album: r.albumName, duration: r.duration,
};
const firstArtist = (a) => (a || '').split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\bx\b)\s*/i)[0];

export async function searchLyrics({ title, artist, album, duration }) {
  const q = new URLSearchParams({ track_name: title, artist_name: firstArtist(artist) });
  let list = (await lrclib(`/api/search?${q}`)) || [];
  if (!list.length) list = (await lrclib(`/api/search?${new URLSearchParams({ q: `${title} ${firstArtist(artist)}` })}`)) || [];
  return list
    .map((r) => ({ ...asResult(r), diff: Math.abs((r.duration || 0) - (duration || 0)) }))
    .sort((a, b) => (!!b.synced - !!a.synced) || a.diff - b.diff)
    .slice(0, 12);
}

export async function getLyrics(library, trackId, { refresh = false } = {}) {
  // Songs on a CD aren't in the library: main.js passes { path: 'cd:…', title, artist, album, duration, cd: true } instead of an ID.
  const t = typeof trackId === 'object' ? trackId : library.get('SELECT path, title, artist, album, duration FROM tracks WHERE id=?', [trackId]);
  if (!t) return { status: 'none' };
  const local = t.cd ? null : (await fromSidecar(t.path)) || (await fromTags(t.path));
  if (local) return { status: 'ok', ...local };
  const cached = library.get('SELECT * FROM lyrics WHERE path=?', [t.path]);
  if (cached && !refresh && (cached.synced || cached.plain || cached.instrumental || Date.now() - cached.fetched_at < RETRY_MISSING_AFTER)) {
    return cached.synced || cached.plain || cached.instrumental
      ? { status: 'ok', synced: cached.synced, plain: cached.plain, instrumental: !!cached.instrumental, source: cached.source }
      : { status: 'none' };
  }
  let found = null;
  try {
    const q = new URLSearchParams({ track_name: t.title, artist_name: firstArtist(t.artist), album_name: t.album || '', duration: String(Math.round(t.duration || 0)) });
    found = asResult(await lrclib(`/api/get?${q}`));
    if (!found) {
      const hits = await searchLyrics({ title: t.title, artist: t.artist, album: t.album, duration: t.duration });
      found = hits.find((h) => h.diff <= 4 && (h.synced || h.plain || h.instrumental)) || null;
    }
  } catch (e) {
    return { status: 'error', error: e.message };
  }
  saveLyrics(library, t.path, found);
  return found && (found.synced || found.plain || found.instrumental) ? { status: 'ok', ...found } : { status: 'none' };
}

export function saveLyrics(library, filePath, r) {
  library.run(`INSERT INTO lyrics(path,synced,plain,instrumental,source,fetched_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(path) DO UPDATE SET synced=excluded.synced, plain=excluded.plain, instrumental=excluded.instrumental, source=excluded.source, fetched_at=excluded.fetched_at`,
  [filePath, r?.synced || null, r?.plain || null, r?.instrumental ? 1 : 0, r?.source || 'LRCLIB', Date.now()]);
  library.save();
}
