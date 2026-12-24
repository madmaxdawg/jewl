import { Engine } from './engine.js';
import { initEq } from './eq.js';
import { initCd } from './cd.js';
import { initShelf } from './shelf.js';

// Words that depend on the computer Jewl runs on (Windows or Linux).
const IS_WIN = window.api.platform === 'win32';
const OS = {
  fileManager: IS_WIN ? 'File Explorer' : 'file manager',
  startWith: IS_WIN ? 'Start Jewl with Windows' : 'Start Jewl when you log in',
  startHint: IS_WIN ? 'Starting with Windows' : 'Starting when you log in',
  everywhere: IS_WIN ? 'everywhere in Windows' : 'everywhere on your computer',
};
if (!IS_WIN) {
  document.querySelector('#folder-open')?.setAttribute('title', `Show in ${OS.fileManager}`);
  const login = document.querySelector('#bg-login-text');
  if (login) login.textContent = 'Start Jewl when I log in';
  const hk = document.querySelector('#hk-hint');
  if (hk) hk.innerHTML = hk.innerHTML.replace('everywhere in Windows', OS.everywhere);
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------
const P = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const I = {
  play: P('M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z'),
  pause: P('M6.5 5h3.5a.5.5 0 0 1 .5.5v13a.5.5 0 0 1-.5.5H6.5a.5.5 0 0 1-.5-.5v-13a.5.5 0 0 1 .5-.5Zm7.5 0h3.5a.5.5 0 0 1 .5.5v13a.5.5 0 0 1-.5.5H14a.5.5 0 0 1-.5-.5v-13A.5.5 0 0 1 14 5Z'),
  next: P('M16 6h2v12h-2zM6 18l8.5-6L6 6z'),
  prev: P('M6 6h2v12H6zm3.5 6 8.5 6V6z'),
  shuffle: P('M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41ZM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5Zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13Z'),
  repeat: P('M7 7h10v3l4-4-4-4v3H5v6h2V7Zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4Z'),
  heart: P('M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z'),
  heartO: P('M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3Zm-4.4 15.55-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05Z'),
  gear: P('M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58ZM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2Z'),
  queue: P('M15 6H3v2h12V6zm0 4H3v2h12v-2zM3 16h8v-2H3v2zM17 6v8.18c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V8h3V6h-5z'),
  mini: P('M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z'),
  expand: P('M21 11V3h-8l3.29 3.29-10 10L3 13v8h8l-3.29-3.29 10-10z'),
  volUp: P('M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z'),
  volDown: P('M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z'),
  volOff: P('M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z'),
  close: P('M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z'),
  back: P('M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z'),
  more: P('M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'),
  note: P('M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z'),
  disc: P('M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 14.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2z'),
  playNext: P('M3 10h11v2H3zm0-4h11v2H3zm0 8h7v2H3zm13-1v8l6-4z'),
  addQueue: P('M14 10H3v2h11v-2zm0-4H3v2h11V6zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zM3 16h7v-2H3v2z'),
  person: P('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'),
  drag: P('M9 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'),
  edit: P('M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z'),
  trash: P('M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z'),
  playlist: P('M14 10H2v2h12v-2zm0-4H2v2h12V6zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zM2 16h8v-2H2v2z'),
  folder: P('M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z'),
  eyeOff: P('M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2z'),
  eye: P('M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
  wave: P('M7 18h2V6H7v12zm4 4h2V2h-2v20zm-8-8h2v-4H3v4zm12 4h2V6h-2v12zm4-8v4h2v-4h-2z'),
  plus: P('M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z'),
  history: P('M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.95 8.95 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z'),
  chevronUp: P('M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z'),
  mic: P('M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z'),
  eq: P('M10 20h4V4h-4v16zm-6 0h4v-8H4v8zM16 9v11h4V9h-4z'),
  sparkle: P('M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z'),
  dice: P('M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM7.5 18a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm0-9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4.5 4.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4.5 4.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm0-9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z'),
  speaker: P('M17 2H7c-1.1 0-2 .9-2 2v16c0 1.1.9 1.99 2 1.99L17 22c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-5 2c1.1 0 2 .9 2 2s-.9 2-2 2a2 2 0 1 1 0-4zm0 16c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
  wrench: P('M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z'),
  chevronLeft: P('M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z'),
  chevronRight: P('M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z'),
  keyboard: P('M20 5H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z'),
  check: P('M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z'),
  chevronDown: P('M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z'),
  fullscreen: P('M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z'),
  fullscreenExit: P('M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z'),
  album: P('M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 14.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2z'),
};
const EQ = '<span class="eq"><i></i><i></i><i></i></span>';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => {
  if (!isFinite(s) || s < 0) s = 0;
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
const fmtLong = (s) => {
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h} hr ${m} min` : `${m} min`;
};
// size: width in px of the cached thumbnail to use (96 for lists, 300 for grids, 600 for headers, 0 = full image)
const coverUrl = (albumOrId, size = 300) => {
  const a = typeof albumOrId === 'string' ? state.albumById.get(albumOrId) : albumOrId;
  return a && a.has_cover ? `media://cover/${a.id}?v=${a.cover_v}${size ? `&s=${size}` : ''}` : null;
};
const artHtml = (album, lazy = true) => {
  const u = coverUrl(album);
  return u ? `<img src="${u}" ${lazy ? 'loading="lazy"' : ''} decoding="async" alt="">` : `<div class="noart">${I.note}</div>`;
};
const sortKey = (s) => (s || '').toLowerCase().replace(/^the\s+/, '');
function quality(o) {
  if (!o || !o.codec) return null;
  if (o.lossless) {
    const bits = o.bits || 16, sr = o.sample_rate || 44100;
    return { text: `${o.codec} ${bits}/${+(sr / 1000).toFixed(1)}`, cls: bits > 16 || sr > 48000 ? 'hires' : 'lossless' };
  }
  return { text: `${o.codec}${o.bitrate ? ' ' + Math.round(o.bitrate / 1000) : ''}`, cls: '' };
}
const badgeHtml = (o) => { const q = quality(o); return q ? `<span class="badge ${q.cls}">${esc(q.text)}</span>` : ''; };
function shuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2400);
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const state = {
  albums: [], albumById: new Map(),
  view: 'albums', prevView: 'albums',
  detailAlbum: null, detailTracks: [],
  artist: null,
  search: '', sort: 'artist', favOnly: false,
  queue: [], original: [], index: -1,
  shuffle: false, repeat: 'off',
  volume: 0.8, muted: false,
  theme: 'dark', tint: true,
  folder: null, scanning: false,
  resuming: false, errorStreak: 0,
};
const engine = new Engine();
const current = () => state.queue[state.index] || null;
window.__mp = { engine, state }; // handy for debugging from DevTools

// ---------------------------------------------------------------------------
// Library loading & album views
// ---------------------------------------------------------------------------
async function loadAlbums() {
  state.albums = await api.getAlbums();
  state.albumById = new Map(state.albums.map((a) => [a.id, a]));
  cdUI.registerAlbum(); // the CD in the drive isn't part of the library
}

function filteredAlbums() {
  const words = state.search.toLowerCase().split(/\s+/).filter(Boolean);
  let list = state.albums.filter((a) => {
    if (state.favOnly && !a.favorite) return false;
    if (!words.length) return true;
    const hay = `${a.title} ${a.artist}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  const by = {
    artist: (a, b) => sortKey(a.artist).localeCompare(sortKey(b.artist)) || (a.year || 0) - (b.year || 0) || sortKey(a.title).localeCompare(sortKey(b.title)),
    title: (a, b) => sortKey(a.title).localeCompare(sortKey(b.title)),
    year: (a, b) => (b.year || 0) - (a.year || 0) || sortKey(a.artist).localeCompare(sortKey(b.artist)),
    added: (a, b) => (b.added_at || 0) - (a.added_at || 0),
    plays: (a, b) => (b.play_count || 0) - (a.play_count || 0) || (b.last_played || 0) - (a.last_played || 0),
  }[state.sort];
  return list.sort(by);
}

function albumTile(a) {
  const cur = current();
  const playing = cur && cur.album_id === a.id;
  return `<div class="album${playing ? ' playing' : ''}" data-id="${a.id}">
    <div class="art">${artHtml(a)}
      ${a.favorite ? `<span class="fav-mark">${I.heart}</span>` : ''}
      ${playing ? `<span class="now-mark">${EQ}</span>` : ''}
      <button class="play-ov" title="Play">${I.play}</button>
    </div>
    <div class="meta"><div class="t" title="${esc(a.title)}">${esc(a.title)}</div><div class="a">${esc(a.artist)}${a.year ? ' · ' + a.year : ''}</div></div>
  </div>`;
}

// Release type is worked out by the library (your choice → release-type tag → title → folder name → length).
const releaseKind = (a) => a.kind || (/\bEP\b/i.test(a.title) ? 'ep' : a.track_count <= 3 ? 'single' : 'album');
const isSingle = (a) => releaseKind(a) !== 'album';
const KIND_LABEL = { album: 'Album', ep: 'EP', single: 'Single' };
const kindOf = (a) => KIND_LABEL[releaseKind(a)];
function kindReason(a) {
  const n = a.track_count, m = Math.round((a.duration || 0) / 60);
  return {
    manual: 'set by you',
    tag: 'from the files’ release-type tag',
    title: '“EP”/“Single” is in the title',
    folder: 'from the folder name',
    length: `${n} song${n === 1 ? '' : 's'}, ${m} min`,
  }[a.kind_source] || '';
}
function kindMenu(id, x, y) {
  const a = state.albumById.get(id);
  const pick = async (k) => { await api.setAlbumKind(id, k); toast(k ? `Marked as ${KIND_LABEL[k]}` : 'Release type is detected automatically again'); };
  showMenu(x, y, [
    { icon: !a.custom_kind ? I.check : '', label: `Detect automatically${!a.custom_kind ? ` (${kindOf(a)})` : ''}`, fn: () => pick(null) },
    '-',
    ...['album', 'ep', 'single'].map((k) => ({ icon: a.custom_kind === k ? I.check : '', label: KIND_LABEL[k], fn: () => pick(k) })),
  ]);
}
state.kinds = new Set(); // Singles / EPs toggles on the Albums page

function renderAlbums() {
  const k = state.kinds;
  // Toggles on → only those release types. Toggles off → albums (or everything while searching / showing favorites).
  const list = filteredAlbums().filter((a) => (k.size ? k.has(releaseKind(a)) : state.search || state.favOnly || releaseKind(a) === 'album'));
  renderAlbumGrid(list);
  const what = k.size === 2 ? 'Singles & EPs' : k.has('single') ? 'Singles' : k.has('ep') ? 'EPs' : null;
  $('#albums-title').textContent = what ? (state.favOnly ? `Favorite ${what.toLowerCase()}` : what)
    : state.favOnly ? 'Favorites' : state.search ? 'Results' : 'All albums';
  const noun = k.size === 1 ? (k.has('ep') ? 'EP' : 'single') : k.size || state.search || state.favOnly ? 'release' : 'album';
  $('#albums-count').textContent = list.length ? `${list.length} ${noun}${list.length === 1 ? '' : 's'}` : '';
  updateChips();
  const empty = $('#empty-msg');
  if (!list.length) {
    empty.classList.remove('hidden');
    empty.innerHTML = state.albums.length
      ? (state.search ? 'Nothing matches your search.'
        : state.favOnly ? 'No favorites yet.<br>Click the heart on an album to add it here.'
        : state.kinds.size ? `No ${k.size === 2 ? 'singles or EPs' : k.has('ep') ? 'EPs' : 'singles'} in your library.`
        : 'No full albums here yet.<br>Turn on <b>Singles</b> or <b>EPs</b> above to see your other releases.')
      : state.scanning ? 'Scanning your music folder…<br>Albums will appear when the scan finishes.' : 'No music found in your folder yet.';
  } else empty.classList.add('hidden');
  renderRecent();
  updatePlayingMarks();
}

function renderRecent() {
  const recent = state.albums.filter((a) => a.last_played).sort((a, b) => b.last_played - a.last_played).slice(0, 14);
  const show = state.showRecent && recent.length && !state.search && !state.favOnly && !state.kinds.size;
  if (show) $('#recent-row').innerHTML = recent.map(albumTile).join('');
  $('#recent-section').classList.toggle('open', !!show);
  $('#recent-toggle').classList.toggle('on', !!state.showRecent);
}
function setShowRecent(on) {
  state.showRecent = on;
  api.setSetting('showRecent', on);
  if (on && !state.albums.some((a) => a.last_played)) toast('Nothing played yet. Albums you play will show up here.');
  if (on) $('#view-albums').scrollTo({ top: 0, behavior: 'smooth' });
  renderRecent();
}
$('#recent-toggle').onclick = () => setShowRecent(!state.showRecent);
$('#recent-close').onclick = () => setShowRecent(false);

// ---------- Grouping into sections & A–Z jump ----------
const letterOf = (s) => {
  const c = sortKey(s).normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
};
const byNumDesc = (x, y) => (+y || 0) - (+x || 0);
const GROUPS = {
  letter: { key: (a) => letterOf(a.artist), label: (k) => k, order: (x, y) => (x === '#' ? 1 : y === '#' ? -1 : x.localeCompare(y)) },
  artist: { key: (a) => a.artist, label: (k) => k, order: (x, y) => sortKey(x).localeCompare(sortKey(y)) },
  decade: { key: (a) => (a.year ? String(Math.floor(a.year / 10) * 10) : ''), label: (k) => (k ? `${k}s` : 'Unknown year'), order: byNumDesc },
  year: { key: (a) => (a.year ? String(a.year) : ''), label: (k) => k || 'Unknown year', order: byNumDesc },
  added: {
    key: (a) => { const d = new Date(a.added_at || 0); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; },
    label: (k) => new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(+k.slice(0, 4), +k.slice(5) - 1, 1)),
    order: (x, y) => y.localeCompare(x),
  },
};
state.group = 'none';
// Which field the A–Z strip jumps by (or null when the order isn't alphabetical).
function azField() {
  if (state.group === 'letter' || state.group === 'artist') return 'artist';
  if (state.group !== 'none') return null;
  return state.sort === 'artist' ? 'artist' : state.sort === 'title' ? 'title' : null;
}
function renderAlbumGrid(list) {
  const grid = $('#album-grid');
  const g = GROUPS[state.group];
  grid.classList.toggle('grouped', !!g && list.length > 0);
  if (!g) {
    grid.innerHTML = list.map(albumTile).join('');
  } else {
    const groups = new Map();
    for (const a of list) {
      const k = g.key(a);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(a);
    }
    grid.innerHTML = [...groups.keys()].sort(g.order).map((k) => {
      const items = groups.get(k);
      const isArtist = state.group === 'artist';
      return `<section class="group" data-group="${esc(k)}">
        <h3 class="group-head${isArtist ? ' artist-head' : ''}" ${isArtist ? `data-artist="${esc(k)}" title="Go to artist"` : ''}><span>${esc(g.label(k))}</span><span class="n">${items.length}</span></h3>
        <div class="album-grid">${items.map(albumTile).join('')}</div></section>`;
    }).join('');
  }
  // Tag each tile with its jump letter, then build the A–Z strip.
  const field = azField();
  if (field) for (const el of grid.querySelectorAll('.album')) { const a = state.albumById.get(el.dataset.id); if (a) el.dataset.l = letterOf(a[field]); }
  renderAZ(field && list.length > 12 ? new Set([...grid.querySelectorAll('.album')].map((el) => el.dataset.l)) : null);
}
const AZ = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
function renderAZ(available) {
  const strip = $('#az-strip');
  const show = !!available && state.view === 'albums';
  strip.classList.toggle('hidden', !show);
  $('#view-albums').classList.toggle('with-az', show);
  if (!show) return;
  strip.innerHTML = AZ.map((l) => `<button data-l="${l}" class="${available.has(l) ? '' : 'off'}" title="${available.has(l) ? `Jump to ${l}` : `Nothing under ${l}`}">${l}</button>`).join('');
  updateAZCurrent();
}
$('#az-strip').onclick = (e) => {
  const b = e.target.closest('button[data-l]');
  if (!b) return;
  const view = $('#view-albums');
  const tile = $(`#album-grid .album[data-l="${CSS.escape(b.dataset.l)}"]`);
  if (!tile) return;
  // In grouped views, land on the section heading if this is the section's first tile.
  const group = tile.closest('.group');
  const target = group && group.querySelector('.album') === tile ? group : tile;
  const offset = target.getBoundingClientRect().top - view.getBoundingClientRect().top - (target === tile ? 16 : 0);
  view.scrollTo({ top: view.scrollTop + offset, behavior: 'smooth' });
};
function updateAZCurrent() {
  const strip = $('#az-strip');
  if (strip.classList.contains('hidden')) return;
  const top = $('#view-albums').getBoundingClientRect().top + 60;
  const first = [...document.querySelectorAll('#album-grid .album[data-l]')].find((el) => el.getBoundingClientRect().bottom > top);
  strip.querySelectorAll('button').forEach((b) => b.classList.toggle('cur', !!first && b.dataset.l === first.dataset.l));
}
let azRaf = 0;
$('#view-albums').addEventListener('scroll', () => { cancelAnimationFrame(azRaf); azRaf = requestAnimationFrame(updateAZCurrent); });
$('#album-grid').addEventListener('click', (e) => { const h = e.target.closest('.artist-head'); if (h) goArtist(h.dataset.artist); });
$('#group').onchange = (e) => { state.group = e.target.value; api.setSetting('group', state.group); $('#view-albums').scrollTop = 0; renderAlbums(); };

function updateChips() {
  for (const c of document.querySelectorAll('#filterbar .chip[data-kind]')) {
    const kind = c.dataset.kind;
    c.classList.toggle('on', state.kinds.has(kind));
    c.querySelector('.ck').innerHTML = I.check;
    const n = state.albums.filter((a) => releaseKind(a) === kind).length;
    c.querySelector('.n').textContent = n ? n : '';
  }
}
$('#filterbar').onclick = (e) => {
  const c = e.target.closest('.chip[data-kind]');
  if (!c) return;
  const kind = c.dataset.kind;
  if (state.kinds.has(kind)) state.kinds.delete(kind); else state.kinds.add(kind);
  api.setSetting('releaseKinds', [...state.kinds]);
  $('#view-albums').scrollTop = 0;
  renderAlbums();
};

function artistsList() {
  const map = new Map();
  for (const a of state.albums) {
    if (state.favOnly && !a.favorite) continue;
    if (!map.has(a.artist)) map.set(a.artist, []);
    map.get(a.artist).push(a);
  }
  const words = state.search.toLowerCase().split(/\s+/).filter(Boolean);
  return [...map.entries()]
    .filter(([name, albums]) => !words.length || words.every((w) => name.toLowerCase().includes(w) || albums.some((al) => al.title.toLowerCase().includes(w))))
    .sort((a, b) => sortKey(a[0]).localeCompare(sortKey(b[0])));
}

function renderArtists() {
  const list = artistsList();
  if (!state.artist || !list.some(([n]) => n === state.artist)) state.artist = list[0]?.[0] || null;
  $('#artist-list').innerHTML = list.map(([name, albums]) => {
    const photo = artistPhotoUrl(name, 96) || coverUrl(albums.find((a) => a.has_cover), 96);
    return `<div class="artist-item${name === state.artist ? ' active' : ''}" data-artist="${esc(name)}" title="${esc(name)}">
      <div class="av">${photo ? `<img src="${photo}" loading="lazy" alt="">` : `<div class="noart">${I.person}</div>`}</div>
      <div class="nm">${esc(name)}</div><div class="n">${albums.length}</div></div>`;
  }).join('') || '<div class="empty">No artists</div>';
  renderArtistAlbums(list);
}

// ---------- Artist page ----------
state.artistImages = new Map(); // artist key -> image version
const artistKeyOf = (n) => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ');
const artistPhotoUrl = (name, size = 300) => {
  const v = state.artistImages.get(artistKeyOf(name));
  return v ? `media://artist/${encodeURIComponent(name)}?v=${v}${size ? `&s=${size}` : ''}` : null;
};
async function loadArtistImages() {
  state.artistImages = new Map((await api.getArtistImages()).map((r) => [r.key, r.image_v || 1]));
}
let artistTok = 0;
async function renderArtistAlbums(list = artistsList()) {
  const tok = ++artistTok;
  const name = state.artist;
  const entry = list.find(([n]) => n === name);
  const view = $('#artist-albums');
  view.classList.toggle('hidden', !name);
  if (!name) return;
  $('#artist-name').textContent = name;
  const byYear = (a, b) => (b.year || 0) - (a.year || 0) || (b.added_at || 0) - (a.added_at || 0);
  const all = entry ? [...entry[1]].sort(byYear) : state.albums.filter((a) => a.artist === name).sort(byYear);
  const albums = all.filter((a) => !isSingle(a)), singles = all.filter(isSingle);
  $('#artist-grid').innerHTML = albums.map(albumTile).join('');
  $('#artist-singles').innerHTML = singles.map(albumTile).join('');
  $('#artist-albums-block').classList.toggle('hidden', !albums.length);
  $('#artist-singles-block').classList.toggle('hidden', !singles.length);

  // Photo (falls back to an album cover until a photo is found) + blurred backdrop
  const fallback = coverUrl(all.find((a) => a.has_cover), 600);
  const paintPhoto = () => {
    const u = artistPhotoUrl(name, 600) || fallback;
    $('#ar-photo').innerHTML = u ? `<img src="${u}" alt="">` : `<div class="noart">${I.person}</div>`;
    $('#ar-photo').classList.toggle('cover-fallback', !artistPhotoUrl(name));
    $('#ar-bg').style.backgroundImage = u ? `url("${u}")` : 'none';
  };
  paintPhoto();

  // Songs: top songs, appears on, stats
  if (!state.songs) state.songs = await api.getAllTracks();
  if (tok !== artistTok) return;
  const own = state.songs.filter((t) => t.album_artist === name);
  const lname = name.toLowerCase();
  const appears = state.songs.filter((t) => t.album_artist !== name && (t.artist || '').toLowerCase().includes(lname)).slice(0, 15);
  const top = own.filter((t) => t.play_count > 0).sort((a, b) => b.play_count - a.play_count).slice(0, 10);
  state.artistTop = top;
  state.artistTopOpen = false;
  state.artistAppears = appears;
  state.artistAll = all.flatMap((a) => own.filter((t) => t.album_id === a.id)
    .sort((x, y) => (x.disc_no - y.disc_no) || ((x.custom_pos ?? x.track_no ?? 999) - (y.custom_pos ?? y.track_no ?? 999))));
  const songRow = (t, i, sub, right) => `<div class="trow" data-i="${i}" data-tid="${t.id}">
    ${imgOrNote(coverUrl(t.album_id, 96), 'qart')}
    <div class="ti"><div class="tt">${esc(t.title)}</div><div class="ta">${esc(sub)}</div></div>
    <div class="du">${right}</div><span></span></div>`;
  state.renderArtistTop = () => {
    const shown = state.artistTopOpen ? top : top.slice(0, 5);
    $('#ar-top').innerHTML = shown.map((t, i) => songRow(t, i, t.album, `${t.play_count} play${t.play_count === 1 ? '' : 's'}`)).join('');
    $('#ar-top-more').classList.toggle('hidden', top.length <= 5);
    $('#ar-top-more').textContent = state.artistTopOpen ? 'Show top 5' : `Show top ${top.length}`;
  };
  state.renderArtistTop();
  $('#ar-top-block').classList.toggle('hidden', !top.length);
  $('#ar-appears').innerHTML = appears.map((t, i) => songRow(t, i, `${t.album_artist} — ${t.album}`, fmt(t.duration))).join('');
  $('#ar-appears-block').classList.toggle('hidden', !appears.length);

  const stats = await api.getArtistStats(name);
  if (tok !== artistTok) return;
  const statBits = [
    albums.length && `${albums.length} album${albums.length === 1 ? '' : 's'}`,
    singles.length && `${singles.length} single${singles.length === 1 ? '' : 's'} & EP${singles.length === 1 ? '' : 's'}`,
    `${own.length} song${own.length === 1 ? '' : 's'}`,
    stats.plays && `${stats.plays} play${stats.plays === 1 ? '' : 's'}`,
    stats.seconds > 60 && `${fmtHours(stats.seconds)} listened`,
  ].filter(Boolean);
  $('#ar-stats').textContent = statBits.join(' · ');
  renderArtistListening(stats);

  // Bio, description, similar artists (cached first, then fetched if we haven't looked yet)
  const paintInfo = (info) => {
    if (tok !== artistTok) return;
    const fans = info?.fans ? ` · ${info.fans >= 1e6 ? (info.fans / 1e6).toFixed(1) + 'M' : info.fans >= 1e3 ? Math.round(info.fans / 1e3) + 'K' : info.fans} fans on Deezer` : '';
    // Short description without dates: "American rapper (born 1991)" → "American rapper"
    const desc = (info?.description || '').replace(/\s*\([^)]*\d{4}[^)]*\)/g, '').replace(/\s*,?\s*\b(born|b\.)\s+\d{4}.*$/i, '').trim();
    $('#ar-desc').textContent = (desc ? desc[0].toUpperCase() + desc.slice(1) : '') + (desc ? fans : fans.replace(/^ · /, ''));
    const bio = info?.bio || '';
    $('#ar-bio').textContent = bio || (info?.fetched ? 'No biography found for this artist.' : 'Looking up this artist…');
    $('#ar-bio').classList.remove('expanded');
    $('#ar-bio-more').classList.toggle('hidden', bio.length < 420);
    $('#ar-bio-more').textContent = 'Read more';
    const wiki = $('#ar-wiki');
    wiki.classList.toggle('hidden', !info?.bio_url);
    if (info?.bio_url) wiki.href = info.bio_url;
    const libNames = new Map([...new Set(state.albums.map((a) => a.artist))].map((n) => [n.toLowerCase(), n]));
    const similar = [...new Set((info?.related || []).map((r) => libNames.get(r.toLowerCase())).filter((n) => n && n !== name))];
    $('#ar-similar').innerHTML = similar.map((n) => {
      const u = artistPhotoUrl(n) || coverUrl(state.albums.find((a) => a.artist === n && a.has_cover));
      return `<button class="ar-sim" data-artist="${esc(n)}">${u ? `<img src="${u}" alt="">` : `<span class="noart">${I.person}</span>`}<span>${esc(n)}</span></button>`;
    }).join('');
    $('#ar-similar-block').classList.toggle('hidden', !similar.length);
    paintPhoto();
  };
  const cached = await api.getArtistCached(name);
  paintInfo(cached);
  if (!cached?.fetched && name !== 'Various Artists') {
    const fresh = await api.getArtist(name);
    if (fresh?.has_image) state.artistImages.set(artistKeyOf(name), fresh.image_v || Date.now());
    paintInfo(fresh);
    if (fresh?.has_image) refreshArtistAvatar(name);
  }
  updatePlayingMarks();
}
function refreshArtistAvatar(name) {
  const it = [...document.querySelectorAll('.artist-item')].find((x) => x.dataset.artist === name);
  const u = artistPhotoUrl(name, 96);
  if (it && u) it.querySelector('.av').innerHTML = `<img src="${u}" alt="">`;
}
function renderArtistListening(stats) {
  const box = $('#ar-listen');
  if (!stats.plays) { $('#ar-listen-block').classList.add('hidden'); return; }
  $('#ar-listen-block').classList.remove('hidden');
  const byMonth = new Map(stats.months.map((m) => [m.month, m]));
  const mf = new Intl.DateTimeFormat(undefined, { month: 'short' });
  const items = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (11 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { d, v: byMonth.get(key)?.seconds || 0, plays: byMonth.get(key)?.plays || 0 };
  });
  box.innerHTML = `<div class="sub">Listening time per month · first played ${new Date(stats.first).toLocaleDateString()}</div>` + barsHtml(items, {
    label: (x) => mf.format(x.d),
    tipFn: (x) => `<b>${mf.format(x.d)} ${x.d.getFullYear()}</b> · ${fmtHours(x.v)} · ${x.plays} play${x.plays === 1 ? '' : 's'}`,
  });
}

// ---------- Back / forward history (mouse side buttons, Alt+←/→) ----------
const nav = { stack: [], idx: -1, applying: false, last: 0 };
function recordNav(entry) {
  if (nav.applying) return;
  const cur = nav.stack[nav.idx];
  if (cur && JSON.stringify(cur) === JSON.stringify(entry)) return;
  nav.stack = nav.stack.slice(0, nav.idx + 1);
  nav.stack.push(entry);
  if (nav.stack.length > 60) nav.stack.shift();
  nav.idx = nav.stack.length - 1;
}
async function applyNav(entry) {
  nav.applying = true;
  try {
    if (entry.view === 'album') await openAlbum(entry.albumId);
    else if (entry.view === 'artists') { state.artist = entry.artist; showView('artists'); }
    else showView(entry.view);
  } finally { nav.applying = false; }
}
function navGo(dir) {
  const now = Date.now();
  if (now - nav.last < 200) return; // a mouse button can arrive twice (page + Windows command)
  nav.last = now;
  if (dir < 0) {
    // Back closes an open overlay first.
    if (!$('#focus').classList.contains('hidden')) return closeFocus();
    if (!$('#nowplaying').classList.contains('hidden')) return closeNowPlaying();
    if (state.reordering) return exitReorder(true);
  }
  const i = nav.idx + dir;
  if (i < 0 || i >= nav.stack.length) return;
  nav.idx = i;
  applyNav(nav.stack[i]);
}
window.addEventListener('mouseup', (e) => {
  if (e.button === 3) { e.preventDefault(); navGo(-1); } else if (e.button === 4) { e.preventDefault(); navGo(1); }
});
window.addEventListener('mousedown', (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); });
api.onNav?.((dir) => navGo(dir));

