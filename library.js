// Music library: scanning, tag reading, cover extraction, and a SQLite database (sql.js).
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { parseFile } from 'music-metadata';
import { watch } from 'chokidar';
import { readSnapshot, writeTags, coverPicture } from './tagwriter.js';

const require = createRequire(import.meta.url);
const initSqlJs = require('sql.js');

// Formats Chromium can decode natively.
export const AUDIO_EXT = new Set(['.mp3', '.flac', '.m4a', '.mp4', '.aac', '.ogg', '.oga', '.opus', '.wav', '.webm']);
const COVER_NAMES = ['cover', 'folder', 'front', 'album', 'albumart', 'albumartsmall'];
const COVER_EXT = ['.jpg', '.jpeg', '.png', '.webp'];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tracks(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT UNIQUE NOT NULL,
  mtime REAL, size INTEGER,
  title TEXT, artist TEXT, albumartist TEXT, album TEXT, year INTEGER,
  track_no INTEGER, disc_no INTEGER, duration REAL,
  codec TEXT, bitrate INTEGER, sample_rate INTEGER, bits INTEGER, lossless INTEGER,
  album_id TEXT, play_count INTEGER DEFAULT 0, last_played INTEGER, added_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album_id);
CREATE TABLE IF NOT EXISTS albums(
  id TEXT PRIMARY KEY,
  title TEXT, artist TEXT, year INTEGER,
  cover TEXT, cover_v INTEGER,
  added_at INTEGER, favorite INTEGER DEFAULT 0,
  play_count INTEGER DEFAULT 0, last_played INTEGER,
  track_count INTEGER, duration REAL,
  codec TEXT, lossless INTEGER, bits INTEGER, sample_rate INTEGER, bitrate INTEGER
);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS playlists(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, created_at INTEGER, updated_at INTEGER);
CREATE TABLE IF NOT EXISTS playlist_tracks(id INTEGER PRIMARY KEY AUTOINCREMENT, playlist_id INTEGER NOT NULL, path TEXT NOT NULL, pos REAL NOT NULL);
CREATE INDEX IF NOT EXISTS idx_pl_tracks ON playlist_tracks(playlist_id, pos);
CREATE TABLE IF NOT EXISTS plays(
  id INTEGER PRIMARY KEY AUTOINCREMENT, path TEXT, title TEXT, artist TEXT,
  album_id TEXT, album TEXT, album_artist TEXT, played_at INTEGER, seconds REAL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_plays_time ON plays(played_at);
CREATE TABLE IF NOT EXISTS artists(
  key TEXT PRIMARY KEY, name TEXT, image TEXT, image_v INTEGER, custom_image INTEGER DEFAULT 0,
  deezer_id INTEGER, fans INTEGER, bio TEXT, bio_url TEXT, description TEXT, related TEXT, fetched_at INTEGER
);
CREATE TABLE IF NOT EXISTS lyrics(path TEXT PRIMARY KEY, synced TEXT, plain TEXT, instrumental INTEGER DEFAULT 0, source TEXT, fetched_at INTEGER);
CREATE TABLE IF NOT EXISTS tag_backups(id INTEGER PRIMARY KEY AUTOINCREMENT, album_id TEXT, file TEXT, created_at INTEGER, files INTEGER);
`;

// Columns added after the first release (added on startup if missing).
const MIGRATIONS = {
  tracks: { custom_pos: 'INTEGER', raw_codec: 'TEXT', release_type: 'TEXT' },
  albums: { custom_title: 'TEXT', custom_artist: 'TEXT', custom_year: 'INTEGER', custom_cover: 'TEXT', hidden: 'INTEGER DEFAULT 0',
    kind: 'TEXT', kind_source: 'TEXT', custom_kind: 'TEXT',
    custom_color: 'TEXT', custom_banner: 'TEXT', banner_pos: 'INTEGER', banner_v: 'INTEGER' },
};
const SCAN_VERSION = 6; // bump to force every file to be re-read
// Codecs Chromium can decode itself; anything else is converted by ffmpeg on the fly.
export const NATIVE_CODECS = new Set(['MP3', 'FLAC', 'AAC', 'OPUS', 'OGG', 'WAV']);

const norm = (s) => (s || '').toString().trim().toLowerCase().replace(/\s+/g, ' ');
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
const DISC_DIR = /^(cd|disc|disk)\s*[-_.]?\s*\d+$/i;

function albumDirOf(filePath) {
  let dir = path.dirname(filePath);
  if (DISC_DIR.test(path.basename(dir))) dir = path.dirname(dir);
  return dir;
}

export class Library {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.dbPath = path.join(dataDir, 'library.db');
    this.coverDir = path.join(dataDir, 'covers');
    this.saveTimer = null;
    this.scanning = false;
    this.rescanQueued = false;
    this.idRemap = new Map();
    this.watcher = null;
    this.onChange = () => {};
    this.onProgress = () => {};
  }

  async init() {
    fs.mkdirSync(this.coverDir, { recursive: true });
    const SQL = await initSqlJs({
      locateFile: (f) => path.join(path.dirname(require.resolve('sql.js')), f),
    });
    let data = null;
    try { data = fs.readFileSync(this.dbPath); } catch {}
    this.db = data ? new SQL.Database(data) : new SQL.Database();
    this.db.exec(SCHEMA);
    for (const [table, cols] of Object.entries(MIGRATIONS)) {
      const have = new Set(this.all(`PRAGMA table_info(${table})`).map((c) => c.name));
      for (const [col, type] of Object.entries(cols)) if (!have.has(col)) this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`);
    }
    if ((this.getSetting('scanVersion', 1) || 1) < SCAN_VERSION) {
      this.run('UPDATE tracks SET mtime=0');
      this.setSetting('scanVersion', SCAN_VERSION);
    }
  }

  // ---------- low-level helpers ----------
  all(sql, params = []) {
    const st = this.db.prepare(sql);
    st.bind(params);
    const rows = [];
    while (st.step()) rows.push(st.getAsObject());
    st.free();
    return rows;
  }
  get(sql, params = []) { return this.all(sql, params)[0] || null; }
  run(sql, params = []) { this.db.run(sql, params); }

  save(immediate = false) {
    clearTimeout(this.saveTimer);
    const write = () => {
      const tmp = this.dbPath + '.tmp';
      fs.writeFileSync(tmp, Buffer.from(this.db.export()));
      fs.renameSync(tmp, this.dbPath);
    };
    if (immediate) write();
    else this.saveTimer = setTimeout(write, 1500);
  }

  // ---------- settings ----------
  getSetting(key, fallback = null) {
    const r = this.get('SELECT value FROM settings WHERE key=?', [key]);
    if (!r) return fallback;
    try { return JSON.parse(r.value); } catch { return fallback; }
  }
  setSetting(key, value) {
    this.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      [key, JSON.stringify(value)]);
    this.save();
  }

  // ---------- queries ----------
  getAlbums(includeHidden = false) {
    return this.all(`SELECT id,title,artist,year,cover IS NOT NULL AS has_cover,cover_v,added_at,favorite,play_count,last_played,track_count,duration,codec,lossless,bits,sample_rate,bitrate,hidden,kind,kind_source,custom_kind,
      custom_color, custom_banner IS NOT NULL AS has_banner, banner_pos, banner_v,
      (custom_title IS NOT NULL OR custom_artist IS NOT NULL OR custom_year IS NOT NULL) AS edited
      FROM albums ${includeHidden ? '' : 'WHERE hidden=0'}`);
  }
  getAlbumTracks(albumId) {
    return this.all(`SELECT ${TRACK_COLS} FROM tracks WHERE album_id=?
      ORDER BY custom_pos IS NULL, custom_pos, disc_no, track_no IS NULL, track_no, path`, [albumId]);
  }
  getTracks(ids) {
    if (!ids.length) return [];
    const rows = this.all(`SELECT ${TRACK_COLS} FROM tracks WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => byId.get(id)).filter(Boolean);
  }
  getAllTracks() {
    return this.all(`SELECT ${TRACK_COLS.split(',').map((c) => 't.' + c).join(',')}, a.title AS album, a.artist AS album_artist, t.added_at, t.last_played, t.year, t.path
      FROM tracks t JOIN albums a ON a.id=t.album_id WHERE a.hidden=0`);
  }
  trackInfo(id) { return this.get('SELECT path, raw_codec, codec, duration FROM tracks WHERE id=?', [id]); }
  trackPath(id) { return this.trackInfo(id)?.path || null; }
  albumCover(id) { return this.get('SELECT cover FROM albums WHERE id=?', [id])?.cover || null; }
  albumPaths(id) { return this.all('SELECT path FROM tracks WHERE album_id=?', [id]).map((r) => r.path); }

  // ---------- play history ----------
  recordPlay(trackId) {
    const now = Date.now();
    this.run('UPDATE tracks SET play_count=play_count+1, last_played=? WHERE id=?', [now, trackId]);
    this.run('UPDATE albums SET play_count=play_count+1, last_played=? WHERE id=(SELECT album_id FROM tracks WHERE id=?)', [now, trackId]);
    const t = this.get(`SELECT t.path,t.title,t.artist,t.album_id,a.title AS album,a.artist AS album_artist
      FROM tracks t LEFT JOIN albums a ON a.id=t.album_id WHERE t.id=?`, [trackId]);
    if (!t) return null;
    this.run('INSERT INTO plays(path,title,artist,album_id,album,album_artist,played_at,seconds) VALUES(?,?,?,?,?,?,?,0)',
      [t.path, t.title, t.artist, t.album_id, t.album, t.album_artist, now]);
    const id = this.get('SELECT last_insert_rowid() AS id').id;
    this.save();
    return id;
  }
  updatePlaySeconds(playId, seconds) {
    this.run('UPDATE plays SET seconds=? WHERE id=?', [Math.max(0, seconds), playId]);
    this.save();
  }

  getStats(days) {
    const since = days ? Date.now() - days * 86400000 : 0;
    const w = 'WHERE played_at >= ?';
    const totals = this.get(`SELECT COUNT(*) AS plays, COALESCE(SUM(seconds),0) AS seconds, COUNT(DISTINCT path) AS tracks, COUNT(DISTINCT album_id) AS albums FROM plays ${w}`, [since]);
    const artists = this.all(`SELECT album_artist AS name, COUNT(*) AS plays, SUM(seconds) AS seconds, MAX(album_id) AS album_id FROM plays ${w} GROUP BY album_artist ORDER BY seconds DESC, plays DESC LIMIT 10`, [since]);
    const albums = this.all(`SELECT album_id, album AS title, album_artist AS artist, COUNT(*) AS plays, SUM(seconds) AS seconds FROM plays ${w} GROUP BY album_id ORDER BY seconds DESC, plays DESC LIMIT 10`, [since]);
    const tracks = this.all(`SELECT title, artist, album_id, album, COUNT(*) AS plays, SUM(seconds) AS seconds FROM plays ${w} GROUP BY path ORDER BY plays DESC, seconds DESC LIMIT 15`, [since]);
    const perDay = this.all(`SELECT strftime('%Y-%m-%d', played_at/1000, 'unixepoch', 'localtime') AS day, SUM(seconds) AS seconds, COUNT(*) AS plays
      FROM plays WHERE played_at >= ? GROUP BY day ORDER BY day`, [Date.now() - 30 * 86400000]);
    const perHour = this.all(`SELECT CAST(strftime('%H', played_at/1000, 'unixepoch', 'localtime') AS INTEGER) AS hour, SUM(seconds) AS seconds FROM plays ${w} GROUP BY hour`, [since]);
    const first = this.get('SELECT MIN(played_at) AS t FROM plays')?.t || null;
    return { totals, artists, albums, tracks, perDay, perHour, first };
  }

  /** Stats for one week [start, end), plus the week before it for comparison. */
  getWeekStats(start, end) {
    const prevStart = start - (end - start);
    const w = 'WHERE played_at >= ? AND played_at < ?';
    const p = [start, end];
    const totals = this.get(`SELECT COUNT(*) AS plays, COALESCE(SUM(seconds),0) AS seconds, COUNT(DISTINCT path) AS tracks, COUNT(DISTINCT album_artist) AS artists FROM plays ${w}`, p);
    const prev = this.get(`SELECT COUNT(*) AS plays, COALESCE(SUM(seconds),0) AS seconds FROM plays ${w}`, [prevStart, start]);
    const perDay = this.all(`SELECT strftime('%Y-%m-%d', played_at/1000, 'unixepoch', 'localtime') AS day, SUM(seconds) AS seconds, COUNT(*) AS plays FROM plays ${w} GROUP BY day`, p);
    const artists = this.all(`SELECT album_artist AS name, COUNT(*) AS plays, SUM(seconds) AS seconds, MAX(album_id) AS album_id FROM plays ${w} GROUP BY album_artist ORDER BY seconds DESC, plays DESC LIMIT 5`, p);
    const albums = this.all(`SELECT album_id, album AS title, album_artist AS artist, COUNT(*) AS plays, SUM(seconds) AS seconds FROM plays ${w} GROUP BY album_id ORDER BY seconds DESC, plays DESC LIMIT 5`, p);
    const tracks = this.all(`SELECT title, artist, album_id, COUNT(*) AS plays, SUM(seconds) AS seconds FROM plays ${w} GROUP BY path ORDER BY plays DESC, seconds DESC LIMIT 5`, p);
    return { totals, prev, perDay, artists, albums, tracks };
  }

  // ---------- artists ----------
  artistKey(name) { return norm(name); }
  getArtist(name) { return this.get('SELECT * FROM artists WHERE key=?', [this.artistKey(name)]); }
  listArtistImages() {
    return this.all('SELECT key, name, image_v FROM artists WHERE image IS NOT NULL');
  }
  saveArtist(name, fields) {
    const key = this.artistKey(name);
    const cur = this.get('SELECT * FROM artists WHERE key=?', [key]) || { key, name };
    const row = { ...cur, ...fields, key, name };
    this.run(`INSERT INTO artists(key,name,image,image_v,custom_image,deezer_id,fans,bio,bio_url,description,related,fetched_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET name=excluded.name, image=excluded.image, image_v=excluded.image_v,
      custom_image=excluded.custom_image, deezer_id=excluded.deezer_id, fans=excluded.fans, bio=excluded.bio, bio_url=excluded.bio_url,
      description=excluded.description, related=excluded.related, fetched_at=excluded.fetched_at`,
    [key, name, row.image ?? null, row.image_v ?? null, row.custom_image ? 1 : 0, row.deezer_id ?? null, row.fans ?? null,
      row.bio ?? null, row.bio_url ?? null, row.description ?? null, row.related ?? null, row.fetched_at ?? null]);
    this.save();
    return this.get('SELECT * FROM artists WHERE key=?', [key]);
  }
  /** Album artists in the library (the ones that get an artist page). */
  libraryArtists() {
    return this.all("SELECT DISTINCT artist FROM albums WHERE hidden=0 AND artist IS NOT NULL AND artist <> 'Various Artists'").map((r) => r.artist);
  }
  artistStats(name) {
    const totals = this.get('SELECT COUNT(*) AS plays, COALESCE(SUM(seconds),0) AS seconds, MIN(played_at) AS first FROM plays WHERE album_artist=?', [name]);
    const since = new Date(); since.setMonth(since.getMonth() - 11, 1); since.setHours(0, 0, 0, 0);
    const months = this.all(`SELECT strftime('%Y-%m', played_at/1000, 'unixepoch', 'localtime') AS month, SUM(seconds) AS seconds, COUNT(*) AS plays
      FROM plays WHERE album_artist=? AND played_at>=? GROUP BY month`, [name, since.getTime()]);
    return { ...totals, months };
  }

  // ---------- album edits & track order ----------
  /** Only the fields passed in are changed (so editing the year doesn't mark the title as edited too). */
  setAlbumInfo(albumId, info) {
    const clean = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
    if ('title' in info) this.run('UPDATE albums SET custom_title=? WHERE id=?', [clean(info.title), albumId]);
    if ('artist' in info) this.run('UPDATE albums SET custom_artist=? WHERE id=?', [clean(info.artist), albumId]);
    if ('year' in info) { const y = clean(info.year); this.run('UPDATE albums SET custom_year=? WHERE id=?', [y ? parseInt(y, 10) || null : null, albumId]); }
    this.rebuildAlbums();
    this.save();
  }
  setAlbumKind(albumId, kind) {
    this.run('UPDATE albums SET custom_kind=? WHERE id=?', [['album', 'ep', 'single'].includes(kind) ? kind : null, albumId]);
    this.rebuildAlbums();
    this.save();
  }
  resetAlbumInfo(albumId) {
    this.run('UPDATE albums SET custom_title=NULL, custom_artist=NULL, custom_year=NULL, custom_kind=NULL WHERE id=?', [albumId]);
    this.run('UPDATE tracks SET custom_pos=NULL WHERE album_id=?', [albumId]);
    this.rebuildAlbums();
    this.save();
  }
  getAlbumEdit(albumId) {
    const e = this.get('SELECT custom_title, custom_artist, custom_year, custom_cover IS NOT NULL AS custom_cover FROM albums WHERE id=?', [albumId]);
    if (!e) return null;
    const b = this.latestBackup(albumId);
    return { ...e, pending: this.pendingFileChanges(albumId)?.list || [], backupAt: b?.created_at || null, backupFiles: b?.files || 0 };
  }
  setTrackOrder(albumId, trackIds) {
    this.db.exec('BEGIN');
    trackIds.forEach((id, i) => this.run('UPDATE tracks SET custom_pos=? WHERE id=? AND album_id=?', [i, id, albumId]));
    this.db.exec('COMMIT');
    this.save();
  }
  resetTrackOrder(albumId) {
    this.run('UPDATE tracks SET custom_pos=NULL WHERE album_id=?', [albumId]);
    this.save();
  }
  async setCustomCover(albumId, data, ext) {
    for (const e of ['.jpg', '.png', '.webp']) fs.rmSync(path.join(this.coverDir, `${albumId}-custom${e}`), { force: true });
    const file = path.join(this.coverDir, `${albumId}-custom${ext}`);
    await fsp.writeFile(file, data);
    this.run('UPDATE albums SET custom_cover=?, cover=?, cover_v=? WHERE id=?', [file, file, Date.now(), albumId]);
    this.save();
  }
  // ---------- album page look: colour + banner ----------
  /** look = { color?: '#rrggbb' | null, bannerPos?: 0-100 } — only keys present change. */
  setAlbumLook(albumId, look) {
    if ('color' in look) this.run('UPDATE albums SET custom_color=? WHERE id=?', [/^#[0-9a-f]{6}$/i.test(look.color || '') ? look.color.toLowerCase() : null, albumId]);
    if ('bannerPos' in look) this.run('UPDATE albums SET banner_pos=? WHERE id=?', [Math.max(0, Math.min(100, Math.round(+look.bannerPos || 0))), albumId]);
    this.save();
  }
  async setAlbumBanner(albumId, data, ext) {
    this.removeAlbumBanner(albumId, false);
    const v = Date.now();
    const file = path.join(this.coverDir, `${albumId}-banner-${v}${ext}`);
    await fsp.writeFile(file, data);
    this.run('UPDATE albums SET custom_banner=?, banner_v=?, banner_pos=COALESCE(banner_pos, 50) WHERE id=?', [file, v, albumId]);
    this.save();
  }
  removeAlbumBanner(albumId, save = true) {
    const old = this.get('SELECT custom_banner FROM albums WHERE id=?', [albumId])?.custom_banner;
    if (old) fs.rmSync(old, { force: true });
    this.run('UPDATE albums SET custom_banner=NULL, banner_v=NULL WHERE id=?', [albumId]);
    if (save) this.save();
  }
  albumBanner(id) { return this.get('SELECT custom_banner FROM albums WHERE id=?', [id])?.custom_banner || null; }

  // ---------- writing edits into the music files ----------
  /** What would be written for this album (app-only edits that aren't in the files yet). */
  pendingFileChanges(albumId) {
    const a = this.get('SELECT custom_title, custom_artist, custom_year, custom_cover, custom_kind FROM albums WHERE id=?', [albumId]);
    if (!a) return null;
    // Only counts as a change if the files don't already say this release type.
    const tagged = this.all('SELECT release_type FROM tracks WHERE album_id=?', [albumId]).map((r) => r.release_type);
    const kind = a.custom_kind && !tagged.every((t) => t === a.custom_kind) ? a.custom_kind : null;
    const reorder = !!this.get('SELECT 1 FROM tracks WHERE album_id=? AND custom_pos IS NOT NULL LIMIT 1', [albumId]);
    const cover = a.custom_cover && fs.existsSync(a.custom_cover) ? a.custom_cover : null;
    const list = [];
    if (a.custom_title) list.push(`Album title → “${a.custom_title}”`);
    if (a.custom_artist) list.push(`Album artist → “${a.custom_artist}”`);
    if (a.custom_year) list.push(`Year → ${a.custom_year}`);
    if (cover) list.push('Cover art → the new cover');
    if (reorder) list.push('Song order → track numbers 1, 2, 3… (all on disc 1)');
    if (kind) list.push(`Release type → ${{ album: 'Album', ep: 'EP', single: 'Single' }[kind]}`);
    return { title: a.custom_title, artist: a.custom_artist, year: a.custom_year, cover, reorder, kind, list };
  }
  latestBackup(albumId) {
    const b = this.get('SELECT id, file, created_at, files FROM tag_backups WHERE album_id=? ORDER BY created_at DESC LIMIT 1', [albumId]);
    return b && fs.existsSync(b.file) ? b : null;
  }

  async writeAlbumToFiles(albumId) {
    const p = this.pendingFileChanges(albumId);
    if (!p || !p.list.length) return { written: 0, failed: [], newId: albumId, nothing: true };
    const tracks = this.all(`SELECT path FROM tracks WHERE album_id=? ORDER BY custom_pos IS NULL, custom_pos, disc_no, track_no IS NULL, track_no, path`, [albumId]);

    // 1. Back up the current tags (pictures stored once each, by hash).
    const backup = { albumId, createdAt: Date.now(), pictures: {}, files: [] };
    for (const t of tracks) {
      const snap = readSnapshot(t.path);
      snap.pictures = snap.pictures.map((pic) => {
        const h = crypto.createHash('sha1').update(pic.data).digest('hex');
        backup.pictures[h] = { type: pic.type, mime: pic.mime, desc: pic.desc, data: pic.data.toString('base64') };
        return h;
      });
      backup.files.push({ path: t.path, ...snap });
    }
    const dir = path.join(this.dataDir, 'tag-backups');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${albumId}-${backup.createdAt}.json`);
    fs.writeFileSync(file, JSON.stringify(backup));
    this.run('INSERT INTO tag_backups(album_id,file,created_at,files) VALUES(?,?,?,?)', [albumId, file, backup.createdAt, tracks.length]);

    // 2. Write the changes.
    const base = {};
    if (p.title) base.album = p.title;
    if (p.artist) base.albumArtists = [p.artist];
    if (p.year) base.year = p.year;
    if (p.cover) base.pictures = [coverPicture(p.cover)];
    if (p.kind) base.releaseType = p.kind;
    let written = 0;
    const failed = [];
    tracks.forEach((t, i) => {
      try {
        writeTags(t.path, p.reorder ? { ...base, track: i + 1, trackCount: tracks.length, disc: 1, discCount: 1 } : base);
        written++;
      } catch (e) { failed.push({ path: t.path, error: e.message }); }
    });

    // 3. Re-read the files and move the album's app data (favorite, plays, backups) to its new id.
    const newId = await this.reindexAlbum(albumId, tracks.map((t) => t.path));
    if (!failed.length) {
      this.run('UPDATE albums SET custom_title=NULL, custom_artist=NULL, custom_year=NULL, custom_cover=NULL, custom_kind=NULL WHERE id=?', [newId]);
      this.run('UPDATE tracks SET custom_pos=NULL WHERE album_id=?', [newId]);
      if (p.cover) fs.rmSync(p.cover, { force: true });
    }
    this.rebuildAlbums();
    this.save(true);
    return { written, failed, newId };
  }

  /** Saves the current tags of these files so they can be put back with undoFileWrite. */
  backupTags(albumId, paths) {
    const backup = { albumId, createdAt: Date.now(), pictures: {}, files: [] };
    for (const p of paths) {
      const snap = readSnapshot(p);
      snap.pictures = snap.pictures.map((pic) => {
        const h = crypto.createHash('sha1').update(pic.data).digest('hex');
        backup.pictures[h] = { type: pic.type, mime: pic.mime, desc: pic.desc, data: pic.data.toString('base64') };
        return h;
      });
      backup.files.push({ path: p, ...snap });
    }
    const dir = path.join(this.dataDir, 'tag-backups');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${albumId}-${backup.createdAt}.json`);
    fs.writeFileSync(file, JSON.stringify(backup));
    this.run('INSERT INTO tag_backups(album_id,file,created_at,files) VALUES(?,?,?,?)', [albumId, file, backup.createdAt, paths.length]);
  }

  /** Tag fixer: plan = { year?, releaseType?, cover?: {data, ext}, tracks: [{ id, track?, trackCount?, disc?, discCount?, title? }] } */
  async applyTagFix(albumId, plan) {
    const rows = plan.tracks.map((t) => ({ ...t, path: this.trackPath(t.id) })).filter((t) => t.path);
    if (!rows.length) return { written: 0, failed: [], newId: albumId };
    this.backupTags(albumId, rows.map((r) => r.path));
    let coverPic = null;
    if (plan.cover) {
      const tmp = path.join(this.coverDir, `tagfix-${Date.now()}${plan.cover.ext}`);
      fs.writeFileSync(tmp, plan.cover.data);
      coverPic = coverPicture(tmp);
      fs.rmSync(tmp, { force: true });
    }
    let written = 0;
    const failed = [];
    for (const r of rows) {
      const ch = {};
      if (r.track) { ch.track = r.track; ch.trackCount = r.trackCount || 0; }
      if (r.disc) { ch.disc = r.disc; ch.discCount = r.discCount || 0; }
      if (r.title) ch.title = r.title;
      if (plan.year) ch.year = plan.year;
      if (plan.releaseType) ch.releaseType = plan.releaseType;
      if (coverPic) ch.pictures = [coverPic];
      if (!Object.keys(ch).length) continue;
      try { writeTags(r.path, ch); written++; } catch (e) { failed.push({ path: r.path, error: e.message }); }
    }
    const newId = await this.reindexAlbum(albumId, rows.map((r) => r.path));
    if (!failed.length && rows.some((r) => r.track)) this.run('UPDATE tracks SET custom_pos=NULL WHERE album_id=?', [newId]);
    this.rebuildAlbums();
    this.save(true);
    return { written, failed, newId };
  }

  // ---------- editing one song ----------
  /** The song's own tags as the file has them (not the album's app-only edits). */
  getSongEdit(trackId) {
    const t = this.get('SELECT id, path, title, artist, albumartist, album, year, track_no, disc_no, album_id FROM tracks WHERE id=?', [trackId]);
    if (!t) return null;
    const b = this.latestBackup(songBackupKey(t.path));
    return { ...t, backupAt: b?.created_at || null };
  }

  /** Writes { title?, artist?, album?, albumArtist?, year?, track?, disc? } into one file. Only keys present change; '' clears. */
  async writeSong(trackId, info) {
    const t = this.get('SELECT path, album_id FROM tracks WHERE id=?', [trackId]);
    if (!t) return { written: 0, failed: [{ error: 'Song not found' }] };
    const str = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
    const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : 0; };
    const snap = readSnapshot(t.path);
    const ch = {};
    if ('title' in info) ch.title = str(info.title);
    if ('artist' in info) ch.artists = str(info.artist) ? [str(info.artist)] : [];
    if ('album' in info) ch.album = str(info.album);
    if ('albumArtist' in info) ch.albumArtists = str(info.albumArtist) ? [str(info.albumArtist)] : [];
    if ('year' in info) ch.year = num(info.year);
    if ('track' in info) { ch.track = num(info.track); ch.trackCount = ch.track && snap.trackCount >= ch.track ? snap.trackCount : 0; }
    if ('disc' in info) { ch.disc = num(info.disc); ch.discCount = ch.disc && snap.discCount >= ch.disc ? snap.discCount : 0; }
    if (!Object.keys(ch).length) return { written: 0, failed: [], nothing: true };
    this.backupTags(songBackupKey(t.path), [t.path]);
    try { writeTags(t.path, ch); } catch (e) { return { written: 0, failed: [{ path: t.path, error: e.message }] }; }
    const newId = await this.reindexAlbum(t.album_id, [t.path]);
    this.rebuildAlbums();
    this.save(true);
    return { written: 1, failed: [], oldAlbumId: t.album_id, newId };
  }

  async undoSongWrite(trackId) {
    const p = this.trackPath(trackId);
    if (!p) return { nothing: true };
    const oldAlbumId = this.get('SELECT album_id FROM tracks WHERE id=?', [trackId])?.album_id;
    return { ...(await this.undoFileWrite(songBackupKey(p))), oldAlbumId };
  }

  /** Albums with missing track numbers, year or cover (for the tag fixer list). */
  albumsNeedingTags() {
    return this.all(`SELECT a.id, a.title, a.artist, a.year, a.cover IS NOT NULL AS has_cover, a.cover_v, a.track_count,
        SUM(t.track_no IS NULL) AS missing_track
      FROM albums a JOIN tracks t ON t.album_id=a.id WHERE a.hidden=0
      GROUP BY a.id HAVING missing_track > 0 OR a.year IS NULL OR a.cover IS NULL
      ORDER BY a.artist COLLATE NOCASE, a.title COLLATE NOCASE`);
  }

  async undoFileWrite(albumId) {
    const b = this.latestBackup(albumId);
    if (!b) return { restored: 0, failed: [], newId: albumId, nothing: true };
    const backup = JSON.parse(fs.readFileSync(b.file, 'utf8'));
    const pics = Object.fromEntries(Object.entries(backup.pictures).map(([h, p]) => [h, { ...p, data: Buffer.from(p.data, 'base64') }]));
    let restored = 0;
    const failed = [];
    for (const f of backup.files) {
      try {
        writeTags(f.path, {
          album: f.album, albumArtists: f.albumArtists, year: f.year,
          track: f.track, trackCount: f.trackCount, disc: f.disc, discCount: f.discCount,
          ...('releaseType' in f ? { releaseType: f.releaseType } : {}),
          ...('title' in f && f.title != null ? { title: f.title } : {}),
          ...(Array.isArray(f.artists) ? { artists: f.artists } : {}),
          pictures: f.pictures.map((h) => pics[h]).filter(Boolean),
        });
        restored++;
      } catch (e) { failed.push({ path: f.path, error: e.message }); }
    }
    const newId = await this.reindexAlbum(albumId, backup.files.map((f) => f.path));
    if (!failed.length) {
      this.run('DELETE FROM tag_backups WHERE id=?', [b.id]);
      fs.rmSync(b.file, { force: true });
    }
    this.rebuildAlbums();
    this.save(true);
    return { restored, failed, newId };
  }

  /** Re-reads the given files right away; if their tags now give the album a different id, carry the album's data over. */
  async reindexAlbum(oldId, paths) {
    const coversWritten = new Set();
    for (const p of paths) {
      try { await this._indexFile(p, await fsp.stat(p), coversWritten); } catch (e) { console.warn('reindex', p, e.message); }
    }
    this.applyIdRemaps();
    return this.get('SELECT album_id FROM tracks WHERE path=?', [paths[0]])?.album_id || oldId;
  }

  /** When an album's tracks moved to a new album id (e.g. its title changed), carry favorites, plays, edits and backups over. */
  applyIdRemaps() {
    for (const [oldId, newId] of this.idRemap) {
      if (this.get('SELECT 1 FROM tracks WHERE album_id=? LIMIT 1', [oldId])) continue; // album was split, keep the old one
      if (!this.get('SELECT 1 FROM albums WHERE id=?', [newId])) this.run('UPDATE albums SET id=? WHERE id=?', [newId, oldId]);
      this.run('UPDATE plays SET album_id=? WHERE album_id=?', [newId, oldId]);
      this.run('UPDATE tag_backups SET album_id=? WHERE album_id=?', [newId, oldId]);
    }
    this.idRemap.clear();
  }

  albumsMissingCovers() { return this.all('SELECT id, title, artist FROM albums WHERE cover IS NULL AND hidden=0'); }
  albumBasic(id) { return this.get('SELECT id, title, artist, year FROM albums WHERE id=?', [id]); }

  // ---------- playlists ----------
  getPlaylists() {
    const lists = this.all(`SELECT p.id, p.name, p.created_at, p.updated_at, COUNT(t.id) AS count, COALESCE(SUM(t.duration),0) AS duration
      FROM playlists p LEFT JOIN playlist_tracks pt ON pt.playlist_id=p.id LEFT JOIN tracks t ON t.path=pt.path
      GROUP BY p.id ORDER BY p.name COLLATE NOCASE`);
    for (const l of lists) {
      l.album_ids = this.all(`SELECT t.album_id FROM playlist_tracks pt JOIN tracks t ON t.path=pt.path WHERE pt.playlist_id=?
        GROUP BY t.album_id ORDER BY MIN(pt.pos) LIMIT 4`, [l.id]).map((r) => r.album_id);
    }
    return lists;
  }
  createPlaylist(name) {
    const now = Date.now();
    this.run('INSERT INTO playlists(name,created_at,updated_at) VALUES(?,?,?)', [name, now, now]);
    const id = this.get('SELECT last_insert_rowid() AS id').id;
    this.save();
    return id;
  }
  renamePlaylist(id, name) { this.run('UPDATE playlists SET name=?, updated_at=? WHERE id=?', [name, Date.now(), id]); this.save(); }
  deletePlaylist(id) {
    this.run('DELETE FROM playlist_tracks WHERE playlist_id=?', [id]);
    this.run('DELETE FROM playlists WHERE id=?', [id]);
    this.save();
  }
  getPlaylistTracks(id) {
    return this.all(`SELECT ${TRACK_COLS.split(',').map((c) => 't.' + c).join(',')}, a.title AS album, pt.id AS entry_id
      FROM playlist_tracks pt JOIN tracks t ON t.path=pt.path LEFT JOIN albums a ON a.id=t.album_id
      WHERE pt.playlist_id=? ORDER BY pt.pos`, [id]);
  }
  addToPlaylist(id, trackIds) {
    let pos = this.get('SELECT COALESCE(MAX(pos),0) AS m FROM playlist_tracks WHERE playlist_id=?', [id]).m;
    const paths = this.getTracks(trackIds).map((t) => this.trackPath(t.id));
    this.db.exec('BEGIN');
    for (const p of paths) this.run('INSERT INTO playlist_tracks(playlist_id,path,pos) VALUES(?,?,?)', [id, p, ++pos]);
    this.db.exec('COMMIT');
    this.run('UPDATE playlists SET updated_at=? WHERE id=?', [Date.now(), id]);
    this.save();
    return paths.length;
  }
  removeFromPlaylist(id, entryIds) {
    for (const e of entryIds) this.run('DELETE FROM playlist_tracks WHERE id=? AND playlist_id=?', [e, id]);
    this.save();
  }
  reorderPlaylist(id, entryIds) {
    this.db.exec('BEGIN');
    entryIds.forEach((e, i) => this.run('UPDATE playlist_tracks SET pos=? WHERE id=? AND playlist_id=?', [i + 1, e, id]));
    this.db.exec('COMMIT');
    this.save();
  }

  // ---------- duplicates ----------
  findDuplicates() {
    const strip = (s) => norm(s).replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const albums = this.getAlbums(true);
    const albumGroups = new Map();
    for (const a of albums) {
      const k = `${strip(primaryArtist(a.artist))}|${strip(a.title)}`;
      if (!albumGroups.has(k)) albumGroups.set(k, []);
      albumGroups.get(k).push(a);
    }
    const albumDupes = [...albumGroups.values()].filter((g) => g.length > 1).map((g) => g.map((a) => ({
      ...a, folder: path.dirname(this.get('SELECT path FROM tracks WHERE album_id=? LIMIT 1', [a.id])?.path || ''),
    })));
    const dupAlbumIds = new Set(albumDupes.flat().map((a) => a.id));

    const tracks = this.all(`SELECT t.id, t.path, t.title, t.artist, t.duration, t.codec, t.bitrate, t.lossless, t.album_id, a.title AS album, a.track_count, a.hidden
      FROM tracks t JOIN albums a ON a.id=t.album_id`);
    const trackGroups = new Map();
    for (const t of tracks) {
      const k = `${strip(primaryArtist(t.artist))}|${strip(t.title)}`;
      if (!trackGroups.has(k)) trackGroups.set(k, []);
      trackGroups.get(k).push(t);
    }
    const trackDupes = [...trackGroups.values()]
      .map((g) => g.filter((t, i) => g.some((o, j) => j !== i && o.album_id !== t.album_id && Math.abs((o.duration || 0) - (t.duration || 0)) < 4)))
      .filter((g) => g.length > 1 && !g.every((t) => dupAlbumIds.has(t.album_id)));
    return { albums: albumDupes, tracks: trackDupes, hidden: albums.filter((a) => a.hidden) };
  }
  setAlbumHidden(id, hidden) { this.run('UPDATE albums SET hidden=? WHERE id=?', [hidden ? 1 : 0, id]); this.save(); }
  toggleFavorite(albumId) {
    this.run('UPDATE albums SET favorite=1-favorite WHERE id=?', [albumId]);
    this.save();
    return !!this.get('SELECT favorite FROM albums WHERE id=?', [albumId])?.favorite;
  }

  // ---------- scanning ----------
  async walk(root) {
    const out = [];
    const stack = [root];
    while (stack.length) {
      const dir = stack.pop();
      let entries;
      try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { continue; }
      for (const e of entries) {
        if (e.name.startsWith('.')) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) stack.push(p);
        else if (e.isFile() && AUDIO_EXT.has(path.extname(e.name).toLowerCase())) out.push(p);
      }
    }
    return out;
  }

  async scan(root) {
    if (!root) return;
    if (this.scanning) { this.rescanQueued = true; return; }
    this.scanning = true;
    try {
      do {
        this.rescanQueued = false;
        await this._scan(root);
      } while (this.rescanQueued);
    } finally {
      this.scanning = false;
    }
  }

  async _scan(root) {
    this.onProgress({ phase: 'listing', done: 0, total: 0 });
    const files = await this.walk(root);
    const existing = new Map(this.all('SELECT path,mtime,size FROM tracks').map((r) => [r.path, r]));
    const rootNorm = path.resolve(root).toLowerCase();

    // Find new/changed files
    const todo = [];
    for (const f of files) {
      let st;
      try { st = await fsp.stat(f); } catch { continue; }
      const ex = existing.get(f);
      if (!ex || ex.mtime !== st.mtimeMs || ex.size !== st.size) todo.push({ file: f, st });
    }

    // Remove tracks whose files vanished (or are outside the current root)
    const present = new Set(files);
    let removed = 0;
    for (const p of existing.keys()) {
      if (!present.has(p) || !path.resolve(p).toLowerCase().startsWith(rootNorm)) {
        this.run('DELETE FROM tracks WHERE path=?', [p]);
        removed++;
      }
    }

    const coversWritten = new Set();
    let done = 0;
    const total = todo.length;
    if (total) this.onProgress({ phase: 'reading', done, total });
    const CONCURRENCY = 4;
    let next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const item = todo[next++];
        try { await this._indexFile(item.file, item.st, coversWritten); }
        catch (err) { console.warn('Could not read', item.file, err.message); }
        done++;
        if (done % 10 === 0 || done === total) this.onProgress({ phase: 'reading', done, total });
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    if (total || removed || !this.get('SELECT 1 FROM albums LIMIT 1')) {
      this.applyIdRemaps();
      this.rebuildAlbums();
      this.save(true);
      this.onChange();
    }
    this.onProgress({ phase: 'done', done: total, total, files: files.length });
  }

  async _indexFile(file, st, coversWritten) {
    const meta = await parseFile(file, { duration: false, skipCovers: false });
    const c = meta.common, f = meta.format;
    const base = path.basename(file, path.extname(file));
    const albumDir = albumDirOf(file);
    const album = cleanTag(c.album) || path.basename(albumDir);
    // music-metadata v13 calls it albumArtist (older versions: albumartist).
    const albumartist = cleanTag(c.albumArtist || c.albumartist) || null;
    // Albums are identified by folder + album name; the album artist only decides the displayed artist.
    const key = `dir:${norm(albumDir)}|${norm(album)}`;
    const albumId = hash(key);
    const oldAlbumId = this.get('SELECT album_id FROM tracks WHERE path=?', [file])?.album_id;
    if (oldAlbumId && oldAlbumId !== albumId) this.idRemap.set(oldAlbumId, albumId);
    // Track and disc numbers come from the tags only (music-metadata v13 names them trackNumber/discNumber).
    const trackNo = c.trackNumber ?? c.track?.no ?? null;
    const discNo = c.discNumber ?? c.disk?.no ?? 1;

    const codec = (f.codec || f.container || path.extname(file).slice(1)).toString();
    // Many rippers write 1970-01-01 (the Unix epoch) when the date is unknown.
    let year = c.year || null;
    if (year && (year < 1000 || (year === 1970 && /^1970(-01-01)?/.test(String(c.date || '1970'))))) year = null;
    const row = [
      file, st.mtimeMs, st.size,
      cleanTag(c.title) || base.replace(/^\d{1,3}[\s.\-_]+/, ''),
      cleanTag(c.artist) || albumartist || 'Unknown Artist',
      albumartist, album, year,
      trackNo, discNo, f.duration || 0,
      normalizeCodec(codec, path.extname(file)), f.bitrate ? Math.round(f.bitrate) : null,
      f.sampleRate || null, f.bitsPerSample || null, f.lossless ? 1 : 0,
      albumId, Math.round(st.birthtimeMs || st.mtimeMs), codec, releaseTypeOf(c.releaseType),
    ];
    this.run(`INSERT INTO tracks(path,mtime,size,title,artist,albumartist,album,year,track_no,disc_no,duration,codec,bitrate,sample_rate,bits,lossless,album_id,added_at,raw_codec,release_type)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(path) DO UPDATE SET mtime=excluded.mtime,size=excluded.size,title=excluded.title,artist=excluded.artist,
        albumartist=excluded.albumartist,album=excluded.album,year=excluded.year,track_no=excluded.track_no,disc_no=excluded.disc_no,
        duration=excluded.duration,codec=excluded.codec,bitrate=excluded.bitrate,sample_rate=excluded.sample_rate,bits=excluded.bits,
        lossless=excluded.lossless,album_id=excluded.album_id,raw_codec=excluded.raw_codec,release_type=excluded.release_type`, row);

    const pic = c.picture?.find((p) => /front/i.test(p.type || '')) || c.picture?.[0];
    if (pic && !coversWritten.has(albumId)) {
      coversWritten.add(albumId);
      const ext = /png/i.test(pic.format) ? '.png' : /webp/i.test(pic.format) ? '.webp' : '.jpg';
      for (const e of ['.jpg', '.png', '.webp']) if (e !== ext) fs.rmSync(path.join(this.coverDir, albumId + e), { force: true });
      await fsp.writeFile(path.join(this.coverDir, albumId + ext), pic.data);
    }
  }

  findCover(albumId, dirs) {
    for (const e of ['.jpg', '.png', '.webp']) {
      const p = path.join(this.coverDir, albumId + e);
      if (fs.existsSync(p)) return p;
    }
    for (const dir of dirs) {
      let names;
      try { names = fs.readdirSync(dir); } catch { continue; }
      const imgs = names.filter((n) => COVER_EXT.includes(path.extname(n).toLowerCase()));
      for (const want of COVER_NAMES) {
        const hit = imgs.find((n) => path.basename(n, path.extname(n)).toLowerCase() === want);
        if (hit) return path.join(dir, hit);
      }
      if (imgs.length) return path.join(dir, imgs[0]);
    }
    return null;
  }

  rebuildAlbums() {
    const tracks = this.all('SELECT path,artist,albumartist,album,year,duration,codec,lossless,bits,sample_rate,bitrate,album_id,added_at,release_type FROM tracks');
    const groups = new Map();
    for (const t of tracks) {
      if (!groups.has(t.album_id)) groups.set(t.album_id, []);
      groups.get(t.album_id).push(t);
    }
    const old = new Map(this.all('SELECT id,favorite,play_count,last_played,custom_title,custom_artist,custom_year,custom_cover,hidden,custom_kind,custom_color,custom_banner,banner_pos,banner_v FROM albums').map((r) => [r.id, r]));
    this.db.exec('BEGIN');
    this.run('DELETE FROM albums');
    for (const [id, ts] of groups) {
      const first = ts[0];
      let artist = ts.find((t) => t.albumartist)?.albumartist;
      if (!artist) {
        const counts = new Map();
        for (const t of ts) { const a = primaryArtist(t.artist); counts.set(a, (counts.get(a) || 0) + 1); }
        const [top, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
        artist = counts.size === 1 || n / ts.length > 0.5 ? top : 'Various Artists';
      }
      const dirs = [...new Set(ts.map((t) => path.dirname(t.path)))];
      const albumDir = albumDirOf(first.path);
      if (!dirs.includes(albumDir)) dirs.push(albumDir);
      const o = old.get(id);
      const customCover = o?.custom_cover && fs.existsSync(o.custom_cover) ? o.custom_cover : null;
      const cover = customCover || this.findCover(id, dirs);
      let coverV = 0;
      if (cover) try { coverV = Math.round(fs.statSync(cover).mtimeMs); } catch {}
      const best = ts.reduce((a, b) => ((b.lossless - a.lossless) || ((b.bits || 0) - (a.bits || 0)) || ((b.bitrate || 0) - (a.bitrate || 0))) > 0 ? b : a);
      const totalDur = ts.reduce((s, t) => s + (t.duration || 0), 0);
      const [kindSource, kind] = classify({
        custom: o?.custom_kind, tagTypes: ts.map((t) => t.release_type), title: o?.custom_title || first.album,
        folder: path.basename(albumDir), count: ts.length, duration: totalDur,
      });
      this.run(`INSERT INTO albums(id,title,artist,year,cover,cover_v,added_at,favorite,play_count,last_played,track_count,duration,codec,lossless,bits,sample_rate,bitrate,
          custom_title,custom_artist,custom_year,custom_cover,hidden,kind,kind_source,custom_kind)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
        id, o?.custom_title || first.album, o?.custom_artist || artist,
        o?.custom_year || Math.max(0, ...ts.map((t) => t.year || 0)) || null,
        cover, coverV, Math.min(...ts.map((t) => t.added_at)),
        o?.favorite || 0, o?.play_count || 0, o?.last_played || null,
        ts.length, ts.reduce((s, t) => s + (t.duration || 0), 0),
        best.codec, best.lossless, best.bits, best.sample_rate, best.bitrate,
        o?.custom_title || null, o?.custom_artist || null, o?.custom_year || null, customCover, o?.hidden || 0,
        kind, kindSource, o?.custom_kind || null,
      ]);
      // Page look (colour + banner) is the user's own, so it survives rescans.
      if (o && (o.custom_color || o.custom_banner || o.banner_pos != null)) {
        const banner = o.custom_banner && fs.existsSync(o.custom_banner) ? o.custom_banner : null;
        this.run('UPDATE albums SET custom_color=?, custom_banner=?, banner_pos=?, banner_v=? WHERE id=?', [o.custom_color, banner, o.banner_pos, banner ? o.banner_v : null, id]);
      }
    }
    this.db.exec('COMMIT');
  }

  // ---------- folder watching ----------
  watchFolder(root) {
    this.watcher?.close();
    this.watcher = null;
    if (!root) return;
    let timer = null;
    const trigger = (p) => {
      if (p && path.extname(p) && !AUDIO_EXT.has(path.extname(p).toLowerCase())
          && !COVER_EXT.includes(path.extname(p).toLowerCase())) return;
      clearTimeout(timer);
      timer = setTimeout(() => this.scan(root), 4000);
    };
    try {
      this.watcher = watch(root, { ignoreInitial: true, awaitWriteFinish: { stabilityThreshold: 2000 } })
        .on('add', trigger).on('change', trigger).on('unlink', trigger)
        .on('addDir', () => trigger()).on('unlinkDir', () => trigger())
        .on('error', (e) => console.warn('watch error', e.message));
    } catch (e) { console.warn('Could not watch folder', e.message); }
  }
}

