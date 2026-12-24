// MusicBrainz lookups for the tag fixer (free, no account). Only album title + artist are sent.
// MusicBrainz asks clients to send at most ~1 request per second, so calls are spaced out.
import { net } from 'electron';

const UA = 'Jewl/1.0 (desktop music player)';
let nextSlot = 0;
async function mb(path, tries = 3) {
  const wait = Math.max(0, nextSlot - Date.now());
  nextSlot = Date.now() + wait + 1100;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  const res = await net.fetch(`https://musicbrainz.org/ws/2/${path}${path.includes('?') ? '&' : '?'}fmt=json`, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (res.status === 404) return null;
  // It often says "busy" for a moment, so wait a little and ask again.
  if (res.status === 503 && tries > 1) { await new Promise((r) => setTimeout(r, 2500)); return mb(path, tries - 1); }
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

/** Albums matching a CD, best first. `toc` = [first track, last track, lead-out, ...start of each track]. */
export async function lookupDisc(discId, toc) {
  const j = await mb(`discid/${encodeURIComponent(discId)}?toc=${toc.join('+')}&cdstubs=no&inc=artist-credits+recordings`);
  const count = toc.length - 3;
  const out = [];
  for (const r of j?.releases || []) {
    const media = r.media || [];
    const m = media.find((x) => x.discs?.some((d) => d.id === discId)) || media.find((x) => (x.tracks || []).length === count);
    if (!m?.tracks?.length || m.tracks.length < count) continue;
    out.push({
      id: r.id, title: r.title, artist: credit(r['artist-credit']), year: parseInt((r.date || '').slice(0, 4), 10) || null,
      country: r.country || '', exact: !!m.discs?.some((d) => d.id === discId), hasCover: !!r['cover-art-archive']?.front,
      disc: m.position || 1, discs: media.length,
      tracks: m.tracks.map((t) => ({ title: t.title || t.recording?.title || '', artist: credit(t['artist-credit']) || credit(r['artist-credit']) })),
    });
  }
  const rank = (r) => (r.exact ? 4 : 0) + (r.hasCover ? 2 : 0) + (r.year ? 1 : 0);
  return out.sort((a, b) => rank(b) - rank(a) || (a.year || 9999) - (b.year || 9999));
}

/** Finds a CD by the barcode on the back of the case. */
export async function searchBarcode(code) {
  const j = await mb(`release?limit=10&query=${encodeURIComponent(`barcode:${code} OR barcode:0${code}`)}`);
  return (j?.releases || []).map((r) => ({ release: r.id, title: r.title, artist: credit(r['artist-credit']), year: parseInt((r.date || '').slice(0, 4), 10) || null, songs: r['track-count'] || null }));
}

/** Other CD versions of the same album that have pictures: [{ id, tracks }], for finding a picture of the disc. */
export async function otherPressings(releaseId) {
  const group = (await mb(`release/${encodeURIComponent(releaseId)}?inc=release-groups`))?.['release-group']?.id;
  const j = group && (await mb(`release?release-group=${group}&inc=media&limit=100`));
  return (j?.releases || [])
    .filter((r) => r.id !== releaseId && r['cover-art-archive']?.count > 1 && (r.media || []).some((m) => /CD/.test(m.format || '')))
    .map((r) => ({ id: r.id, tracks: (r.media || []).map((m) => m['track-count']) }));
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
