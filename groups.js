// Wallpaper groups: generators in fractional lattice coordinates, closure, analysis, classification.
(function (root) {
  const EPS = 1e-6;
  // lattice kinds -> basis builders (cartesian), given params {r (b length ratio), ang (deg)}
  const LAT = {
    oblique: (p) => ({ a: [1, 0], b: [p.r * Math.cos(p.ang * Math.PI / 180), p.r * Math.sin(p.ang * Math.PI / 180)] }),
    rect: (p) => ({ a: [1, 0], b: [0, p.r] }),
    square: () => ({ a: [1, 0], b: [0, 1] }),
    hex: () => ({ a: [1, 0], b: [-0.5, Math.sqrt(3) / 2] }),
  };
  // op = {L:[[m00,m01],[m10,m11]], t:[tu,tv]} acting on column (u,v): p' = L p + t
  const R = (m, t) => ({ L: m, t: t || [0, 0] });
  const NEG = [[-1, 0], [0, -1]];
  const MX = [[-1, 0], [0, 1]]; // u -> -u
  const MY = [[1, 0], [0, -1]]; // v -> -v
  const R90 = [[0, -1], [1, 0]];
  const SWAP = [[0, 1], [1, 0]];
  const R120 = [[0, -1], [1, -1]]; // (u,v)->(-v,u-v)
  const R60 = [[1, -1], [1, 0]];   // (u,v)->(u-v,u)
  const M3a = [[0, 1], [1, 0]];    // (v,u)  p3m1 mirror
  const M3b = [[0, -1], [-1, 0]];  // (-v,-u) p31m mirror
  const GROUPS = [
    { id: 'p1', orb: 'o', lat: 'oblique', n: 1, gens: [], note: 'Only translations. The pattern repeats, nothing else.' },
    { id: 'p2', orb: '2222', lat: 'oblique', n: 2, gens: [R(NEG)], note: 'Half-turns only: four different centres of 2-fold rotation in every cell.' },
    { id: 'pm', orb: '**', lat: 'rect', n: 1, gens: [R(MX)], note: 'Parallel mirror lines, nothing else.' },
    { id: 'pg', orb: 'xx', lat: 'rect', n: 1, gens: [R(MY, [0.5, 0])], note: 'Parallel glide reflections: flip and slide. No mirrors, no rotations.' },
    { id: 'cm', orb: '*x', lat: 'rect', n: 1, gens: [R(MX), R([[1, 0], [0, 1]], [0.5, 0.5])], note: 'Parallel mirrors, with glide axes in between (centred lattice).' },
    { id: 'pmm', orb: '*2222', lat: 'rect', n: 2, gens: [R(MX), R(MY)], note: 'Two perpendicular sets of mirrors; 2-fold centres sit where they cross.' },
    { id: 'pmg', orb: '22*', lat: 'rect', n: 2, gens: [R(NEG), R(MX, [0.5, 0])], note: 'Mirrors in one direction only, with 2-fold centres between them and glides across.' },
    { id: 'pgg', orb: '22x', lat: 'rect', n: 2, gens: [R(NEG), R(MX, [0.5, 0.5])], note: 'No mirrors at all: two perpendicular glide directions and half-turns.' },
    { id: 'cmm', orb: '2*22', lat: 'rect', n: 2, gens: [R(MX), R(MY), R([[1, 0], [0, 1]], [0.5, 0.5])], note: 'Perpendicular mirrors, with some 2-fold centres off the mirrors (centred lattice).' },
    { id: 'p4', orb: '442', lat: 'square', n: 4, gens: [R(R90)], note: 'Quarter-turns, no mirrors. Two kinds of 4-fold centre and a 2-fold between.' },
    { id: 'p4m', orb: '*442', lat: 'square', n: 4, gens: [R(R90), R(MX)], note: 'Quarter-turns with mirrors in four directions; every 4-fold centre sits on mirrors.' },
    { id: 'p4g', orb: '4*2', lat: 'square', n: 4, gens: [R(R90), R(MX, [0.5, 0.5])], note: 'Quarter-turns and mirrors, but the 4-fold centres are NOT on the mirrors.' },
    { id: 'p3', orb: '333', lat: 'hex', n: 3, gens: [R(R120)], note: 'Three-fold rotations only. Three kinds of 3-fold centre.' },
    { id: 'p3m1', orb: '*333', lat: 'hex', n: 3, gens: [R(R120), R(M3b)], note: '3-fold with mirrors; every 3-fold centre lies on a mirror (triangle of mirrors).' },
    { id: 'p31m', orb: '3*3', lat: 'hex', n: 3, gens: [R(R120), R(M3a)], note: '3-fold with mirrors, but some 3-fold centres are off the mirrors.' },
    { id: 'p6', orb: '632', lat: 'hex', n: 6, gens: [R(R60)], note: 'Six-fold rotations, no mirrors: 6, 3 and 2-fold centres.' },
    { id: 'p6m', orb: '*632', lat: 'hex', n: 6, gens: [R(R60), R(M3a)], note: 'The richest: six-fold rotations plus mirrors in six directions (kaleidoscope).' },
  ];
  const byId = {}; GROUPS.forEach(g => byId[g.id] = g);

  function mulL(A, B) { return [[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]], [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]]; }
  function mulV(A, v) { return [A[0][0] * v[0] + A[0][1] * v[1], A[1][0] * v[0] + A[1][1] * v[1]]; }
  function compose(o1, o2) { const t = mulV(o1.L, o2.t); return { L: mulL(o1.L, o2.L), t: [t[0] + o1.t[0], t[1] + o1.t[1]] }; }
  const wrap = (x) => { x -= Math.floor(x + EPS); return Math.abs(x) < EPS || Math.abs(x - 1) < EPS ? 0 : x; };
  const key = (o) => o.L.flat().join(',') + '|' + o.t.map(x => Math.round(wrap(x) * 1000)).join(',');
  const norm = (o) => ({ L: o.L, t: [wrap(o.t[0]), wrap(o.t[1])] });
  const cache = {};
  function ops(id) { // closure of generators modulo lattice translations
    if (cache[id]) return cache[id];
    const g = byId[id]; const idOp = R([[1, 0], [0, 1]]);
    const all = [norm(idOp)], seen = new Set([key(all[0])]);
    const gens = g.gens.map(norm);
    for (let i = 0; i < all.length; i++) for (const q of gens) {
      const c = norm(compose(q, all[i])); const k = key(c); if (!seen.has(k)) { seen.add(k); all.push(c); }
      if (all.length > 60) throw new Error('closure blew up ' + id);
    }
    return cache[id] = all;
  }
  function basis(id, p) { return LAT[byId[id].lat](p || { r: 1.35, ang: 75 }); }
  // cartesian version of an op: x' = A x + c   (basis M = [a b] columns)
  function cart(op, B) {
    const M = [[B.a[0], B.b[0]], [B.a[1], B.b[1]]]; const det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    const Mi = [[M[1][1] / det, -M[0][1] / det], [-M[1][0] / det, M[0][0] / det]];
    return { A: mulL(M, mulL(op.L, Mi)), c: mulV(M, op.t) };
  }
  // ---- analysis: classify each op (with lattice shifts) into rotation centre / mirror / glide
  function analyse(id, p, range) {
    const B = basis(id, p), K = range || 2, out = { rot: [], mirror: [], glide: [] };
    for (const op of ops(id)) {
      for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) {
        const o = { L: op.L, t: [op.t[0] + i, op.t[1] + j] }, { A, c } = cart(o, B);
        const det = A[0][0] * A[1][1] - A[0][1] * A[1][0], tr = A[0][0] + A[1][1];
        if (det > 0) {
          if (Math.abs(tr - 2) < EPS) continue; // translation
          const ang = Math.atan2(A[1][0], A[0][0]); const order = Math.round(2 * Math.PI / Math.abs(ang));
          // centre: (I-A) x = c
          const m = [[1 - A[0][0], -A[0][1]], [-A[1][0], 1 - A[1][1]]], d = m[0][0] * m[1][1] - m[0][1] * m[1][0];
          out.rot.push({ x: (m[1][1] * c[0] - m[0][1] * c[1]) / d, y: (-m[1][0] * c[0] + m[0][0] * c[1]) / d, order, ang });
        } else {
          // reflection axis direction: eigenvector of A with eigenvalue 1: angle = atan2(A10, A00+1)/... use half-angle
          const th = Math.atan2(A[1][0], A[0][0]) / 2; const d = [Math.cos(th), Math.sin(th)], n = [-d[1], d[0]];
          const tp = c[0] * d[0] + c[1] * d[1], off = (c[0] * n[0] + c[1] * n[1]) / 2;
          // axis: points x with x.n = off ; glide along d by tp
          const item = { th: ((th % Math.PI) + Math.PI) % Math.PI, off: off * (th < 0 || th >= Math.PI ? 1 : 1), d, n, g: tp, px: n[0] * off, py: n[1] * off };
          if (Math.abs(tp) < EPS) out.mirror.push(item); else out.glide.push(item);
        }
      }
    }
    return out;
  }
  function lineKey(it) { // canonical (angle in [0,pi), signed offset along normal of that angle)
    let th = it.th, off = it.px * -Math.sin(th) + it.py * Math.cos(th); // offset along normal of canonical dir
    return [th, off];
  }
  const angEq = (a, b) => Math.abs(((a - b) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2) < 1e-5;
  // Washburn-Crowe flowchart, computed from the group structure
  function classify(id, p) {
    const an = analyse(id, p, 3);
    const n = an.rot.reduce((m, r) => Math.max(m, r.order), 1);
    const hasM = an.mirror.length > 0;
    const mirrors = an.mirror.map(lineKey);
    const onMirror = (x, y) => an.mirror.some(m => Math.abs((x - m.px) * -Math.sin(m.th) + (y - m.py) * Math.cos(m.th)) < 1e-5);
    const glideOff = an.glide.some(gl => { const [th, off] = lineKey(gl); if (Math.abs(off) > 1) return false; return !mirrors.some(([t2, o2]) => angEq(t2, th) && Math.abs(o2 - off) < 1e-5); });
    const glideAny = an.glide.length > 0;
    if (n === 1) { if (!hasM) return glideAny ? 'pg' : 'p1'; return glideOff ? 'cm' : 'pm'; }
    if (n === 2) {
      if (!hasM) return glideAny ? 'pgg' : 'p2';
      const dirs = an.mirror.map(m => m.th); const perp = dirs.some(a => dirs.some(b => Math.abs(Math.abs(a - b) - Math.PI / 2) < 1e-5));
      if (!perp) return 'pmg';
      const centresOff = an.rot.some(r => Math.abs(r.x) < 1.5 && Math.abs(r.y) < 1.5 && !onMirror(r.x, r.y));
      return centresOff ? 'cmm' : 'pmm';
    }
    if (n === 3) { if (!hasM) return 'p3'; return an.rot.filter(r => r.order === 3 && Math.abs(r.x) < 1.5 && Math.abs(r.y) < 1.5).every(r => onMirror(r.x, r.y)) ? 'p3m1' : 'p31m'; }
    if (n === 4) { if (!hasM) return 'p4'; return an.rot.filter(r => r.order === 4 && Math.abs(r.x) < 1.5 && Math.abs(r.y) < 1.5).every(r => onMirror(r.x, r.y)) ? 'p4m' : 'p4g'; }
    return hasM ? 'p6m' : 'p6';
  }
  // Frieze groups (1-D strips, translation along u). ops in (u,v) with v in strip, period 1 in u.
  const FRIEZES = [
    { id: 'p1', hm: 'p111', orb: '∞∞', name: 'Hop', gens: [], note: 'Translation only: the motif hops along.' },
    { id: 'p11g', hm: 'p11g', orb: '∞x', name: 'Step', gens: [R(MY, [0.5, 0])], note: 'Glide reflection: footprints.' },
    { id: 'p1m1', hm: 'p1m1', orb: '*∞∞', name: 'Sidestep', gens: [R(MX)], note: 'Vertical mirrors.' },
    { id: 'p11m', hm: 'p11m', orb: '∞*', name: 'Jump', gens: [R(MY)], note: 'Horizontal mirror along the strip.' },
    { id: 'p2', hm: 'p211', orb: '22∞', name: 'Spinning hop', gens: [R(NEG)], note: 'Half-turns.' },
    { id: 'p2mg', hm: 'p2mg', orb: '2*∞', name: 'Spinning sidestep', gens: [R(NEG), R(MX, [0.5, 0])], note: 'Half-turns and vertical mirrors, with glides.' },
    { id: 'p2mm', hm: 'p2mm', orb: '*22∞', name: 'Spinning jump', gens: [R(MX), R(MY)], note: 'Vertical mirrors and a horizontal one.' },
  ];
  function frieze(i) { // closure with only u-translation reduced; v unbounded (mirror at v=0)
    const f = FRIEZES[i], idOp = R([[1, 0], [0, 1]]); const all = [norm(idOp)], seen = new Set([key(all[0])]);
    const wrapOnly = (o) => ({ L: o.L, t: [wrap(o.t[0]), o.t[1]] }); const k2 = (o) => o.L.flat().join(',') + '|' + Math.round(wrap(o.t[0]) * 1000) + ',' + Math.round(o.t[1] * 1000);
    const a2 = [wrapOnly(idOp)], s2 = new Set([k2(a2[0])]);
    for (let q = 0; q < a2.length; q++) for (const g of f.gens) { const c = wrapOnly(compose(g, a2[q])); const k = k2(c); if (!s2.has(k)) { s2.add(k); a2.push(c); } if (a2.length > 20) throw 0; }
    return a2;
  }

  // Two-colour variants: assign each generator a colour sign (+1/-1); valid if consistent with the group closure and translations keep colour.
  const vcache = {};
  function variants(id) {
    if (vcache[id]) return vcache[id];
    const g = byId[id], base = ops(id), gens = g.gens.map(norm), out = [];
    if (!gens.length) return vcache[id] = out;
    const idx = new Map(base.map((o, i) => [key(o), i]));
    for (let mask = 1; mask < (1 << gens.length); mask++) {
      const sgn = new Array(base.length).fill(0); sgn[0] = 1; const queue = [0]; let ok = true;
      for (let qi = 0; qi < queue.length && ok; qi++) for (let gi = 0; gi < gens.length; gi++) {
        const c = norm(compose(gens[gi], base[queue[qi]])), k = idx.get(key(c)); if (k === undefined) { ok = false; break; }
        const s = sgn[queue[qi]] * ((mask >> gi) & 1 ? -1 : 1);
        if (sgn[k] === 0) { sgn[k] = s; queue.push(k); } else if (sgn[k] !== s) { ok = false; break; }
      }
      if (ok && sgn.every(x => x)) {
        const names = gens.map((o, gi) => { if (!((mask >> gi) & 1)) return null; const d = o.L[0][0] * o.L[1][1] - o.L[0][1] * o.L[1][0];
          if (d > 0) { if (o.L[0][0] === 1 && o.L[1][1] === 1) return 'the centring slide'; return o.L[0][0] === 0 && o.L[1][1] === 0 ? 'quarter-turns' : (o.L[0][0] === -1 && o.L[1][1] === -1 ? 'half-turns' : 'rotations'); }
          if (o.t[0] || o.t[1]) return 'glides'; if (o.L[0][0] === -1 && o.L[1][1] === 1) return 'vertical mirrors'; if (o.L[0][0] === 1 && o.L[1][1] === -1) return 'horizontal mirrors'; return 'mirrors'; }).filter(Boolean);
        out.push({ mask, sgn, label: 'reversed by ' + names.join(' + ') });
      }
    }
    return vcache[id] = out;
  }
  const api = { variants, GROUPS, byId, ops, basis, cart, analyse, classify, LAT, FRIEZES, frieze, compose, mulV, EPS };
  if (typeof module !== 'undefined') module.exports = api; else root.WG = api;
})(this);