// MusicBrainz release type tag ("album", "ep", "single", plus secondary types like "compilation").
function releaseTypeOf(types) {
  const t = (types || []).map((x) => String(x).toLowerCase().trim());
  return ['single', 'ep', 'album'].find((k) => t.includes(k)) || (t.includes('compilation') ? 'album' : null);
}

/**
 * Album / EP / single, and why:
 * 1. your own choice  2. the release-type tag  3. "EP"/"Single" in the title  4. … or in the folder name
 * 5. length: under 30 minutes with 1–3 songs = single, 4–6 songs = EP (the usual industry rule); everything else = album.
 */
function classify({ custom, tagTypes, title, folder, count, duration }) {
  if (custom) return ['manual', custom];
  const counts = {};
  for (const t of tagTypes) if (t) counts[t] = (counts[t] || 0) + 1;
  const tag = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (tag) return ['tag', tag];
  if (/\bEP\b/i.test(title)) return ['title', 'ep'];
  if (/\bsingle\b/i.test(title)) return ['title', 'single'];
  if (/\bEP\b/i.test(folder)) return ['folder', 'ep'];
  if (/\bsingles?\b/i.test(folder) && count <= 3) return ['folder', 'single'];
  const short = !duration || duration < 30 * 60;
  if (short && count <= 3) return ['length', 'single'];
  if (short && count <= 6) return ['length', 'ep'];
  return ['length', 'album'];
}

