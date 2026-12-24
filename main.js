import { app, BrowserWindow, ipcMain, dialog, protocol, net, shell, Tray, Menu, nativeImage, globalShortcut, session, clipboard, Notification } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, execFile } from 'node:child_process';
import crypto from 'node:crypto';
import os from 'node:os';
import ffmpegStatic from 'ffmpeg-static';
import { Library, NATIVE_CODECS } from './library.js';
import { DiscordPresence } from './discord.js';
import { getLyrics, searchLyrics, saveLyrics } from './lyrics.js';
import { fetchArtistInfo, deezerSearch, downloadArtistImage } from './artist-info.js';
import { searchReleases, getRelease, lookupDisc, otherPressings, searchBarcode } from './musicbrainz.js';
import { Shelf, coverColor, sameAlbum } from './shelf.js';
import { heicToJpeg } from './heic.js';
import { CdDrive, CdInfo, parseCdText, findDisc } from './cd.js';

// ---------- global hotkeys (work even when Jewl isn't focused) ----------
export const HOTKEY_DEFAULTS = {
  // (Ctrl+Alt+Space and Ctrl+Alt+M were already taken by other apps on the user's PC.)
  playpause: 'Ctrl+Alt+P', next: 'Ctrl+Alt+Right', prev: 'Ctrl+Alt+Left',
  volup: 'Ctrl+Alt+Up', voldown: 'Ctrl+Alt+Down', mute: 'Ctrl+Alt+0', like: 'Ctrl+Alt+L', show: 'Ctrl+Alt+J',
};
let hotkeyFailed = [];

// In a packaged app the binary lives outside the asar archive.
const ffmpegPath = ffmpegStatic?.replace('app.asar', 'app.asar.unpacked');
const discord = new DiscordPresence();
// Jewl's Discord application (public identifier, not a secret). Everyone running Jewl uses it, so the
// activity shows on each person's own profile as "Listening to Jewl".
const DISCORD_APP_ID = '1576089557345243257';
const applyDiscordSetting = () => discord.configure(library.getSetting('discordEnabled', true) ? DISCORD_APP_ID : '');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ID = 'com.jewl.player';
const IS_WIN = process.platform === 'win32';
const IS_LINUX = process.platform === 'linux';
if (IS_WIN) app.setAppUserModelId(APP_ID);
// Linux: global hotkeys go through the desktop's shortcut service (needed on Wayland, e.g. KDE Plasma and GNOME).
if (IS_LINUX) app.commandLine.appendSwitch('enable-features', 'GlobalShortcutsPortal');
// The app icon: .ico on Windows, .png everywhere else.
const APP_ICON = path.join(__dirname, ...(IS_WIN ? ['icon.ico'] : ['renderer', 'icon.png']));

// Installed (packaged) Jewl: keep a Start Menu shortcut, and point an existing desktop shortcut at this Jewl.exe.
// Both carry the app ID, which is how Windows knows to show "Jewl" and the diamond in the taskbar and media popup.
function registerShortcuts() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  const opts = { target: process.execPath, cwd: path.dirname(process.execPath), icon: process.execPath, iconIndex: 0, appUserModelId: APP_ID, description: 'Jewl' };
  const startMenu = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Jewl.lnk');
  try { shell.writeShortcutLink(startMenu, fs.existsSync(startMenu) ? 'replace' : 'create', opts); } catch (e) { console.warn('start menu shortcut', e.message); }
  const desktop = path.join(app.getPath('desktop'), 'Jewl.lnk');
  // First launch (e.g. a friend who just unzipped Jewl): also put a shortcut on the desktop. After that only keep an existing one up to date.
  const firstRun = !library.getSetting('desktopShortcutMade', false);
  try { if (fs.existsSync(desktop) || firstRun) shell.writeShortcutLink(desktop, fs.existsSync(desktop) ? 'replace' : 'create', opts); } catch (e) { console.warn('desktop shortcut', e.message); }
  if (firstRun) library.setSetting('desktopShortcutMade', true);
}
app.setName('Jewl');
// Keep using the original data folder (library, playlists, stats) from when the app was called "Music Player".
app.setPath('userData', path.join(app.getPath('appData'), 'Music Player'));
// Dev/testing: MUSIC_PLAYER_DATA points the app at a separate library database & settings folder.
if (process.env.MUSIC_PLAYER_DATA) app.setPath('userData', process.env.MUSIC_PLAYER_DATA);

protocol.registerSchemesAsPrivileged([{
  scheme: 'media',
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true, corsEnabled: true },
}]);

// `--quit` when no Jewl is running: nothing to close, so just exit instead of starting.
if (!app.requestSingleInstanceLock() || process.argv.includes('--quit')) app.quit();

let win = null;
let library = null;
let normalBounds = null;
let tray = null;
let quitting = false;
let trayHintShown = false;
const startHidden = process.argv.includes('--hidden');
const nowPlaying = { title: null, artist: null, playing: false };

// ---------- system tray ----------
function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}
function sendTray(cmd) { if (win && !win.isDestroyed()) win.webContents.send('tray:cmd', cmd); }
function updateTray() {
  if (!tray) return;
  const song = nowPlaying.title ? `${nowPlaying.title} — ${nowPlaying.artist}` : 'Nothing playing';
  tray.setToolTip(nowPlaying.title ? `Jewl · ${nowPlaying.playing ? '' : 'Paused · '}${song}`.slice(0, 127) : 'Jewl');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: song.length > 60 ? song.slice(0, 59) + '…' : song, enabled: false },
    { type: 'separator' },
    { label: nowPlaying.playing ? 'Pause' : 'Play', click: () => sendTray('toggle'), enabled: !!nowPlaying.title },
    { label: 'Next', click: () => sendTray('next'), enabled: !!nowPlaying.title },
    { label: 'Previous', click: () => sendTray('prev'), enabled: !!nowPlaying.title },
    { type: 'separator' },
    { label: 'Show Jewl', click: showWindow },
    { label: 'Quit Jewl', click: () => { quitting = true; app.quit(); } },
  ]));
}
function createTray() {
  const img = nativeImage.createFromPath(APP_ICON);
  const fallback = () => nativeImage.createFromPath(path.join(__dirname, 'renderer', 'icon.png')).resize({ width: 16 });
  tray = new Tray(img.isEmpty() ? fallback() : IS_WIN ? img : img.resize({ width: 32, quality: 'best' }));
  tray.on('click', () => (win?.isVisible() && win.isFocused() ? win.hide() : showWindow()));
  updateTray();
}

function hotkeyConfig() {
  const s = library.getSetting('hotkeys', null) || {};
  return { enabled: s.enabled !== false, keys: { ...HOTKEY_DEFAULTS, ...(s.keys || {}) } };
}
function registerHotkeys() {
  globalShortcut.unregisterAll();
  hotkeyFailed = [];
  const { enabled, keys } = hotkeyConfig();
  if (!enabled) return;
  for (const [action, accel] of Object.entries(keys)) {
    if (!accel) continue;
    try {
      const ok = globalShortcut.register(accel, () => {
        if (action === 'show') { if (win?.isVisible() && win.isFocused()) win.hide(); else showWindow(); }
        else if (win && !win.isDestroyed()) win.webContents.send('hotkey', action);
      });
      if (!ok) hotkeyFailed.push(action);
    } catch { hotkeyFailed.push(action); }
  }
}

// ---------- start with Windows / start at login on Linux ----------
// Linux has no login-item API in Electron, so Jewl writes a standard autostart entry instead.
const LINUX_AUTOSTART = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', 'jewl.desktop');
// An AppImage runs from a temporary folder; $APPIMAGE is the real file to launch.
const launchPath = () => process.env.APPIMAGE || process.execPath;
function applyLinuxAutostart(s) {
  try {
    if (!s.openAtLogin) { fs.rmSync(LINUX_AUTOSTART, { force: true }); return; }
    const q = (a) => `"${a.replace(/(["\\`$])/g, '\\$1')}"`;
    fs.mkdirSync(path.dirname(LINUX_AUTOSTART), { recursive: true });
    fs.writeFileSync(LINUX_AUTOSTART, [
      '[Desktop Entry]', 'Type=Application', 'Name=Jewl', 'Comment=Music player',
      `Exec=${q(launchPath())}${s.startHidden ? ' --hidden' : ''}`,
      'X-GNOME-Autostart-enabled=true', '',
    ].join('\n'));
  } catch (e) { console.warn('autostart', e.message); }
}
function loginSettings() {
  return {
    available: app.isPackaged,
    openAtLogin: !!library.getSetting('openAtLogin', false),
    startHidden: library.getSetting('loginHidden', true) !== false,
  };
}
function applyLoginSettings() {
  if (!app.isPackaged) return; // only the installed Jewl.exe registers itself
  const s = loginSettings();
  if (IS_LINUX) return applyLinuxAutostart(s);
  app.setLoginItemSettings({ openAtLogin: s.openAtLogin, path: process.execPath, args: s.startHidden ? ['--hidden'] : [] });
}

const MIME = {
  '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.mp4': 'audio/mp4', '.aac': 'audio/aac',
  '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.webm': 'audio/webm',
};
const CORS = { 'Access-Control-Allow-Origin': '*' };

