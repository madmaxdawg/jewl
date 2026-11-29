// Equalizer panel: a draggable glowing curve over the live spectrum, presets, power switch and hold-to-compare.
import { EQ_BANDS } from './engine.js';

export const EQ_PRESETS = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass boost': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  'Bass cut': [-6, -5, -4, -2, 0, 0, 0, 0, 0, 0],
  Vocal: [-2, -2, -1, 1, 3, 4, 3, 1, 0, -1],
  Treble: [0, 0, 0, 0, 0, 1, 2, 4, 5, 6],
  Loudness: [5, 4, 1, 0, -1, 0, -1, 1, 4, 5],
  'Late night': [-3, -2, 0, 1, 2, 2, 1, 0, -2, -3],
  'Hip-hop': [5, 4, 2, 2, -1, -1, 1, 0, 1, 2],
  Electronic: [4, 3, 1, 0, -2, 1, 0, 1, 3, 4],
  Rock: [4, 3, 2, 0, -1, -1, 1, 2, 3, 4],
  Acoustic: [3, 3, 2, 1, 1, 1, 2, 2, 2, 1],
};
const RANGE = 12, VIEW = 15; // ±12 dB per band, drawn on a ±15 dB scale
const fmtHz = (f) => (f >= 1000 ? `${f / 1000}k` : `${f}`);

