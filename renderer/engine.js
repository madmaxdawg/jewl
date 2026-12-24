// Gapless playback engine built on the Web Audio API.
// Each track is fully decoded into an AudioBuffer; the next track is decoded while the current
// one plays and scheduled to start on the exact sample the current one ends.
// Very long tracks (DJ mixes, etc.) are streamed through an <audio> element instead, to save memory.

const LONG_TRACK = 20 * 60; // seconds
const PRELOAD_AHEAD = 30; // seconds before the end of a song to start decoding the next one
export const EQ_BANDS =[32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export class Engine extends EventTarget {
  constructor() {
    super();
    this.ctx = new AudioContext({ latencyHint: 'playback' });
    this.gain = this.ctx.createGain();
    this.gain.connect(this.ctx.destination);
    // Tap for the visualizer (taken before the volume so it doesn't shrink when you turn it down).
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 4096;
    this.analyser.smoothingTimeConstant = 0.8;
    this.input = this.ctx.createGain();
    // Equalizer: preamp → 10 filters (low shelf, 8 peaking, high shelf) → volume. The visualizer listens after the EQ.
    this.preamp = this.ctx.createGain();
    this.eq = EQ_BANDS.map((f, i) => {
      const b = this.ctx.createBiquadFilter();
      b.type = i === 0 ? 'lowshelf' : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
      b.frequency.value = f;
      b.Q.value = 1.1;
      b.gain.value = 0;
      return b;
    });
    // Unconnected copies, updated instantly, used only to draw the curve while the real filters glide.
    this.eqShadow = this.eq.map((b) => {
      const s = this.ctx.createBiquadFilter();
      s.type = b.type; s.frequency.value = b.frequency.value; s.Q.value = b.Q.value;
      return s;
    });
    this.eqOn = true;
    this.input.connect(this.preamp);
    let node = this.preamp;
    for (const b of this.eq) { node.connect(b); node = b; }
    this.eqOut = node;
    this.eqOut.connect(this.gain);
    this.eqOut.connect(this.analyser);
    this.cache = new Map(); // trackId -> Promise<{buffer, trimStart, dur}>
    this.cur = null;
    this.nxt = null;
    this.playing = false;
    this.token = 0;
    this.nextToken = 0;
    this.loadingNextId = null;
    this.getNext = () => null; // supplied by the queue
    setInterval(() => this.tick(), 40);
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  /** The CD in the drive is one long stream (songs are positions in it), so a single <audio> element plays the whole disc. */
  openDisc(src) {
    if (this.disc?.src === src) return this.disc;
    this.closeDisc();
    const el = new Audio();
    el.crossOrigin = 'anonymous';
    el.preload = 'auto';
    el.src = src;
    const node = this.ctx.createMediaElementSource(el);
    node.connect(this.input);
    const disc = this.disc = { src, el, node };
    disc.ready = new Promise((res, rej) => {
      el.addEventListener('loadedmetadata', res, { once: true });
      el.addEventListener('error', () => rej(new Error('Could not read the disc')), { once: true });
    });
    disc.ready.catch(() => { if (this.disc === disc) this.closeDisc(); });
    el.addEventListener('ended', () => { if (this.cur?.el === el) this.onEnded(); });
    return disc;
  }
  closeDisc() {
    const d = this.disc;
    if (!d) return;
    if (this.cur?.cd) this.stop();
    this.disc = null;
    d.el.pause();
    d.el.removeAttribute('src');
    d.el.load();
    d.node.disconnect();
  }
  isLong(t) { return (t.duration || 0) > LONG_TRACK; }

  load(track) {
    let p = this.cache.get(track.id);
    if (!p) {
      p = (async () => {
        const res = await fetch(`media://track/${track.id}`);
        if (!res.ok) throw new Error(`Could not open file (HTTP ${res.status})`);
        const ab = await res.arrayBuffer();
        const gap = track.codec === 'MP3' ? parseMp3Gapless(ab) : null;
        const buffer = await this.ctx.decodeAudioData(ab);
        return { buffer, ...gaplessTrim(buffer, gap, this.ctx.sampleRate) };
      })();
      this.cache.set(track.id, p);
      p.catch(() => this.cache.delete(track.id));
    }
    return p;
  }

  pruneCache() {
    const keep = new Set([this.cur?.track.id, this.nxt?.track.id, this.loadingNextId]);
    for (const id of this.cache.keys()) if (!keep.has(id)) this.cache.delete(id);
  }

  /** Start playing a track (cuts whatever is playing). */
  async play(track, offset = 0, autoplay = true) {
    const token = ++this.token;
    this.stopSources();
    this.cur = null;
    this.playing = autoplay;
    this.emit('trackchange', { track, auto: false });
    this.emit('state');
    if (autoplay) this.ctx.resume(); else await this.ctx.suspend();
    this.emit('loading', true);
    try {
      if (track.cd) {
        const { el, node, ready } = this.openDisc(track.src);
        await ready;
        if (token !== this.token) return;
        await new Promise((res, rej) => {
          el.addEventListener('seeked', res, { once: true });
          el.addEventListener('error', () => rej(new Error('Could not read the disc')), { once: true });
          el.addEventListener('emptied', res, { once: true });
          el.currentTime = track.start + offset;
        });
        if (token !== this.token) return;
        this.cur = { track, kind: 'element', cd: true, el, node, base: track.start, dur: track.duration };
        if (this.playing) el.play().catch(() => {});
      } else if (this.isLong(track)) {
        const el = new Audio();
        el.crossOrigin = 'anonymous';
        el.preload = 'auto';
        el.src = `media://track/${track.id}`;
        const node = this.ctx.createMediaElementSource(el);
        node.connect(this.input);
        await new Promise((res, rej) => {
          el.addEventListener('loadedmetadata', res, { once: true });
          el.addEventListener('error', () => rej(new Error('Could not open file')), { once: true });
        });
        if (token !== this.token) { el.pause(); el.removeAttribute('src'); node.disconnect(); return; }
        if (offset) el.currentTime = offset;
        el.addEventListener('ended', () => { if (this.cur?.el === el) this.onEnded(); });
        this.cur = { track, kind: 'element', el, node, dur: el.duration || track.duration };
        if (this.playing) el.play().catch(() => {});
      } else {
        const b = await this.load(track);
        if (token !== this.token) return;
        this.cur = { track, kind: 'buffer', ...b };
        this.startCur(offset);
      }
    } catch (error) {
      if (token === this.token) this.emit('error', { track, error });
      return;
    } finally {
      if (token === this.token) this.emit('loading', false);
    }
    this.pruneCache();
    this.scheduleNext();
    this.emit('state');
  }

  startCur(offset) {
    const c = this.cur;
    offset = Math.max(0, Math.min(offset, c.dur - 0.05));
    const when = this.ctx.currentTime + 0.03;
    const src = this.ctx.createBufferSource();
    src.buffer = c.buffer;
    src.connect(this.input);
    src.start(when, c.trimStart + offset, c.dur - offset);
    c.source = src;
    c.startAt = when - offset;
    c.ended = false;
  }

  /** Decode the upcoming track and schedule it sample-accurately at the end of the current one. */
  async scheduleNext() {
    this.cancelNext();
    const c = this.cur;
    if (!c || c.kind !== 'buffer') return;
    const nt = this.getNext();
    if (!nt || nt.cd || this.isLong(nt)) return;
    const myToken = this.nextToken;
    // Only decode the next song near the end of this one, so two full songs aren't held in memory the whole time.
    const remain = c.startAt + c.dur - this.ctx.currentTime;
    if (remain > PRELOAD_AHEAD + 5) {
      this.loadingNextId = null;
      this.pruneCache();
      this.preloadTimer = setTimeout(() => { if (myToken === this.nextToken && this.cur === c) this.scheduleNext(); }, (remain - PRELOAD_AHEAD) * 1000);
      return;
    }
    this.loadingNextId = nt.id;
    let b;
    try { b = await this.load(nt); } catch { return; }
    if (myToken !== this.nextToken || this.cur !== c) return;
    const at = c.startAt + c.dur;
    if (at < this.ctx.currentTime + 0.02) return; // too late; tick() falls back to a normal start
    const src = this.ctx.createBufferSource();
    src.buffer = b.buffer;
    src.connect(this.input);
    src.start(at, b.trimStart, b.dur);
    this.nxt = { track: nt, kind: 'buffer', ...b, source: src, startAt: at };
    this.loadingNextId = null;
    this.pruneCache();
  }

  /** Call when the queue changes so the pre-scheduled next track is recomputed. */
  rescheduleNext() { this.scheduleNext(); }

  cancelNext() {
    this.nextToken++;
    clearTimeout(this.preloadTimer);
    if (this.nxt) {
      try { this.nxt.source.stop(); } catch {}
      this.nxt.source.disconnect();
      this.nxt = null;
    }
  }

  stopSources() {
    this.cancelNext();
    const c = this.cur;
    if (!c) return;
    if (c.kind === 'buffer' && c.source) {
      try { c.source.stop(); } catch {}
      c.source.disconnect();
    } else if (c.cd) {
      c.el.pause(); // the disc stays open for the next song
    } else if (c.kind === 'element') {
      c.el.pause();
      c.el.removeAttribute('src');
      c.el.load();
      c.node.disconnect();
    }
  }

  tick() {
    const c = this.cur;
    if (c?.cd && !c.ended && this.playing && !c.el.seeking && c.el.currentTime >= c.base + c.dur - 0.01) {
      const nt = this.getNext();
      if (nt?.cd && nt.src === c.track.src && Math.abs(nt.start - (c.base + c.dur)) < 0.02) {
        // The next song follows on the disc: just keep playing.
        this.cur = { ...c, track: nt, base: nt.start, dur: nt.duration };
        this.emit('trackchange', { track: nt, auto: true });
      } else { c.el.pause(); this.onEnded(); }
      return;
    }
    if (!c || c.kind !== 'buffer' || c.ended || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now < c.startAt + c.dur - 0.002) return;
    if (this.nxt && now >= this.nxt.startAt - 0.002) {
      const n = this.nxt;
      this.nxt = null;
      c.source.disconnect();
      this.cur = n;
      this.emit('trackchange', { track: n.track, auto: true });
      this.pruneCache();
      this.scheduleNext();
    } else if (!this.nxt) {
      this.onEnded();
    }
  }

  onEnded() {
    if (!this.cur || this.cur.ended) return;
    this.cur.ended = true;
    this.emit('ended', { track: this.cur.track });
  }

  async pause() {
    this.playing = false;
    if (this.cur?.kind === 'element') this.cur.el.pause();
    this.emit('state');
    await this.ctx.suspend();
  }

  async resume() {
    if (!this.cur) return;
    this.playing = true;
    this.emit('state');
    await this.ctx.resume();
    if (this.cur?.kind === 'element') this.cur.el.play().catch(() => {});
  }

  stop() {
    this.token++;
    this.stopSources();
    this.cur = null;
    this.playing = false;
    this.ctx.suspend();
    this.emit('state');
  }

  seek(t) {
    const c = this.cur;
    if (!c) return;
    if (c.kind === 'element') { c.el.currentTime = (c.base || 0) + Math.max(0, Math.min(t, c.dur - 0.1)); return; }
    this.cancelNext();
    try { c.source.stop(); } catch {}
    c.source.disconnect();
    this.startCur(t);
    this.scheduleNext();
  }

  position() {
    const c = this.cur;
    if (!c) return 0;
    if (c.kind === 'element') return c.cd ? Math.max(0, Math.min(c.el.currentTime - c.base, c.dur)) : c.el.currentTime;
    if (c.startAt == null) return 0;
    return Math.max(0, Math.min(this.ctx.currentTime - c.startAt, c.dur));
  }
  duration() { return this.cur?.dur || 0; }

  setVolume(v) { this.gain.gain.value = v * v; }

  /** Send the audio to a specific output device ('' / 'default' = the Windows default). */
  async setOutput(deviceId) {
    if (typeof this.ctx.setSinkId !== 'function') throw new Error('Choosing an output device isn’t supported here');
    await this.ctx.setSinkId(deviceId && deviceId !== 'default' ? deviceId : '');
  }

  /** gains: 10 values in dB. Preamp lowers the level by the biggest boost so loud songs don't clip. */
  setEq(gains, on = true) {
    this.eqOn = on;
    const now = this.ctx.currentTime;
    this.eq.forEach((b, i) => b.gain.setTargetAtTime(on ? gains[i] || 0 : 0, now, 0.03));
    this.eqShadow.forEach((s, i) => { s.gain.value = gains[i] || 0; });
    const maxBoost = on ? Math.max(0, ...gains) : 0;
    this.preamp.gain.setTargetAtTime(10 ** (-maxBoost * 0.85 / 20), now, 0.03);
  }

  /** Combined response of the EQ in dB at the given frequencies (for drawing the curve). */
  eqResponse(freqs) {
    const f = new Float32Array(freqs), mag = new Float32Array(freqs.length), ph = new Float32Array(freqs.length);
    const total = new Float32Array(freqs.length).fill(1);
    for (const b of this.eqShadow) { b.getFrequencyResponse(f, mag, ph); for (let i = 0; i < mag.length; i++) total[i] *= mag[i]; }
    return Array.from(total, (m) => 20 * Math.log10(m || 1e-6));
  }
}

// ---------- MP3 gapless (LAME / Xing header) ----------

/** Reads encoder delay/padding from the LAME tag so MP3 tracks can be trimmed to exact length. */
export function parseMp3Gapless(ab) {
  const b = new Uint8Array(ab);
  let i = 0;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) { // ID3v2
    const size = ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
    i = 10 + size + ((b[5] & 0x10) ? 10 : 0);
  }
  const limit = Math.min(b.length - 200, i + 65536);
  while (i < limit && !(b[i] === 0xff && (b[i + 1] & 0xe0) === 0xe0 && ((b[i + 1] >> 1) & 3) === 1)) i++;
  if (i >= limit) return null;
  const ver = (b[i + 1] >> 3) & 3; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
  const srIdx = (b[i + 2] >> 2) & 3;
  const mono = ((b[i + 3] >> 6) & 3) === 3;
  const rates = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }[ver];
  if (!rates || srIdx === 3) return null;
  const sampleRate = rates[srIdx];
  const mpeg1 = ver === 3;
  const spf = mpeg1 ? 1152 : 576;
  const x = i + 4 + (mpeg1 ? (mono ? 17 : 32) : (mono ? 9 : 17));
  const tag = String.fromCharCode(b[x], b[x + 1], b[x + 2], b[x + 3]);
  if (tag !== 'Xing' && tag !== 'Info') return null;
  const u32 = (p) => ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
  const flags = u32(x + 4);
  let p = x + 8;
  let frames = 0;
  if (flags & 1) { frames = u32(p); p += 4; }
  if (flags & 2) p += 4;
  if (flags & 4) p += 100;
  if (flags & 8) p += 4;
  const enc = String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);
  if (!/^(LAME|Lavc|Lavf|GOGO|L3.9)/.test(enc) || !frames) return null;
  const d = p + 21;
  const delay = (b[d] << 4) | (b[d + 1] >> 4);
  const padding = ((b[d + 1] & 0x0f) << 8) | b[d + 2];
  return { frames, spf, delay, padding, sampleRate };
}

/** Works out how much of the decoded buffer to skip so playback is sample-exact. */
export function gaplessTrim(buffer, gap, ctxRate) {
  const full = buffer.duration;
  if (!gap) return { trimStart: 0, dur: full };
  const raw = gap.frames * gap.spf;
  const exact = raw - gap.delay - gap.padding;
  if (exact <= 0) return { trimStart: 0, dur: full };
  const ratio = ctxRate / gap.sampleRate;
  const len = buffer.length;
  // If the browser's decoder already trimmed the padding, the length matches `exact`; otherwise trim ourselves.
  if (Math.abs(len - raw * ratio) < Math.abs(len - exact * ratio)) {
    const trimStart = (gap.delay + 529) / gap.sampleRate;
    return { trimStart, dur: Math.min(exact / gap.sampleRate, full - trimStart) };
  }
  return { trimStart: 0, dur: Math.min(exact / gap.sampleRate, full) };
}