const VIEWS = ['setup', 'albums', 'artists', 'album', 'songs', 'playlists', 'folders', 'stats', 'duplicates', 'cd', 'shelf'];
function showView(view) {
  const from = state.view;
  if (state.view === 'album' && view !== 'album') exitReorder(false);
  if (view !== 'album' && view !== 'duplicates') state.prevView = view;
  state.view = view;
  for (const v of VIEWS) $(`#view-${v}`).classList.toggle('hidden', v !== view);
  const tabView = view === 'album' || view === 'duplicates' ? state.prevView : view;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === tabView));
  document.body.classList.toggle('filtering', view === 'albums');
  if (view !== 'albums') $('#az-strip').classList.add('hidden');
  $('#fav-filter').classList.toggle('hidden', !['albums', 'artists'].includes(view));
  closeNowPlaying();
  if (view === 'albums') renderAlbums();
  if (view === 'artists') renderArtists();
  if (view === 'songs') renderSongs();
  if (view === 'playlists') renderPlaylists();
  if (view === 'folders') renderFolders();
  if (view === 'stats') renderStats();
  if (view === 'duplicates') renderDuplicates();
  if (view === 'cd') cdUI.onShow(from);
  if (view === 'shelf') shelfUI.render();
  if (view !== 'album' && view !== 'setup') recordNav(view === 'artists' ? { view, artist: state.artist } : { view });
  refreshColors();
}

function rerenderCurrentView() {
  if (state.view === 'albums') renderAlbums();
  else if (state.view === 'artists') renderArtists();
  else if (state.view === 'songs') renderSongs(true);
  else if (state.view === 'playlists') renderPlaylists();
  else if (state.view === 'folders') renderFolders();
  else if (state.view === 'duplicates') renderDuplicates();
  else if (state.view === 'shelf') shelfUI.render();
  else if (state.view === 'album' && state.detailAlbum && !state.reordering) {
    const a = state.albumById.get(state.detailAlbum.id);
    if (a) openAlbum(a.id, true); else showView(state.prevView);
  }
}

// ---------------------------------------------------------------------------
// Album detail
// ---------------------------------------------------------------------------
async function openAlbum(id, keepScroll = false) {
  const a = state.albumById.get(id);
  if (!a) return;
  if (a.cd) { showView('cd'); return; }
  const view = $('#view-album');
  const scroll = view.scrollTop;
  const tracks = await api.getAlbumTracks(id);
  state.detailAlbum = a;
  state.detailTracks = tracks;
  if (state.view !== 'album') showView('album');
  else exitReorder(false);
  recordNav({ view: 'album', albumId: id });
  view.scrollTop = keepScroll ? scroll : 0;
  $('#hero-kind').textContent = isSingle(a) ? kindOf(a) : 'Album';

  const cover = coverUrl(a, 600);
  const heroCover = $('#hero-cover');
  if (cover) heroCover.src = cover; else heroCover.removeAttribute('src');
  $('#hero-title').textContent = a.title;
  $('#hero-title').classList.toggle('long', a.title.length > 28);
  $('#hero-artist').textContent = a.artist;
  const dur = tracks.reduce((s, t) => s + (t.duration || 0), 0);
  $('#hero-meta').innerHTML = [
    a.year, `${tracks.length} song${tracks.length === 1 ? '' : 's'}`, dur ? fmtLong(dur) : null,
    a.play_count ? `${a.play_count} play${a.play_count === 1 ? '' : 's'}` : null,
  ].filter(Boolean).map(esc).join(' · ') + ' ' + badgeHtml(a);
  updateHeroFav();
  view.style.removeProperty('--hero-rgb');
  albumPalette(a).then((c) => { if (c && state.detailAlbum?.id === a.id) view.style.setProperty('--hero-rgb', c.tintHero.join(',')); });
  renderHeroBanner(a);
  refreshColors();

  renderTracklist();
  renderMoreBy(a);
  updatePlayingMarks();
}

// Disc 1 with its songs in order, then Disc 2, ... (unless you set your own order).
function renderTracklist() {
  const a = state.detailAlbum, tracks = state.detailTracks;
  const custom = tracks.some((t) => t.custom_pos != null);
  const discs = new Set(tracks.map((t) => t.disc_no || 1));
  let html = '', lastDisc = null;
  tracks.forEach((t, i) => {
    if (!custom && !state.reordering && discs.size > 1 && (t.disc_no || 1) !== lastDisc) {
      lastDisc = t.disc_no || 1;
      html += `<div class="disc-head">${I.disc}Disc ${lastDisc}</div>`;
    }
    html += trackRow(t, i, a, custom || state.reordering ? i + 1 : null);
  });
  $('#tracklist').innerHTML = html;
}

function renderMoreBy(a) {
  const others = state.albums.filter((x) => x.artist === a.artist && x.id !== a.id && a.artist !== 'Various Artists')
    .sort((x, y) => isSingle(x) - isSingle(y) || (y.year || 0) - (x.year || 0));
  $('#more-by').classList.toggle('hidden', !others.length);
  $('#more-by-title').textContent = `More by ${a.artist}`;
  $('#more-by-grid').innerHTML = others.map(albumTile).join('');
}

function trackRow(t, i, album, numOverride = null) {
  const showArtist = t.artist && album && t.artist !== album.artist;
  return `<div class="trow" data-i="${i}" data-tid="${t.id}">
    <div class="num"><span class="drag-handle">${I.drag}</span><span class="n">${numOverride ?? t.track_no ?? i + 1}</span><span class="pl">${I.play}</span><span class="eqw">${EQ}</span></div>
    <div class="ti"><div class="tt">${esc(t.title)}</div>${showArtist ? `<div class="ta">${esc(t.artist)}</div>` : ''}</div>
    <div class="pc">${t.play_count ? `${t.play_count} play${t.play_count === 1 ? '' : 's'}` : ''}</div>
    <div class="du">${fmt(t.duration)}</div></div>`;
}

function updateHeroFav() {
  const a = state.detailAlbum;
  if (!a) return;
  const b = $('#hero-fav');
  b.innerHTML = a.favorite ? I.heart : I.heartO;
  b.classList.toggle('on', !!a.favorite);
}

function updatePlayingMarks() {
  const cur = current();
  const paused = !engine.playing;
  document.querySelectorAll('.trow[data-tid]').forEach((r) => r.classList.toggle('current', !!cur && +r.dataset.tid === cur.id));
  document.querySelectorAll('.album[data-id]').forEach((el) => {
    const on = !!cur && el.dataset.id === cur.album_id;
    el.classList.toggle('playing', on);
    const mark = el.querySelector('.now-mark');
    if (on && !mark) el.querySelector('.art').insertAdjacentHTML('beforeend', `<span class="now-mark">${EQ}</span>`);
    if (!on && mark) mark.remove();
  });
  document.querySelectorAll('.eq').forEach((e) => e.classList.toggle('paused', paused));
}

// ---------------------------------------------------------------------------
// Queue & playback
// ---------------------------------------------------------------------------
engine.getNext = () => {
  const q = state.queue;
  if (!q.length || state.index < 0) return null;
  if (state.repeat === 'one') return q[state.index];
  if (state.index + 1 < q.length) return q[state.index + 1];
  if (state.repeat === 'all') return q[0];
  return null;
};

function setQueue(tracks, startIndex = 0, shuffle = state.shuffle) {
  state.original = tracks.slice();
  state.queue = tracks.slice();
  state.index = startIndex;
  if (shuffle) {
    const first = state.queue[startIndex];
    const rest = state.queue.filter((_, i) => i !== startIndex);
    state.queue = [first, ...shuffleArr(rest)];
    state.index = 0;
  }
}

function playIndex(i, offset = 0, autoplay = true) {
  if (i < 0 || i >= state.queue.length) return;
  state.index = i;
  engine.play(state.queue[i], offset, autoplay);
  renderQueue();
}

async function playAlbum(id, startIndex = 0, shuffle = false) {
  const tracks = await api.getAlbumTracks(id);
  if (!tracks.length) return;
  if (shuffle) { state.shuffle = true; updateShuffleBtn(); startIndex = Math.floor(Math.random() * tracks.length); }
  state.source = state.albumById.get(id)?.title || null;
  setQueue(tracks, startIndex, state.shuffle);
  playIndex(state.index);
}

function playTracksAt(tracks, i) {
  // Remember where this queue came from (shown in focus mode).
  const oneAlbum = tracks.length && tracks.every((t) => t.album_id === tracks[0].album_id);
  state.source = state.view === 'playlists' ? (isSmartId(state.plId) ? smartDef(state.plId)?.name : state.playlists.find((p) => p.id === state.plId)?.name)
    : state.view === 'songs' ? 'Songs'
    : oneAlbum ? state.albumById.get(tracks[0].album_id)?.title : null;
  setQueue(tracks, i, false);
  if (state.shuffle) {
    const first = state.queue[i];
    state.queue = [first, ...shuffleArr(state.queue.filter((_, k) => k !== i))];
    state.index = 0;
  }
  playIndex(state.index);
}

async function queueAlbum(id, next) {
  const tracks = await api.getAlbumTracks(id);
  queueTracks(tracks, next);
  toast(next ? `“${state.albumById.get(id)?.title}” will play next` : `Added “${state.albumById.get(id)?.title}” to queue`);
}

function queueTracks(tracks, next) {
  tracks = tracks.map((t) => ({ ...t })); // distinct objects so the same song can be queued twice
  if (!state.queue.length) { setQueue(tracks, 0, false); playIndex(0); return; }
  if (next) {
    state.queue.splice(state.index + 1, 0, ...tracks);
    const oi = state.original.indexOf(current());
    state.original.splice(oi + 1, 0, ...tracks);
  } else {
    state.queue.push(...tracks);
    state.original.push(...tracks);
  }
  engine.rescheduleNext();
  renderQueue();
}

function removeFromQueue(i) {
  if (i === state.index) return;
  const [t] = state.queue.splice(i, 1);
  const oi = state.original.indexOf(t);
  if (oi >= 0) state.original.splice(oi, 1);
  if (i < state.index) state.index--;
  engine.rescheduleNext();
  renderQueue();
}

function clearUpcoming() {
  const keep = new Set(state.queue.slice(0, state.index + 1));
  state.queue = state.queue.slice(0, state.index + 1);
  state.original = state.original.filter((t) => keep.has(t));
  engine.rescheduleNext();
  renderQueue();
}

function next() {
  if (!state.queue.length) return;
  if (state.index + 1 < state.queue.length) playIndex(state.index + 1);
  else if (state.repeat === 'all') playIndex(0);
}

function prev() {
  if (!state.queue.length) return;
  if (engine.position() > 3 || state.index === 0) {
    if (state.index === 0 && state.repeat === 'all' && engine.position() <= 3) playIndex(state.queue.length - 1);
    else engine.seek(0);
  } else playIndex(state.index - 1);
}

function togglePlay() {
  if (!engine.cur) {
    if (state.queue.length) playIndex(Math.max(0, state.index));
    else if (state.albums.length) {
      const list = state.view === 'album' && state.detailAlbum ? [state.detailAlbum] : filteredAlbums();
      if (list[0]) playAlbum(list[0].id);
    }
    return;
  }
  if (engine.cur.ended) { playIndex(state.index); return; }
  engine.playing ? engine.pause() : engine.resume();
}

function setShuffle(on) {
  state.shuffle = on;
  updateShuffleBtn();
  api.setSetting('shuffle', on);
  const cur = current();
  if (!cur) return;
  if (on) {
    const rest = state.queue.filter((_, i) => i !== state.index);
    state.queue = [cur, ...shuffleArr(rest)];
    state.index = 0;
  } else {
    state.queue = state.original.slice();
    state.index = Math.max(0, state.queue.indexOf(cur));
  }
  engine.rescheduleNext();
  renderQueue();
  cdUI.refresh();
}

function cycleRepeat() {
  state.repeat = { off: 'all', all: 'one', one: 'off' }[state.repeat];
  updateRepeatBtn();
  api.setSetting('repeat', state.repeat);
  cdUI.refresh();
  engine.rescheduleNext();
}

// Engine events -------------------------------------------------------------
engine.addEventListener('trackchange', (e) => {
  const { track, auto } = e.detail;
  if (auto) {
    if (state.repeat !== 'one') state.index = state.index + 1 < state.queue.length ? state.index + 1 : 0;
  }
  finishListen();
  if (!state.resuming && !track.cd) { // stats are about your library, so CDs aren't counted
    const listen = { id: null, secs: 0, trackId: track.id };
    state.listen = listen;
    api.recordPlay(track.id).then((id) => { listen.id = id; });
    track.play_count = (track.play_count || 0) + 1;
    const a = state.albumById.get(track.album_id);
    if (a) { a.play_count = (a.play_count || 0) + 1; a.last_played = Date.now(); }
  }
  state.errorStreak = auto ? 0 : state.errorStreak;
  updateNowPlaying();
  renderQueue();
  if (state.view === 'albums' && !state.resuming) renderRecent();
  if (state.view === 'songs') markCurrentSong();
  saveState();
  updateDiscord();
});

engine.addEventListener('ended', () => {
  if (state.repeat === 'one') return playIndex(state.index);
  if (state.index + 1 < state.queue.length) return playIndex(state.index + 1);
  if (state.repeat === 'all' && state.queue.length) return playIndex(0);
  // End of queue: rewind to the first track, paused.
  state.resuming = true;
  playIndex(0, 0, false);
  state.resuming = false;
});

engine.addEventListener('error', (e) => {
  const { track, error } = e.detail;
  console.error(error);
  toast(`Couldn't play “${track.title}”`);
  state.errorStreak++;
  if (state.errorStreak < Math.min(5, state.queue.length) && state.index + 1 < state.queue.length) setTimeout(() => playIndex(state.index + 1), 400);
});

engine.addEventListener('state', () => {
  const playing = engine.playing;
  $('#btn-play').innerHTML = playing ? I.pause : I.play;
  $('#fx-play').innerHTML = playing ? I.pause : I.play;
  $('#focus').classList.toggle('paused', !playing);
  if (!playing) $('#focus').classList.remove('idle');
  updatePlayingMarks();
  const ka = $('#session-keepalive');
  if (playing) ka.play().catch(() => {}); else ka.pause();
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = engine.cur ? (playing ? 'playing' : 'paused') : 'none';
  updateDiscord();
  if (playing) startVisualizer();
});

engine.addEventListener('loading', (e) => $('#btn-play').classList.toggle('loading', e.detail));

// ---------------------------------------------------------------------------
// Now playing (bar, overlay, media session, colors)
// ---------------------------------------------------------------------------
function updateNowPlaying() {
  const t = current();
  const a = t && state.albumById.get(t.album_id);
  $('#pb-title').textContent = t ? t.title : 'Nothing playing';
  $('#pb-artist').textContent = t ? t.artist : '';
  $('#pb-sep').textContent = t ? ' ' : '';
  $('#pb-album').textContent = t ? t.album : '';
  const cover = a && coverUrl(a, 600);
  for (const [img, src] of [[$('#pb-cover'), a && coverUrl(a, 300)], [$('#np-cover'), cover]]) {
    if (src) img.src = src; else img.removeAttribute('src');
    img.style.visibility = src ? '' : 'hidden';
  }
  $('.np-bg').style.backgroundImage = cover ? `url("${a && coverUrl(a, 96)}")` : 'none';
  $('#np-title').textContent = t ? t.title : '';
  $('#np-artist').textContent = t ? `${t.artist} — ${t.album}` : '';
  $('#np-badge').innerHTML = badgeHtml(t);
  $('#pb-quality').innerHTML = badgeHtml(t);
  updateBarFav();
  updatePlayingMarks();
  updateFocus();
  document.title = t ? `${t.title} · ${t.artist}` : 'Jewl';

  refreshColors();
  if (a) {
    analyzeCover(a).then((c) => { if (current()?.album_id === a.id) setMediaMetadata(t, c?.dataUrl); });
  }
  setMediaMetadata(t, null);
}

function updateBarFav() {
  const t = current();
  const a = t && state.albumById.get(t.album_id);
  const b = $('#pb-fav');
  b.style.visibility = a && !a.cd ? '' : 'hidden';
  b.innerHTML = a?.favorite ? I.heart : I.heartO;
  b.classList.toggle('on', !!a?.favorite);
}

async function toggleFavorite(id) {
  if (state.albumById.get(id)?.cd) { toast('CDs can’t be favorites'); return; }
  const on = await api.toggleFavorite(id);
  const a = state.albumById.get(id);
  if (a) a.favorite = on ? 1 : 0;
  toast(on ? 'Added to favorites' : 'Removed from favorites');
  updateBarFav();
  updateHeroFav();
  if (state.view !== 'album') rerenderCurrentView();
}

function setMediaMetadata(t, artwork) {
  if (!('mediaSession' in navigator)) return;
  if (!t) { navigator.mediaSession.metadata = null; return; }
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title, artist: t.artist, album: t.album,
    artwork: artwork ? [{ src: artwork, sizes: '300x300', type: 'image/png' }] : [],
  });
}

// Extract a representative color from album art (and a small PNG for the Windows media overlay).
const colorCache = new Map();
function analyzeCover(album) {
  if (!album?.has_cover) return Promise.resolve(null);
  const key = `${album.id}:${album.cover_v}`;
  if (colorCache.has(key)) return colorCache.get(key);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 32;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, 32, 32);
        const d = g.getImageData(0, 0, 32, 32).data;
        let r = 0, gr = 0, b = 0, w = 0, ar = 0, ag = 0, ab = 0;
        for (let i = 0; i < d.length; i += 4) {
          const R = d[i], G = d[i + 1], B = d[i + 2];
          const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
          const v = mx / 255, s = mx ? (mx - mn) / mx : 0;
          ar += R; ag += G; ab += B;
          if (v < 0.12 || v > 0.97) continue;
          const wt = s * s * v + 0.002;
          r += R * wt; gr += G * wt; b += B * wt; w += wt;
        }
        const n = d.length / 4;
        const base = w > 0.5 ? [r / w, gr / w, b / w] : [ar / n, ag / n, ab / n];
        const [h, s] = rgbToHsl(...base);
        const out = document.createElement('canvas');
        out.width = out.height = 300;
        out.getContext('2d').drawImage(img, 0, 0, 300, 300);
        resolve({
          accentDark: hslToRgb(h, Math.max(s, 0.45), 0.68),
          accentLight: hslToRgb(h, Math.max(s, 0.5), 0.42),
          tintDark: hslToRgb(h, Math.min(s, 0.55), 0.22),
          tintLight: hslToRgb(h, Math.min(s, 0.6), 0.86),
          tintHero: hslToRgb(h, Math.min(Math.max(s, 0.3), 0.6), 0.4),
          gray: s < 0.12,
          dataUrl: out.toDataURL('image/png'),
        });
      } catch (err) { console.warn(err); resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = coverUrl(album);
  });
  colorCache.set(key, p);
  return p;
}

// Colours for an album: your custom colour if you picked one, otherwise worked out from the cover.
function paletteFromRgb(rgb) {
  const [h, s] = rgbToHsl(...rgb);
  return {
    accentDark: hslToRgb(h, Math.max(s, 0.45), 0.68),
    accentLight: hslToRgb(h, Math.max(s, 0.5), 0.42),
    tintDark: hslToRgb(h, Math.min(s, 0.7), 0.22),
    tintLight: hslToRgb(h, Math.min(s, 0.7), 0.86),
    tintHero: rgb,
    gray: s < 0.08,
  };
}
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
function albumPalette(a) {
  if (a?.custom_color) return Promise.resolve(paletteFromRgb(hexToRgb(a.custom_color)));
  return analyzeCover(a);
}
// One place decides the app's colours. With "album colour across the app" on: the album page you're on,
// else the playing album. Off: the playing album (when the player bar follows the album art).
let colorToken = 0;
function refreshColors() {
  const t = current();
  const playing = t && state.albumById.get(t.album_id);
  // With sync on: the open album's colour on its page, the playing album's colour everywhere else.
  const syncA = state.albumSync ? ((state.view === 'album' && state.detailAlbum) || playing || null) : null;
  const src = syncA || playing;
  const token = ++colorToken;
  if (!syncA) document.body.classList.remove('album-sync');
  if (!src) { applyColors(null); return; }
  albumPalette(src).then((c) => {
    if (token !== colorToken) return;
    if (syncA) {
      document.body.classList.toggle('album-sync', !!c);
      if (c) document.documentElement.style.setProperty('--sync-rgb', (state.theme === 'light' ? c.tintLight : c.tintDark).join(','));
    }
    applyColors(c, !!syncA);
  });
}

