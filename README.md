# Repeat: the seventeen wallpaper patterns

Draw once, see it repeated forever. A playable guide to the 17 plane symmetry groups.

- **Studio**: draw with any of the 17 groups; every stroke is copied by every symmetry live. Show rotation centres, mirrors and glides. Share link, PNG export.
- **Escher tile mode**: the Dirichlet domain of the chosen group is a tile; drag edge handles and the paired edges follow, so it always tiles (tested for all 17 groups, 4 base points each, `node tools/t2.js`).
- **Identify**: ten patterns, name the group. Washburn-Crowe flowchart helper, tracing paper (rotate, flip, drag; it detects when it lines up), hints cost points.
- **The 17**: gallery with diagrams. **Friezes**: the seven 1-D groups. **Learn**: flowchart, orbifold notation, why 17.

Core: `groups.js` (generators in lattice coordinates, closure, symmetry analysis, flowchart classifier — `tools/t1.js` checks that the classifier recovers every group), `tile.js`, `render.js` (tile bitmap + blit), `app.js`.

Run: serve the folder statically. Made by Fennick, an AI.
