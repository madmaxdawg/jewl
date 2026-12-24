<p align="center"><img src="docs/icon.png" width="96" alt="Jewl"></p>
<h1 align="center">Jewl</h1>
<p align="center">A gapless music player for the music on your computer. Free, offline, for Windows and Linux.</p>

<p align="center"><img src="docs/screenshot-tour.png" width="800" alt="Jewl's album library"></p>

## Download
### Windows
1. Go to [**Releases**](../../releases/latest) and download **`Jewl-Setup.exe`**.
2. Double-click it. Jewl installs (no admin needed), adds Start menu and desktop shortcuts, and opens.
3. Windows may say *"Windows protected your PC"*, because the app isn't signed with a paid certificate. Click
   **More info → Run anyway**.

To uninstall, use Windows Settings → Apps → Jewl. Your library and stats stay in `%APPDATA%\Music Player` in case you
reinstall. Prefer no installer? Download `Jewl-windows.zip` instead, unzip it anywhere and run `Jewl.exe`.

### Linux
1. Go to [**Releases**](../../releases/latest) and download **`Jewl-linux.AppImage`**.
2. Make it runnable: right-click it → **Properties** → **Permissions** → tick **Is executable** (or run
   `chmod +x Jewl-linux.AppImage`).
3. Double-click it. It's one file that runs as it is; put it anywhere, for example in a folder called `Apps`.

Your library and stats live in `~/.config/Music Player`. To remove Jewl, delete the AppImage.

The first time it opens, Jewl walks you through picking your music folder and shows you around.

**Needs:** Windows 10 or 11 (64-bit), or 64-bit Linux (tested on Fedora with KDE Plasma), and music files on your
computer (MP3, FLAC, WAV, AAC/M4A, OGG, Opus, Apple Lossless).
Jewl doesn't stream anything and never moves your files.

## What it does
- **Gapless playback**: albums play exactly as recorded, with no gaps between songs.
- **Your library, organized**: albums, artists (with photos and bios), songs, playlists, smart playlists and a folder view.
- **Focus mode & synced lyrics**: big album art and lyrics that scroll along with the song.
- **Stats & weekly recap**: what you listened to this week, compared with the weeks before.
- **CD shelf**: a shelf for the CDs you own, with cases you can open.
- **Plays CDs** (Linux): put one in and a CD player appears, with the disc spinning inside.
- **Equalizer, visualizer, mini player** and a choice of output device.
- **Discord status**: "Listening to Jewl" on your profile (you can turn it off).
- **Global hotkeys**: control music while gaming (Ctrl+Alt+P, Ctrl+Alt+→ …), customizable.
- **Tag tools**: edit album and song info, fix track numbers and years from MusicBrainz, find duplicates.

<p align="center"><img src="docs/screenshot-nowplaying.png" width="800" alt="Now playing with the queue and visualizer"></p>

## Privacy
Everything stays on your PC. Jewl only goes online to look up things you'd expect: lyrics (LRCLIB), artist photos and
bios (Deezer, Wikipedia), missing covers (Apple Music), tag fixes (MusicBrainz), CD names and covers (MusicBrainz, Cover Art Archive), and your
Discord status. Only the song, album or artist name is sent; for a CD, the lengths of its songs. Searching for a CD to put
on your shelf sends what you typed to Apple Music, or to MusicBrainz if it's a barcode.

---

## For developers
- `npm install`, then `npm start` runs the code directly.
- `npm run build` packages `Jewl.exe` and installs it to `%LOCALAPPDATA%\Programs\Jewl` on this PC.
- `npm run dist` makes `dist/Jewl-Setup.exe` (one-click installer, built with electron-builder/NSIS) and
  `dist/Jewl-windows.zip` (portable). Upload both to a GitHub release; keep the names so the download links keep working.
  To release a new version, bump `"version"` in `package.json` first.
- Reading CDs needs a small helper, `native/jewl-cd.c`. On Linux, `npm start` and `npm run dist:linux` compile it for you
  (needs `gcc`). No drive? Set `JEWL_FAKE_CD` to a folder that stands in for one; the format is at the top of that file.
