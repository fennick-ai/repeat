// Escher tiles: Dirichlet domain of a wallpaper group + deformable paired edges.
(function (root) {
  const WG = root.WG || require('./groups.js');
  const PRESETS = [[0.27, 0.21], [0.36, 0.11], [0.14, 0.33], [0.43, 0.29]];
  const K = 3;
  function inv2(L) { const d = L[0][0] * L[1][1] - L[0][1] * L[1][0]; return [[L[1][1] / d, -L[0][1] / d], [-L[1][0] / d, L[0][0] / d]].map(r => r.map(x => Math.round(x * 1e9) / 1e9 + 0)); }
  const kk = (g) => g.L.flat().join(',') + '|' + g.t.map(x => Math.round(x * 1e5)).join(',');
  const app = (g, p) => { const q = WG.mulV(g.L, p); return [q[0] + g.t[0], q[1] + g.t[1]]; };
  function crsm(P, n) { // open Catmull-Rom, duplicated end points
    const out = [], N = P.length; if (N < 3) return P.slice();
    for (let i = 0; i < N - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(N - 1, i + 2)];
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(d => 0.5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3))); } }
    out.push(P[N - 1]); return out;
  }
  function domain(gid, lat, preset) {
    const B = WG.basis(gid, lat), M = (p) => [B.a[0] * p[0] + B.b[0] * p[1], B.a[1] * p[0] + B.b[1] * p[1]];
    const det = B.a[0] * B.b[1] - B.a[1] * B.b[0], toF = (c) => [(B.b[1] * c[0] - B.b[0] * c[1]) / det, (-B.a[1] * c[0] + B.a[0] * c[1]) / det];
    const p0 = PRESETS[preset % PRESETS.length], p0c = M(p0);
    const combos = []; for (const op of WG.ops(gid)) for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) combos.push({ L: op.L, t: [op.t[0] + i, op.t[1] + j] });
    const byKey = new Map(combos.map((g, i) => [kk(g), i])); const R = 3 * Math.max(Math.hypot(...B.a), Math.hypot(...B.b));
    let pts = [[p0c[0] - R, p0c[1] - R], [p0c[0] + R, p0c[1] - R], [p0c[0] + R, p0c[1] + R], [p0c[0] - R, p0c[1] + R]], labs = [-1, -1, -1, -1];
    const order = combos.map((g, i) => [i, M(app(g, p0))]).filter(([i, q]) => Math.hypot(q[0] - p0c[0], q[1] - p0c[1]) > 1e-7).sort((a, b) => Math.hypot(a[1][0] - p0c[0], a[1][1] - p0c[1]) - Math.hypot(b[1][0] - p0c[0], b[1][1] - p0c[1]));
    for (const [gi, q] of order) {
      const n = [q[0] - p0c[0], q[1] - p0c[1]], c = (q[0] * q[0] + q[1] * q[1] - p0c[0] * p0c[0] - p0c[1] * p0c[1]) / 2, f = (x) => x[0] * n[0] + x[1] * n[1] - c;
      const np = [], nl = [], N = pts.length;
      for (let i = 0; i < N; i++) {
        const a = pts[i], b = pts[(i + 1) % N], fa = f(a), fb = f(b), la = labs[i];
        if (fa <= 0) { np.push(a); if (fb <= 0) nl.push(la); else { const t = fa / (fa - fb), x = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; nl.push(la); np.push(x); nl.push(gi); } }
        else if (fb <= 0) { const t = fa / (fa - fb), x = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; np.push(x); nl.push(la); }
      }
      pts = np; labs = nl;
    }
    // edge i: pts[i] -> pts[i+1], label labs[i]
    const edges = []; const N = pts.length;
    for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) continue; edges.push({ lab: labs[i], a: toF(a), b: toF(b), ac: a, bc: b }); }
    for (const e of edges) {
      const g = combos[e.lab]; e.g = g; const gi = { L: inv2(g.L), t: null }; gi.t = WG.mulV(gi.L, g.t).map(x => -x + 0); e.h = gi; const pk = byKey.get(kk(gi)); e.partner = edges.findIndex(o => o.lab === pk);
      e.det = g.L[0][0] * g.L[1][1] - g.L[0][1] * g.L[1][0];
    }
    edges.forEach((e, i) => { e.idx = i; e.self = e.partner === i; });
    return { edges, B, p0, M, toF, polyStraight: pts.map(toF) };
  }
  // build tile polygon (frac) and handles from state {preset, hand:{idx:[[dt,dn],..]}}
  function build(gid, lat, state) {
    const D = domain(gid, lat, state.preset || 0), E = D.edges, hand = state.hand || {}, handles = [];
    const len = (e) => Math.hypot(e.bc[0] - e.ac[0], e.bc[1] - e.ac[1]);
    const cartToF = D.toF, strPos = (e, t) => [e.ac[0] + (e.bc[0] - e.ac[0]) * t, e.ac[1] + (e.bc[1] - e.ac[1]) * t];
    const nrm = (e) => { const L = len(e); return [-(e.bc[1] - e.ac[1]) / L, (e.bc[0] - e.ac[0]) / L]; };
    // rep curve (cart control points incl endpoints) for rep edges
    const ctrl = {}; // idx -> {pts: cart control poly a..b, kind}
    for (const e of E) {
      const isRep = e.self || e.partner < 0 || e.idx < e.partner; if (!isRep) continue;
      if (e.self && e.det < 0) { ctrl[e.idx] = { pts: [e.ac, e.bc], kind: 'mirror' }; continue; }
      const L = len(e), n = nrm(e), u = [(e.bc[0] - e.ac[0]) / L, (e.bc[1] - e.ac[1]) / L];
      const ts = e.self ? [0.2, 0.4] : [0.25, 0.5, 0.75]; const hs = hand[e.idx] || [];
      const mine = ts.map((t, k) => { const d = hs[k] || [0, 0], s = strPos(e, t); return [s[0] + (u[0] * d[0] + n[0] * d[1]) * L, s[1] + (u[1] * d[0] + n[1] * d[1]) * L]; });
      ts.forEach((t, k) => handles.push({ edge: e.idx, k, t, cart: mine[k], str: strPos(e, t), u, n, L }));
      let P;
      if (e.self) { // point symmetry about midpoint
        const mid = strPos(e, 0.5); const refl = (p) => [2 * mid[0] - p[0], 2 * mid[1] - p[1]];
        P = [e.ac, ...mine, mid, ...mine.slice().reverse().map(refl), e.bc];
      } else P = [e.ac, ...mine, e.bc];
      ctrl[e.idx] = { pts: P, kind: e.self ? 'half' : 'free' };
    }
    // full curves (frac) for every edge
    const curves = E.map(() => null);
    for (const e of E) { const c = ctrl[e.idx]; if (!c) continue; curves[e.idx] = crsm(c.pts.map(cartToF), 8); }
    for (const e of E) {
      if (curves[e.idx]) continue; const rep = E[e.partner]; if (!rep || !curves[rep.idx]) { curves[e.idx] = [e.a, e.b]; continue; }
      // partner edge is rep's image under g^-1? rep=E_g' ; E_{g'^-1} = g'^-1(rep): rep.h maps rep -> this edge
      let pts = curves[rep.idx].map(p => app(rep.h, p)); const d0 = Math.hypot(pts[0][0] - e.a[0], pts[0][1] - e.a[1]);
      if (d0 > 1e-4) pts = pts.reverse(); curves[e.idx] = pts;
    }
    const poly = []; for (const e of E) { const c = curves[e.idx]; for (let i = 0; i < c.length - 1; i++) poly.push(c[i]); }
    return { poly, handles, edges: E, D };
  }
  const api = { build, domain, PRESETS };
  if (typeof module !== 'undefined') module.exports = api; else root.TL = api;
})(this);
