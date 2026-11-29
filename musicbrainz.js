// MusicBrainz lookups for the tag fixer (free, no account). Only album title + artist are sent.
// MusicBrainz asks clients to send at most ~1 request per second, so calls are spaced out.
import { net } from 'electron';

const UA = 'Jewl/1.0 (desktop music player)';
let nextSlot = 0;
async function mb(path) {
  const wait = Math.max(0, nextSlot - Date.now());
  nextSlot = Date.now() + wait + 1100;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  const res = await net.fetch(`https://musicbrainz.org/ws/2/${path}${path.includes('?') ? '&' : '?'}fmt=json`, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
  return res.json();
}
const quote = (s) => `"${String(s).replace(/["\\]/g, ' ').trim()}"`;
const credit = (ac) => (ac || []).map((c) => (c.name || c.artist?.name || '') + (c.joinphrase || '')).join('').trim();

export async function searchReleases(artist, album) {
  const parts = [`release:${quote(album)}`];
  if (artist && artist !== 'Various Artists') parts.push(`artist:${quote(artist)}`);
  let j = await mb(`release?limit=12&query=${encodeURIComponent(parts.join(' AND '))}`);
  if (!j?.releases?.length && parts.length > 1) j = await mb(`release?limit=12&query=${encodeURIComponent(parts[0])}`);
  return (j?.releases || []).map((r) => ({
    id: r.id, title: r.title, artist: credit(r['artist-credit']), date: r.date || '', country: r.country || '',
    tracks: r['track-count'] || (r.media || []).reduce((s, m) => s + (m['track-count'] || 0), 0),
    format: [...new Set((r.media || []).map((m) => m.format).filter(Boolean))].join(' + '),
    type: r['release-group']?.['primary-type'] || '', status: r.status || '', score: r.score || 0,
  }));
}

export async function getRelease(id) {
  const r = await mb(`release/${id}?inc=recordings+artist-credits+release-groups`);
  if (!r) return null;
  const media = (r.media || []).map((m, mi) => ({
    disc: m.position || mi + 1,
    tracks: (m.tracks || []).map((t, ti) => ({
      disc: m.position || mi + 1, track: t.position || ti + 1, title: t.title || t.recording?.title || '',
      length: (t.length || t.recording?.length || 0) / 1000,
    })),
  }));
  const type = (r['release-group']?.['primary-type'] || '').toLowerCase();
  return {
    id: r.id, title: r.title, artist: credit(r['artist-credit']), year: parseInt((r.date || '').slice(0, 4), 10) || null,
    releaseType: ['album', 'ep', 'single'].includes(type) ? type : null,
    discs: media.length, tracks: media.flatMap((m) => m.tracks.map((t) => ({ ...t, trackCount: m.tracks.length }))),
    coverUrl: `https://coverartarchive.org/release/${r.id}/front-500`,
  };
}