- On Linux, `npm run dist:linux` makes `dist/Jewl-linux.AppImage`. Upload it to the same release as the Windows files.

On Linux, Discord status works with the normal, Flatpak and Snap versions of Discord. Global hotkeys go through the
desktop's shortcut service, so KDE Plasma or GNOME may ask you once to allow them.

Your library database, cover cache, playlists, stats and settings live in `%APPDATA%\Music Player`
(`~/.config/Music Player` on Linux), separate from
the app, so rebuilding or updating keeps them.

## First launch
New users get a short guided setup: welcome → pick the music folder (Jewl shows how many songs it found there) →
theme, Discord status and start-with-Windows → a 10-stop spotlight tour of the real interface. Replay the tour from
Settings → Shortcuts & info → *Take the tour again*.

## Pages
- **Albums**: the bar under the tabs has everything for organising the page:
  - **Singles** / **EPs** toggles show only singles, only EPs, or both. Turn them off to see albums again.
    The release type is decided in this order: **your choice** (right-click → *Release type*, or Edit album) → the files'
    **release-type tag** → "EP"/"Single" in the **title** → in the **folder name** → **length**: under 30 minutes with
    1–3 songs = single, 4–6 songs = EP; everything else = album. Edit album shows which rule applied, and your choice
    can be written into the files' release-type tag.
  - **Recently played** slides a row of your latest albums down from the top. Toggle it again (or click ⌃) to hide it.
  - **Sort** (artist, title, release year, recently added, most played) and **Group** into sections
    (artist A–Z, artist, decade, release year, month added).
  - When the order is alphabetical, an **A–Z strip** on the right edge jumps to a letter. ("EP" in the title → EP; up to 3 songs or "Single" in the
  title → single.) Click an album to open it. Hover a cover and click ▶ (or double-click it) to play right away.
- **Album page**: songs in disc → track order, from the files' tags, with a header for each disc. **More by {artist}** is at the bottom.
  The pencil button edits the title, artist, year and cover. ⋮ → *Reorder songs* lets you drag songs into your own order.
  Edits are saved in the app first. To put them **into the music files** (so other players see them too), tick
  *Also save these changes into the music files* before saving, or click *Write saved edits to files now*.
  You're asked to confirm, the current tags are backed up first (`%APPDATA%\Music Player\tag-backups`), and
  *Undo file change* puts the originals back. Only the tags change; the audio data is never touched.
  Supported: MP3, FLAC, M4A/ALAC, WAV, OGG/Opus. A custom song order is written as track numbers 1, 2, 3… on disc 1.
- **Album page look** (Edit album → *Album page look*): pick your own colour for the album page instead of the one taken
  from the cover, and add a **banner** image that fills the area behind the cover and title (a position slider picks
  which part shows). Copied a picture? Click *Paste*, or press Ctrl+V in Edit album and choose cover or banner. Best banner size: at least 2560 × 800 (about 3:1); the edges get trimmed depending on the window size.
  Settings → *Album colour across the app* tints the whole app in the playing album's colour (or the open album's, on its page).
- **Edit song info** (right-click any song → *Edit song info…*): change one song's title, artist, album, album artist,
  track and disc number, and year. It's saved straight into that music file (the old tags are backed up first), and
  *Undo last change* in the same window puts them back. Changing the album name moves the song to that album.
- **Artists**: a page per artist with a photo, bio, your top songs, discography (albums, then singles & EPs),
  "Appears on" (songs where they're featured on someone else's release), similar artists from your library, and a
  monthly listening chart. Photos and similar artists come from Deezer; bios come from Wikipedia. Only artist names
  are sent, and everything is cached and looked up automatically for new artists. Click the photo (or right-click
  an artist → *Change photo…*) to pick another Deezer photo or your own image. *Refresh photo & bio* looks an artist
  up again; Settings → *Refresh artist photos & bios* does it for everyone.
- **Songs**: every song in one list. Click a column header to sort; double-click to play.
- **Playlists**: create, rename, delete, drag to reorder. Right-click any song or album → *Add to playlist…*
- **Stats**: listening time per day, time of day, top artists, albums and songs (7 days / 30 days / all time).
  Counting starts from the first song you play with this version.