function applyColors(c, force = false) {
  const root = document.documentElement.style;
  if (!c || (!state.tint && !force)) {
    root.removeProperty('--accent'); root.removeProperty('--accent-rgb'); root.removeProperty('--tint-rgb');
    return;
  }
  const light = state.theme === 'light';
  const acc = c.gray ? null : (light ? c.accentLight : c.accentDark);
  if (acc) { root.setProperty('--accent', `rgb(${acc})`); root.setProperty('--accent-rgb', acc.join(',')); }
  else { root.removeProperty('--accent'); root.removeProperty('--accent-rgb'); }
  root.setProperty('--tint-rgb', (light ? c.tintLight : c.tintDark).join(','));
  root.setProperty('--on-accent', light ? '#fff' : '#111');
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb(h, s, l) {
  const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}

// Now playing overlay & queue list -----------------------------------------
function openNowPlaying() { $('#nowplaying').classList.remove('hidden'); renderQueue(); startVisualizer(); }
function closeNowPlaying() { $('#nowplaying').classList.add('hidden'); }
function toggleNowPlaying() { $('#nowplaying').classList.contains('hidden') ? openNowPlaying() : closeNowPlaying(); }

function renderQueue() {
  updateFocusNext();
  if ($('#nowplaying').classList.contains('hidden')) return;
  const upcoming = state.queue.map((t, i) => ({ t, i })).slice(state.index + 1);
  if (state.repeat === 'all' && state.index > 0) upcoming.push(...state.queue.slice(0, state.index).map((t, i) => ({ t, i })));
  $('#np-queue').innerHTML = upcoming.length ? upcoming.slice(0, 300).map(({ t, i }) => {
    const u = coverUrl(t.album_id, 96);
    return `<div class="trow" data-qi="${i}" draggable="${i > state.index}">
      ${u ? `<img class="qart" src="${u}" loading="lazy" alt="">` : `<div class="qart noart">${I.note}</div>`}
      <div class="ti"><div class="tt">${esc(t.title)}</div><div class="ta">${esc(t.artist)} — ${esc(t.album)}</div></div>
      <div class="du">${fmt(t.duration)}</div>
      <button class="rm" title="Remove from queue">${I.close}</button></div>`;
  }).join('') : '<div class="empty">Nothing queued after this song.</div>';
}

// ---------------------------------------------------------------------------
// Progress bar & volume
// ---------------------------------------------------------------------------
let seekDrag = null;
function progressFrac(e, el) {
  const r = el.getBoundingClientRect();
  return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
}
// Progress bars are repainted ~4×/sec (a CSS transition keeps them gliding) and only what changed is touched.
// Repainting every animation frame used to cost 40–70% of a CPU core.
const PB = { fill: $('#progress-fill'), knob: $('#progress-knob'), cur: $('#time-cur'), dur: $('#time-dur') };
const FX = { fill: $('#fx-fill'), knob: $('#fx-knob'), cur: $('#fx-time-cur'), dur: $('#fx-time-dur') };
function paintProgress(el, frac, pos, dur) {
  const pct = (Math.max(0, Math.min(1, frac || 0)) * 100).toFixed(2);
  if (el.fill.dataset.p !== pct) {
    el.fill.dataset.p = pct;
    el.fill.style.transform = `scaleX(${pct / 100})`;
    el.knob.style.left = `${pct}%`;
  }
  const c = fmt(pos), d = fmt(dur);
  if (el.cur.textContent !== c) el.cur.textContent = c;
  if (el.dur.textContent !== d) el.dur.textContent = d;
}
function updateProgress() {
  if (document.hidden) return;
  const dur = engine.duration() || current()?.duration || 0;
  const pos = seekDrag != null ? seekDrag * dur : engine.position();
  paintProgress(PB, dur ? pos / dur : 0, pos, dur);
  if (!$('#focus').classList.contains('hidden')) paintProgress(FX, dur ? pos / dur : 0, pos, dur);
}
const progress = $('#progress');
progress.addEventListener('pointerdown', (e) => {
  if (!engine.cur) return;
  progress.setPointerCapture(e.pointerId);
  progress.classList.add('dragging');
  seekDrag = progressFrac(e, progress);
});
progress.addEventListener('pointermove', (e) => {
  const f = progressFrac(e, progress);
  const dur = engine.duration() || current()?.duration || 0;
  const hov = $('#progress-hover');
  hov.style.left = `${f * 100}%`;
  hov.textContent = fmt(f * dur);
  if (seekDrag != null) { seekDrag = f; updateProgress(); }
});
progress.addEventListener('pointerup', () => {
  if (seekDrag == null) return;
  engine.seek(seekDrag * engine.duration());
  seekDrag = null;
  progress.classList.remove('dragging');
});

let lastPosState = 0, lastTick = performance.now();
setInterval(() => {
  const now = performance.now();
  // Count real listening time for the stats page.
  if (engine.playing && state.listen) state.listen.secs += Math.min(2, (now - lastTick) / 1000);
  lastTick = now;
  updateProgress();
  const dur = engine.duration() || 0;
  if (now - lastPosState > 2000 && 'mediaSession' in navigator && engine.cur && dur > 0) {
    lastPosState = now;
    try { navigator.mediaSession.setPositionState({ duration: dur, position: Math.min(engine.position(), dur), playbackRate: 1 }); } catch {}
  }
}, 250);
document.addEventListener('visibilitychange', updateProgress);

const volume = $('#volume');
let volDrag = false;
function setVolume(v, save = true) {
  state.volume = Math.max(0, Math.min(1, v));
  if (state.volume > 0) state.muted = false;
  applyVolume();
  if (save) api.setSetting('volume', state.volume);
}
function applyVolume() {
  const v = state.muted ? 0 : state.volume;
  engine.setVolume(v);
  $('#volume-fill').style.width = `${v * 100}%`;
  $('#volume-knob').style.left = `${v * 100}%`;
  $('#btn-mute').innerHTML = v === 0 ? I.volOff : v < 0.5 ? I.volDown : I.volUp;
}
volume.addEventListener('pointerdown', (e) => { volume.setPointerCapture(e.pointerId); volDrag = true; volume.classList.add('dragging'); setVolume(progressFrac(e, volume), false); });
volume.addEventListener('pointermove', (e) => { if (volDrag) setVolume(progressFrac(e, volume), false); });
volume.addEventListener('pointerup', () => { volDrag = false; volume.classList.remove('dragging'); api.setSetting('volume', state.volume); });
// Mouse wheel changes the volume over the right side of the player bar, or anywhere on the mini player.
$('#playerbar').addEventListener('wheel', (e) => {
  if (!document.body.classList.contains('mini') && !e.target.closest('.pb-right')) return;
  e.preventDefault();
  setVolume(state.volume + (e.deltaY < 0 ? 0.05 : -0.05));
  volume.title = `Volume ${Math.round(state.volume * 100)}%`;
}, { passive: false });

// ---------------------------------------------------------------------------
// Buttons & static icons
// ---------------------------------------------------------------------------
function updateShuffleBtn() {
  for (const id of ['#btn-shuffle', '#fx-shuffle']) $(id).classList.toggle('on', state.shuffle);
}
function updateRepeatBtn() {
  for (const id of ['#btn-repeat', '#fx-repeat']) {
    const b = $(id);
    b.innerHTML = I.repeat + (state.repeat === 'one' ? '<span class="repeat-one">1</span>' : '');
    b.classList.toggle('on', state.repeat !== 'off');
    b.title = { off: 'Repeat: off (R)', all: 'Repeat: all (R)', one: 'Repeat: one track (R)' }[state.repeat];
  }
  updateFocusNext();
}

function initIcons() {
  $('#btn-play').innerHTML = I.play;
  $('#btn-prev').innerHTML = I.prev;
  $('#btn-next').innerHTML = I.next;
  $('#btn-shuffle').innerHTML = I.shuffle;
  $('#btn-queue').innerHTML = I.queue;
  $('#btn-mini').innerHTML = I.mini;
  $('#settings-btn').innerHTML = I.gear;
  $('#fav-filter').innerHTML = I.heartO;
  $('#album-back').innerHTML = I.back;
  $('#np-close').innerHTML = I.close;
  $('#hero-more').innerHTML = I.more;
  $('#hero-play .ic').innerHTML = I.play;
  $('#hero-shuffle .ic').innerHTML = I.shuffle;
  $('.setup-icon').innerHTML = I.note;
  $('#hero-edit').innerHTML = I.edit;
  $('#songs-shuffle .ic').innerHTML = I.shuffle;
  $('#pl-new').innerHTML = I.plus;
  $('#smart-new').innerHTML = I.plus;
  $('#roulette-chip .ic').innerHTML = I.dice;
  $('#ar-play .ic').innerHTML = I.play;
  $('#ar-shuffle .ic').innerHTML = I.shuffle;
  $('#ar-more').innerHTML = I.more;
  $('#btn-more').innerHTML = I.more;
  $('#btn-focus').innerHTML = I.fullscreen;
  $('#folder-play .ic').innerHTML = I.play;
  $('#folder-shuffle .ic').innerHTML = I.shuffle;
  $('#folder-open').innerHTML = I.folder;
  $('#fx-eq').innerHTML = I.eq;
  $('#btn-lyrics').innerHTML = I.mic;
  $('#fx-lyrics .ic').innerHTML = I.mic;
  $('#eq-close').innerHTML = I.close;
  $('#pl-play .ic').innerHTML = I.play;
  $('#pl-shuffle .ic').innerHTML = I.shuffle;
  $('#pl-rename').innerHTML = I.edit;
  $('#pl-delete').innerHTML = I.trash;
  $('#dup-back').innerHTML = I.back;
  $('#np-viz').innerHTML = I.wave;
  $('#recent-toggle .ic').innerHTML = I.history;
  $('#recent-close').innerHTML = I.chevronUp;
  $('#fx-close').innerHTML = I.chevronDown;
  $('#fx-full').innerHTML = I.fullscreen;
  $('#fx-prev').innerHTML = I.prev;
  $('#fx-next').innerHTML = I.next;
  $('#fx-play').innerHTML = I.play;
  $('#fx-shuffle').innerHTML = I.shuffle;
  $('#fx-viz').innerHTML = I.wave;
  $('#fx-queue').innerHTML = I.queue;
  updateRepeatBtn();
  updateShuffleBtn();
  updateBarFav();
}

$('#btn-play').onclick = togglePlay;
$('#btn-next').onclick = next;
$('#btn-prev').onclick = prev;
$('#btn-shuffle').onclick = () => setShuffle(!state.shuffle);
$('#btn-repeat').onclick = cycleRepeat;
$('#btn-queue').onclick = toggleNowPlaying;
$('#pb-cover-btn').onclick = () => (document.body.classList.contains('mini') ? toggleMini() : openFocus());
$('#pb-title').onclick = () => { if (!document.body.classList.contains('mini')) openFocus(); };
$('#btn-focus').onclick = () => openFocus();
// "More" menu keeps the player bar tidy: focus mode, equalizer and visualizer live here.
$('#btn-more').onclick = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  showMenu(r.left - 150, r.top - 10, [
    { icon: I.fullscreen, label: 'Focus mode   (F)', fn: () => openFocus() },
    { icon: I.eq, label: 'Equalizer   (E)', fn: () => eqUI.open() },
    { icon: I.wave, label: state.viz ? 'Turn visualizer off' : 'Turn visualizer on', fn: () => $('#np-viz').click() },
    { icon: I.speaker, label: 'Output device…', fn: () => outputMenu(r.left - 150, r.top - 10) },
    '-',
    { icon: I.keyboard, label: 'Keyboard shortcuts   (?)', fn: () => openShortcuts() },
  ]);
  // open the menu upwards, above the player bar
  const m = $('#ctxmenu');
  m.style.top = `${Math.max(8, r.top - m.offsetHeight - 8)}px`;
};
$('#np-close').onclick = closeNowPlaying;
$('#np-clear').onclick = clearUpcoming;
$('#btn-mini').onclick = () => toggleMini();
$('#btn-mute').onclick = () => { state.muted = !state.muted; applyVolume(); };
$('#pb-fav').onclick = () => { const t = current(); if (t) toggleFavorite(t.album_id); };
$('#pb-album').onclick = () => { const t = current(); if (t) openAlbum(t.album_id); };
$('#pb-artist').classList.add('link');
$('#pb-artist').onclick = () => { const t = current(); if (t) { const a = state.albumById.get(t.album_id); goArtist(a?.artist || t.artist); } };

function goArtist(name) {
  if (current()?.cd && !artistsList().some(([n]) => n === name)) { showView('cd'); return; }
  state.artist = name; showView('artists'); document.querySelector('.artist-item.active')?.scrollIntoView({ block: 'center' }); }

function toggleMini(force) {
  const on = force ?? !document.body.classList.contains('mini');
  document.body.classList.toggle('mini', on);
  $('#btn-mini').innerHTML = on ? I.expand : I.mini;
  $('#btn-mini').title = on ? 'Back to full player (M)' : 'Mini player (M)';
  api.setMini(on);
}

// Tabs, search, sort, filter
document.querySelectorAll('.tab').forEach((t) => (t.onclick = () => showView(t.dataset.view)));
let searchTimer;
$('#search').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = e.target.value.trim();
    if (['album', 'stats', 'duplicates'].includes(state.view)) showView(state.view === 'album' ? state.prevView : 'albums');
    else rerenderCurrentView();
  }, 120);
});
$('#sort').onchange = (e) => { state.sort = e.target.value; api.setSetting('sort', state.sort); if (state.view === 'albums') renderAlbums(); };
$('#fav-filter').onclick = () => {
  state.favOnly = !state.favOnly;
  $('#fav-filter').classList.toggle('on', state.favOnly);
  $('#fav-filter').innerHTML = state.favOnly ? I.heart : I.heartO;
  if (state.view === 'album') showView(state.prevView); else rerenderCurrentView();
};

// Album grids (delegated)
function onGridClick(e) {
  const tile = e.target.closest('.album');
  if (!tile) return;
  if (e.target.closest('.play-ov')) { playAlbum(tile.dataset.id); return; }
  openAlbum(tile.dataset.id);
}
function onGridDbl(e) { const tile = e.target.closest('.album'); if (tile && !e.target.closest('.play-ov')) playAlbum(tile.dataset.id); }
function onGridMenu(e) { const tile = e.target.closest('.album'); if (tile) { e.preventDefault(); albumMenu(tile.dataset.id, e.clientX, e.clientY); } }
for (const sel of ['#album-grid', '#recent-row', '#artist-grid', '#artist-singles', '#more-by-grid']) {
  const g = $(sel);
  g.addEventListener('click', onGridClick);
  g.addEventListener('dblclick', onGridDbl);
  g.addEventListener('contextmenu', onGridMenu);
}
$('#artist-list').addEventListener('click', (e) => {
  const it = e.target.closest('.artist-item');
  if (!it) return;
  state.artist = it.dataset.artist;
  document.querySelectorAll('.artist-item').forEach((x) => x.classList.toggle('active', x === it));
  renderArtistAlbums();
  $('#artist-albums').scrollTop = 0;
  recordNav({ view: 'artists', artist: state.artist });
});

// Album detail
$('#album-back').onclick = () => showView(state.prevView);
$('#hero-play').onclick = () => state.detailAlbum && playAlbum(state.detailAlbum.id);
$('#hero-shuffle').onclick = () => state.detailAlbum && playAlbum(state.detailAlbum.id, 0, true);
$('#hero-fav').onclick = () => state.detailAlbum && toggleFavorite(state.detailAlbum.id);
$('#hero-more').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); state.detailAlbum && albumMenu(state.detailAlbum.id, r.left, r.bottom + 4); };
$('#hero-artist').onclick = () => state.detailAlbum && goArtist(state.detailAlbum.artist);
const tracklist = $('#tracklist');
tracklist.addEventListener('click', (e) => { if (state.reordering) return; const row = e.target.closest('.trow'); if (row && e.target.closest('.num')) playTracksAt(state.detailTracks, +row.dataset.i); });
tracklist.addEventListener('dblclick', (e) => { if (state.reordering) return; const row = e.target.closest('.trow'); if (row) playTracksAt(state.detailTracks, +row.dataset.i); });
tracklist.addEventListener('contextmenu', (e) => {
  const row = e.target.closest('.trow');
  if (!row || state.reordering) return;
  e.preventDefault();
  const i = +row.dataset.i;
  trackMenu(state.detailTracks[i], e.clientX, e.clientY, { playFrom: () => playTracksAt(state.detailTracks, i), noAlbumLink: true });
});

// Shared right-click menu for a single song.
function trackMenu(t, x, y, opts = {}) {
  showMenu(x, y, [
    opts.playFrom && { icon: I.play, label: 'Play from here', fn: opts.playFrom },
    { icon: I.playNext, label: 'Play next', fn: () => { queueTracks([t], true); toast(`“${t.title}” will play next`); } },
    { icon: I.addQueue, label: 'Add to queue', fn: () => { queueTracks([t], false); toast(`Added “${t.title}” to queue`); } },
    { icon: I.playlist, label: 'Add to playlist…', fn: () => playlistPicker([t.id], x, y) },
    ...(opts.extra || []),
    '-',
    !opts.noAlbumLink && { icon: I.album, label: 'Go to album', fn: () => openAlbum(t.album_id) },
    { icon: I.edit, label: 'Edit song info…', fn: () => openEditSong(t.id) },
    { icon: I.folder, label: 'Show in folder', fn: () => api.showTrackFile(t.id) },
  ].filter(Boolean));
}

// Queue list
$('#np-queue').addEventListener('click', (e) => {
  const row = e.target.closest('.trow');
  if (!row) return;
  const i = +row.dataset.qi;
  if (e.target.closest('.rm')) removeFromQueue(i); else playIndex(i);
});

// Context menu
function showMenu(x, y, items) {
  const m = $('#ctxmenu');
  m.innerHTML = items.map((it, i) => (it === '-' ? '<hr>' : `<button data-i="${i}">${it.icon || ''}${esc(it.label)}</button>`)).join('');
  m.classList.remove('hidden');
  const r = m.getBoundingClientRect();
  m.style.left = `${Math.min(x, innerWidth - r.width - 8)}px`;
  m.style.top = `${Math.min(y, innerHeight - r.height - 8)}px`;
  m.onclick = (e) => { const b = e.target.closest('button'); if (b) { hideMenu(); items[+b.dataset.i].fn(); } };
}
function hideMenu() { $('#ctxmenu').classList.add('hidden'); }
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#ctxmenu')) hideMenu(); });
window.addEventListener('blur', hideMenu);

function albumMenu(id, x, y) {
  const a = state.albumById.get(id);
  showMenu(x, y, [
    { icon: I.play, label: 'Play', fn: () => playAlbum(id) },
    { icon: I.shuffle, label: 'Shuffle', fn: () => playAlbum(id, 0, true) },
    { icon: I.playNext, label: 'Play next', fn: () => queueAlbum(id, true) },
    { icon: I.addQueue, label: 'Add to queue', fn: () => queueAlbum(id, false) },
    { icon: I.playlist, label: 'Add to playlist…', fn: async () => playlistPicker((await api.getAlbumTracks(id)).map((t) => t.id), x, y) },
    '-',
    { icon: a?.favorite ? I.heart : I.heartO, label: a?.favorite ? 'Remove from favorites' : 'Add to favorites', fn: () => toggleFavorite(id) },
    a && { icon: I.disc, label: shelfUI.forAlbum(a) ? 'Take off the CD shelf' : 'Put on the CD shelf', fn: () => shelfUI.toggleAlbum(a) },
    { icon: I.edit, label: 'Edit info & cover…', fn: () => openEditAlbum(id) },
    { icon: I.wrench, label: 'Fix tags from MusicBrainz…', fn: () => openTagFix(id) },
    { icon: I.album, label: `Release type: ${kindOf(a)}…`, fn: () => kindMenu(id, x, y) },
    { icon: I.drag, label: 'Reorder songs…', fn: async () => { await openAlbum(id); enterReorder(); } },
    { icon: I.person, label: 'Go to artist', fn: () => goArtist(a.artist) },
    { icon: I.folder, label: 'Show in folder', fn: () => api.showAlbumFolder(id) },
  ]);
}

// ---------------------------------------------------------------------------
// Keyboard & media keys
// ---------------------------------------------------------------------------
document.addEventListener('keydown', (e) => {
  const typing = e.target.matches('input, select, textarea');
  if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); if (document.body.classList.contains('mini')) toggleMini(false); $('#search').focus(); $('#search').select(); return; }
  if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); navGo(e.key === 'ArrowLeft' ? -1 : 1); return; }
  if (!typing && (e.key === '?' || e.key === 'F1')) { e.preventDefault(); openShortcuts(); return; }
  if (e.key === 'Escape') {
    if (!$('#ctxmenu').classList.contains('hidden')) return hideMenu();
    if (!$('#prompt-modal').classList.contains('hidden')) return closePrompt(null);
    if (cdUI.closeFace() || shelfUI.close()) return;
    if (!$('#smart-modal').classList.contains('hidden')) return closeSmartEditor();
    if (!$('#artist-photo-modal').classList.contains('hidden')) return closeArtistPhoto();
    if (!$('#tagfix-modal').classList.contains('hidden')) return closeTagFix();
    if (!$('#tagfix-list').classList.contains('hidden')) return $('#tagfix-list').classList.add('hidden');
    if (eqUI.isOpen()) return eqUI.close();
    if (!$('#song-modal').classList.contains('hidden')) return closeEditSong();
    if (!$('#edit-modal').classList.contains('hidden')) return closeEdit();
    if (!$('#settings').classList.contains('hidden')) return closeSettings();
    if (typing) { e.target.blur(); return; }
    if (!$('#focus').classList.contains('hidden')) return closeFocus();
    if (!$('#nowplaying').classList.contains('hidden')) return closeNowPlaying();
    if (state.reordering) return exitReorder(false);
    if (state.view === 'album' || state.view === 'duplicates') return showView(state.prevView);
    return;
  }
  if (typing) return;
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if (e.key === 'ArrowRight' && e.ctrlKey) next();
  else if (e.key === 'ArrowLeft' && e.ctrlKey) prev();
  else if (e.key === 'ArrowRight') engine.seek(engine.position() + 5);
  else if (e.key === 'ArrowLeft') engine.seek(Math.max(0, engine.position() - 5));
  else if (e.key === 'ArrowUp') { e.preventDefault(); setVolume(state.volume + 0.05); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); setVolume(state.volume - 0.05); }
  else if (e.key.toLowerCase() === 's') setShuffle(!state.shuffle);
  else if (e.key.toLowerCase() === 'r') cycleRepeat();
  else if (e.key.toLowerCase() === 'm') toggleMini();
  else if (e.key.toLowerCase() === 'q') { closeFocus(); toggleNowPlaying(); }
  else if (e.key.toLowerCase() === 'f' && !e.ctrlKey) ($('#focus').classList.contains('hidden') ? openFocus() : closeFocus());
  else if (e.key === 'F11') { e.preventDefault(); toggleFullscreen(); }
  else if (e.key.toLowerCase() === 'l' && !e.ctrlKey) { if (focusOpen()) setLyricsOn(!state.lyricsOn); else $('#btn-lyrics').click(); }
  else if (e.key.toLowerCase() === 'e' && !e.ctrlKey) eqUI.toggle();
});

