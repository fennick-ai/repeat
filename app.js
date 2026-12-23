(function () {
  const $ = (s, e) => (e || document).querySelector(s), $$ = (s, e) => [...(e || document).querySelectorAll(s)];
  const WG = window.WG, MO = window.MO, RD = window.RD, TL = window.TL;
  const cv = $('#cv'), ctx = cv.getContext('2d'), stage = $('#stage'), left = $('#left'), right = $('#right'), hud = $('#hud');
  let W = 0, H = 0, dpr = 1;
  const S = {
    tab: 'studio', view: { s: 150, ox: 0, oy: 0 }, pat: { gid: 'p4m', lat: { r: 1.35, ang: 75 }, strokes: [] },
    tool: 'brush', pal: 'morris', col: '#c0392b', bw: 5, stamp: 'comma', stampScale: 1, fillMode: false,
    show: { mirrors: false, rot: false, glides: false, cell: false }, tile: null, tileKey: '', bg: '#f4ecd8', undo: [],
    sound: true, hist: [],
  };
  const orbSpan = (g) => `<span>${g.orb}</span>`;
  // ---------------- sound
  let AC = null;
  function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } return AC; }
  const PENT = [0, 2, 4, 7, 9];
  function pluck(deg, vol, dur) {
    if (!S.sound) return; const a = audio(); if (!a) return; if (a.state === 'suspended') a.resume();
    const f = 220 * Math.pow(2, (PENT[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5)) / 12), t = a.currentTime, o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.001; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.9));
    o.connect(g); o2.connect(g); g.connect(a.destination); o.start(t); o2.start(t); o.stop(t + (dur || 0.9) + 0.05); o2.stop(t + (dur || 0.9) + 0.05);
  }
  function chord(good) { [0, 2, 4].forEach((d, i) => setTimeout(() => pluck(good ? d + 5 : 10 - d, 0.1, 1.1), i * 90)); }
  $('#mute').onclick = () => { S.sound = !S.sound; $('#mute').classList.toggle('off', !S.sound); };
  // ---------------- layout
  function resize() {
    const r = stage.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = Math.max(100, r.width); H = Math.max(100, r.height);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; S.tileKey = ''; draw();
  }
  window.addEventListener('resize', resize);
  function toast(t, ms) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms || 2200); }
  // ---------------- core drawing
  function tileFor(pat, s) {
    const k = pat.gid + JSON.stringify(pat.lat) + s.toFixed(2) + ':' + (pat.ver || 0) + ':' + pat.strokes.length + ':' + dpr;
    if (S.tileCache && S.tileCache.k === k && S.tileCache.pat === pat) return S.tileCache.t;
    const t = RD.makeTile(pat, s, dpr); S.tileCache = { k, t, pat }; return t;
  }
  function centreView(pat) {
    const g = RD.geometry(pat, S.view.s); S.view.ox = W / 2 - (g.a[0] + g.b[0]) / 2; S.view.oy = H / 2 - (g.a[1] + g.b[1]) / 2;
  }
  function draw() {
    if (!W) return; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = S.bg; ctx.fillRect(0, 0, W, H);
    if (S.tab === 'studio') drawStudio(); else if (S.tab === 'id') drawId(); else if (S.tab === 'frieze') drawFrieze();
  }
  function drawStudio() {
    const v = S.view, pat = S.pat, t = tileFor(pat, v.s); RD.paint(ctx, W, H, pat, v.s, v.ox, v.oy, 0, dpr, t);
    if (S.show.cell) { const g = t.g; ctx.save(); ctx.translate(v.ox, v.oy); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(g.a[0], g.a[1]); ctx.lineTo(g.a[0] + g.b[0], g.a[1] + g.b[1]); ctx.lineTo(g.b[0], g.b[1]); ctx.closePath(); ctx.stroke(); ctx.restore(); }
    RD.overlay(ctx, W, H, pat, v.s, v.ox, v.oy, 0, S.show);
    if (pat.tile && pat.tile.handles) { ctx.save(); for (const h of pat.tile.handles) { const x = v.ox + h.cart[0] * v.s, y = v.oy + h.cart[1] * v.s; ctx.beginPath(); ctx.arc(x, y, h === S.hh ? 9 : 7, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#2a2118'; ctx.lineWidth = 2; ctx.stroke(); } ctx.restore(); }
  }
  function save() { return JSON.stringify({ g: S.pat.gid, l: S.pat.lat, s: S.pat.strokes }); }
  // ---------------- group picker (with thumbnails)
  const thumbs = {};
  function thumb(gid, size) {
    const key = gid + size; if (thumbs[key]) return thumbs[key];
    const c = document.createElement('canvas'); c.width = c.height = size * 2; const x = c.getContext('2d'); x.scale(2, 2);
    const g = WG.byId[gid], lat = { r: g.lat === 'rect' ? 1.25 : 1.1, ang: 78 };
    const cs = MO.STAMPS.comma(['#c0392b']); const B = WG.basis(gid, lat);
    const pat = { gid, lat, strokes: [] };
    const st = MO.STAMPS.comma(['#b5382a']).concat([{ cart: MO.blob(MO.rng(5), 0.0, 0.0, 0.03, 5), col: '#f4ecd8', fill: true }]);
    const cx = 0.28, cy = 0.2; // cartesian offset
    for (const s of st) { pat.strokes.push({ pts: s.cart.map(p => RD.frac(pat, p[0] * 0.9 + cx, p[1] * 0.9 + cy)), col: s.col, fill: s.fill, w: s.w }); }
    x.fillStyle = '#f4ecd8'; x.fillRect(0, 0, size, size);
    const s = size / 2.2; const gg = RD.geometry(pat, s); RD.paint(x, size, size, pat, s, size / 2 - (gg.a[0] + gg.b[0]) / 2, size / 2 - (gg.a[1] + gg.b[1]) / 2, 0, 2);
    return thumbs[key] = c;
  }
  function groupButtons(onPick, opts) {
    opts = opts || {}; const wrap = document.createElement('div'); const groups = [['Oblique', ['p1', 'p2']], ['Rectangular', ['pm', 'pg', 'cm', 'pmm', 'pmg', 'pgg', 'cmm']], ['Square', ['p4', 'p4m', 'p4g']], ['Hexagonal', ['p3', 'p3m1', 'p31m', 'p6', 'p6m']]];
    for (const [name, ids] of groups) {
      wrap.insertAdjacentHTML('beforeend', `<div class="small" style="margin:8px 0 3px;letter-spacing:.1em;text-transform:uppercase">${name}</div>`); const grid = document.createElement('div'); grid.className = 'gl'; wrap.appendChild(grid);
      for (const id of ids) { const g = WG.byId[id], b = document.createElement('button'); b.className = 'gb'; b.dataset.g = id; b.innerHTML = `<b>${opts.names === false ? '?' : id}</b>${opts.names === false ? '' : orbSpan(g)}`;
        const t = opts.names === false ? null : thumb(id, 36); b.title = g.note; if (t) { const c = document.createElement('canvas'); c.width = c.height = 72; c.getContext('2d').drawImage(t, 0, 0); b.prepend(c); const d = document.createElement('div'); d.append(...[...b.childNodes].slice(1)); b.append(d); }
        b.onclick = () => onPick(id); grid.appendChild(b); }
    }
    return wrap;
  }
  // ---------------- STUDIO
  function setGroup(gid, silent) {
    const old = WG.byId[S.pat.gid].lat, g = WG.byId[gid]; S.pat.gid = gid;
    if (g.lat !== old) { if (g.lat === 'rect' && S.pat.lat.r < 1.05) S.pat.lat.r = 1.35; }
    if (S.pat.tile) { S.pat.tile.hand = {}; rebuildTile(); setTimeout(wobble, 0); } S.pat.ver = (S.pat.ver || 0) + 1; S.tileCache = null; if (!silent) { pluck(WG.GROUPS.indexOf(g) % 9, 0.12); } centreView(S.pat); refreshStudio(); draw();
  }
  function studioInit() {
    left.innerHTML = '<h2>Symmetry group</h2>'; left.appendChild(groupButtons(setGroup));
    right.innerHTML = '';
    const info = document.createElement('div'); info.id = 'ginfo'; right.appendChild(info);
    right.insertAdjacentHTML('beforeend', `
     <h2>Draw</h2>
     <div class="row" id="tools"><button class="tog on" data-tool="brush">Brush</button><button class="tog" data-tool="shape">Fill shape</button><button class="tog" data-tool="stamp">Stamp</button><button class="tog" data-tool="pan">Pan</button></div>
     <div class="row" id="stamps" style="display:none"></div>
     <div class="row" id="swatches"></div>
     <div class="row"><select id="palsel" class="tog"><option>morris</option><option>delft</option><option>bauhaus</option><option>mono</option><option>sunset</option></select><input type="color" id="colp" value="#c0392b" style="width:34px;height:26px;border:0;background:none"></div>
     <div class="slider"><label>Brush<span id="bwv">5</span></label><input id="bw" type="range" min="1" max="20" value="5"></div>
     <div class="slider" id="latr"><label>Cell shape<span id="rv"></span></label><input id="lr" type="range" min="70" max="200" value="135"></div>
     <div class="slider" id="lata"><label>Cell angle<span id="av"></span></label><input id="la" type="range" min="50" max="88" value="75"></div>
     <div class="slider"><label>Zoom<span id="zv"></span></label><input id="zm" type="range" min="60" max="320" value="150"></div>
     <h2>Escher tile</h2>
     <div class="row"><button class="tog" id="tmode">Tile mode</button></div>
     <div id="tpanel" style="display:none"><p class="small">The tile is the fundamental domain of the group. Drag the white handles to bend its edges: paired edges move together, so it always tiles. Then draw inside it.</p><div class="row" id="tpre"></div><div class="row"><button class="btn" id="twob">Wobble</button><button class="btn" id="treset">Flat</button><button class="tog on" id="tout">Outline</button></div></div>
     <h2>Two colours</h2>
     <div class="row"><select id="revsel" class="tog" style="max-width:100%"></select></div>
     <p class="small" id="revnote"></p>
     <h2>Show the symmetry</h2>
     <div class="row"><button class="tog" data-sh="rot">Rotation centres</button><button class="tog" data-sh="mirrors"><i class="leg"></i>Mirrors</button><button class="tog" data-sh="glides"><i class="leg g"></i>Glides</button><button class="tog" data-sh="cell">Cell</button></div>
     <h2>Canvas</h2>
     <div class="row"><button class="btn" id="undo">Undo</button><button class="btn" id="clear">Clear</button><button class="btn" id="seed">Random motif</button><button class="btn" id="png">Save PNG</button><button class="btn" id="link">Copy link</button></div>
     <p class="small">Draw anywhere. Every stroke is copied by every symmetry of the group, live. Try switching groups: your drawing re-tiles instantly.</p>`);
    const sw = $('#swatches'); const mkSw = () => { sw.innerHTML = ''; MO.PALETTES[S.pal].forEach(c => { const b = document.createElement('button'); b.className = 'sw' + (c === S.col ? ' on' : ''); b.style.background = c; b.onclick = () => { S.col = c; $('#colp').value = c; mkSw(); }; sw.appendChild(b); }); };
    mkSw(); $('#palsel').value = S.pal; $('#palsel').onchange = (e) => { S.pal = e.target.value; S.col = MO.PALETTES[S.pal][0]; $('#colp').value = S.col; mkSw(); if (S.pat.tile) { S.pat.tile.cols = tileCols(); bump(); } };
    $('#colp').oninput = (e) => { S.col = e.target.value; };
    $$('#tools button').forEach(b => b.onclick = () => { S.tool = b.dataset.tool; $$('#tools button').forEach(x => x.classList.toggle('on', x === b)); $('#stamps').style.display = S.tool === 'stamp' ? 'flex' : 'none'; cv.style.cursor = S.tool === 'pan' ? 'grab' : 'crosshair'; });
    const st = $('#stamps'); Object.keys(MO.STAMPS).forEach(k => { const b = document.createElement('button'); b.className = 'tog' + (k === S.stamp ? ' on' : ''); b.textContent = k; b.onclick = () => { S.stamp = k; $$('#stamps button').forEach(x => x.classList.toggle('on', x === b)); }; st.appendChild(b); });
    $('#bw').oninput = (e) => { S.bw = +e.target.value; $('#bwv').textContent = S.bw; };
    $('#lr').oninput = (e) => { S.pat.lat.r = e.target.value / 100; rebuildTile(); bump(); }; $('#la').oninput = (e) => { S.pat.lat.ang = +e.target.value; rebuildTile(); bump(); };
    $('#zm').oninput = (e) => { const f = e.target.value / S.view.s; S.view.s = +e.target.value; S.view.ox = W / 2 - (W / 2 - S.view.ox) * f; S.view.oy = H / 2 - (H / 2 - S.view.oy) * f; draw(); updSl(); };
    $$('[data-sh]').forEach(b => b.onclick = () => { const k = b.dataset.sh; S.show[k] = !S.show[k]; b.classList.toggle('on', S.show[k]); draw(); });
    $('#undo').onclick = () => { S.pat.strokes.pop(); bump(); }; $('#clear').onclick = () => { S.pat.strokes = []; bump(); };
    $('#seed').onclick = () => { addMotif(Math.floor(Math.random() * 1e9)); };
    $('#png').onclick = () => { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'repeat-' + S.pat.gid + '.png'; a.click(); };
    $('#link').onclick = () => { const h = '#' + btoa(unescape(encodeURIComponent(compact()))); history.replaceState(null, '', h); navigator.clipboard && navigator.clipboard.writeText(location.href).then(() => toast('Link copied'), () => toast('Link is in the address bar')); };
    $('#revsel').onchange = (e) => { S.pat.rev = +e.target.value || 0; bump(); if (S.pat.rev) pluck(6, 0.12); };
    $('#tmode').onclick = () => { if (S.pat.tile) { S.pat.tile = null; } else { S.pat.tile = { preset: 0, hand: {}, edge: '#2a2118', ew: 2, clip: true }; setTimeout(wobble, 0); } $('#tmode').classList.toggle('on', !!S.pat.tile); $('#tpanel').style.display = S.pat.tile ? '' : 'none'; rebuildTile(); bump(); if (S.pat.tile) toast('Drag the white handles to reshape the tile'); };
    $('#twob').onclick = () => wobble();
    $('#treset').onclick = () => { if (S.pat.tile) { S.pat.tile.hand = {}; rebuildTile(); bump(); } };
    $('#tout').onclick = (e) => { const t = S.pat.tile; if (!t) return; t.edge = t.edge ? null : '#2a2118'; e.target.classList.toggle('on', !!t.edge); bump(); };
    const tp = $('#tpre'); for (let i = 0; i < 4; i++) { const b = document.createElement('button'); b.className = 'tog'; b.textContent = 'Shape ' + (i + 1); b.onclick = () => { if (!S.pat.tile) return; S.pat.tile.preset = i; wobble(); }; tp.appendChild(b); }
    refreshStudio();
  }
  function wobble() {
    const t = S.pat.tile; if (!t) return; t.hand = {}; let b = TL.build(S.pat.gid, S.pat.lat, t); const r = () => Math.random() - 0.5;
    for (const h of b.handles) (t.hand[h.edge] = t.hand[h.edge] || [])[h.k] = [r() * 0.12, r() * 0.5];
    rebuildTile(); bump(); pluck(Math.floor(Math.random() * 9), 0.12);
  }
  function tileCols() { const P = MO.PALETTES[S.pal], n = WG.ops(S.pat.gid).length; return Array.from({ length: n }, (_, i) => P[i % P.length]); }
  function rebuildTile() {
    const t = S.pat.tile; if (!t) return;
    try { const b = TL.build(S.pat.gid, S.pat.lat, t); t.poly = b.poly; t.handles = b.handles; t.cols = tileCols(); } catch (e) { console.error(e); S.pat.tile = null; toast('Tile failed for this setting'); }
  }
  function compact() { return JSON.stringify({ g: S.pat.gid, l: S.pat.lat, s: S.pat.strokes.map(st => ({ p: st.pts.map(p => [Math.round(p[0] * 500) / 500, Math.round(p[1] * 500) / 500]), c: st.col, w: st.w, f: st.fill ? 1 : 0 })) }); }
  function loadCompact(txt) { try { const o = JSON.parse(decodeURIComponent(escape(atob(txt)))); if (!WG.byId[o.g]) return false; S.pat = { gid: o.g, lat: o.l, strokes: o.s.map(s => ({ pts: s.p, col: s.c, w: s.w, fill: !!s.f })), ver: 1 }; return true; } catch (e) { return false; } }
  function bump() { if (S.pat.tile && !S.pat.tile.poly) rebuildTile(); S.pat.ver = (S.pat.ver || 0) + 1; S.tileCache = null; updSl(); draw(); }
  function updSl() {
    const g = WG.byId[S.pat.gid]; if (!$('#latr')) return;
    $('#latr').style.display = g.lat === 'rect' || g.lat === 'oblique' ? '' : 'none'; $('#lata').style.display = g.lat === 'oblique' ? '' : 'none';
    $('#lr').value = S.pat.lat.r * 100; $('#rv').textContent = S.pat.lat.r.toFixed(2); $('#la').value = S.pat.lat.ang; $('#av').textContent = S.pat.lat.ang + '°'; $('#zm').value = S.view.s; $('#zv').textContent = Math.round(S.view.s);
  }
  function refreshRev() {
    const sel = $('#revsel'); if (!sel) return; const v = WG.variants(S.pat.gid); S.pat.rev = 0;
    sel.innerHTML = '<option value="0">Off: one colour scheme</option>' + v.map((x, i) => `<option value="${i + 1}">${x.label}</option>`).join('');
    sel.disabled = !v.length; $('#revnote').textContent = v.length ? 'Colour-reversing symmetry: some symmetries also swap each colour for its opposite. It turns 17 groups into dozens of two-colour ones.' : 'This group has no colour-reversing variant (without enlarging the cell).';
  }
  function refreshStudio() {
    refreshRev(); const g = WG.byId[S.pat.gid]; $$('#left .gb').forEach(b => b.classList.toggle('on', b.dataset.g === g.id));
    const an = WG.analyse(g.id, S.pat.lat, 1); const orders = [...new Set(an.rot.map(r => r.order))].sort(); const per = WG.ops(g.id).length / (g.id === 'cm' || g.id === 'cmm' ? 2 : 1);
    const latName = { oblique: 'oblique', rect: 'rectangular', square: 'square', hex: 'hexagonal' }[g.lat];
    $('#ginfo').innerHTML = `<h3>${g.id} <span class="small" style="font-family:monospace">orbifold ${g.orb}</span></h3><p class="small" style="margin:2px 0 4px">${latName} lattice · ${per} copies of the motif per cell${orders.length ? ' · rotation: ' + orders.join(', ') + '-fold' : ''}</p><p style="margin:4px 0;font-size:13.5px">${g.note}</p>`;
    hud.innerHTML = `<b>${g.id}</b><i>${g.orb}</i>`; updSl();
  }
  function addMotif(seed) {
    const m = MO.randomMotif(seed, S.pal, 0.2), B = WG.basis(S.pat.gid, S.pat.lat), u = 0.3 + Math.random() * 0.4, v = 0.3 + Math.random() * 0.4, cx = B.a[0] * u + B.b[0] * v, cy = B.a[1] * u + B.b[1] * v;
    for (const s of m) S.pat.strokes.push({ pts: s.cart.map(p => RD.frac(S.pat, p[0] + cx, p[1] + cy)), col: s.col, fill: s.fill, w: s.w });
    bump(); pluck(3, 0.14);
  }
  // pointer handling
  let cur = null, panning = null;
  const evpos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const toFrac = (x, y) => RD.frac(S.pat, (x - S.view.ox) / S.view.s, (y - S.view.oy) / S.view.s);
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId); const [x, y] = evpos(e);
    if (S.tab === 'id') return idDown(e, x, y);
    if (S.tab === 'frieze') return friezeDown(e, x, y);
    if (S.tab !== 'studio') return;
    if (S.pat.tile && S.pat.tile.handles) { const hh = S.pat.tile.handles.find(h => Math.hypot(S.view.ox + h.cart[0] * S.view.s - x, S.view.oy + h.cart[1] * S.view.s - y) < 14); if (hh) { S.hdrag = hh; return; } }
    if (S.tool === 'pan' || e.button === 1 || e.button === 2) { panning = { x, y, ox: S.view.ox, oy: S.view.oy }; cv.style.cursor = 'grabbing'; return; }
    if (S.tool === 'stamp') { const m = MO.STAMPS[S.stamp]([S.col, MO.PALETTES[S.pal][1]]), sc = S.bw / 5, c = Math.cos(0), pc = [(x - S.view.ox) / S.view.s, (y - S.view.oy) / S.view.s];
      for (const s of m) S.pat.strokes.push({ pts: s.cart.map(p => RD.frac(S.pat, pc[0] + p[0] * sc, pc[1] + p[1] * sc)), col: s.col, fill: s.fill, w: s.w }); bump(); pluck(Math.floor(x / W * 8), 0.14); return; }
    const st = { pts: [toFrac(x, y)], col: S.col, w: S.bw, fill: S.tool === 'shape' }; S.pat.strokes.push(st); cur = { st, last: [x, y] }; bump();
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = evpos(e);
    if (S.tab === 'id') return idMove(e, x, y);
    if (S.tab === 'frieze') return friezeMove(e, x, y);
    if (S.hdrag) { const h = S.hdrag, c = [(x - S.view.ox) / S.view.s, (y - S.view.oy) / S.view.s], d = [c[0] - h.str[0], c[1] - h.str[1]], t = S.pat.tile; (t.hand[h.edge] = t.hand[h.edge] || [])[h.k] = [(d[0] * h.u[0] + d[1] * h.u[1]) / h.L, (d[0] * h.n[0] + d[1] * h.n[1]) / h.L]; const keep = h.edge + ':' + h.k; rebuildTile(); S.hdrag = t.handles.find(q => q.edge + ':' + q.k === keep); S.hh = S.hdrag; S.pat.ver++; S.tileCache = null; draw(); return; }
    if (S.pat.tile && S.pat.tile.handles && !cur) { const hh = S.pat.tile.handles.find(h => Math.hypot(S.view.ox + h.cart[0] * S.view.s - x, S.view.oy + h.cart[1] * S.view.s - y) < 14); if (hh !== S.hh) { S.hh = hh; draw(); } cv.style.cursor = hh ? 'move' : (S.tool === 'pan' ? 'grab' : 'crosshair'); }
    if (panning) { S.view.ox = panning.ox + x - panning.x; S.view.oy = panning.oy + y - panning.y; draw(); return; }
    if (!cur) return; if (Math.hypot(x - cur.last[0], y - cur.last[1]) < 3) return; cur.last = [x, y]; cur.st.pts.push(toFrac(x, y)); if (!cur.raf) cur.raf = requestAnimationFrame(() => { cur.raf = 0; S.pat.ver++; S.tileCache = null; draw(); });
  });
  const up = (e) => { if (S.tab === 'id') return idUp(e); if (S.tab === 'frieze') return friezeUp(e); if (S.hdrag) { S.hdrag = null; pluck(4, 0.08, 0.4); bump(); return; } if (panning) { panning = null; cv.style.cursor = S.tool === 'pan' ? 'grab' : 'crosshair'; } if (cur) { const [x, y] = evpos(e); if (cur.st.pts.length < 2) cur.st.pts.push(toFrac(x + 1, y + 1)); bump(); pluck(Math.floor(y / H * 7) , 0.12); cur = null; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', (e) => { if (S.tab !== 'studio' && S.tab !== 'id') return; e.preventDefault(); const [x, y] = evpos(e), f = Math.exp(-e.deltaY * 0.0012), ns = Math.max(60, Math.min(320, S.view.s * f)), k = ns / S.view.s; S.view.s = ns; S.view.ox = x - (x - S.view.ox) * k; S.view.oy = y - (y - S.view.oy) * k; if (S.tab === 'id') { ID.dirty = true; } updSl(); draw(); }, { passive: false });

  // ---------------- IDENTIFY
  const TREE = {
    q: 'What is the highest order of rotation?', help: 'Find a point where you could pin the pattern, spin it, and see the same picture again. A half-turn (180°) is order 2, a third-turn is order 3, and so on. Use the tracing paper!',
    opts: [
      { l: 'None: it only slides, flips or glides', n: {
        q: 'Are there mirror lines?', help: 'A mirror line is a line where the pattern is reflected onto itself, like a perfect fold.', opts: [
          { l: 'Yes', n: { q: 'Are there glide axes that are NOT mirror lines?', help: 'A glide is a reflection plus a slide along the line. Look for a line halfway between mirrors where the motif flips and shifts.', opts: [{ l: 'Yes', r: 'cm' }, { l: 'No', r: 'pm' }] } },
          { l: 'No', n: { q: 'Are there glide reflections?', help: 'Flip the motif over and slide it along a line: footprints, left then right.', opts: [{ l: 'Yes', r: 'pg' }, { l: 'No: only translations', r: 'p1' }] } }] } },
      { l: '2-fold (half turn)', n: {
        q: 'Are there mirror lines?', help: 'Fold lines. Remember they may run in one direction, or two.', opts: [
          { l: 'No', n: { q: 'Are there glide reflections?', help: 'Footprint-style flip and slide.', opts: [{ l: 'Yes', r: 'pgg' }, { l: 'No', r: 'p2' }] } },
          { l: 'Yes', n: { q: 'Are there mirrors in two perpendicular directions?', help: 'If all mirrors are parallel, answer No.', opts: [{ l: 'No: one direction only', r: 'pmg' }, { l: 'Yes', n: { q: 'Are there 2-fold centres that are NOT on a mirror line?', help: 'Hunt for a half-turn centre sitting in the middle of a tile, away from every mirror.', opts: [{ l: 'Yes', r: 'cmm' }, { l: 'No: every centre is on mirrors', r: 'pmm' }] } }] } }] } },
      { l: '3-fold', n: { q: 'Are there mirror lines?', help: 'Triangular and hexagonal patterns can hide mirrors.', opts: [{ l: 'No', r: 'p3' }, { l: 'Yes', n: { q: 'Do ALL the 3-fold centres lie on mirror lines?', help: 'Check each kind of 3-fold centre (there are three in every cell).', opts: [{ l: 'Yes', r: 'p3m1' }, { l: 'No: some are off the mirrors', r: 'p31m' }] } }] } },
      { l: '4-fold', n: { q: 'Are there mirror lines?', help: 'Square patterns only.', opts: [{ l: 'No', r: 'p4' }, { l: 'Yes', n: { q: 'Do the 4-fold centres lie on mirror lines?', help: 'In p4m, mirrors pass through every 4-fold centre. In p4g they miss them.', opts: [{ l: 'Yes', r: 'p4m' }, { l: 'No', r: 'p4g' }] } }] } },
      { l: '6-fold', n: { q: 'Are there mirror lines?', help: 'Hexagonal patterns.', opts: [{ l: 'No', r: 'p6' }, { l: 'Yes', r: 'p6m' }] } },
    ],
  };
  function leaves(n) { return n.r ? [n.r] : n.opts.flatMap(o => o.r ? [o.r] : leaves(o.n)); }
  window.TREE = TREE;
  const ID = { puzzles: [], idx: 0, score: 0, path: [], paper: null, sel: null, hints: { rot: false, mirrors: false, glides: false }, done: false, rotated: 0, dirty: true, diff: 2, results: [], best: +(localStorage.rpBest || 0) };
  function genPuzzle(seed, diff, gid) {
    const rand = MO.rng(seed * 7919 + 13); const g = WG.byId[gid]; const pals = ['morris', 'delft', 'bauhaus', 'sunset', 'mono'];
    const lat = g.lat === 'rect' ? { r: 1.2 + rand() * 0.5, ang: 90 } : g.lat === 'oblique' ? { r: 0.95 + rand() * 0.35, ang: 62 + rand() * 20 } : { r: 1, ang: 90 };
    const pat = { gid, lat, strokes: [] }; const B = WG.basis(gid, lat); const u = 0.2 + rand() * 0.6, v = 0.2 + rand() * 0.6, cx = B.a[0] * u + B.b[0] * v, cy = B.a[1] * u + B.b[1] * v;
    const m = MO.randomMotif(seed * 31 + 7, diff === 3 ? 'mono' : pals[Math.floor(rand() * 4)], 0.16 + rand() * 0.05);
    for (const s of m) pat.strokes.push({ pts: s.cart.map(p => RD.frac(pat, p[0] + cx, p[1] + cy)), col: s.col, fill: s.fill, w: s.w });
    return { pat, truth: gid, rot: diff >= 2 ? rand() * Math.PI * 2 : 0, s: 120 + rand() * 40 + (g.lat === 'hex' ? 15 : 0), off: [rand() * 100, rand() * 100], seed };
  }
  function newRound() {
    const seed = Math.floor(Math.random() * 1e6), ids = WG.GROUPS.map(g => g.id); const order = [];
    while (order.length < 10) { const a = ids.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } order.push(...a); }
    ID.puzzles = order.slice(0, 10).map((g, i) => genPuzzle(seed + i, ID.diff, g)); ID.idx = 0; ID.score = 0; ID.results = []; startPuzzle();
  }
  function startPuzzle() {
    ID.path = []; ID.sel = null; ID.done = false; ID.hints = { rot: false, mirrors: false, glides: false }; ID.paper = null; ID.dirty = true; ID.nh = 0; ID.rotated = 0; ID.match = false;
    const p = ID.puzzles[ID.idx]; ID.cur = p; S.view.s = p.s; centrePuzzle(); renderIdPanel(); draw();
  }
  function centrePuzzle() { const p = ID.cur, g = RD.geometry(p.pat, p.s); S.view.s = p.s; S.view.ox = W / 2 - (g.a[0] + g.b[0]) / 2 + p.off[0]; S.view.oy = H / 2 - (g.a[1] + g.b[1]) / 2 + p.off[1]; }
  function idCanvas() { // pattern bitmap (cached) at current view
    const k = ID.idx + ':' + S.view.s.toFixed(1) + ':' + Math.round(S.view.ox) + ',' + Math.round(S.view.oy) + ':' + W + 'x' + H;
    if (ID.cache && ID.cache.k === k) return ID.cache;
    const c = document.createElement('canvas'), pad = 0.5, cw = W * (1 + pad * 2), ch = H * (1 + pad * 2); c.width = cw * dpr; c.height = ch * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); x.fillStyle = S.bg; x.fillRect(0, 0, cw, ch);
    const p = ID.cur; RD.paint(x, cw, ch, p.pat, S.view.s, S.view.ox + W * pad, S.view.oy + H * pad, p.rot, dpr, ID.tile && ID.tile.k === p.seed + ':' + S.view.s.toFixed(2) ? ID.tile.t : (ID.tile = { k: p.seed + ':' + S.view.s.toFixed(2), t: RD.makeTile(p.pat, S.view.s, dpr) }).t);
    return ID.cache = { k, c, cw, ch, pad };
  }
  function drawId() {
    if (!ID.cur) return; const p = ID.cur, B = idCanvas();
    // The rotation of the whole pattern is about screen centre; the cached canvas was painted with the same rot about its own centre -> aligned
    ctx.drawImage(B.c, -W * B.pad, -H * B.pad, B.cw, B.ch);
    if (ID.done || ID.nh) { const hh = ID.done ? { rot: true, mirrors: true, glides: true } : ID.hints; RD.overlay(ctx, W, H, p.pat, S.view.s, S.view.ox, S.view.oy, p.rot, hh); }
    if (ID.paper) drawPaper(ctx, 1);
    if (ID.paper) { ctx.save(); ctx.strokeStyle = ID.match ? '#3fbf5a' : 'rgba(30,90,200,.7)'; ctx.lineWidth = ID.match ? 6 : 3; ctx.strokeRect(1.5, 1.5, W - 3, H - 3); ctx.restore(); }
  }
  function drawPaper(c, alpha, o) {
    const P = ID.paper, B = idCanvas(); c.save(); c.globalAlpha = alpha * 0.62; c.filter = 'hue-rotate(150deg) saturate(1.5)';
    c.translate(W / 2 + P.x, H / 2 + P.y); c.rotate(P.ang); c.scale(P.flip ? -1 : 1, 1); c.translate(-W / 2, -H / 2); c.drawImage(B.c, -W * B.pad, -H * B.pad, B.cw, B.ch); c.restore();
  }
  function paperMatch(search) {
    // compare main & paper at low res
    const k = 4, w = Math.floor(W / k), h = Math.floor(H / k), B = idCanvas();
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const a = mk(), b = mk(), xa = a.getContext('2d', { willReadFrequently: true }), xb = b.getContext('2d', { willReadFrequently: true });
    xa.drawImage(B.c, -W * B.pad / k, -H * B.pad / k, B.cw / k, B.ch / k); const da = xa.getImageData(0, 0, w, h).data;
    const P = ID.paper, score = (dx, dy) => {
      xb.fillStyle = S.bg; xb.fillRect(0, 0, w, h); xb.save(); xb.translate((W / 2 + P.x + dx) / k, (H / 2 + P.y + dy) / k); xb.rotate(P.ang); xb.scale(P.flip ? -1 : 1, 1); xb.translate(-W / 2 / k, -H / 2 / k); xb.drawImage(B.c, -W * B.pad / k, -H * B.pad / k, B.cw / k, B.ch / k); xb.restore();
      const db = xb.getImageData(0, 0, w, h).data; let s = 0, n = 0; const x0 = Math.floor(w * 0.2), x1 = Math.floor(w * 0.8), y0 = Math.floor(h * 0.2), y1 = Math.floor(h * 0.8);
      for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * w + x) * 4; s += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]); n++; }
      return s / n / 3;
    };
    let best = score(0, 0), bx = 0, by = 0;
    if (search) for (let dy = -8; dy <= 8; dy += 2) for (let dx = -8; dx <= 8; dx += 2) { if (!dx && !dy) continue; const s = score(dx, dy); if (s < best) { best = s; bx = dx; by = dy; } }
    return { best, bx, by };
  }
  function idDown(e, x, y) { if (!ID.paper) return; ID.drag = { x, y, px: ID.paper.x, py: ID.paper.y }; }
  function idMove(e, x, y) { if (!ID.drag) return; ID.paper.x = ID.drag.px + x - ID.drag.x; ID.paper.y = ID.drag.py + y - ID.drag.y; ID.match = false; draw(); }
  function idUp() {
    if (!ID.drag) return; ID.drag = null; const r = paperMatch(true); if (r.best < 14) { ID.paper.x += r.bx; ID.paper.y += r.by; const r2 = paperMatch(false); ID.match = r2.best < 12 && !(Math.abs(ID.paper.ang % (2 * Math.PI)) < 1e-6 && !ID.paper.flip && Math.hypot(ID.paper.x, ID.paper.y) < 4); }
    else ID.match = false; if (ID.match) { pluck(5, 0.12); toast('It lines up! That is a symmetry of the pattern.'); } draw();
  }
  function paperOp(f) { if (!ID.paper) ID.paper = { x: 0, y: 0, ang: 0, flip: false }; f(ID.paper); ID.match = false; if (ID.paper && !ID.paper.x && !ID.paper.y) { const r = paperMatch(false); ID.match = false; } draw(); renderIdPanel(); }
  function renderIdPanel() {
    left.innerHTML = '<h2>Answer</h2><p class="small">Click the group you think it is. Names only — the pictures would give it away.</p>';
    const gp = groupButtons((id) => { if (ID.done) return; ID.sel = id; $$('#left .gb').forEach(b => b.classList.toggle('on', b.dataset.g === id)); $('#lock').disabled = false; }, { names: false });
    $$('.gb', gp).forEach(b => { const g = WG.byId[b.dataset.g]; b.innerHTML = `<b>${g.id}</b>${orbSpan(g)}`; b.title = ''; });
    left.appendChild(gp);
    const p = ID.cur; right.innerHTML = '';
    const rs = `<h2>Puzzle ${ID.idx + 1} of 10 <span class="small" style="float:right;letter-spacing:0;text-transform:none">score ${ID.score}</span></h2>`;
    let html = rs;
    if (ID.done) { const r = ID.results[ID.idx]; html += `<div class="card"><h3 class="${r.ok ? 'good' : 'bad'}">${r.ok ? 'Correct: ' : 'It was '}${p.truth} <span class="small">${WG.byId[p.truth].orb}</span></h3><p>${WG.byId[p.truth].note}</p><p class="small">The full diagram is shown on the pattern: <i class="leg"></i>mirrors, <i class="leg g"></i>glides, and white shapes for rotation centres.${r.ok ? ' +' + r.pts + ' points.' : ''}</p><button class="btn pri" id="next">${ID.idx < 9 ? 'Next pattern' : 'Finish'}</button></div>`; }
    else {
      html += `<div class="card" id="flow"></div><div class="card"><h3>Tools</h3><div class="row"><button class="tog ${ID.paper ? 'on' : ''}" id="tp">Tracing paper</button><button class="tog" id="hr">Show centres (-1)</button><button class="tog" id="hm">Show mirrors (-1)</button><button class="tog" id="hg">Show glides (-1)</button></div><div id="ptools"></div></div><button class="btn pri" id="lock" disabled>Lock in answer</button><p class="small">Points: 3 with no hints, minus one for each hint. Wrong guess scores nothing.</p>`;
    }
    html += `<h2>Difficulty</h2><div class="row"><button class="tog ${ID.diff === 1 ? 'on' : ''}" data-d="1">Upright</button><button class="tog ${ID.diff === 2 ? 'on' : ''}" data-d="2">Turned</button><button class="tog ${ID.diff === 3 ? 'on' : ''}" data-d="3">Turned, mono</button></div><p class="small">Best round: ${ID.best} / 30</p>`;
    right.innerHTML = html; $$('[data-d]', right).forEach(b => b.onclick = () => { ID.diff = +b.dataset.d; newRound(); });
    if (ID.done) { $('#next').onclick = nextPuzzle; return; }
    renderFlow(); $('#lock').disabled = !ID.sel; if (ID.sel) $$('#left .gb').forEach(b => b.classList.toggle('on', b.dataset.g === ID.sel));
    $('#tp').onclick = () => { ID.paper = ID.paper ? null : { x: 0, y: 0, ang: 0, flip: false }; ID.match = false; renderIdPanel(); draw(); };
    $('#hr').onclick = () => hint('rot'); $('#hm').onclick = () => hint('mirrors'); $('#hg').onclick = () => hint('glides');
    $$('#hr,#hm,#hg').forEach((b, i) => b.classList.toggle('on', ID.hints[['rot', 'mirrors', 'glides'][i]]));
    $('#lock').onclick = lockIn;
    if (ID.paper) { const pt = $('#ptools'); pt.innerHTML = '<p class="small">Drag the blue-tinted copy. Turn or flip it, then slide it back over the original: if it lines up exactly, you have found a symmetry.</p><div class="row"><button class="btn" data-r="-60">60° left</button><button class="btn" data-r="60">60° right</button><button class="btn" data-r="-90">90° left</button><button class="btn" data-r="90">90° right</button><button class="btn" data-r="120">120° right</button><button class="btn" data-r="180">180</button><button class="btn" data-r="f">Flip</button><button class="btn" data-r="z">Reset</button></div>'; $$('button', pt).forEach(b => b.onclick = () => { const r = b.dataset.r; paperOp(P => { if (r === 'f') { P.flip = !P.flip; P.ang = -P.ang; } else if (r === 'z') { P.x = P.y = P.ang = 0; P.flip = false; } else P.ang += (+r) * Math.PI / 180 * (P.flip ? -1 : 1); }); }); }
  }
  function hint(k) { if (!ID.hints[k]) { ID.hints[k] = true; ID.nh = (ID.nh || 0) + 1; } renderIdPanel(); draw(); }
  function renderFlow() {
    const f = $('#flow'); let node = TREE, html = '<h3>Flowchart</h3>', cands = leaves(TREE); let res = null;
    ID.path.forEach((oi, i) => { const o = node.opts[oi]; html += `<p class="small" style="margin:2px 0">${node.q} <b style="color:var(--gold)">${o.l}</b></p>`; if (o.r) { res = o.r; node = null; } else node = o.n; });
    if (node) { cands = leaves(node); html += `<p class="q">${node.q}</p><p class="small">${node.help}</p>` + node.opts.map((o, i) => `<button class="opt" data-o="${i}">${o.l}</button>`).join(''); }
    else { cands = [res]; html += `<p class="q">Flowchart says: <b style="color:var(--gold)">${res}</b></p>`; }
    if (ID.path.length) html += '<button class="btn" id="fback">Back</button>';
    f.innerHTML = html; $$('[data-o]', f).forEach(b => b.onclick = () => { ID.path.push(+b.dataset.o); renderFlow(); markCands(); }); const fb = $('#fback'); if (fb) fb.onclick = () => { ID.path.pop(); renderFlow(); markCands(); };
    ID.cands = cands; markCands();
  }
  function markCands() { const all = ID.path.length || true; $$('#left .gb').forEach(b => b.classList.toggle('out', ID.cands && ID.cands.length < 17 && !ID.cands.includes(b.dataset.g))); }
  function lockIn() {
    const p = ID.cur, ok = ID.sel === p.truth, pts = ok ? Math.max(1, 3 - (ID.nh || 0)) : 0; ID.score += pts; ID.results[ID.idx] = { ok, pts, sel: ID.sel }; ID.done = true; chord(ok);
    if (ok) pluck(7, 0.1); renderIdPanel(); draw(); toast(ok ? 'Correct! ' + p.truth : 'It was ' + p.truth);
    $$('#left .gb').forEach(b => { b.classList.remove('out'); b.classList.toggle('on', b.dataset.g === p.truth); });
  }
  function nextPuzzle() {
    if (ID.idx < 9) { ID.idx++; startPuzzle(); return; }
    if (ID.score > ID.best) { ID.best = ID.score; localStorage.rpBest = ID.best; }
    const ok = ID.results.filter(r => r && r.ok).length; const wrong = ID.results.map((r, i) => r && !r.ok ? ID.puzzles[i].truth : null).filter(Boolean);
    right.innerHTML = `<h2>Round over</h2><div class="card"><h3>${ID.score} / 30</h3><p class="stars">${'★'.repeat(Math.floor(ID.score / 6))}${'☆'.repeat(5 - Math.floor(ID.score / 6))}</p><p>${ok} of 10 right.${wrong.length ? ' Revisit: ' + wrong.join(', ') + '.' : ' Flawless!'}</p><button class="btn pri" id="again">Another round</button></div><p class="small">Best round: ${ID.best} / 30</p>`; $('#again').onclick = newRound;
  }
  // ---------------- ZOO
  function zooInit() {
    const page = document.createElement('div'); page.className = 'page'; page.innerHTML = '<div class="learn" style="max-width:1200px"><h2 style="font-size:20px;margin-top:0">The seventeen wallpaper groups</h2><p>Every repeating flat pattern, whether wallpaper, tiling or textile, has exactly one of these symmetry structures. Evgraf Fedorov proved it in 1891; the same list was found independently by George Pólya. White shapes mark rotation centres, <i class="leg"></i>mirrors, <i class="leg g"></i>glide reflections.</p></div>';
    const zoo = document.createElement('div'); zoo.className = 'zoo'; page.appendChild(zoo);
    for (const g of WG.GROUPS) {
      const c = document.createElement('canvas'); c.width = c.height = 460; const x = c.getContext('2d'); const lat = { r: g.lat === 'rect' ? 1.3 : 1.1, ang: 78 }, pat = { gid: g.id, lat, strokes: [] };
      const m = MO.randomMotif(WG.GROUPS.indexOf(g) * 17 + 3, 'morris', 0.15), B = WG.basis(g.id, lat), cx = B.a[0] * .35 + B.b[0] * .35, cy = B.a[1] * .35 + B.b[1] * .35;
      for (const s of m) pat.strokes.push({ pts: s.cart.map(p => RD.frac(pat, p[0] + cx, p[1] + cy)), col: s.col, fill: s.fill, w: s.w });
      x.fillStyle = '#f4ecd8'; x.fillRect(0, 0, 230, 230); x.scale(2, 2); const s = 82, gg = RD.geometry(pat, s), ox = 115 - (gg.a[0] + gg.b[0]) / 2, oy = 115 - (gg.a[1] + gg.b[1]) / 2;
      x.fillStyle = '#f4ecd8'; x.fillRect(0, 0, 230, 230); RD.paint(x, 230, 230, pat, s, ox, oy, 0, 2); RD.overlay(x, 230, 230, pat, s, ox, oy, 0, {});
      const card = document.createElement('div'); card.className = 'zc'; card.appendChild(c);
      const d = document.createElement('div'); d.innerHTML = `<h3>${g.id}<span>${g.orb}</span></h3><p>${g.note}</p><button class="btn">Open in studio</button>`; card.appendChild(d); zoo.appendChild(card);
      $('button', d).onclick = () => { S.pat.gid = g.id; S.pat.lat = { r: g.lat === 'rect' ? 1.35 : 1.1, ang: 75 }; setTab('studio'); setGroup(g.id); };
    }
    stage.appendChild(page); page.id = 'pg';
  }
  // ---------------- LEARN
  function learnInit() {
    function tree(n, d) { if (n.r) return `<b>${n.r}</b>`; return '<ul>' + n.opts.map(o => `<li><em>${o.l}</em> ${o.r ? '→ <b>' + o.r + '</b>' : '<br>' + n.q.replace(/^/, '') .length ? '' : ''}${o.n ? '<span class="small">' + o.n.q + '</span>' + tree(o.n) : ''}</li>`).join('') + '</ul>'; }
    const page = document.createElement('div'); page.className = 'page'; page.id = 'pg';
    page.innerHTML = `<div class="learn"><h2 style="font-size:20px;margin-top:0">How to tell them apart</h2>
    <p>A wallpaper pattern repeats in two directions. Besides sliding (translation) it can have other symmetries: <b>rotations</b> (turn it about a point), <b>mirrors</b> (reflect across a line) and <b>glide reflections</b> (reflect, then slide along the mirror line, like footprints). The possible combinations are limited by one stubborn fact: a repeating lattice can only have 2-, 3-, 4- or 6-fold rotations (the crystallographic restriction; there are no 5-fold wallpapers). That cuts the possibilities down to exactly <b>17</b>.</p>
    <h2>The flowchart</h2><p>This is the Washburn–Crowe key. Start from the top: find the highest order of rotation, then ask about mirrors and glides.</p><div class="tree card"><span class="small">${TREE.q}</span>${tree(TREE)}</div>
    <h2>Orbifold notation</h2><p>Conway and Thurston's names read the pattern directly. Digits are rotation centres (a number <i>before</i> a star sits off any mirror, a number <i>after</i> sits on mirrors), <b>*</b> is a mirror, <b>x</b> is a glide with no mirror, and <b>o</b> means only translations. So <b>*632</b> (p6m) means a kaleidoscope with 6-, 3- and 2-fold centres all on mirrors, and <b>22x</b> (pgg) means two half-turn centres plus a glide.</p>
    <h2>Why seventeen?</h2><p>Each orbifold has a "cost": o costs 2, each digit n costs (n−1)/n, a star costs 1, an x costs 1. A wallpaper group must cost exactly 2, and the 17 names above are every string that does. Try it: 442 costs ¾+¾+½ = 2. ✓</p>
    <h2>Escher's trick</h2><p>Switch on <i>Tile mode</i> in the Studio. For any group, take a point and colour everything nearer to it than to any of its copies: that region (a Dirichlet domain) is a tile, and its copies fill the plane exactly. Each edge of the tile is glued to another by one of the group's symmetries. Bend one edge and the glued edge bends with it, so the result still tiles. If an edge is glued to itself by a half-turn, it has to be point-symmetric, and if it lies on a mirror it has to stay straight. Escher knew this by feel; the program just applies the pairing rules.</p>
    <h2>Tools of the trade</h2><p>In Identify, switch on <i>Tracing paper</i>: you get a tinted copy of the pattern. Turn it by 180° and slide it about; if it ever lines up exactly, that rotation is a symmetry. Flip it for mirrors and glides.</p></div>`;
    stage.appendChild(page);
  }
  // ---------------- FRIEZE
  const FZ = { i: 4, strokes: [], s: 170, col: '#c0392b', w: 5 };
  function friezeSetup() {
    left.innerHTML = '<h2>Frieze group</h2>' + WG.FRIEZES.map((f, i) => `<button class="gb big" data-f="${i}" style="width:100%;margin:3px 0"><div><b>${f.id}</b><span>${f.orb} · ${f.name}</span></div></button>`).join('');
    right.innerHTML = '<div id="finfo"></div><h2>Draw</h2><div class="row" id="fsw"></div><div class="row"><button class="btn" id="fundo">Undo</button><button class="btn" id="fclear">Clear</button><button class="btn" id="frnd">Random motif</button></div><p class="small">A frieze repeats in one direction only: a border, a ribbon, a footprint trail. There are exactly seven, one for each way of combining translation with a half-turn, vertical mirrors, a horizontal mirror, or a glide.</p>';
    $$('[data-f]').forEach(b => b.onclick = () => { FZ.i = +b.dataset.f; friezeSetup2(); pluck(FZ.i, 0.12); draw(); });
    const sw = $('#fsw'); MO.PALETTES.morris.forEach(c => { const b = document.createElement('button'); b.className = 'sw' + (c === FZ.col ? ' on' : ''); b.style.background = c; b.onclick = () => { FZ.col = c; $$('#fsw .sw').forEach(x => x.classList.toggle('on', x === b)); }; sw.appendChild(b); });
    $('#fundo').onclick = () => { FZ.strokes.pop(); draw(); }; $('#fclear').onclick = () => { FZ.strokes = []; draw(); };
    $('#frnd').onclick = () => { const m = MO.randomMotif(Math.floor(Math.random() * 1e9), 'morris', 0.2), cx = 0.3 + Math.random() * 0.4, cy = (Math.random() - 0.5) * 0.4; for (const s of m) FZ.strokes.push({ pts: s.cart.map(p => [p[0] + cx, p[1] + cy]), col: s.col, fill: s.fill, w: s.w }); draw(); pluck(3, 0.14); };
    if (!FZ.strokes.length) $('#frnd').click();
    friezeSetup2();
  }
  function friezeSetup2() { $$('[data-f]').forEach(b => b.classList.toggle('on', +b.dataset.f === FZ.i)); const f = WG.FRIEZES[FZ.i]; $('#finfo').innerHTML = `<h3>${f.id} <span class="small" style="font-family:monospace">${f.hm} · ${f.orb}</span></h3><p style="font-size:13.5px">${f.note}</p>`; hud.innerHTML = `<b>${f.id}</b><i>${f.name}</i>`; }
  function drawFrieze() {
    const f = WG.FRIEZES[FZ.i], ops = WG.frieze(FZ.i), s = FZ.s, cy = H / 2, ox = W / 2 - s / 2;
    ctx.fillStyle = '#efe5cb'; ctx.fillRect(0, cy - s * 0.62, W, s * 1.24); ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.beginPath(); ctx.rect(0, cy - s * 0.62, W, s * 1.24); ctx.clip();
    const K = Math.ceil(W / s / 2) + 2;
    for (const st of FZ.strokes) for (const op of ops) for (let k = -K; k <= K; k++) {
      ctx.beginPath(); st.pts.forEach((p, i) => { const q = WG.mulV(op.L, p), x = ox + (q[0] + op.t[0] + k) * s, y = cy + (q[1] + op.t[1]) * s; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      if (st.fill) { ctx.closePath(); ctx.fillStyle = st.col; ctx.fill(); } else { ctx.strokeStyle = st.col; ctx.lineWidth = st.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
    }
    ctx.restore();
    // period marks
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; for (let k = -K; k <= K; k++) { const x = ox + k * s; ctx.beginPath(); ctx.moveTo(x, cy + s * 0.62); ctx.lineTo(x, cy + s * 0.62 + 8); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.font = '12px Georgia'; ctx.fillText('one period', ox + 4, cy + s * 0.62 + 20); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.moveTo(ox, cy + s * 0.62 + 4); ctx.lineTo(ox + s, cy + s * 0.62 + 4); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillText('Draw in the strip.  ' + f.note, 14, H - 16);
  }
  let fcur = null;
  const fpt = (x, y) => [(x - (W / 2 - FZ.s / 2)) / FZ.s, (y - H / 2) / FZ.s];
  function friezeDown(e, x, y) { if (Math.abs(y - H / 2) > FZ.s * 0.62) return; fcur = { st: { pts: [fpt(x, y)], col: FZ.col, w: FZ.w, fill: false }, last: [x, y] }; FZ.strokes.push(fcur.st); draw(); }
  function friezeMove(e, x, y) { if (!fcur) return; if (Math.hypot(x - fcur.last[0], y - fcur.last[1]) < 3) return; fcur.last = [x, y]; fcur.st.pts.push(fpt(x, y)); draw(); }
  function friezeUp() { if (fcur) { if (fcur.st.pts.length < 2) fcur.st.pts.push([fcur.st.pts[0][0] + .01, fcur.st.pts[0][1]]); fcur = null; pluck(2, 0.12); draw(); } }
  // ---------------- tabs
  function setTab(t) {
    S.tab = t; $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); const pg = $('#pg'); if (pg) pg.remove();
    const m = $('main'); m.className = { studio: '', id: '', frieze: '', zoo: 'wide', learn: 'wide' }[t]; if (t === 'id') m.className = 'nor'; hud.innerHTML = ''; cv.style.display = (t === 'zoo' || t === 'learn') ? 'none' : ''; $('#zoombox').innerHTML = '';
    if (t === 'studio') { studioInit(); resize(); }
    else if (t === 'id') { if (!ID.puzzles.length) { resize(); newRound(); } else { resize(); startPuzzleKeep(); } }
    else if (t === 'zoo') zooInit(); else if (t === 'learn') learnInit();
    else if (t === 'frieze') { friezeSetup(); resize(); }
    if (t === 'studio') draw();
    if (t === 'id') { m.className = 'nol'; m.className = ''; }
    window.scrollTo(0, 0);
  }
  function startPuzzleKeep() { ID.cache = null; centrePuzzle(); renderIdPanel(); draw(); }
  $$('#tabs button').forEach(b => b.onclick = () => setTab(b.dataset.t));
  // ---------------- title
  function titleArt() {
    const c = document.createElement('canvas'); $('#title').prepend(c); const x = c.getContext('2d'); const w = c.width = innerWidth, h = c.height = innerHeight; x.fillStyle = '#10201b'; x.fillRect(0, 0, w, h);
    const pat = { gid: 'p6m', lat: { r: 1, ang: 90 }, strokes: [] }; const m = MO.randomMotif(41, 'morris', 0.2), B = WG.basis('p6m', pat.lat), cx = B.a[0] * .3 + B.b[0] * .3, cy = B.a[1] * .3 + B.b[1] * .3;
    for (const s of m) pat.strokes.push({ pts: s.cart.map(p => RD.frac(pat, p[0] + cx, p[1] + cy)), col: s.col, fill: s.fill, w: s.w });
    RD.paint(x, w, h, pat, 150, w / 2, h / 2, 0, 1);
  }
  $('#go').onclick = () => { $('#title').style.display = 'none'; pluck(0, 0.12); pluck(4, 0.1); };
  // ---------------- boot
  (function boot() {
    const h = location.hash.slice(1); if (h && loadCompact(h)) { $('#title').style.display = 'none'; }
    stage.getBoundingClientRect(); const r = stage.getBoundingClientRect(); W = r.width; H = r.height; titleArt();
    studioInit(); resize(); centreView(S.pat);
    if (!S.pat.strokes.length) { const m = MO.randomMotif(2024, 'morris', 0.13), B = WG.basis(S.pat.gid, S.pat.lat); const cx = B.a[0] * .3 + B.b[0] * .25, cy = B.a[1] * .3 + B.b[1] * .25; for (const s of m) S.pat.strokes.push({ pts: s.cart.map(p => RD.frac(S.pat, p[0] + cx, p[1] + cy)), col: s.col, fill: s.fill, w: s.w }); bump(); }
    draw();
  })();
  window.__repeat = { S, ID, TL, rebuildTile, startPuzzle, RD, MO, setTab, setGroup, WG, nextPuzzle, lockIn, paperMatch, newRound, tree: TREE };
})();
