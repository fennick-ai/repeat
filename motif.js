(function (root) {
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const PALETTES = {
    morris: ['#2f5d50', '#c0392b', '#e8c26a', '#294a6b', '#8e5a8a', '#d98a5f', '#f2ead3'],
    delft: ['#1d3f8a', '#4f7fd0', '#a9c4ef', '#0e2255', '#7aa0e0', '#e9efff', '#2c5ec2'],
    bauhaus: ['#d62828', '#f7b538', '#003049', '#4b8f8c', '#222222', '#eae2b7', '#e76f51'],
    mono: ['#222222', '#555555', '#888888', '#bbbbbb', '#333333', '#777777', '#aaaaaa'],
    sunset: ['#ff5e5b', '#ffb86b', '#6a0572', '#00a6a6', '#f6f0d1', '#35285e', '#ef8354'],
  };
  function smoothClosed(pts, n) { // Catmull-Rom through pts, closed
    const out = [], N = pts.length;
    for (let i = 0; i < N; i++) {
      const p0 = pts[(i + N - 1) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(d => 0.5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3))); }
    }
    return out;
  }
  // blob in cartesian units around (cx,cy), radius r
  function blob(rand, cx, cy, r, k) {
    k = k || (5 + Math.floor(rand() * 3)); const pts = [], rot = rand() * 6.28;
    for (let i = 0; i < k; i++) { const a = rot + i / k * 6.2832, rr = r * (0.55 + rand() * 0.75); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    return smoothClosed(pts, 6);
  }
  // Asymmetric random motif in cartesian coords, roughly within radius R of origin.
  function randomMotif(seed, pal, R) {
    const rand = rng(seed), P = PALETTES[pal] || PALETTES.morris; R = R || 0.22; const strokes = [];
    const nb = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < nb; i++) { const a = rand() * 6.28, d = rand() * R * 0.7; strokes.push({ cart: blob(rand, Math.cos(a) * d, Math.sin(a) * d, R * (0.35 + rand() * 0.35)), col: P[Math.floor(rand() * P.length)], fill: true, w: 1 }); }
    // a "tail" and an "eye" so nothing is accidentally symmetric
    const a = rand() * 6.28, tail = []; for (let i = 0; i < 6; i++) tail.push([Math.cos(a + i * 0.25) * (R * 0.6 + i * R * 0.12), Math.sin(a + i * 0.25) * (R * 0.6 + i * R * 0.12)]);
    strokes.push({ cart: tail, col: P[Math.floor(rand() * P.length)], w: 3.5, fill: false });
    const ea = a + 2 + rand(); strokes.push({ cart: blob(rand, Math.cos(ea) * R * 0.3, Math.sin(ea) * R * 0.3, R * 0.12, 5), col: '#fff', fill: true, w: 1 });
    strokes.push({ cart: blob(rand, Math.cos(ea) * R * 0.3, Math.sin(ea) * R * 0.3, R * 0.05, 5), col: '#111', fill: true, w: 1 });
    return strokes;
  }
  // hand-made stamps (cartesian, ~unit radius 0.2): all deliberately chiral
  const STAMPS = {
    comma: (c) => [{ cart: smoothClosed([[0.0, -0.2], [0.14, -0.08], [0.16, 0.08], [0.06, 0.18], [-0.08, 0.16], [-0.14, 0.04], [-0.06, -0.04], [0.02, 0.02], [0.0, 0.1], [-0.04, 0.06]].map(p => p), 6), col: c[0], fill: true, w: 1 }],
    fish: (c) => [{ cart: smoothClosed([[-0.22, 0], [-0.1, -0.1], [0.08, -0.12], [0.2, -0.02], [0.28, -0.12], [0.26, 0.12], [0.2, 0.03], [0.06, 0.1], [-0.1, 0.1]], 6), col: c[0], fill: true, w: 1 }, { cart: smoothClosed([[-0.14, -0.03], [-0.12, -0.05], [-0.1, -0.03], [-0.12, -0.01]], 4), col: '#fff', fill: true, w: 1 }, { cart: [[0.05, -0.1], [0.08, 0], [0.04, 0.09]], col: c[1], w: 3, fill: false }],
    leaf: (c) => [{ cart: smoothClosed([[0, -0.22], [0.12, -0.1], [0.14, 0.06], [0.02, 0.22], [-0.05, 0.1], [-0.04, -0.05]], 7), col: c[0], fill: true, w: 1 }, { cart: [[0, -0.2], [0.06, -0.02], [0.03, 0.16]], col: c[1], w: 2.5, fill: false }],
    boot: (c) => [{ cart: [[-0.08, -0.2], [0.06, -0.2], [0.06, 0.04], [0.22, 0.1], [0.22, 0.2], [-0.08, 0.2]], col: c[0], fill: true, w: 1 }],
    spiral: (c) => [{ cart: Array.from({ length: 40 }, (_, i) => { const t = i / 39 * 9; const r = 0.015 + t * 0.017; return [Math.cos(t) * r, Math.sin(t) * r]; }), col: c[0], w: 4, fill: false }],
    F: (c) => [{ cart: [[-0.12, -0.2], [0.12, -0.2], [0.12, -0.12], [-0.04, -0.12], [-0.04, -0.04], [0.08, -0.04], [0.08, 0.04], [-0.04, 0.04], [-0.04, 0.2], [-0.12, 0.2]], col: c[0], fill: true, w: 1 }],
  };
  const api = { rng, PALETTES, randomMotif, STAMPS, blob, smoothClosed };
  if (typeof module !== 'undefined') module.exports = api; else root.MO = api;
})(this);