// A silent looping <audio> element makes Windows treat the app as a media player,
// which enables the hardware media keys and the Windows media overlay.
function silentWavUrl() {
  const rate = 8000, n = rate; // 1 second
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
$('#session-keepalive').src = silentWavUrl();
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', () => (engine.cur ? engine.resume() : togglePlay()));
  ms.setActionHandler('pause', () => engine.pause());
  ms.setActionHandler('stop', () => engine.pause());
  ms.setActionHandler('previoustrack', prev);
  ms.setActionHandler('nexttrack', next);
  ms.setActionHandler('seekto', (d) => engine.seek(d.seekTime));
  try { ms.setActionHandler('seekbackward', (d) => engine.seek(Math.max(0, engine.position() - (d.seekOffset || 10)))); } catch {}
  try { ms.setActionHandler('seekforward', (d) => engine.seek(engine.position() + (d.seekOffset || 10))); } catch {}
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
// ---------- Settings tabs, keyboard shortcuts & info ----------
const SHORTCUTS = [
  ['Playback', [
    ['Space', 'Play / pause'],
    ['Ctrl + →', 'Next song'],
    ['Ctrl + ←', 'Previous song (or restart)'],
    ['→ / ←', 'Skip forward / back 5 seconds'],
    ['↑ / ↓', 'Volume up / down'],
    ['Mouse wheel', 'Volume (over the right of the player bar, or anywhere on the mini player)'],
    ['S', 'Shuffle on / off'],
    ['R', 'Repeat: off → all → one'],
  ]],
  ['Views', [
    ['F', 'Focus mode'],
    ['L', 'Lyrics'],
    ['Q', 'Now playing & queue'],
    ['E', 'Equalizer'],
    ['M', 'Mini player'],
    ['F11', 'Full screen'],
    ['Ctrl + F', 'Search'],
  ]],
  ['Getting around', [
    ['Mouse back / forward', 'Previous / next page'],
    ['Alt + ← / →', 'Previous / next page'],
    ['Esc', 'Close the open panel, or go back'],
    ['? or F1', 'This list'],
  ]],
  ['Equalizer', [
    ['Drag a dot', 'Boost or cut that band'],
    ['Double-click a dot', 'Reset that band'],
    ['Scroll on a dot', 'Fine-tune by 0.5 dB'],
    ['Hold “Hold to hear original”', 'Compare with the equalizer off'],
  ]],
];
function renderShortcuts() {
  const keys = (k) => k.split(/(\s\+\s|\s\/\s|\sor\s)/).map((p) => (/^\s(\+|\/|or)\s$/.test(p) ? `<span class="kplus">${esc(p.trim())}</span>` : `<kbd>${esc(p)}</kbd>`)).join('');
  $('#shortcut-list').innerHTML = SHORTCUTS.map(([group, rows]) => `<div class="sc-group"><h4>${esc(group)}</h4>
    ${rows.map(([k, what]) => `<div class="sc-row"><span class="sc-keys">${keys(k)}</span><span class="sc-what">${esc(what)}</span></div>`).join('')}</div>`).join('');
}
async function renderAbout() {
  const i = await api.appInfo();
  const tracks = state.albums.reduce((s, a) => s + (a.track_count || 0), 0);
  $('#about-box').innerHTML = `
    <div class="about-row"><img src="icon.png" alt=""><div><b>Jewl</b> ${esc(i.version)}<div class="hint">Electron ${esc(i.electron)}</div></div></div>
    <div class="about-kv"><span>Library</span><span>${state.albums.length} releases · ${tracks.toLocaleString()} songs</span></div>
    <div class="about-kv"><span>Music folder</span><button class="link-btn" data-open="${esc(i.folder || '')}">${esc(i.folder || 'Not set')}</button></div>
    <div class="about-kv"><span>Library data</span><button class="link-btn" data-open="${esc(i.data)}">${esc(i.data)}</button></div>`;
}
$('#about-box').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b?.dataset.open) api.openPath(b.dataset.open); });
function setSettingsPage(page) {
  document.querySelectorAll('#set-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.page === page));
  document.querySelectorAll('.set-page').forEach((p) => { p.hidden = p.dataset.page !== page; });
  if (page === 'info') { renderShortcuts(); renderAbout(); renderHotkeys(); }
  $('#settings .modal-card').scrollTop = 0;
}
$('#set-tabs').onclick = (e) => { const b = e.target.closest('button[data-page]'); if (b) setSettingsPage(b.dataset.page); };
function openShortcuts() { openSettings(); setSettingsPage('info'); }

function openSettings() {
  setSettingsPage('general');
  $('#folder-path').textContent = state.folder || 'Not set';
  $('#folder-path').title = state.folder || '';
  const tracks = state.albums.reduce((s, a) => s + (a.track_count || 0), 0);
  const singles = state.albums.filter(isSingle).length;
  $('#lib-stats').textContent = `${state.albums.length - singles} albums · ${singles} singles & EPs · ${tracks} tracks · ${state.albums.filter((a) => !a.has_cover).length} without cover`;
  syncSeg();
  api.discordEnabled().then((v) => { $('#discord-on').checked = v !== false; });
  renderBackgroundSettings();
  renderSmartSettings();
  api.getSetting('discordArt', true).then((v) => { $('#discord-art').checked = v !== false; });
  api.discordStatus().then(showDiscordStatus);
  renderOutputSelect();
  $('#settings').classList.remove('hidden');
}
function closeSettings() { $('#settings').classList.add('hidden'); if (hkRecording) { hkRecording = null; api.pauseHotkeys(false); } }
function syncSeg() {
  document.querySelectorAll('#theme-seg button').forEach((b) => b.classList.toggle('active', b.dataset.theme === state.theme));
  document.querySelectorAll('#tint-seg button').forEach((b) => b.classList.toggle('active', (b.dataset.tint === 'on') === state.tint));
  document.querySelectorAll('#sync-seg button').forEach((b) => b.classList.toggle('active', (b.dataset.sync === 'on') === !!state.albumSync));
}
function applyTheme() {
  document.body.classList.toggle('light', state.theme === 'light');
  document.body.classList.toggle('notint', !state.tint);
  api.setTheme(state.theme === 'light');
  refreshColors();
}
$('#settings-btn').onclick = openSettings;
$('#settings-close').onclick = closeSettings;
$('#settings').addEventListener('click', (e) => { if (e.target.id === 'settings') closeSettings(); });
$('#theme-seg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; state.theme = b.dataset.theme; api.setSetting('theme', state.theme); applyTheme(); syncSeg(); };
$('#sync-seg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; state.albumSync = b.dataset.sync === 'on'; api.setSetting('albumSync', state.albumSync); refreshColors(); syncSeg(); };
$('#tint-seg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; state.tint = b.dataset.tint === 'on'; api.setSetting('tint', state.tint); applyTheme(); syncSeg(); };
$('#folder-change').onclick = chooseFolder;
$('#rescan-btn').onclick = () => { api.rescan(); closeSettings(); };
$('#setup-choose').onclick = chooseFolder;

async function chooseFolder() {
  const f = await api.chooseFolder();
  if (!f) return;
  state.folder = f;
  state.scanning = true;
  closeSettings();
  showView('albums');
}

// ---------------------------------------------------------------------------
// Scanning progress
// ---------------------------------------------------------------------------
let scanHideTimer;
api.onScanProgress((p) => {
  const t = $('#scan-toast');
  clearTimeout(scanHideTimer);
  if (p.phase === 'done') {
    state.scanning = false;
    if (p.total > 0) {
      $('#scan-text').textContent = `Library updated · ${p.total} track${p.total === 1 ? '' : 's'} added or changed`;
      $('#scan-fill').style.width = '100%';
      scanHideTimer = setTimeout(() => t.classList.add('hidden'), 2500);
    } else t.classList.add('hidden');
    if (!state.albums.length && state.view === 'albums') renderAlbums();
    return;
  }
  state.scanning = true;
  if (p.phase === 'listing') {
    // Only show the toast once we know there is work to do (keeps quiet startup rescans invisible).
    $('#scan-text').textContent = 'Looking for music…';
    $('#scan-fill').style.width = '0%';
    if (!state.albums.length) t.classList.remove('hidden');
  } else {
    t.classList.remove('hidden');
    $('#scan-text').textContent = `Adding music… ${p.done.toLocaleString()} / ${p.total.toLocaleString()}`;
    $('#scan-fill').style.width = `${p.total ? (p.done / p.total) * 100 : 0}%`;
  }
});

api.onLibraryChanged(async () => {
  await loadAlbums();
  // Refresh album objects referenced by the detail view
  if (state.detailAlbum) state.detailAlbum = state.albumById.get(state.detailAlbum.id) || state.detailAlbum;
  if (state.view === 'setup') showView('albums'); else rerenderCurrentView();
  updateNowPlaying();
});

// ---------------------------------------------------------------------------
// Persisted player state (resume on launch)
// ---------------------------------------------------------------------------
function snapshot() {
  return {
    ids: state.queue.map((t) => t.id),
    orig: state.original.map((t) => state.queue.indexOf(t)),
    index: state.index,
    pos: engine.position(),
    source: state.source || null,
  };
}
// A CD can't be resumed later, so the queue from before it is kept instead.
const canResume = () => state.queue.length && !state.queue.some((t) => t.cd);
function saveState() { if (canResume()) api.setSetting('playerState', snapshot()); }
setInterval(() => { if (engine.playing) saveState(); }, 5000);
window.addEventListener('beforeunload', () => { finishListen(); if (canResume()) api.setSettingSync('playerState', snapshot()); });

async function restoreState() {
  const s = await api.getSetting('playerState');
  if (!s?.ids?.length) return;
  const tracks = await api.getTracks(s.ids);
  if (!tracks.length) return;
  // getTracks drops missing files; rebuild queue in order
  const byId = new Map(tracks.map((t) => [t.id, t]));
  const queue = s.ids.map((id) => byId.get(id)).filter(Boolean).map((t) => ({ ...t }));
  const curId = s.ids[s.index];
  let index = queue.findIndex((t) => t.id === curId);
  const pos = index >= 0 ? s.pos || 0 : 0;
  if (index < 0) index = 0;
  state.queue = queue;
  const orig = (s.orig || []).map((qi) => queue[qi]).filter(Boolean);
  state.original = orig.length === queue.length ? orig : queue.slice();
  state.source = s.source || null;
  state.resuming = true;
  playIndex(index, pos, false);
  state.resuming = false;
}

// ---------------------------------------------------------------------------
// Listening time (for stats)
// ---------------------------------------------------------------------------
function finishListen() {
  const l = state.listen;
  state.listen = null;
  if (l?.id) api.updatePlaySeconds(l.id, l.secs);
}
setInterval(() => { const l = state.listen; if (l?.id && engine.playing) api.updatePlaySeconds(l.id, l.secs); }, 15000);

// Re-sync Discord whenever you jump around in a song.
const rawSeek = engine.seek.bind(engine);
engine.seek = (t) => { rawSeek(t); updateDiscord(); };

// ---------------------------------------------------------------------------
// Small helpers: cover for any object, text prompt, tooltip, drag-sort
// ---------------------------------------------------------------------------
const coverFor = (o) => (o?.has_cover ? `media://cover/${o.id}?v=${o.cover_v}&s=96` : null);
const imgOrNote = (u, cls = '') => (u ? `<img class="${cls}" src="${u}" loading="lazy" alt="">` : `<div class="${cls} noart">${I.note}</div>`);
const fmtHours = (s) => { s = Math.round(s || 0); if (s > 0 && s < 60) return `${s} sec`; const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} h ${m} min` : `${m} min`; };
const words = () => state.search.toLowerCase().split(/\s+/).filter(Boolean);

let promptResolve = null;
function promptText(title, value = '') {
  $('#prompt-title').textContent = title;
  $('#prompt-input').value = value;
  $('#prompt-modal').classList.remove('hidden');
  setTimeout(() => { $('#prompt-input').focus(); $('#prompt-input').select(); }, 0);
  return new Promise((r) => { promptResolve = r; });
}
function closePrompt(v) {
  $('#prompt-modal').classList.add('hidden');
  const r = promptResolve; promptResolve = null;
  r?.(v);
}
$('#prompt-ok').onclick = () => closePrompt($('#prompt-input').value.trim() || null);
$('#prompt-cancel').onclick = () => closePrompt(null);
$('#prompt-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') closePrompt(e.target.value.trim() || null); });

const tip = $('#tooltip');
document.addEventListener('mousemove', (e) => {
  const el = e.target.closest?.('[data-tip]');
  if (!el) { tip.classList.add('hidden'); return; }
  tip.innerHTML = el.dataset.tip;
  tip.classList.remove('hidden');
  const r = tip.getBoundingClientRect();
  tip.style.left = `${Math.min(e.clientX + 12, innerWidth - r.width - 8)}px`;
  tip.style.top = `${Math.max(8, e.clientY - r.height - 12)}px`;
});

function enableDragSort(container, onReorder) {
  let dragEl = null;
  const clear = () => container.querySelectorAll('.drop-before,.drop-after').forEach((r) => r.classList.remove('drop-before', 'drop-after'));
  container.addEventListener('dragstart', (e) => {
    const r = e.target.closest('.trow');
    if (!r || r.getAttribute('draggable') !== 'true') return;
    dragEl = r;
    r.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', r.dataset.i || '');
  });
  container.addEventListener('dragover', (e) => {
    if (!dragEl) return;
    e.preventDefault();
    clear();
    const r = e.target.closest('.trow');
    if (r && r !== dragEl) {
      const rect = r.getBoundingClientRect();
      r.classList.add(e.clientY > rect.top + rect.height / 2 ? 'drop-after' : 'drop-before');
    }
  });
  container.addEventListener('drop', (e) => {
    e.preventDefault();
    const r = e.target.closest('.trow');
    if (dragEl && r && r !== dragEl) {
      r.parentNode.insertBefore(dragEl, r.classList.contains('drop-after') ? r.nextSibling : r);
      onReorder();
    }
    clear();
  });
  container.addEventListener('dragend', () => { dragEl?.classList.remove('dragging'); dragEl = null; clear(); });
}

// ---------------------------------------------------------------------------
// Reorder songs in an album
// ---------------------------------------------------------------------------
function enterReorder() {
  if (!state.detailAlbum) return;
  state.reordering = true;
  $('#reorder-bar').classList.remove('hidden');
  $('#tracklist').classList.add('reordering');
  renderTracklist();
  document.querySelectorAll('#tracklist .trow').forEach((r) => r.setAttribute('draggable', 'true'));
}
function exitReorder(rerender = true) {
  if (!state.reordering) return;
  state.reordering = false;
  $('#reorder-bar').classList.add('hidden');
  $('#tracklist').classList.remove('reordering');
  if (rerender) renderTracklist();
}
enableDragSort($('#tracklist'), () => {
  document.querySelectorAll('#tracklist .trow .n').forEach((n, i) => { n.textContent = i + 1; });
});
$('#reorder-cancel').onclick = () => exitReorder(true);
$('#reorder-save').onclick = async () => {
  const ids = [...document.querySelectorAll('#tracklist .trow')].map((r) => +r.dataset.tid);
  await api.setTrackOrder(state.detailAlbum.id, ids);
  exitReorder(false);
  toast('Song order saved');
  openAlbum(state.detailAlbum.id, true);
};
$('#reorder-reset').onclick = async () => {
  await api.resetTrackOrder(state.detailAlbum.id);
  exitReorder(false);
  toast('Back to the order from the tags');
  openAlbum(state.detailAlbum.id, true);
};

// ---------------------------------------------------------------------------
// Edit album (info + cover)
// ---------------------------------------------------------------------------
let editAlbumId = null, editCoverUrl = null, editKind = '';
function syncEditKind() { document.querySelectorAll('#edit-kind button').forEach((b) => b.classList.toggle('active', b.dataset.kind === editKind)); }
$('#edit-kind').onclick = (e) => { const b = e.target.closest('button'); if (b) { editKind = b.dataset.kind; syncEditKind(); } };
async function openEditAlbum(id) {
  const a = state.albumById.get(id);
  if (!a) return;
  editAlbumId = id;
  editCoverUrl = null;
  $('#edit-title').value = a.title;
  $('#edit-artist').value = a.artist;
  $('#edit-year').value = a.year || '';
  editKind = a.custom_kind || '';
  syncEditKind();
  $('#edit-kind-hint').textContent = `Currently: ${kindOf(a)} (${kindReason(a)}).`;
  const u = coverUrl(a, 600);
  if (u) $('#edit-cover-img').src = u; else $('#edit-cover-img').removeAttribute('src');
  $('#cover-query').value = `${a.artist === 'Various Artists' ? '' : a.artist} ${a.title}`.trim();
  $('#cover-results').innerHTML = '';
  $('#write-files').checked = !!(await api.getSetting('writeTags', false));
  await openLook(a);
  await refreshFilesStatus();
  $('#edit-modal').classList.remove('hidden');
  if (!a.has_cover) searchCoversUI();
}
async function refreshFilesStatus() {
  const e = await api.getAlbumEdit(editAlbumId);
  const pending = e?.pending || [];
  $('#files-status').innerHTML = pending.length
    ? `<b>Saved in the app only</b>, not in the files yet:<br>${pending.map((l) => `· ${esc(l)}`).join('<br>')}`
    : 'The files match what the app shows.';
  $('#write-now').classList.toggle('hidden', !pending.length);
  $('#undo-write').classList.toggle('hidden', !e?.backupAt);
  if (e?.backupAt) $('#undo-write').textContent = `Undo file change from ${new Date(e.backupAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
}
// After writing tags the album can get a new id (e.g. a new album artist), so follow it.
async function afterFileWrite(r, verb) {
  if (r?.cancelled || r?.nothing) return false;
  if (r.failed?.length) toast(`${verb} ${r.written ?? r.restored} file(s); ${r.failed.length} couldn’t be changed (in use or read-only?)`);
  else toast(`${verb} ${r.written ?? r.restored} file${(r.written ?? r.restored) === 1 ? '' : 's'}`);
  await loadAlbums();
  editAlbumId = r.newId;
  if (state.view === 'album') openAlbum(r.newId, true);
  state.songs = null;
  return true;
}
$('#write-files').onchange = (e) => api.setSetting('writeTags', e.target.checked);
$('#write-now').onclick = async () => {
  const r = await api.writeAlbumToFiles(editAlbumId);
  if (await afterFileWrite(r, 'Updated tags in')) await refreshFilesStatus();
};
$('#undo-write').onclick = async () => {
  const r = await api.undoFileWrite(editAlbumId);
  if (await afterFileWrite(r, 'Restored the original tags in')) { closeEdit(); }
};
function closeEdit() { $('#edit-modal').classList.add('hidden'); editAlbumId = null; }

// ---- Album page look (colour + banner) ----
const bannerUrl = (a) => (a?.has_banner ? `media://banner/${a.id}?v=${a.banner_v}` : null);
function renderHeroBanner(a) {
  const img = $('#hero-banner'), hero = $('.album-hero');
  const u = bannerUrl(a);
  hero.classList.toggle('has-banner', !!u);
  if (u) { if (img.getAttribute('src') !== u) img.src = u; img.style.objectPosition = `50% ${a.banner_pos ?? 50}%`; }
  else img.removeAttribute('src');
}
const look = { mode: 'auto', color: '#8b7cff', autoRgb: null };
function syncLookUI() {
  const a = state.albumById.get(editAlbumId);
  document.querySelectorAll('#look-color-mode button').forEach((b) => b.classList.toggle('active', b.dataset.mode === look.mode));
  $('#look-color').disabled = look.mode !== 'custom';
  $('#look-color').value = look.color;
  const has = !!a?.has_banner;
  $('#look-banner-remove').classList.toggle('hidden', !has);
  $('#look-pos-row').classList.toggle('hidden', !has);
  $('#look-banner-pick').textContent = has ? 'Change image…' : 'Choose image…';
  const pv = $('#look-preview');
  const rgb = look.mode === 'custom' ? hexToRgb(look.color) : look.autoRgb;
  if (rgb) pv.style.setProperty('--lp-rgb', rgb.join(',')); else pv.style.removeProperty('--lp-rgb');
  const cu = a && coverUrl(a, 120);
  pv.style.setProperty('--lp-cover', cu ? `url("${cu}")` : 'none');
  pv.classList.toggle('banner', has);
  if (has) { $('#look-preview-img').src = bannerUrl(a); $('#look-preview-img').style.objectPosition = `50% ${$('#look-banner-pos').value}%`; }
}
async function showBannerSize(a) {
  const info = $('#look-banner-info');
  info.textContent = '';
  if (!a?.has_banner) return;
  const img = new Image();
  img.onload = () => {
    const w = img.naturalWidth, h = img.naturalHeight;
    info.textContent = `${w} × ${h}${w < 1920 ? ' · a bit small, may look blurry on big screens' : ''}`;
  };
  img.src = bannerUrl(a);
}
async function openLook(a) {
  look.mode = a.custom_color ? 'custom' : 'auto';
  const auto = await analyzeCover(a);
  look.autoRgb = auto?.tintHero || null;
  look.color = a.custom_color || (look.autoRgb ? rgbToHex(look.autoRgb) : '#8b7cff');
  $('#look-banner-pos').value = a.banner_pos ?? 50;
  syncLookUI();
  showBannerSize(a);
}
async function saveLook(id, a) {
  const ch = {};
  const color = look.mode === 'custom' ? look.color : null;
  if ((color || null) !== (a.custom_color || null)) ch.color = color;
  const pos = +$('#look-banner-pos').value;
  if (a.has_banner && pos !== (a.banner_pos ?? 50)) ch.bannerPos = pos;
  if (Object.keys(ch).length) await api.setAlbumLook(id, ch);
}
$('#look-color-mode').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; look.mode = b.dataset.mode; syncLookUI(); };
$('#look-color').oninput = (e) => { look.color = e.target.value; syncLookUI(); };
$('#look-banner-pos').oninput = (e) => { $('#look-preview-img').style.objectPosition = `50% ${e.target.value}%`; };
$('#look-banner-pick').onclick = async () => {
  const id = editAlbumId;
  const r = await api.setBannerFile(id);
  if (!r) return;
  await loadAlbums();
  const a = state.albumById.get(id);
  $('#look-banner-pos').value = a?.banner_pos ?? 50;
  syncLookUI();
  showBannerSize(a);
  if (state.view === 'album' && state.detailAlbum?.id === id) renderHeroBanner(a);
  toast('Banner added');
};
$('#look-banner-remove').onclick = async () => {
  const id = editAlbumId;
  await api.removeBanner(id);
  await loadAlbums();
  syncLookUI();
  showBannerSize(null);
  if (state.view === 'album' && state.detailAlbum?.id === id) renderHeroBanner(state.albumById.get(id));
  toast('Banner removed');
};
async function searchCoversUI() {
  const box = $('#cover-results');
  box.innerHTML = '<div class="hint">Searching…</div>';
  try {
    const res = await api.searchCovers(editAlbumId, { artist: '', title: $('#cover-query').value.trim() });
    box.innerHTML = res.length ? res.map((r, i) => `<div class="cr" data-i="${i}" title="${esc(r.title)} — ${esc(r.artist)}">
      <img src="${esc(r.thumb)}" alt=""><div class="ct">${esc(r.title)}</div><div class="ca">${esc(r.artist)}${r.year ? ' · ' + r.year : ''}</div></div>`).join('')
      : '<div class="hint">No covers found. Try different words.</div>';
    box.onclick = (e) => {
      const el = e.target.closest('.cr');
      if (!el) return;
      box.querySelectorAll('.cr').forEach((x) => x.classList.toggle('sel', x === el));
      editCoverUrl = res[+el.dataset.i].url;
      $('#edit-cover-img').src = res[+el.dataset.i].thumb;
    };
  } catch (e) { box.innerHTML = `<div class="hint">Couldn't search: ${esc(e.message)}</div>`; }
}
$('#cover-search').onclick = searchCoversUI;
$('#cover-query').addEventListener('keydown', (e) => { if (e.key === 'Enter') searchCoversUI(); });
$('#edit-cancel').onclick = closeEdit;
$('#edit-modal').addEventListener('click', (e) => { if (e.target.id === 'edit-modal') closeEdit(); });
// Paste a copied picture as the cover or the banner.
async function pasteAlbumImage(target) {
  const id = editAlbumId;
  if (!id) return;
  const r = await api.pasteAlbumImage(id, target);
  if (r?.error) { toast(r.error); return; }
  await loadAlbums();
  const a = state.albumById.get(id);
  if (target === 'banner') {
    $('#look-banner-pos').value = a?.banner_pos ?? 50;
    syncLookUI();
    showBannerSize(a);
    if (state.view === 'album' && state.detailAlbum?.id === id) renderHeroBanner(a);
    toast("Banner pasted");
  } else {
    $('#edit-cover-img').src = coverUrl(a, 600);
    editCoverUrl = null;
    syncLookUI();
    toast('Cover pasted');
  }
}
$('#edit-cover-paste').onclick = () => pasteAlbumImage('cover');
$('#look-banner-paste').onclick = () => pasteAlbumImage('banner');
// Ctrl+V in Edit album (outside a text box): ask whether it's the cover or the banner.
document.addEventListener('keydown', (e) => {
  if ($('#edit-modal').classList.contains('hidden') || !(e.ctrlKey && e.key.toLowerCase() === 'v')) return;
  if (e.target.matches('input[type=text], input:not([type]), textarea')) return;
  e.preventDefault();
  e.stopPropagation();
  const r = $('#edit-modal .modal-card').getBoundingClientRect();
  showMenu(r.left + r.width / 2 - 100, r.top + 120, [
    { icon: I.album, label: 'Use as album cover', fn: () => pasteAlbumImage('cover') },
    { icon: I.edit, label: 'Use as banner', fn: () => pasteAlbumImage('banner') },
  ]);
}, true);
$('#edit-cover-file').onclick = async () => {
  if (await api.setCoverFile(editAlbumId)) {
    await loadAlbums();
    const a = state.albumById.get(editAlbumId);
    $('#edit-cover-img').src = coverUrl(a, 600);
    editCoverUrl = null;
    toast('Cover updated');
  }
};
$('#edit-save').onclick = async () => {
  const id = editAlbumId, a = state.albumById.get(id);
  const title = $('#edit-title').value.trim(), artist = $('#edit-artist').value.trim(), year = $('#edit-year').value.trim();
  if (!title || !artist) { toast('Title and artist can’t be empty'); return; }
  const btn = $('#edit-save');
  btn.disabled = true;
  btn.textContent = editCoverUrl ? 'Downloading cover…' : 'Saving…';
  try {
    const changed = {};
    if (title !== a.title) changed.title = title;
    if (artist !== a.artist) changed.artist = artist;
    if (String(year) !== String(a.year || '')) changed.year = year;
    if (Object.keys(changed).length) await api.setAlbumInfo(id, changed);
    if (editKind !== (a.custom_kind || '')) await api.setAlbumKind(id, editKind || null);
    if (editCoverUrl) await api.setCoverUrl(id, editCoverUrl);
    await saveLook(id, a);
    if ($('#write-files').checked) {
      btn.textContent = 'Writing to files…';
      const r = await api.writeAlbumToFiles(id);
      if (r?.cancelled) { toast('Saved in the app only'); closeEdit(); return; }
      closeEdit();
      if (!(await afterFileWrite(r, 'Saved changes into'))) toast('Album updated');
      return;
    }
    closeEdit();
    toast('Album updated');
  } catch (e) { toast(`Couldn't save: ${e.message}`); }
  finally { btn.disabled = false; btn.textContent = 'Save'; }
};
$('#edit-reset').onclick = async () => {
  if (!confirm('Reset the title, artist, year and song order to what the files say?')) return;
  await api.resetAlbum(editAlbumId);
  closeEdit();
  toast('Edits reset');
};
$('#edit-reorder').onclick = async () => { const id = editAlbumId; closeEdit(); await openAlbum(id); enterReorder(); };
$('#hero-edit').onclick = () => state.detailAlbum && openEditAlbum(state.detailAlbum.id);

// ---------------------------------------------------------------------------
// Edit one song (written straight into its file)
// ---------------------------------------------------------------------------
const SONG_FIELDS = { title: 'title', artist: 'artist', album: 'album', albumArtist: 'albumartist', track: 'track_no', disc: 'disc_no', year: 'year' };
const songInput = (k) => $(`#song-${k.toLowerCase()}`);
let editSong = null;
async function openEditSong(id) {
  const t = await api.getSongEdit(id);
  if (!t) { toast('Couldn’t find that song'); return; }
  editSong = t;
  for (const [k, col] of Object.entries(SONG_FIELDS)) songInput(k).value = t[col] ?? '';
  $('#song-file').textContent = t.path;
  syncSongUndo();
  $('#song-modal').classList.remove('hidden');
  songInput('title').focus();
  songInput('title').select();
}
function syncSongUndo() {
  const u = $('#song-undo');
  u.classList.toggle('hidden', !editSong?.backupAt);
  if (editSong?.backupAt) u.title = `Put back the tags this file had before ${new Date(editSong.backupAt).toLocaleString()}`;
}
function closeEditSong() { $('#song-modal').classList.add('hidden'); editSong = null; }
// The song may have moved to another album (new album name), so refresh what's on screen.
async function afterSongWrite(id, r) {
  await loadAlbums();
  state.songs = null;
  if (state.view === 'album' && state.detailAlbum?.id === r.oldAlbumId) {
    openAlbum(state.albumById.has(r.oldAlbumId) ? r.oldAlbumId : r.newId, true);
  }
  const [fresh] = await api.getTracks([id]);
  if (fresh) for (const q of state.queue) if (q.id === id) Object.assign(q, fresh);
  updateNowPlaying();
}
$('#song-save').onclick = async () => {
  if (!editSong) return;
  const info = {};
  for (const [k, col] of Object.entries(SONG_FIELDS)) {
    const v = songInput(k).value.trim();
    if (v !== String(editSong[col] ?? '')) info[k] = v;
  }
  if ('title' in info && !info.title) { toast('The title can’t be empty'); return; }
  for (const k of ['track', 'disc', 'year']) if (info[k] && !/^\d+$/.test(info[k])) { toast(`${k === 'year' ? 'Year' : k === 'track' ? 'Track #' : 'Disc #'} must be a number`); return; }
  if (!Object.keys(info).length) { closeEditSong(); return; }
  const id = editSong.id, btn = $('#song-save');
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    const r = await api.writeSong(id, info);
    if (r.failed?.length) { toast(`Couldn’t change the file (in use or read-only?): ${r.failed[0].error}`); return; }
    closeEditSong();
    toast('Song info saved');
    await afterSongWrite(id, r);
  } catch (e) { toast(`Couldn’t save: ${e.message}`); }
  finally { btn.disabled = false; btn.textContent = 'Save'; }
};
$('#song-undo').onclick = async () => {
  if (!editSong) return;
  const id = editSong.id;
  const r = await api.undoSongWrite(id);
  if (r.failed?.length) { toast(`Couldn’t restore the file: ${r.failed[0].error}`); return; }
  if (!r.restored) { toast('Nothing to undo'); return; }
  toast('Restored the previous song info');
  await afterSongWrite(id, r);
  openEditSong(id);
};
$('#song-cancel').onclick = closeEditSong;
$('#song-modal').addEventListener('click', (e) => { if (e.target.id === 'song-modal') closeEditSong(); });
$('#song-modal').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) $('#song-save').click(); });