export function initEq({ engine, api, $, button, extraButtons = [] }) {
  const panel = $('#eq-panel');
  const canvas = $('#eq-canvas');
  const g = canvas.getContext('2d');
  const chips = $('#eq-presets');
  const power = $('#eq-power');
  const readout = $('#eq-readout');
  const state = { on: true, preset: 'Flat', gains: [...EQ_PRESETS.Flat], comparing: false };
  let drag = -1, hover = -1, raf = 0, spec = null, smooth = null;

  const save = () => api.setSetting('eq', { on: state.on, preset: state.preset, gains: state.gains });
  const apply = () => engine.setEq(state.gains, state.on && !state.comparing);
  function renderChips() {
    chips.innerHTML = [...Object.keys(EQ_PRESETS), 'Custom'].map((n) =>
      `<button class="eq-chip${state.preset === n ? ' on' : ''}" data-p="${n}" ${n === 'Custom' && state.preset !== 'Custom' ? 'disabled' : ''}>${n}</button>`).join('');
    power.classList.toggle('on', state.on);
    power.querySelector('span').textContent = state.on ? 'On' : 'Off';
    panel.classList.toggle('bypassed', !state.on);
    [button, ...extraButtons].forEach((b) => b?.classList.toggle('on', state.on && state.preset !== 'Flat'));
  }
  function setPreset(name) {
    state.preset = name;
    state.gains = [...EQ_PRESETS[name]];
    if (!state.on) state.on = true;
    apply(); renderChips(); save();
  }

  // ----- geometry -----
  const pad = { l: 38, r: 18, t: 18, b: 30 };
  const dims = () => ({ w: canvas.clientWidth, h: canvas.clientHeight });
  const xOf = (f, w) => pad.l + (Math.log10(f / 20) / Math.log10(20000 / 20)) * (w - pad.l - pad.r);
  const yOf = (db, h) => pad.t + ((VIEW - db) / (2 * VIEW)) * (h - pad.t - pad.b);
  const dbOf = (y, h) => VIEW - ((y - pad.t) / (h - pad.t - pad.b)) * 2 * VIEW;

  function draw(t) {
    const dpr = devicePixelRatio || 1;
    const { w, h } = dims();
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const css = getComputedStyle(document.documentElement);
    const accent = css.getPropertyValue('--accent').trim() || '#8b7cff';
    const text3 = css.getPropertyValue('--text-3').trim() || '#777';
    const line = css.getPropertyValue('--line').trim() || '#333';
    const live = state.on && !state.comparing;

    // grid
    g.lineWidth = 1;
    g.font = '10.5px "Segoe UI", sans-serif';
    g.fillStyle = text3;
    g.textAlign = 'center';
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
      const x = xOf(f, w);
      g.strokeStyle = line; g.globalAlpha = 0.5;
      g.beginPath(); g.moveTo(x, pad.t); g.lineTo(x, h - pad.b); g.stroke();
      g.globalAlpha = 1;
      g.fillText(fmtHz(f), x, h - 10);
    }
    g.textAlign = 'right';
    for (const db of [12, 6, 0, -6, -12]) {
      const y = yOf(db, h);
      g.strokeStyle = line; g.globalAlpha = db === 0 ? 1 : 0.35;
      g.setLineDash(db === 0 ? [] : [3, 4]);
      g.beginPath(); g.moveTo(pad.l, y); g.lineTo(w - pad.r, y); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1;
      g.fillText(`${db > 0 ? '+' : ''}${db}`, pad.l - 8, y + 3.5);
    }

    // live spectrum (soft mountains behind the curve)
    const an = engine.analyser;
    if (!spec || spec.length !== an.frequencyBinCount) { spec = new Uint8Array(an.frequencyBinCount); smooth = new Float32Array(160); }
    an.getByteFrequencyData(spec);
    const binHz = engine.ctx.sampleRate / an.fftSize;
    const N = smooth.length;
    const grad = g.createLinearGradient(0, pad.t, 0, h - pad.b);
    grad.addColorStop(0, accent); grad.addColorStop(1, 'transparent');
    g.beginPath();
    g.moveTo(pad.l, h - pad.b);
    for (let i = 0; i < N; i++) {
      const f0 = 20 * 1000 ** (i / N), f1 = 20 * 1000 ** ((i + 1) / N);
      let peak = 0;
      for (let k = Math.floor(f0 / binHz); k <= Math.ceil(f1 / binHz) && k < spec.length; k++) peak = Math.max(peak, spec[k]);
      smooth[i] += (peak / 255 - smooth[i]) * 0.35;
      const x = xOf(Math.sqrt(f0 * f1), w), y = h - pad.b - smooth[i] ** 1.4 * (h - pad.t - pad.b) * 0.95;
      g.lineTo(x, y);
    }
    g.lineTo(w - pad.r, h - pad.b);
    g.closePath();
    g.globalAlpha = engine.playing ? 0.22 : 0.08;
    g.fillStyle = grad; g.fill();
    g.globalAlpha = 1;

    // EQ curve: the real combined response of the filters
    const M = 220;
    const freqs = Array.from({ length: M }, (_, i) => 20 * 1000 ** (i / (M - 1)));
    const resp = engine.eqResponse(freqs);
    const pts = freqs.map((f, i) => [xOf(f, w), yOf(Math.max(-VIEW, Math.min(VIEW, resp[i])), h)]);
    const zero = yOf(0, h);
    // fill between the curve and 0 dB
    const fillG = g.createLinearGradient(0, pad.t, 0, h - pad.b);
    fillG.addColorStop(0, accent); fillG.addColorStop(0.5, 'transparent'); fillG.addColorStop(1, accent);
    g.beginPath(); g.moveTo(pts[0][0], zero);
    for (const [x, y] of pts) g.lineTo(x, y);
    g.lineTo(pts[M - 1][0], zero); g.closePath();
    g.globalAlpha = live ? 0.28 : 0.08; g.fillStyle = fillG; g.fill(); g.globalAlpha = 1;
    // glowing stroke
    const strokeG = g.createLinearGradient(pad.l, 0, w - pad.r, 0);
    strokeG.addColorStop(0, accent); strokeG.addColorStop(0.55, '#ff7ab6'); strokeG.addColorStop(1, accent);
    g.save();
    g.shadowColor = accent; g.shadowBlur = live ? 14 + 4 * Math.sin(t / 600) : 0;
    g.strokeStyle = live ? strokeG : text3;
    g.lineWidth = 2.5; g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.restore();

    // band handles
    EQ_BANDS.forEach((f, i) => {
      const x = xOf(f, w), y = yOf(state.gains[i], h);
      const active = i === drag || i === hover;
      g.save();
      g.beginPath(); g.arc(x, y, active ? 9 : 6.5, 0, Math.PI * 2);
      g.fillStyle = live ? accent : text3;
      g.shadowColor = accent; g.shadowBlur = live ? (active ? 18 : 8) : 0;
      g.fill();
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
      g.restore();
    });
    raf = requestAnimationFrame(draw);
  }

  // ----- interaction -----
  const nearest = (e) => {
    const r = canvas.getBoundingClientRect(), { w, h } = dims();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = -1, bd = 1e9;
    EQ_BANDS.forEach((f, i) => { const d = Math.hypot(xOf(f, w) - mx, yOf(state.gains[i], h) - my) * 0.6 + Math.abs(xOf(f, w) - mx) * 0.4; if (d < bd) { bd = d; best = i; } });
    return { i: bd < 40 ? best : -1, my, h };
  };
  const setBand = (i, db) => {
    state.gains[i] = Math.round(Math.max(-RANGE, Math.min(RANGE, db)) * 2) / 2;
    state.preset = Object.keys(EQ_PRESETS).find((n) => EQ_PRESETS[n].every((v, k) => v === state.gains[k])) || 'Custom';
    if (!state.on) state.on = true;
    apply(); renderChips();
    showReadout(i);
  };
  const showReadout = (i) => {
    if (i < 0) { readout.textContent = 'Drag the dots · double-click to reset a band · scroll to fine-tune'; return; }
    const v = state.gains[i];
    readout.innerHTML = `<b>${fmtHz(EQ_BANDS[i])} Hz</b> ${v > 0 ? '+' : ''}${v.toFixed(1)} dB`;
  };
  canvas.addEventListener('pointerdown', (e) => {
    const n = nearest(e);
    if (n.i < 0) return;
    drag = n.i; canvas.setPointerCapture(e.pointerId);
    setBand(drag, dbOf(n.my, n.h));
  });
  canvas.addEventListener('pointermove', (e) => {
    const n = nearest(e);
    if (drag >= 0) setBand(drag, dbOf(n.my, n.h));
    else { hover = n.i; canvas.style.cursor = n.i >= 0 ? 'ns-resize' : 'default'; showReadout(n.i); }
  });
  canvas.addEventListener('pointerup', () => { if (drag >= 0) { drag = -1; save(); } });
  canvas.addEventListener('pointerleave', () => { hover = -1; if (drag < 0) showReadout(-1); });
  canvas.addEventListener('dblclick', (e) => { const n = nearest(e); if (n.i >= 0) { setBand(n.i, 0); save(); } });
  canvas.addEventListener('wheel', (e) => {
    const n = nearest(e);
    if (n.i < 0) return;
    e.preventDefault();
    setBand(n.i, state.gains[n.i] + (e.deltaY < 0 ? 0.5 : -0.5));
    save();
  }, { passive: false });

  chips.addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b && b.dataset.p !== 'Custom') setPreset(b.dataset.p); });
  power.onclick = () => { state.on = !state.on; apply(); renderChips(); save(); };
  $('#eq-reset').onclick = () => setPreset('Flat');
  const ab = $('#eq-compare');
  const startCompare = () => { state.comparing = true; ab.classList.add('held'); apply(); };
  const endCompare = () => { if (!state.comparing) return; state.comparing = false; ab.classList.remove('held'); apply(); };
  ab.addEventListener('pointerdown', startCompare);
  ab.addEventListener('pointerup', endCompare);
  ab.addEventListener('pointerleave', endCompare);

  function open() {
    panel.classList.remove('hidden');
    showReadout(-1);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }
  function close() { panel.classList.add('hidden'); cancelAnimationFrame(raf); endCompare(); }
  const toggle = () => (panel.classList.contains('hidden') ? open() : close());
  $('#eq-close').onclick = close;
  document.addEventListener('pointerdown', (e) => {
    if (panel.classList.contains('hidden')) return;
    if (!e.target.closest('#eq-panel') && ![button, ...extraButtons].some((b) => b && b.contains(e.target))) close();
  });

  (async () => {
    const s = await api.getSetting('eq', null);
    if (s?.gains?.length === EQ_BANDS.length) Object.assign(state, { on: s.on !== false, preset: s.preset || 'Custom', gains: s.gains });
    apply(); renderChips();
  })();
  return { open, close, toggle, isOpen: () => !panel.classList.contains('hidden') };
}
