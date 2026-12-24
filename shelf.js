// The CD shelf: the CDs you own, whether or not they're also in your music library.
// Kept in its own file (shelf.json) with small copies of the covers, so it doesn't depend on the library.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/** "The Album (Deluxe Edition)" and "the album" count as the same. */
export const norm = (s) => {
  const flat = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const short = flat.replace(/\s*[([].*?[)\]]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return short || flat.trim(); // names made only of symbols or brackets
};
export function sameAlbum(a, b) {
  if (norm(a.title) !== norm(b.title)) return false;
  const x = norm(a.artist), y = norm(b.artist);
  return x === y || (!!x && !!y && (` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `))); // "Artist" and "Artist & Guest"
}

/** The colour of a cover, for the spine. `px` is BGRA, as Electron gives it. */
export function coverColor(px) {
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < px.length; i += 4) {
    const B = px[i], G = px[i + 1], R = px[i + 2], mx = Math.max(R, G, B), s = mx ? (mx - Math.min(R, G, B)) / mx : 0;
    const wt = 0.06 + s * s * (mx / 255); // colourful parts count more than grey ones
    r += R * wt; g += G * wt; b += B * wt; w += wt;
  }
  return w ? [r / w, g / w, b / w].map(Math.round) : [70, 72, 80];
}

export class Shelf {
  constructor(dir) {
    this.file = path.join(dir, 'shelf.json');
    this.covers = path.join(dir, 'shelf');
    this.items = [];
    this.skipped = []; // discs you took off the shelf, so putting one in again doesn't bring it back
    try { const s = JSON.parse(fs.readFileSync(this.file, 'utf8')); this.items = s.items || []; this.skipped = s.skipped || []; } catch (e) {
      // Never overwrite a list that couldn't be read: keep it next to the new one.
      if (e.code !== 'ENOENT') { console.warn('shelf', e.message); try { fs.copyFileSync(this.file, `${this.file}.unreadable-${Date.now()}`); } catch {} }
    }
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(`${this.file}.tmp`, JSON.stringify({ version: 1, items: this.items, skipped: this.skipped }));
    fs.renameSync(`${this.file}.tmp`, this.file);
  }
  get(id) { return this.items.find((i) => i.id === id) || null; }
  find(a) {
    return (a.discId && this.items.find((i) => i.discId === a.discId)) || (a.albumId && this.items.find((i) => i.albumId === a.albumId))
      || this.items.find((i) => sameAlbum(i, a) && !(a.discId && i.discId)) || null; // two different discs can share a name (disc 1 and 2)
  }
  /** Adds a CD, or fills in what was missing if it's already there. Returns { item, added }. */
  add({ title, artist, year, albumId, discId, tracks }) {
    title = String(title || '').trim(); artist = String(artist || '').trim();
    if (!title) throw new Error('A CD needs a title');
    const old = this.find({ title, artist, albumId, discId });
    if (old) {
      old.albumId ||= albumId || null; old.discId ||= discId || null; old.year ||= year || null;
      if (!old.tracks?.length && tracks?.length) old.tracks = tracks;
      this.save();
      return { item: old, added: false };
    }
    const item = this.create({ title, artist, year, albumId, discId, tracks });
    this.save();
    return { item, added: true };
  }
  create({ title, artist, year, albumId, discId, tracks }) {
    const item = { id: crypto.randomBytes(8).toString('hex'), title, artist, year: year || null, albumId: albumId || null, discId: discId || null, tracks: tracks || [], color: null, cover_v: 0, addedAt: Date.now() };
    this.items.push(item);
    return item;
  }
  byDisc(discId) { return this.items.find((i) => i.discId === discId || i.moreDiscs?.includes(discId)) || null; }
  /**
   * A disc that was put in the drive. Adds it, or updates the CD that's already there (its name may only be known later).
   * `d`: { discId, title, artist, year, release, disc, discs, tracks }, with no title if nobody knows what it is.
   * `auto`: added by Jewl itself, which leaves discs alone that you took off the shelf. Returns { item, added } or null.
   */
  addDisc(d, auto = false) {
    let item = this.byDisc(d.discId);
    if (!item && auto && this.skipped.includes(d.discId)) return null;
    this.skipped = this.skipped.filter((x) => x !== d.discId);
    const named = !!d.title, title = d.title || 'Unknown CD', multi = d.discs > 1;
    let added = false;
    if (!item && named && multi) {
      // Disc 2 of an album lives in the same case as disc 1.
      item = this.items.find((i) => i.sets && !i.sets[d.disc] && (i.release ? i.release === d.release : sameAlbum(i, d))) || null;
      if (item) (item.moreDiscs ||= []).push(d.discId);
    }
    if (!item) {
      const r = named ? this.add({ title, artist: d.artist, year: d.year, discId: d.discId, tracks: d.tracks })
        : { item: this.create({ title, artist: '', discId: d.discId, tracks: d.tracks }), added: true };
      ({ item, added } = r);
      if (added) Object.assign(item, { fromDisc: true, release: d.release || null, ...(multi && named ? { sets: {} } : {}) });
    }
    // Only change what Jewl filled in itself: not names you typed, and not albums that came from your library.
    if (item.fromDisc && named) {
      const other = item.release && d.release && item.release !== d.release;
      if (other && !item.moreDiscs?.length) item.sets = multi ? {} : undefined;
      Object.assign(item, { title, artist: d.artist || '', year: d.year || null, release: d.release || item.release });
      if (multi) { (item.sets ||= {})[d.disc] = d.tracks; item.tracks = Object.keys(item.sets).sort((a, b) => a - b).flatMap((k) => item.sets[k]); } else item.tracks = d.tracks;
    }
    this.save();
    return { item, added };
  }
  linkDisc(id, discId) { const i = this.get(id); if (i && discId && !i.discId) { i.discId = discId; this.save(); } }
  edit(id, { title, artist, year }) {
    const i = this.get(id);
    if (!i) return;
    i.fromDisc = false; // your names win from now on
    if (title?.trim()) i.title = title.trim();
    if (artist != null) i.artist = artist.trim();
    if (year !== undefined) i.year = parseInt(year, 10) || null;
    this.save();
  }
  remove(id) {
    if (!/^[0-9a-f]+$/.test(id)) return;
    const gone = this.get(id);
    if (gone) this.skipped.push(...[gone.discId, ...(gone.moreDiscs || [])].filter((d) => d && !this.skipped.includes(d)));
    this.items = this.items.filter((i) => i.id !== id);
    this.save();
    for (const ext of ['.jpg', '.disc.jpg', '.orig.jpg']) fs.rmSync(path.join(this.covers, `${id}${ext}`), { force: true });
  }
  cover(id) { const f = path.join(this.covers, `${id}.jpg`); return this.get(id) && fs.existsSync(f) ? f : null; }
  setCover(id, jpeg, color) {
    const i = this.get(id);
    if (!i) return;
    fs.mkdirSync(this.covers, { recursive: true });
    fs.writeFileSync(path.join(this.covers, `${id}.jpg`), jpeg);
    i.color = color; i.cover_v = Date.now();
    this.save();
  }
}
