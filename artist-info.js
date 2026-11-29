// Artist photos (Deezer, no account needed) and bios (Wikipedia). Only artist names are sent; results are cached.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { net } from 'electron';

const UA = 'Jewl/1.0 (desktop music player)';
const RETRY_AFTER = 14 * 86400000; // retry artists we couldn't find after two weeks
const MUSIC_WORDS = /\b(rapper|singer|songwriter|musician|band|duo|trio|group|producer|dj|disc jockey|composer|hip[- ]hop|music|vocalist|rock|metal|electronic|artist|record label|collective)\b/i;
const loose = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9$]+/g, '');

async function getJson(url) {
  const res = await net.fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${new URL(url).hostname} ${res.status}`);
  return res.json();
}

// ---------- Deezer ----------
export async function deezerSearch(name, limit = 12) {
  const j = await getJson(`https://api.deezer.com/search/artist?limit=${limit}&q=${encodeURIComponent(name)}`);
  return (j?.data || []).filter((a) => a.picture_xl && !/\/artist\/\/|images\/artist\/\//.test(a.picture_xl)).map((a) => ({
    id: a.id, name: a.name, fans: a.nb_fan, albums: a.nb_album,
    picture: a.picture_xl, thumb: a.picture_medium || a.picture_xl,
    exact: loose(a.name) === loose(name),
  }));
}
async function deezerRelated(id) {
  const j = await getJson(`https://api.deezer.com/artist/${id}/related?limit=40`);
  return (j?.data || []).map((a) => a.name);
}

// ---------- Wikipedia ----------
async function wikiSummary(title) {
  const j = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
  if (!j || j.type === 'disambiguation' || !j.extract) return null;
  return { title: j.title, description: j.description || '', extract: j.extract, url: j.content_urls?.desktop?.page };
}
// Pages about a release (album, song, soundtrack…) rather than a person or group are rejected.
const NOT_ARTIST = /\b(album|song|single|soundtrack|mixtape|extended play|ep|film|video game|television|novel)\b/i;
const isAbout = (s, name) => {
  if (!s || NOT_ARTIST.test(s.description)) return false;
  if (!MUSIC_WORDS.test(`${s.description} ${s.extract.slice(0, 300)}`)) return false;
  const want = loose(name.replace(/\$/g, 's'));
  return loose(s.title.replace(/\$/g, 's')).startsWith(want.slice(0, Math.max(3, want.length - 2)));
};
export async function wikipediaBio(name) {
  // Try the obvious page names first (also "ASAP" for "A$AP"), then fall back to a search.
  const bases = [...new Set([name, name.replace(/\$/g, 'S')])];
  for (const base of bases) {
    for (const t of [base, `${base} (rapper)`, `${base} (musician)`, `${base} (band)`, `${base} (singer)`, `${base} (producer)`]) {
      try { const s = await wikiSummary(t); if (isAbout(s, name)) return s; } catch {}
    }
  }
  try {
    const q = await getJson(`https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch=${encodeURIComponent(`${name} music artist`)}`);
    for (const hit of q?.query?.search || []) {
      const s = await wikiSummary(hit.title);
      if (isAbout(s, name)) return s;
    }
  } catch {}
  return null;
}

// ---------- images ----------
export async function downloadArtistImage(dir, name, url) {
  const res = await net.fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Image download failed (${res.status})`);
  fs.mkdirSync(dir, { recursive: true });
  const type = res.headers.get('content-type') || '';
  const file = path.join(dir, crypto.createHash('sha1').update(loose(name) || name).digest('hex').slice(0, 16) + (/png/.test(type) ? '.png' : '.jpg'));
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

/** Fetches photo + bio + related artists for one artist and stores them. */
export async function fetchArtistInfo(library, dir, name, { force = false } = {}) {
  const cur = library.getArtist(name);
  if (!force && cur?.fetched_at && (cur.image || cur.bio || Date.now() - cur.fetched_at < RETRY_AFTER)) return cur;
  const fields = { fetched_at: Date.now() };
  try {
    const hits = await deezerSearch(name, 8);
    const best = hits.filter((h) => h.exact).sort((a, b) => (b.fans || 0) - (a.fans || 0))[0];
    if (best) {
      fields.deezer_id = best.id;
      fields.fans = best.fans;
      if (!cur?.custom_image) {
        fields.image = await downloadArtistImage(dir, name, best.picture);
        fields.image_v = Date.now();
      }
      try { fields.related = JSON.stringify(await deezerRelated(best.id)); } catch {}
    }
  } catch (e) { console.warn('deezer', name, e.message); }
  try {
    const bio = await wikipediaBio(name);
    // Not found (anymore) → clear any old text so a wrong match doesn't stick around after a refresh.
    Object.assign(fields, bio ? { bio: bio.extract, bio_url: bio.url, description: bio.description } : { bio: null, bio_url: null, description: null });
  } catch (e) { console.warn('wikipedia', name, e.message); }
  return library.saveArtist(name, fields);
}
