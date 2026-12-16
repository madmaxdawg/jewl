import { app, BrowserWindow, ipcMain, dialog, protocol, net, shell, Tray, Menu, nativeImage, globalShortcut, session, clipboard, Notification } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import os from 'node:os';
import ffmpegStatic from 'ffmpeg-static';
import { Library, NATIVE_CODECS } from './library.js';
import { DiscordPresence } from './discord.js';
import { getLyrics, searchLyrics, saveLyrics } from './lyrics.js';
import { fetchArtistInfo, deezerSearch, downloadArtistImage } from './artist-info.js';
import { searchReleases, getRelease } from './musicbrainz.js';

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
    const a = library.albumBasic(albumId);
    const hit = a && (await searchCovers(a.artist, a.title)).find((r) => r.score >= 3);
    if (hit) url = hit.url.replace('1200x1200bb', '512x512bb');
  } catch {}
  discordArt.set(albumId, url);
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
    const size = Math.min(1200, parseInt(url.searchParams.get('s') || '0', 10) || 0);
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
      const p = library.albumCover(id);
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
  const changed = () => send('lib:changed');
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
    const r = await dialog.showOpenDialog(win, { title: 'Choose cover image', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
    if (r.canceled || !r.filePaths[0]) return false;
    const ext = path.extname(r.filePaths[0]).toLowerCase().replace('.jpeg', '.jpg');
    await library.setCustomCover(id, fs.readFileSync(r.filePaths[0]), ext);
    changed();
    return true;
  });
  ipcMain.handle('album:setLook', (_e, id, look) => { library.setAlbumLook(id, look); changed(); });
  ipcMain.handle('album:setBannerFile', async (_e, id) => {
    const r = await dialog.showOpenDialog(win, { title: 'Choose banner image', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const file = r.filePaths[0];
    const ext = path.extname(file).toLowerCase().replace('.jpeg', '.jpg');
    const { width, height } = nativeImage.createFromPath(file).getSize();
    await library.setAlbumBanner(id, fs.readFileSync(file), ext);
    changed();
    return { width, height };
  });
  // Paste a picture from the clipboard as the cover or banner: a copied image (screenshot, "Copy image" in a
  // browser) or a copied image file from File Explorer.
  ipcMain.handle('album:pasteImage', async (_e, id, target) => {
    // Electron 45's clipboard works like the web one: a list of items, each with MIME types.
    let data = null, ext = '.jpg', width = 0, height = 0;
    for (const item of await clipboard.read()) {
      const imgType = item.types.find((t) => /^image\/(png|jpeg|jpg|bmp|gif|webp)$/.test(t));
      if (imgType) {
        const img = nativeImage.createFromBuffer(Buffer.from(await (await item.getType(imgType)).arrayBuffer()));
        if (img.isEmpty()) continue;
        ({ width, height } = img.getSize());
        data = img.toJPEG(92);
        break;
      }
      if (item.types.includes('text/uri-list')) {
        const uri = (await (await item.getType('text/uri-list')).text()).split(/\r?\n/).find((l) => l.startsWith('file:'));
        const file = uri && fileURLToPath(uri);
        if (!file || !/\.(jpe?g|png|webp)$/i.test(file) || !fs.existsSync(file)) continue;
        data = fs.readFileSync(file);
        ext = path.extname(file).toLowerCase().replace('.jpeg', '.jpg');
        ({ width, height } = nativeImage.createFromPath(file).getSize());
        break;
      }
    }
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
    const r = await dialog.showOpenDialog(win, { title: `Choose a photo for ${name}`, properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    fs.mkdirSync(artistDir(), { recursive: true });
    const dest = path.join(artistDir(), `custom-${Date.now()}${path.extname(r.filePaths[0]).toLowerCase()}`);
    fs.copyFileSync(r.filePaths[0], dest);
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
  ipcMain.handle('lyrics:get', (_e, id, opts) => getLyrics(library, id, opts));
  ipcMain.handle('lyrics:search', async (_e, id) => {
    const t = library.get('SELECT title, artist, album, duration FROM tracks WHERE id=?', [id]);
    try { return t ? await searchLyrics(t) : []; } catch (e) { return { error: e.message }; }
  });
  ipcMain.handle('lyrics:set', (_e, id, r) => { const p = library.trackPath(id); if (p) saveLyrics(library, p, r); });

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
  registerShortcuts();
  library.onChange = () => send('lib:changed');
  library.onProgress = (p) => send('lib:progress', p);
  discord.onStatus = (s) => send('discord:status', s);
  applyDiscordSetting();
  registerProtocol();
  registerIpc();
  createWindow();
  createTray();
  applyLoginSettings();
  registerHotkeys();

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
app.on('before-quit', () => { quitting = true; library?.save(true); library?.watcher?.close(); discord.disconnect(); });
app.on('window-all-closed', () => app.quit());
