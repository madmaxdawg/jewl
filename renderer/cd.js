// The CD screen: a hi-fi CD player that appears when you put a disc in.
// Everything that moves all the time (the spinning disc) runs on the GPU; the display is only touched when it changes.

// Seven-segment digits: which of the segments a–g are lit for each character.
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
const SHAPES = {
  a: '5,2 23,2 19,6 9,6', b: '25,4 25,23 21,20 21,8', c: '25,27 25,46 21,42 21,30', d: '9,44 19,44 23,48 5,48',
  e: '3,27 7,30 7,42 3,46', f: '3,4 7,8 7,20 3,23', g: '5,25 8,23 20,23 23,25 20,27 8,27',
};
const digitSvg = () => `<svg class="seg7" viewBox="0 0 28 50">${Object.entries(SHAPES).map(([k, p]) => `<polygon data-s="${k}" points="${p}"/>`).join('')}</svg>`;
const EJECT = '<svg viewBox="0 0 24 24"><path d="M12 5 5.33 15h13.34L12 5zM5 17h14v2H5z"/></svg>';
const GRID = 20; // track numbers shown on the display
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function initCd({ engine, api, state, $, I, EQ, esc, fmt, toast, showMenu, showView, current, coverUrl, setQueue, playIndex, togglePlay, next, prev, restoreState, onDetails, onDisc }) {
  const deck = $('#cd-deck'), slot = $('#cd-slot'), disc = $('#cd-disc'), shadow = $('#cd-shadow'), lid = $('#cd-lid');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let view = { drive: false, disc: null };
  let tracks = [];         // the disc's songs, in the same shape as library songs
  let shown = null;        // id of the disc lying in the player on screen
  let act = 0;             // the insert/eject animation that's running; starting another cancels it
  let busy = false;        // an insert/eject animation is running
  let ejecting = false;
  let timeMode = 'elapsed';
  let backTo = 'albums';

  const albumId = () => (view.disc ? `cd:${view.disc.id}` : null);
  const playingCd = () => !!current()?.cd;
  const visible = () => state.view === 'cd' && !document.hidden && !document.body.classList.contains('mini');

  // ---------- markup that never changes ----------
  const digits = (el, n) => { el.innerHTML = Array.from({ length: n }, digitSvg).join(''); };
  digits($('#cd-num'), 2); digits($('#cd-min'), 2); digits($('#cd-sec'), 2);
  $('#cd-grid').innerHTML = Array.from({ length: GRID }, (_, i) => `<button data-n="${i}" tabindex="-1">${i + 1}</button>`).join('');
  $('#cd-prev').innerHTML = I.prev; $('#cd-next').innerHTML = I.next; $('#cd-eject').innerHTML = EJECT;

  function setDigits(el, text) {
    if (el.dataset.v === text) return;
    el.dataset.v = text;
    [...el.children].forEach((svg, i) => { const on = SEG[text[i]] ?? ''; for (const p of svg.children) p.classList.toggle('on', on.includes(p.dataset.s)); });
  }
  const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };

  // ---------- the motor: one endless GPU animation whose speed is changed ----------
  const spin = disc.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 1000, iterations: Infinity });
  spin.pause();
  let speed = 0, target = 0, motor = 0;
  function setMotor(t) {
    if (calm.matches) t *= 0.15;
    target = t;
    if (!motor && Math.abs(target - speed) > 0.001) motor = setInterval(turn, 40);
  }
  function turn() {
    // Heavy disc: takes about a second to get going, a little longer to stop.
    const d = target - speed;
    speed += Math.sign(d) * Math.min(Math.abs(d), target > speed ? 0.045 : 0.032);
    if (speed <= 0.002 && target === 0) { speed = 0; spin.pause(); } else {
      spin.updatePlaybackRate(speed);
      if (spin.playState !== 'running') spin.play();
    }
    if (speed === target) { clearInterval(motor); motor = 0; }
  }
  /** How far the laser is across the disc, 0 = innermost song, 1 = outer edge. (CDs are read from the inside out.) */
  function headAt() {
    const total = tracks.length ? tracks.at(-1).start + tracks.at(-1).duration : 0;
    const t = current();
    return playingCd() && total ? Math.min(1, (t.start + engine.position()) / total) : 0;
  }
  // Real CDs spin slower towards the edge, so the laser always covers the same distance per second.
  const cruise = (h) => 1.25 - 0.65 * h;

  // ---------- songs ----------
  function makeTracks() {
    const d = view.disc;
    if (!d) { tracks = []; return; }
    const m = d.meta, id = albumId();
    const info = d.tracks.map((t, i) => ({
      id: `cd:${d.id}:${t.n}`, cd: true, src: `media://cd/${encodeURIComponent(d.id)}`, start: t.start, duration: t.duration,
      title: m?.tracks?.[i]?.title || `Track ${t.n}`, artist: m?.tracks?.[i]?.artist || m?.artist || 'Audio CD', album: m?.title || 'Audio CD',
      album_id: id, track_no: t.n, codec: 'CD', lossless: 1, bits: 16, sample_rate: 44100,
    }));
    // Keep the same objects when only the names changed, because they may already be in the queue.
    if (tracks.length === info.length && tracks[0]?.id === info[0].id) tracks.forEach((t, i) => Object.assign(t, info[i]));
    else tracks = info;
    registerAlbum();
  }
  /** The rest of Jewl (player bar, focus mode, colours…) finds the CD's cover and name here. */
  function registerAlbum() {
    const d = view.disc;
    if (!d) return;
    state.albumById.set(albumId(), {
      id: albumId(), cd: true, title: d.meta?.title || 'Audio CD', artist: d.meta?.artist || '', year: d.meta?.year || null,
      has_cover: d.hasCover ? 1 : 0, cover_v: d.coverV, track_count: d.tracks.length,
    });
  }
  function play(i = 0) {
    if (!tracks[i] || ejecting) return;
    state.source = view.disc.meta?.title || 'Audio CD';
    setQueue(tracks, i);
    playIndex(state.index);
  }
  function playPause() { if (playingCd()) togglePlay(); else play(0); }

  // ---------- drawing ----------
  function renderDisc() {
    const d = view.disc, a = d && state.albumById.get(albumId());
    const u = a && coverUrl(a, 0);
    // A picture of the real disc if there is one, else the album cover, else plain silver.
    const f = d?.face, scan = f?.hasScan && f.mode === 'auto' ? `media://cdface/${encodeURIComponent(d.id)}?v=${f.v}` : null;
    const print = scan || (f?.mode === 'silver' ? null : u);
    const art = $('#cd-art');
    if (print) { if (art.getAttribute('src') !== print) art.src = print; } else art.removeAttribute('src');
    disc.classList.toggle('printed', !!print);
    disc.classList.toggle('scanned', !!scan);
    // No cover? Then it looks like a plain silver disc with the name printed on it.
    setText($('#cd-print-title'), d?.meta?.title || 'Audio CD');
    setText($('#cd-print-artist'), d?.meta?.artist || '');
    $('#cd-ambient').style.backgroundImage = u ? `url("${coverUrl(a, 96)}")` : 'none';
  }
  function renderInfo() {
    const d = view.disc, m = d?.meta;
    $('#view-cd').classList.toggle('empty-deck', !d);
    const total = tracks.reduce((s, t) => s + t.duration, 0);
    setText($('#cd-title'), d ? m?.title || 'Audio CD' : view.loading ? 'Reading the disc…' : view.noAudio ? 'No music on this disc' : 'Put in a CD');
    setText($('#cd-artist'), d ? m?.artist || (d.lookup === 'searching' ? 'Looking up the album…' : 'Unknown album')
      : view.loading ? '' : view.noAudio ? 'It only has computer files on it.' : 'It starts playing by itself.');
    setText($('#cd-meta'), d ? [m?.year, m?.discs > 1 && `Disc ${m.disc} of ${m.discs}`, `${tracks.length} song${tracks.length === 1 ? '' : 's'}`, fmt(total)].filter(Boolean).join('  ·  ') : '');
    const hint = $('#cd-fix');
    hint.classList.toggle('hidden', !d || d.lookup === 'searching');
    hint.textContent = m?.source !== 'musicbrainz' ? (d?.lookup === 'error' ? 'Couldn’t look it up. Try again' : 'Look it up again') : 'Wrong album?';
    $('#cd-face').classList.toggle('hidden', !d);
    const manyArtists = new Set(tracks.map((t) => t.artist)).size > 1;
    $('#cd-list').innerHTML = tracks.map((t, i) => `<div class="cd-row" data-i="${i}">
      <button class="n" title="Play"><span>${t.track_no}</span>${EQ}${I.play}</button>
      <div class="ti"><div class="tt">${esc(t.title)}</div>${manyArtists ? `<div class="ta">${esc(t.artist)}</div>` : ''}</div>
      <div class="du">${fmt(t.duration)}</div></div>`).join('');
    document.querySelectorAll('#cd-grid button').forEach((b, i) => b.classList.toggle('have', i < tracks.length));
    $('#cd-more').classList.toggle('on', tracks.length > GRID);
    renderState();
  }
  function renderState() {
    const on = playingCd(), playing = on && engine.playing;
    const i = on ? tracks.findIndex((t) => t.id === current().id) : -1;
    $('#cd-play').innerHTML = playing ? I.pause : I.play;
    $('#cd-play').title = playing ? 'Pause (Space)' : 'Play (Space)';
    document.querySelectorAll('.cd-row').forEach((r, k) => r.classList.toggle('current', k === i));
    document.querySelectorAll('#cd-list .eq').forEach((e) => e.classList.toggle('paused', !playing));
    // Like on a hi-fi: the numbers of songs that have been played go out.
    document.querySelectorAll('#cd-grid button').forEach((b, k) => { b.classList.toggle('done', on && k < i); b.classList.toggle('now', k === i); });
    deck.classList.toggle('playing', playing && !busy);
    for (const [id, lit] of [['#cd-l-play', playing], ['#cd-l-pause', on && !playing], ['#cd-l-shuffle', state.shuffle], ['#cd-l-repeat', state.repeat !== 'off'], ['#cd-l-one', state.repeat === 'one']]) $(id).classList.toggle('on', lit);
    for (const b of ['#cd-prev', '#cd-play', '#cd-next']) $(b).disabled = !tracks.length || ejecting;
    $('#cd-eject').disabled = ejecting || !view.drive;
    if (!busy) setMotor(playing ? cruise(headAt()) : 0);
    tick();
    if (playing) drawBars();
  }

  // ---------- the display ----------
  let message = null; // e.g. READING while a disc goes in
  function tick() {
    if (!visible()) return;
    const on = playingCd(), t = on ? current() : null;
    const total = tracks.length ? tracks.at(-1).start + tracks.at(-1).duration : 0;
    let secs = total, num = tracks.length ? String(tracks.length).padStart(2, ' ') : '--', text;
    if (message) { text = message; secs = null; num = '--'; }
    else if (!view.disc) { text = view.loading ? 'READING' : view.noAudio ? 'NO AUDIO' : 'NO DISC'; secs = null; }
    else if (t) {
      const pos = engine.position();
      num = String(t.track_no).padStart(2, ' ');
      secs = timeMode === 'elapsed' ? pos : timeMode === 'remain' ? t.duration - pos : total - t.start - pos;
      text = `${t.track_no}. ${t.title}`;
    } else text = view.disc.meta?.title ? `${view.disc.meta.artist} - ${view.disc.meta.title}` : 'AUDIO CD';
    setDigits($('#cd-num'), num);
    const s = secs == null ? null : Math.max(0, Math.floor(secs));
    setDigits($('#cd-min'), s == null ? '--' : String(Math.min(99, Math.floor(s / 60))).padStart(2, ' '));
    setDigits($('#cd-sec'), s == null ? '--' : String(s % 60).padStart(2, '0'));
    setText($('#cd-text'), text);
    $('#cd-l-total').classList.toggle('on', !!view.disc && !t && !message);
    $('#cd-l-remain').classList.toggle('on', !!t && timeMode !== 'elapsed');
    $('#cd-l-disc').classList.toggle('on', !!t && timeMode === 'disc');
    deck.style.setProperty('--head', headAt().toFixed(4));
    if (!busy && on && engine.playing) setMotor(cruise(headAt()));
  }
  setInterval(tick, 250);

  // Little level meter on the display, ~25 times a second and only while you can see it.
  const canvas = $('#cd-bars'), g = canvas.getContext('2d');
  const COLS = 14, ROWS = 9, levels = new Float32Array(COLS);
  let bins = null, drawing = false, lastDraw = 0;
  function drawBars(now) {
    if (now == null) { if (!drawing) { drawing = true; requestAnimationFrame(drawBars); } return; }
    const live = playingCd() && engine.playing;
    if (!visible()) { drawing = false; return; }
    if (now - lastDraw < 38) { requestAnimationFrame(drawBars); return; }
    lastDraw = now;
    const an = engine.analyser;
    bins ||= new Uint8Array(an.frequencyBinCount);
    an.getByteFrequencyData(bins);
    const hz = engine.ctx.sampleRate / an.fftSize;
    let any = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width / COLS, h = canvas.height / ROWS;
    for (let c = 0; c < COLS; c++) {
      const a = Math.floor(45 * 320 ** (c / COLS) / hz), b = Math.max(a + 1, Math.ceil(45 * 320 ** ((c + 1) / COLS) / hz));
      let peak = 0;
      if (live) for (let k = a; k < b; k++) peak = Math.max(peak, bins[k] || 0);
      levels[c] = Math.max((peak / 255) ** 1.6, levels[c] - 0.07);
      if (levels[c] > 0.01) any = true;
      const lit = Math.round(levels[c] * ROWS);
      for (let r = 0; r < ROWS; r++) {
        g.fillStyle = r < lit ? (r >= ROWS - 2 ? '#ff8a5c' : '#8ff7e4') : 'rgba(143,247,228,.07)';
        g.fillRect(c * w + 1, canvas.height - (r + 1) * h + 1, w - 3, h - 2);
      }
    }
    if (live || any) requestAnimationFrame(drawBars); else drawing = false;
  }

  // ---------- putting a disc in, taking it out ----------
  const ease = 'cubic-bezier(.22,.8,.25,1)';
  // Each step ends where the next one starts, and `commit` leaves the element there.
  const move = async (el, frames, opts) => {
    if (calm.matches) opts = { ...opts, duration: 1 };
    const a = el.animate(frames, { fill: 'forwards', easing: ease, ...opts });
    // A hidden window can hold animations back, so never wait on them for longer than they take.
    await Promise.race([a.finished.catch(() => {}), wait((opts.duration || 0) + 120)]);
    try { a.finish(); a.commitStyles(); } catch {}
    a.cancel();
  };
  const LID_OPEN = { transform: 'rotateX(76deg)', opacity: 0.25 }, LID_SHUT = { transform: 'rotateX(0deg)', opacity: 1 };
  const DISC_AWAY = { transform: 'translate3d(6%, -135%, 0) rotate(-55deg) scale(1.28)' };
  const DISC_ABOVE = { transform: 'translate3d(0, 0, 0) rotate(-6deg) scale(1.1)' };
  const DISC_IN = { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)' };
  const SHADE_AWAY = { transform: 'translate3d(0, 9%, 0) scale(1.12)', opacity: 0 }, SHADE_IN = { transform: 'translate3d(0, 1.6%, 0) scale(1)', opacity: 1 };
  const place = (el, s) => Object.assign(el.style, s);

  function settle(hasDisc) { // no animation: just show how things are
    place(lid, LID_SHUT);
    place(slot, hasDisc ? DISC_IN : DISC_AWAY);
    place(shadow, hasDisc ? SHADE_IN : SHADE_AWAY);
    slot.classList.toggle('hidden', !hasDisc);
  }
  async function insert() {
    const me = ++act;
    busy = true; message = 'READING';
    renderState();
    place(slot, DISC_AWAY); place(shadow, SHADE_AWAY);
    slot.classList.add('hidden');
    await move(lid, [LID_SHUT, LID_OPEN], { duration: 420 });
    if (me !== act) return;
    place(lid, LID_OPEN);
    slot.classList.remove('hidden');
    move(shadow, [SHADE_AWAY, SHADE_IN], { duration: 1150 }).then(() => me === act && place(shadow, SHADE_IN));
    await move(slot, [DISC_AWAY, DISC_ABOVE], { duration: 850 });
    if (me !== act) return;
    // Pressed down onto the spindle, with a tiny bounce as it clicks in.
    await move(slot, [DISC_ABOVE, { transform: 'translate3d(0,0,0) rotate(0deg) scale(.985)', offset: 0.7 }, DISC_IN], { duration: 340, easing: 'ease-in' });
    if (me !== act) return;
    place(slot, DISC_IN);
    deck.classList.add('clicked');
    await wait(160);
    await move(lid, [LID_OPEN, LID_SHUT], { duration: 520, easing: 'cubic-bezier(.5,0,.4,1)' });
    deck.classList.remove('clicked');
    if (me !== act) return;
    place(lid, LID_SHUT);
    deck.classList.add('reading');
    setMotor(1.3);
    await wait(1300);
    deck.classList.remove('reading');
    if (me !== act) return;
    busy = false; message = null;
    renderState();
  }
  async function takeOut() {
    const me = ++act;
    busy = true; message = 'OPEN';
    deck.classList.remove('reading', 'playing');
    setMotor(0);
    tick();
    await wait(speed > 0 ? 850 : 100);
    if (me !== act) return;
    await move(lid, [LID_SHUT, LID_OPEN], { duration: 420 });
    if (me !== act) return;
    place(lid, LID_OPEN);
    move(shadow, [SHADE_IN, SHADE_AWAY], { duration: 700 });
    await move(slot, [DISC_IN, DISC_ABOVE, DISC_AWAY], { duration: 900, easing: 'cubic-bezier(.6,0,.7,.4)' });
    if (me !== act) return;
    slot.classList.add('hidden');
    renderDisc();
    await move(lid, [LID_OPEN, LID_SHUT], { duration: 520 });
    if (me !== act) return;
    settle(false);
    busy = false; message = null;
    renderState();
  }

  async function eject() {
    if (ejecting) return;
    ejecting = true;
    if (playingCd()) engine.pause();
    message = 'EJECT';
    renderState();
    const ok = await api.cdEject();
    ejecting = false;
    if (!busy) message = null;
    if (!ok) toast('The drive wouldn’t open. Another app may be using the disc.');
    renderState();
  }

  // ---------- news from the drive ----------
  function onState(s) { news(s); onDisc(); }
  function news(s) {
    const had = shown;
    view = s;
    const id = s.disc?.id || null;
    $('#tab-cd').classList.toggle('hidden', !s.drive);
    if (!s.drive && state.view === 'cd') showView(backTo); // the drive was unplugged
    if (!id && had) {
      // The disc is gone. Stop, and go back to what was in the queue before the CD.
      const cur = current(), wasCd = playingCd();
      engine.closeDisc();
      tracks = [];
      state.queue = state.queue.filter((t) => !t.cd); state.original = state.original.filter((t) => !t.cd);
      if (wasCd) { state.queue = []; state.original = []; state.index = -1; onDetails(); restoreState(); }
      else { state.index = state.queue.indexOf(cur); engine.rescheduleNext(); }
      state.albumById.delete(`cd:${had}`);
      shown = null;
      renderInfo();
      takeOut();
      return;
    }
    if (had && id !== had) engine.closeDisc();
    makeTracks();
    if (id !== had) {
      shown = id;
      renderDisc(); renderInfo();
      if (id) start(s.disc.fresh); else if (!busy) settle(false);
      return;
    }
    renderDisc(); renderInfo();
    if (id && playingCd()) onDetails(); // names or cover arrived while it's playing
  }

  async function start(fresh) {
    const id = shown;
    const [open, auto] = await Promise.all([api.getSetting('cdOpen', true), api.getSetting('cdAutoplay', true)]);
    if (shown !== id) return;
    const mini = document.body.classList.contains('mini');
    if (!fresh) { settle(true); renderState(); return; }
    if (open && !mini && state.folder) showView('cd');
    else if (!open) toast('CD ready. Open it from the CD tab.');
    const quiet = !engine.playing; // never cut off music that's already playing
    if (auto && quiet) engine.openDisc(tracks[0].src); // start reading while the disc goes in
    await insert();
    if (auto && quiet && shown === id && !engine.playing && !ejecting) play(0);
  }

  // ---------- controls ----------
  $('#cd-play').onclick = playPause;
  $('#cd-prev').onclick = () => (playingCd() ? prev() : play(0));
  $('#cd-next').onclick = () => (playingCd() ? next() : play(0));
  $('#cd-eject').onclick = eject;
  slot.onclick = () => { if (!busy) playPause(); };
  $('#cd-time').onclick = () => { timeMode = { elapsed: 'remain', remain: 'disc', disc: 'elapsed' }[timeMode]; tick(); };
  $('#cd-grid').onclick = (e) => { const b = e.target.closest('.have'); if (b) play(+b.dataset.n); };
  $('#cd-list').addEventListener('click', (e) => { const r = e.target.closest('.cd-row'); if (r && e.target.closest('.n')) (r.classList.contains('current') ? togglePlay() : play(+r.dataset.i)); });
  $('#cd-list').addEventListener('dblclick', (e) => { const r = e.target.closest('.cd-row'); if (r && !e.target.closest('.n')) play(+r.dataset.i); });
  $('#cd-fix').onclick = async (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!view.disc?.meta || view.disc.meta.source !== 'musicbrainz') return api.cdLookup();
    const list = await api.cdMatches();
    if (list?.error) return toast('Couldn’t reach MusicBrainz');
    if (list.length < 2) return toast('This is the only album MusicBrainz has for this disc');
    showMenu(r.left, r.bottom + 6, list.slice(0, 12).map((m) => ({
      icon: m.current ? I.check : I.disc, label: `${m.artist} — ${m.title}${m.year || m.country ? ` (${[m.year, m.country].filter(Boolean).join(', ')})` : ''}`,
      fn: () => api.cdChoose(m.id),
    })));
  };
  // ---------- what the disc looks like ----------
  function faceMenu(x, y) {
    const f = view.disc?.face;
    if (!f) return;
    const now = f.mode === 'auto' ? (f.hasScan ? 'scan' : 'cover') : f.mode;
    const own = f.source === 'own';
    showMenu(x, y, [
      f.hasScan && { icon: now === 'scan' ? I.check : I.disc, label: own ? 'My picture' : 'The real disc', fn: () => api.cdFaceMode('auto') },
      view.disc.hasCover && { icon: now === 'cover' ? I.check : I.album, label: 'Album cover', fn: () => api.cdFaceMode(f.hasScan ? 'cover' : 'auto') },
      { icon: now === 'silver' ? I.check : I.disc, label: 'Plain silver', fn: () => api.cdFaceMode('silver') },
      '-',
      !f.hasScan && { icon: I.sparkle, label: 'Look for the real disc online', fn: findOnline },
      { icon: I.folder, label: 'Use my own picture…', fn: () => pickFace('file') },
      { icon: I.plus, label: 'Paste a picture', fn: () => pickFace('clipboard') },
      f.hasScan && own && { icon: I.trash, label: 'Remove my picture', fn: () => api.cdRemoveFace() },
    ].filter(Boolean));
  }
  async function findOnline() {
    toast('Looking for a picture of this disc…');
    const r = await api.cdFindFace();
    if (r.found) { await api.cdFaceMode('auto'); toast('Found it'); } else toast(r.error ? 'Couldn’t reach the picture archive. Try again later.' : r.unknown ? 'Jewl needs to know the album first' : 'Nobody has added a picture of this disc yet');
  }
  const line = { id: null, x: 0, y: 0, r: 1, w: 1, h: 1 }; // the part of the picture inside the circle, in picture pixels
  const stage = $('#cdface-stage'), pic = $('#cdface-img'), zoom = $('#cdface-zoom');
  const biggest = () => Math.max(line.w, line.h) * 0.6, smallest = () => Math.min(line.w, line.h) * 0.08;
  function drawLine() {
    line.x = Math.max(0, Math.min(line.w, line.x)); line.y = Math.max(0, Math.min(line.h, line.y));
    const k = stage.clientWidth * 0.46 / line.r;
    pic.style.width = `${line.w * k}px`;
    pic.style.transform = `translate(${stage.clientWidth / 2 - line.x * k}px, ${stage.clientHeight / 2 - line.y * k}px)`;
    zoom.value = Math.log(biggest() / line.r) / Math.log(biggest() / smallest());
  }
  let saveLine = null; // where the lined-up picture goes
  /** Your own picture of a disc: pick it, line it up, then `save(jpegBytes)`. Without `save`, it's for the disc in the drive. */
  async function pickFace(from, save) {
    const p = await api.cdPickFace(from);
    if (!p) return;
    if (p.error) { toast(p.error); return; }
    if (!save) { if (!p.id) return; const id = p.id; save = (b) => api.cdSaveFace(id, b); }
    saveLine = save;
    Object.assign(line, { id: p.id, w: p.width, h: p.height, x: p.circle.x, y: p.circle.y, r: Math.min(p.circle.r, Math.max(p.width, p.height) * 0.6) });
    pic.src = p.url;
    await pic.decode().catch(() => {});
    $('#cdface-modal').classList.remove('hidden');
    drawLine();
  }
  function closeFace() { $('#cdface-modal').classList.add('hidden'); pic.removeAttribute('src'); }
  let grab = null;
  stage.addEventListener('pointerdown', (e) => { stage.setPointerCapture(e.pointerId); grab = [e.clientX, e.clientY, line.x, line.y]; });
  stage.addEventListener('pointermove', (e) => {
    if (!grab) return;
    const k = line.r / (stage.clientWidth * 0.46);
    line.x = grab[2] - (e.clientX - grab[0]) * k; line.y = grab[3] - (e.clientY - grab[1]) * k;
    drawLine();
  });
  for (const ev of ['pointerup', 'pointercancel']) stage.addEventListener(ev, () => { grab = null; });
  const setR = (r) => { line.r = Math.max(smallest(), Math.min(biggest(), r)); drawLine(); };
  stage.addEventListener('wheel', (e) => { e.preventDefault(); setR(line.r * Math.exp(e.deltaY * 0.0006)); }, { passive: false });
  zoom.oninput = () => setR(biggest() / (biggest() / smallest()) ** +zoom.value);
  $('#cdface-cancel').onclick = closeFace;
  $('#cdface-save').onclick = async () => {
    const c = document.createElement('canvas');
    c.width = c.height = 1000;
    const cg = c.getContext('2d'), k = 500 / line.r;
    cg.fillStyle = '#d5d8de'; cg.fillRect(0, 0, 1000, 1000);
    cg.imageSmoothingQuality = 'high';
    cg.drawImage(pic, 500 - line.x * k, 500 - line.y * k, line.w * k, line.h * k);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
    await saveLine?.(new Uint8Array(await blob.arrayBuffer()));
    closeFace();
  };
  $('#cd-face').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); faceMenu(r.left, r.bottom + 6); };
  slot.addEventListener('contextmenu', (e) => { e.preventDefault(); faceMenu(e.clientX, e.clientY); });

  for (const [sel, key] of [['#cd-open', 'cdOpen'], ['#cd-auto', 'cdAutoplay'], ['#cd-shelve', 'shelfAuto']]) {
    api.getSetting(key, true).then((v) => { $(sel).checked = v !== false; });
    $(sel).onchange = (e) => api.setSetting(key, e.target.checked);
  }

  engine.addEventListener('state', renderState);
  engine.addEventListener('trackchange', renderState);
  engine.addEventListener('loading', (e) => deck.classList.toggle('seeking', e.detail && playingCd()));
  document.addEventListener('visibilitychange', () => { if (visible()) renderState(); });

  settle(false);
  renderInfo();
  return {
    registerAlbum,
    lineUp: (from, save) => pickFace(from, save),
    /** Esc closes the line-up window first. */
    closeFace() { const open = !$('#cdface-modal').classList.contains('hidden'); if (open) closeFace(); return open; },
    /** Called when the page opens. */
    onShow(from) { if (from && from !== 'cd' && from !== 'album') backTo = from; renderState(); },
    refresh: renderState,
    disc: () => view.disc,
    /** Opens the CD screen and plays the disc (from the start, unless it's already on). */
    play() { showView('cd'); if (!playingCd()) play(0); else if (!engine.playing) togglePlay(); },
    boot() { api.onCdState(onState); return api.cdGet().then(onState); },
  };
}