// ---------------------------------------------------------------------------
// Songs view
// ---------------------------------------------------------------------------
state.songSort = { key: 'artist', asc: true };
state.songs = null;
api.onLibraryChanged(() => { state.songs = null; });
function songsList() {
  const w = words();
  const list = (state.songs || []).filter((t) => !w.length || w.every((x) => `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(x)));
  const { key, asc } = state.songSort;
  const s = asc ? 1 : -1;
  const cmp = {
    title: (a, b) => sortKey(a.title).localeCompare(sortKey(b.title)),
    artist: (a, b) => sortKey(a.album_artist).localeCompare(sortKey(b.album_artist)) || sortKey(a.album).localeCompare(sortKey(b.album)) || (a.disc_no - b.disc_no) || ((a.track_no ?? 999) - (b.track_no ?? 999)),
    album: (a, b) => sortKey(a.album).localeCompare(sortKey(b.album)) || (a.disc_no - b.disc_no) || ((a.track_no ?? 999) - (b.track_no ?? 999)),
    added: (a, b) => (a.added_at || 0) - (b.added_at || 0),
    plays: (a, b) => (a.play_count || 0) - (b.play_count || 0),
    duration: (a, b) => (a.duration || 0) - (b.duration || 0),
  }[key];
  return list.sort((a, b) => s * cmp(a, b));
}
async function renderSongs(keepScroll = false) {
  if (!state.songs) state.songs = await api.getAllTracks();
  const view = $('#view-songs'), scroll = view.scrollTop;
  const list = songsList();
  state.songsShown = list;
  $('#songs-count').textContent = `${list.length.toLocaleString()} song${list.length === 1 ? '' : 's'}`;
  document.querySelectorAll('#songs-head button').forEach((b) => {
    b.classList.toggle('active', b.dataset.sort === state.songSort.key);
    b.classList.toggle('asc', b.dataset.sort === state.songSort.key && state.songSort.asc);
  });
  view.scrollTop = keepScroll ? scroll : 0;
  songsWindow = null;
  paintSongRows(true);
}
// Only the rows on screen (plus a margin) are built, so huge libraries stay fast. Each row is 46 px tall.
const SONG_ROW = 46;
let songsWindow = null;
const songDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
function paintSongRows(force = false) {
  const list = state.songsShown || [];
  const body = $('#songs-body'), view = $('#view-songs');
  if (!list.length) { body.style.height = ''; body.innerHTML = '<div class="empty">No songs match your search.</div>'; return; }
  const top = Math.max(0, view.scrollTop - body.offsetTop);
  const from = Math.max(0, Math.floor(top / SONG_ROW) - 15);
  const to = Math.min(list.length, Math.ceil((top + view.clientHeight) / SONG_ROW) + 15);
  if (!force && songsWindow && from >= songsWindow[0] && to <= songsWindow[1]) return;
  songsWindow = [Math.max(0, from - 20), Math.min(list.length, to + 20)];
  const [a, b] = songsWindow;
  const cur = current();
  body.style.height = `${list.length * SONG_ROW}px`;
  body.innerHTML = `<div style="height:${a * SONG_ROW}px"></div>` + list.slice(a, b).map((t, k) => {
    const i = a + k;
    return `<div class="srow${cur && cur.id === t.id ? ' current' : ''}" data-i="${i}" data-tid="${t.id}">
    ${imgOrNote(coverUrl(t.album_id, 96), 'qart')}
    <div class="c t" title="${esc(t.title)}">${esc(t.title)}</div>
    <div class="c link" data-go="artist">${esc(t.artist)}</div>
    <div class="c link" data-go="album">${esc(t.album)}</div>
    <div class="c">${t.added_at ? songDate.format(t.added_at) : ''}</div>
    <div class="c num">${t.play_count || ''}</div>
    <div class="c num">${fmt(t.duration)}</div></div>`;
  }).join('');
}
let songsRaf = 0;
$('#view-songs').addEventListener('scroll', () => { cancelAnimationFrame(songsRaf); songsRaf = requestAnimationFrame(() => paintSongRows()); });
window.addEventListener('resize', () => { if (state.view === 'songs') paintSongRows(true); });
function markCurrentSong() {
  const cur = current();
  document.querySelectorAll('.srow').forEach((r) => r.classList.toggle('current', !!cur && +r.dataset.tid === cur.id));
}
$('#songs-head').onclick = (e) => {
  const b = e.target.closest('button[data-sort]');
  if (!b) return;
  const k = b.dataset.sort;
  state.songSort = state.songSort.key === k ? { key: k, asc: !state.songSort.asc } : { key: k, asc: !['added', 'plays', 'duration'].includes(k) };
  renderSongs();
};
$('#songs-body').addEventListener('click', (e) => {
  const row = e.target.closest('.srow');
  if (!row) return;
  const t = state.songsShown[+row.dataset.i];
  const go = e.target.closest('[data-go]')?.dataset.go;
  if (go === 'album') openAlbum(t.album_id);
  else if (go === 'artist') goArtist(t.album_artist);
  else if (e.target.closest('.qart')) playTracksAt(state.songsShown, +row.dataset.i);
});
$('#songs-body').addEventListener('dblclick', (e) => {
  const row = e.target.closest('.srow');
  if (row && !e.target.closest('[data-go]')) playTracksAt(state.songsShown, +row.dataset.i);
});
$('#songs-body').addEventListener('contextmenu', (e) => {
  const row = e.target.closest('.srow');
  if (!row) return;
  e.preventDefault();
  const i = +row.dataset.i;
  trackMenu(state.songsShown[i], e.clientX, e.clientY, { playFrom: () => playTracksAt(state.songsShown, i) });
});
$('#songs-shuffle').onclick = () => {
  const list = state.songsShown || [];
  if (!list.length) return;
  state.shuffle = true; updateShuffleBtn(); api.setSetting('shuffle', true);
  playTracksAt(list, Math.floor(Math.random() * list.length));
};

// ---------------------------------------------------------------------------
// Playlists
// ---------------------------------------------------------------------------
state.playlists = [];
state.plId = null;
state.plTracks = [];
function mosaicHtml(albumIds, cls = '') {
  const covers = albumIds.map((id) => coverUrl(id)).filter(Boolean);
  if (covers.length >= 4) return `<div class="pl-mosaic ${cls}">${covers.slice(0, 4).map((u) => `<img src="${u}" alt="">`).join('')}</div>`;
  if (covers.length) return `<div class="pl-mosaic one ${cls}"><img src="${covers[0]}" alt=""></div>`;
  return `<div class="pl-mosaic one ${cls}"><div class="noart">${I.queue}</div></div>`;
}
// ---------- Smart playlists ----------
// Built-in ones can be hidden (and brought back in Settings); you can also make your own from rules.
const SMART_BUILTIN = [
  { id: 'smart:most', name: 'Most played', desc: 'Your 50 most-played songs', rules: { minPlays: 1 }, sort: 'plays', limit: 50 },
  { id: 'smart:added', name: 'Recently added', desc: 'The newest songs in your library', rules: {}, sort: 'added', limit: 100 },
  { id: 'smart:forgotten', name: 'Forgotten favorites', desc: 'Played 3+ times, but not in the last 30 days', rules: { minPlays: 3, notPlayedDays: 30 }, sort: 'plays', limit: 100 },
  { id: 'smart:never', name: 'Never played', desc: 'Songs you haven’t played yet, shuffled', rules: { maxPlays: 0 }, sort: 'random', limit: 200 },
  { id: 'smart:fav', name: 'From favorite albums', desc: 'Every song on the albums you’ve hearted', rules: { fav: true }, sort: 'artist', limit: 1000 },
  { id: 'smart:lossless', name: 'Lossless', desc: 'FLAC, ALAC and WAV songs only', rules: { lossless: true }, sort: 'artist', limit: 1000 },
];
state.smartHidden = new Set();
state.smartCustom = [];
const isSmartId = (id) => typeof id === 'string' && id.startsWith('smart:');
const allSmart = () => [...SMART_BUILTIN, ...state.smartCustom];
const visibleSmart = () => allSmart().filter((s) => !state.smartHidden.has(s.id));
const smartDef = (id) => allSmart().find((s) => s.id === id);
const smartRandom = new Map(); // keeps "random" order steady while you look at it

function evalSmart(def) {
  const r = def.rules || {}, now = Date.now(), day = 86400000;
  const has = (hay, needle) => !needle || (hay || '').toLowerCase().includes(String(needle).toLowerCase());
  let list = (state.songs || []).filter((t) => {
    const a = state.albumById.get(t.album_id);
    const year = t.year || a?.year || 0;
    if (!has(`${t.artist} ${t.album_artist}`, r.artist) || !has(t.album, r.album) || !has(t.title, r.title)) return false;
    if (r.kind && (!a || releaseKind(a) !== r.kind)) return false;
    if (r.yearFrom && year < r.yearFrom) return false;
    if (r.yearTo && (!year || year > r.yearTo)) return false;
    if (r.minPlays && (t.play_count || 0) < r.minPlays) return false;
    if (r.maxPlays != null && (t.play_count || 0) > r.maxPlays) return false;
    if (r.addedDays && (t.added_at || 0) < now - r.addedDays * day) return false;
    if (r.notPlayedDays && t.last_played && t.last_played > now - r.notPlayedDays * day) return false;
    if (r.lossless && !t.lossless) return false;
    if (r.fav && !a?.favorite) return false;
    return true;
  });
  const albumOrder = (x, y) => sortKey(x.album_artist).localeCompare(sortKey(y.album_artist)) || sortKey(x.album).localeCompare(sortKey(y.album))
    || (x.disc_no - y.disc_no) || ((x.custom_pos ?? x.track_no ?? 999) - (y.custom_pos ?? y.track_no ?? 999));
  if (def.sort === 'random') {
    if (!smartRandom.has(def.id)) smartRandom.set(def.id, new Map(list.map((t) => [t.id, Math.random()])));
    const rnd = smartRandom.get(def.id);
    list.sort((x, y) => (rnd.get(x.id) ?? 1) - (rnd.get(y.id) ?? 1));
  } else {
    list.sort({
      plays: (x, y) => (y.play_count || 0) - (x.play_count || 0) || (y.last_played || 0) - (x.last_played || 0),
      added: (x, y) => (y.added_at || 0) - (x.added_at || 0) || albumOrder(x, y),
      artist: albumOrder,
      title: (x, y) => sortKey(x.title).localeCompare(sortKey(y.title)),
    }[def.sort] || albumOrder);
  }
  return list.slice(0, def.limit || 100);
}
const albumIdsOf = (tracks) => [...new Set(tracks.map((t) => t.album_id))].slice(0, 4);

async function loadSmartSettings() {
  state.smartHidden = new Set(await api.getSetting('smartHidden', []));
  state.smartCustom = await api.getSetting('smartCustom', []);
}
function saveSmartSettings() {
  api.setSetting('smartHidden', [...state.smartHidden]);
  api.setSetting('smartCustom', state.smartCustom);
}
function setSmartHidden(id, hidden) {
  if (hidden) state.smartHidden.add(id); else state.smartHidden.delete(id);
  saveSmartSettings();
  if (hidden) toast('Hidden. You can bring it back in Settings → Smart playlists.');
  if (state.view === 'playlists') renderPlaylists();
  renderSmartSettings();
}

async function renderPlaylists() {
  state.playlists = await api.getPlaylists();
  if (!state.songs) state.songs = await api.getAllTracks();
  const smart = visibleSmart();
  const valid = [...smart.map((s) => s.id), ...state.playlists.map((p) => p.id)];
  if (!valid.includes(state.plId)) state.plId = state.playlists[0]?.id ?? smart[0]?.id ?? null;
  $('#smart-list').innerHTML = smart.map((s) => {
    const tracks = evalSmart(s);
    return `<div class="pl-item smart${s.id === state.plId ? ' active' : ''}" data-id="${s.id}" title="${esc(s.desc || '')}">
      <div class="smart-art">${mosaicHtml(albumIdsOf(tracks))}<span class="smart-badge">${I.sparkle}</span></div>
      <div class="nm">${esc(s.name)}</div><div class="n">${tracks.length}</div>
      <button class="pl-x" title="Hide this smart playlist">${I.close}</button></div>`;
  }).join('') || '<div class="side-empty">All smart playlists are hidden. Bring them back in Settings.</div>';
  $('#playlist-list').innerHTML = state.playlists.map((p) => `<div class="pl-item${p.id === state.plId ? ' active' : ''}" data-id="${p.id}">
    ${mosaicHtml(p.album_ids)}<div class="nm">${esc(p.name)}</div><div class="n">${p.count}</div></div>`).join('')
    || '<div class="side-empty">No playlists yet. Click + to make one.</div>';
  $('#pl-empty').classList.toggle('hidden', state.plId != null);
  $('#pl-detail').classList.toggle('hidden', state.plId == null);
  if (state.plId != null) await openPlaylist(state.plId);
}
async function openPlaylist(id) {
  state.plId = id;
  document.querySelectorAll('.pl-item').forEach((x) => x.classList.toggle('active', x.dataset.id === String(id)));
  const smart = isSmartId(id);
  let name, meta, albumIds;
  if (smart) {
    const def = smartDef(id);
    if (!def) return;
    if (!state.songs) state.songs = await api.getAllTracks();
    state.plTracks = evalSmart(def);
    name = def.name;
    albumIds = albumIdsOf(state.plTracks);
    meta = `Smart playlist · ${def.desc || describeRules(def)}`;
  } else {
    const p = state.playlists.find((x) => x.id === id);
    if (!p) return;
    state.plTracks = await api.getPlaylistTracks(id);
    name = p.name;
    albumIds = p.album_ids;
    meta = '';
  }
  const custom = smart && !SMART_BUILTIN.some((s) => s.id === id);
  $('#pl-kind').textContent = smart ? 'Smart playlist' : 'Playlist';
  if (smart) meta = def_desc(id);
  $('#pl-rename').classList.toggle('hidden', smart && !custom);
  $('#pl-delete').classList.toggle('hidden', smart && !custom);
  $('#pl-rename').title = custom ? 'Edit rules' : 'Rename';
  $('#pl-copy').classList.toggle('hidden', !smart);
  $('#pl-hide').classList.toggle('hidden', !smart);
  const w = words();
  const filtering = w.length > 0;
  const shown = state.plTracks.map((t, i) => ({ t, i })).filter(({ t }) => !filtering || w.every((x) => `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(x)));
  $('#pl-mosaic').outerHTML = mosaicHtml(albumIds).replace('class="pl-mosaic', 'id="pl-mosaic" class="pl-mosaic');
  $('#pl-name').textContent = name;
  const dur = state.plTracks.reduce((s, t) => s + (t.duration || 0), 0);
  $('#pl-meta').textContent = `${meta ? meta + ' · ' : ''}${state.plTracks.length} song${state.plTracks.length === 1 ? '' : 's'}${dur ? ' · ' + fmtLong(dur) : ''}`;
  const cur = current();
  $('#pl-tracks').innerHTML = shown.map(({ t, i }) => `<div class="trow${cur && cur.id === t.id ? ' current' : ''}" data-i="${i}" data-tid="${t.id}" draggable="${!filtering && !smart}">
    <div class="num"><span class="n">${i + 1}</span><span class="pl">${I.play}</span><span class="eqw">${EQ}</span></div>
    ${imgOrNote(coverUrl(t.album_id, 96), 'qart')}
    <div class="ti"><div class="tt">${esc(t.title)}</div><div class="ta">${esc(t.artist)}</div></div>
    <div class="alb">${esc(t.album || '')}</div>
    <div class="du">${fmt(t.duration)}</div>
    ${smart ? '<span></span>' : `<button class="rm" title="Remove from playlist">${I.close}</button>`}</div>`).join('')
    || `<div class="empty">${filtering ? 'No songs match your search.' : smart ? 'No songs match this smart playlist yet.' : 'This playlist is empty.<br>Right-click any song or album → Add to playlist.'}</div>`;
  updatePlayingMarks();
}
const def_desc = (id) => { const d = smartDef(id); return d ? d.desc || describeRules(d) : ''; };
function describeRules(def) {
  const r = def.rules || {}, bits = [];
  if (r.artist) bits.push(`artist “${r.artist}”`);
  if (r.album) bits.push(`album “${r.album}”`);
  if (r.title) bits.push(`title “${r.title}”`);
  if (r.kind) bits.push(KIND_LABEL[r.kind] + 's');
  if (r.yearFrom || r.yearTo) bits.push(r.yearFrom && r.yearTo ? `${r.yearFrom}–${r.yearTo}` : r.yearFrom ? `${r.yearFrom}+` : `up to ${r.yearTo}`);
  if (r.lossless) bits.push('lossless');
  if (r.fav) bits.push('favorite albums');
  if (r.minPlays) bits.push(`${r.minPlays}+ plays`);
  if (r.addedDays) bits.push(`added in ${r.addedDays} days`);
  if (r.notPlayedDays) bits.push(`not played in ${r.notPlayedDays} days`);
  return bits.join(', ') || 'all songs';
}
const listClick = (e) => {
  const it = e.target.closest('.pl-item');
  if (!it) return;
  const id = isSmartId(it.dataset.id) ? it.dataset.id : +it.dataset.id;
  if (e.target.closest('.pl-x')) { setSmartHidden(id, true); return; }
  smartRandom.delete(id);
  openPlaylist(id);
};
$('#playlist-list').addEventListener('click', listClick);
$('#smart-list').addEventListener('click', listClick);
$('#smart-list').addEventListener('contextmenu', (e) => {
  const it = e.target.closest('.pl-item');
  if (!it) return;
  e.preventDefault();
  const id = it.dataset.id, custom = !SMART_BUILTIN.some((s) => s.id === id);
  showMenu(e.clientX, e.clientY, [
    { icon: I.play, label: 'Play', fn: async () => { await openPlaylist(id); playTracksAt(state.plTracks, 0); } },
    custom && { icon: I.edit, label: 'Edit rules…', fn: () => openSmartEditor(smartDef(id)) },
    { icon: I.eyeOff, label: 'Hide', fn: () => setSmartHidden(id, true) },
    custom && { icon: I.trash, label: 'Delete', fn: () => deleteSmart(id) },
  ].filter(Boolean));
});
$('#pl-hide').onclick = () => isSmartId(state.plId) && setSmartHidden(state.plId, true);
$('#pl-copy').onclick = async () => {
  const def = smartDef(state.plId);
  const name = def && await promptText('Save as playlist', def.name);
  if (!name) return;
  const id = await api.createPlaylist(name);
  await api.addToPlaylist(id, state.plTracks.map((t) => t.id));
  toast(`Saved ${state.plTracks.length} songs as “${name}”`);
  state.plId = id;
  renderPlaylists();
};
function deleteSmart(id) {
  const def = smartDef(id);
  if (!def || !confirm(`Delete the smart playlist “${def.name}”?`)) return;
  state.smartCustom = state.smartCustom.filter((s) => s.id !== id);
  state.smartHidden.delete(id);
  saveSmartSettings();
  if (state.plId === id) state.plId = null;
  renderPlaylists();
  renderSmartSettings();
}

// Rule editor
let editingSmart = null;
const SR = { name: '#sr-name', artist: '#sr-artist', album: '#sr-album', title: '#sr-title', kind: '#sr-kind', yearFrom: '#sr-year-from', yearTo: '#sr-year-to',
  minPlays: '#sr-min-plays', addedDays: '#sr-added-days', notPlayedDays: '#sr-not-played', limit: '#sr-limit', sort: '#sr-sort' };
function readSmartForm() {
  const v = (k) => $(SR[k]).value.trim();
  const n = (k) => (v(k) ? Math.max(0, parseInt(v(k), 10) || 0) : 0);
  return {
    id: editingSmart?.id || `smart:c${Date.now()}`,
    name: v('name') || 'Smart playlist',
    rules: {
      artist: v('artist'), album: v('album'), title: v('title'), kind: v('kind'),
      yearFrom: n('yearFrom'), yearTo: n('yearTo'), minPlays: n('minPlays'), addedDays: n('addedDays'), notPlayedDays: n('notPlayedDays'),
      lossless: $('#sr-lossless').checked, fav: $('#sr-fav').checked,
    },
    sort: v('sort'),
    limit: n('limit') || 100,
  };
}
function updateSmartPreview() {
  const def = readSmartForm();
  smartRandom.delete(def.id);
  const tracks = evalSmart(def);
  $('#sr-preview').innerHTML = tracks.length
    ? `<b>${tracks.length}</b> song${tracks.length === 1 ? '' : 's'} match · e.g. ${tracks.slice(0, 3).map((t) => `${esc(t.title)} (${esc(t.artist)})`).join(', ')}`
    : 'No songs match these rules yet.';
}
async function openSmartEditor(def = null) {
  if (!state.songs) state.songs = await api.getAllTracks();
  editingSmart = def;
  const r = def?.rules || {};
  $('#smart-modal-title').textContent = def ? 'Edit smart playlist' : 'New smart playlist';
  $(SR.name).value = def?.name || '';
  for (const k of ['artist', 'album', 'title']) $(SR[k]).value = r[k] || '';
  $(SR.kind).value = r.kind || '';
  for (const k of ['yearFrom', 'yearTo', 'minPlays', 'addedDays', 'notPlayedDays']) $(SR[k]).value = r[k] || '';
  $(SR.limit).value = def?.limit || '';
  $(SR.sort).value = def?.sort || 'plays';
  $('#sr-lossless').checked = !!r.lossless;
  $('#sr-fav').checked = !!r.fav;
  $('#smart-modal').classList.remove('hidden');
  updateSmartPreview();
  setTimeout(() => $(SR.name).focus(), 0);
}
function closeSmartEditor() { $('#smart-modal').classList.add('hidden'); editingSmart = null; }
$('#smart-modal').addEventListener('input', updateSmartPreview);
$('#smart-modal').addEventListener('change', updateSmartPreview);
$('#smart-modal').addEventListener('click', (e) => { if (e.target.id === 'smart-modal') closeSmartEditor(); });
$('#sr-cancel').onclick = closeSmartEditor;
$('#sr-save').onclick = () => {
  const def = readSmartForm();
  const i = state.smartCustom.findIndex((s) => s.id === def.id);
  if (i >= 0) state.smartCustom[i] = def; else state.smartCustom.push(def);
  state.smartHidden.delete(def.id);
  saveSmartSettings();
  closeSmartEditor();
  state.plId = def.id;
  smartRandom.delete(def.id);
  if (state.view === 'playlists') renderPlaylists(); else showView('playlists');
  renderSmartSettings();
  toast(`Saved “${def.name}”`);
};
$('#smart-new').onclick = () => openSmartEditor();

function renderSmartSettings() {
  const box = $('#smart-settings');
  if (!box) return;
  box.innerHTML = allSmart().map((s) => {
    const custom = !SMART_BUILTIN.some((b) => b.id === s.id);
    return `<div class="smart-row" data-id="${s.id}">
      <label class="check"><input type="checkbox" ${state.smartHidden.has(s.id) ? '' : 'checked'} /> ${esc(s.name)}</label>
      ${custom ? `<button class="ghost-btn small" data-act="edit">Edit</button><button class="ghost-btn small" data-act="delete">Delete</button>` : ''}</div>`;
  }).join('') + `<div class="row-btns"><button class="ghost-btn small" id="smart-show-all">Show all</button><button class="ghost-btn small" id="smart-new-2">New smart playlist…</button></div>`;
}
$('#smart-settings').addEventListener('change', (e) => {
  const row = e.target.closest('.smart-row');
  if (row) setSmartHidden(row.dataset.id, !e.target.checked);
});
$('#smart-settings').addEventListener('click', (e) => {
  if (e.target.id === 'smart-show-all') { state.smartHidden.clear(); saveSmartSettings(); renderSmartSettings(); if (state.view === 'playlists') renderPlaylists(); return; }
  if (e.target.id === 'smart-new-2') { closeSettings(); openSmartEditor(); return; }
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const id = b.closest('.smart-row').dataset.id;
  if (b.dataset.act === 'edit') { closeSettings(); openSmartEditor(smartDef(id)); } else deleteSmart(id);
});

// Album roulette: a random album you haven't played in the last 30 days.
$('#roulette-chip').onclick = () => {
  const month = Date.now() - 30 * 86400000;
  const albums = state.albums.filter((a) => releaseKind(a) === 'album');
  const fresh = albums.filter((a) => !a.last_played || a.last_played < month);
  const pool = fresh.length ? fresh : albums;
  if (!pool.length) return;
  const a = pool[Math.floor(Math.random() * pool.length)];
  playAlbum(a.id);
  toast(`🎲 Album roulette: ${a.title} by ${a.artist}`);
};
$('#pl-new').onclick = async () => {
  const name = await promptText('New playlist', 'My playlist');
  if (!name) return;
  state.plId = await api.createPlaylist(name);
  renderPlaylists();
};
$('#pl-rename').onclick = async () => {
  if (isSmartId(state.plId)) { openSmartEditor(smartDef(state.plId)); return; }
  const p = state.playlists.find((x) => x.id === state.plId);
  const name = p && await promptText('Rename playlist', p.name);
  if (!name) return;
  await api.renamePlaylist(p.id, name);
  renderPlaylists();
};
$('#pl-delete').onclick = async () => {
  if (isSmartId(state.plId)) { deleteSmart(state.plId); return; }
  const p = state.playlists.find((x) => x.id === state.plId);
  if (!p || !confirm(`Delete the playlist “${p.name}”? Your music files are not affected.`)) return;
  await api.deletePlaylist(p.id);
  state.plId = null;
  renderPlaylists();
  toast('Playlist deleted');
};
$('#pl-play').onclick = () => state.plTracks.length && playTracksAt(state.plTracks, 0);
$('#pl-shuffle').onclick = () => {
  if (!state.plTracks.length) return;
  state.shuffle = true; updateShuffleBtn(); api.setSetting('shuffle', true);
  playTracksAt(state.plTracks, Math.floor(Math.random() * state.plTracks.length));
};
const plTracksEl = $('#pl-tracks');
plTracksEl.addEventListener('click', async (e) => {
  const row = e.target.closest('.trow');
  if (!row) return;
  const i = +row.dataset.i;
  if (e.target.closest('.rm') && !isSmartId(state.plId)) {
    await api.removeFromPlaylist(state.plId, [state.plTracks[i].entry_id]);
    renderPlaylists();
  } else if (e.target.closest('.num')) playTracksAt(state.plTracks, i);
});
plTracksEl.addEventListener('dblclick', (e) => { const row = e.target.closest('.trow'); if (row && !e.target.closest('.rm')) playTracksAt(state.plTracks, +row.dataset.i); });
plTracksEl.addEventListener('contextmenu', (e) => {
  const row = e.target.closest('.trow');
  if (!row) return;
  e.preventDefault();
  const i = +row.dataset.i, t = state.plTracks[i];
  trackMenu(t, e.clientX, e.clientY, {
    playFrom: () => playTracksAt(state.plTracks, i),
    extra: isSmartId(state.plId) ? [] : [{ icon: I.close, label: 'Remove from playlist', fn: async () => { await api.removeFromPlaylist(state.plId, [t.entry_id]); renderPlaylists(); } }],
  });
});
enableDragSort(plTracksEl, async () => {
  if (isSmartId(state.plId)) return;
  const order = [...plTracksEl.querySelectorAll('.trow')].map((r) => state.plTracks[+r.dataset.i].entry_id);
  await api.reorderPlaylist(state.plId, order);
  openPlaylist(state.plId);
});

async function playlistPicker(trackIds, x, y) {
  const lists = await api.getPlaylists();
  const add = async (id, name) => {
    const n = await api.addToPlaylist(id, trackIds);
    toast(`Added ${n} song${n === 1 ? '' : 's'} to “${name}”`);
    if (state.view === 'playlists') renderPlaylists();
  };
  showMenu(x, y, [
    { icon: I.plus, label: 'New playlist…', fn: async () => {
      const name = await promptText('New playlist', 'My playlist');
      if (!name) return;
      const id = await api.createPlaylist(name);
      add(id, name);
    } },
    ...(lists.length ? ['-'] : []),
    ...lists.map((p) => ({ icon: I.queue, label: p.name, fn: () => add(p.id, p.name) })),
  ]);
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------
state.statsDays = 30;
$('#stats-range').onclick = (e) => { const b = e.target.closest('button'); if (b) { state.statsDays = +b.dataset.days; renderStats(); } };
function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
function barsHtml(items, { label, tipFn, unit = 60 }) {
  const max = niceMax(Math.max(...items.map((d) => d.v)) / unit) * unit;
  const grid = `<div class="gridline" style="bottom:calc(20px + (100% - 20px))"><span>${fmtHours(max)}</span></div>
    <div class="gridline" style="bottom:calc(20px + (100% - 20px) / 2)"><span>${fmtHours(max / 2)}</span></div>`;
  return `<div class="bars">${grid}${items.map((d, i) => `<div class="b" data-tip="${esc(tipFn(d))}"><i style="height:${max ? (d.v / max) * 100 : 0}%"></i>${label(d, i) ? `<span class="x">${label(d, i)}</span>` : ''}</div>`).join('')}</div>`;
}
async function renderStats() {
  renderWeek();
  document.querySelectorAll('#stats-range button').forEach((b) => b.classList.toggle('active', +b.dataset.days === state.statsDays));
  const s = await api.getStats(state.statsDays);
  const body = $('#stats-body');
  if (!s.totals.plays) {
    body.innerHTML = `<div class="empty">No listening history ${state.statsDays ? `in the last ${state.statsDays} days` : 'yet'}.<br>Stats start counting from the songs you play from now on.</div>`;
    return;
  }
  const t = s.totals;
  const tiles = `<div class="stat-tiles">
    <div class="stat-tile"><div class="v">${fmtHours(t.seconds)}</div><div class="l">Listening time</div></div>
    <div class="stat-tile"><div class="v">${t.plays.toLocaleString()}</div><div class="l">Plays</div></div>
    <div class="stat-tile"><div class="v">${t.tracks.toLocaleString()}</div><div class="l">Different songs</div></div>
    <div class="stat-tile"><div class="v">${t.albums.toLocaleString()}</div><div class="l">Albums &amp; singles</div></div></div>`;

  // Last 30 days, including days with no listening.
  const byDay = new Map(s.perDay.map((d) => [d.day, d]));
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const r = byDay.get(key);
    days.push({ date: d, v: r?.seconds || 0, plays: r?.plays || 0 });
  }
  const md = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const dayChart = barsHtml(days, {
    label: (d, i) => (i % 7 === 2 || i === 29 ? (i === 29 ? 'Today' : md.format(d.date)) : ''),
    tipFn: (d) => `<b>${md.format(d.date)}</b> · ${fmtHours(d.v)} · ${d.plays} play${d.plays === 1 ? '' : 's'}`,
  });
  const hours = Array.from({ length: 24 }, (_, h) => ({ h, v: s.perHour.find((x) => x.hour === h)?.seconds || 0 }));
  const hourName = (h) => new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).format(new Date(2000, 0, 1, h));
  const hourChart = barsHtml(hours, {
    label: (d) => (d.h % 6 === 0 ? hourName(d.h) : ''),
    tipFn: (d) => `<b>${hourName(d.h)}–${hourName((d.h + 1) % 24)}</b> · ${fmtHours(d.v)}`,
  });

  const maxA = Math.max(...s.artists.map((a) => a.seconds || 0), 1);
  const artists = s.artists.map((a, i) => `<div class="rank-row round" data-artist="${esc(a.name)}">
    <div class="i">${i + 1}</div>${imgOrNote(coverUrl(a.album_id, 96))}
    <div><div class="tt">${esc(a.name)}</div><div class="meter"><i style="width:${((a.seconds || 0) / maxA) * 100}%"></i></div></div>
    <div class="v">${fmtHours(a.seconds)}<br>${a.plays} plays</div></div>`).join('');
  const albums = s.albums.map((a, i) => `<div class="rank-row" data-album="${a.album_id}">
    <div class="i">${i + 1}</div>${imgOrNote(coverUrl(a.album_id, 96))}
    <div><div class="tt">${esc(state.albumById.get(a.album_id)?.title || a.title)}</div><div class="ta">${esc(a.artist)}</div></div>
    <div class="v">${fmtHours(a.seconds)}<br>${a.plays} plays</div></div>`).join('');
  const tracks = s.tracks.map((x, i) => `<div class="rank-row" data-album="${x.album_id}">
    <div class="i">${i + 1}</div>${imgOrNote(coverUrl(x.album_id, 96))}
    <div><div class="tt">${esc(x.title)}</div><div class="ta">${esc(x.artist)}</div></div>
    <div class="v">${x.plays} play${x.plays === 1 ? '' : 's'}</div></div>`).join('');

  body.innerHTML = `${tiles}
    <div class="stat-grid">
      <div class="stat-card"><h3>Listening time per day</h3><div class="sub">Last 30 days</div>${dayChart}</div>
      <div class="stat-card"><h3>When you listen</h3><div class="sub">By hour of day · ${state.statsDays ? `last ${state.statsDays} days` : 'all time'}</div>${hourChart}</div>
    </div>
    <div class="stat-grid">
      <div class="stat-card"><h3>Top artists</h3><div class="sub">By listening time</div><div class="rank">${artists}</div></div>
      <div class="stat-card"><h3>Top albums</h3><div class="sub">By listening time</div><div class="rank">${albums}</div></div>
      <div class="stat-card"><h3>Top songs</h3><div class="sub">By plays</div><div class="rank">${tracks}</div></div>
    </div>
    <p class="hint">Counting since ${new Date(s.first).toLocaleDateString()}.</p>`;
}
$('#stats-body').addEventListener('click', (e) => {
  const r = e.target.closest('.rank-row');
  if (!r) return;
  if (r.dataset.artist) goArtist(r.dataset.artist);
  else if (r.dataset.album && state.albumById.has(r.dataset.album)) openAlbum(r.dataset.album);
});

