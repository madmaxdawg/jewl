// Reads and writes tags inside music files (node-taglib-sharp). Only the tag area of each file is changed;
// the audio data is left as-is.
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { File, Picture, PictureType, ByteVector, TagTypes } = require('node-taglib-sharp');

// Make sure the "main" tag type for each format exists, so files without tags still get written.
const MAIN_TAG = {
  '.mp3': TagTypes.Id3v2, '.aac': TagTypes.Id3v2, '.wav': TagTypes.Id3v2,
  '.flac': TagTypes.Xiph, '.ogg': TagTypes.Xiph, '.oga': TagTypes.Xiph, '.opus': TagTypes.Xiph,
  '.m4a': TagTypes.Apple, '.mp4': TagTypes.Apple,
};
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

/** Current values of the fields we may change, so they can be put back later. */
export function readSnapshot(filePath) {
  const f = File.createFromPath(filePath);
  try {
    const t = f.tag;
    return {
      title: t.title ?? null,
      artists: [...(t.performers || [])],
      album: t.album ?? null,
      albumArtists: [...(t.albumArtists || [])],
      year: t.year || 0,
      track: t.track || 0, trackCount: t.trackCount || 0,
      disc: t.disc || 0, discCount: t.discCount || 0,
      releaseType: f.getTag(TagTypes.Xiph, false)?.getFieldFirstValue('RELEASETYPE') || t.musicBrainzReleaseType || null,
      pictures: (t.pictures || []).map((p) => ({
        type: p.type, mime: p.mimeType, desc: p.description || '', data: Buffer.from(p.data.toByteArray()),
      })),
    };
  } finally { f.dispose(); }
}

/** Writes only the keys present in `changes`. */
export function writeTags(filePath, changes) {
  const f = File.createFromPath(filePath);
  try {
    const main = MAIN_TAG[path.extname(filePath).toLowerCase()];
    if (main !== undefined) f.getTag(main, true);
    const t = f.tag;
    if ('title' in changes) t.title = changes.title ?? undefined;
    if ('artists' in changes) t.performers = changes.artists || [];
    if ('album' in changes) t.album = changes.album ?? undefined;
    if ('albumArtists' in changes) t.albumArtists = changes.albumArtists || [];
    if ('year' in changes) t.year = changes.year || 0;
    if ('track' in changes) { t.track = changes.track || 0; t.trackCount = changes.trackCount || 0; }
    if ('disc' in changes) { t.disc = changes.disc || 0; t.discCount = changes.discCount || 0; }
    if ('releaseType' in changes) {
      t.musicBrainzReleaseType = changes.releaseType || undefined;
      // FLAC/OGG: taglib only writes MUSICBRAINZ_ALBUMTYPE; most players (and Picard) use RELEASETYPE.
      const xiph = f.getTag(TagTypes.Xiph, false);
      if (xiph) { if (changes.releaseType) xiph.setFieldAsStrings('RELEASETYPE', changes.releaseType); else xiph.setFieldAsStrings('RELEASETYPE'); }
    }
    if ('pictures' in changes) {
      t.pictures = changes.pictures.map((p) => Picture.fromFullData(ByteVector.fromByteArray(p.data), p.type, p.mime, p.desc || ''));
    }
    f.save();
  } finally { f.dispose(); }
}

export function coverPicture(imagePath) {
  return {
    type: PictureType.FrontCover,
    mime: MIME[path.extname(imagePath).toLowerCase()] || 'image/jpeg',
    desc: '',
    data: fs.readFileSync(imagePath),
  };
}