function serveFile(filePath, request) {
  let stat;
  try { stat = fs.statSync(filePath); } catch { return new Response('Not found', { status: 404, headers: CORS }); }
  const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  const range = request.headers.get('range');
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? +m[1] : stat.size - +m[2];
    let end = m[1] && m[2] ? Math.min(+m[2], stat.size - 1) : stat.size - 1;
    if (start >= stat.size) return new Response(null, { status: 416, headers: { ...CORS, 'Content-Range': `bytes */${stat.size}` } });
    return new Response(Readable.toWeb(fs.createReadStream(filePath, { start, end })), {
      status: 206,
      headers: { ...CORS, 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${stat.size}` },
    });
  }
  return new Response(Readable.toWeb(fs.createReadStream(filePath)), {
    status: 200,
    headers: { ...CORS, 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': String(stat.size) },
  });
}

// Formats Chromium can't decode (Apple Lossless, Dolby Digital Plus/Atmos, ...) are converted to
// lossless FLAC by ffmpeg while streaming. Surround audio is mixed down to stereo.
function transcode(filePath) {
  if (!ffmpegPath || !fs.existsSync(ffmpegPath)) return new Response('ffmpeg missing', { status: 500, headers: CORS });
  const ff = spawn(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-i', filePath, '-vn', '-ac', '2', '-c:a', 'flac', '-f', 'flac', 'pipe:1'],
    { windowsHide: true });
  ff.stderr.on('data', (d) => console.warn('ffmpeg:', d.toString().trim()));
  ff.on('error', (e) => console.warn('ffmpeg failed', e.message));
  const body = Readable.toWeb(ff.stdout);
  return new Response(body, { status: 200, headers: { ...CORS, 'Content-Type': 'audio/flac' } });
}

// ---------- online cover search (iTunes Search API, no account needed) ----------
const normTitle = (s) => (s || '').toLowerCase().replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
async function searchCovers(artist, title) {
  const term = `${artist === 'Various Artists' ? '' : artist} ${title}`.trim();
  const res = await net.fetch(`https://itunes.apple.com/search?media=music&entity=album&limit=12&term=${encodeURIComponent(term)}`);
  if (!res.ok) throw new Error(`Cover search failed (${res.status})`);
  const json = await res.json();
  const want = normTitle(title), wantArtist = normTitle(artist);
  return (json.results || []).filter((r) => r.artworkUrl100).map((r) => {
    const t = normTitle(r.collectionName), a = normTitle(r.artistName);
    const score = (t === want ? 3 : t.includes(want) || want.includes(t) ? 1.5 : 0) + (a === wantArtist ? 2 : a.includes(wantArtist) || wantArtist.includes(a) ? 1 : 0);
    return {
      title: r.collectionName, artist: r.artistName, year: r.releaseDate?.slice(0, 4), score,
      thumb: r.artworkUrl100.replace('100x100bb', '300x300bb'),
      url: r.artworkUrl100.replace('100x100bb', '1200x1200bb'),
    };
  }).sort((x, y) => y.score - x.score);
}
async function downloadCover(albumId, url) {
  const res = await net.fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const type = res.headers.get('content-type') || '';
  const ext = /png/.test(type) ? '.png' : /webp/.test(type) ? '.webp' : '.jpg';
  await library.setCustomCover(albumId, Buffer.from(await res.arrayBuffer()), ext);
}

// Album art URL for Discord (must be a public https URL), cached per album.
const discordArt = new Map();
async function discordArtFor(albumId) {
  if (!albumId) return null;
  if (discordArt.has(albumId)) return discordArt.get(albumId);
  let url = null;
  try {
    const a = isCd(albumId) ? cd.meta : library.albumBasic(albumId);
    const hit = a?.title && (await searchCovers(a.artist, a.title)).find((r) => r.score >= 3);
    if (hit) url = hit.url.replace('1200x1200bb', '512x512bb');
  } catch {}
  if (url || !isCd(albumId)) discordArt.set(albumId, url); // a CD's name may still be on its way
  return url;
}

// Small cached copies of covers / artist photos, so lists don't load 3000×3000 images just to show 40 px.
const thumbDir = () => path.join(app.getPath('userData'), 'thumbs');
async function serveImage(file, size, cacheKey) {
  const headers = { ...CORS, 'Cache-Control': 'max-age=31536000' };
  if (size > 0) {
    const thumb = path.join(thumbDir(), `${cacheKey}-${size}.jpg`);
    try {
      if (!fs.existsSync(thumb)) {
        const img = nativeImage.createFromPath(file);
        const { width } = img.getSize();
        if (!img.isEmpty() && width > size * 1.15) {
          fs.mkdirSync(thumbDir(), { recursive: true });
          await fs.promises.writeFile(thumb, img.resize({ width: size, quality: 'good' }).toJPEG(84));
        }
      }
      if (fs.existsSync(thumb)) return new Response(await fs.promises.readFile(thumb), { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
    } catch (e) { console.warn('thumb', e.message); }
  }
  const res = await net.fetch(pathToFileURL(file).toString());
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(headers)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}
const thumbKey = (kind, id, v) => `${kind}-${crypto.createHash('sha1').update(String(id)).digest('hex').slice(0, 16)}-${v || 0}`;

// ---------- audio CDs ----------
// cd.view is what the CD screen shows: { drive, loading, noAudio, disc: { id, tracks, meta…, fresh } }
const isCd = (id) => typeof id === 'string' && id.startsWith('cd:');
const cd = { drive: null, info: null, view: { drive: false, loading: false, noAudio: false, disc: null }, meta: null, matches: [], started: false };
function startCd() {
  const helper = path.join(__dirname, 'bin', 'jewl-cd').replace('app.asar', 'app.asar.unpacked');
  if (!IS_LINUX || !fs.existsSync(helper)) return;
  cd.info = new CdInfo(path.join(app.getPath('userData'), 'cds'));
  // Dev/testing: JEWL_FAKE_CD is a folder that stands in for a CD drive (see native/jewl-cd.c).
  cd.drive = new CdDrive({ helper, fake: process.env.JEWL_FAKE_CD });
  shelveEarlierDiscs();
  cd.drive.on('change', onCdChange);
  cd.drive.start();
}
function sendCd() { send('cd:state', cd.view); }
function setCdMeta(id, meta) {
  cd.meta = meta;
  const file = cd.info.cover(id);
  Object.assign(cd.view.disc, { meta, hasCover: !!file, coverV: file ? Math.round(fs.statSync(file).mtimeMs) : 0 });
  setCdFace(id);
}
function setCdFace(id) {
  if (cd.view.disc?.id !== id) return;
  const f = cd.info.scan(id), face = cd.info.face(id);
  cd.view.disc.face = { mode: face.mode, source: face.source || null, hasScan: !!f, v: f ? Math.round(fs.statSync(f).mtimeMs) : 0 };
  if (shelf?.byDisc(id)) send('shelf:changed', shelfList());
}
/** Cuts the disc out of a picture: a square that just fits around it. */
function cutDisc(img) {
  const { width, height } = img.getSize();
  const small = img.resize({ width: Math.max(1, Math.round(width * Math.min(1, 400 / Math.max(width, height)))), quality: 'good' });
  const s = small.getSize(), c = findDisc(small.toBitmap(), s.width, s.height), k = width / s.width;
  return { x: c.x * k, y: c.y * k, r: c.r * k, found: c.found };
}
const MEDIUM_BACK = /back|bottom|data|under|matrix|mirror|side b/i;
async function discPicture(releaseId, disc) {
  const res = await net.fetch(`https://coverartarchive.org/release/${releaseId}`, { headers: { 'User-Agent': 'Jewl/1.0 (desktop music player)' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Cover Art Archive ${res.status}`);
  let list = ((await res.json()).images || []).filter((i) => i.types?.includes('Medium') && !MEDIUM_BACK.test(i.comment || ''));
  // Albums with several discs: the comment usually says which one it is, otherwise they're in order.
  const said = list.filter((i) => new RegExp(`\\b(?:disc|disk|cd)\\s*#?${disc}\\b`, 'i').test(i.comment || ''));
  list = said.length ? said : list[disc - 1] ? [list[disc - 1]] : disc === 1 ? list : [];
  for (const i of list.slice(0, 2)) {
    const r = await net.fetch((i.thumbnails?.['1200'] || i.thumbnails?.large || i.image).replace(/^http:/, 'https:'), { headers: { 'User-Agent': 'Jewl/1.0 (desktop music player)' } });
    const img = r.ok ? nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer())) : null;
    if (!img || img.isEmpty()) continue;
    const { width, height } = img.getSize();
    if (Math.max(width, height) / Math.min(width, height) > 1.2) continue; // several discs in one picture
    const c = cutDisc(img), side = Math.min(Math.round(c.r * 2), width, height);
    const rect = { x: Math.round(Math.max(0, Math.min(width - side, c.x - side / 2))), y: Math.round(Math.max(0, Math.min(height - side, c.y - side / 2))), width: side, height: side };
    return img.crop(rect).resize({ width: Math.min(1000, side), quality: 'best' }).toJPEG(90);
  }
  return null;
}
/** A picture of disc `disc` of this release, or of another CD version of the album (preferring ones with `songs` songs). */
async function scanFromArchive(release, disc, songs) {
  let data = await discPicture(release, disc);
  if (!data) {
    const same = (o) => (o.tracks[disc - 1] === songs ? 0 : 1);
    const others = (await otherPressings(release)).sort((a, b) => same(a) - same(b)).slice(0, 8);
    for (const o of others) if ((data = await discPicture(o.id, disc))) break;
  }
  return data;
}
/** Looks for a picture of the disc itself: this exact version first, then other CD versions of the album. */
async function findCdScan(id, meta, force = false) {
  if (!meta?.release || cd.info.scan(id)) return !!cd.info.scan(id);
  const face = cd.info.face(id);
  if (!force && Date.now() - (face.triedAt || 0) < 7 * 86400000) return false; // someone may add one later, so ask again after a week
  const data = await scanFromArchive(meta.release, meta.disc || 1, meta.tracks?.length);
  if (cd.info.scan(id) || (cd.view.disc?.id === id && cd.meta?.release !== meta.release)) return !!cd.info.scan(id); // you picked something else meanwhile
  if (data) cd.info.saveScan(id, data);
  cd.info.saveFace(id, { ...cd.info.face(id), ...(data ? { source: 'archive' } : {}), triedAt: Date.now() });
  setCdFace(id);
  if (cd.view.disc?.id === id) sendCd();
  return !!data;
}
const findCdScanQuietly = (id, meta) => findCdScan(id, meta).catch((e) => console.warn('cd picture', e.message));
function onCdChange({ state, disc, cdtext }) {
  const same = disc && cd.view.disc?.id === disc.id;
  // A disc that was already in when Jewl started isn't "put in", so it doesn't open the screen or start playing.
  const fresh = cd.started && !same;
  if (state !== 2) cd.started = true;
  cd.view = { drive: state > 0, loading: state === 2, noAudio: state === 3 && !disc, disc: same ? cd.view.disc : null };
  if (!disc) { cd.meta = null; cd.matches = []; }
  if (disc && !same) {
    cd.matches = [];
    cd.view.disc = { id: disc.id, tracks: disc.tracks, sectors: disc.sectors, lookup: 'idle', matches: 0, fresh };
    const saved = cd.info.load(disc.id);
    const text = saved ? null : parseCdText(cdtext);
    setCdMeta(disc.id, saved || (text && {
      title: text.title, artist: text.artist, source: 'cdtext',
      tracks: disc.tracks.map((t) => ({ title: text.tracks.get(t.n)?.title || '', artist: text.tracks.get(t.n)?.artist || text.artist })),
    }));
    if (fresh && library.getSetting('cdOpen', true) !== false && !normalBounds) showWindow();
    if (saved) shelveDisc(disc.id);
    if (!saved || !cd.view.disc.hasCover) lookUpCd(disc, !!saved);
    else findCdScanQuietly(disc.id, saved);
  }
  sendCd();
}
async function lookUpCd(disc, keepNames = false) {
  const here = () => cd.view.disc?.id === disc.id;
  const status = (lookup) => { if (here()) { cd.view.disc.lookup = lookup; sendCd(); } };
  status('searching');
  try {
    if (!keepNames) {
      const matches = await lookupDisc(disc.id, disc.toc || cd.drive.disc.toc);
      if (!here()) return;
      cd.matches = matches;
      cd.view.disc.matches = matches.length;
      if (matches[0]) return await useCdMatch(disc.id, matches[0]);
      if (!cd.meta?.title) { status('none'); shelveDisc(disc.id); return; }
    }
    await findCdCover(disc.id, cd.meta);
    status('done');
    shelveDisc(disc.id);
    findCdScanQuietly(disc.id, cd.meta);
  } catch (e) {
    console.warn('cd lookup', e.message);
    // The names from the disc itself (CD-Text) are enough to find a cover.
    if (here()) await findCdCover(disc.id, cd.meta);
    status('error');
    shelveDisc(disc.id);
  }
}
async function useCdMatch(id, m) {
  const meta = { release: m.id, title: m.title, artist: m.artist, year: m.year, disc: m.disc, discs: m.discs, tracks: m.tracks, source: 'musicbrainz' };
  if (cd.meta?.release !== m.id) {
    cd.info.removeCover(id);
    const face = cd.info.face(id);
    if (face.source !== 'own') { cd.info.removeScan(id); cd.info.saveFace(id, { mode: face.mode }); }
  }
  cd.info.save(id, meta);
  if (cd.view.disc?.id !== id) return;
  setCdMeta(id, meta);
  sendCd(); // names first; the cover follows
  await findCdCover(id, meta, m.hasCover);
  if (cd.view.disc?.id === id) { cd.view.disc.lookup = 'done'; sendCd(); shelveDisc(id); findCdScanQuietly(id, meta); }
}
async function findCdCover(id, meta, archive = !!meta?.release) {
  if (!meta?.title || cd.info.cover(id)) return;
  const tryUrl = async (url) => {
    const res = await net.fetch(url, { headers: { 'User-Agent': 'Jewl/1.0 (desktop music player)' } });
    const img = res.ok ? nativeImage.createFromBuffer(Buffer.from(await res.arrayBuffer())) : null;
    return img && !img.isEmpty() ? img.toJPEG(92) : null;
  };
  let data = null;
  try { if (archive && meta.release) data = await tryUrl(`https://coverartarchive.org/release/${meta.release}/front-1200`); } catch {}
  try {
    const hit = !data && (await searchCovers(meta.artist, meta.title)).find((r) => r.score >= 3);
    if (hit) data = await tryUrl(hit.url);
  } catch {}
  // You may have picked another album, or swapped the disc, while this was downloading.
  if (!data || cd.view.disc?.id !== id || cd.meta !== meta) return;
  cd.info.saveCover(id, data);
  setCdMeta(id, meta);
}
/** A CD song's details for the lyrics search. */
function cdSong(trackId) {
  const d = cd.view.disc, i = d ? d.tracks.findIndex((t) => `cd:${d.id}:${t.n}` === trackId) : -1;
  const m = i >= 0 && cd.meta?.tracks?.[i];
  return m && m.title ? { path: trackId, title: m.title, artist: m.artist || cd.meta.artist, album: cd.meta.title, duration: d.tracks[i].duration, cd: true } : null;
}

// ---------- the CD shelf ----------
let shelf = null;
const shelfList = () => shelf.items.map((i) => {
  const s = discStore(i), f = s.scan(), face = s.face(), v = f ? Math.round(fs.statSync(f).mtimeMs) : 0;
  const url = f && (s.linked ? `media://cdface/${encodeURIComponent(i.discId)}?v=${v}` : `media://shelfdisc/${i.id}?v=${v}`);
  return { ...i, face: undefined, has_cover: !!shelf.cover(i.id), disc: { mode: face.mode || 'auto', own: face.source === 'own', hasScan: !!f, url } };
});
const shelfFile = (id, ext) => path.join(shelf.covers, `${id}${ext}`);
/**
 * Where a shelf CD's disc picture lives. A CD Jewl has seen in the drive shares it with the CD screen;
 * one it hasn't keeps its own, which moves over the first time the disc goes in (adoptDisc).
 */
function discStore(item) {
  if (item.discId && cd.info) {
    const id = item.discId;
    return { linked: true, scan: () => cd.info.scan(id), face: () => cd.info.face(id), saveScan: (b) => cd.info.saveScan(id, b), saveFace: (f) => cd.info.saveFace(id, f), removeScan: () => cd.info.removeScan(id) };
  }
  const file = shelfFile(item.id, '.disc.jpg');
  return {
    linked: false, scan: () => (fs.existsSync(file) ? file : null), face: () => item.face || { mode: 'auto' },
    saveScan: (b) => { fs.mkdirSync(shelf.covers, { recursive: true }); fs.writeFileSync(file, b); },
    saveFace: (f) => { item.face = f; shelf.save(); }, removeScan: () => fs.rmSync(file, { force: true }),
  };
}
const discsOf = (item) => [item.discId, ...(item.moreDiscs || [])].filter(Boolean);
/** After a shelf CD's disc picture changed: update the shelf, and the CD screen if that disc is in. */
function shelfDiscChanged(item) {
  if (item.discId && cd.view.disc?.id === item.discId) { setCdFace(item.discId); sendCd(); } else send('shelf:changed', shelfList());
}
/** A shelf CD met its disc: what you chose for it on the shelf (disc picture, cover) now goes for the CD screen too. */
function adoptDisc(item) {
  if (!item?.discId || !cd.info) return;
  const id = item.discId, file = shelfFile(item.id, '.disc.jpg'), had = fs.existsSync(file);
  if (had || item.face) {
    const cur = cd.info.face(id);
    if (had && (!cd.info.scan(id) || (item.face?.source === 'own' && cur.source !== 'own'))) cd.info.saveScan(id, fs.readFileSync(file));
    if (item.face) cd.info.saveFace(id, { ...cur, ...item.face });
    fs.rmSync(file, { force: true });
    delete item.face;
    shelf.save();
  }
  if (item.coverOwn && pushCover(item) && cd.view.disc?.id === id && cd.meta) setCdMeta(id, cd.meta);
}
/** Your own shelf cover goes on the CD screen too. The cover it had is kept, for going back. Returns true if anything changed. */
function pushCover(item) {
  const mine = shelf.cover(item.id);
  if (!mine || !cd.info) return false;
  const data = fs.readFileSync(mine);
  let changed = false;
  for (const d of discsOf(item)) {
    const cur = cd.info.cover(d), orig = cd.info.file(d, '.orig.jpg');
    if (cur && fs.readFileSync(cur).equals(data)) continue;
    if (cur && !fs.existsSync(orig)) fs.copyFileSync(cur, orig);
    cd.info.saveCover(d, data);
    changed = true;
  }
  return changed;
}
/** Shelf CDs that came from your library follow its cover, unless you gave them their own. */
function syncShelfCovers() {
  if (!shelf) return;
  let n = 0;
  for (const i of shelf.items) {
    if (i.coverOwn || !i.albumId) continue;
    const file = library.albumCover(i.albumId);
    if (!file || !fs.existsSync(file)) continue;
    const key = `${file}:${Math.round(fs.statSync(file).mtimeMs)}`;
    if (i.coverFrom === key) continue;
    try { if (setShelfCover(i.id, nativeImage.createFromBuffer(fs.readFileSync(file)))) { i.coverFrom = key; n++; } } catch (e) { console.warn('shelf cover', e.message); }
  }
  if (n) { shelf.save(); send('shelf:changed', shelfList()); }
}
/** The MusicBrainz release of a shelf CD, for finding a picture of its disc: known, or the best CD match by name. */
async function shelfRelease(item) {
  const m = item.discId && cd.info?.load(item.discId);
  if (m?.release) return { release: m.release, disc: m.disc || 1 };
  if (item.release) return { release: item.release, disc: 1 };
  const hits = (await searchReleases(item.artist, item.title)).filter((r) => /CD/.test(r.format) && r.score >= 85 && sameAlbum(r, item));
  const best = hits.find((r) => r.tracks === item.tracks.length) || hits[0];
  return best ? { release: best.id, disc: 1 } : null;
}
function setShelfCover(id, img) {
  if (!img || img.isEmpty()) return false;
  const { width } = img.getSize();
  if (width > 600) img = img.resize({ width: 600, quality: 'best' });
  shelf.setCover(id, img.toJPEG(88), coverColor(img.resize({ width: 24, height: 24, quality: 'good' }).toBitmap()));
  return true;
}
async function webImage(url) {
  const res = await net.fetch(url, { headers: { 'User-Agent': 'Jewl/1.0 (desktop music player)' } });
  return res.ok ? nativeImage.createFromBuffer(Buffer.from(await res.arrayBuffer())) : null;
}
/** Albums by name from Apple Music (they come with covers), or by barcode from MusicBrainz. */
async function searchShelf(query) {
  const q = String(query || '').trim(), digits = q.replace(/[\s-]/g, '');
  if (/^\d{8,14}$/.test(digits)) {
    // One barcode is often listed once per pressing. For the shelf they're the same album.
    const list = (await searchBarcode(digits)).sort((a, b) => (a.year || 9999) - (b.year || 9999));
    return list.filter((r, i) => list.findIndex((o) => sameAlbum(o, r)) === i);
  }
  const res = await net.fetch(`https://itunes.apple.com/search?media=music&entity=album&limit=30&term=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  return ((await res.json()).results || []).filter((r) => r.collectionName).map((r) => ({
    apple: r.collectionId, title: r.collectionName, artist: r.artistName, year: parseInt(r.releaseDate, 10) || null, songs: r.trackCount || null,
    single: / - Single$/.test(r.collectionName), thumb: r.artworkUrl100 || null, art: r.artworkUrl100?.replace('100x100bb', '600x600bb') || null,
  })).sort((a, b) => a.single - b.single); // people mostly own albums on CD, so singles come last
}
async function addFoundToShelf(f) {
  const { item, added } = shelf.add({ title: f.title, artist: f.artist, year: f.year });
  // The songs and cover are nice to have: the CD goes on the shelf even if they can't be fetched.
  if (!item.tracks.length) {
    try {
      let tracks = [];
      if (f.apple) {
        const res = await net.fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(f.apple)}&entity=song&limit=200`);
        if (res.ok) tracks = ((await res.json()).results || []).filter((r) => r.wrapperType === 'track').map((r) => ({ title: r.trackName, duration: (r.trackTimeMillis || 0) / 1000, disc: r.discNumber || 1, n: r.trackNumber || 0 }))
          .sort((a, b) => a.disc - b.disc || a.n - b.n);
      } else if (f.release) tracks = ((await getRelease(f.release))?.tracks || []).map((t) => ({ title: t.title, duration: t.length }));
      if (tracks.length) { item.tracks = tracks.map((t) => ({ title: t.title, duration: t.duration })); shelf.save(); }
    } catch (e) { console.warn('shelf songs', e.message); }
  }
  if (!shelf.cover(item.id)) {
    try {
      let img = null;
      if (f.art && /^https:\/\/[\w.-]+\.mzstatic\.com\//.test(f.art)) img = await webImage(f.art);
      if (!img && f.release) img = await webImage(`https://coverartarchive.org/release/${encodeURIComponent(f.release)}/front-500`);
      if (!img || img.isEmpty()) { const hit = (await searchCovers(item.artist, item.title)).find((r) => r.score >= 3); if (hit) img = await webImage(hit.url); }
      setShelfCover(item.id, img);
    } catch (e) { console.warn('shelf cover', e.message); }
  }
  return { id: item.id, added };
}
function addAlbumToShelf(albumId) {
  const a = library.getAlbums(true).find((x) => x.id === albumId);
  if (!a) return false;
  const tracks = library.getAlbumTracks(albumId).map((t) => ({ title: t.title, duration: t.duration }));
  const { item, added } = shelf.add({ title: a.title, artist: a.artist, year: a.year, albumId, tracks });
  const file = library.albumCover(albumId);
  if (!shelf.cover(item.id) && file && fs.existsSync(file) && setShelfCover(item.id, nativeImage.createFromBuffer(fs.readFileSync(file)))) {
    item.coverFrom = `${file}:${Math.round(fs.statSync(file).mtimeMs)}`; shelf.save();
  }
  return added;
}
/** Puts the disc in the drive on the shelf (or updates it there). `auto`: by itself, if that's on in Settings. */
function shelveDisc(id, auto = true) {
  const d = cd.view.disc, m = cd.meta;
  if (!d || d.id !== id || (auto && library.getSetting('shelfAuto', true) === false && !shelf.byDisc(id))) return null;
  const r = shelf.addDisc({
    discId: id, title: m?.title || '', artist: m?.artist, year: m?.year, release: m?.release, disc: m?.disc || 1, discs: m?.discs || 1,
    tracks: d.tracks.map((t, i) => ({ title: m?.tracks?.[i]?.title || `Track ${t.n}`, duration: t.duration })),
  }, auto);
  if (!r) return null;
  const file = cd.info.cover(id), from = file && `${id}:${m?.release || ''}`;
  if (file && !r.item.coverOwn && (!shelf.cover(r.item.id) || (r.item.fromDisc && r.item.discId === id && r.item.coverFrom !== from))) {
    setShelfCover(r.item.id, nativeImage.createFromBuffer(fs.readFileSync(file)));
    r.item.coverFrom = from; shelf.save();
  }
  adoptDisc(r.item);
  send('shelf:changed', shelfList());
  if (auto && r.added) send('shelf:added', { title: r.item.title, count: shelf.items.length, unknown: !m?.title });
  return { id: r.item.id, added: r.added };
}
/** Once: discs Jewl already looked up before the shelf filled itself. */
function shelveEarlierDiscs() {
  if (!cd.info || library.getSetting('shelfEarlier', false) || library.getSetting('shelfAuto', true) === false) return;
  library.setSetting('shelfEarlier', true);
  let files = [];
  try { files = fs.readdirSync(cd.info.dir).filter((f) => /^[\w.-]{28}\.json$/.test(f)); } catch {}
  for (const f of files) {
    const id = f.slice(0, -5), m = cd.info.load(id);
    if (!m?.title) continue;
    try {
      const r = shelf.addDisc({ discId: id, title: m.title, artist: m.artist, year: m.year, release: m.release, disc: m.disc || 1, discs: m.discs || 1, tracks: (m.tracks || []).map((t) => ({ title: t.title, duration: 0 })) }, true);
      const file = cd.info.cover(id);
      if (r && file && !shelf.cover(r.item.id)) { setShelfCover(r.item.id, nativeImage.createFromBuffer(fs.readFileSync(file))); r.item.coverFrom = `${id}:${m.release || ''}`; shelf.save(); }
    } catch (e) { console.warn('shelf', e.message); }
  }
}

function registerProtocol() {
  protocol.handle('media', async (request) => {
    const url = new URL(request.url);
    const id = decodeURIComponent(url.pathname.replace(/^\//, ''));
    if (url.hostname === 'track') {
      const info = library.trackInfo(+id);
      if (!info) return new Response('Not found', { status: 404, headers: CORS });
      if (!NATIVE_CODECS.has(info.codec)) return transcode(info.path);
      return serveFile(info.path, request);
    }
    if (url.hostname === 'cd') {
      if (!cd.drive) return new Response('Not found', { status: 404, headers: CORS });
      return cd.drive.serve(id, request.headers.get('range'), CORS);
    }
    const size = Math.min(1200, parseInt(url.searchParams.get('s') || '0', 10) || 0);
    if (url.hostname === 'shelf') {
      const f = shelf.cover(id);
      return f ? serveImage(f, size, thumbKey('shelf', id, url.searchParams.get('v'))) : new Response('Not found', { status: 404, headers: CORS });
    }
    if (url.hostname === 'shelfdisc') {
      const f = shelf.get(id) && fs.existsSync(shelfFile(id, '.disc.jpg')) ? shelfFile(id, '.disc.jpg') : null;
      return f ? serveImage(f, 0) : new Response('Not found', { status: 404, headers: CORS });
    }
    if (url.hostname === 'cdface') {
      const f = cd.info?.scan(id);
      return f ? serveImage(f, 0) : new Response('Not found', { status: 404, headers: CORS });
    }
    if (url.hostname === 'artist') {
      const a = library.getArtist(id);
      if (!a?.image || !fs.existsSync(a.image)) return new Response('Not found', { status: 404, headers: CORS });
      return serveImage(a.image, size, thumbKey('artist', a.key, a.image_v));
    }
    if (url.hostname === 'banner') {
      const p = library.albumBanner(id);
      if (!p || !fs.existsSync(p)) return new Response('Not found', { status: 404, headers: CORS });
      return serveImage(p, 0); // full size: it's stretched across the whole window
    }
    if (url.hostname === 'cover') {
      const p = isCd(id) ? cd.info?.cover(id.slice(3)) : library.albumCover(id);
      if (!p || !fs.existsSync(p)) return new Response('Not found', { status: 404, headers: CORS });
      return serveImage(p, size, thumbKey('cover', `${id}|${p}`, url.searchParams.get('v')));
    }
    return new Response('Bad request', { status: 400, headers: CORS });
  });
}

function createWindow() {
  const saved = library.getSetting('windowBounds');
  win = new BrowserWindow({
    width: saved?.width || 1280,
    height: saved?.height || 840,
    x: saved?.x, y: saved?.y,
    minWidth: 760, minHeight: 520,
    backgroundColor: '#0e0e11',
    title: 'Jewl',
    icon: APP_ICON,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#d8d8de', height: 44 },
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false,
    },
  });
  if (saved?.maximized) win.maximize();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => { if (!startHidden) win.show(); });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });

  const saveBounds = () => {
    if (!win || win.isDestroyed() || normalBounds) return; // don't persist mini-player bounds
    library.setSetting('windowBounds', { ...win.getNormalBounds(), maximized: win.isMaximized() });
  };
  win.on('resized', saveBounds);
  win.on('moved', saveBounds);
  win.on('close', saveBounds);
  // Closing the window keeps Jewl playing in the tray (unless turned off in Settings, or you chose Quit).
  win.on('close', (e) => {
    if (quitting || !tray || library.getSetting('closeToTray', true) === false) return;
    e.preventDefault();
    win.hide();
    if (!trayHintShown && !library.getSetting('trayHintShown', false)) {
      trayHintShown = true;
      library.setSetting('trayHintShown', true);
      const title = 'Jewl is still running', content = 'Music keeps playing here. Right-click the diamond to pause, skip or quit.';
      if (IS_WIN) tray.displayBalloon({ iconType: 'info', title, content });
      else if (Notification.isSupported()) new Notification({ title, body: content, icon: APP_ICON, silent: true }).show();
    }
  });
  // Mouse back/forward side buttons (Windows sends these as app commands)
  win.on('app-command', (_e, cmd) => {
    if (cmd === 'browser-backward') send('nav', -1);
    else if (cmd === 'browser-forward') send('nav', 1);
  });
  win.on('closed', () => { win = null; });
}

const IMAGE_TYPES = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
/**
 * A picture file as { data, ext }. iPhone photos (HEIC) are turned into a JPG with Jewl's ffmpeg (or ImageMagick),
 * because Electron can't read them. Throws an Error with a message for people if that doesn't work.
 */
async function readPicture(file) {
  if (!/\.hei[cf]$/i.test(file)) return { data: fs.readFileSync(file), ext: path.extname(file).toLowerCase().replace('.jpeg', '.jpg') };
  const fromFfmpeg = await heicToJpeg(ffmpegPath, file, fs.readFileSync(file));
  if (fromFfmpeg) return { data: fromFfmpeg, ext: '.jpg' };
  const data = await new Promise((resolve) => execFile('magick', [`${file}[0]`, '-auto-orient', '-resize', '3000x3000>', '-quality', '92', 'jpg:-'],
    { encoding: 'buffer', maxBuffer: 128 * 1024 * 1024, timeout: 60000 }, (err, out) => resolve(err ? null : out)));
  if (!data?.length) throw new Error('Couldn’t open that iPhone photo (HEIC). Try sending it as a JPG: on the iPhone, Settings → Camera → Formats → Most Compatible.');
  return { data, ext: '.jpg' };
}
/** readPicture for the file pickers that have no other way to show a problem. */
async function pickedPicture(file) {
  try { return await readPicture(file); } catch (e) { await dialog.showMessageBox(win, { type: 'warning', message: e.message }); return null; }
}

/** The picture on the clipboard (a copied image, or a copied image file): { data, ext, width, height } or null. */
async function clipboardPicture() {
  // Electron 45's clipboard works like the web one: a list of items, each with MIME types.
  for (const item of await clipboard.read()) {
    const imgType = item.types.find((t) => /^image\/(png|jpeg|jpg|bmp|gif|webp)$/.test(t));
    if (imgType) {
      const img = nativeImage.createFromBuffer(Buffer.from(await (await item.getType(imgType)).arrayBuffer()));
      if (img.isEmpty()) continue;
      return { data: img.toJPEG(92), ext: '.jpg', ...img.getSize() };
    }
    if (item.types.includes('text/uri-list')) {
      const uri = (await (await item.getType('text/uri-list')).text()).split(/\r?\n/).find((l) => l.startsWith('file:'));
      const file = uri && fileURLToPath(uri);
      if (!file || !/\.(jpe?g|png|webp|hei[cf])$/i.test(file) || !fs.existsSync(file)) continue;
      const p = await readPicture(file).catch(() => null);
      if (p) return { ...p, ...nativeImage.createFromBuffer(p.data).getSize() };
    }
  }
  return null;
}

const send = (channel, data) => { if (win && !win.isDestroyed()) win.webContents.send(channel, data); };

function registerIpc() {
  ipcMain.handle('lib:getAlbums', () => library.getAlbums());
  ipcMain.handle('lib:getAlbumTracks', (_e, id) => library.getAlbumTracks(id));
  ipcMain.handle('lib:getTracks', (_e, ids) => library.getTracks(ids));
  ipcMain.handle('lib:recordPlay', (_e, id) => library.recordPlay(id));
  ipcMain.handle('lib:toggleFavorite', (_e, id) => library.toggleFavorite(id));
  ipcMain.handle('lib:getFolder', () => library.getSetting('musicFolder'));
  ipcMain.handle('lib:defaultFolder', () => app.getPath('music'));
  ipcMain.handle('lib:isScanning', () => library.scanning);
  // Onboarding: look inside a folder before using it (how many songs, a few artist folders as examples).
  ipcMain.handle('lib:peekFolder', async (_e, folder) => {
    try {
      const files = await library.walk(folder);
      const top = new Map();
      for (const f of files) { const d = path.relative(folder, f).split(path.sep); if (d.length > 1) top.set(d[0], (top.get(d[0]) || 0) + 1); }
      return { ok: true, folder, songs: files.length, examples: [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n]) => n) };
    } catch (e) { return { ok: false, folder, error: e.message }; }
  });
  ipcMain.handle('lib:pickFolder', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Choose your music folder', defaultPath: app.getPath('music'), properties: ['openDirectory'] });
    return r.canceled ? null : r.filePaths[0] || null;
  });
  ipcMain.handle('lib:useFolder', (_e, folder) => {
    library.setSetting('musicFolder', folder);
    library.watchFolder(folder);
    library.scan(folder);
    return folder;
  });
  ipcMain.handle('lib:chooseFolder', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Choose your music folder',
      defaultPath: library.getSetting('musicFolder') || app.getPath('music'),
      properties: ['openDirectory'],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const folder = r.filePaths[0];
    library.setSetting('musicFolder', folder);
    library.watchFolder(folder);
    library.scan(folder);
    return folder;
  });
  ipcMain.handle('lib:rescan', () => library.scan(library.getSetting('musicFolder')));
  ipcMain.handle('lib:getAllTracks', () => library.getAllTracks());
  ipcMain.handle('lib:updatePlaySeconds', (_e, playId, secs) => library.updatePlaySeconds(playId, secs));
  ipcMain.handle('lib:getStats', (_e, days) => library.getStats(days));
  ipcMain.handle('lib:getWeekStats', (_e, start, end) => library.getWeekStats(start, end));
  ipcMain.handle('win:fullscreen', (_e, on) => { if (win) win.setFullScreen(on == null ? !win.isFullScreen() : !!on); return win?.isFullScreen(); });

  // Album editing
  const changed = () => { send('lib:changed'); syncShelfCovers(); };
  ipcMain.handle('album:getEdit', (_e, id) => library.getAlbumEdit(id));
  ipcMain.handle('album:setInfo', (_e, id, info) => { library.setAlbumInfo(id, info); changed(); });
  ipcMain.handle('album:reset', (_e, id) => { library.resetAlbumInfo(id); changed(); });
  ipcMain.handle('album:setKind', (_e, id, kind) => { library.setAlbumKind(id, kind); changed(); });
  ipcMain.handle('album:writeToFiles', async (_e, id) => {
    const p = library.pendingFileChanges(id);
    if (!p?.list.length) return { nothing: true };
    const n = library.albumPaths(id).length;
    const { response } = await dialog.showMessageBox(win, {
      type: 'question', buttons: ['Write to files', 'Cancel'], defaultId: 0, cancelId: 1,
      title: 'Save changes to music files',
      message: `Write these changes into ${n} music file${n === 1 ? '' : 's'}?`,
      detail: `${p.list.map((l) => `•  ${l}`).join('\n')}\n\nOther players will see the new info too. The current tags are backed up first, so you can undo this from Edit album.`,
    });
    if (response !== 0) return { cancelled: true };
    const r = await library.writeAlbumToFiles(id);
    send('lib:changed');
    return r;
  });
  ipcMain.handle('album:undoWrite', async (_e, id) => {
    const b = library.latestBackup(id);
    if (!b) return { nothing: true };
    const { response } = await dialog.showMessageBox(win, {
      type: 'question', buttons: ['Restore original tags', 'Cancel'], defaultId: 0, cancelId: 1,
      title: 'Undo file changes',
      message: `Put back the tags these ${b.files} file${b.files === 1 ? '' : 's'} had before ${new Date(b.created_at).toLocaleString()}?`,
    });
    if (response !== 0) return { cancelled: true };
    const r = await library.undoFileWrite(id);
    send('lib:changed');
    return r;
  });
  ipcMain.handle('song:getEdit', (_e, id) => library.getSongEdit(id));
  ipcMain.handle('song:write', async (_e, id, info) => { const r = await library.writeSong(id, info); if (r.written) send('lib:changed'); return r; });
  ipcMain.handle('song:undo', async (_e, id) => { const r = await library.undoSongWrite(id); if (r.restored) send('lib:changed'); return r; });
  ipcMain.handle('album:setTrackOrder', (_e, id, ids) => library.setTrackOrder(id, ids));
  ipcMain.handle('album:resetTrackOrder', (_e, id) => library.resetTrackOrder(id));
  ipcMain.handle('album:searchCovers', async (_e, id, query) => {
    const a = library.albumBasic(id);
    return searchCovers(query?.artist ?? a.artist, query?.title ?? a.title);
  });
  ipcMain.handle('album:setCoverUrl', async (_e, id, url) => { await downloadCover(id, url); changed(); });
  ipcMain.handle('album:setCoverFile', async (_e, id) => {
    const r = await dialog.showOpenDialog(win, { title: 'Choose cover image', properties: ['openFile'], filters: [{ name: 'Images', extensions: IMAGE_TYPES }] });
    if (r.canceled || !r.filePaths[0]) return false;
    const p = await pickedPicture(r.filePaths[0]);
    if (!p) return false;
    await library.setCustomCover(id, p.data, p.ext);
    changed();
    return true;
  });
  ipcMain.handle('album:setLook', (_e, id, look) => { library.setAlbumLook(id, look); changed(); });
  ipcMain.handle('album:setBannerFile', async (_e, id) => {
    const r = await dialog.showOpenDialog(win, { title: 'Choose banner image', properties: ['openFile'], filters: [{ name: 'Images', extensions: IMAGE_TYPES }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const p = await pickedPicture(r.filePaths[0]);
    if (!p) return null;
    const { width, height } = nativeImage.createFromBuffer(p.data).getSize();
    await library.setAlbumBanner(id, p.data, p.ext);
    changed();
    return { width, height };
  });
  // Paste a picture from the clipboard as the cover or banner: a copied image (screenshot, "Copy image" in a
  // browser) or a copied image file from File Explorer.
  ipcMain.handle('album:pasteImage', async (_e, id, target) => {
    const { data, ext, width, height } = (await clipboardPicture()) || {};
    if (!data) return { error: 'There’s no picture on the clipboard. Copy an image first.' };
    if (target === 'banner') await library.setAlbumBanner(id, data, ext);
    else await library.setCustomCover(id, data, ext);
    changed();
    return { width, height };
  });
  ipcMain.handle('album:removeBanner', (_e, id) => { library.removeAlbumBanner(id); changed(); });
  ipcMain.handle('album:downloadMissingCovers', async () => {
    const missing = library.albumsMissingCovers();
    let found = 0;
    for (const [i, a] of missing.entries()) {
      send('covers:progress', { done: i, total: missing.length, title: a.title });
      try {
        const hit = (await searchCovers(a.artist, a.title)).find((r) => r.score >= 3);
        if (hit) { await downloadCover(a.id, hit.url); found++; }
      } catch (e) { console.warn('cover', a.title, e.message); }
    }
    send('covers:progress', { done: missing.length, total: missing.length });
    if (found) changed();
    return { found, total: missing.length, missing: library.albumsMissingCovers() };
  });

  // Playlists
  ipcMain.handle('pl:list', () => library.getPlaylists());
  ipcMain.handle('pl:create', (_e, name) => library.createPlaylist(name));
  ipcMain.handle('pl:rename', (_e, id, name) => library.renamePlaylist(id, name));
  ipcMain.handle('pl:delete', (_e, id) => library.deletePlaylist(id));
  ipcMain.handle('pl:tracks', (_e, id) => library.getPlaylistTracks(id));
  ipcMain.handle('pl:add', (_e, id, trackIds) => library.addToPlaylist(id, trackIds));
  ipcMain.handle('pl:remove', (_e, id, entryIds) => library.removeFromPlaylist(id, entryIds));
  ipcMain.handle('pl:reorder', (_e, id, entryIds) => library.reorderPlaylist(id, entryIds));

  // Duplicates & files
  ipcMain.handle('dup:find', () => library.findDuplicates());
  ipcMain.handle('dup:setHidden', (_e, id, hidden) => { library.setAlbumHidden(id, hidden); changed(); });
  ipcMain.handle('file:showTrack', (_e, trackId) => { const p = library.trackPath(trackId); if (p) shell.showItemInFolder(p); });
  ipcMain.handle('file:showAlbum', (_e, albumId) => { const p = library.albumPaths(albumId)[0]; if (p) shell.showItemInFolder(p); });
  ipcMain.handle('file:trashAlbum', async (_e, albumId) => {
    const paths = library.albumPaths(albumId);
    const a = library.albumBasic(albumId);
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning', buttons: ['Move to Recycle Bin', 'Cancel'], defaultId: 1, cancelId: 1,
      title: 'Remove album files',
      message: `Move “${a?.title}” (${paths.length} file${paths.length === 1 ? '' : 's'}) to the Recycle Bin?`,
      detail: `${path.dirname(paths[0] || '')}\n\nYou can restore them from the Recycle Bin.`,
    });
    if (response !== 0) return false;
    for (const p of paths) { try { await shell.trashItem(p); } catch (e) { console.warn(e.message); } }
    await library.scan(library.getSetting('musicFolder'));
    return true;
  });
  ipcMain.handle('file:trashTrack', async (_e, trackId) => {
    const p = library.trackPath(trackId);
    if (!p) return false;
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning', buttons: ['Move to Recycle Bin', 'Cancel'], defaultId: 1, cancelId: 1,
      title: 'Remove file', message: `Move “${path.basename(p)}” to the Recycle Bin?`, detail: `${p}\n\nYou can restore it from the Recycle Bin.`,
    });
    if (response !== 0) return false;
    await shell.trashItem(p);
    await library.scan(library.getSetting('musicFolder'));
    return true;
  });

  // Discord
  ipcMain.handle('discord:setEnabled', (_e, on) => { library.setSetting('discordEnabled', !!on); applyDiscordSetting(); return discord.status; });
  ipcMain.handle('discord:enabled', () => library.getSetting('discordEnabled', true));
  ipcMain.handle('discord:status', () => discord.status);
  ipcMain.handle('discord:update', async (_e, info) => {
    if (!discord.clientId) return;
    if (!info) return discord.update(null);
    const imageUrl = library.getSetting('discordArt', true) ? await discordArtFor(info.albumId) : null;
    discord.update({ ...info, imageUrl });
  });

  ipcMain.handle('settings:get', (_e, key, fallback) => library.getSetting(key, fallback));
  ipcMain.handle('settings:set', (_e, key, value) => library.setSetting(key, value));
  ipcMain.on('settings:setSync', (e, key, value) => {
    library.setSetting(key, value);
    library.save(true);
    e.returnValue = true;
  });

  ipcMain.handle('win:mini', (_e, on) => {
    if (!win) return;
    if (on && !normalBounds) {
      normalBounds = { bounds: win.getNormalBounds(), maximized: win.isMaximized() };
      if (win.isMaximized()) win.unmaximize();
      win.setMinimumSize(420, 140);
      win.setBounds({ ...win.getBounds(), width: 440, height: 148 });
      win.setAlwaysOnTop(true, 'floating');
      win.setTitleBarOverlay({ height: 32 });
    } else if (!on && normalBounds) {
      win.setAlwaysOnTop(false);
      win.setMinimumSize(760, 520);
      win.setBounds(normalBounds.bounds);
      if (normalBounds.maximized) win.maximize();
      win.setTitleBarOverlay({ height: 44 });
      normalBounds = null;
    }
  });
  ipcMain.handle('win:theme', (_e, light) => {
    win?.setTitleBarOverlay({ color: '#00000000', symbolColor: light ? '#333338' : '#d8d8de' });
  });

  // Artists (photos from Deezer, bios from Wikipedia)
  const artistDir = () => path.join(app.getPath('userData'), 'artists');
  const artistOut = (a) => a && ({
    name: a.name, has_image: !!a.image, image_v: a.image_v || 0, custom_image: !!a.custom_image, fans: a.fans,
    bio: a.bio, bio_url: a.bio_url, description: a.description, related: a.related ? JSON.parse(a.related) : [], fetched: !!a.fetched_at,
  });
  ipcMain.handle('artist:get', async (_e, name, opts) => {
    if (!name || name === 'Various Artists') return null;
    try { return artistOut(await fetchArtistInfo(library, artistDir(), name, opts)); } catch (e) { return { ...artistOut(library.getArtist(name)), error: e.message }; }
  });
  ipcMain.handle('artist:cached', (_e, name) => artistOut(library.getArtist(name)));
  ipcMain.handle('artist:images', () => library.listArtistImages());
  ipcMain.handle('artist:stats', (_e, name) => library.artistStats(name));
  ipcMain.handle('artist:searchImages', async (_e, query) => { try { return await deezerSearch(query, 15); } catch (e) { return { error: e.message }; } });
  ipcMain.handle('artist:setImageUrl', async (_e, name, url) => {
    const file = await downloadArtistImage(artistDir(), name, url);
    return artistOut(library.saveArtist(name, { image: file, image_v: Date.now(), custom_image: 1 }));
  });
  ipcMain.handle('artist:setImageFile', async (_e, name) => {
    const r = await dialog.showOpenDialog(win, { title: `Choose a photo for ${name}`, properties: ['openFile'], filters: [{ name: 'Images', extensions: IMAGE_TYPES }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const p = await pickedPicture(r.filePaths[0]);
    if (!p) return null;
    fs.mkdirSync(artistDir(), { recursive: true });
    const dest = path.join(artistDir(), `custom-${Date.now()}${p.ext}`);
    fs.writeFileSync(dest, p.data);
    return artistOut(library.saveArtist(name, { image: dest, image_v: Date.now(), custom_image: 1 }));
  });
  ipcMain.handle('artist:resetImage', async (_e, name) => {
    library.saveArtist(name, { custom_image: 0 });
    return artistOut(await fetchArtistInfo(library, artistDir(), name, { force: true }));
  });
  let artistBatch = null;
  ipcMain.handle('artist:fetchAll', (_e, opts = {}) => {
    if (artistBatch) return artistBatch;
    artistBatch = (async () => {
      const names = library.libraryArtists().filter((n) => opts.force || !library.getArtist(n)?.fetched_at);
      let found = 0;
      for (const [i, n] of names.entries()) {
        send('artists:progress', { done: i, total: names.length, name: n });
        try { const a = await fetchArtistInfo(library, artistDir(), n, { force: !!opts.force }); if (a?.image || a?.bio) found++; } catch {}
      }
      send('artists:progress', { done: names.length, total: names.length, found });
      artistBatch = null;
      return { total: names.length, found };
    })();
    return artistBatch;
  });

  // Lyrics
  ipcMain.handle('lyrics:get', (_e, id, opts) => {
    if (!isCd(id)) return getLyrics(library, id, opts);
    const song = cdSong(id);
    return song ? getLyrics(library, song, opts) : { status: 'none' };
  });
  ipcMain.handle('lyrics:search', async (_e, id) => {
    const t = isCd(id) ? cdSong(id) : library.get('SELECT title, artist, album, duration FROM tracks WHERE id=?', [id]);
    try { return t ? await searchLyrics(t) : []; } catch (e) { return { error: e.message }; }
  });
  ipcMain.handle('lyrics:set', (_e, id, r) => { const p = isCd(id) ? id : library.trackPath(id); if (p) saveLyrics(library, p, r); });

  // Audio CDs
  ipcMain.handle('cd:get', () => cd.view);
  ipcMain.handle('cd:eject', () => cd.drive?.eject() ?? false);
  ipcMain.handle('cd:lookup', async () => { const d = cd.drive?.disc; if (d) await lookUpCd(d); });
  ipcMain.handle('cd:matches', async () => {
    const d = cd.drive?.disc;
    if (d && !cd.matches.length) { try { cd.matches = await lookupDisc(d.id, d.toc); } catch (e) { return { error: e.message }; } }
    return cd.matches.map((m) => ({ id: m.id, title: m.title, artist: m.artist, year: m.year, country: m.country, current: m.id === cd.meta?.release }));
  });
  ipcMain.handle('cd:choose', async (_e, releaseId) => {
    const m = cd.matches.find((x) => x.id === releaseId);
    if (m && cd.view.disc) await useCdMatch(cd.view.disc.id, m);
  });

  // The CD shelf
  const shelfChanged = () => send('shelf:changed', shelfList());
  ipcMain.handle('shelf:list', () => shelfList());
  ipcMain.handle('shelf:addAlbums', (_e, ids) => { let n = 0; for (const id of ids) { try { if (addAlbumToShelf(id)) n++; } catch (e) { console.warn('shelf', e.message); } } shelfChanged(); return n; });
  ipcMain.handle('shelf:addDisc', () => (cd.view.disc ? shelveDisc(cd.view.disc.id, false) : null));
  ipcMain.handle('shelf:search', async (_e, q) => { try { return await searchShelf(q); } catch (e) { return { error: e.message }; } });
  ipcMain.handle('shelf:addFound', async (_e, f) => { try { const r = await addFoundToShelf(f); shelfChanged(); return r; } catch (e) { return { error: e.message }; } });
  ipcMain.handle('shelf:linkDisc', (_e, id, discId) => { shelf.linkDisc(id, discId); adoptDisc(shelf.get(id)); shelfChanged(); });

  // Changing a shelf CD's pictures
  const shelfItem = (id) => shelf.get(id) || null;
  ipcMain.handle('shelf:faceMode', (_e, id, mode) => {
    const item = shelfItem(id);
    if (!item || !['auto', 'cover', 'silver'].includes(mode)) return;
    const s = discStore(item);
    s.saveFace({ ...s.face(), mode });
    shelfDiscChanged(item);
  });
  ipcMain.handle('shelf:findFace', async (_e, id) => {
    const item = shelfItem(id);
    if (!item) return { found: false };
    try {
      const r = await shelfRelease(item);
      if (!r) return { found: false, unknown: true };
      const data = await scanFromArchive(r.release, r.disc, item.tracks.length);
      if (!data) return { found: false };
      const s = discStore(item);
      s.saveScan(data);
      s.saveFace({ ...s.face(), mode: 'auto', source: 'archive', triedAt: Date.now() });
      shelfDiscChanged(item);
      return { found: true };
    } catch (e) { return { error: e.message }; }
  });
  ipcMain.handle('shelf:saveFace', (_e, id, bytes) => {
    const item = shelfItem(id);
    if (!item || !bytes?.byteLength) return;
    const s = discStore(item);
    s.saveScan(Buffer.from(bytes));
    s.saveFace({ ...s.face(), mode: 'auto', source: 'own' });
    shelfDiscChanged(item);
  });
  ipcMain.handle('shelf:removeFace', (_e, id) => {
    const item = shelfItem(id);
    if (!item) return;
    const s = discStore(item);
    s.removeScan();
    s.saveFace({ mode: 'auto' });
    shelfDiscChanged(item);
  });
  ipcMain.handle('shelf:coverSearch', async (_e, q) => { try { return await searchCovers('', String(q || '')); } catch (e) { return { error: e.message }; } });
  ipcMain.handle('shelf:setCover', async (_e, id, how) => {
    const item = shelfItem(id);
    if (!item) return null;
    let img;
    try {
      if (how?.url) {
        if (!/^https:\/\/[\w.-]+\.mzstatic\.com\//.test(how.url)) return null;
        img = await webImage(how.url);
      } else if (how?.from === 'clipboard') {
        const p = await clipboardPicture();
        if (!p) return { error: 'There’s no picture on the clipboard. Copy an image first.' };
        img = nativeImage.createFromBuffer(p.data);
      } else {
        const r = await dialog.showOpenDialog(win, { title: `Choose a cover for ${item.title}`, properties: ['openFile'], filters: [{ name: 'Images', extensions: IMAGE_TYPES }] });
        if (r.canceled || !r.filePaths[0]) return null;
        img = nativeImage.createFromBuffer((await readPicture(r.filePaths[0])).data);
      }
    } catch (e) { return { error: e.message.startsWith('Couldn’t') ? e.message : 'Couldn’t get that picture. Check your internet connection and try again.' }; }
    if (!img || img.isEmpty()) return { error: 'Couldn’t open that picture. Try a JPG or PNG.' };
    // Keep the cover it had, for going back.
    const cur = shelf.cover(id), orig = shelfFile(id, '.orig.jpg');
    if (!item.coverOwn && cur) fs.copyFileSync(cur, orig);
    setShelfCover(id, img);
    item.coverOwn = true;
    shelf.save();
    if (pushCover(item) && cd.view.disc && discsOf(item).includes(cd.view.disc.id) && cd.meta) { setCdMeta(cd.view.disc.id, cd.meta); sendCd(); }
    shelfChanged();
    return { ok: true };
  });
  ipcMain.handle('shelf:resetCover', (_e, id) => {
    const item = shelfItem(id);
    if (!item?.coverOwn) return;
    item.coverOwn = false;
    item.coverFrom = null;
    const orig = shelfFile(id, '.orig.jpg');
    if (fs.existsSync(orig)) { setShelfCover(id, nativeImage.createFromBuffer(fs.readFileSync(orig))); fs.rmSync(orig, { force: true }); }
    for (const d of discsOf(item)) {
      const o = cd.info?.file(d, '.orig.jpg');
      if (o && fs.existsSync(o)) { fs.renameSync(o, cd.info.file(d, '.jpg')); if (cd.view.disc?.id === d && cd.meta) { setCdMeta(d, cd.meta); sendCd(); } }
    }
    shelf.save();
    syncShelfCovers(); // a CD from your library takes its cover again
    shelfChanged();
  });
  ipcMain.handle('shelf:edit', (_e, id, info) => { shelf.edit(id, info); shelfChanged(); });
  ipcMain.handle('shelf:remove', (_e, id) => { shelf.remove(id); shelfChanged(); });

  // What the spinning disc looks like
  ipcMain.handle('cd:faceMode', (_e, mode) => {
    const id = cd.view.disc?.id;
    if (!id || !['auto', 'cover', 'silver'].includes(mode)) return;
    cd.info.saveFace(id, { ...cd.info.face(id), mode });
    setCdFace(id); sendCd();
  });
  ipcMain.handle('cd:findFace', async () => {
    const id = cd.view.disc?.id;
    if (!id) return { found: false };
    try {
      return { found: await findCdScan(id, cd.meta, true), unknown: !cd.meta?.release };
    } catch (e) { return { error: e.message }; }
  });
  // Your own picture: returned to the page so you can line it up, then saved with cd:saveFace.
  ipcMain.handle('cd:pickFace', async (_e, from) => {
    let img;
    if (from === 'clipboard') {
      const p = await clipboardPicture();
      if (!p) return { error: 'There’s no picture on the clipboard. Copy an image first.' };
      img = nativeImage.createFromBuffer(p.data);
    } else {
      const r = await dialog.showOpenDialog(win, { title: 'Choose a picture of the disc', properties: ['openFile'], filters: [{ name: 'Images', extensions: IMAGE_TYPES }] });
      if (r.canceled || !r.filePaths[0]) return null;
      try { img = nativeImage.createFromBuffer((await readPicture(r.filePaths[0])).data); } catch (e) { return { error: e.message }; }
    }
    if (img.isEmpty()) return { error: 'Couldn’t open that picture. Try a JPG or PNG.' };
    const { width, height } = img.getSize();
    if (Math.max(width, height) > 2000) img = img.resize(width > height ? { width: 2000, quality: 'best' } : { height: 2000, quality: 'best' });
    return { id: cd.view.disc?.id, url: `data:image/jpeg;base64,${img.toJPEG(92).toString('base64')}`, ...img.getSize(), circle: cutDisc(img) };
  });
  ipcMain.handle('cd:saveFace', (_e, id, bytes) => {
    if (!cd.info || typeof id !== 'string' || !bytes?.byteLength) return;
    cd.info.saveScan(id, Buffer.from(bytes));
    cd.info.saveFace(id, { ...cd.info.face(id), mode: 'auto', source: 'own' });
    setCdFace(id); sendCd();
  });
  ipcMain.handle('cd:removeFace', () => {
    const id = cd.view.disc?.id;
    if (!id) return;
    cd.info.removeScan(id);
    cd.info.saveFace(id, { mode: 'auto' });
    setCdFace(id); sendCd();
    findCdScanQuietly(id, cd.meta);
  });

  // Global hotkeys
  const hotkeyState = () => ({ ...hotkeyConfig(), defaults: HOTKEY_DEFAULTS, failed: hotkeyFailed });
  ipcMain.handle('hotkeys:get', () => hotkeyState());
  ipcMain.handle('hotkeys:set', (_e, s) => {
    const cur = library.getSetting('hotkeys', null) || {};
    library.setSetting('hotkeys', { enabled: 'enabled' in s ? !!s.enabled : cur.enabled !== false, keys: { ...(cur.keys || {}), ...(s.keys || {}) } });
    registerHotkeys();
    return hotkeyState();
  });
  ipcMain.handle('hotkeys:reset', () => { library.setSetting('hotkeys', { enabled: hotkeyConfig().enabled, keys: {} }); registerHotkeys(); return hotkeyState(); });
  // While you're recording a new combination, pause the hotkeys so pressing an existing one doesn't fire it.
  ipcMain.handle('hotkeys:pause', (_e, paused) => { if (paused) globalShortcut.unregisterAll(); else registerHotkeys(); });

  // Tag fixer (MusicBrainz)
  ipcMain.handle('tagfix:search', async (_e, albumId, query) => {
    const a = library.albumBasic(albumId);
    try { return await searchReleases(query?.artist ?? a.artist, query?.album ?? a.title); } catch (e) { return { error: e.message }; }
  });
  ipcMain.handle('tagfix:release', async (_e, id) => { try { return await getRelease(id); } catch (e) { return { error: e.message }; } });
  ipcMain.handle('tagfix:needing', () => library.albumsNeedingTags());
  ipcMain.handle('tagfix:apply', async (_e, albumId, plan, summary) => {
    const { response } = await dialog.showMessageBox(win, {
      type: 'question', buttons: ['Write to files', 'Cancel'], defaultId: 0, cancelId: 1,
      title: 'Fix tags', message: `Write these fixes into ${plan.tracks.length} music file${plan.tracks.length === 1 ? '' : 's'}?`,
      detail: `${(summary || []).map((l) => `•  ${l}`).join('\n')}\n\nThe current tags are backed up first. You can undo this from Edit album → Undo file change.`,
    });
    if (response !== 0) return { cancelled: true };
    if (plan.coverUrl) {
      try {
        const res = await net.fetch(plan.coverUrl, { headers: { 'User-Agent': 'Jewl/1.0 (desktop music player)' } });
        if (res.ok) plan.cover = { data: Buffer.from(await res.arrayBuffer()), ext: /png/.test(res.headers.get('content-type') || '') ? '.png' : '.jpg' };
      } catch {}
    }
    const r = await library.applyTagFix(albumId, plan);
    send('lib:changed');
    return r;
  });

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(), data: app.getPath('userData'), exe: app.isPackaged ? launchPath() : null, platform: process.platform,
    electron: process.versions.electron, folder: library.getSetting('musicFolder'),
  }));
  ipcMain.handle('app:openPath', (_e, p) => shell.openPath(p));

  // Tray & start-with-Windows
  ipcMain.on('tray:update', (_e, info) => { Object.assign(nowPlaying, info); updateTray(); });
  ipcMain.handle('app:getBackground', () => ({ ...loginSettings(), closeToTray: library.getSetting('closeToTray', true) !== false }));
  ipcMain.handle('app:setBackground', (_e, s) => {
    if ('closeToTray' in s) library.setSetting('closeToTray', !!s.closeToTray);
    if ('openAtLogin' in s) library.setSetting('openAtLogin', !!s.openAtLogin);
    if ('startHidden' in s) library.setSetting('loginHidden', !!s.startHidden);
    applyLoginSettings();
    return { ...loginSettings(), closeToTray: library.getSetting('closeToTray', true) !== false };
  });
}