- **Duplicates** (Settings → Find duplicates): albums or songs that appear twice. *Hide* removes an album from the library only;
  *Recycle* moves the files to the Recycle Bin.
- **Focus mode** (click the song or cover in the player bar, the ⛶ button, or press F): the current song over the whole window,
  with a big cover, title, artist, album and year, controls and "Up next". The controls and cursor hide after a few seconds
  without mouse movement. F11 or the top-right button makes the window full screen. Esc or the ⌄ button exits.
- **Weekly recap** (top of Stats): this week and each of the 3 weeks before it. Shows listening time and plays compared with
  the week before, your busiest day, a Mon–Sun chart, and top artists, albums and songs.
- **Lyrics** (🎤 in the player bar, or L): opens focus mode with synced lyrics. In focus mode the big **Lyrics**
  button toggles them: the cover and info glide left and the lyrics scroll on the right, with the current line
  highlighted. Click a line to jump there. Sources, in order: a `.lrc` file next to the song → lyrics in the file's
  tags → LRCLIB (free; sends the song title/artist/album/length, cached after the first lookup). "Wrong lyrics?" lets
  you pick another match.
- **Equalizer** (EQ button next to 🎤, or E): drag the glowing dots on the curve (it's drawn over the live sound),
  double-click to reset a band, scroll to fine-tune. Includes presets, an on/off switch, and *Hold to hear original*
  for a quick before/after. The volume is lowered automatically when you boost, so it doesn't distort.
- **Smart playlists** (Playlists page): Most played, Recently added, Forgotten favorites, Never played, From favorite
  albums, Lossless, plus your own (+ → rules like artist, year range, lossless, plays, added within…). Hover → × hides
  one; bring it back in Settings → Smart playlists. *Save as playlist* turns one into a normal playlist.
  **Roulette** (on the Albums page, next to Recently played) plays a random album you haven't heard in 30 days.
- **Player bar**: 🎤 lyrics, queue, mini player, and **⋯** for focus mode, the equalizer and the visualizer. Clicking the
  song title or cover also opens focus mode.
- **Tray**: closing the window keeps Jewl playing in the system tray (right-click the diamond to pause, skip or quit).
  Settings → Background: turn that off, start Jewl with Windows, or start minimized to the tray.
- **Now playing** (press Q, or the queue button): big cover, the Up Next queue and an audio visualizer
  (toggle it with the waveform button at the top right). Drag songs in Up Next to reorder them; right-click one to play
  it now, play it next, remove it or add it to a playlist. *Shuffle* mixes only what's coming up; *Save as playlist*
  saves the whole queue.
- **Folders**: browse the music folder exactly as it is on disk. Click a folder to go in, use the path at the top to go
  back. *Play folder* / *Shuffle* play everything inside it (subfolders too); right-click a folder to queue it or open it
  in File Explorer.
- **Fix tags from MusicBrainz** (right-click an album, or Edit album → *Fix tags…*; Settings → *Albums with missing tags*
  lists the ones that need it): finds the album on MusicBrainz (sends only the album title and artist), matches your songs
  by title and length, and shows a preview of the track/disc numbers, year, release type, titles and cover before anything
  changes. *Apply to files* writes them into the files after backing up the old tags; undo it from Edit album.
- **Shelf**: the CDs you own, standing on a shelf as spines or covers. *Add CDs* picks albums from your library (tick *Hide MP3s*
  to skip downloads), or finds ones that aren't in it by name or barcode; right-click any album → *Put on the CD shelf* works
  too. A disc you put in the drive goes on the shelf by itself (Settings → *Audio CDs*); discs of the same set share a case,
  and one you took off the shelf stays off unless you click *Add to shelf* on the CD screen. Click a CD to open its case: play it from your library,
  or from the disc when it's in the drive. Sort by artist, title, year, recently added or colour; *Letters* turns the A–Z dividers on or off. The search box filters it.
  Right-click a CD (or the cover or disc in its open case) to change its cover or disc picture, even without the disc;
  Jewl finds the disc in your photo and lines it up. iPhone photos (HEIC) work too. A CD from your library follows
  its album's cover until you give it its own.
  The shelf is saved in `shelf.json` in Jewl's data folder; taking a CD off it never touches your music.
- **CD** (Linux; the tab appears when a CD drive is connected): put in a disc and Jewl opens the CD player, drops the disc in
  and starts playing, unless something is already playing. The disc spins slower towards the end and the red dot shows where
  the laser is, like in a real player. Click the disc to play or pause, a number on the display to jump to that song, and the
  clock to switch between time played, time left in the song and time left on the disc. ⏏ opens the drive.
  Names come from MusicBrainz (or the disc's own CD-Text) and are remembered for next time; *Wrong album?* lets you pick
  another match. The disc shows a picture of the real one when somebody has added it to the Cover Art Archive, otherwise the
  album cover. *Disc picture* (or right-click the disc) switches between them or uses your own photo or scan. Songs play straight from the disc without gaps. CDs aren't counted in Stats and can't go in playlists.
  Settings → *Audio CDs* turns off opening or playing by itself.
- **Output device** (⋯ in the player bar → *Output device…*, or Settings): play through speakers, headphones, etc. without
  changing the Windows default. Jewl remembers the choice and falls back to the default when that device is unplugged.

## Settings
- Change the music folder, rescan, **download missing covers** (looked up on Apple Music by album and artist name), find duplicates.
- Dark/light theme; player bar color from the album art.
- **Discord status** ("Listening to Jewl" on your profile): built in and on by default for everyone who runs Jewl.
  It uses Jewl's Discord application (ID `1576089557345243257`, set in `main.js`). Each person only needs the Discord
  desktop app running. Turn it off, or turn off the album art (looked up on Apple Music), in Settings → Discord status.

## App icon
`icon.ico` and `renderer/icon.png` are generated from `assets/icon-source.jpg` by running `npx electron assets/make-icon.cjs`.
The script also cuts out the fake transparency checkerboard. Replace the JPG and run it again to change the icon.

## Keyboard
| Key | Action |
|---|---|
| Space | Play / pause |
| Ctrl+→ / Ctrl+← | Next / previous track |
| → / ← | Skip forward / back 5 s |
| ↑ / ↓ | Volume |
| S | Shuffle |
| R | Repeat (off → all → one) |
| M | Mini player |
| Q | Now playing / queue |
| Mouse back / forward, Alt+← / Alt+→ | Previous / next page |
| ? or F1 | Keyboard shortcuts (Settings → Shortcuts & info) |
| F | Focus mode |
| L | Lyrics |
| E | Equalizer |
| F11 | Full screen |
| Ctrl+F | Search |
| Esc | Close / go back |

The keyboard's media keys and the Windows volume-key popup also work.

**Global hotkeys** work anywhere in Windows, even when Jewl is in the tray or you're in a game. Change them in
Settings → Shortcuts & info: click a shortcut, then press the new combination (Esc cancels, Backspace removes it). If another
app already uses a combination, Jewl says so next to it.

| Default | Action |
|---|---|
| Ctrl+Alt+P | Play / pause |
| Ctrl+Alt+→ / Ctrl+Alt+← | Next / previous song |
| Ctrl+Alt+↑ / Ctrl+Alt+↓ | Volume up / down |
| Ctrl+Alt+0 | Mute / unmute |
| Ctrl+Alt+L | Favorite the playing album |
| Ctrl+Alt+J | Show / hide Jewl |

## Performance
The progress bar updates 4 times a second, and the visualizer draws at 30 fps and only while it's on screen. Album
covers are shrunk into a thumbnail cache (`thumbs` in the library data folder), only the next song is decoded ahead
(30 s before it starts), and the Songs list only draws the rows on screen. Measured: about 1% CPU while playing,
0% when paused.

## Formats
MP3, FLAC, WAV, AAC/M4A, OGG and Opus play directly. Apple Lossless (ALAC), Dolby Atmos / E-AC-3 and other formats are converted
on the fly by the bundled ffmpeg (to lossless FLAC, with surround mixed down to stereo), so they start about a second later.

## How gapless works
Each track is decoded into memory, and the next track is decoded in the background and scheduled to start on the exact sample
where the current one ends. Tracks longer than 20 minutes are streamed instead, to save memory.