// Tag text can contain invisible byte-order marks, and ID3v2.4 stores several values separated by NUL.
// Song backups share the tag_backups table, keyed by file instead of album.
function songBackupKey(p) { return 'song-' + crypto.createHash('sha1').update(path.resolve(p).toLowerCase()).digest('hex'); }

function cleanTag(s) {
  if (s == null) return null;
  const parts = String(s).split('\0').map((p) => p.replace(/[﻿​‎‏]/g, '').trim()).filter(Boolean);
  return parts.length ? [...new Set(parts)].join(' & ') : null;
}

// "Travis Scott feat. Drake" / "Travis Scott, Quavo" -> "Travis Scott"
function primaryArtist(a) {
  return (a || '').split(/\s*(?:,|;|\/|&|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b|\sx\s)\s*/i)[0].trim() || a;
}

const TRACK_COLS = 'id,title,artist,album,album_id,track_no,disc_no,duration,codec,bitrate,sample_rate,bits,lossless,play_count,custom_pos';

function normalizeCodec(codec, ext) {
  const c = codec.toUpperCase();
  if (c.includes('MPEG') && c.includes('LAYER 3') || c === 'MP3') return 'MP3';
  if (c.includes('FLAC')) return 'FLAC';
  if (c.includes('ALAC')) return 'ALAC';
  if (c.includes('DBY') || c.includes('ATMOS')) return 'ATMOS';
  if (c.includes('EC-3') || c.includes('E-AC-3') || c.includes('EAC3')) return 'E-AC-3';
  if (c.includes('AC-3') || c === 'AC3') return 'AC-3';
  if (c.includes('AAC') || c.includes('MP4A')) return 'AAC';
  if (c.includes('OPUS')) return 'OPUS';
  if (c.includes('VORBIS')) return 'OGG';
  if (c.includes('PCM') || ext.toLowerCase() === '.wav') return 'WAV';
  return ext.slice(1).toUpperCase();
}