// ---------------------------------------------------------------------------
// Duplicates
// ---------------------------------------------------------------------------
async function renderDuplicates() {
  const body = $('#dup-body');
  body.innerHTML = '<div class="empty">Looking for duplicates…</div>';
  const d = await api.findDuplicates();
  const albumRow = (a) => `<div class="dup-row" data-album="${a.id}">
    ${imgOrNote(coverFor(a))}
    <div style="min-width:0"><div class="tt">${esc(a.title)} ${a.hidden ? '<span class="badge">Hidden</span>' : ''}</div>
      <div class="ta">${esc(a.artist)}${a.year ? ' · ' + a.year : ''} · ${a.track_count} song${a.track_count === 1 ? '' : 's'} ${badgeHtml(a)}</div>
      <div class="path" title="${esc(a.folder)}">${esc(a.folder)}</div></div>
    <div class="acts">
      ${a.hidden ? '' : `<button class="ghost-btn small" data-act="open">Open</button>`}
      <button class="ghost-btn small" data-act="folder">Show folder</button>
      <button class="ghost-btn small" data-act="${a.hidden ? 'unhide' : 'hide'}">${a.hidden ? 'Unhide' : 'Hide'}</button>
      <button class="ghost-btn small" data-act="recycle">Recycle</button></div></div>`;
  const trackRowD = (t) => `<div class="dup-row" data-track="${t.id}">
    ${imgOrNote(coverUrl(t.album_id, 96))}
    <div style="min-width:0"><div class="tt">${esc(t.title)}</div>
      <div class="ta">${esc(t.artist)} · from “${esc(t.album)}” · ${fmt(t.duration)} ${badgeHtml(t)}</div>
      <div class="path" title="${esc(t.path)}">${esc(t.path)}</div></div>
    <div class="acts"><button class="ghost-btn small" data-act="tfolder">Show file</button><button class="ghost-btn small" data-act="trecycle">Recycle</button></div></div>`;
  body.innerHTML = `
    <h3 class="dup-section">Duplicate albums (${d.albums.length})</h3>
    ${d.albums.map((g) => `<div class="dup-group">${g.map(albumRow).join('')}</div>`).join('') || '<p class="hint">None found.</p>'}
    <h3 class="dup-section">Same song in more than one place (${d.tracks.length})</h3>
    ${d.tracks.map((g) => `<div class="dup-group">${g.map(trackRowD).join('')}</div>`).join('') || '<p class="hint">None found.</p>'}
    ${d.hidden.length ? `<h3 class="dup-section">Hidden albums (${d.hidden.length})</h3><div class="dup-group">${d.hidden.map((a) => albumRow({ ...a, folder: '' })).join('')}</div>` : ''}`;
}
$('#dup-body').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const row = b.closest('.dup-row');
  const albumId = row.dataset.album, trackId = +row.dataset.track;
  switch (b.dataset.act) {
    case 'open': openAlbum(albumId); break;
    case 'folder': api.showAlbumFolder(albumId); break;
    case 'hide': await api.setAlbumHidden(albumId, true); toast('Album hidden from your library'); renderDuplicates(); break;
    case 'unhide': await api.setAlbumHidden(albumId, false); toast('Album is back in your library'); renderDuplicates(); break;
    case 'recycle': if (await api.trashAlbum(albumId)) { toast('Moved to the Recycle Bin'); renderDuplicates(); } break;
    case 'tfolder': api.showTrackFile(trackId); break;
    case 'trecycle': if (await api.trashTrack(trackId)) { toast('Moved to the Recycle Bin'); renderDuplicates(); } break;
  }
});
$('#dup-back').onclick = () => showView(state.prevView);
$('#dups-btn').onclick = () => { closeSettings(); showView('duplicates'); };

// ---------------------------------------------------------------------------
// Missing covers
// ---------------------------------------------------------------------------
$('#covers-btn').onclick = async () => {
  closeSettings();
  const t = $('#scan-toast');
  t.classList.remove('hidden');
  $('#scan-text').textContent = 'Looking for missing covers…';
  $('#scan-fill').style.width = '0%';
  const r = await api.downloadMissingCovers();
  $('#scan-text').textContent = r.total ? `Found ${r.found} of ${r.total} missing cover${r.total === 1 ? '' : 's'}` : 'Every album already has a cover';
  $('#scan-fill').style.width = '100%';
  setTimeout(() => t.classList.add('hidden'), 3500);
  if (r.missing.length) toast(`Still missing: ${r.missing.slice(0, 3).map((a) => a.title).join(', ')}${r.missing.length > 3 ? '…' : ''}. Use Edit album to search by hand.`);
};
api.onCoversProgress((p) => {
  if (p.done < p.total) {
    $('#scan-text').textContent = `Looking for covers… ${p.done + 1} / ${p.total}${p.title ? ` · ${p.title}` : ''}`;
    $('#scan-fill').style.width = `${(p.done / p.total) * 100}%`;
  }
});

// ---------------------------------------------------------------------------
// Discord status
// ---------------------------------------------------------------------------
let discordTimer;
function updateDiscord() {
  clearTimeout(discordTimer);
  discordTimer = setTimeout(() => {
    const t = current();
    if (!t || !engine.playing) { api.discordUpdate(null); return; }
    const dur = engine.duration() || t.duration || 0, pos = engine.position(), now = Date.now();
    const a = state.albumById.get(t.album_id);
    api.discordUpdate({ title: t.title, artist: t.artist, album: a?.title || t.album, albumId: t.album_id, startMs: now - pos * 1000, endMs: now + (dur - pos) * 1000 });
  }, 500);
}
const DISCORD_TEXT = {
  off: ['Off.', ''],
  connected: ['Connected to Discord. Your profile shows what you’re playing.', 'ok'],
  'discord-not-running': ['Discord isn’t running. Jewl will connect when you open Discord.', 'bad'],
  'bad-client-id': ['Discord rejected Jewl’s app ID.', 'bad'],
  reconnecting: ['Lost connection to Discord, reconnecting…', 'bad'],
  closed: ['Discord closed the connection.', 'bad'],
};
function showDiscordStatus(s) {
  const [text, cls] = DISCORD_TEXT[s] || [s, ''];
  const el = $('#discord-status');
  el.textContent = text;
  el.className = `discord-status ${cls}`;
}
api.onDiscordStatus((s) => { showDiscordStatus(s); if (s === 'connected') updateDiscord(); });
$('#discord-on').onchange = async (e) => {
  showDiscordStatus(await api.discordSetEnabled(e.target.checked));
  if (e.target.checked) updateDiscord();
};
$('#discord-art').onchange = (e) => { api.setSetting('discordArt', e.target.checked); updateDiscord(); };

// ---------------------------------------------------------------------------
// Visualizer (Now Playing screen)
// ---------------------------------------------------------------------------
let vizRunning = false, vizData = null, vizColor = '#8b7cff', vizColorAt = 0;
function startVisualizer() {
  if (vizRunning || !state.viz) return;
  vizRunning = true;
  requestAnimationFrame(drawViz);
}
let vizLast = 0;
function drawViz(now) {
  // Cap at ~30fps: looks the same, half the CPU/GPU of drawing every frame.
  if (now - vizLast < 30 && state.viz && engine.playing) { requestAnimationFrame(drawViz); return; }
  vizLast = now;
  // Draw on the focus screen if it's open, otherwise on Now Playing.
  const focusOpen = !$('#focus').classList.contains('hidden');
  const c = focusOpen ? $('#focus-viz') : $('#np-visualizer');
  const g = c.getContext('2d');
  for (const other of [$('#focus-viz'), $('#np-visualizer')]) if (other !== c) other.getContext('2d').clearRect(0, 0, other.width, other.height);
  if (!state.viz || (!focusOpen && $('#nowplaying').classList.contains('hidden')) || !engine.playing || document.body.classList.contains('mini')) {
    vizRunning = false;
    g.clearRect(0, 0, c.width, c.height);
    return;
  }
  const dpr = devicePixelRatio || 1;
  const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  const an = engine.analyser;
  if (!vizData || vizData.length !== an.frequencyBinCount) vizData = new Uint8Array(an.frequencyBinCount);
  an.getByteFrequencyData(vizData);
  if (now - vizColorAt > 500) { vizColor = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || vizColor; vizColorAt = now; }
  g.clearRect(0, 0, w, h);
  const bars = Math.max(24, Math.min(110, Math.floor(w / (12 * dpr))));
  const gap = 3 * dpr, bw = (w - gap * (bars - 1)) / bars;
  const binHz = engine.ctx.sampleRate / an.fftSize, minF = 32, maxF = 16000;
  g.fillStyle = focusOpen ? '#ffffff' : vizColor;
  for (let i = 0; i < bars; i++) {
    const f0 = minF * (maxF / minF) ** (i / bars), f1 = minF * (maxF / minF) ** ((i + 1) / bars);
    let a = Math.floor(f0 / binHz), b = Math.max(a + 1, Math.ceil(f1 / binHz)), peak = 0;
    for (let k = a; k < b && k < vizData.length; k++) if (vizData[k] > peak) peak = vizData[k];
    const v = (peak / 255) ** 1.7;
    const bh = Math.max(2 * dpr, v * h * 0.92);
    g.globalAlpha = 0.25 + 0.6 * v;
    g.beginPath();
    g.roundRect(i * (bw + gap), h - bh, bw, bh, [Math.min(4 * dpr, bw / 2), Math.min(4 * dpr, bw / 2), 0, 0]);
    g.fill();
  }
  g.globalAlpha = 1;
  requestAnimationFrame(drawViz);
}
function applyViz() {
  $('#nowplaying').classList.toggle('no-viz', !state.viz);
  $('#focus').classList.toggle('no-viz', !state.viz);
  $('#np-viz').classList.toggle('on', state.viz);
  $('#fx-viz').classList.toggle('on', state.viz);
}
$('#np-viz').onclick = $('#fx-viz').onclick = () => {
  state.viz = !state.viz;
  api.setSetting('visualizer', state.viz);
  applyViz();
  startVisualizer();
};

// ---------------------------------------------------------------------------
// Focus mode: the current song, big, over the whole window
// ---------------------------------------------------------------------------
const focusEl = $('#focus');
const focusOpen = () => !focusEl.classList.contains('hidden');
function openFocus() {
  if (document.body.classList.contains('mini')) return;
  if (!current()) { toast('Play something first'); return; }
  hideMenu();
  closeNowPlaying();
  focusEl.classList.remove('hidden');
  focusEl.classList.toggle('paused', !engine.playing);
  updateFocus();
  startVisualizer();
  wakeFocus();
  if (state.lyricsOn) loadLyrics();
}
async function closeFocus() {
  if (!focusOpen()) return;
  focusEl.classList.add('hidden');
  focusEl.classList.remove('idle');
  clearTimeout(idleTimer);
  if (state.fxFullscreen) { state.fxFullscreen = false; await api.setFullscreen(false); updateFullBtn(false); }
}
async function toggleFullscreen() {
  const on = await api.setFullscreen(null);
  state.fxFullscreen = on && focusOpen();
  updateFullBtn(on);
}
function updateFullBtn(on) {
  $('#fx-full').innerHTML = on ? I.fullscreenExit : I.fullscreen;
  $('#fx-full').title = on ? 'Exit full screen (F11)' : 'Full screen (F11)';
}
function updateFocus() {
  if (!focusOpen()) return;
  const t = current();
  if (!t) { closeFocus(); return; }
  const a = state.albumById.get(t.album_id);
  const u = a && coverUrl(a, 0);
  if (u) $('#fx-cover').src = u; else $('#fx-cover').removeAttribute('src');
  $('.fx-bg').style.backgroundImage = u ? `url("${coverUrl(a, 96)}")` : 'none'; // blurred anyway
  $('#fx-title').textContent = t.title;
  $('#fx-artist').textContent = t.artist;
  $('#fx-album').textContent = a?.title || t.album || '';
  $('#fx-year').textContent = a?.year || '';
  $('#fx-badge').innerHTML = badgeHtml(t);
  $('#fx-from').textContent = state.source ? `Playing from ${state.source}` : '';
  $('#fx-fav').innerHTML = a?.favorite ? I.heart : I.heartO;
  $('#fx-fav').classList.toggle('on', !!a?.favorite);
  $('#fx-fav').style.visibility = a?.cd ? 'hidden' : '';
  $('#fx-play').innerHTML = engine.playing ? I.pause : I.play;
  updateFocusNext();
}
function updateFocusNext() {
  if (!focusOpen()) return;
  const n = engine.getNext();
  $('#fx-next-up').innerHTML = n ? `Up next · <b>${esc(n.title)}</b> — ${esc(n.artist)}` : '';
}
// Hide the controls and cursor after a few seconds without mouse movement (while playing).
let idleTimer;
function wakeFocus() {
  focusEl.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { if (focusOpen() && engine.playing) focusEl.classList.add('idle'); }, 3500);
}
focusEl.addEventListener('mousemove', wakeFocus);
focusEl.addEventListener('pointerdown', wakeFocus);
$('#fx-close').onclick = closeFocus;
$('#fx-full').onclick = toggleFullscreen;
$('#fx-play').onclick = togglePlay;
$('#fx-prev').onclick = prev;
$('#fx-next').onclick = next;
$('#fx-shuffle').onclick = () => setShuffle(!state.shuffle);
$('#fx-repeat').onclick = cycleRepeat;
$('#fx-fav').onclick = async () => { const t = current(); if (t) { await toggleFavorite(t.album_id); updateFocus(); } };
$('#fx-queue').onclick = async () => { await closeFocus(); openNowPlaying(); };
$('#fx-artist').onclick = async () => { const t = current(); await closeFocus(); goArtist(state.albumById.get(t.album_id)?.artist || t.artist); };
$('#fx-album').onclick = async () => { const t = current(); await closeFocus(); openAlbum(t.album_id); };
$('#fx-cover').ondblclick = toggleFullscreen;
const fxProgress = $('#fx-progress');
fxProgress.addEventListener('pointerdown', (e) => {
  if (!engine.cur) return;
  fxProgress.setPointerCapture(e.pointerId);
  fxProgress.classList.add('dragging');
  seekDrag = progressFrac(e, fxProgress);
});
fxProgress.addEventListener('pointermove', (e) => { if (seekDrag != null && fxProgress.classList.contains('dragging')) seekDrag = progressFrac(e, fxProgress); });
fxProgress.addEventListener('pointerup', () => {
  if (seekDrag == null || !fxProgress.classList.contains('dragging')) return;
  engine.seek(seekDrag * engine.duration());
  seekDrag = null;
  fxProgress.classList.remove('dragging');
});

// ---------------------------------------------------------------------------
// Weekly recap (this week + the 3 weeks before it)
// ---------------------------------------------------------------------------
state.week = 0;
function weekBounds(offset) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const sinceMonday = (d.getDay() + 6) % 7; // weeks start on Monday
  d.setDate(d.getDate() - sinceMonday - offset * 7);
  const start = d.getTime();
  const e = new Date(d); e.setDate(e.getDate() + 7);
  return { start, end: e.getTime(), days: Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(x.getDate() + i); return x; }) };
}
$('#week-seg').onclick = (e) => { const b = e.target.closest('button'); if (b) { state.week = +b.dataset.week; renderWeek(); } };
async function renderWeek() {
  document.querySelectorAll('#week-seg button').forEach((b) => b.classList.toggle('active', +b.dataset.week === state.week));
  const { start, end, days } = weekBounds(state.week);
  const df = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  $('#week-range').textContent = `${df.format(days[0])} – ${df.format(days[6])}${state.week === 0 ? ' · so far' : ''}`;
  const w = await api.getWeekStats(start, end);
  const body = $('#week-body');
  if (!w.totals.plays) {
    body.innerHTML = `<div class="empty" style="padding:30px 10px">Nothing played ${state.week === 0 ? 'this week yet' : 'that week'}.</div>`;
    return;
  }
  const change = (cur, prev) => {
    if (!prev) return `<div class="delta flat">No listening the week before</div>`;
    const pct = Math.round(((cur - prev) / prev) * 100);
    const cls = pct > 2 ? 'up' : pct < -2 ? 'down' : 'flat';
    return `<div class="delta ${cls}">${pct > 0 ? '▲' : pct < 0 ? '▼' : '='} ${Math.abs(pct)}% vs the week before</div>`;
  };
  const byDay = new Map(w.perDay.map((x) => [x.day, x]));
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const wd = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
  const today = key(new Date());
  const dayItems = days.map((d) => ({ d, v: byDay.get(key(d))?.seconds || 0, plays: byDay.get(key(d))?.plays || 0 }));
  const busiest = dayItems.reduce((a, b) => (b.v > a.v ? b : a));
  const chart = barsHtml(dayItems, {
    label: (x) => (key(x.d) === today ? 'Today' : wd.format(x.d)),
    tipFn: (x) => `<b>${wd.format(x.d)} ${df.format(x.d)}</b> · ${fmtHours(x.v)} · ${x.plays} play${x.plays === 1 ? '' : 's'}`,
  });
  const list = (rows, fn) => `<div class="rank">${rows.map(fn).join('')}</div>`;
  body.innerHTML = `
    <div class="stat-tiles">
      <div class="stat-tile"><div class="v">${fmtHours(w.totals.seconds)}</div><div class="l">Listening time</div>${change(w.totals.seconds, w.prev.seconds)}</div>
      <div class="stat-tile"><div class="v">${w.totals.plays.toLocaleString()}</div><div class="l">Plays</div>${change(w.totals.plays, w.prev.plays)}</div>
      <div class="stat-tile"><div class="v">${w.totals.tracks.toLocaleString()}</div><div class="l">Different songs · ${w.totals.artists} artist${w.totals.artists === 1 ? '' : 's'}</div></div>
      <div class="stat-tile"><div class="v">${wd.format(busiest.d)}</div><div class="l">Busiest day · ${fmtHours(busiest.v)}</div></div>
    </div>
    <div class="week-grid">
      <div><h4>By day</h4>${chart}</div>
      <div><h4>Top artists</h4>${list(w.artists, (a, i) => `<div class="rank-row round" data-artist="${esc(a.name)}"><div class="i">${i + 1}</div>${imgOrNote(coverUrl(a.album_id, 96))}<div><div class="tt">${esc(a.name)}</div><div class="ta">${a.plays} play${a.plays === 1 ? '' : 's'}</div></div><div class="v">${fmtHours(a.seconds)}</div></div>`)}</div>
      <div><h4>Top albums</h4>${list(w.albums, (a, i) => `<div class="rank-row" data-album="${a.album_id}"><div class="i">${i + 1}</div>${imgOrNote(coverUrl(a.album_id, 96))}<div><div class="tt">${esc(state.albumById.get(a.album_id)?.title || a.title)}</div><div class="ta">${esc(a.artist)}</div></div><div class="v">${fmtHours(a.seconds)}</div></div>`)}</div>
      <div><h4>Top songs</h4>${list(w.tracks, (x, i) => `<div class="rank-row" data-album="${x.album_id}"><div class="i">${i + 1}</div>${imgOrNote(coverUrl(x.album_id, 96))}<div><div class="tt">${esc(x.title)}</div><div class="ta">${esc(x.artist)}</div></div><div class="v">${x.plays}×</div></div>`)}</div>
    </div>`;
}
$('#week-body').addEventListener('click', (e) => {
  const r = e.target.closest('.rank-row');
  if (!r) return;
  if (r.dataset.artist) goArtist(r.dataset.artist);
  else if (r.dataset.album && state.albumById.has(r.dataset.album)) openAlbum(r.dataset.album);
});

// ---------------------------------------------------------------------------
// Lyrics (focus mode): cover + info glide left, synced lyrics scroll on the right
// ---------------------------------------------------------------------------
state.lyricsOn = false;
const lyr = { trackId: null, lines: [], plain: null, status: 'idle', idx: -1, userScrollUntil: 0, source: '' };
function parseLrc(text) {
  let offset = 0;
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const off = raw.match(/^\[offset:\s*([+-]?\d+)\]/i);
    if (off) { offset = +off[1] / 1000; continue; }
    const stamps = [...raw.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if (!stamps.length) continue;
    const words = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const s of stamps) out.push({ t: +s[1] * 60 + +s[2] + (s[3] ? +`0.${s[3]}` : 0) - offset, text: words });
  }
  return out.sort((a, b) => a.t - b.t);
}
async function loadLyrics(force = false) {
  const t = current();
  if (!t) return;
  if (!force && lyr.trackId === t.id && lyr.status !== 'error') { renderLyrics(); return; }
  Object.assign(lyr, { trackId: t.id, lines: [], plain: null, status: 'loading', idx: -1, source: '' });
  renderLyrics();
  const r = await api.getLyrics(t.id, { refresh: force });
  if (current()?.id !== t.id) return;
  if (r.status === 'ok') {
    lyr.lines = r.synced ? parseLrc(r.synced) : [];
    lyr.plain = !lyr.lines.length ? r.plain : null;
    lyr.status = r.instrumental && !lyr.lines.length && !lyr.plain ? 'instrumental' : 'ok';
    lyr.source = r.source || '';
  } else lyr.status = r.status; // none | error
  renderLyrics();
}
function renderLyrics() {
  const box = $('#lyr-scroll'), foot = $('#lyr-foot');
  lyr.idx = -1;
  if (lyr.status === 'loading') { box.innerHTML = '<div class="lyr-msg"><span class="lyr-dots"><i></i><i></i><i></i></span>Finding lyrics…</div>'; foot.innerHTML = ''; return; }
  if (lyr.status === 'instrumental') { box.innerHTML = '<div class="lyr-msg big">♪ Instrumental</div>'; foot.innerHTML = ''; return; }
  if (lyr.status === 'none' || lyr.status === 'error') {
    box.innerHTML = `<div class="lyr-msg">${lyr.status === 'error' ? 'Couldn’t reach the lyrics service. Check your internet connection.' : 'No lyrics found for this song.'}</div>`;
    foot.innerHTML = '<button class="ghost-btn small" data-lyr="search">Search for lyrics…</button>' + (lyr.status === 'error' ? ' <button class="ghost-btn small" data-lyr="retry">Try again</button>' : '');
    return;
  }
  if (lyr.lines.length) {
    box.innerHTML = '<div class="lyr-pad"></div>' + lyr.lines.map((l, i) => `<div class="lyr-line${l.text ? '' : ' gap'}" data-i="${i}">${l.text ? esc(l.text) : '♪'}</div>`).join('') + '<div class="lyr-pad"></div>';
    box.scrollTop = 0;
  } else {
    box.innerHTML = `<div class="lyr-plain">${esc(lyr.plain || '').replace(/\n/g, '<br>')}</div>`;
  }
  foot.innerHTML = `<span>${lyr.lines.length ? '' : 'Not time-synced · '}Lyrics from ${esc(lyr.source)}</span><button class="link-btn" data-lyr="search">Wrong lyrics?</button>`;
  syncLyrics(true);
}
function syncLyrics(jump = false) {
  if (!lyr.lines.length) return;
  const pos = engine.position() + 0.25; // show the line just before it's sung
  let lo = 0, hi = lyr.lines.length - 1, idx = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (lyr.lines[mid].t <= pos) { idx = mid; lo = mid + 1; } else hi = mid - 1; }
  if (idx === lyr.idx && !jump) return;
  lyr.idx = idx;
  const box = $('#lyr-scroll');
  box.querySelectorAll('.lyr-line').forEach((el, i) => { el.classList.toggle('on', i === idx); el.classList.toggle('past', i < idx); });
  if (Date.now() < lyr.userScrollUntil) return;
  const el = box.querySelector(`.lyr-line[data-i="${Math.max(0, idx)}"]`);
  if (el) box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.offsetHeight / 2, behavior: jump ? 'auto' : 'smooth' });
}
$('#lyr-scroll').addEventListener('click', (e) => {
  const el = e.target.closest('.lyr-line');
  if (el && lyr.lines.length) { engine.seek(lyr.lines[+el.dataset.i].t); lyr.userScrollUntil = 0; }
});
$('#lyr-scroll').addEventListener('wheel', () => { lyr.userScrollUntil = Date.now() + 4000; }, { passive: true });
$('#lyr-foot').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-lyr]');
  if (!b) return;
  if (b.dataset.lyr === 'retry') return loadLyrics(true);
  const t = current();
  const res = await api.searchLyrics(t.id);
  if (res?.error || !res?.length) { toast(res?.error ? 'Couldn’t reach the lyrics service' : 'No other lyrics found'); return; }
  const r = b.getBoundingClientRect();
  showMenu(r.left, r.top - 8, res.slice(0, 10).map((h) => ({
    icon: h.synced ? I.mic : '',
    label: `${h.title} — ${h.artist} (${fmt(h.duration)})${h.synced ? '' : ' · plain'}`,
    fn: async () => { await api.setLyrics(t.id, h); lyr.trackId = null; loadLyrics(); },
  })));
});