// Launching Jewl again shows the window; `Jewl.exe --quit` fully exits the running copy (used before rebuilding).
app.on('second-instance', (_e, argv) => {
  if (argv.includes('--quit')) { quitting = true; app.quit(); } else showWindow();
});

app.whenReady().then(async () => {
  library = new Library(app.getPath('userData'));
  await library.init();
  shelf = new Shelf(app.getPath('userData'));
  registerShortcuts();
  library.onChange = () => { send('lib:changed'); syncShelfCovers(); };
  library.onProgress = (p) => send('lib:progress', p);
  discord.onStatus = (s) => send('discord:status', s);
  applyDiscordSetting();
  registerProtocol();
  registerIpc();
  createWindow();
  createTray();
  applyLoginSettings();
  registerHotkeys();
  startCd();

  // Dev/testing convenience: MUSIC_PLAYER_FOLDER pre-selects a folder on first run.
  if (!library.getSetting('musicFolder') && process.env.MUSIC_PLAYER_FOLDER) {
    library.setSetting('musicFolder', process.env.MUSIC_PLAYER_FOLDER);
  }
  const folder = library.getSetting('musicFolder');
  if (folder) {
    library.watchFolder(folder);
    // Quick incremental scan on startup to catch changes made while the app was closed.
    win.webContents.once('did-finish-load', () => setTimeout(() => library.scan(folder), 1500));
  }
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('before-quit', () => { quitting = true; cd.drive?.stop(); library?.save(true); library?.watcher?.close(); discord.disconnect(); });
app.on('window-all-closed', () => app.quit());
