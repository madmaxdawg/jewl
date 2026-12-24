// The CD shelf: the CDs you own, standing on shelves as spines. Click one to open its jewel case.
const strip = (s) => {
  const flat = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return flat.replace(/\s*[([].*?[)\]]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || flat.trim();
};
const songs = (n) => `${n} song${n === 1 ? '' : 's'}`;
const sameArtist = (a, b) => { a = strip(a); b = strip(b); return a === b || (!!a && !!b && (` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `))); };

export function initShelf({ api, state, $, I, esc, fmt, toast, showMenu, promptText, coverUrl, sortKey, playAlbum, openAlbum, cd }) {
  let items = [];
  let layout = 'spines', sort = 'artist', letters = true;
  let byTitle = null, byTitleFor = null; // library albums by title, for finding a CD's album
  let openId = null;

  // ---------- links to the library and the drive ----------
  function libraryAlbum(it) {
    const direct = it.albumId && state.albumById.get(it.albumId);
    if (direct) return direct;
    if (byTitleFor !== state.albums) {
      byTitle = new Map(); byTitleFor = state.albums;
      for (const a of state.albums) { const k = strip(a.title); byTitle.set(k, [...(byTitle.get(k) || []), a]); }
    }
    return (byTitle.get(strip(it.title)) || []).find((a) => sameArtist(a.artist, it.artist)) || null;
  }
  const forAlbum = (a) => items.find((i) => i.albumId === a.id) || items.find((i) => strip(i.title) === strip(a.title) && sameArtist(i.artist, a.artist)) || null;
  function forDisc(d) {
    if (!d) return null;
    return items.find((i) => i.discId === d.id || i.moreDiscs?.includes(d.id)) || (d.meta?.title && !(d.meta.discs > 1) && items.find((i) => !i.discId && strip(i.title) === strip(d.meta.title) && sameArtist(i.artist, d.meta.artist))) || null;
  }
  const inDrive = (it) => forDisc(cd.disc())?.id === it.id;
  const cover = (it, size) => (it.has_cover ? `media://shelf/${it.id}?v=${it.cover_v}&s=${size}` : coverUrl(libraryAlbum(it), size));

  // ---------- the shelves ----------
  function sorted() {
    const words = state.search.toLowerCase().split(/\s+/).filter(Boolean);
    const list = items.filter((i) => words.every((w) => `${i.title} ${i.artist} ${i.year || ''}`.toLowerCase().includes(w)));
    const artist = (a, b) => sortKey(a.artist).localeCompare(sortKey(b.artist)) || (a.year || 0) - (b.year || 0) || sortKey(a.title).localeCompare(sortKey(b.title));
    const by = {
      artist, title: (a, b) => sortKey(a.title).localeCompare(sortKey(b.title)) || artist(a, b),
      year: (a, b) => (a.year || 9999) - (b.year || 9999) || artist(a, b), added: (a, b) => b.addedAt - a.addedAt,
      color: (a, b) => hue(a) - hue(b) || light(a.color) - light(b.color),
    };
    return list.sort(by[sort]);
  }
  const light = (c) => (c ? (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255 : 0.3);
  function hue(it) { // rainbow order, with greys at the end
    const [r, g, b] = it.color || [70, 72, 80], mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
    if (d < 28) return 1000;
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return Math.round(h * 4); // small steps, so similar colours go from dark to light
  }
  const letter = (it) => { const c = sortKey(sort === 'title' ? it.title : it.artist).normalize('NFD')[0]?.toUpperCase() || '#'; return /[A-Z]/.test(c) ? c : '#'; };

  function render() {
    if (state.view !== 'shelf') return;
    const list = sorted(), box = $('#shelf-rows');
    $('#shelf-count').textContent = items.length ? `${list.length === items.length ? '' : `${list.length} of `}${items.length} CD${items.length === 1 ? '' : 's'}` : '';
    $('#shelf-empty').classList.toggle('hidden', !!items.length);
    box.classList.toggle('hidden', !items.length);
    box.classList.toggle('faces', layout === 'covers');
    document.querySelectorAll('#shelf-layout button').forEach((b) => b.classList.toggle('active', b.dataset.layout === layout));
    $('#shelf-sort').value = sort;
    // A big collection gets letter dividers, like in a record shop.
    const canTab = layout === 'spines' && (sort === 'artist' || sort === 'title');
    const tabs = letters && canTab && list.length > 24;
    $('#shelf-letters-box').classList.toggle('hidden', !canTab || items.length <= 24);
    $('#shelf-letters').checked = letters;
    let last = null;
    box.innerHTML = list.map((it) => {
      const name = `${it.artist ? `${it.artist}, ` : ''}${it.title}${it.year ? `, ${it.year}` : ''}`;
      const away = inDrive(it) ? ' away' : '';
      if (layout === 'covers') {
        const u = cover(it, 300);
        return `<button class="sh-face${away}" data-id="${it.id}" aria-label="${esc(name)}">${u ? `<img src="${u}" loading="lazy" alt="">` : `<span class="sh-blank" style="${colors(it)}"><b>${esc(it.title)}</b>${esc(it.artist)}</span>`}<i></i></button>`;
      }
      const l = tabs ? letter(it) : null, tab = tabs && l !== last ? `<span class="sh-tab" aria-hidden="true">${l}</span>` : '';
      last = l;
      return `${tab}<button class="sh-spine${away}" data-id="${it.id}" style="${colors(it)}" aria-label="${esc(name)}"><span><b>${esc(it.artist)}</b>${esc(it.title)}</span></button>`;
    }).join('') || `<p class="sh-none">No CDs match “${esc(state.search)}”.</p>`;
    hidePeek();
  }
  function colors(it) {
    const c = it.color || [66, 68, 76];
    return `--c:${c.join(',')};--ink:${light(c) > 0.56 ? '#15161a' : '#fff'}`;
  }

  /** The booklet inside the case: the cover's colour, made darker or lighter until its text is easy to read. */
  function pageColors(it) {
    let c = it.color || [66, 68, 76];
    const dark = light(c) <= 0.56, l = light(c);
    if (dark && l > 0.3) c = c.map((v) => Math.round(v * 0.3 / l));
    if (!dark && l < 0.76) { const k = (0.76 - l) / (1 - l); c = c.map((v) => Math.round(v + (255 - v) * k)); }
    return [`rgb(${c.join(',')})`, dark ? '#fff' : '#15161a'];
  }

  // Hovering a spine shows its cover.
  const peek = $('#shelf-peek');
  let peekTimer = 0;
  function showPeek(el) {
    const it = items.find((i) => i.id === el.dataset.id);
    if (!it) return;
    const u = cover(it, 300);
    peek.innerHTML = `${u ? `<img src="${u}" alt="">` : ''}<b>${esc(it.title)}</b><span>${esc(it.artist)}${it.year ? ` · ${it.year}` : ''}</span>${inDrive(it) ? '<em>In the player</em>' : ''}`;
    peek.classList.remove('hidden');
    const r = el.getBoundingClientRect(), p = peek.getBoundingClientRect();
    const above = r.top - p.height - 22;
    peek.style.left = `${Math.max(8, Math.min(innerWidth - p.width - 8, r.left + r.width / 2 - p.width / 2))}px`;
    peek.style.top = `${above > 50 ? above : Math.min(innerHeight - p.height - 8, r.bottom + 12)}px`;
  }
  function hidePeek() { clearTimeout(peekTimer); peek.classList.add('hidden'); }
  const rows = $('#shelf-rows');
  rows.addEventListener('pointerover', (e) => {
    const el = e.target.closest('.sh-spine');
    clearTimeout(peekTimer);
    if (!el) { hidePeek(); return; }
    peekTimer = setTimeout(() => showPeek(el), peek.classList.contains('hidden') ? 140 : 0);
  });
  rows.addEventListener('pointerleave', hidePeek);
  rows.addEventListener('focusin', (e) => { const el = e.target.closest('.sh-spine'); if (el?.matches(':focus-visible')) showPeek(el); });
  rows.addEventListener('focusout', hidePeek);
  $('#view-shelf').addEventListener('scroll', hidePeek, { passive: true });
  rows.addEventListener('click', (e) => { const el = e.target.closest('[data-id]'); if (el) openCase(el.dataset.id); });
  rows.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const all = [...rows.querySelectorAll('[data-id]')], i = all.indexOf(e.target);
    if (i < 0) return;
    e.preventDefault(); e.stopPropagation(); // walk along the shelf instead of skipping in the song
    all[i + (e.key === 'ArrowRight' ? 1 : -1)]?.focus();
  });
  rows.addEventListener('contextmenu', (e) => {
    const el = e.target.closest('[data-id]'), it = el && items.find((i) => i.id === el.dataset.id);
    if (!it) return;
    e.preventDefault(); hidePeek();
    itemMenu(it, e.clientX, e.clientY);
  });
  function itemMenu(it, x, y) {
    const a = libraryAlbum(it);
    showMenu(x, y, [
      inDrive(it) && { icon: I.disc, label: 'Play the CD', fn: () => playDisc() },
      a && { icon: I.play, label: 'Play from my library', fn: () => playAlbum(a.id) },
      a && { icon: I.album, label: 'Go to album', fn: () => { closeCase(); openAlbum(a.id); } },
      (a || inDrive(it)) && '-',
      { icon: I.album, label: 'Change cover…', fn: () => changeCover(it) },
      { icon: I.disc, label: 'Disc picture…', fn: () => setTimeout(() => discMenu(it, x, y)) },
      { icon: I.edit, label: 'Rename…', fn: () => rename(it) },
      { icon: I.trash, label: 'Take off the shelf', fn: () => remove(it) },
    ].filter(Boolean));
  }
  async function rename(it) {
    const title = await promptText('Album title', it.title);
    if (!title) return;
    const artist = await promptText('Artist', it.artist);
    if (artist == null) return;
    await api.shelfEdit(it.id, { title, artist });
  }
  async function remove(it) { closeCase(); await api.shelfRemove(it.id); toast(`Took “${it.title}” off the shelf`); }
  function playDisc() { closeCase(); cd.play(); }

  // ---------- the jewel case ----------
  const modal = $('#case-modal'), jewel = $('#case-jewel');
  function fillCase(it) {
    const u = cover(it, 600), a = libraryAlbum(it), here = inDrive(it);
    const front = $('#case-front');
    front.innerHTML = u ? `<img src="${u}" alt="">` : `<span class="sh-blank" style="${colors(it)}"><b>${esc(it.title)}</b>${esc(it.artist)}</span>`;
    const total = (it.tracks || []).reduce((s, t) => s + (t.duration || 0), 0);
    const [paper, ink] = pageColors(it);
    $('#case-page').style.setProperty('--paper', paper);
    $('#case-page').style.setProperty('--ink', ink);
    $('#case-page').innerHTML = `<h2>${esc(it.title)}</h2><p>${esc(it.artist)}</p><small>${[it.year, it.tracks?.length && songs(it.tracks.length), total && fmt(total)].filter(Boolean).join('  ·  ')}</small>
      <ol>${(it.tracks || []).map((t) => `<li><span>${esc(t.title)}</span><i>${t.duration ? fmt(t.duration) : ''}</i></li>`).join('')}</ol>`;
    // The disc: its real picture if Jewl has one, else the cover, else silver. An empty tray while it's in the player.
    const d = it.disc || {}, scan = d.mode === 'auto' && d.hasScan, src = d.mode === 'silver' ? null : scan ? d.url : u;
    const disc = $('#case-disc'), art = $('#case-art');
    if (src) art.src = src; else art.removeAttribute('src');
    disc.classList.toggle('printed', !!src); disc.classList.toggle('scanned', !!scan);
    $('#case-print').textContent = it.title;
    $('#case-tray').classList.toggle('no-disc', here);
    $('#case-note').textContent = here ? 'This CD is in the player.' : a ? '' : 'Put this CD in your drive to play it.';
    $('#case-cd').classList.toggle('hidden', !here);
    $('#case-lib').classList.toggle('hidden', !a);
    $('#case-lib').className = `${here ? 'ghost-btn' : 'primary-btn'}${a ? '' : ' hidden'}`;
  }
  function openCase(id) {
    const it = items.find((i) => i.id === id);
    if (!it) return;
    hidePeek();
    openId = id;
    fillCase(it);
    modal.classList.remove('hidden');
    jewel.classList.remove('open');
    // Show the closed case for a moment, then swing the lid open.
    setTimeout(() => { if (openId === id) jewel.classList.add('open'); }, 260);
    $('#case-close').focus({ preventScroll: true });
  }
  function closeCase() {
    if (!openId) return false;
    const id = openId;
    openId = null;
    modal.classList.add('hidden');
    rows.querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true });
    hidePeek();
    return true;
  }
  $('#case-close').onclick = closeCase;
  modal.addEventListener('mousedown', (e) => { if (e.target === modal) closeCase(); });
  jewel.addEventListener('click', (e) => { if (!e.target.closest('.case-page')) jewel.classList.toggle('open'); });
  $('#case-cd').onclick = playDisc;
  $('#case-lib').onclick = () => { const a = libraryAlbum(items.find((i) => i.id === openId)); closeCase(); if (a) playAlbum(a.id); };
  $('#case-more').onclick = (e) => { const it = items.find((i) => i.id === openId), r = e.currentTarget.getBoundingClientRect(); if (it) itemMenu(it, r.left, r.bottom + 6); };

  // Right-click the cover or the disc in the open case to change it.
  $('#case-front').addEventListener('contextmenu', (e) => {
    const it = items.find((i) => i.id === openId);
    if (!it) return;
    e.preventDefault();
    showMenu(e.clientX, e.clientY, [{ icon: I.album, label: 'Change cover…', fn: () => changeCover(it) }]);
  });
  $('#case-tray').addEventListener('contextmenu', (e) => {
    const it = items.find((i) => i.id === openId);
    if (!it) return;
    e.preventDefault();
    discMenu(it, e.clientX, e.clientY);
  });

  // ---------- the disc picture ----------
  function discMenu(it, x, y) {
    const d = it.disc || {}, now = d.mode === 'silver' ? 'silver' : d.mode === 'cover' || !d.hasScan ? 'cover' : 'scan';
    const set = (mode) => api.shelfFaceMode(it.id, mode);
    showMenu(x, y, [
      d.hasScan && { icon: now === 'scan' ? I.check : I.disc, label: d.own ? 'My picture' : 'The real disc', fn: () => set('auto') },
      { icon: now === 'cover' ? I.check : I.album, label: 'Album cover', fn: () => set(d.hasScan ? 'cover' : 'auto') },
      { icon: now === 'silver' ? I.check : I.disc, label: 'Plain silver', fn: () => set('silver') },
      '-',
      !d.hasScan && { icon: I.sparkle, label: 'Look for the real disc online', fn: () => findDisc(it) },
      { icon: I.folder, label: 'Use my own picture…', fn: () => cd.lineUp('file', (b) => api.shelfSaveFace(it.id, b)) },
      { icon: I.plus, label: 'Paste a picture', fn: () => cd.lineUp('clipboard', (b) => api.shelfSaveFace(it.id, b)) },
      d.hasScan && d.own && { icon: I.trash, label: 'Remove my picture', fn: () => api.shelfRemoveFace(it.id) },
    ].filter(Boolean));
  }
  async function findDisc(it) {
    toast('Looking for a picture of this disc…');
    const r = await api.shelfFindFace(it.id);
    toast(r.found ? 'Found it' : r.error ? 'Couldn’t reach the picture archive. Try again later.' : r.unknown ? 'Couldn’t find this album online' : 'Nobody has added a picture of this disc yet');
  }

  // ---------- the cover ----------
  const coverBox = $('#shcover-modal'), coverList = $('#shc-results');
  let coverFor = null, coverHits = [];
  function changeCover(it) {
    coverFor = it.id;
    $('#shc-query').value = `${it.artist || ''} ${it.title}`.trim();
    $('#shc-reset').classList.toggle('hidden', !it.coverOwn);
    coverBox.classList.remove('hidden');
    $('#shc-query').focus();
    searchCover();
  }
  function closeCover() { const open = !coverBox.classList.contains('hidden'); coverBox.classList.add('hidden'); coverFor = null; return open; }
  async function searchCover() {
    const q = $('#shc-query').value.trim();
    if (!q) return;
    coverList.innerHTML = '<div class="hint">Searching…</div>';
    const r = await api.shelfCoverSearch(q);
    coverHits = Array.isArray(r) ? r : [];
    coverList.innerHTML = r?.error ? '<div class="hint">Couldn’t search. Check your internet connection and try again.</div>'
      : coverHits.map((h, i) => `<div class="cr" data-i="${i}" title="${esc(h.title)} — ${esc(h.artist)}"><img src="${esc(h.thumb)}" alt=""><div class="ct">${esc(h.title)}</div><div class="ca">${esc(h.artist)}${h.year ? ` · ${h.year}` : ''}</div></div>`).join('')
        || '<div class="hint">No covers found. Try different words.</div>';
  }
  async function applyCover(how) {
    const id = coverFor;
    if (!id) return;
    const r = await api.shelfSetCover(id, how);
    if (!r) return;
    if (r.error) { toast(r.error); return; }
    closeCover();
    toast('Cover changed');
  }
  coverList.addEventListener('click', (e) => { const el = e.target.closest('.cr'); if (el) { el.classList.add('sel'); applyCover({ url: coverHits[+el.dataset.i].url }); } });
  $('#shc-query').addEventListener('keydown', (e) => { if (e.key === 'Enter') searchCover(); });
  $('#shc-search').onclick = searchCover;
  $('#shc-file').onclick = () => applyCover({ from: 'file' });
  $('#shc-paste').onclick = () => applyCover({ from: 'clipboard' });
  $('#shc-reset').onclick = async () => { const id = coverFor; closeCover(); await api.shelfResetCover(id); toast('Back to the original cover'); };
  $('#shc-cancel').onclick = closeCover;
  coverBox.addEventListener('mousedown', (e) => { if (e.target === coverBox) closeCover(); });

  // ---------- adding CDs ----------
  const add = $('#shelf-modal'), libList = $('#sa-list'), found = $('#sa-found');
  let pane = 'library', picked = new Set(), results = [], searchNo = 0;
  function openAdd(p = pane) {
    picked = new Set();
    add.classList.remove('hidden');
    $('#sa-filter').value = '';
    setPane(state.albums.length ? p : 'search');
  }
  function closeAdd() { const open = !add.classList.contains('hidden'); add.classList.add('hidden'); return open; }
  function setPane(p) {
    pane = p;
    document.querySelectorAll('#sa-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.pane === p));
    $('#sa-library').classList.toggle('hidden', p !== 'library');
    $('#sa-search').classList.toggle('hidden', p !== 'search');
    if (p === 'library') { renderPick(); $('#sa-filter').focus(); } else { $('#sa-query').focus(); $('#sa-query').select(); }
    renderFoot();
  }
  function renderPick() {
    const words = $('#sa-filter').value.toLowerCase().split(/\s+/).filter(Boolean), noMp3 = $('#sa-lossless').checked;
    const list = state.albums.filter((a) => (!noMp3 || a.lossless || picked.has(a.id)) && words.every((w) => `${a.title} ${a.artist}`.toLowerCase().includes(w)))
      .sort((a, b) => sortKey(a.artist).localeCompare(sortKey(b.artist)) || (a.year || 0) - (b.year || 0));
    libList.innerHTML = list.map((a) => {
      const on = !!forAlbum(a), u = coverUrl(a, 96);
      return `<label class="sa-row${on ? ' on' : ''}">${u ? `<img src="${u}" loading="lazy" alt="">` : `<span class="noart">${I.note}</span>`}
        <span class="ti"><span class="tt">${esc(a.title)}</span><span class="ta">${esc(a.artist)}${a.year ? ` · ${a.year}` : ''}</span></span>
        ${on ? '<em>On the shelf</em>' : `<input type="checkbox" data-id="${a.id}" ${picked.has(a.id) ? 'checked' : ''}>`}</label>`;
    }).join('') || '<div class="empty">No albums match.</div>';
  }
  function renderFoot() {
    const b = $('#sa-add');
    b.classList.toggle('hidden', pane !== 'library');
    b.disabled = !picked.size;
    b.textContent = picked.size ? `Add ${picked.size} CD${picked.size === 1 ? '' : 's'}` : 'Add CDs';
  }
  libList.addEventListener('change', (e) => { const id = e.target.dataset.id; if (!id) return; if (e.target.checked) picked.add(id); else picked.delete(id); renderFoot(); });
  $('#sa-filter').oninput = renderPick;
  $('#sa-lossless').onchange = renderPick;
  $('#sa-add').onclick = async () => {
    const b = $('#sa-add');
    b.disabled = true; b.textContent = 'Adding…';
    const n = await api.shelfAddAlbums([...picked]);
    closeAdd();
    toast(`Put ${n} CD${n === 1 ? '' : 's'} on the shelf`);
  };
  async function search() {
    const q = $('#sa-query').value.trim(), me = ++searchNo;
    if (!q) return;
    found.innerHTML = '<div class="empty">Searching…</div>';
    const r = await api.shelfSearch(q);
    if (me !== searchNo) return;
    results = Array.isArray(r) ? r : [];
    found.innerHTML = r?.error ? '<div class="empty">Couldn’t reach the search. Check your internet connection and try again.</div>'
      : results.map((f, i) => {
        const on = items.some((x) => strip(x.title) === strip(f.title) && sameArtist(x.artist, f.artist));
        return `<div class="sa-row${on ? ' on' : ''}">${f.thumb ? `<img src="${esc(f.thumb)}" loading="lazy" alt="">` : `<span class="noart">${I.disc}</span>`}
          <span class="ti"><span class="tt">${esc(f.title)}</span><span class="ta">${esc([f.artist, f.year, f.songs && songs(f.songs)].filter(Boolean).join(' · '))}</span></span>
          ${on ? '<em>On the shelf</em>' : `<button class="ghost-btn small" data-i="${i}">Add</button>`}</div>`;
      }).join('') || '<div class="empty">Nothing found. Check the spelling, or add it by hand.</div>';
  }
  $('#sa-query').addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
  $('#sa-go').onclick = search;
  found.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    b.disabled = true; b.textContent = 'Adding…';
    const r = await api.shelfAddFound(results[+b.dataset.i]);
    if (r?.error) { b.disabled = false; b.textContent = 'Add'; toast('Couldn’t add that one'); return; }
    if (b.isConnected) b.outerHTML = '<em>On the shelf</em>';
    // Ready for the next CD in the pile.
    if (document.activeElement === document.body || document.activeElement === b) { $('#sa-query').focus(); $('#sa-query').select(); }
  });
  $('#sa-hand').onclick = async () => {
    const title = await promptText('Album title', /^[\d\s-]+$/.test($('#sa-query').value) ? '' : $('#sa-query').value.trim());
    if (!title) return;
    const artist = await promptText('Artist');
    if (artist == null) return;
    const r = await api.shelfAddFound({ title, artist });
    toast(r?.error ? 'Couldn’t add that one' : `Put “${title}” on the shelf`);
  };
  document.querySelectorAll('#sa-tabs button').forEach((b) => { b.onclick = () => setPane(b.dataset.pane); });
  $('#sa-close').onclick = closeAdd;
  add.addEventListener('mousedown', (e) => { if (e.target === add) closeAdd(); });
  $('#shelf-add').onclick = () => openAdd();
  $('#shelf-empty-lib').onclick = () => openAdd('library');
  $('#shelf-empty-search').onclick = () => openAdd('search');

  // ---------- the CD in the drive ----------
  const link = $('#cd-shelf');
  function onDisc() {
    const d = cd.disc(), it = forDisc(d);
    if (it && !it.discId) { it.discId = d.id; api.shelfLinkDisc(it.id, d.id); } // recognised by name: remember the disc itself
    link.classList.toggle('hidden', !d || (!it && !d.meta?.title));
    link.textContent = it ? 'On your shelf' : 'Add to shelf';
    render();
    const open = openId && items.find((i) => i.id === openId);
    if (open) fillCase(open);
  }
  link.onclick = async () => {
    const it = forDisc(cd.disc());
    if (it) { show(it.id); return; }
    const r = await api.shelfAddDisc();
    if (r) toast(r.added ? 'Put it on your shelf' : 'It’s already on your shelf');
  };
  let show = () => {};

  // ---------- settings and news ----------
  $('#shelf-sort').onchange = (e) => { sort = e.target.value; api.setSetting('shelfSort', sort); render(); };
  $('#shelf-letters').onchange = (e) => { letters = e.target.checked; api.setSetting('shelfLetters', letters); render(); };
  document.querySelectorAll('#shelf-layout button').forEach((b) => { b.onclick = () => { layout = b.dataset.layout; api.setSetting('shelfLayout', layout); render(); }; });
  function onList(l) { items = l; onDisc(); }

  return {
    render, onDisc,
    close: () => closeCover() || closeAdd() || closeCase(),
    forAlbum,
    onShow(fn) { show = fn; },
    openCase,
    async toggleAlbum(a) {
      const it = forAlbum(a);
      if (it) return remove(it);
      await api.shelfAddAlbums([a.id]);
      toast(`Put “${a.title}” on the CD shelf`);
    },
    async boot() {
      api.onShelfChanged(onList);
      api.onShelfAdded((a) => toast(a.unknown ? 'Put this CD on your shelf. Rename it there: right-click it on the shelf.' : `Put “${a.title}” on your shelf (${a.count} CD${a.count === 1 ? '' : 's'})`));
      [layout, sort, letters] = await Promise.all([api.getSetting('shelfLayout', 'spines'), api.getSetting('shelfSort', 'artist'), api.getSetting('shelfLetters', true)]);
      if (!['spines', 'covers'].includes(layout)) layout = 'spines';
      if (!['artist', 'title', 'year', 'added', 'color'].includes(sort)) sort = 'artist';
      onList(await api.shelfList());
    },
  };
}