// Move the cover + info to the left (or back) with a smooth glide.
function setLyricsOn(on, animate = true) {
  if (on === state.lyricsOn && focusEl.classList.contains('lyrics-on') === on) { if (on) loadLyrics(); return; }
  const targets = [$('#fx-cover'), $('.fx-info')];
  const before = targets.map((el) => el.getBoundingClientRect());
  state.lyricsOn = on;
  api.setSetting('lyricsOn', on);
  focusEl.classList.toggle('lyrics-on', on);
  $('#fx-lyrics').classList.toggle('on', on);
  $('#btn-lyrics').classList.toggle('on', on);
  if (animate && focusOpen()) {
    targets.forEach((el, i) => {
      const a = before[i], b = el.getBoundingClientRect();
      if (!b.width) return;
      el.animate([
        { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`, transformOrigin: 'top left' },
        { transform: 'none', transformOrigin: 'top left' },
      ], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }
  if (on) loadLyrics();
}
$('#fx-lyrics').onclick = () => setLyricsOn(!state.lyricsOn);
$('#btn-lyrics').onclick = () => { if (!current()) { toast('Play something first'); return; } setLyricsOn(true, false); openFocus(); };
engine.addEventListener('trackchange', () => { if (state.lyricsOn && focusOpen()) loadLyrics(); });
// Check the current lyric line ~7×/sec, only while lyrics are on screen.
setInterval(() => { if (state.lyricsOn && !document.hidden && focusOpen()) syncLyrics(); }, 150);

// ---------------------------------------------------------------------------
// Equalizer
// ---------------------------------------------------------------------------
const eqUI = initEq({ engine, api, $, button: null, extraButtons: [$('#fx-eq'), $('#btn-more')] });
$('#fx-eq').onclick = () => eqUI.toggle();

// ---------------------------------------------------------------------------
// Tray & background settings
// ---------------------------------------------------------------------------
function pushTray() {
  const t = current();
  api.trayUpdate({ title: t?.title || null, artist: t?.artist || null, playing: engine.playing });
}
engine.addEventListener('trackchange', pushTray);
engine.addEventListener('state', pushTray);
api.onTrayCommand((c) => { if (c === 'toggle') togglePlay(); else if (c === 'next') next(); else if (c === 'prev') prev(); });
async function renderBackgroundSettings() {
  const s = await api.getBackground();
  $('#bg-tray').checked = s.closeToTray;
  $('#bg-login').checked = s.openAtLogin;
  $('#bg-hidden').checked = s.startHidden;
  $('#bg-login').disabled = !s.available;
  $('#bg-hidden').disabled = !s.available || !s.openAtLogin;
  $('#bg-hint').textContent = s.available ? '' : `${OS.startHint} works in the installed Jewl (not when running from the code folder).`;
}
for (const [id, key] of [['#bg-tray', 'closeToTray'], ['#bg-login', 'openAtLogin'], ['#bg-hidden', 'startHidden']]) {
  $(id).onchange = async (e) => { await api.setBackground({ [key]: e.target.checked }); renderBackgroundSettings(); };
}

// ---------------------------------------------------------------------------
// Artist page: actions, photo picker, background lookups
// ---------------------------------------------------------------------------
$('#ar-play').onclick = () => state.artistAll?.length && (state.source = state.artist, playTracksAtSource(state.artistAll, 0, state.artist));
$('#ar-shuffle').onclick = () => {
  const list = state.artistAll || [];
  if (!list.length) return;
  state.shuffle = true; updateShuffleBtn(); api.setSetting('shuffle', true);
  playTracksAtSource(list, Math.floor(Math.random() * list.length), state.artist);
};
function playTracksAtSource(tracks, i, source) { playTracksAt(tracks, i); state.source = source; updateFocus(); }
$('#ar-top').addEventListener('click', (e) => { const r = e.target.closest('.trow'); if (r) playTracksAtSource(state.artistTop, +r.dataset.i, state.artist); });
$('#ar-appears').addEventListener('click', (e) => { const r = e.target.closest('.trow'); if (r) playTracksAtSource(state.artistAppears, +r.dataset.i, `${state.artist} (appears on)`); });
for (const sel of ['#ar-top', '#ar-appears']) {
  $(sel).addEventListener('contextmenu', (e) => {
    const r = e.target.closest('.trow');
    if (!r) return;
    e.preventDefault();
    const list = sel === '#ar-top' ? state.artistTop : state.artistAppears;
    trackMenu(list[+r.dataset.i], e.clientX, e.clientY);
  });
}
$('#ar-top-more').onclick = () => { state.artistTopOpen = !state.artistTopOpen; state.renderArtistTop?.(); };
// Collapse the artist list to a slim strip of photos (remembered between launches).
function setArtistListCollapsed(on, save = true) {
  $('#view-artists').classList.toggle('list-collapsed', on);
  $('#artist-collapse').innerHTML = on ? I.chevronRight : I.chevronLeft;
  $('#artist-collapse').title = on ? 'Show the full list' : 'Collapse the list';
  if (save) api.setSetting('artistListCollapsed', on);
}
$('#artist-collapse').onclick = () => setArtistListCollapsed(!$('#view-artists').classList.contains('list-collapsed'));
$('#ar-similar').addEventListener('click', (e) => { const b = e.target.closest('.ar-sim'); if (b) goArtist(b.dataset.artist); });
$('#ar-bio-more').onclick = () => {
  const p = $('#ar-bio');
  p.classList.toggle('expanded');
  $('#ar-bio-more').textContent = p.classList.contains('expanded') ? 'Show less' : 'Read more';
};
function artistMenu(name, x, y) {
  showMenu(x, y, [
    { icon: I.play, label: 'Play all', fn: async () => { if (state.artist !== name) { goArtist(name); } $('#ar-play').click(); } },
    { icon: I.person, label: 'Change photo…', fn: () => openArtistPhoto(name) },
    { icon: I.wave, label: 'Refresh photo & bio', fn: async () => {
      toast(`Looking up ${name}…`);
      const a = await api.getArtist(name, { force: true });
      if (a?.has_image) state.artistImages.set(artistKeyOf(name), a.image_v);
      toast(a?.bio || a?.has_image ? `Updated ${name}` : `Couldn’t find more about ${name}`);
      if (state.view === 'artists') renderArtists();
    } },
  ]);
}
$('#ar-more').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); artistMenu(state.artist, r.left, r.bottom + 4); };
$('#ar-photo').onclick = () => openArtistPhoto(state.artist);
$('#artist-list').addEventListener('contextmenu', (e) => {
  const it = e.target.closest('.artist-item');
  if (!it) return;
  e.preventDefault();
  artistMenu(it.dataset.artist, e.clientX, e.clientY);
});

// Photo picker (Deezer results, or your own image)
let photoArtist = null;
async function openArtistPhoto(name) {
  if (!name) return;
  photoArtist = name;
  $('#ap-title').textContent = `Photo for ${name}`;
  $('#ap-query').value = name;
  $('#artist-photo-modal').classList.remove('hidden');
  searchArtistPhotos();
}
function closeArtistPhoto() { $('#artist-photo-modal').classList.add('hidden'); photoArtist = null; }
async function searchArtistPhotos() {
  const box = $('#ap-results');
  box.innerHTML = '<div class="hint">Searching…</div>';
  const res = await api.searchArtistImages($('#ap-query').value.trim() || photoArtist);
  if (res?.error) { box.innerHTML = `<div class="hint">Couldn’t search: ${esc(res.error)}</div>`; return; }
  box.innerHTML = res.length ? res.map((r, i) => `<div class="cr" data-i="${i}" title="${esc(r.name)}">
    <img src="${esc(r.thumb)}" alt=""><div class="ct">${esc(r.name)}</div><div class="ca">${r.fans ? `${r.fans.toLocaleString()} fans` : ''}</div></div>`).join('')
    : '<div class="hint">No photos found. Try a different spelling, or choose an image file.</div>';
  box.onclick = async (e) => {
    const el = e.target.closest('.cr');
    if (!el) return;
    const a = await api.setArtistImageUrl(photoArtist, res[+el.dataset.i].picture);
    applyArtistPhoto(a);
  };
}
function applyArtistPhoto(a) {
  if (!a) return;
  state.artistImages.set(artistKeyOf(a.name), a.image_v || Date.now());
  toast(`Photo updated for ${a.name}`);
  closeArtistPhoto();
  if (state.view === 'artists') renderArtists();
}
$('#ap-search').onclick = searchArtistPhotos;
$('#ap-query').addEventListener('keydown', (e) => { if (e.key === 'Enter') searchArtistPhotos(); });
$('#ap-file').onclick = async () => applyArtistPhoto(await api.setArtistImageFile(photoArtist));
$('#ap-auto').onclick = async () => applyArtistPhoto(await api.resetArtistImage(photoArtist));
$('#ap-cancel').onclick = closeArtistPhoto;
$('#artist-photo-modal').addEventListener('click', (e) => { if (e.target.id === 'artist-photo-modal') closeArtistPhoto(); });

// Look up photos & bios for every artist in the background (only ones not looked up yet).
let artistToast = false;
api.onArtistsProgress(async (p) => {
  if (artistToast) {
    const t = $('#scan-toast');
    t.classList.remove('hidden');
    $('#scan-text').textContent = p.done < p.total ? `Getting artist photos & bios… ${p.done + 1} / ${p.total}${p.name ? ` · ${p.name}` : ''}` : `Done · found info for ${p.found} of ${p.total} artists`;
    $('#scan-fill').style.width = `${p.total ? (p.done / p.total) * 100 : 100}%`;
    if (p.done >= p.total) { artistToast = false; setTimeout(() => t.classList.add('hidden'), 3000); }
  }
  if (p.done >= p.total || p.done % 5 === 4) {
    await loadArtistImages();
    if (state.view === 'artists') document.querySelectorAll('.artist-item').forEach((it) => refreshArtistAvatar(it.dataset.artist));
  }
});
$('#artists-btn').onclick = () => { closeSettings(); artistToast = true; api.fetchAllArtists({ force: true }); };
let artistFetchTimer;
const scheduleArtistFetch = () => { clearTimeout(artistFetchTimer); artistFetchTimer = setTimeout(() => api.fetchAllArtists(), 5000); };
api.onLibraryChanged(scheduleArtistFetch);

// ---------------------------------------------------------------------------
// Output device picker
// ---------------------------------------------------------------------------
state.output = { id: 'default', label: '' };
async function listOutputs() {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === 'audiooutput' && d.deviceId !== 'communications');
  } catch { return []; }
}
const outputName = (d, i) => (d.deviceId === 'default' ? `System default${d.label ? ` (${d.label.replace(/^Default - /, '')})` : ''}` : d.label || `Output device ${i + 1}`);
async function applyOutput(saved, { quiet = false } = {}) {
  const outs = await listOutputs();
  const match = saved.id === 'default' ? null : outs.find((o) => o.deviceId === saved.id) || outs.find((o) => saved.label && o.label === saved.label);
  try {
    await engine.setOutput(match ? match.deviceId : 'default');
    state.outputActive = match ? match.deviceId : 'default';
    if (!match && saved.id !== 'default' && !quiet) toast(`“${saved.label || 'That device'}” isn’t connected. Playing on the system default.`);
  } catch (e) { if (!quiet) toast(e.message); }
}
async function setOutput(d) {
  state.output = { id: d.deviceId, label: d.label || '' };
  api.setSetting('outputDevice', state.output);
  await applyOutput(state.output);
  toast(`Playing on ${outputName(d, 0)}`);
  renderOutputSelect();
}
async function renderOutputSelect() {
  const outs = await listOutputs();
  const sel = $('#output-device');
  sel.innerHTML = outs.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(outputName(d, i))}</option>`).join('') || '<option value="default">System default</option>';
  sel.value = outs.some((o) => o.deviceId === state.outputActive) ? state.outputActive : 'default';
  $('#output-hint').textContent = typeof engine.ctx.setSinkId === 'function' ? '' : 'Choosing an output device isn’t supported on this system.';
}
$('#output-device').onchange = async (e) => { const d = (await listOutputs()).find((o) => o.deviceId === e.target.value); if (d) setOutput(d); };
async function outputMenu(x, y) {
  const outs = await listOutputs();
  showMenu(x, y, outs.map((d, i) => ({ icon: d.deviceId === (state.outputActive || 'default') ? I.check : '', label: outputName(d, i), fn: () => setOutput(d) })));
  const m = $('#ctxmenu');
  m.style.top = `${Math.max(8, y - m.offsetHeight)}px`;
}
// Headphones plugged in / unplugged: re-apply the chosen device.
navigator.mediaDevices?.addEventListener('devicechange', () => { applyOutput(state.output, { quiet: true }); if (!$('#settings').classList.contains('hidden')) renderOutputSelect(); });

// ---------------------------------------------------------------------------
// Global hotkeys (customizable)
// ---------------------------------------------------------------------------
const HK_LABELS = {
  playpause: 'Play / pause', next: 'Next song', prev: 'Previous song', volup: 'Volume up', voldown: 'Volume down',
  mute: 'Mute / unmute', like: 'Favorite the playing album', show: 'Show / hide Jewl',
};
let hkRecording = null;
const prettyAccel = (a) => (a ? a.split('+').map((k) => `<kbd>${esc(k.replace('Super', 'Win'))}</kbd>`).join('<span class="kplus">+</span>') : '<span class="hk-none">Not set</span>');
async function renderHotkeys(s) {
  s = s || await api.getHotkeys();
  $('#hk-enabled').checked = s.enabled;
  $('#hotkey-list').classList.toggle('disabled', !s.enabled);
  $('#hotkey-list').innerHTML = Object.keys(HK_LABELS).map((action) => {
    const failed = s.enabled && s.failed.includes(action);
    return `<div class="hk-row" data-action="${action}">
      <span class="hk-label">${esc(HK_LABELS[action])}${failed ? '<span class="hk-warn">Used by another app — pick a different one</span>' : ''}</span>
      <button class="hk-key${hkRecording === action ? ' recording' : ''}" title="Click, then press the new combination">${hkRecording === action ? 'Press keys… (Esc to cancel)' : prettyAccel(s.keys[action])}</button>
      <button class="icon-btn tiny hk-clear" title="Remove this hotkey">${I.close}</button></div>`;
  }).join('');
}
function accelFrom(e) {
  const mods = [];
  if (e.ctrlKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');
  const c = e.code;
  let k = null;
  if (/^Key[A-Z]$/.test(c)) k = c.slice(3);
  else if (/^Digit\d$/.test(c)) k = c.slice(5);
  else if (/^F\d{1,2}$/.test(c)) k = c;
  else if (/^Numpad\d$/.test(c)) k = 'num' + c.slice(6);
  else k = {
    ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Space: 'Space', Enter: 'Enter', Tab: 'Tab', Home: 'Home', End: 'End',
    PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';',
    Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`', MediaPlayPause: 'MediaPlayPause', MediaTrackNext: 'MediaNextTrack',
    MediaTrackPrevious: 'MediaPreviousTrack', MediaStop: 'MediaStop', NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv',
  }[c];
  if (!k) return null; // only a modifier so far
  if (!mods.length && !/^F\d+$/.test(k) && !/^Media/.test(k)) return { error: 'Add Ctrl, Alt or Shift so it doesn’t clash with typing.' };
  return { accel: [...mods, k].join('+') };
}
window.addEventListener('keydown', async (e) => {
  if (!hkRecording) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const action = hkRecording;
  if (e.key === 'Escape') { hkRecording = null; await api.pauseHotkeys(false); renderHotkeys(); return; }
  if (e.key === 'Backspace' || e.key === 'Delete') { hkRecording = null; renderHotkeys(await api.setHotkeys({ keys: { [action]: '' } })); return; }
  const r = accelFrom(e);
  if (!r) return;
  if (r.error) { toast(r.error); return; }
  hkRecording = null;
  const cur = await api.getHotkeys();
  const keys = { [action]: r.accel };
  for (const [other, a] of Object.entries(cur.keys)) if (other !== action && a === r.accel) keys[other] = ''; // no duplicates
  const s = await api.setHotkeys({ keys });
  renderHotkeys(s);
  toast(s.failed.includes(action) ? `${r.accel} is already used by another app` : `${HK_LABELS[action]}: ${r.accel}`);
}, true);
$('#hotkey-list').addEventListener('click', async (e) => {
  const row = e.target.closest('.hk-row');
  if (!row) return;
  if (e.target.closest('.hk-clear')) { renderHotkeys(await api.setHotkeys({ keys: { [row.dataset.action]: '' } })); return; }
  if (e.target.closest('.hk-key')) { hkRecording = row.dataset.action; await api.pauseHotkeys(true); renderHotkeys(); }
});
$('#hk-enabled').onchange = async (e) => renderHotkeys(await api.setHotkeys({ enabled: e.target.checked }));
$('#hk-reset').onclick = async () => renderHotkeys(await api.resetHotkeys());
api.onHotkey((a) => {
  if (a === 'playpause') togglePlay();
  else if (a === 'next') next();
  else if (a === 'prev') prev();
  else if (a === 'volup') setVolume(state.volume + 0.05);
  else if (a === 'voldown') setVolume(state.volume - 0.05);
  else if (a === 'mute') { state.muted = !state.muted; applyVolume(); }
  else if (a === 'like') { const t = current(); if (t) toggleFavorite(t.album_id); }
});

// ---------------------------------------------------------------------------
// Queue tools: drag to reorder, shuffle upcoming, save as playlist
// ---------------------------------------------------------------------------
enableDragSort($('#np-queue'), () => {
  const order = [...document.querySelectorAll('#np-queue .trow[draggable="true"]')].map((r) => +r.dataset.qi);
  const moved = new Set(order);
  const head = state.queue.slice(0, state.index + 1);
  const rest = state.queue.slice(state.index + 1).filter((_, k) => !moved.has(state.index + 1 + k)); // songs beyond the shown list
  state.queue = [...head, ...order.map((qi) => state.queue[qi]), ...rest];
  if (!state.shuffle) state.original = state.queue.slice();
  engine.rescheduleNext();
  renderQueue();
});
$('#np-shuffle-up').onclick = () => {
  const up = state.queue.slice(state.index + 1);
  if (up.length < 2) return;
  state.queue = [...state.queue.slice(0, state.index + 1), ...shuffleArr(up)];
  engine.rescheduleNext();
  renderQueue();
  toast('Shuffled what’s up next');
};
$('#np-save').onclick = async () => {
  const songs = state.queue.filter((t) => !t.cd);
  if (!songs.length) { if (state.queue.length) toast('Songs on a CD can’t be saved in a playlist'); return; }
  const name = await promptText('Save queue as playlist', state.source ? `${state.source} (queue)` : 'Queue');
  if (!name) return;
  const id = await api.createPlaylist(name);
  await api.addToPlaylist(id, songs.map((t) => t.id));
  toast(`Saved ${songs.length} songs as “${name}”`);
};
$('#np-queue').addEventListener('contextmenu', (e) => {
  const row = e.target.closest('.trow');
  if (!row) return;
  e.preventDefault();
  const qi = +row.dataset.qi, t = state.queue[qi];
  showMenu(e.clientX, e.clientY, [
    { icon: I.play, label: 'Play now', fn: () => playIndex(qi) },
    qi > state.index + 1 && { icon: I.playNext, label: 'Play next', fn: () => {
      const [x] = state.queue.splice(qi, 1);
      state.queue.splice(state.index + 1, 0, x);
      engine.rescheduleNext(); renderQueue();
    } },
    { icon: I.close, label: 'Remove from queue', fn: () => removeFromQueue(qi) },
    !t.cd && { icon: I.playlist, label: 'Add to playlist…', fn: () => playlistPicker([t.id], e.clientX, e.clientY) },
    '-',
    { icon: I.album, label: t.cd ? 'Go to the CD' : 'Go to album', fn: () => openAlbum(t.album_id) },
  ].filter(Boolean));
});

// ---------------------------------------------------------------------------
// Folder view: browse the music folder as it is on disk
// ---------------------------------------------------------------------------
state.folderPath = '';
let folderIdx = null, folderIdxFor = null;
const lc = (s) => s.toLowerCase();
function buildFolderIndex() {
  const root = (state.folder || '').replace(/[\\/]+$/, '');
  const idx = new Map();
  const node = (rel) => { if (!idx.has(rel)) idx.set(rel, { dirs: new Set(), files: [], count: 0, cover: null }); return idx.get(rel); };
  node('');
  for (const t of state.songs || []) {
    if (!t.path || !lc(t.path).startsWith(lc(root) + '\\') && !lc(t.path).startsWith(lc(root) + '/')) continue;
    const parts = t.path.slice(root.length + 1).split(/[\\/]/);
    parts.pop();
    let rel = '';
    node('').count++;
    if (!node('').cover && state.albumById.get(t.album_id)?.has_cover) node('').cover = t.album_id;
    for (const p of parts) {
      node(rel).dirs.add(p);
      rel = rel ? `${rel}\\${p}` : p;
      const n = node(rel);
      n.count++;
      if (!n.cover && state.albumById.get(t.album_id)?.has_cover) n.cover = t.album_id;
    }
    node(rel).files.push(t);
  }
  for (const n of idx.values()) n.files.sort((a, b) => (a.disc_no - b.disc_no) || ((a.track_no ?? 999) - (b.track_no ?? 999)) || a.path.localeCompare(b.path));
  return idx;
}
const folderTracksDeep = (rel) => {
  const out = [];
  const walk = (r) => { const n = folderIdx.get(r); if (!n) return; out.push(...n.files); [...n.dirs].sort((a, b) => a.localeCompare(b)).forEach((d) => walk(r ? `${r}\\${d}` : d)); };
  walk(rel);
  return out;
};
async function renderFolders() {
  if (!state.songs) state.songs = await api.getAllTracks();
  if (!folderIdx || folderIdxFor !== state.songs) { folderIdx = buildFolderIndex(); folderIdxFor = state.songs; }
  if (!folderIdx.has(state.folderPath)) state.folderPath = '';
  const rel = state.folderPath, n = folderIdx.get(rel);
  const parts = rel ? rel.split('\\') : [];
  const rootName = (state.folder || 'Music').split(/[\\/]/).filter(Boolean).pop() || 'Music';
  $('#folder-crumbs').innerHTML = [`<button data-rel="">${esc(rootName)}</button>`, ...parts.map((p, i) => `<span class="crumb-sep">›</span><button data-rel="${esc(parts.slice(0, i + 1).join('\\'))}">${esc(p)}</button>`)].join('');
  const dirs = [...n.dirs].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  $('#folder-summary').textContent = `${dirs.length} folder${dirs.length === 1 ? '' : 's'} · ${n.count.toLocaleString()} song${n.count === 1 ? '' : 's'} in total`;
  $('#folder-dirs').innerHTML = dirs.map((d) => {
    const sub = folderIdx.get(rel ? `${rel}\\${d}` : d);
    const u = sub.cover && coverUrl(sub.cover, 96);
    return `<div class="fdir" data-dir="${esc(d)}" title="${esc(d)}">
      <div class="fdir-art">${u ? `<img src="${u}" loading="lazy" alt="">` : I.folder}</div>
      <div class="fdir-info"><div class="tt">${esc(d)}</div><div class="ta">${sub.count} song${sub.count === 1 ? '' : 's'}${sub.dirs.size ? ` · ${sub.dirs.size} folder${sub.dirs.size === 1 ? '' : 's'}` : ''}</div></div>
      <button class="icon-btn fdir-play" title="Play this folder">${I.play}</button></div>`;
  }).join('');
  const cur = current();
  state.folderFiles = n.files;
  $('#folder-files').innerHTML = n.files.length ? `<h3 class="sub-title">Songs in this folder</h3>` + n.files.map((t, i) => `<div class="trow${cur && cur.id === t.id ? ' current' : ''}" data-i="${i}" data-tid="${t.id}">
    <div class="num"><span class="n">${i + 1}</span><span class="pl">${I.play}</span><span class="eqw">${EQ}</span></div>
    <div class="ti"><div class="tt">${esc(t.title)}</div><div class="ta">${esc(t.artist)} — ${esc(t.album)} · ${esc(t.path.split(/[\\/]/).pop())}</div></div>
    <div class="pc">${t.codec || ''}</div><div class="du">${fmt(t.duration)}</div></div>`).join('') : '';
  updatePlayingMarks();
}
function openFolder(rel) { state.folderPath = rel; $('#view-folders').scrollTop = 0; renderFolders(); recordNav({ view: 'folders', folder: rel }); }
const folderAbs = (rel) => (rel ? `${state.folder.replace(/[\\/]+$/, '')}\\${rel}` : state.folder);
function playFolder(rel, shuffle = false) {
  const list = folderTracksDeep(rel);
  if (!list.length) return;
  if (shuffle) { state.shuffle = true; updateShuffleBtn(); api.setSetting('shuffle', true); }
  playTracksAt(list, shuffle ? Math.floor(Math.random() * list.length) : 0);
  state.source = rel ? rel.split('\\').pop() : 'Music folder';
  updateFocus();
}
$('#folder-crumbs').addEventListener('click', (e) => { const b = e.target.closest('button[data-rel]'); if (b) openFolder(b.dataset.rel); });
$('#folder-dirs').addEventListener('click', (e) => {
  const d = e.target.closest('.fdir');
  if (!d) return;
  const rel = state.folderPath ? `${state.folderPath}\\${d.dataset.dir}` : d.dataset.dir;
  if (e.target.closest('.fdir-play')) playFolder(rel); else openFolder(rel);
});
$('#folder-dirs').addEventListener('contextmenu', (e) => {
  const d = e.target.closest('.fdir');
  if (!d) return;
  e.preventDefault();
  const rel = state.folderPath ? `${state.folderPath}\\${d.dataset.dir}` : d.dataset.dir;
  showMenu(e.clientX, e.clientY, [
    { icon: I.play, label: 'Play folder', fn: () => playFolder(rel) },
    { icon: I.shuffle, label: 'Shuffle folder', fn: () => playFolder(rel, true) },
    { icon: I.addQueue, label: 'Add to queue', fn: () => { queueTracks(folderTracksDeep(rel), false); toast(`Added “${d.dataset.dir}” to the queue`); } },
    { icon: I.folder, label: `Show in ${OS.fileManager}`, fn: () => api.openPath(folderAbs(rel)) },
  ]);
});
$('#folder-files').addEventListener('dblclick', (e) => { const r = e.target.closest('.trow'); if (r) { playTracksAt(state.folderFiles, +r.dataset.i); state.source = state.folderPath.split('\\').pop() || 'Music folder'; } });
$('#folder-files').addEventListener('click', (e) => { const r = e.target.closest('.trow'); if (r && e.target.closest('.num')) playTracksAt(state.folderFiles, +r.dataset.i); });
$('#folder-files').addEventListener('contextmenu', (e) => {
  const r = e.target.closest('.trow');
  if (!r) return;
  e.preventDefault();
  const i = +r.dataset.i;
  trackMenu(state.folderFiles[i], e.clientX, e.clientY, { playFrom: () => playTracksAt(state.folderFiles, i) });
});
$('#folder-play').onclick = () => playFolder(state.folderPath);
$('#folder-shuffle').onclick = () => playFolder(state.folderPath, true);
$('#folder-open').onclick = () => api.openPath(folderAbs(state.folderPath));
api.onLibraryChanged(() => { folderIdx = null; });

// ---------------------------------------------------------------------------
// Tag fixer: look an album up on MusicBrainz, preview, then write to the files (with undo)
// ---------------------------------------------------------------------------
const tf = { albumId: null, releases: [], release: null, local: [], matches: null };
const tfNorm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s*[([].*?[)\]]/g, ' ')
  .replace(/\b(feat|ft|featuring)\b.*$/, '').replace(/[^a-z0-9$]+/g, ' ').trim();
function tfMatch(local, rel) {
  // Score every local/release pair on title and length, then pick the best pairs one by one.
  const pairs = [];
  local.forEach((l, li) => rel.forEach((r, ri) => {
    const a = tfNorm(l.title), b = tfNorm(r.title);
    let s = a && a === b ? 3 : a && b && (a.includes(b) || b.includes(a)) ? 2 : 0;
    const dd = Math.abs((l.duration || 0) - (r.length || 0));
    if (r.length && dd < 3) s += 1; else if (r.length && dd > 20) s -= 1;
    if (s > 0) pairs.push({ li, ri, s });
  }));
  pairs.sort((x, y) => y.s - x.s);
  const usedL = new Set(), usedR = new Set(), out = new Array(local.length).fill(null);
  for (const p of pairs) if (!usedL.has(p.li) && !usedR.has(p.ri)) { usedL.add(p.li); usedR.add(p.ri); out[p.li] = rel[p.ri]; }
  // Same number of songs and nothing matched by name: fall back to the current order.
  if (!usedL.size && local.length === rel.length) local.forEach((_, i) => { out[i] = rel[i]; });
  return out;
}
async function openTagFix(albumId) {
  const a = state.albumById.get(albumId);
  if (!a) return;
  Object.assign(tf, { albumId, releases: [], release: null, local: await api.getAlbumTracks(albumId), matches: null });
  $('#tf-title').textContent = `Fix tags · ${a.title}`;
  $('#tf-artist').value = a.artist === 'Various Artists' ? '' : a.artist;
  $('#tf-album').value = a.title;
  $('#tf-releases').innerHTML = '';
  $('#tf-preview').innerHTML = '';
  $('#tf-apply').disabled = true;
  $('#tagfix-list').classList.add('hidden');
  $('#tagfix-modal').classList.remove('hidden');
  tfSearch();
}
function closeTagFix() { $('#tagfix-modal').classList.add('hidden'); }
async function tfSearch() {
  $('#tf-status').textContent = 'Searching MusicBrainz…';
  $('#tf-releases').innerHTML = '';
  const res = await api.tagfixSearch(tf.albumId, { artist: $('#tf-artist').value.trim(), album: $('#tf-album').value.trim() });
  if (res?.error) { $('#tf-status').textContent = `Couldn’t reach MusicBrainz: ${res.error}`; return; }
  tf.releases = res;
  if (!res.length) { $('#tf-status').textContent = 'No matches. Try simpler words (e.g. without “Deluxe”).'; return; }
  const n = tf.local.length;
  const best = [...res].sort((x, y) => (Math.abs(x.tracks - n) - Math.abs(y.tracks - n)) || (y.score - x.score))[0];
  $('#tf-releases').innerHTML = res.map((r) => `<button class="tf-rel" data-id="${r.id}">
    <b>${esc(r.title)}</b><span>${esc(r.artist)}</span>
    <span class="tf-meta">${[r.date?.slice(0, 4), r.country, `${r.tracks} songs`, r.format, r.type].filter(Boolean).map(esc).join(' · ')}</span></button>`).join('');
  tfPick(best.id);
}
async function tfPick(id) {
  document.querySelectorAll('.tf-rel').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
  $('#tf-status').textContent = 'Loading the tracklist…';
  const rel = await api.tagfixRelease(id);
  if (!rel || rel.error) { $('#tf-status').textContent = `Couldn’t load that release${rel?.error ? `: ${rel.error}` : ''}`; return; }
  tf.release = rel;
  tf.matches = tfMatch(tf.local, rel.tracks);
  tfRenderPreview();
}
function tfOpt(id) { return $(`#tf-o-${id}`)?.checked; }
function tfRenderPreview() {
  const rel = tf.release, a = state.albumById.get(tf.albumId);
  const matched = tf.matches.filter(Boolean).length;
  const keep = { nums: tfOpt('nums') ?? true, year: tfOpt('year') ?? (!!rel.year && rel.year !== a.year), kind: tfOpt('kind') ?? !!rel.releaseType, titles: tfOpt('titles') ?? false, cover: tfOpt('cover') ?? !a.has_cover };
  const rows = tf.local.map((l, i) => {
    const m = tf.matches[i];
    if (!m) return `<tr class="nomatch"><td>${esc(l.title)}</td><td colspan="3">No match on this release, left unchanged</td></tr>`;
    const num = (cur, nw) => (cur === nw ? `${nw}` : `<s>${cur ?? '–'}</s> → <b>${nw}</b>`);
    const titleChanged = m.title && m.title !== l.title;
    return `<tr><td>${esc(l.title)}</td><td>${num(l.track_no, m.track)}</td><td>${num(l.disc_no, m.disc)}</td><td>${titleChanged ? esc(m.title) : '<span class="same">same</span>'}</td></tr>`;
  }).join('');
  $('#tf-preview').innerHTML = `
    <div class="tf-opts">
      <label class="check"><input type="checkbox" id="tf-o-nums" ${keep.nums ? 'checked' : ''}/> Track &amp; disc numbers</label>
      <label class="check"><input type="checkbox" id="tf-o-year" ${keep.year ? 'checked' : ''} ${rel.year ? '' : 'disabled'}/> Year ${!rel.year ? '(not listed)' : rel.year === a.year ? `(already ${rel.year})` : `(${a.year || '–'} → ${rel.year})`}</label>
      <label class="check"><input type="checkbox" id="tf-o-kind" ${keep.kind ? 'checked' : ''} ${rel.releaseType ? '' : 'disabled'}/> Release type ${rel.releaseType ? `(${KIND_LABEL[rel.releaseType]})` : ''}</label>
      <label class="check"><input type="checkbox" id="tf-o-titles" ${keep.titles ? 'checked' : ''}/> Song titles</label>
      <label class="check"><input type="checkbox" id="tf-o-cover" ${keep.cover ? 'checked' : ''}/> Cover art${a.has_cover ? ' (replace)' : ' (album has none)'}</label>
    </div>
    <table class="tf-table"><thead><tr><th>Your file</th><th>Track</th><th>Disc</th><th>Title on MusicBrainz</th></tr></thead><tbody>${rows}</tbody></table>`;
  $('#tf-status').textContent = `Matched ${matched} of ${tf.local.length} songs to “${rel.title}” (${rel.tracks.length} songs on MusicBrainz).`;
  $('#tf-apply').disabled = !matched;
}
$('#tf-preview').addEventListener('change', () => tfRenderPreview());
$('#tf-releases').addEventListener('click', (e) => { const b = e.target.closest('.tf-rel'); if (b) tfPick(b.dataset.id); });
$('#tf-search').onclick = tfSearch;
for (const id of ['#tf-artist', '#tf-album']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') tfSearch(); });
$('#tf-cancel').onclick = closeTagFix;
$('#tagfix-modal').addEventListener('click', (e) => { if (e.target.id === 'tagfix-modal') closeTagFix(); });
$('#tf-apply').onclick = async () => {
  const rel = tf.release, a = state.albumById.get(tf.albumId);
  const o = { nums: tfOpt('nums'), year: tfOpt('year'), kind: tfOpt('kind'), titles: tfOpt('titles'), cover: tfOpt('cover') };
  const tracks = [];
  tf.local.forEach((l, i) => {
    const m = tf.matches[i];
    if (!m) return;
    const t = { id: l.id };
    if (o.nums && (l.track_no !== m.track || (l.disc_no || 1) !== m.disc || rel.discs > 1)) Object.assign(t, { track: m.track, trackCount: m.trackCount, disc: m.disc, discCount: rel.discs });
    if (o.titles && m.title && m.title !== l.title) t.title = m.title;
    tracks.push(t);
  });
  const plan = { tracks, year: o.year && rel.year !== a.year ? rel.year : null, releaseType: o.kind ? rel.releaseType : null, coverUrl: o.cover ? rel.coverUrl : null };
  const summary = [
    o.nums && `Track & disc numbers for ${tracks.filter((t) => t.track).length} songs`,
    plan.year && `Year → ${plan.year}`,
    plan.releaseType && `Release type → ${KIND_LABEL[plan.releaseType]}`,
    o.titles && tracks.some((t) => t.title) && `New titles for ${tracks.filter((t) => t.title).length} songs`,
    plan.coverUrl && 'Cover art from the Cover Art Archive',
  ].filter(Boolean);
  if (!summary.length) { toast('Nothing to change: the files already match'); return; }
  $('#tf-apply').disabled = true;
  $('#tf-status').textContent = 'Writing…';
  const r = await api.tagfixApply(tf.albumId, plan, summary);
  if (r?.cancelled) { $('#tf-apply').disabled = false; $('#tf-status').textContent = 'Cancelled, nothing was changed.'; return; }
  closeTagFix();
  toast(r.failed?.length ? `Fixed ${r.written} files; ${r.failed.length} couldn’t be changed` : `Fixed tags in ${r.written} file${r.written === 1 ? '' : 's'} · undo from Edit album`);
  await loadAlbums();
  state.songs = null;
  if (state.view === 'album') openAlbum(r.newId, true);
};
$('#edit-tagfix').onclick = () => { const id = editAlbumId; closeEdit(); openTagFix(id); };
// List of albums with missing tags
$('#tagfix-list-btn').onclick = async () => {
  closeSettings();
  const list = await api.tagfixNeeding();
  $('#tfl-body').innerHTML = list.length ? list.map((a) => {
    const issues = [a.missing_track && `${a.missing_track} song${a.missing_track === 1 ? '' : 's'} without track numbers`, !a.year && 'no year', !a.has_cover && 'no cover'].filter(Boolean).join(' · ');
    return `<div class="dup-row" data-id="${a.id}">${imgOrNote(a.has_cover ? `media://cover/${a.id}?v=${a.cover_v}&s=96` : null)}
      <div style="min-width:0"><div class="tt">${esc(a.title)}</div><div class="ta">${esc(a.artist)} · ${esc(issues)}</div></div>
      <div class="acts"><button class="ghost-btn small">Fix…</button></div></div>`;
  }).join('') : '<p class="hint">Every album has track numbers, a year and a cover. 🎉</p>';
  $('#tagfix-list').classList.remove('hidden');
};
$('#tfl-body').addEventListener('click', (e) => { const r = e.target.closest('.dup-row'); if (r && e.target.closest('button')) openTagFix(r.dataset.id); });
$('#tfl-close').onclick = () => $('#tagfix-list').classList.add('hidden');

// ---------------------------------------------------------------------------
// First-run onboarding: welcome → music folder → make it yours → ready → spotlight tour
// ---------------------------------------------------------------------------
const ob = { step: 0, peek: null, peeking: false, scan: null, open: false };
const OB_STEPS = ['welcome', 'folder', 'prefs', 'ready'];
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
function startOnboarding(step = 0) {
  ob.open = true;
  ob.step = step;
  api.setSetting('onboarding', 'started');
  $('#onboard').classList.remove('hidden');
  renderOnboarding();
  if (step <= 1 && !ob.peek) api.defaultFolder().then((f) => peekFolder(f));
}
async function peekFolder(folder) {
  ob.peeking = true;
  ob.peek = { folder };
  if (OB_STEPS[ob.step] === 'folder') renderOnboarding();
  ob.peek = await api.peekFolder(folder);
  ob.peeking = false;
  if (OB_STEPS[ob.step] === 'folder') renderOnboarding();
}
function obGo(step) { ob.step = step; renderOnboarding(); }
function renderOnboarding() {
  const s = OB_STEPS[ob.step];
  const body = $('#ob-body'), btns = $('#ob-btns');
  $('#ob-dots').innerHTML = OB_STEPS.map((_, i) => `<i class="${i === ob.step ? 'on' : i < ob.step ? 'done' : ''}"></i>`).join('');
  $('#onboard').dataset.step = s;
  if (s === 'welcome') {
    body.innerHTML = `
      <img class="ob-logo" src="icon.png" alt="">
      <h1>Welcome to Jewl</h1>
      <p class="ob-lead">A gapless player for the music on your PC.<br>Let's get your library set up. It takes about a minute.</p>
      <div class="ob-feats">
        <div><span>${I.disc}</span><b>Gapless</b><small>Albums play exactly as recorded</small></div>
        <div><span>${I.mic}</span><b>Lyrics</b><small>Synced, line by line</small></div>
        <div><span>${I.sparkle}</span><b>Stats</b><small>Your weekly listening recap</small></div>
      </div>`;
    btns.innerHTML = `<button class="primary-btn" id="ob-next">Get started ${I.chevronRight}</button>`;
    $('#ob-next').onclick = () => obGo(1);
  } else if (s === 'folder') {
    const p = ob.peek;
    let info;
    if (!p || ob.peeking) info = `<div class="ob-folder-info"><span class="ob-spin"></span>Looking for music…</div>`;
    else if (!p.ok) info = `<div class="ob-folder-info warn">Couldn't open this folder (${esc(p.error)}).</div>`;
    else if (!p.songs) info = `<div class="ob-folder-info warn">No music found here. Pick the folder where your MP3s or FLACs are.</div>`;
    else info = `<div class="ob-folder-info ok">${I.check}<div><b>${plural(p.songs, 'song')} found</b>${p.examples.length ? `<small>${p.examples.map(esc).join(' · ')}${p.examples.length >= 6 ? ' …' : ''}</small>` : ''}</div></div>`;
    body.innerHTML = `
      <div class="ob-icon">${I.folder}</div>
      <h1>Where's your music?</h1>
      <p class="ob-lead">Jewl plays the files in one folder (and every folder inside it). Anything you add there later shows up by itself.</p>
      <div class="ob-folder">
        <div class="ob-path" title="${esc(p?.folder || '')}">${esc(p?.folder || '…')}</div>
        <button class="ghost-btn small" id="ob-pick">Choose another…</button>
      </div>
      ${info}
      <p class="hint ob-small">MP3, FLAC, WAV, AAC/M4A, OGG, Opus and Apple Lossless all work. Your files are never moved or changed unless you edit tags yourself.</p>`;
    btns.innerHTML = `<button class="ghost-btn" id="ob-back">Back</button><button class="primary-btn" id="ob-next" ${p?.ok && p.songs && !ob.peeking ? '' : 'disabled'}>Use this folder ${I.chevronRight}</button>`;
    $('#ob-back').onclick = () => obGo(0);
    $('#ob-pick').onclick = async () => { const f = await api.pickFolder(); if (f) peekFolder(f); };
    $('#ob-next').onclick = async () => {
      state.folder = await api.useFolder(ob.peek.folder);
      state.scanning = true;
      ob.scan = { done: 0, total: ob.peek.songs };
      obScanUI();
      obGo(2);
    };
  } else if (s === 'prefs') {
    body.innerHTML = `
      <div class="ob-icon">${I.sparkle}</div>
      <h1>Make it yours</h1>
      <p class="ob-lead">You can change all of this later in Settings.</p>
      <div class="ob-pref">
        <div><b>Theme</b><small>The player bar also takes its color from the album you're playing.</small></div>
        <div class="seg" id="ob-theme"><button data-theme="dark">Dark</button><button data-theme="light">Light</button></div>
      </div>
      <div class="ob-pref">
        <div><b>Show what you're listening to on Discord</b><small>"Listening to Jewl" on your profile, with the song and album. Needs the Discord app open.</small></div>
        <label class="switch"><input type="checkbox" id="ob-discord"><span></span></label>
      </div>
      <div class="ob-pref">
        <div><b>${OS.startWith}</b><small>Opens quietly in the tray so your music and hotkeys are ready.</small></div>
        <label class="switch"><input type="checkbox" id="ob-login"><span></span></label>
      </div>`;
    const syncTheme = () => document.querySelectorAll('#ob-theme button').forEach((b) => b.classList.toggle('active', b.dataset.theme === state.theme));
    syncTheme();
    $('#ob-theme').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; state.theme = b.dataset.theme; api.setSetting('theme', state.theme); applyTheme(); syncTheme(); };
    api.discordEnabled().then((v) => { $('#ob-discord').checked = v !== false; });
    $('#ob-discord').onchange = (e) => api.discordSetEnabled(e.target.checked).then(() => { if (e.target.checked) updateDiscord(); });
    api.getBackground().then((b) => { $('#ob-login').checked = !!b.openAtLogin; });
    $('#ob-login').onchange = (e) => api.setBackground({ openAtLogin: e.target.checked, startHidden: true });
    btns.innerHTML = `<button class="ghost-btn" id="ob-back">Back</button><button class="primary-btn" id="ob-next">Continue ${I.chevronRight}</button>`;
    $('#ob-back').onclick = () => obGo(1);
    $('#ob-next').onclick = () => obGo(3);
  } else if (s === 'ready') {
    const scanning = ob.scan && !ob.scan.finished;
    body.innerHTML = `
      <div class="ob-icon ready">${scanning ? '<span class="ob-spin big"></span>' : I.check}</div>
      <h1>${scanning ? 'Almost there' : 'Your library is ready'}</h1>
      <p class="ob-lead">${scanning ? 'Jewl is still reading your music. You can start looking around now; albums appear as they’re found.' : `${plural(state.albums.length, 'album')} from ${plural(new Set(state.albums.map((a) => a.artist)).size, 'artist')}.`}
        <br>Want a quick look at what Jewl can do? It's 10 short stops.</p>
      <div class="ob-keys">
        <div><kbd>Space</kbd> play / pause</div><div><kbd>F</kbd> focus mode</div><div><kbd>L</kbd> lyrics</div><div><kbd>?</kbd> all shortcuts</div>
      </div>`;
    btns.innerHTML = `<button class="ghost-btn" id="ob-skip">Skip, start listening</button><button class="primary-btn" id="ob-next">Show me around ${I.chevronRight}</button>`;
    $('#ob-skip').onclick = () => finishOnboarding(false);
    $('#ob-next').onclick = () => finishOnboarding(true);
  }
  $('#ob-next')?.focus();
}
function obScanUI() {
  const sc = ob.scan;
  $('#ob-scan').classList.toggle('hidden', !sc || !ob.open);
  if (!sc) return;
  const frac = sc.finished ? 1 : sc.total ? sc.done / sc.total : 0;
  $('#ob-scan-fill').style.width = `${Math.round(frac * 100)}%`;
  $('#ob-scan-text').textContent = sc.finished ? `Library ready · ${plural(state.albums.length, 'album')}` : sc.done ? `Reading your music… ${sc.done.toLocaleString()} of ${sc.total.toLocaleString()}` : 'Looking for music…';
}
api.onScanProgress((p) => {
  if (!ob.scan) return;
  if (p.phase === 'reading') Object.assign(ob.scan, { done: p.done, total: p.total });
  if (p.phase === 'done') {
    ob.scan.finished = true;
    setTimeout(async () => { await loadAlbums(); obScanUI(); if (ob.open && OB_STEPS[ob.step] === 'ready') renderOnboarding(); }, 400);
  }
  obScanUI();
});
function finishOnboarding(tour) {
  ob.open = false;
  api.setSetting('onboarding', 'done');
  $('#onboard').classList.add('hidden');
  $('#scan-toast').classList.toggle('hidden', !(ob.scan && !ob.scan.finished));
  showView('albums');
  if (tour) setTimeout(() => startTour(), 350);
  else toast('Press ? any time to see every shortcut');
}
// While onboarding is open, keep the app's own keyboard shortcuts from firing behind it.
window.addEventListener('keydown', (e) => {
  if (!ob.open) return;
  e.stopImmediatePropagation();
  if (e.key === 'Enter' && !$('#ob-next')?.disabled && e.target.tagName !== 'BUTTON') $('#ob-next')?.click();
}, true);

// Spotlight tour over the real interface
const TOUR = [
  { sel: '#topbar .tabs', title: 'Your library, six ways', text: '<b>Albums</b> is home. <b>Artists</b> has photos, bios and your top songs, <b>Songs</b> lists everything, <b>Folders</b> shows your music as it is on disk, and <b>Stats</b> has a weekly recap of your listening.' },
  { sel: '#filterbar', title: 'Organize your albums', text: 'Show <b>Singles</b> and <b>EPs</b> too, bring back <b>Recently played</b>, or let <b>Roulette</b> pick an album you haven’t heard in a while. Sort and group on the right; the letters on the side jump through A–Z.' },
  { sel: '#album-grid .album', title: 'Play an album', text: 'Click a cover to open the album, or the ▶ button to play it straight away, gapless. <b>Right-click</b> anything for more: play next, add to a playlist, edit details, or fix its tags from MusicBrainz.' },
  { sel: '#topbar .search', title: 'Find anything', text: 'Search albums, artists and songs as you type. Press <kbd>Ctrl</kbd>+<kbd>F</kbd> from anywhere.' },
  { sel: '#playerbar .pb-left', title: 'Focus mode', text: 'Click the cover or song title (or press <kbd>F</kbd>) to fill the window with the album art. The ♥ favorites the album.' },
  { sel: '#btn-lyrics', title: 'Synced lyrics', text: 'Lyrics scroll along with the song and you can click a line to jump there. Press <kbd>L</kbd>.' },
  { sel: '#btn-queue', title: 'Now playing & up next', text: 'See what’s coming up, drag songs to reorder them, shuffle what’s left, or save the queue as a playlist. Press <kbd>Q</kbd>.' },
  { sel: '#btn-mini', title: 'Mini player', text: 'Shrinks Jewl to a small always-on-top player with volume. Press <kbd>M</kbd>.' },
  { sel: '#btn-more', title: 'Sound & extras', text: `The <b>equalizer</b>, the <b>visualizer</b>, and <b>output device</b>, to send music to your headphones or speakers without changing the ${IS_WIN ? 'Windows' : 'system'} default.` },
  { sel: '#settings-btn', title: 'Settings & hotkeys', text: 'Change your music folder, theme and Discord status. <b>Global hotkeys</b> work even while you’re gaming: <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>P</kbd> play/pause, <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>→</kbd> next. Customize them under Shortcuts & info.' },
];
const tour = { i: 0, open: false, stops: [] };
function startTour() {
  closeSettings();
  if (!$('#nowplaying').classList.contains('hidden')) closeNowPlaying();
  showView('albums');
  $('#view-albums').scrollTop = 0;
  tour.stops = TOUR.filter((t) => document.querySelector(t.sel));
  tour.i = 0;
  tour.open = true;
  $('#tour').classList.remove('hidden');
  placeTour();
}
function endTour(done) {
  tour.open = false;
  $('#tour').classList.add('hidden');
  toast(done ? 'You’re all set. Press ? any time for every shortcut' : 'Replay the tour any time from Settings → Shortcuts & info');
}
function placeTour() {
  const stop = tour.stops[tour.i];
  const el = document.querySelector(stop.sel);
  if (!el) { tourStep(1); return; }
  const r = el.getBoundingClientRect(), pad = 6;
  const hole = $('#tour-hole');
  Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
  $('#tour-step').textContent = `${tour.i + 1} of ${tour.stops.length}`;
  $('#tour-title').textContent = stop.title;
  $('#tour-text').innerHTML = stop.text;
  $('#tour-back').disabled = tour.i === 0;
  $('#tour-next').textContent = tour.i === tour.stops.length - 1 ? 'Done' : 'Next';
  const card = $('#tour-card');
  const cw = card.offsetWidth, ch = card.offsetHeight, W = innerWidth, H = innerHeight, gap = 16;
  let top = r.bottom + pad + gap;
  if (top + ch > H - 10) top = r.top - pad - gap - ch; // not enough room below: go above
  if (top < 10) top = Math.min(H - ch - 10, Math.max(10, r.top + r.height / 2 - ch / 2)); // still no room: alongside
  let left = Math.min(W - cw - 12, Math.max(12, r.left + r.width / 2 - cw / 2));
  card.style.top = `${top}px`;
  card.style.left = `${left}px`;
  const arrowX = Math.min(cw - 24, Math.max(24, r.left + r.width / 2 - left));
  card.style.setProperty('--ax', `${arrowX}px`);
  card.dataset.side = top > r.top ? 'below' : 'above';
  $('#tour-next').focus();
}
function tourStep(d) {
  const n = tour.i + d;
  if (n < 0) return;
  if (n >= tour.stops.length) { endTour(true); return; }
  tour.i = n;
  placeTour();
}
$('#tour-next').onclick = () => tourStep(1);
$('#tour-back').onclick = () => tourStep(-1);
$('#tour-skip').onclick = () => endTour(false);
$('#tour-replay').onclick = () => startTour();
window.addEventListener('resize', () => { if (tour.open) placeTour(); });
window.addEventListener('keydown', (e) => {
  if (!tour.open) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  if (e.key === 'Escape') endTour(false);
  else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') tourStep(1);
  else if (e.key === 'ArrowLeft') tourStep(-1);
}, true);

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Audio CDs
// ---------------------------------------------------------------------------
const cdUI = initCd({
  engine, api, state, $, I, EQ, esc, fmt, toast, showMenu, showView, current, coverUrl, setQueue, playIndex, togglePlay, next, prev, restoreState,
  // The CD's names or cover changed: show them everywhere.
  onDetails() { updateNowPlaying(); renderQueue(); pushTray(); updateDiscord(); if (focusOpen() && state.lyricsOn) loadLyrics(true); },
  onDisc: () => shelfUI.onDisc(),
});
const shelfUI = initShelf({ api, state, $, I, esc, fmt, toast, showMenu, promptText, coverUrl, sortKey, playAlbum, openAlbum, cd: cdUI });
shelfUI.onShow((id) => { showView('shelf'); shelfUI.openCase(id); });
$('#case-more').innerHTML = I.more;
if (IS_WIN) $('#shelf-tip').classList.add('hidden');
if (IS_WIN) $('#cd-settings').classList.add('hidden'); // reading CDs only works on Linux for now

(async function boot() {
  initIcons();
  shelfUI.boot();
  const [folder, volume, theme, tint, sort, shuffle, repeat] = await Promise.all([
    api.getFolder(), api.getSetting('volume', 0.8), api.getSetting('theme', 'dark'), api.getSetting('tint', true),
    api.getSetting('sort', 'artist'), api.getSetting('shuffle', false), api.getSetting('repeat', 'off'),
  ]);
  Object.assign(state, { folder, theme, tint, sort, shuffle, repeat });
  state.albumSync = !!(await api.getSetting('albumSync', false));
  state.scanning = await api.isScanning();
  $('#sort').value = sort;
  setVolume(volume, false);
  updateShuffleBtn();
  updateRepeatBtn();
  applyTheme();
  state.kinds = new Set(await api.getSetting('releaseKinds', []));
  await loadSmartSettings();
  setLyricsOn(!!(await api.getSetting('lyricsOn', false)), false);
  state.showRecent = await api.getSetting('showRecent', false);
  setArtistListCollapsed(!!(await api.getSetting('artistListCollapsed', false)), false);
  state.group = await api.getSetting('group', 'none');
  if (!GROUPS[state.group]) state.group = 'none';
  $('#group').value = state.group;
  state.viz = await api.getSetting('visualizer', true);
  applyViz();
  state.output = (await api.getSetting('outputDevice', null)) || { id: 'default', label: '' };
  if (state.output.id !== 'default') applyOutput(state.output);
  await loadAlbums();
  await loadArtistImages();
  if (folder) scheduleArtistFetch();
  const onboarding = await api.getSetting('onboarding', null);
  if (!folder) {
    // First run: the guided setup replaces the old single "choose a folder" screen.
    showView('albums');
    startOnboarding(0);
    cdUI.boot();
    return;
  }
  showView('albums');
  if (onboarding === 'started') startOnboarding(2); // closed Jewl halfway through setup last time
  await restoreState();
  await cdUI.boot();
})();
