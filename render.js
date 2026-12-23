(function (root) {
  const WG = root.WG || require('./groups.js');
  // pattern: {gid, lat:{r,ang}, strokes:[{pts:[[u,v]...], col, w, fill}] }  (pts in fractional lattice coords)
  function geometry(pat, s) {
    const B = WG.basis(pat.gid, pat.lat); const a = [B.a[0] * s, B.a[1] * s], b = [B.b[0] * s, B.b[1] * s];
    const xs = [0, a[0], b[0], a[0] + b[0]], ys = [0, a[1], b[1], a[1] + b[1]];
    return { B, a, b, minx: Math.min(...xs), maxx: Math.max(...xs), miny: Math.min(...ys), maxy: Math.max(...ys) };
  }
  function opMaps(pat, s) {
    const B = WG.basis(pat.gid, pat.lat);
    return WG.ops(pat.gid).map(op => ({ op, M: B }));
  }
  function strokePath(ctx, pts, g, op, s, di, dj, ox, oy) {
    // fractional -> op -> shift -> cartesian px
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const q = WG.mulV(op.L, pts[i]); const u = q[0] + op.t[0] + di, v = q[1] + op.t[1] + dj;
      const x = (g.B.a[0] * u + g.B.b[0] * v) * s - ox, y = (g.B.a[1] * u + g.B.b[1] * v) * s - oy;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
  }
  const invc = {};
  function inv(c) { if (invc[c]) return invc[c]; let h = c.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return invc[c] = '#' + (0xffffff - n).toString(16).padStart(6, '0'); }
  function paintStroke(ctx, st, g, op, s, di, dj, ox, oy, scaleW, flip) {
    strokePath(ctx, st.pts, g, op, s, di, dj, ox, oy);
    st = flip ? Object.assign({}, st, { col: inv(st.col), edge: st.edge && inv(st.edge) }) : st;
    if (st.fill) { ctx.closePath(); ctx.fillStyle = st.col; ctx.fill(); if (st.edge) { ctx.strokeStyle = st.edge; ctx.lineWidth = 1.2 * scaleW; ctx.stroke(); } }
    else { ctx.strokeStyle = st.col; ctx.lineWidth = st.w * scaleW; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  // tile bitmap: contents of the bounding box of cell (0,0), including neighbours' spill
  function makeTile(pat, s, dpr) {
    const g = geometry(pat, s), w = Math.ceil(g.maxx - g.minx), h = Math.ceil(g.maxy - g.miny);
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr); const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const ops = WG.ops(pat.gid), K = 3, rev = pat.rev ? (WG.variants(pat.gid)[pat.rev - 1] || {}).sgn : null, flip = (oi) => !!rev && rev[oi] < 0;
    if (pat.tile && pat.tile.poly) {
      const poly = pat.tile.poly, cols = pat.tile.cols || ['#e8c26a'];
      ops.forEach((op, oi) => { for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) {
        // bbox reject
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const p of poly) { const q = WG.mulV(op.L, p), u = q[0] + op.t[0] + i, v = q[1] + op.t[1] + j, x = (g.B.a[0] * u + g.B.b[0] * v) * s - g.minx, y = (g.B.a[1] * u + g.B.b[1] * v) * s - g.miny; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < -4 || y1 < -4 || x0 > w + 4 || y0 > h + 4) continue;
        ctx.save(); strokePath(ctx, poly, g, op, s, i, j, g.minx, g.miny); ctx.closePath(); ctx.fillStyle = (flip(oi) ? inv(cols[oi % cols.length]) : cols[oi % cols.length]); ctx.fill();
        if (pat.tile.clip !== false) { ctx.clip(); for (const st of pat.strokes) paintStroke(ctx, st, g, op, s, i, j, g.minx, g.miny, 1, flip(oi)); ctx.restore(); ctx.save(); strokePath(ctx, poly, g, op, s, i, j, g.minx, g.miny); ctx.closePath(); }
        else { ctx.restore(); ctx.save(); strokePath(ctx, poly, g, op, s, i, j, g.minx, g.miny); ctx.closePath(); }
        if (pat.tile.edge) { ctx.strokeStyle = pat.tile.edge; ctx.lineWidth = pat.tile.ew || 2; ctx.lineJoin = 'round'; ctx.stroke(); } ctx.restore();
      } });
      return { cv, g, w, h };
    }
    for (const st of pat.strokes) ops.forEach((op, oi) => { for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) {
      paintStroke(ctx, st, g, op, s, i, j, g.minx, g.miny, 1, flip(oi));
    } });
    return { cv, g, w, h };
  }
  // paint pattern over a view: origin of cell(0,0) at (ox,oy) screen px, rotation rot
  function paint(ctx, W, H, pat, s, ox, oy, rot, dpr, tileCache) {
    const t = tileCache || makeTile(pat, s, dpr), g = t.g;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(rot || 0); ctx.translate(-W / 2, -H / 2);
    const R = Math.hypot(W, H) / 2 + 20, cx = W / 2, cy = H / 2;
    // find range of (i,j) whose cell could intersect the disc around centre
    const det = g.a[0] * g.b[1] - g.a[1] * g.b[0];
    const inv = (x, y) => [(g.b[1] * x - g.b[0] * y) / det, (-g.a[1] * x + g.a[0] * y) / det];
    const c0 = inv(cx - ox, cy - oy), span = R / Math.min(Math.hypot(...g.a), Math.hypot(...g.b)) + 3;
    const ext = Math.hypot(g.maxx - g.minx, g.maxy - g.miny);
    for (let i = Math.floor(c0[0] - span); i <= c0[0] + span; i++) for (let j = Math.floor(c0[1] - span); j <= c0[1] + span; j++) {
      const px = ox + i * g.a[0] + j * g.b[0], py = oy + i * g.a[1] + j * g.b[1];
      if (Math.hypot(px - cx, py - cy) > R + ext) continue;
      ctx.drawImage(t.cv, px + g.minx, py + g.miny, t.w, t.h);
    }
    ctx.restore(); return t;
  }
  function frac(pat, cx, cy) { // cartesian (unit lattice coordinates, not px) -> fractional
    const B = WG.basis(pat.gid, pat.lat), det = B.a[0] * B.b[1] - B.a[1] * B.b[0];
    return [(B.b[1] * cx - B.b[0] * cy) / det, (-B.a[1] * cx + B.a[0] * cy) / det];
  }
  // draw symmetry diagram: rotation centres, mirrors, glides, over view
  function overlay(ctx, W, H, pat, s, ox, oy, rot, opts) {
    opts = opts || {}; const an = WG.analyse(pat.gid, pat.lat, 4), g = geometry(pat, s);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(rot || 0); ctx.translate(-W / 2, -H / 2); ctx.translate(ox, oy);
    const L = Math.hypot(W, H) * 1.2;
    const seen = new Set();
    const line = (it, col, dash) => {
      const k = it.th.toFixed(4) + ',' + ((it.px * -Math.sin(it.th) + it.py * Math.cos(it.th))).toFixed(4); if (seen.has(k + col)) return; seen.add(k + col);
      const d = [Math.cos(it.th), Math.sin(it.th)], px = it.px * s, py = it.py * s;
      ctx.strokeStyle = col; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(px - d[0] * L, py - d[1] * L); ctx.lineTo(px + d[0] * L, py + d[1] * L); ctx.stroke();
    };
    ctx.lineWidth = 2;
    if (opts.glides !== false) for (const gl of an.glide) line(gl, 'rgba(70,140,230,.85)', [8, 6]);
    if (opts.mirrors !== false) { ctx.lineWidth = 2.5; for (const m of an.mirror) line(m, 'rgba(225,50,50,.9)', []); }
    ctx.setLineDash([]);
    if (opts.rot !== false) {
      const done = new Set();
      for (const r of an.rot) { const k = r.order + ':' + r.x.toFixed(3) + ',' + r.y.toFixed(3); if (done.has(k)) continue; done.add(k); drawCentre(ctx, r.x * s, r.y * s, r.order); }
    }
    ctx.restore();
  }
  function drawCentre(ctx, x, y, n) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; const r = 7;
    ctx.beginPath();
    if (n === 2) { ctx.moveTo(0, -r * 1.2); ctx.quadraticCurveTo(r * 1.1, 0, 0, r * 1.2); ctx.quadraticCurveTo(-r * 1.1, 0, 0, -r * 1.2); }
    else { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * 2 * Math.PI; i ? ctx.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15) : ctx.moveTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15); } ctx.closePath(); }
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
  const api = { geometry, makeTile, paint, overlay, frac, drawCentre };
  if (typeof module !== 'undefined') module.exports = api; else root.RD = api;
})(this);
