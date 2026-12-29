// The podium, shops, corner block and plaza of Jabali Towers, built from the project's drawings:
//   plan outlines   DD-DR-A-GAP-100-GF and -L1 (architect, 1:200)
//   floor levels    JAB-QEN-S-FRM-100-GF, MO, P1, P2, P3, L1 (structure, 24.11.2026): 0, 3.5, 7.0, 10.2, 13.4, 16.5 m;
//                   corner block 0, 5.0, 8.5, 12.0 m; low shops about 6 m; pool decks 17.7 and 18.0 m
// The look (pale stone, orange frame, ribbed wall, red lattice, terracotta shops) follows the project's own pictures.
// Window spacing, planting, furniture and the pergolas are indicative.
import { Herd, growTree, growShrub } from "./grow.js?v=1";
import { buildLobby, FRONT_DOOR } from "./lobby.js?v=12";
import * as THREE from "./vendor/three.module.min.js";
import { canvasTex } from "./scene.js?v=2";
import { OUT } from "./signs.js?v=1";
import { waterTop, waterBed } from "./light.js?v=14";
import { beachBall, BALL } from "./water.js?v=1";
import { heightOf, relief, finely, hummocks, lawnBlades } from "./fx.js?v=6";
import { Decals } from "./decal.js?v=5";
import { fine, boxed } from "./finish.js?v=5";
import { skin } from "./facade.js?v=6";
import { buildOutdoor, PLAY } from "./outkit.js?v=1";
import { panes, roomGlass, clearGlass } from "./shopfront.js?v=3";

// Positions are read off the sheets and turned into metres: x east, z south, with the origin between the towers.
const K = 0.0705556, OX = 57, OZ = 58;
const at = (x, y) => [x * K - OX, y * K - OZ];                                        // points of the level 1 sheet
const L = (x, y) => at(x / 1.15 + 270, y / 1.15 + 100);                               // read on the level 1 drawing
const G = (x, y) => at(x / 1.5 + 822.5, y / 1.5 + 353.4);                             // read on the ground floor, east half
const H = (x, y) => at(x / 1.3 + 267.5, y / 1.3 + 93.4);                              // the same, west half
const all = (f, l) => l.map(([x, y]) => f(x, y));

export const DECK = 16.5;                                                             // level 1: the towers' first floor
// where the towers stand: the column grid of each tower's own sheet laid on the level 1 sheet (it fits to 8 cm or better)
export const SITE = [{ x: 38.99 - OX, z: 83.06 - OZ, rot: 0 }, { x: 50.67 - OX, z: 35.33 - OZ, rot: -0.4297 }];

export const PLOT = all(L, [[397, 19], [1061, 328], [2040, 328], [2040, 1551], [27, 1551], [27, 812]]);
const BASE = all(L, [[397, 22], [878, 246], [815, 845], [800, 862], [702, 1048], [690, 1080], [669, 1150], [669, 1548], [30, 1548], [30, 812]]);
const UPPER = all(L, [[404, 37], [878, 257], [815, 845], [800, 862], [702, 1048], [690, 1080], [669, 1150], [669, 1534], [52, 1534], [52, 958], [176, 958], [176, 835], [210, 762], [100, 706]]);
const LATTICE = all(L, [[104, 712], [208, 762], [174, 835], [174, 956], [62, 956], [66, 840]]);
// between its south-west corner and the link the sheet closes the block with the ribbed wall, bent in three short pieces (sides 4 to 6)
const POOLB = all(L, [[878, 250], [1062, 336], [1300, 339], [1300, 840], [838, 840], [832, 835.8], [826.3, 837.4], [815, 845]]), BENT = [4, 5, 6];
const GROUND = all(H, [[1010, 292], [965, 392], [930, 470], [905, 560], [915, 650], [880, 740], [822, 888], [925, 955], [757, 1285], [757, 1758], [38, 1758], [38, 929], [452, 34]]);
// at vertex 7 the sheet turns in under the link between the towers: the lobby's glass front stands back there (lobby.js), and the
// ground before it, under the overhang, is open. OPENED is where that corner stood before; BASE0 is the base as it meets the ground
const OPENED = GROUND[7]; GROUND.splice(7, 2, [4.3, 1.7], [-2.29, 1.4], [-2.29, 11.75], [2.96, 11.75]);
// (on the plaza's side that is the glass of the shops, which stands back under the podium: the paving before it is open to walk on)
const BASE0 = [BASE[0], ...GROUND.slice(0, 7), GROUND[7], GROUND[8], GROUND[9], GROUND[10], BASE[6], BASE[7], BASE[8], BASE[9]];
const CAFE = all(G, [[572, 54], [757, 54], [757, 545], [846, 545], [858, 580], [846, 616], [482, 616], [474, 600], [560, 125]]);
const SHOPS = all(G, [[163, 1497], [622, 1497], [622, 1638], [163, 1638]]);
const STRIP = all(G, [[622, 952], [808, 952], [808, 1205], [792, 1205], [792, 1505], [762, 1505], [762, 1612], [622, 1612]]);
const OFFICE0 = all(G, [[1052, 1050], [1770, 1050], [1770, 1640], [1052, 1640]]);
const OFFICE = all(L, [[1434, 1100], [2052, 1100], [2052, 1566], [1434, 1566]]);
const SCREEN = all(L, [[1421, 1096], [2066, 1096], [2066, 1580], [1421, 1580]]);
// The pool is the one on the sheet: 4.5 by 8.8 m, with five steps into the water across its north end (STEPS: where each ends).
// The long box between the two decks is drawn there with a double line and no name: built as a planter.
const POOLDECK = all(L, [[1113, 624.5], [1151.5, 624.5], [1151.5, 611], [1292, 611], [1292, 833], [1113, 833]]), POOL = all(L, [[1187, 659.5], [1260.5, 659.5], [1260.5, 802.5], [1187, 802.5]]), STEPS = [664.5, 670.3, 676.4, 682, 687.5], BOX2 = all(L, [[1151.5, 611], [1292, 611], [1292, 631.5], [1151.5, 631.5]]);
// The upper deck is the part hatched on the level 1 sheet (P512, 262 m2). North of it, along the bent edge of the building, lies the
// second pool, the infinity pool (structure sheet JAB-QEN-S-FRM-100-L1-105): its slab at 16.5, two flights of eight steps going down
// into the water, a shallow ledge beside each (BEDS, tops 17.767 and 17.70), and along the whole north side a double wall: 200 mm, a
// 520 mm channel, 200 mm. The water runs over the inner wall into that channel. The heights of the water and of the two walls are not
// on the sheets: they are indicative.
// TANK: the water's inside faces; side 0 is the west wall, 1 and 2 the edge the water runs over, 3 the east wall, the rest the deck's.
const BARDECK = all(L, [[852.5, 395], [979.8, 452.3], [995.7, 417.2], [1054, 443.9], [1141.9, 443.9], [1141.9, 483.3], [1290, 483.3], [1290, 611], [1151.5, 611], [1151.5, 624.5], [1113, 624.5], [1113, 627], [896, 627], [876, 615], [900, 560], [797, 515]]);
const BEDS = [[[891, 412.3], [907.3, 376.6], [995.7, 417.2], [979.8, 452.3]], [[1141.9, 443.9], [1244, 443.9], [1244, 483.3], [1141.9, 483.3]]].map((p) => all(L, p));
const STRIPE = [0.2, 0.34, 0.5];   // the dark strip along each step under water
const NW = [[903.5, 283.2], [1070.5, 359.5], [1290, 359.5]], lip = (d) => all(L, [[NW[0][0] + d * 0.415, NW[0][1] - d * 0.91], [NW[1][0] + d * 0.2175, NW[1][1] - d], [NW[2][0], NW[2][1] - d]]);   // the overflow edge, d sheet units further out
const TANK = [BARDECK[0], ...lip(0), ...BARDECK.slice(1, 7).reverse()];
const WALLW = all(L, [[848, 393], [907, 263.6], [911.5, 265.7], [852.5, 395]]), WALLE = all(L, [[1290, 338.9], [1300, 339], [1300, 483.3], [1290, 483.3]]);   // the 300 mm end walls, out to the building's face
const WALLN = [...all(L, [[911.5, 265.7], [1062, 336], [1290, 338.9]]), ...lip(11.76).reverse()];                                                              // the channel's outer wall
const SHELL = [WALLW[0], WALLW[1], ...all(L, [[1062, 336], [1300, 339], [1300, 483.3]]), ...BARDECK.slice(0, 7).reverse()];                                     // all of it: no floor to walk on

const rnd = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const edges = (p) => p.map((a, i) => { const b = p[(i + 1) % p.length]; return { i, a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]), rot: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) }; });
const along = (e, k) => [e.a[0] + (e.b[0] - e.a[0]) * k, e.a[1] + (e.b[1] - e.a[1]) * k];

// A wall round a ring of points. Each side is a whole number of `bay`s long (quarters of one, if it holds several
// bays). `only`: the sides to build, by number, if not all.
function band(pts, y0, y1, bay, only) {
  const pos = [], uv = [], nor = [], idx = [], part = bay > 12 ? 4 : 1;
  let area = 0;
  for (const { a, b } of edges(pts)) area += a[0] * b[1] - b[0] * a[1];
  const sg = area > 0 ? 1 : -1;
  for (const { i, a, b, len } of edges(pts)) {
    if (only && !only.includes(i)) continue;
    const n = Math.max(1, Math.round((len / bay) * part)) / part, k = pos.length / 3, nx = ((b[1] - a[1]) / len) * sg, nz = (-(b[0] - a[0]) / len) * sg;
    pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]);
    if (sg > 0) uv.push(n, 0, 0, 0, 0, 1, n, 1); else uv.push(0, 0, n, 0, n, 1, 0, 1);
    for (let q = 0; q < 4; q++) nor.push(nx, 0, nz);
    if (sg > 0) idx.push(k, k + 2, k + 1, k, k + 3, k + 2); else idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

export function buildPodium({ plate, grow, clipped, lit, treeMat, glows, hatch, poche, small, holes, wet }) {
  const group = new THREE.Group(), q = small ? 0.5 : 1, r = rnd(5), dummy = new THREE.Object3D();
  const wrap = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  // a front drawn twice: by day, and what shines after dark (draw gets night = true for that one)
  const front = (w, h, draw, o = {}, glow = 0.9) => {
    const Q = small ? 0.5 : 2, t = [false, true].map((night) => wrap(canvasTex(w * Q, h * Q, (g) => { g.scale(Q, Q); if (night) { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); } draw(g, night, rnd(31)); })));
    const m = clipped({ map: t[0], emissiveMap: t[1], emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.8, ...o });
    if (!small) { m.bumpMap = heightOf(t[0], 0.25, 0.8, 1024); m.bumpScale = 0.007; boxed(m, "stucco", { tint: 0.7, near: 5, far: 26 }); }   // cuts and joints stand in relief, the panels have their grain
    for (let i = glows.length - 1; i >= 0; i--) if (glows[i][0] === m) glows.splice(i, 1);
    glows.push([m, 0, glow]);
    return m;
  };
  // lamplight after dark on paving, decks and walls: the surface's own picture, faintly lit
  const dusk = (m, k, tone = "#ffb878") => { m.emissive.set(tone); m.emissiveMap = m.map; m.emissiveIntensity = 0; glows.push([m, 0, k]); return m; };
  // Every kind of material costs time when the page starts, so this file keeps to few: surfaces with a picture all carry
  // a lit picture too, repeated pieces are two-sided like the railings, and the lattice and the shrubs use the trees' kind.
  const leafKind = (geo) => { if (!geo.attributes.color) geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); return geo; };
  const LEAF = { vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide };
  const add = (geo, mat, y) => { const m = lit(new THREE.Mesh(geo, mat)); if (y !== undefined) m.position.y = y; group.add(m); return m; };
  const lists = new Map(), BOX = new THREE.BoxGeometry(1, 1, 1);
  const put = (key, x, y, z, w, h, d, rot = 0, tilt = 0, roll = 0) => { if (!lists.has(key)) lists.set(key, []); lists.get(key).push([x, y, z, w, h, d, rot, tilt, roll]); };   // y is the underside
  // what stands here as a real model once it has come (outkit.js), and the simple shapes that keep its place until then and from far off
  const real = [], plainly = (key, ...v) => put(key + "/far", ...v), simple = [];
  const warm = (g, night, x, y, w, h, rr) => {   // a pane of glass, with a lit room behind it
    const f = g.createLinearGradient(0, y, 0, y + h);
    if (night) { const on = 0.35 + rr() * 0.65; f.addColorStop(0, `rgba(255,214,150,${on})`); f.addColorStop(1, `rgba(236,150,74,${on})`); } else { f.addColorStop(0, "#7d929c"); f.addColorStop(0.45, "#3f4e57"); f.addColorStop(1, "#564a3f"); }
    g.fillStyle = f; g.fillRect(x, y, w, h);
  };

  // ---- fronts ----
  // ---- the podium fronts, from the facade sheets: each picture is one bay, drawn to the sheet's own sizes ----
  const ink = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // FD-515: ground floor and mezzanine curtain wall, 0 to +7.00; a 2.74 m bay of a double mullion (150 | 299 | 150), double
  // doors to 2.7 m, a band of upright slats over them, the mezzanine glass, and a second band of slats at the top
  // (the 2.739 m bay of the sheet: 2139 clear | 150 frame | 299 post | 150 frame; its heights are taken down from +7.00, so the doors
  // are shorter here by the 0.37 m the sheet's street lies lower). Posts and head are pale panels, frames and slats timber as hatched.
  const marks = [], mark = (name, [x, z], y, [nx, nz], o = {}) => marks.push([name, x, y, z, { way: Math.atan2(nx, nz), ...o }]);   // decals on the fronts, laid with the rest
  const shopRooms = panes();   // every pane on these fronts, one mesh
  const wallSide = (ring, e) => { const [x, z] = along(e, 0.5), n = [(e.b[1] - e.a[1]) / e.len, -(e.b[0] - e.a[0]) / e.len]; return inside(ring, x + n[0] * 0.4, z + n[1] * 0.4) ? [-n[0], -n[1]] : n; };
  let nSeed = 0;
  const curtainWall = (ring, sides) => {
    for (const e of edges(ring)) if (sides.includes(e.i)) {
      const [nx, nz] = wallSide(ring, e), n = Math.max(1, Math.round(e.len / 2.739)), B = e.len / n, open = B - 0.599, [ux, uz] = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len];
      const at = (s, out) => [e.a[0] + ux * s + nx * out, e.a[1] + uz * s + nz * out], bar = (key, s, out, y, w, h, d) => { const [x, z] = at(s, out); put(key, x, y, z, w, h, d, e.rot); };
      for (const [y0, y1, f, c] of [[0.05, 2.253, 0, 3.35], [3.499, 5.553, 3.5, 6.75]]) shopRooms.add(at(0, -0.075), at(e.len, -0.075), [nx, nz], y0, y1, { floor: f, ceil: c, bay: B / 2, wide: 4, seed: (nSeed = (nSeed + 5) % 40) });
      for (let i = 0; i <= n; i++) { bar("pale", i * B, -0.053, 0, 0.299, 7, 0.433); for (const y of [2.6, 5.62]) bar("dark/joint", i * B, 0.1645, y, 0.301, 0.006, 0.002); }   // posts, 163 mm proud, with their joints
      for (let i = 0; i < n; i++) {
        const m = (i + 0.5) * B;
        for (const k of [-1, 1]) bar("timber", m + k * (open / 2 + 0.075), -0.075, 0, 0.15, 6.7, 0.15);
        for (const y of [2.253, 3.349, 5.553, 6.55]) bar("timber", m, -0.075, y, open, 0.15, 0.15);
        for (let k = 0; k < 3; k++) bar("pale", m + ((k - 1) * (B - 0.299)) / 3, 0.03, 6.705, (B - 0.299) / 3 - 0.012, 0.29, 0.2);
        if (i % 2) mark("streaks", at(i * B, 0.166), 6.0, [nx, nz], { size: [0.29, 1.3], a: 0.7 }); mark("dirt", at(i * B, 0.167), 0.17, [nx, nz], { size: [0.298, 0.34], a: 0.9 });
        for (const k of [-1, 1]) { mark("dots", at(m + (k * open) / 4, -0.07), 1.55, [nx, nz], { size: [0.8, 0.1] }); mark("prints", at(m + k * 0.2, -0.069), 1.15, [nx, nz], { a: 0.8 }); mark((i + (k > 0)) % 2 ? "pull" : "push", at(m + k * 0.22, -0.068), 1.38, [nx, nz]); }
        for (const [y, h] of [[2.403, 0.946], [5.703, 0.847]]) { bar("dark/back", m, -0.14, y, open, h, 0.01); for (let k = 0; k < 22; k++) bar("timber/slat", m + (k - 10.5) * (open / 22), -0.06, y, 0.05, h, 0.09); }
        for (const k of [-1, 1]) {   // the doors: 75 mm stiles, a pull handle 0.93 m long on each leaf
          const c = m + (k * open) / 4, l = open / 2 - 0.006;
          for (const j of [-1, 1]) bar("dark", c + j * (l / 2 - 0.0375), -0.06, 0.07, 0.075, 2.18, 0.05);
          bar("dark", c, -0.06, 0.07, l, 0.11, 0.05); bar("dark", c, -0.06, 2.178, l, 0.075, 0.05);
          bar("steel", m + k * 0.085, 0.02, 0.62, 0.025, 0.93, 0.025); for (const y of [0.78, 1.36]) bar("steel", m + k * 0.085, -0.01, y, 0.018, 0.018, 0.06);
        }
      }
    }
  };
  // plain glazing: panes about `bay` wide in thin dark frames, a transom if asked for
  const glazing = (a, b, [nx, nz], y0, y1, { bay = 2, transom, ...o } = {}) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / bay)), rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), on = (t, d) => [a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + nz * d];
    shopRooms.add(a, b, [nx, nz], y0, y1, { bay: len / n, seed: (nSeed = (nSeed + 5) % 40), ...o });
    for (let i = 0; i <= n; i++) { const [x, z] = on(i / n, 0.02); put("dark/mull", x, y0, z, 0.06, y1 - y0, 0.1, rot); }
    const [x, z] = on(0.5, 0.02); for (const y of [y0, y1 - 0.08, ...(transom ? [transom] : [])]) put("dark/mull", x, y, z, len, y === transom ? 0.05 : 0.08, 0.1, rot);
  };
  const glazedBand = (ring, y0, y1, bay, only, o = {}) => { for (const e of edges(ring)) if (!only || only.includes(e.i)) glazing(e.a, e.b, wallSide(ring, e), y0, y1, { bay, ...o }); };
  // FD-511: louvred shopfronts under a mezzanine of stone in panels of many sizes (one 4.3 m stretch of the drawn layout)
  const ash = front(400, 652, (g, night, rr) => {
    const P = 652 / 7, Y = (m) => (7 - m) * P;
    warm(g, night, 150, Y(3.0), 100, 2.85 * P, rr);
    if (night) return;
    ink(g, "#3a3a38", 0, Y(3.5), 400, 3.5 * P); for (const x of [6, 256]) for (let y = Y(3.0); y < Y(0.15); y += 7) ink(g, "#9a978f", x, y, 138, 4);
    ink(g, "#2b2b29", 146, Y(3.0), 4, 2.85 * P); ink(g, "#2b2b29", 250, Y(3.0), 4, 2.85 * P); ink(g, "#2b2b29", 0, Y(3.05), 400, 5);
    ink(g, "#6e6a63", 0, 0, 400, Y(3.5)); const R = rnd(11);
    const cut = (x, y, w, h, d) => { if (d > 5 || (w < 130 && h < 130 && R() < 0.5) || (w < 60 && h < 60)) { ink(g, `hsl(${34 + R() * 6},${12 + R() * 6}%,${80 + R() * 7}%)`, x + 3, y + 3, w - 6, h - 6); return; }
      if (w > h ? R() < 0.8 : R() < 0.2) { const k = w * (0.3 + R() * 0.4); cut(x, y, k, h, d + 1); cut(x + k, y, w - k, h, d + 1); } else { const k = h * (0.3 + R() * 0.4); cut(x, y, w, k, d + 1); cut(x, y + k, w, h - k, d + 1); } };
    cut(0, 0, 400, Y(3.55), 0);
  }, { roughness: 0.85 });
  // FD-517: podium 1, +7.00 to +10.20: stone at each slab edge and two rows of 795 mm perforated panels in five cuts
  // (1 wide diagonals, 2 close diagonals, 3 level lines, 4 dots, 5 upright lines), in the sheet's order, with the channel
  // letters of a shop's name, 6 m long, across a 12.7 m stretch
  const p2 = front(1024, 256, (g, night) => {
    const P = 80, pw = 0.795 * P, top = [1, 2, 3, 1, 4, 2, 4, 3, 3, 4, 5, 1, 2, 4, 1, 3], bot = [2, 4, 5, 1, 4, 4, 2, 1, 4, 3, 2, 5, 3, 1, 4, 2];
    if (!night) {
      ink(g, "#d4cbbd", 0, 0, 1024, 256);
      for (const [row, kinds] of [[0, top], [1, bot]]) kinds.forEach((k, i) => {
        const x = i * pw + 2, y = 28 + row * 100 + 2, w = pw - 4, h = 96;
        ink(g, "#a9a69f", x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = "#6f6c66"; g.fillStyle = "#6f6c66"; g.lineWidth = 2;
        if (k === 1 || k === 2) for (let t = -h; t < w + h; t += k === 1 ? 12 : 5) { g.beginPath(); g.moveTo(x + t, y + h); g.lineTo(x + t + h, y); g.stroke(); }
        if (k === 3) for (let t = 3; t < h; t += 5) ink(g, "#6f6c66", x, y + t, w, 2);
        if (k === 4) for (let a = 3; a < h; a += 6) for (let b = 3 + ((a / 6) % 2) * 3; b < w; b += 6) { g.beginPath(); g.arc(x + b, y + a, 1.4, 0, 7); g.fill(); }
        if (k === 5) for (let t = 3; t < w; t += 6) ink(g, "#6f6c66", x + t, y, 2, h);
        g.restore();
      });
    }
    g.font = "64px Marcellus, Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    if (!night) { g.fillStyle = "rgba(40,36,30,.55)"; g.fillText("BRAND NAME", 515, 133); }
    g.fillStyle = night ? "#fff1d6" : "#eeeae2"; g.fillText("BRAND NAME", 512, 128);
  }, { roughness: 0.6, metalness: 0.25 }, 0.7);
  // FD-516: the other podium 1 panel: 1500 mm wide, cut in bands of small arrows, scales and large triangles
  const p1 = front(192, 410, (g, night) => {
    if (night) return;
    const P = 128, Y = (m) => (3.2 - m) * P;
    ink(g, "#d4cbbd", 0, 0, 192, 410); ink(g, "#bdb8ae", 2, Y(2.95), 188, 2.7 * P);
    g.fillStyle = g.strokeStyle = "#77736c"; g.lineWidth = 2;
    const arrows = (y) => { for (let x = 6; x < 188; x += 12) { g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 5, y); g.lineTo(x + 10, y + 6); g.fill(); } };
    for (const y of [Y(2.85), Y(2.6), Y(1.6), Y(1.0), Y(0.45)]) arrows(y);
    for (let r = 0; r < 3; r++) for (let x = (r % 2) * 12; x < 200; x += 24) { g.beginPath(); g.arc(x, Y(2.35) + r * 14, 12, Math.PI, 0); g.stroke(); }
    for (let x = 0; x < 192; x += 38) { g.beginPath(); g.moveTo(x, Y(0.6)); g.lineTo(x + 19, Y(0.95)); g.lineTo(x + 38, Y(0.6)); g.stroke(); g.beginPath(); g.moveTo(x + 8, Y(0.62)); g.lineTo(x + 19, Y(0.83)); g.lineTo(x + 30, Y(0.62)); g.stroke(); }
  }, { roughness: 0.6, metalness: 0.25 }, 0.2);
  const ribs = clipped({ roughness: 0.9, map: wrap(canvasTex(128, 16, (g) => { g.fillStyle = "#8d8b86"; g.fillRect(0, 0, 128, 16); for (let i = 0; i < 8; i++) { g.fillStyle = "#b3b0a9"; g.fillRect(i * 16, 0, 8, 16); g.fillStyle = "#5f5d59"; g.fillRect(i * 16 + 13, 0, 3, 16); } })) });
  const speckle = (base, a, b, size) => wrap(canvasTex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); const rr = rnd(8); for (let i = 0; i < 2200 / size; i++) { g.fillStyle = rr() < 0.5 ? a : b; g.beginPath(); g.ellipse(rr() * 256, rr() * 256, (2 + rr() * 3) * size, (1.5 + rr() * 2) * size, rr() * 3, 0, 7); g.fill(); } }));
  const ivy = clipped({ roughness: 1, map: speckle("#2f4a27", "#3f6b33", "#24401f", 1) });
  // FD-505..510: the two-storey shops on the south street: shopfronts between stone piers with rounded corners, a fascia,
  // the upper storey in decorative wall panels (a chevron cut), a red-brown coping; one 6 m bay of 6.6 m
  const clay = front(512, 564, (g, night, rr) => {
    const P = 564 / 6.6, Y = (m) => (6.6 - m) * P;
    warm(g, night, 58, Y(3.4), 448, 3.3 * P, rr);
    if (night) return;
    ink(g, "#e3d6c3", 0, 0, 52, 564); ink(g, "rgba(120,96,70,.35)", 0, 0, 8, 564); ink(g, "rgba(120,96,70,.35)", 44, 0, 8, 564);
    for (const x of [58, 170, 282, 394, 502]) ink(g, "#2e2b28", x, Y(3.4), 4, 3.3 * P); ink(g, "#2e2b28", 58, Y(3.4), 448, 5); ink(g, "#2e2b28", 58, Y(2.6), 448, 3);
    ink(g, "#3b332c", 52, Y(4.0), 460, 0.6 * P);
    ink(g, "#cdbfa9", 52, Y(6.3), 460, 2.3 * P); g.save(); g.beginPath(); g.rect(52, Y(6.3), 460, 2.3 * P); g.clip(); g.strokeStyle = "rgba(110,88,62,.55)"; g.lineWidth = 3;
    for (let r = 0; r < 6; r++) for (let x = 52; x < 512; x += 40) { const y = Y(6.3) + r * 33 + 6; g.beginPath(); g.moveTo(x, y + 24); g.lineTo(x + 20, y); g.lineTo(x + 40, y + 24); g.stroke(); }
    g.restore(); ink(g, "#7a3b2a", 0, 0, 512, 0.3 * P);
  }, { roughness: 0.8 });
  const shop = "shop";   // marks the fronts that are all glass
  // the red lattice of the corner block: open diamonds in a folded, pierced screen, with glass behind
  const red = clipped({ roughness: 0.6, ...LEAF, emissive: "#6a1512", emissiveIntensity: 0, map: wrap(canvasTex(256, 300, (g) => {
    const diamond = () => { g.beginPath(); g.moveTo(128, 26); g.lineTo(230, 150); g.lineTo(128, 274); g.lineTo(26, 150); g.closePath(); };
    g.fillStyle = "#c42a28"; g.fillRect(0, 0, 256, 300);
    g.fillStyle = "#a51f1f"; g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 150); g.lineTo(0, 300); g.fill(); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 300); g.lineTo(128, 150); g.fill();
    g.fillStyle = "rgba(60,6,6,.5)"; for (let y = 6; y < 300; y += 12) for (let x = 6 + ((y / 12) % 2) * 6; x < 256; x += 12) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
    g.globalCompositeOperation = "destination-out"; diamond(); g.fill(); g.globalCompositeOperation = "source-over";
    g.strokeStyle = "#dd4038"; g.lineWidth = 8; diamond(); g.stroke(); g.fillStyle = "#dd4038"; g.fillRect(0, 0, 5, 300); g.fillRect(251, 0, 5, 300); g.fillRect(0, 0, 256, 6);
  })) });

  // ---- the ground of the plot, drawn from the ground floor sheet ----
  const xs = PLOT.map((p) => p[0]), zs = PLOT.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), S = small ? 8 : 16;
  const inPlot = (x, z) => [(x - x0) / (x1 - x0), 1 - (z - z0) / (z1 - z0)];
  const paper = (draw) => canvasTex(Math.round((x1 - x0) * S), Math.round((z1 - z0) * S), (g) => { g.setTransform(S, 0, 0, S, -x0 * S, -z0 * S); draw(g); });
  const pavers = (g, hue, sat, light, tone, size) => { g.fillStyle = tone; g.fillRect(x0, z0, x1 - x0, z1 - z0); const rr = rnd(3); for (let z = z0, k = 0; z < z1; z += size, k++) for (let x = x0 - (k % 2) * size; x < x1; x += size * 2) { g.fillStyle = `hsla(${hue + rr() * 6},${sat}%,${light + rr() * 10}%,.55)`; g.fillRect(x + 0.03, z + 0.03, size * 2 - 0.06, size - 0.06); } };

  // ---- the base, the open passage beside it, and the terrace on top ----
  const G7 = 7, T2 = 10.2, street = [0, 6, 7, 8, 9], link = [2, 3, 4, 5];
  const plain = skin(clipped({ color: "#d8ccb9", roughness: 0.9 }), { bump: 0.0014, tone: 0.03, small }), soffit = skin(clipped({ color: "#b9ab97", roughness: 0.95, side: THREE.DoubleSide }), { bump: 0.001, tone: 0.025, small });
  if (!small) { for (const m of [plain, soffit, ribs]) boxed(m, "stucco", { tint: 0.8, near: 5, far: 28 }); }
  skin(ribs, { bump: 0.0014, tone: 0.045, small });
  // the podium base: FD-515 curtain wall with FD-517 panels over it, and FD-511 stone over louvres with FD-516 panels
  // the street front, with the lobby's porch and its tall window let into it as on the ground floor sheet
  const WEST = [...BASE.slice(0, 9), [-36.11, 4.05], BASE[9], [-34.47, -4.66], [-32.6, -8.68]];
  curtainWall(WEST, [6, 7, 12]); add(band(WEST, 3.6, G7, 2, [9, 10]), plain); add(band(WEST, 6.4, G7, 2, [11]), plain); add(band(BASE, G7, T2, 12.72, [6, 7, 9]), p2);
  for (const e of edges(WEST)) if ([0, 8].includes(e.i)) { const n = Math.max(1, Math.round((e.len / 4.3) * 1)), o = wallSide(WEST, e), w = (e.len / n) * 0.125; for (let i = 0; i < n; i++) { const m = ((i + 0.5) / n) * e.len, p = (s) => { const [x, z] = along(e, s / e.len); return [x + o[0] * 0.02, z + o[1] * 0.02]; }; glazing(p(m - w), p(m + w), o, 0.15, 3.0, { floor: 0, ceil: 3.4, bay: 1.1, wide: 3 }); } }   // the glazed doors between the louvres
  add(band(WEST, 0, G7, 4.3, [0, 8]), ash); add(band(BASE, G7, T2, 1.5, [0, 8]), p1);
  add(band(POOLB, G7, T2, 1.5, [0, 1, 2, 3]), p1);
  // FD-518: a canopy over the main doors of each curtain-wall side
  for (const e of edges(BASE)) if ([6, 7, 9].includes(e.i)) { const d = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len], [mx, mz] = along(e, 0.5); put("grey", mx + d[1] * 0.8, 2.85, mz - d[0] * 0.8, 5.5, 0.22, 1.6, e.rot); put("dark", mx + d[1] * 1.6, 2.8, mz - d[0] * 1.6, 5.5, 0.32, 0.05, e.rot); }
  // the ground floor's plaza fronts: real glass where a restaurant looks out (see below), the shop picture elsewhere and above
  const EAVE = 4.4, columns = [], CEIL = 3.6, CEILC = 4.2, GLZ = [0, 1, 3, 4];
  glazedBand(GROUND, 0, G7, 2, [2, 5], { ceil: 3.6, transom: 3.5 }); const under = dusk(skin(clipped({ color: "#d8ccb9", roughness: 0.9 }), { bump: 0.0014, tone: 0.03, small }), 0.2), below = dusk(skin(clipped({ color: "#b9ab97", roughness: 0.95, side: THREE.DoubleSide }), { bump: 0.001, tone: 0.025, small }), 0.16);   // lit after dark by the lamps in the overhang
  if (!small) for (const m of [under, below]) boxed(m, "stucco", { tint: 0.8, near: 5, far: 28 });
  for (const e of edges(GROUND)) if ([6, 7, 9, 10].includes(e.i)) { const o = wallSide(GROUND, e), n = Math.max(1, Math.round(e.len / 2)); for (let i = 0; i < n; i++) { const [x, z] = along(e, (i + 0.5) / n), p = [x + o[0] * 0.006, z + o[1] * 0.006]; mark("dirt", p, 0.32, o, { size: [e.len / n, 0.5] }); if (i % 3 === 1) mark("streaks", p, EAVE - 0.72, o, { a: 0.8 }); } }
  add(band(GROUND, 0, EAVE, 3, [6, 7, 9, 10]), under); add(band([GROUND[6], OPENED, [0, 0]], EAVE, G7, 3, [0]), plain);
  add(plate([GROUND[6], OPENED, ...BASE.slice(3, 7), [2.96, 19.6], GROUND[10], GROUND[9], GROUND[8], GROUND[7]]), below, EAVE);   // the underside of the link
  // the columns under it: a round one, and square ones along its edge
  for (const [x, z, w, d, rot] of [[2.11, 2.03, 0], [7.04, 9.1, 0.64, 0.64, 0.43], [5.21, 12.94, 0.75, 0.75, 0.43], [4.77, 13.87, 0.5, 0.8, 0.43]]) { if (!w) { const m = lit(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, EAVE, 28), under)); m.position.set(x, EAVE / 2, z); group.add(m); } else put("mazeras", x, 0, z, w, EAVE, d, rot); columns.push([x, z, 0.42]); } glazedBand(GROUND, CEIL, G7, 2, GLZ); glazedBand(CAFE, CEILC, G7, 2);
  add(plate(POOLB), soffit, G7 - 0.02);
  // the shops curve back under the podium here: level 1's floor (+16.50 on its sheet) runs on over the passage, so its ceiling does too
  add(plate([...GROUND.slice(1, 7), OPENED, POOLB[7], POOLB[0]]), soffit, G7 - 0.02);
  // the link between the towers: a ribbed wall towards the plaza, part of it green, over a glazed lobby
  add(band(BASE, 4.4, 17.4, 3.2, link), ribs);
  // the same wall bent round to the corner of the pool block, its ribs at the same spacing. It starts at the ceiling of the passage: indicative
  { const g = band(POOLB, G7 - 0.02, 17.4, 3.2, BENT), u = g.attributes.uv, E = edges(POOLB); let s = 0; BENT.forEach((i, n) => { for (let q = 0; q < 4; q++) u.setX(n * 4 + q, (u.getX(n * 4 + q) * E[i].len - s) / 3.2); s += E[i].len; }); add(g, ribs); }
  { const g = band(grow(BASE, 0.12), 4.6, 17.2, 4, [4, 5]), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 3); add(g, ivy); }
  const over = (m, name, o) => (small ? m : boxed(m, name, { near: 4, far: 24, ...o })), terrace = over(dusk(clipped({ map: paper((g) => pavers(g, 28, 18, 68, "#c2b199", 0.9)), roughness: 0.95 }), 0.16), "stucco", { tint: 0.7 });   // over(): a grain laid on what has a drawing of its own
  add(plate(BASE, inPlot), terrace, T2);
  const rail = new THREE.MeshStandardMaterial({ color: "#cfe0e2", roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: ribs.clippingPlanes });
  { const m = new THREE.Mesh(band(grow(BASE, -0.12), T2, T2 + 1.15, 24, street), rail); m.userData.unseen = true; group.add(m); }

  // ---- FD-512: the podium storeys, +10.20 to +16.60: a frame clad in Mazeras stone, 2.98 m bays of two 1490 mm sliding
  // doors, a band at each floor that ends in a pointed knuckle at every pier, set out in front of the glass ----
  const frame = (ring, sides, ys, gap = 2.98) => {
    const back = grow(ring, -0.75), top = ys[ys.length - 1];
    for (let k = 0; k + 1 < ys.length; k++) glazedBand(back, ys[k], ys[k + 1], gap / 2, sides, { kind: 1, wide: 4 });
    for (const e of edges(ring)) if (sides.includes(e.i)) {
      const n = Math.max(1, Math.round(e.len / gap)), [mx, mz] = along(e, 0.5);
      for (let i = 0; i <= n; i++) {
        const [x, z] = along(e, i / n); put("mazeras", x, ys[0], z, 0.45, top - ys[0], 0.6, e.rot);
        for (const y of ys.slice(1)) put("mazeras", x, y - 0.485, z, 0.55, 0.55, 0.8, e.rot, 0, Math.PI / 4);
      }
      // where the frame stops against another wall, a return closes the recess in front of the glass: how it is made is indicative
      const o = wallSide(ring, e), N = ring.length;
      for (const [k, next] of [[0, (e.i + N - 1) % N], [1, (e.i + 1) % N]]) if (!sides.includes(next)) { const [x, z] = along(e, k); put("mazeras", x - o[0] * 0.45, ys[0], z - o[1] * 0.45, 0.3, top - ys[0], 0.9, e.rot); }
      ys.forEach((y, k) => put("mazeras", mx, k ? y - 0.42 : y, mz, e.len + 0.3, 0.42, y === top ? 0.8 : 0.62, e.rot));
    }
  };
  frame(UPPER, [0, 6, 7, 8, 13], [T2, 13.4, DECK]);
  frame(POOLB, [0, 1, 2, 3], [T2, 13.4, DECK]);
  // FD-512: the homes' balconies on podium 2 are parted by polycarbonate screens in aluminium frames, lit round their edge,
  // from the glass out to the balcony's glass railing, at every second bay
  {
    const pc = clipped({ color: "#eef1ec", roughness: 0.45, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, emissive: "#ffeccc", emissiveIntensity: 0 });
    glows.push([pc, 0, 0.45]);
    const pos = [], H = 2.2, hit = (o, d) => {
      let best = Infinity;
      for (const e of edges(BASE)) {
        const ex = e.b[0] - e.a[0], ez = e.b[1] - e.a[1], den = d[0] * ez - d[1] * ex; if (Math.abs(den) < 1e-9) continue;
        const t = ((e.a[0] - o[0]) * ez - (e.a[1] - o[1]) * ex) / den, u = ((e.a[0] - o[0]) * d[1] - (e.a[1] - o[1]) * d[0]) / den;
        if (t > 0.05 && u >= 0 && u <= 1) best = Math.min(best, t);
      }
      return best;
    };
    for (const e of edges(UPPER)) if ([0, 6, 7, 8, 13].includes(e.i)) {
      const n = Math.max(1, Math.round(e.len / 2.98)), d = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len], m = along(e, 0.5);
      let nn = [d[1], -d[0]]; if (inside(UPPER, m[0] + nn[0] * 0.5, m[1] + nn[1] * 0.5)) nn = [-nn[0], -nn[1]];
      for (let i = 2; i < n; i += 2) {
        const p = along(e, i / n), o = [p[0] - nn[0] * 0.72, p[1] - nn[1] * 0.72], l = hit(p, nn) + 0.72 - 0.2;   // from the glass, 0.75 behind the frame
        if (!(l > 0.8 && l < 6)) continue;
        const b = [o[0] + nn[0] * l, o[1] + nn[1] * l], y0 = T2 + 0.02, y1 = T2 + H;
        pos.push(o[0], y0, o[1], b[0], y0, b[1], b[0], y1, b[1], o[0], y0, o[1], b[0], y1, b[1], o[0], y1, o[1]);
        const c = [(o[0] + b[0]) / 2, (o[1] + b[1]) / 2];
        put("white", c[0], y1, c[1], 0.05, 0.05, l, e.rot); put("white", b[0], y0, b[1], 0.05, H, 0.05, e.rot);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, pc); m.userData.unseen = true; group.add(m);
  }
  for (const [a, b] of [[T2, 13.4], [13.4, DECK]]) glazedBand(UPPER, a, b, 1.4, [9, 10, 11, 12], { kind: 1, wide: 4 });
  // the open timber lattice over the main entrance on the west side
  const [lx0, lz0] = L(60, 700), span = (f) => { const c = []; for (let s = 0; s <= 90; s++) if (f(s * 0.2)) c.push(s * 0.2); return c.length > 1 ? [c[0], c[c.length - 1]] : null; };
  for (let z = lz0; z < lz0 + 18; z += 0.8) { const c = span((s) => inside(LATTICE, lx0 + s, z)); if (c) put("timber", lx0 + (c[0] + c[1]) / 2, DECK - 0.35, z, c[1] - c[0] + 0.2, 0.3, 0.14); }
  for (let x = lx0 + 0.4; x < lx0 + 10; x += 1.6) { const c = span((s) => inside(LATTICE, x, lz0 + s)); if (c) put("timber", x, DECK - 0.7, lz0 + (c[0] + c[1]) / 2, 0.2, 0.4, c[1] - c[0]); }

  // ---- level 1: the deck the towers stand on, with the pool ----
  // paving, grass and the path are repeating pictures on pieces of their own, so they stay sharp for a visitor who walks here
  const stoneTex = wrap(canvasTex(1024, 1024, (g) => {   // 7.2 m of paving: slabs of 1.8 by 0.9 m
    const rr = rnd(3); g.fillStyle = "#a89880"; g.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) {
      const x = i * 256 + (j % 2) * 128, y = j * 128; g.fillStyle = `hsl(${30 + rr() * 7},${18 + rr() * 5}%,${72 + rr() * 8}%)`; g.fillRect(x + 2, y + 2, 252, 124);
      if (i < 0 || x + 256 > 1024) continue;
      for (let n = 0; n < 130; n++) { g.fillStyle = rr() < 0.5 ? "rgba(96,78,58,.13)" : "rgba(255,250,240,.16)"; g.fillRect(x + 4 + rr() * 244, y + 4 + rr() * 116, 1 + rr() * 4, 1 + rr() * 2); }
    }
  }));
  const grassTex = wrap(canvasTex(512, 512, (g) => {   // 3 m of lawn
    const rr = rnd(6); g.fillStyle = "#5f8a44"; g.fillRect(0, 0, 512, 512); g.lineWidth = 1.6;
    for (let n = 0; n < 7000; n++) { const x = rr() * 512, y = rr() * 512; g.strokeStyle = `hsla(${88 + rr() * 22},${34 + rr() * 16}%,${28 + rr() * 26}%,.75)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rr() - 0.5) * 9, y - 4 - rr() * 9); g.stroke(); }
  }));
  const by = (m) => (x, z) => [x / m, z / m], FLAT = DECK - 0.08;
  const roof = dusk(clipped({ roughness: 0.95, map: stoneTex }), 0.17), grass = dusk(clipped({ roughness: 1, map: grassTex }), 0.12);
  // relief: joints 9 mm deep in the paving and gaps 12 mm deep in the decks; the lawns rise and fall by up to 5 cm. These depths are indicative.
  const RISE = { map: hummocks(), scale: 0.05, per: 9 }, lawnsUp = []; RISE.map.repeat.set(3 / RISE.per, 3 / RISE.per);
  Object.assign(grass, { displacementMap: RISE.map, displacementScale: RISE.scale, bumpMap: heightOf(grassTex, 0.2, 0.62), bumpScale: 1.2 });
  const lawn = (p, y) => { lawnsUp.push(p); return add(finely(plate(p, by(3)), small ? 1.6 : 0.8), grass, y); };
  if (!small) relief(roof, heightOf(stoneTex, 0.6, 0.7, 1024), 0.009, 7.2, 1.6);
  fine(roof, "paving", { per: 7.2, height: !small }); fine(grass, "lawn", { per: 3 });
  add(plate(UPPER, by(7.2)), roof, FLAT); add(plate(POOLB, by(7.2)), roof, FLAT);
  for (const p of [[[408, 46], [870, 260], [862, 282], [420, 80]], [[404, 46], [106, 700], [130, 712], [424, 70]], [[225, 780], [330, 800], [430, 826], [560, 842], [660, 890], [640, 990], [520, 985], [380, 955], [230, 930]], [[690, 780], [812, 846], [720, 1010], [690, 960]], [[56, 968], [84, 968], [84, 1528], [56, 1528]], [[84, 1500], [664, 1500], [664, 1530], [84, 1530]], [[634, 1160], [666, 1160], [666, 1500], [634, 1500]], [[842, 808], [1110, 808], [1110, 834], [842, 834]]]) lawn(all(L, p), FLAT + 0.04);
  const upLawns = lawnsUp.splice(0); let pathUp;
  { // the winding path over the garden, 1.5 m wide
    const p = all(L, [[220, 860], [330, 850], [430, 905], [560, 900], [690, 850]]), c = [], mid = (i) => [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
    for (let i = 1; i < p.length - 1; i++) { const a = i === 1 ? p[0] : mid(i - 1), b = i === p.length - 2 ? p[i + 1] : mid(i); for (let k = i === 1 ? 0 : 1; k <= 8; k++) { const t = k / 8, u = 1 - t; c.push([0, 1].map((q) => u * u * a[q] + 2 * u * t * p[i][q] + t * t * b[q])); } }
    const side = (s) => c.map((q, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [q[0] - ((b[1] - a[1]) / l) * s, q[1] + ((b[0] - a[0]) / l) * s]; });
    add(plate(pathUp = [...side(0.75), ...side(-0.75).reverse()], by(7.2)), roof, FLAT + 0.08);
  }
  const wood = clipped({ roughness: 0.8, map: wrap(canvasTex(1024, 1024, (g) => {   // 2.4 m of timber squares, their boards laid this way and that, as round the pool in the project's pictures
    const rr = rnd(4); g.fillStyle = "#2e1c12"; g.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) {
      const a = i * 128, b = j * 128, up = (i + j) % 2, [x, y, w, h] = up ? [a + k * 32 + 1.5, b + 1.5, 29, 125] : [a + 1.5, b + k * 32 + 1.5, 125, 29];
      g.fillStyle = `hsl(${19 + rr() * 8},${33 + rr() * 12}%,${30 + rr() * 15}%)`; g.fillRect(x, y, w, h);
      for (let n = 0; n < 5; n++) { g.fillStyle = rr() < 0.5 ? "rgba(30,14,6,.16)" : "rgba(255,214,170,.09)"; const q = rr() * 27; if (up) g.fillRect(x + q, y, 1.5, h); else g.fillRect(x, y + q, w, 1.5); }
    }
  })) });
  if (!small) relief(wood, heightOf(wood.map, 0.1, 0.2, 1024), 0.012, 2.4, 1.4);
  fine(wood, "deck", { per: 2.4, height: !small });
  dusk(wood, 0.16, "#ffd9b0"); dusk(ribs, 0.14); dusk(ivy, 0.2); glows.push([red, 0, 0.12]);
  const planks = by(2.4);
  add(plate(BARDECK, planks), wood, 18); add(band(BARDECK, DECK - 0.1, 18, 24, [6, 7, 8, 9, 10, 11, 12, 13, 14, 15]), plain);
  const WATER = 17.62, BED = 16.55, [px, pz] = POOL[0], [qx, qz] = POOL[2];   // the slab under the pool is at 16.5 on the structure sheet; the tiles' 5 cm are mine
  add(plate(POOLDECK, planks, [grow(POOL, 0.2)]), wood, 17.7); add(band(POOLDECK, DECK - 0.1, 17.7, 24, [3, 4, 5]), plain);
  // the basin, in small sea-green tiles, lit from inside after dark; the light playing on it is worked out in light.js
  const mosaic = dusk(clipped({ roughness: 0.35, vertexColors: true, side: THREE.DoubleSide, map: wrap(canvasTex(1024, 1024, (g) => {   // 2 m
    const rr = rnd(12); g.fillStyle = "#8fd6d4"; g.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${180 + rr() * 8},${50 + rr() * 16}%,${45 + rr() * 13}%)`; g.fillRect(i * 25.6 + 1, j * 25.6 + 1, 23.6, 23.6); }
  })) }), 0.8, "#9ff5ee"), wetTime = { value: 0 }; waterBed(mosaic, wetTime, WATER); fine(mosaic, "poolmosaic", { per: 2 });
  let top;   // the water's surface, one kind for both pools
  // Which way the water runs: round and round in the small pool, from its inlets; in the infinity pool towards the edge it spills over, faster the nearer it is
  const flow = (() => {
    const all2 = [...POOL, ...TANK, ...lip(12)], x0 = Math.min(...all2.map((p) => p[0])) - 0.5, z0 = Math.min(...all2.map((p) => p[1])) - 0.5, w = Math.max(...all2.map((p) => p[0])) + 0.5 - x0, d = Math.max(...all2.map((p) => p[1])) + 0.5 - z0, N = 128, D = new Uint8Array(N * N * 4), e = lip(0), [ax, az] = POOL[0], [bx2, bz2] = POOL[2];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + ((i + 0.5) / N) * w, z = z0 + ((j + 0.5) / N) * d; let vx = 0, vz = 0, edge = 0;
      if (x > ax - 0.4 && x < bx2 + 0.4 && z > az - 0.4 && z < bz2 + 0.4) { const u = (x - (ax + bx2) / 2) / (bx2 - ax), v = (z - (az + bz2) / 2) / (bz2 - az); vx = -v * 0.55; vz = u * 0.55; }
      else { let best = 1e9; for (let k = 0; k < e.length - 1; k++) { const [px, pz] = e[k], [qx, qz] = e[k + 1], ex = qx - px, ez = qz - pz, t = Math.min(1, Math.max(0, ((x - px) * ex + (z - pz) * ez) / (ex * ex + ez * ez))), dx = px + ex * t - x, dz = pz + ez * t - z, l = Math.hypot(dx, dz); if (l < best) { best = l; const s = (0.18 + 0.75 * Math.exp(-l / 1.1)) / (l || 1); vx = dx * s; vz = dz * s; edge = Math.exp(-l / 0.35); } } }
      const o = (j * N + i) * 4; D[o] = 127.5 + 127 * Math.max(-1, Math.min(1, vx)); D[o + 1] = 127.5 + 127 * Math.max(-1, Math.min(1, vz)); D[o + 2] = 255 * edge; D[o + 3] = 255;
    }
    const t = new THREE.DataTexture(D, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { map: t, box: new THREE.Vector4(x0, z0, 1 / w, 1 / d) };
  })();
  {
    const pos = [], nor = [], uv = [], idx = [], col = [], quad = (a, b, c, d, n, tone = [1, 1, 1]) => { const k = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(...p); col.push(...tone); nor.push(...n); uv.push(...(n[1] ? [p[0], p[2]] : n[0] ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 2)); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const flat = (y, z0, z1, tone) => quad([px, y, z0], [px, y, z1], [qx, y, z1], [qx, y, z0], [0, 1, 0], tone), rise = (z, y0, y1, n = 1) => quad([px, y0, z], [qx, y0, z], [qx, y1, z], [px, y1, z], [0, 0, n]);
    let z = pz, y = WATER;
    for (const s of STEPS) { const e = L(0, s)[1], t = y - 0.2; flat(t, z, e - 0.065); flat(t, e - 0.065, e, STRIPE); rise(e, Math.max(BED, t - 0.2), t); z = e; y = t; }
    flat(BED, z, qz); rise(pz, BED, 17.7); rise(qz, BED, 17.7, -1);
    for (const [x, n] of [[px, 1], [qx, -1]]) quad([x, BED, pz], [x, BED, qz], [x, 17.7, qz], [x, 17.7, pz], [n, 0, 0]);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); add(finely(g, small ? 1.1 : 0.55), mosaic).castShadow = false;   // in small pieces, or the bending of light would go wrong for an eye close over the water
    const w = new THREE.Mesh(finely(plate(POOL), small ? 0.34 : 0.13), top = waterTop(new THREE.MeshStandardMaterial({ color: "#2fb6bd", roughness: 0.05, metalness: 0.25, envMapIntensity: 1.1, transparent: true, opacity: 0.2, depthWrite: false, clippingPlanes: ribs.clippingPlanes }), wetTime, flow, wet)); w.position.y = WATER; w.userData.sheet = true; group.add(w);
    // the timber grille round the water
    for (const [a, b, n, sx, sz] of [[px - 0.1, pz, Math.round((qz - pz) / 0.07), 0, 1], [qx + 0.1, pz, Math.round((qz - pz) / 0.07), 0, 1], [px - 0.2, pz - 0.1, Math.round((qx - px + 0.4) / 0.07), 1, 0], [px - 0.2, qz + 0.1, Math.round((qx - px + 0.4) / 0.07), 1, 0]]) {
      const l = n * 0.07; put("dark", a + (sx * l) / 2, 17.62, b + (sz * l) / 2, sx ? l : 0.19, 0.04, sz ? l : 0.19);   // half a centimetre back from the tiles: in one plane with them, the two flickered as a black line
      for (let i = 0; i < n; i++) put("timber", a + sx * (i + 0.5) * 0.07, 17.67, b + sz * (i + 0.5) * 0.07, sx ? 0.045 : 0.19, 0.035, sz ? 0.045 : 0.19);
    }
  }
  // the infinity pool: everything under water in the same tiles, as one piece
  const dropNight = { value: 0 };
  const WATER2 = 17.92, OVER = 17.88, GUTTER = 17.3, [wet2, wet3] = [WATER2, GUTTER].map((y) => { const m = dusk(clipped({ roughness: 0.35, vertexColors: true, side: THREE.DoubleSide, map: mosaic.map }), 0.8, "#9ff5ee"); waterBed(m, wetTime, y); fine(m, "poolmosaic", { per: 2 }); return m; });
  {
    const piece = () => {
      const pos = [], nor = [], uv = [], idx = [], col = [];
      const flat = (ring, y, tone = [1, 1, 1]) => { const k = pos.length / 3; for (const [x, z] of ring) { pos.push(x, y, z); col.push(...tone); nor.push(0, 1, 0); uv.push(x / 2, z / 2); }
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) { const [p, q, t] = [ring[a], ring[b], ring[c]], up = (q[1] - p[1]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[1] - p[1]) > 0; idx.push(k + a, k + (up ? b : c), k + (up ? c : b)); } };
      const wall = (a, b, y0, y1) => { const k = pos.length / 3, l = Math.hypot(b[0] - a[0], b[1] - a[1]); pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]); for (let i = 0; i < 4; i++) col.push(1, 1, 1), nor.push(-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l); uv.push(0, y0 / 2, l / 2, y0 / 2, l / 2, y1 / 2, 0, y1 / 2); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      const done = () => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; };
      return { flat, wall, done };
    };
    const t = piece(), c = piece(), over = lip(3.26), out = lip(11.76);
    t.flat(TANK, BED); for (const e of edges(TANK)) if (e.i !== 1 && e.i !== 2) t.wall(e.a, e.b, BED, 18);
    BEDS.forEach((p, i) => { const y = [17.79, 17.72][i]; t.flat(p, y); for (const e of edges(p)) t.wall(e.a, e.b, BED, y); });                       // the ledges, a finger of tiling on the concrete
    t.flat([...lip(0), ...over.slice().reverse()], OVER);                                                                                          // the wall the water runs over, and the channel
    for (const [q, r, y] of [[t, lip(0), OVER], [c, over, 17.91], [c, out, 17.55]]) for (let i = 0; i < 2; i++) q.wall(r[i], r[i + 1], BED, y);
    c.flat([...over, ...out.slice().reverse()], BED); c.wall(TANK[1], WALLW[2], BED, 18); c.wall(lip(0)[2], WALLE[0], BED, 18);
    for (const [a, b] of [[BARDECK[0], BEDS[0][0]], [BEDS[1][2], BARDECK[6]]]) {   // eight risers each, 300 mm treads
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[1] - a[1]) / w, -(b[0] - a[0]) / w], rise = (18 - BED) / 8, at = (p, k) => [p[0] + d[0] * k * 0.3, p[1] + d[1] * k * 0.3];
      for (let i = 0; i < 7; i++) { const y = 18 - rise * (i + 1); t.flat([at(a, i), at(b, i), at(b, i + 0.78), at(a, i + 0.78)], y); t.flat([at(a, i + 0.78), at(b, i + 0.78), at(b, i + 1), at(a, i + 1)], y, STRIPE); t.wall(at(a, i + 1), at(b, i + 1), y - rise, y); }
    }
    add(finely(t.done(), small ? 1.4 : 0.7), wet2).castShadow = false; add(c.done(), wet3).castShadow = false;
    const w = piece(); w.flat([TANK[0], ...over, ...TANK.slice(4)], WATER2); w.flat([...over, ...out.slice().reverse()], GUTTER);
    const m = new THREE.Mesh(finely(w.done(), small ? 0.6 : 0.24), top); m.userData.sheet = true; group.add(m);
    // drops: where the water goes over the edge and falls into the channel. Each has a path and a time of its own.
    const e = lip(0), f = lip(3.3), n = small ? 160 : 620, at = [], own = []; let s = 9; const rr = () => ((s = (s * 16807) % 2147483647) / 2147483647), lens = [0, 1].map((k) => Math.hypot(e[k + 1][0] - e[k][0], e[k + 1][1] - e[k][1]));
    for (let i = 0; i < n; i++) { const k = rr() * (lens[0] + lens[1]) < lens[0] ? 0 : 1, t = rr(), P = (l) => [0, 1].map((c) => l[k][c] + (l[k + 1][c] - l[k][c]) * t), a = P(f), b = P(e), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; at.push(a[0], WATER2 - 0.03, a[1]); own.push((a[0] - b[0]) / l * (0.05 + 0.15 * rr()), (a[1] - b[1]) / l * (0.05 + 0.15 * rr()), rr(), 0.02 + 0.09 * rr()); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); dg.setAttribute("own", new THREE.Float32BufferAttribute(own, 4));
    const drops = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, clipping: true, clippingPlanes: ribs.clippingPlanes, uniforms: { wT: wetTime, dN: dropNight },
      vertexShader: "#include <clipping_planes_pars_vertex>\nattribute vec4 own; uniform float wT; varying float vA; void main() { float t = fract( wT * 1.15 + own.z ); vec3 p = position + vec3( own.x * t, own.w * 4.0 * t - ( 0.62 + own.w * 4.0 ) * t * t, own.y * t ); vec4 mvPosition = modelViewMatrix * vec4( p, 1.0 ); float l = - mvPosition.z; vA = smoothstep( 0.0, 0.15, t ) * ( 1.0 - smoothstep( 0.8, 1.0, t ) ) * ( 1.0 - smoothstep( 14.0, 32.0, l ) ); gl_Position = projectionMatrix * mvPosition; gl_PointSize = clamp( 14.0 / l, 1.0, 5.0 );\n#include <clipping_planes_vertex>\n}",
      fragmentShader: "#include <clipping_planes_pars_fragment>\nuniform float dN; varying float vA; void main() {\n#include <clipping_planes_fragment>\n gl_FragColor = vec4( mix( vec3( 0.93, 0.98, 1.0 ), vec3( 0.45, 0.62, 0.66 ), dN ), vA * 0.6 * smoothstep( 0.5, 0.15, length( gl_PointCoord - 0.5 ) ) ); }" }));
    drops.userData.unseen = true; group.add(drops);
    add(plate(WALLW), plain, 18); add(band(WALLW, DECK - 0.1, 18, 24, [0, 1, 3]), plain); add(plate(WALLE), plain, 18); add(band(WALLE, DECK - 0.1, 18, 24, [0, 1, 2]), plain);
    add(plate(WALLN), plain, 17.55); add(band(WALLN, DECK - 0.1, 17.55, 24, [0, 1]), plain);
  }
  { const [a, b] = BOX2[0], [c, d] = BOX2[2]; put("pale", (a + c) / 2, 17.7, (b + d) / 2, c - a, 0.42, d - b); put("bed", (a + c) / 2, 18.1, (b + d) / 2, c - a - 0.3, 0.05, d - b - 0.3); }
  for (let i = 0; i < 5; i++) { const [x, z] = L(1110.6 - i * 4.8, 772); put("pale", x, DECK - 0.08, z, 0.3, (1.28 * (5 - i)) / 6, 1.47); }                               // steps up to the pool
  for (let i = 0; i < 7; i++) { const [x, z] = L(838 - i * 2.4, 566 + i * 5.2); put("pale", x, DECK - 0.08, z, 5.2, 1.5 - i * 0.21, 0.36, SITE[1].rot); }         // and to the upper deck
  // What a visitor on foot must walk round: boxes [x, z, half width, half depth, sin, cos], posts [x, z, radius], and edges
  // [ax, az, bx, bz, how far off to stay]. Kept as the things themselves are placed.
  const boxes = [], posts = [], rims = [];
  const block = (x, z, w, d, rot = 0) => boxes.push([x, z, w / 2, d / 2, Math.sin(rot), Math.cos(rot)]);
  block(OUT.board.x, OUT.board.z, 0.5, 0.3);                                                      // the board that points the way (signs.js)
  for (const p of [BOX2]) block((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2, p[2][0] - p[0][0], p[2][1] - p[0][1]);
  // umbrellas, loungers and two pergolas
  const lounger = (x, y, z, rot) => { const s = Math.sin(rot), c = Math.cos(rot); plainly("white", x + s * 0.3, y + 0.26, z + c * 0.3, 0.66, 0.13, 1.3, rot); plainly("white", x - s * 0.6, y + 0.43, z - c * 0.6, 0.66, 0.12, 0.72, rot, 0.6); plainly("orange", x - s * 0.42, y + 0.4, z - c * 0.42, 0.46, 0.12, 0.28, rot, 0.6); plainly("blue", x + s * 0.72, y + 0.38, z + c * 0.72, 0.68, 0.025, 0.34, rot); plainly("timber", x, y + 0.19, z, 0.7, 0.07, 1.9, rot); for (const k of [-0.7, 0.7]) plainly("timber", x + s * k, y, z + c * k, 0.62, 0.2, 0.07, rot); real.push(["sunbed", x, y, z, rot]); block(x, z, 0.75, 1.9, rot); };
  const shades = [], reds = [], discs = [];
  // round the infinity pool, as in the project's own picture of it: sunbeds along the water's edge, and four red loungers standing in
  // the east ledge with small tables between them. The picture gives no sizes: how many and where exactly is indicative.
  for (const [a, b, at, under] of [[BEDS[0][0], BARDECK[1], [0.3, 0.54, 0.78], [0.66]], [BARDECK[2], BARDECK[3], [0.18, 0.5, 0.82], [0.34]], [BARDECK[3], BARDECK[4], [0.13, 0.38, 0.63, 0.88], [0.505]], [BARDECK[5], BEDS[1][2], [0.12, 0.36, 0.6, 0.84], []]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], p = (k, back) => [a[0] + (b[0] - a[0]) * k - n[0] * back, a[1] + (b[1] - a[1]) * k - n[1] * back];
    for (const k of at) { const [x, z] = p(k, 1.2); lounger(x, 18, z, Math.atan2(n[0], n[1])); }
    for (const k of under) shades.push([...p(k, 1.75), 18]);
  }
  for (let i = 0; i < 4; i++) { reds.push([...L(1156 + i * 24.5, 468), 17.8]); if (i) { const q = L(1143.75 + i * 24.5, 466); discs.push([...q, 18.12]); put("pale", q[0], 17.75, q[1], 0.07, 0.36, 0.07); } }
  for (let i = 0; i < 6; i++) { lounger(...((p) => [p[0], 17.7, p[1]])(L(1152, 670 + i * 24)), Math.PI / 2); if (i % 2 === 0) shades.push([...L(1132, 682 + i * 24), 17.7], [...L(1279, 682 + i * 24), 17.7]); }
  for (const [x, y] of [[870, 470], [930, 500], [980, 560], [1030, 520], [1230, 560], [930, 590]]) shades.push([...L(x, y), 18]);
  for (const [x, y] of [[680, 1010], [740, 1010], [680, 1120], [745, 1120], [690, 1300], [690, 1400], [735, 1560]]) shades.push([...G(x, y), 6.3]);
  for (const [x, y] of [[590, 950], [455, 858], [345, 915]]) { const [a, b] = L(x, y); shades.push([a, b, DECK - 0.08]); put("timber", a, DECK + 0.32, b + 0.75, 1.9, 0.08, 0.5); for (const k of [-0.7, 0.7]) put("pale", a + k, DECK - 0.08, b + 0.75, 0.14, 0.4, 0.44); block(a, b + 0.75, 1.9, 0.5); }   // with a bench under each
  const pergola = (x, z, y, w, d, h = 3) => {
    for (const a of [-1, 1]) { for (const b of [-1, 0, 1]) { put("pale", x + (a * w) / 2, y, z + (b * d) / 2, 0.22, h, 0.22); posts.push([x + (a * w) / 2, z + (b * d) / 2, 0.16]); } put("pale", x + (a * w) / 2, y + h, z, 0.24, 0.3, d + 0.8); }
    for (let i = 0, n = Math.round(d / 0.45); i <= n; i++) put("pale", x, y + h + 0.3, z - d / 2 + (d * i) / n, w + 1, 0.16, 0.12);
  };
  { // over the bar: dark timber with woven strips of cloth for a roof and curtains tied at the corners, as in the project's picture and scale model
    const [x, z] = L(1130, 560), w = 9, d = 5, y = 18, h = 3;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const X = x + (a * w) / 2, Z = z + (b * d) / 2; put("mahog", X, y, Z, 0.3, h, 0.3); posts.push([X, Z, 0.3]);
      for (let i = 0; i < 5; i++) { put("linen", X - a * (0.26 + i * 0.1), y + 0.04, Z + (i % 2 ? 0.05 : -0.05), 0.11, h - 0.04, 0.09, i % 2 ? 0.5 : -0.5); put("linen", X + (i % 2 ? 0.05 : -0.05), y + 0.04, Z - b * (0.26 + i * 0.1), 0.09, h - 0.04, 0.11, i % 2 ? 0.5 : -0.5); }
    }
    for (const b of [-1, 1]) { put("mahog", x, y + h, z + (b * d) / 2, w + 0.7, 0.36, 0.2); put("mahog", x + (b * w) / 2, y + h, z, 0.2, 0.36, d + 0.7); }
    for (let i = 1; i < 6; i++) put("mahog", x - w / 2 + i * 1.5, y + h + 0.14, z, 0.09, 0.2, d);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) put("linen", x - w / 2 + (i + 0.5) * 1.5, y + h + 0.24, z - d / 2 + (j + 0.5) * (d / 8), 1.44, 0.025, 0.56, 0, 0, (i + j) % 2 ? 0.13 : -0.13);
  }
  for (const [x, z] of shades) posts.push([x, z, 0.06]);
  // the bar under the pergola, and low seats round a table under each umbrella of the upper deck (indicative)
  { const [x, z] = L(1130, 560); put("timber", x, 18, z - 0.9, 5.2, 1.04, 0.66); put("pale", x, 19.04, z - 0.9, 5.5, 0.07, 0.86); block(x, z - 0.9, 5.5, 0.86); for (let i = 0; i < 5; i++) { const a = x - 2 + i; plainly("timber", a, 18.68, z + 0.05, 0.4, 0.08, 0.4); plainly("grey", a, 18, z + 0.05, 0.07, 0.68, 0.07); real.push(["stool", a, 18, z + 0.05, 0.3 + i]); posts.push([a, z + 0.05, 0.2]); } }
  for (const [X, Y, n] of [[870, 470, 0.2], [930, 500, -0.3], [980, 560, 0.4], [1030, 520, 0], [1230, 560, 0.1], [930, 590, 0.5]]) {
    const [x, z] = L(X, Y); put("timber", x, 18.36, z, 0.9, 0.06, 0.9, n); put("grey", x, 18, z, 0.34, 0.36, 0.34, n); posts.push([x, z, 1.35]);
    for (let i = 0; i < 4; i++) { const a = n + (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a); real.push(["chair", x + s * 1.16, 18, z + c * 1.16, a + Math.PI]); plainly("white", x + s * 1.1, 18.12, z + c * 1.1, 0.64, 0.26, 0.6, a); plainly("timber", x + s * 1.1, 18, z + c * 1.1, 0.56, 0.12, 0.52, a); plainly("orange", x + s * 1.36, 18.36, z + c * 1.36, 0.64, 0.34, 0.12, a); }
  }
  // the ways up: a landing joins each flight to its deck, and the bar's deck steps down to the pool's
  const tr = SITE[1].rot, down = [Math.sin(tr), Math.cos(tr)], B8 = edges(BARDECK)[14], top8 = L(838, 566);
  const off8 = ((top8[0] - B8.a[0]) * (B8.b[1] - B8.a[1]) - (top8[1] - B8.a[1]) * (B8.b[0] - B8.a[0])) / (down[0] * (B8.b[1] - B8.a[1]) - down[1] * (B8.b[0] - B8.a[0]));   // from the deck's edge to the first step
  const foot8 = [top8[0] - down[0] * off8, top8[1] - down[1] * off8], land8 = off8 - 0.18;
  put("pale", foot8[0] + (down[0] * land8) / 2, FLAT, foot8[1] + (down[1] * land8) / 2, 5.2, 18 - FLAT, land8, tr);
  const [px0, pz0] = L(1113, 772);
  put("timber", ...((p) => [p[0], 17.7, p[1]])(L(1132.3, 627.5)), 2.36, 0.15, 0.37);
  const flights = [   // where each starts, which way it goes down, half its width, its landing, its run, its top
    { at: foot8, dir: down, half: 2.6, land: land8, run: 7 * 0.351, top: 18 },
    { at: [px0, pz0], dir: [-1, 0], half: 0.75, land: 0, run: 5 * 0.295, top: 17.7 },
  ];
  // balustrades: glass with a timber rail, round every edge a visitor can reach
  const glassRun = [], guard = (a, b, y, keep = 0.34) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.15) return;
    const rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), n = Math.max(1, Math.round(l / 2));
    glassRun.push([a, b, y]); put("timber", (a[0] + b[0]) / 2, y + 1.08, (a[1] + b[1]) / 2, l + 0.05, 0.05, 0.08, rot);
    for (let i = 0; i <= n; i++) put("timber", a[0] + ((b[0] - a[0]) * i) / n, y, a[1] + ((b[1] - a[1]) * i) / n, 0.04, 1.1, 0.04, rot);
    if (keep) rims.push([...a, ...b, keep]);
  };
  // the same down a flight of stairs: from a, `run` metres along dir, falling from y0 to y1
  const handrail = (a, dir, run, y0, y1, keep) => {
    const b = [a[0] + dir[0] * run, a[1] + dir[1] * run], rot = Math.atan2(dir[0], dir[1]), n = Math.max(1, Math.round(run / 1.3));
    glassRun.push([a, b, y0, y1]); put("timber", (a[0] + b[0]) / 2, (y0 + y1) / 2 + 1.08, (a[1] + b[1]) / 2, 0.08, 0.05, Math.hypot(run, y0 - y1) + 0.05, rot, Math.atan2(y0 - y1, run));
    for (let i = 0; i <= n; i++) put("timber", a[0] + dir[0] * run * i / n, y0 + (y1 - y0) * i / n, a[1] + dir[1] * run * i / n, 0.04, 1.1, 0.04, rot);
    rims.push([...a, ...b, keep]);
  };
  const rimOf = (ring, sides, keep) => { for (const e of edges(ring)) if (sides.includes(e.i)) rims.push([...e.a, ...e.b, keep]); };
  for (const e of edges(grow(UPPER, -0.15))) if ([0, 2, 3, 4, 5, 6, 7, 8, 13].includes(e.i)) guard(e.a, e.b, FLAT, 0); else if (e.i > 8) guard(e.a, e.b, FLAT);   // 2 to 5: above the courtyard
  // the CNC-cut railing (sheet DD-DR-A-FD-520) where its key plan marks it: along the pool deck's south edge from x 21.2 m to
  // 37.8 m, in place of the glass. Three different 1000 mm panels to each 3 m (the sheet's own cut), 1600 mm tall, 1100 above
  // the floor and 500 down over the slab edge, on 50 x 25 mm posts at every joint, with a 50 x 25 handrail, a 40 x 50 beam at
  // the floor and a 50 x 25 beam at the foot.
  const cncRun = [], CNC = [21.2, 37.8];
  for (const e of edges(grow(POOLB, -0.15))) if ([0, 3, ...BENT].includes(e.i)) {
    if (e.i !== 3) { guard(e.a, e.i ? e.b : grow(SHELL, -0.15)[1], FLAT, 0); continue; }   // the first stops at the infinity pool's wall
    const k = (x) => (e.a[0] - x) / (e.a[0] - e.b[0]), p = along(e, k(CNC[1])), q = along(e, k(CNC[0]));   // the edge runs west
    guard(e.a, p, FLAT, 0); guard(q, e.b, FLAT, 0);
    const d = [(q[0] - p[0]) / Math.hypot(q[0] - p[0], q[1] - p[1]), (q[1] - p[1]) / Math.hypot(q[0] - p[0], q[1] - p[1])], n = [d[1], -d[0]], off = 0.2;
    const a = [p[0] + n[0] * off, p[1] + n[1] * off], b = [q[0] + n[0] * off, q[1] + n[1] * off], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    cncRun.push([a, b, FLAT]);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([a[0], FLAT - 0.5, a[1], b[0], FLAT - 0.5, b[1], b[0], FLAT + 1.1, b[1], a[0], FLAT + 1.1, a[1]], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, l / 3, 0, l / 3, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    const cut = new THREE.TextureLoader().load(`media/panel1600${small ? "-small" : ""}.png`); cut.colorSpace = THREE.NoColorSpace; cut.wrapS = THREE.RepeatWrapping; cut.anisotropy = 8;
    const m = new THREE.Mesh(g, clipped({ color: "#9a6c42", alphaMap: cut, alphaTest: 0.5, roughness: 0.5, metalness: 0.15, envMapIntensity: 0.5, side: THREE.DoubleSide }));
    m.castShadow = true; group.add(m);
    const rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), N = Math.round(l);
    for (let i = 0; i <= N; i++) put("bronze", a[0] + (b[0] - a[0]) * i / N, FLAT - 0.5, a[1] + (b[1] - a[1]) * i / N, 0.05, 1.6, 0.025, rot);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const [y, h, w] of [[FLAT + 1.05, 0.05, 0.025], [FLAT - 0.05, 0.05, 0.04], [FLAT - 0.5, 0.05, 0.025]]) put("bronze", mid[0], y, mid[1], l, h, w, rot);
  }
  { const u = grow(UPPER, -0.15), q = grow(POOLB, -0.15); guard(u[1], q[0], FLAT, 0); guard(q[7], u[2], FLAT, 0); }   // where the two roofs meet
  rimOf(UPPER, [0, 6, 7, 8, 13], 1.75); rimOf(UPPER, [2, 3, 4, 5], 0.5); rimOf(POOLB, [0, 3, ...BENT], 1.4);
  for (const e of edges(grow(BARDECK, -0.1))) {
    // the deck runs to the water's edge, with no rail, as on the project's scale model: a visitor can go in from anywhere along it
    if ([6, 11, 12, 13, 15].includes(e.i)) guard(e.a, e.b, 18);
    if (e.i === 14) { const k = ((foot8[0] - e.a[0]) * (e.b[0] - e.a[0]) + (foot8[1] - e.a[1]) * (e.b[1] - e.a[1])) / (e.len * e.len), w = 2.6 / e.len; if (k - w > 0) guard(e.a, along(e, k - w), 18); if (k + w < 1) guard(along(e, k + w), e.b, 18); }
  }
  for (const s of [-1, 1]) { const x = foot8[0] + s * 2.55 * down[1], z = foot8[1] - s * 2.55 * down[0]; const t = [x + down[0] * land8, z + down[1] * land8]; guard([x, z], t, 18); handrail(t, down, 7 * 0.351, 18, FLAT, 0.34); }
  rims.push([...WALLW[0], ...WALLW[1], 0.3]); for (const e of edges(TANK)) if (e.i < 4) rims.push([...e.a, ...e.b, e.i === 1 || e.i === 2 ? 0.45 : 0.3]);   // in the water: clear of the end walls, and an arm's length from the edge it runs over
  for (const s of [-0.7, 0.7]) handrail([px0, pz0 + s], [-1, 0], 5 * 0.295, 17.7, FLAT, 0.3);
  { const [x0, y0] = L(1114.6, 627), [x1, y1] = L(1290.4, 831.4); guard([x0, y0], [x0, pz0 - 0.75], 17.7); guard([x0, pz0 + 0.75], [x0, y1], 17.7); guard([x0, y1], [x1, y1], 17.7); guard([x1, y1], [x1, L(0, 611)[1]], 17.7); }
  {
    const pos = [], nor = [], idx = [];
    for (const [a, b, y, w = y] of glassRun) { const k = pos.length / 3, l = Math.hypot(b[0] - a[0], b[1] - a[1]); pos.push(a[0], y + 0.06, a[1], b[0], w + 0.06, b[1], b[0], w + 1.08, b[1], a[0], y + 1.08, a[1]); for (let q = 0; q < 4; q++) nor.push((b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, rail); m.userData.unseen = true; group.add(m);
  }

  // ---- the ground floor: the plaza a visitor walks, laid out from the ground floor sheet ----
  // Paving, lawns, court and playground are pieces of their own with their own pictures, sharp at eye level.
  const Y0 = 0.07, gBoxes = [], gPosts = [], gBlock = (x, z, w, d, rot = 0) => gBoxes.push([x, z, w / 2, d / 2, Math.sin(rot), Math.cos(rot)]);
  add(plate(PLOT, by(7.2)), roof, Y0).castShadow = false;
  gBlock(OUT.stand.x, OUT.stand.z, 0.34, 0.86);                                                   // the standing sign (signs.js)
  const disc = ([x, z], a, b) => Array.from({ length: 28 }, (_, i) => [x + Math.cos((i / 28) * 2 * Math.PI) * a, z + Math.sin((i / 28) * 2 * Math.PI) * b]);
  const greens = [
    [[1086, 48], [1830, 48], [1830, 1040], [1086, 1040]], [[1046, 48], [1086, 48], [1086, 915], [1050, 915]],   // the north-east corner, left empty on the sheet, and the bed along it
    [[300, 708], [722, 708], [722, 785], [380, 785]], [[505, 918], [722, 918], [722, 950], [622, 950], [622, 1250], [600, 1250], [590, 1020], [500, 970]],
    [[190, 1062], [232, 1072], [215, 1215], [290, 1222], [288, 1264], [160, 1264], [162, 1120]], [[362, 1200], [410, 1150], [440, 1240], [590, 1250], [372, 1256]],
  ].map((p) => all(G, p));
  for (const [x, y, w] of [[1015, 410, 60], [1010, 690, 50], [1036, 150, 40], [1020, 300, 34]]) { const [a, b] = G(x, y), k = (w / 1.5) * K; greens.push(disc([a + 1, b], k, k * 1.7)); }
  greens.forEach((p, i) => { lawn(p, Y0 + 0.05 + i * 0.001).castShadow = false; add(band(p, Y0 - 0.02, Y0 + 0.05, 24), plain).castShadow = false; });
  // the basketball court: a coloured sports floor with its lines
  const COURT = [G(163, 1316), G(446, 1495)], cw = COURT[1][0] - COURT[0][0], cd = COURT[1][1] - COURT[0][1], cx = COURT[0][0] + cw / 2, cz = COURT[0][1] + cd / 2;
  const courtTex = canvasTex(1600 * q, Math.round((1600 * q * cd) / cw), (g) => {
    const m = (1600 * q) / cw, rr = rnd(21), W = cw, D = cd; g.scale(m, m);
    g.fillStyle = "#2f6585"; g.fillRect(0, 0, W, D);
    g.fillStyle = "#c4693c"; for (const X of [0, W - W * 0.2]) g.fillRect(X, D / 2 - D * 0.16, W * 0.2, D * 0.32);
    g.beginPath(); g.arc(W / 2, D / 2, D * 0.17, 0, 7); g.fill();
    g.strokeStyle = "#f3efe6"; g.lineWidth = 0.06; g.strokeRect(0.15, 0.15, W - 0.3, D - 0.3);
    g.beginPath(); g.moveTo(W / 2, 0.15); g.lineTo(W / 2, D - 0.15); g.stroke(); g.beginPath(); g.arc(W / 2, D / 2, D * 0.17, 0, 7); g.stroke();
    for (const e of [-1, 1]) { const X = e < 0 ? 0.15 : W - 0.15, a = e < 0 ? 0 : W - W * 0.2; g.strokeRect(e < 0 ? 0.15 : a, D / 2 - D * 0.16, W * 0.2 - 0.15, D * 0.32); g.beginPath(); g.arc(e < 0 ? W * 0.2 : W * 0.8, D / 2, D * 0.16, e < 0 ? -Math.PI / 2 : Math.PI / 2, e < 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(X - e * 1.1, D / 2, D * 0.42, e > 0 ? Math.PI / 2 : -Math.PI / 2, e > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = rr() < 0.5 ? "rgba(10,30,44,.10)" : "rgba(255,255,255,.07)"; g.fillRect(rr() * W, rr() * D, 0.02 + rr() * 0.03, 0.02 + rr() * 0.02); }
  }); courtTex.anisotropy = 8;
  add(plate([[COURT[0][0], COURT[0][1]], [COURT[1][0], COURT[0][1]], [COURT[1][0], COURT[1][1]], [COURT[0][0], COURT[1][1]]], (x, z) => [(x - COURT[0][0]) / cw, 1 - (z - COURT[0][1]) / cd]), boxed(dusk(clipped({ map: courtTex, roughness: 0.7 }), 0.2), "court"), Y0 + 0.02).castShadow = false;
  for (const k of [1, -1]) {   // a hoop at each end: post behind the line, arm, board, ring and net
    const x = cx - (k * cw) / 2; real.push(["hoop", x - k * 1.26, Y0, cz, (k * Math.PI) / 2]);
    plainly("grey", x - k * 0.7, 0, cz, 0.16, 3.3, 0.16); plainly("grey", x - k * 0.1, 3.16, cz, 1.3, 0.12, 0.12); plainly("grey", x - k * 0.7, 0.06, cz, 0.7, 0.12, 0.7); gPosts.push([x - k * 1.26, cz, 0.24]);
    plainly("white", x + k * 0.55, 2.9, cz, 0.05, 1.07, 1.8); plainly("orange", x + k * 0.585, 3.05, cz, 0.01, 0.05, 0.6); for (const e of [-0.28, 0.28]) plainly("orange", x + k * 0.585, 3.05, cz + e, 0.01, 0.42, 0.05); plainly("orange", x + k * 0.585, 3.44, cz, 0.01, 0.05, 0.6);
    const rx = x + k * 0.9; plainly("orange", x + k * 0.63, 3.02, cz, 0.12, 0.03, 0.12);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI; plainly("orange", rx + Math.cos(a) * 0.23, 3.03, cz + Math.sin(a) * 0.23, 0.095, 0.025, 0.025, -a - Math.PI / 2); plainly("white", rx + Math.cos(a) * 0.19, 2.62, cz + Math.sin(a) * 0.19, 0.012, 0.41, 0.012); }
  }
  // the seating beside the court: two long steps to sit on, between trees in boxes
  const strip = all(G, [[446, 1316], [618, 1316], [618, 1495], [446, 1495]]); add(plate(strip, planks), wood, Y0 + 0.02).castShadow = false;
  for (const [y, e] of [[1326, 1345], [1395, 1408]]) { const a = G(486, y), b = G(612, e), w = b[0] - a[0], d = b[1] - a[1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; put("pale", x, 0, z, w, 0.4, d); put("timber", x, 0.4, z, w + 0.04, 0.06, d + 0.06); gBlock(x, z, w, d); }
  // the playground, as the ground floor sheet draws it: a soft floor with rounded corners, a climbing frame of logs with a net, a
  // four-legged frame with a platform of logs hung in it, and an aeroplane to climb into. Seen from above they are the sheet's own;
  // their heights and colours are indicative.
  const soft = wrap(canvasTex(512, 512, (g) => { const rr = rnd(9); g.fillStyle = "#b0603c"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { g.fillStyle = ["rgba(70,28,14,.35)", "rgba(236,164,116,.35)", "rgba(210,120,80,.5)"][i % 3]; g.fillRect(rr() * 512, rr() * 512, 2 + rr() * 3, 2 + rr() * 3); } }));
  const rubber = fine(dusk(clipped({ map: soft, roughness: 0.95 }), 0.16), "soft", { per: 1.6 }); add(plate(PLAY.floor, by(1.6)), rubber, Y0 + 0.02).castShadow = false;
  for (const name of ["climb", "teepee", "plane"]) real.push([name, PLAY[name][0], Y0 + 0.02, PLAY[name][1], PLAY[name][2] || 0]);
  PLAY.logs.forEach(([a, b, c, d, e, f, r], i) => {
    const [X, Z] = i < 15 ? PLAY.climb : PLAY.teepee, l = Math.hypot(d - a, e - b, f - c), flat = Math.hypot(d - a, f - c), rot = Math.atan2(d - a, f - c), x = X + (a + d) / 2, z = Z + (c + f) / 2;
    plainly("timber", x, Y0 + 0.02 + (b + e) / 2 - r, z, r * 2, r * 2, l, rot, -Math.asin((e - b) / l)); if (i < 15) gBlock(x, z, r * 2.4, Math.max(flat, r * 2.4), rot);
  });
  plainly("timber", PLAY.teepee[0], Y0 + 0.45, PLAY.teepee[1], 1.6, 0.1, 1.5, 0.527); plainly("orange", PLAY.teepee[0], Y0 + 2.85, PLAY.teepee[1], 0.55, 0.14, 0.55, 0.527); gBlock(...PLAY.teepee, 1.75, 1.7, 0.527); for (const l of PLAY.logs.slice(15)) gPosts.push([PLAY.teepee[0] + l[0], PLAY.teepee[1] + l[2], 0.12]);
  { const [X, Z, rot] = PLAY.plane, s = Math.sin(rot), c = Math.cos(rot), at = (z) => [X + z * s, Z + z * c]; for (const [k, z, y, w, h, d] of [["white", 1.05, 0.5, 0.54, 0.4, 2.8], ["blue", 0.95, 0.6, 3, 0.04, 0.62], ["blue", 2.12, 0.72, 1.26, 0.03, 0.32]]) { const [a, b] = at(z); plainly(k, a, Y0 + y, b, w, h, d, rot); } gBlock(...at(1.4), 0.6, 3.7, rot); gBlock(...at(0.92), 3.05, 0.75, rot); gBlock(...at(2.12), 1.35, 0.55, rot); }
  const asphalt = fine(dusk(clipped({ roughness: 0.95, map: speckle("#6b665f", "#5b564f", "#7d776e", 1) }), 0.12), "asphalt", { per: 5 });
  { const p = all(G, [[808, 985], [880, 985], [880, 1206], [808, 1206]]), s = all(G, [[878, 916], [1050, 916], [1050, 1036], [980, 1036], [980, 1066], [878, 1066]]); for (const v of [p, s]) add(plate(v, by(5)), asphalt, Y0 + 0.02).castShadow = false; }
  // the long curved benches
  for (const line of [[[610, 795], [690, 800], [684, 860], [684, 900], [610, 905]], [[510, 992], [585, 1030], [580, 1080], [544, 1108]], [[542, 1152], [580, 1190], [572, 1238]], [[232, 1110], [214, 1160], [214, 1208], [262, 1208]], [[995, 487], [1056, 560], [1050, 610], [1020, 640]], [[1000, 735], [1036, 760], [1034, 832]], [[1022, 286], [1040, 320], [1022, 360]], [[950, 1320], [918, 1372], [950, 1395]]]) {
    const p = all(G, line), c = [], mid = (i) => [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2], N = p.length;
    for (let i = 1; i < N - 1; i++) { const a = i === 1 ? p[0] : mid(i - 1), b = i === N - 2 ? p[N - 1] : mid(i); for (let k = i === 1 ? 0 : 1; k <= 10; k++) { const t = k / 10, u = 1 - t; c.push([0, 1].map((v) => u * u * a[v] + 2 * u * t * p[i][v] + t * t * b[v])); } }
    for (let i = 0; i + 1 < c.length; i++) { const [a, b] = [c[i], c[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; put("pale", x, 0, z, l + 0.1, 0.4, 0.5, rot); put("timber", x, 0.4, z, l + 0.1, 0.06, 0.62, rot); gBlock(x, z, l, 0.6, rot); }
  }

  // ---- the low shops along the south street ----
  // (their walls: with the shops, below)
  { // FD-508: built-up stainless letters TATU ART GALLERY on the upper storey of the shops' street front
    const t = canvasTex(1024, 128, (g) => { g.font = "bold 104px Arial, Helvetica, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "rgba(30,26,22,.45)"; g.fillText("TATU ART GALLERY", 516, 70); const f = g.createLinearGradient(0, 14, 0, 114); f.addColorStop(0, "#f4f2ee"); f.addColorStop(1, "#8e8a84"); g.fillStyle = f; g.fillText("TATU ART GALLERY", 512, 66); });
    const m = dusk(clipped({ map: t, transparent: true, alphaTest: 0.35, roughness: 0.3, metalness: 0.5 }), 0.7, "#fff1d6"), [x0, z1] = G(163, 1638), [x1] = G(622, 1638);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.125), m); sign.position.set((x0 + x1) / 2, 5.15, z1 + 0.06); group.add(sign);
  }
  add(plate(SHOPS, (x, z) => [x / 8, z / 8]), fine(dusk(clipped({ map: speckle("#6f9552", "rgba(84,124,62,.5)", "rgba(134,166,90,.45)", 3), roughness: 1 }), 0.14), "lawn", { per: 8 }), 5.95); add(plate(STRIP, inPlot), terrace, 6.3);

  // ---- the corner block (sheets DD-DR-A-FD-501..504): shops at the foot, three office floors and a roof terrace behind a
  // screen of square frames, each holding a glass diamond folded out to a point, with perforated metal in the corners ----
  // The sheets set the office's street at -2.70 and its floors at +1.60, +5.10, +8.60 and +12.10 (the roof); the site's street
  // is its ground, so the block stands 2.8 m higher than those figures: shops 0 to 4.3, screen 4.3 to 17.0, roof at 14.8.
  const OY = 2.8, ORF = 12 + OY;
  add(plate(OFFICE), soffit, 1.45 + OY);
  for (const [a, b] of [[1.5, 5], [5, 8.5], [8.5, 12]]) glazedBand(OFFICE, a + OY, b + OY, 2, null, { kind: 1, wide: 3 });
  {
    // rows of the screen, bottom up: a 150 sill, 3675, 3400 and 3500 rows of whole diamonds, a 1825 row of half diamonds
    // as the terrace parapet and a 150 cap. Bays: the long face 750 | 3340 | 9 x 3490 | 3340 | 750, the short faces
    // 150 | 3083 | 7 x 3233 | 3083 | 750 (front and left elevations of FD-501).
    const Y = [0, 0.15, 3.825, 7.225, 10.725, 12.55, 12.7].map((v) => v + 1.5 + OY);
    const LONG = [0.75, 3.34, ...Array(9).fill(3.49), 3.34, 0.75], SHORT = [0.15, 3.083, ...Array(7).fill(3.233), 3.083, 0.75];
    const cut = canvasTex(1024, 512, (g) => {
      g.fillStyle = "#fff"; g.fillRect(0, 0, 1024, 512);
      g.fillStyle = "#000"; g.beginPath(); g.moveTo(256, 0); g.lineTo(512, 256); g.lineTo(256, 512); g.lineTo(0, 256); g.closePath(); g.fill();
      for (let y = 6; y < 512; y += 12) for (let x = (y % 24 ? 6 : 12); x < 1024; x += 12) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }   // the perforation
    });
    cut.colorSpace = THREE.NoColorSpace; cut.anisotropy = 8;
    const pos = [], uv = [], gpos = [], segs = [], cx = SCREEN.reduce((t, p) => t + p[0], 0) / 4, cz = SCREEN.reduce((t, p) => t + p[1], 0) / 4;
    for (const e of edges(SCREEN)) {
      if (!e.i) continue;                                    // the north side meets the podium
      const bays = e.len > 35 ? LONG : SHORT, k = e.len / bays.reduce((t, b) => t + b, 0), d = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len];
      let n = [d[1], -d[0]]; const m = along(e, 0.5); if ((m[0] - cx) * n[0] + (m[1] - cz) * n[1] < 0) n = [-n[0], -n[1]];
      const P = (s, y, o = 0) => [e.a[0] + d[0] * s + n[0] * o, y, e.a[1] + d[1] * s + n[1] * o];
      const quad = (s0, s1, y0, y1, u0, u1, v0, v1) => { pos.push(...P(s0, y0), ...P(s1, y0), ...P(s1, y1), ...P(s0, y1)); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); };
      const tri = (a, b, c) => gpos.push(...a, ...b, ...c);
      let s = 0;
      for (const [bi, b0] of bays.entries()) {
        const s0 = s, s1 = s + b0 * k, sm = (s0 + s1) / 2; s = s1;
        segs.push([P(s0, Y[0], 0.06), P(s0, Y[6], 0.06), 0.1]);
        if (bi === 0 || bi === bays.length - 1) { quad(s0, s1, Y[1], Y[5], 0.5, 1, 0, 1); continue; }   // the plain end strips
        for (let r = 1; r <= 4; r++) {
          const y0 = Y[r], y1 = Y[r + 1], ym = (y0 + y1) / 2, top = r === 4;
          quad(s0, s1, y0, y1, 0, 0.5, 0, top ? 0.5 : 1);
          if (top) {                                         // the parapet: half a diamond, flat, open to the terrace
            segs.push([P(s0, y1), P(sm, y0), 0.08], [P(sm, y0), P(s1, y1), 0.08]);
            continue;
          }
          const L = P(s0, ym), R = P(s1, ym), T = P(sm, y1), B = P(sm, y0), C = P(sm, ym, 0.35);
          tri(L, B, C); tri(B, R, C); tri(R, T, C); tri(T, L, C);
          for (const [a, b] of [[L, B], [B, R], [R, T], [T, L]]) segs.push([a, b, 0.09]);
          for (const v of [L, B, R, T]) segs.push([v, C, 0.06]);
        }
      }
      segs.push([P(s, Y[0], 0.06), P(s, Y[6], 0.06), 0.1]);
      for (const y of Y) segs.push([P(0, y, 0.06), P(e.len, y, 0.06), y === Y[0] || y === Y[6] ? 0.15 : 0.1]);
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    pg.setIndex(Array.from({ length: pos.length / 12 }, (_, q) => [q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3]).flat()); pg.computeVertexNormals();
    group.add(lit(new THREE.Mesh(pg, clipped({ color: "#93593a", alphaMap: cut, alphaTest: 0.5, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide }))));
    const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gpos, 3)); gg.computeVertexNormals();
    const glass = new THREE.Mesh(gg, clipped({ color: "#5f7f8c", roughness: 0.06, metalness: 0.55, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    glass.userData.unseen = true; group.add(glass);
    const fr = lit(new THREE.InstancedMesh(BOX, over(clipped({ color: "#5a3324", roughness: 0.5, metalness: 0.3 }), "powder"), segs.length)), o = new THREE.Object3D();
    segs.forEach(([a, b, w], q) => { o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.lookAt(b[0], b[1], b[2]); o.scale.set(w, w, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + w); o.updateMatrix(); fr.setMatrixAt(q, o.matrix); });
    group.add(fr);
  }
  add(band(OFFICE, ORF, ORF + 1, 24), plain); add(plate(OFFICE, inPlot), terrace, ORF);
  for (const [xa, ya, xb, yb, h, key] of [[1602, 1100, 1698, 1216, 4.4, "pale"], [1790, 1133, 1833, 1226, 0.8, "grey"], [1548, 1314, 1588, 1513, 1.2, "bed"], [1678, 1314, 1718, 1513, 1.2, "bed"]]) { const a = L(xa, ya), b = L(xb, yb); put(key, (a[0] + b[0]) / 2, ORF, (a[1] + b[1]) / 2, b[0] - a[0], h, b[1] - a[1]); }
  pergola(...L(1840, 1400), ORF, 10, 9, 3.2); for (const [a, b] of [[1780, 1330], [1800, 1470], [1920, 1440]]) shades.push([...L(a, b), ORF]);
  for (const e of edges(grow(OFFICE, -0.6))) for (let i = 0; i < 4; i++) { const [x, z] = along(e, i / 4); put("pale", x, 0, z, 0.7, 1.5 + OY, 0.7); gBlock(x, z, 0.7, 0.7); }

  // ---- things in the plaza ----
  for (const [x, y] of [[444, 123], [390, 282], [355, 405]]) { const [a, b] = G(x, y); put("grey", a, 0.05, b, 3.9, 0.5, 3.9, -0.27); put("bed", a, 0.5, b, 3, 0.25, 3, -0.27); gBlock(a, b, 3.9, 3.9, -0.27); }
  for (const [x, y] of [[318, 530], [497, 700], [233, 712]]) { const [a, b] = G(x, y); put("pale", a, 0, b, 0.8, G7, 0.8); gBlock(a, b, 0.8, 0.8); }                                        // columns of the passage
  for (const y of [360, 480, 600, 720, 832]) { const [a, b] = L(1295, y); put("pale", a - 0.3, 0, b, 0.7, G7, 0.7); gBlock(a - 0.3, b, 0.7, 0.7); }
  for (const x of [497, 603]) { const [a, b] = G(x, 1437); put("grey", a, 0, b, 1.4, 0.7, 1.4); gBlock(a, b, 1.4, 1.4); }
  // the parking entrance under the base at its south-east corner, with the name over it
  { const a = H(617, 1762), b = H(752, 1762), w = b[0] - a[0];
    const sign = front(512, 620, (g, night) => {
      const f = g.createLinearGradient(0, 350, 0, 620); f.addColorStop(0, night ? "#c98a48" : "#1b1917"); f.addColorStop(1, night ? "#4d3118" : "#4a443d");
      if (!night) { g.fillStyle = "#e6dcca"; g.fillRect(0, 0, 512, 620); g.strokeStyle = "rgba(150,120,86,.35)"; g.lineWidth = 2; for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) g.strokeRect(i * 64, j * 64, 64, 64); }
      g.fillStyle = f; g.fillRect(26, 350, 460, 270);
      g.textAlign = "center"; g.fillStyle = night ? "#ffd9a0" : "#5a2a1c"; g.font = "600 92px Georgia, serif"; g.fillText("JABALI", 256, 165); g.font = "500 34px Arial, sans-serif"; g.fillText("T O W E R S", 256, 220); g.font = "600 30px Arial, sans-serif"; g.fillText("P A R K I N G", 256, 330);
    });
    add(new THREE.PlaneGeometry(w, 9.7), sign).position.set((a[0] + b[0]) / 2, 4.85, BASE[7][1] + 0.12); }

  // ---- the restaurants of the ground floor, from DD-DR-A-GAP-100-GF ----
  // Each unit's outline is traced from the sheet's hatching and laid on the site by the plot's corner marks JB1, JB2, JB7 and
  // JB6a, which agree to 3 cm; where a dining room meets its kitchen is read off the sheet to about a metre. The fit-out
  // (tables, counters, lamps) is indicative, as no interior drawings exist yet.
  const ROOM = {
    fb16: [[-5.1, -34.7], [-16.8, -41.9], [-13.8, -48.5], [-12.5, -48.8], [-1.1, -43.6]],                 // RS-GF-16, on the north street
    k07: [[0.9, -31.0], [-5.1, -34.7], [-1.1, -43.6], [5.3, -40.7]],                                      // RS-GF-07, the kitchen between them
    fb15: [[11.9, -25.0], [6.8, -27.4], [0.9, -31.0], [5.3, -40.7], [16.8, -35.4]],                        // RS-GF-15, the corner on the plaza
    k08: [[6.9, -27.1], [12.1, -24.5], [9.6, -19.4], [4.4, -22.0]],                                       // RS-GF-08: its kitchen
    fb08: [[9.6, -19.4], [11.2, -19.0], [11.45, -16.1], [10.1, -12.6], [6.4, -13.1], [4.2, -13.4], [0.9, -14.9], [4.4, -22.0]],   // its dining room, out to the glass
    fb05: grow(CAFE, -0.3),                                                                                // RS-GF-05: the whole pavilion
  };
  const segD = (e, x, z) => { const ux = e.b[0] - e.a[0], uz = e.b[1] - e.a[1], k = Math.max(0, Math.min(1, ((x - e.a[0]) * ux + (z - e.a[1]) * uz) / (e.len * e.len))); return Math.hypot(x - e.a[0] - ux * k, z - e.a[1] - uz * k); };
  const onFace = (e, outline) => edges(outline).some((f) => segD(f, ...along(e, 0.5)) < 1.5);
  const outward = (ring, e) => { const n = [(e.b[1] - e.a[1]) / e.len, -(e.b[0] - e.a[0]) / e.len], [x, z] = along(e, 0.5); return inside(ring, x + n[0] * 0.4, z + n[1] * 0.4) ? [-n[0], -n[1]] : n; };
  // what the rooms are lined with: lit from within by day as well as after dark
  const lined = (w, h, draw, k) => { const t = wrap(canvasTex(w * q, h * q, (g) => { g.scale(q, q); draw(g); })); return clipped({ map: t, emissive: "#ffe2c0", emissiveMap: t, emissiveIntensity: k, roughness: 0.8, side: THREE.DoubleSide }); };
  const oak = lined(256, 256, (g) => {   // 2 m of oak strip floor
    const rr = rnd(41);
    for (let y = 0; y < 256; y += 32) for (let x = -((y / 32) % 2) * 64; x < 256; x += 128) { g.fillStyle = `hsl(${25 + rr() * 6},${36 + rr() * 10}%,${40 + rr() * 10}%)`; g.fillRect(x, y, 127, 31); }
    g.fillStyle = "rgba(50,25,12,.4)"; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 256, 1.5);
  }, 0.2);
  const ceilM = lined(256, 256, (g) => { g.fillStyle = "#d6c8b2"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#8a5a36"; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 13, 256); }, 0.25); if (!small) boxed(ceilM, "veneer", { tint: 0.5, relief: 0.6, near: 4, far: 18 });
  const P = 460 / 3.6, Yw = (m) => (3.6 - m) * P;
  const wallM = lined(384, 460, (g) => {   // 3 m of plaster over oak panelling, with a wall light
    g.fillStyle = "#e4d4bd"; g.fillRect(0, 0, 384, 460);
    const f = g.createRadialGradient(192, Yw(2.35), 4, 192, Yw(2.35), 160); f.addColorStop(0, "rgba(255,206,150,.6)"); f.addColorStop(1, "rgba(255,206,150,0)"); g.fillStyle = f; g.fillRect(0, 0, 384, Yw(1.05));
    g.fillStyle = "#3a2a20"; g.fillRect(184, Yw(2.45), 16, 18);
    g.fillStyle = "#7a4a2c"; g.fillRect(0, Yw(1.05), 384, 1.05 * P); g.fillStyle = "rgba(40,20,10,.35)"; for (let x = 0; x < 384; x += 48) g.fillRect(x, Yw(1.05), 2, 1.05 * P);
    g.fillStyle = "#5a3620"; g.fillRect(0, Yw(1.1), 384, 8);
  }, 0.3);
  const passM = lined(512, 460, (g) => {   // 4 m of the wall to the kitchen: the pass, its shelves and heat lamps
    g.fillStyle = "#e4d4bd"; g.fillRect(0, 0, 512, 460);
    g.fillStyle = "#2f2a26"; g.fillRect(40, Yw(2.3), 432, 1.25 * P);
    const f = g.createLinearGradient(0, Yw(2.3), 0, Yw(1.05)); f.addColorStop(0, "#f6f1e8"); f.addColorStop(1, "#b9b5ae"); g.fillStyle = f; g.fillRect(48, Yw(2.24), 416, 1.12 * P);
    g.fillStyle = "#8d8a85"; for (const m of [1.75, 1.45]) g.fillRect(48, Yw(m), 416, 5);
    g.fillStyle = "#d9a24e"; for (let x = 70; x < 460; x += 64) g.fillRect(x, Yw(2.2), 22, 7);
    g.fillStyle = "#c9c4bb"; g.fillRect(30, Yw(1.12), 452, 14);
    g.fillStyle = "#7a4a2c"; g.fillRect(0, Yw(1.0), 512, 1.0 * P);
  }, 0.45);
  const tileM = lined(256, 256, (g) => { g.fillStyle = "#eceeec"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#c4c8c5"; for (let i = 0; i < 256; i += 32) { g.fillRect(0, i, 256, 2); g.fillRect(i, 0, 2, 256); } }, 0.3);
  const glass = clearGlass(clipped({ color: "#cfe0e4", roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }));

  // ---- the shops of the ground floor, and two more restaurants, from the same sheet ----
  // Each unit is the sheet's retail hatching, split where its labels say: RS-GF-04 (a restaurant), 03 and 01 in the low building
  // on the south street; OB-GF-RS1 to RS4 at the foot of the corner block, RS2 a restaurant. Where two units meet is read to about
  // a metre, and each unit's front is taken out to its building's glass. The fit-out is indicative.
  const UNIT = {
    gf04: { ring: STRIP, kind: "fnb", door: [7, 0.855], pts: [[38.33, 11.81], [31.24, 11.81], [30.71, 12.34], [30.78, 18.51], [32.05, 18.72], [32.03, 22.0], [38.9, 22.0], [38.89, 12.37]] },   // its door by the sign
    gf03: { ring: STRIP, kind: "fashion", pts: [[32.02, 23.34], [30.71, 23.94], [30.72, 26.76], [32.06, 27.19], [32.17, 32.09], [32.03, 36.74], [30.8, 37.4], [30.8, 42.81], [36.76, 42.8], [36.76, 37.76], [37.74, 37.58], [38.13, 36.6], [37.91, 26.12], [38.9, 22.0], [32.03, 22.0]] },
    gf01: { ring: SHOPS, kind: "home", pts: [[30.4, 37.41], [15.87, 37.39], [15.38, 40.64], [9.8, 40.11], [9.24, 38.67], [8.96, 43.46], [20.71, 43.03], [22.79, 44.05], [30.4, 43.8]] },
    rs4: { ring: OFFICE0, kind: "beauty", pts: [[50.75, 18.32], [50.78, 23.5], [56.53, 23.5], [56.68, 21.35], [59.01, 20.82], [59.01, 18.28]] },
    rs3: { ring: OFFICE0, kind: "fashion", pts: [[50.78, 23.5], [50.48, 32.0], [56.0, 32.0], [56.0, 23.5]] },
    rs22: { ring: OFFICE0, kind: "home", pts: [[66.04, 31.92], [66.03, 26.24], [60.71, 25.86], [60.35, 25.15], [58.66, 25.16], [58.24, 26.43], [56.82, 26.18], [56.53, 23.5], [56.0, 23.5], [56.0, 32.0]] },
    rs2: { ring: OFFICE0, kind: "fnb", pts: [[50.49, 44.06], [65.87, 43.94], [66.29, 43.38], [67.63, 43.87], [67.63, 38.48], [70.5, 38.13], [70.5, 32.0], [50.48, 32.0]] },
    rs1: { ring: OFFICE0, kind: "beauty", pts: [[74.4, 38.15], [74.34, 43.94], [84.18, 43.72], [84.17, 35.54], [72.21, 35.51], [72.03, 32.0], [70.5, 32.0], [70.5, 38.13]] },
  };
  if (!small) { const o = { near: 4, far: 18 }; fine(oak, "plank", { per: 2, ...o }); fine(tileM, "clubtile", { per: 2, ...o }); boxed(wallM, "plaster", { tint: 0.5, relief: 0.8, ...o }); boxed(passM, "plaster", { tint: 0.4, relief: 0.6, ...o }); }
  // the fronts the units sit behind: how high the shop glass runs, and the picture that stays above it (or is the whole wall where no
  // shop is behind); a ceiling a little under the glass's head
  const FRONT = new Map([[SHOPS, { top: 6.6, head: 3.4, mat: clay, bay: 6, pier: 1 }], [STRIP, { top: 6.9, head: 3.4, mat: clay, bay: 6, pier: 1 }], [OFFICE0, { top: 1.5 + OY, head: 1.1 + OY, mat: shop, bay: 8 }]]);
  const segT = (f, x, z) => ((x - f.a[0]) * (f.b[0] - f.a[0]) + (z - f.a[1]) * (f.b[1] - f.a[1])) / (f.len * f.len);
  const lineD = (f, x, z) => Math.abs((x - f.a[0]) * (f.b[1] - f.a[1]) - (z - f.a[1]) * (f.b[0] - f.a[0])) / f.len;
  const outdoors = (x, z) => inside(PLOT, x, z) && ![BASE, GROUND, CAFE, SHOPS, STRIP, OFFICE0].some((p) => inside(p, x, z));
  for (const u of Object.values(UNIT)) for (let pass = 0; pass < 2; pass++) for (const f of edges(u.ring))   // out to the glass
    u.pts = u.pts.map(([x, z]) => { const t = segT(f, x, z); if (lineD(f, x, z) > 2.6 || t < -0.05 || t > 1.05) return [x, z]; const [a, b] = along(f, Math.max(0, Math.min(1, t))), [nx, nz] = outward(u.ring, f); return [a - nx * 0.06, b - nz * 0.06]; });
  // where along a front a unit lies behind its glass, in parts of the side
  const behind = (u, f) => {
    const ts = [];
    for (const e of edges(u.pts)) if (e.len > 0.3 && lineD(f, ...e.a) < 0.3 && lineD(f, ...e.b) < 0.3) ts.push(segT(f, ...e.a), segT(f, ...e.b));
    if (!ts.length) return null;
    let a = Math.max(0, Math.min(...ts)), b = Math.min(1, Math.max(...ts));
    if (a * f.len < 1.2) a = 0; if ((1 - b) * f.len < 1.2) b = 1;
    return (b - a) * f.len > 1.5 ? [a, b] : null;
  };
  // a shop's door: on its longest front a visitor can reach, unless the sheet shows it
  for (const u of Object.values(UNIT)) {
    if (u.door) { u.door = [u.ring, ...u.door]; continue; }
    let best = null;
    for (const f of edges(u.ring)) {
      const s = behind(u, f); if (!s) continue;
      const mid = (s[0] + s[1]) / 2, L = (s[1] - s[0]) * f.len, [nx, nz] = outward(u.ring, f);
      let t = mid, top = -9;   // where along it: clear of columns and benches by the glass, as near the middle as that allows
      for (let k = s[0] + 1.3 / f.len; k <= s[1] - 1.3 / f.len; k += 0.25 / f.len) {
        const [x, z] = along(f, k), c = Math.min(2.2, ...gBoxes.filter(([a, b]) => lineD(f, a, b) < 1.6).map(([a, b, w, d]) => Math.hypot(x - a, z - b) - Math.max(w, d))) - Math.abs(k - mid) * f.len * 0.05;
        if (c > top) { top = c; t = k; }
      }
      const [x, z] = along(f, t);
      if (outdoors(x + nx * 2.5, z + nz * 2.5) && (!best || L > best.L + 0.5)) best = { L, i: f.i, t };
    }
    u.door = best && [u.ring, best.i, best.t];
  }
  const DOORS = [[GROUND, 1, 0.5], [GROUND, 3, 0.75], [CAFE, 7, 0.5], [CAFE, 5, 0.5], ...Object.values(UNIT).filter((u) => u.door).map((u) => u.door)], DW = 1.05;

  // glass, and the pictures, as runs along a side: one mesh for each
  const sgnOf = new Map(), sgn = (p) => { if (!sgnOf.has(p)) sgnOf.set(p, Math.sign(edges(p).reduce((s, { a, b }) => s + a[0] * b[1] - b[0] * a[1], 0))); return sgnOf.get(p); };
  const glassQ = [], picQ = new Map();
  const quad = (list, ring, e, t0, t1, y0, y1, bay, v0 = 0, v1 = 1) => list.push([along(e, t0), along(e, t1), y0, y1, Math.max(1, Math.round(((t1 - t0) * e.len) / bay)), v0, v1, sgn(ring)]);
  const quads = (list) => {
    const pos = [], uv = [], nor = [], idx = [];
    for (const [a, b, y0, y1, n, v0, v1, sg] of list) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = pos.length / 3, nx = ((b[1] - a[1]) / len) * sg, nz = (-(b[0] - a[0]) / len) * sg;
      pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]);
      if (sg > 0) uv.push(n, v0, 0, v0, 0, v1, n, v1); else uv.push(0, v0, n, v0, n, v1, 0, v1);
      for (let q = 0; q < 4; q++) nor.push(nx, 0, nz);
      if (sg > 0) idx.push(k, k + 2, k + 1, k, k + 3, k + 2); else idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  };
  const runs = (a, b, holes) => { const out = []; let s = a; for (const [h0, h1] of holes) { if (h1 <= s || h0 >= b) continue; if (h0 > s) out.push([s, h0]); s = Math.max(s, h1); } if (s < b) out.push([s, b]); return out; };
  const holesOn = (ring, e) => DOORS.filter(([r, j]) => r === ring && j === e.i).map(([, , t]) => [t - DW / e.len, t + DW / e.len]).sort((a, b) => a[0] - b[0]);
  // a glass front from the ground to `top`: mullions every 2.74 m as on FD-515, a head, a transom at door height, and a door left open
  const glaze = (ring, e, t0, t1, top) => {
    const hs = holesOn(ring, e), open = runs(t0, t1, hs);
    for (const [a, b] of open) { quad(glassQ, ring, e, a, b, Y0, top, 1e9); const [x, z] = along(e, (a + b) / 2); put("dark", x, 2.7, z, (b - a) * e.len, 0.06, 0.1, e.rot); }
    const n = Math.max(1, Math.round(((t1 - t0) * e.len) / 2.74));
    for (let k = 0; k <= n; k++) { const t = t0 + ((t1 - t0) * k) / n; if (hs.some(([a, b]) => t > a - 0.4 / e.len && t < b + 0.4 / e.len)) continue; const [x, z] = along(e, t); put("dark", x, Y0, z, 0.09, top - Y0, 0.14, e.rot); }
    const [mx, mz] = along(e, (t0 + t1) / 2); put("dark", mx, top - 0.14, mz, (t1 - t0) * e.len, 0.14, 0.16, e.rot);
  };
  // RS-GF-08's room ends short of two of the plaza's fronts: glass only as far as the room, the closed shop front beyond it
  const ROOMTO = { 3: [0.413, 1], 4: [0, 0.725] };
  picQ.set(shop, []);
  for (const [ring, sides, top] of [[GROUND, GLZ, CEIL], [CAFE, [0, 1, 2, 3, 4, 5, 6, 7, 8], CEILC]]) for (const e of edges(ring)) if (sides.includes(e.i)) {
    const [a, b] = (ring === GROUND && ROOMTO[e.i]) || [0, 1];
    glaze(ring, e, a, b, top);
    for (const [c, d] of runs(0, 1, [[a, b]])) quad(picQ.get(shop), ring, e, c, d, 0, top, 8, 0, 0.5);
  }
  // the north street's front as the rooms behind it see it: glazed on the ground floor sheet (outside, FD-511 draws louvres)
  { const inset = grow(GROUND, -0.22); glaze(inset, edges(inset)[14], 0, 1, CEIL); }
  // the shops' fronts: glass where a unit is behind, stone piers on the low building's 6 m bays, the picture above; the picture alone elsewhere
  for (const [ring, F] of FRONT) {
    if (!picQ.has(F.mat)) picQ.set(F.mat, []);
    const units = Object.values(UNIT).filter((u) => u.ring === ring);
    for (const e of edges(ring)) {
      const seen = units.map((u) => behind(u, e)).filter(Boolean).sort((a, b) => a[0] - b[0]), merged = [];
      for (const s of seen) { const m = merged[merged.length - 1]; if (m && s[0] <= m[1] + 0.8 / e.len) m[1] = Math.max(m[1], s[1]); else merged.push([...s]); }
      for (const [a, b] of runs(0, 1, merged)) quad(picQ.get(F.mat), ring, e, a, b, 0, F.top, F.bay);
      for (const [a, b] of merged) {
        glaze(ring, e, a, b, F.head); quad(picQ.get(F.mat), ring, e, a, b, F.head, F.top, F.bay, F.head / F.top, 1);
        if (F.pier) { const n = Math.max(1, Math.round(((b - a) * e.len) / 6)), hs = holesOn(ring, e); for (let k = 0; k <= n; k++) { const t = a + ((b - a) * k) / n; if (hs.some(([p, q]) => t > p - 0.5 / e.len && t < q + 0.5 / e.len)) continue; const [x, z] = along(e, t), [nx, nz] = outward(ring, e); put("pale", x + nx * 0.12, 0, z + nz * 0.12, 0.55, F.head, 0.42, e.rot); mark("dirt", [x + nx * 0.334, z + nz * 0.334], 0.25, [nx, nz], { size: [0.54, 0.45] }); } }
      }
    }
  }
  for (const [a, b, y0, y1, , , , sg] of picQ.get(shop)) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 0.05) glazing(a, b, [((b[1] - a[1]) / l) * sg, (-(b[0] - a[0]) / l) * sg], y0, y1, { bay: 2, transom: y0 < 0.5 ? 2.7 : 0 }); }
  picQ.delete(shop);
  // where the low shops have no unit behind them the glass between the piers is glazed the same way, over the picture
  for (const [a, b, y0, , n, , , sg] of picQ.get(clay)) if (!y0) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), o = [((b[1] - a[1]) / l) * sg, (-(b[0] - a[0]) / l) * sg], p = (u) => { const t = (sg > 0 ? n - u : u) / n; return [a[0] + (b[0] - a[0]) * t + o[0] * 0.02, a[1] + (b[1] - a[1]) * t + o[1] * 0.02]; }; for (let i = 0; i < n; i++) if (l / n > 2) glazing(p(i + 58 / 512), p(i + 506 / 512), o, 0.1, 3.4, { floor: 0, bay: 1.35, transom: 2.6 }); }
  for (const [mat, list] of picQ) add(quads(list), mat);
  { const m = add(shopRooms.geometry(), roomGlass(clipped({ color: "#000000", emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.04 }))); m.castShadow = false; glows.push([m.material, 0, 1]); }
  for (const [a, b, , y1, , , , sg] of glassQ) {   // dots on every clear pane at the height of the eye, so nobody walks into it
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / 1.37), o = [((b[1] - a[1]) / l) * sg, (-(b[0] - a[0]) / l) * sg];
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; mark("dots", [a[0] + (b[0] - a[0]) * t + o[0] * 0.012, a[1] + (b[1] - a[1]) * t + o[1] * 0.012], 1.6, o, { size: [Math.min(1.2, (l / n) * 0.92), 0.1] }); }
  }
  { const m = new THREE.Mesh(quads(glassQ), glass); m.userData.unseen = true; group.add(m); }
  add(plate(CAFE, by(7.2)), roof, G7);   // the pavilion's roof
  // at each door: the opening left clear, its two glass leaves slid open beside it, a canopy, a mat, and the ground before it to walk on
  const pend = [], walkIn = [], roomRims = [], leaves = [];
  const doorPts = DOORS.map(([ring, i, t]) => {
    const e = edges(ring)[i], [x, z] = along(e, t), [nx, nz] = outward(ring, e), [ux, uz] = [(e.b[0] - e.a[0]) / e.len, (e.b[1] - e.a[1]) / e.len];
    put("grey", x + nx * 0.6, 2.75, z + nz * 0.6, 2.8, 0.12, 1.2, e.rot);
    for (const k of [-1, 1]) {
      const [a, b] = along(e, t + (k * DW) / e.len); put("dark", a, Y0, b, 0.1, 2.75, 0.18, e.rot);
      const [c, d] = along(e, t + (k * (DW + 0.5)) / e.len); leaves.push([c - nx * 0.14, d - nz * 0.14, e.rot]); put("dark", c - nx * 0.14 + ux * k * 0.5, Y0, d - nz * 0.14 + uz * k * 0.5, 0.05, 2.62, 0.05, e.rot);
    }
    put("dark", x - nx * 0.75, Y0, z - nz * 0.75, 1.9, 0.012, 1.1, e.rot);
    for (const k of [-1, 1]) { const [c, d] = along(e, t + (k * (DW + 0.5)) / e.len); mark("prints", [c - nx * 0.12, d - nz * 0.12], 1.15, [nx, nz]); } { const [c, d] = along(e, t - (DW + 0.62) / e.len); mark("nosmoke", [c + nx * 0.014, d + nz * 0.014], 1.95, [nx, nz], { size: [0.2, 0.2] }); }
    walkIn.push([[-1, -1.2], [1, -1.2], [1, 4.2], [-1, 4.2]].map(([u, n]) => [x + ux * u + nx * n, z + uz * u + nz * n]));
    return [x, z, nx, nz, e];
  });

  // a table with two or four chairs, a pendant over it, and room kept round it
  const table = (x, z, rot, four, top) => {
    put("dark", x, Y0, z, 0.1, 0.72, 0.1, rot); put("dark", x, Y0, z, 0.5, 0.03, 0.5, rot); put("white", x, Y0 + 0.72, z, 0.78, 0.04, 0.78, rot);
    const c = Math.cos(rot), s = Math.sin(rot);
    for (const [ax, az] of four ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 0], [-1, 0]]) {
      const dx = ax * c + az * s, dz = -ax * s + az * c;
      put("dark", x + dx * 0.62, Y0, z + dz * 0.62, 0.34, 0.42, 0.34, rot); put("timber", x + dx * 0.62, Y0 + 0.42, z + dz * 0.62, 0.44, 0.05, 0.44, rot);
      put("timber", x + dx * 0.84, Y0 + 0.47, z + dz * 0.84, ax ? 0.05 : 0.42, 0.42, ax ? 0.42 : 0.05, rot);
    }
    gBlock(x, z, 2.1, four ? 2.1 : 0.9, rot);
    if (top) { pend.push([x, top - 0.8, z, 0.11]); put("dark", x, top - 0.75, z, 0.015, 0.75, 0.015, 0); }
  };

  // the dining rooms: floor, ceiling, walls (the pass where the kitchen is), a bar along the pass, and tables
  for (const [room, kit, top, walk, pad] of [[ROOM.fb16, ROOM.k07, CEIL, 0, 0.15], [ROOM.fb15, ROOM.k07, CEIL, 1, 0.15], [ROOM.fb08, ROOM.k08, CEIL, 1, 0], [ROOM.fb05, null, CEILC, 1, 0.25]]) {   // pad: how far the floor reaches past the traced edge, to the glass
    const outline = top === CEILC ? CAFE : GROUND, es = edges(room);
    const inner = es.filter((e) => !onFace(e, outline) || (room === ROOM.fb08 && e.i === 0)), kw = kit ? inner.filter((e) => edges(kit).some((f) => segD(f, ...along(e, 0.5)) < 0.4)).map((e) => e.i) : [];
    const plainW = inner.map((e) => e.i).filter((i) => !kw.includes(i));
    add(plate(grow(room, pad), by(2)), oak, Y0 + 0.015).castShadow = false;
    add(plate(grow(room, pad), by(2)), ceilM, top - 0.01).castShadow = false;
    if (plainW.length) add(band(room, Y0, top, 3, plainW), wallM);
    if (kw.length) add(band(room, Y0, top, 4, kw), passM);
    if (walk) { walkIn.push(grow(room, 0.9)); for (const e of inner) roomRims.push([...e.a, ...e.b, 0.35]); }
    let bar = null;
    if (kw.length) {   // the bar: a counter 1.5 m out from the pass, stools on the room's side
      const be = edges(grow(room, -1.5))[kw[0]], se = edges(grow(room, -2.15))[kw[0]], w = be.len * 0.7, [x, z] = along(be, 0.5);
      put("bronze", x, Y0, z, w, 1.02, 0.55, be.rot); put("white", x, Y0 + 1.02, z, w + 0.1, 0.05, 0.72, be.rot);
      for (let k = 0.5 - 0.35 * (w / se.len); k < 0.5 + 0.35 * (w / se.len); k += 0.75 / se.len) { const [a, b] = along(se, k); put("dark", a, Y0, b, 0.34, 0.74, 0.34, se.rot); }
      gBlock(x, z, w + 0.2, 1.1, be.rot); bar = es[kw[0]];
    }
    // tables on a 2.7 m grid square to the room's longest side, clear of the walls and of the bar
    const L0 = es.reduce((a, e) => (e.len > a.len ? e : a)), ux = (L0.b[0] - L0.a[0]) / L0.len, uz = (L0.b[1] - L0.a[1]) / L0.len, keep = grow(room, -1.3);
    const cx = room.reduce((a, p) => a + p[0], 0) / room.length, cz = room.reduce((a, p) => a + p[1], 0) / room.length;
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
      const x = cx + (ux * i - uz * j) * 2.7, z = cz + (uz * i + ux * j) * 2.7;
      if (!inside(keep, x, z) || (bar && segD(bar, x, z) < 3.4) || doorPts.some(([a, b]) => Math.hypot(a - x, b - z) < 2.8)) continue;
      table(x, z, L0.rot, (i + j) % 2 === 0, top);
    }
  }
  // the kitchens: tiled, steel counters round the walls under hoods, an island
  for (const kit of [ROOM.k07, ROOM.k08]) {
    const k = grow(kit, -0.08);
    add(band(k, Y0, CEIL, 2, edges(kit).filter((e) => !onFace(e, GROUND)).map((e) => e.i)), tileM);   // not on the building's own front
    add(plate(k, by(2)), tileM, Y0 + 0.015).castShadow = false; add(plate(k, by(2)), ceilM, CEIL - 0.01).castShadow = false;
    for (const e of edges(grow(kit, -0.75))) if (e.len > 1.8) { const [x, z] = along(e, 0.5); put("grey", x, Y0, z, e.len - 1.2, 0.9, 0.65, e.rot); put("white", x, Y0 + 0.9, z, e.len - 1.2, 0.04, 0.7, e.rot); put("grey", x, 2.1, z, e.len - 1.4, 0.45, 0.85, e.rot); }
    const L0 = edges(kit).reduce((a, e) => (e.len > a.len ? e : a)), cx = kit.reduce((a, p) => a + p[0], 0) / kit.length, cz = kit.reduce((a, p) => a + p[1], 0) / kit.length;
    put("grey", cx, Y0, cz, Math.min(3, L0.len * 0.35), 0.9, 1.0, L0.rot); put("white", cx, Y0 + 0.9, cz, Math.min(3, L0.len * 0.35) + 0.08, 0.04, 1.08, L0.rot);
  }

  // the terraces outside: two-seat tables under parasols along the plaza fronts, kept clear of the doors
  for (const [ring, i, off, step] of [[GROUND, 0, 2.4, 3.0], [GROUND, 1, 2.4, 3.0], [GROUND, 3, 2.6, 3.0], [GROUND, 4, 2.6, 3.0], [CAFE, 5, 2.4, 3.2], [CAFE, 7, 2.2, 3.2]]) {
    const e = edges(ring)[i], [nx, nz] = outward(ring, e), n = Math.floor(e.len / step);
    for (let k = 0; k < n; k++) {
      const [a, b] = along(e, (k + 0.5) / n), x = a + nx * off, z = b + nz * off;
      if (doorPts.some(([dx, dz]) => Math.hypot(dx - a, dz - b) < 1.8) || [BASE, GROUND, CAFE, SHOPS, STRIP, OFFICE0].some((p) => inside(p, x, z))) continue;
      table(x, z, e.rot, false); if (k % 2 === 0) shades.push([x, z, Y0]);
    }
  }
  // and the sheet's own: two rows of four tables beside RS-GF-04, on the east side of the low shops
  for (const x of [39.8, 42.1]) for (const z of [14.0, 16.5, 19.0, 21.5]) table(x, z, Math.PI / 2, false);
  shades.push([41, 15.2, Y0], [41, 20.2, Y0]);


  // ---- inside the shops: a tiled floor, a white ceiling with light lines, white walls, shelving round them, tables and rails on the
  // floor and a counter by the door; in the two restaurants, the dining rooms' oak, panelling, a bar and tables. All indicative. ----
  const stone = lined(256, 256, (g) => {   // 1.2 m of 600 mm porcelain tiles
    const rr = rnd(77); g.fillStyle = "#ddd5c8"; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 128) for (let x = 0; x < 256; x += 128) { g.fillStyle = `hsl(36,${14 + rr() * 6}%,${84 + rr() * 5}%)`; g.fillRect(x + 1.5, y + 1.5, 125, 125); }
  }, 0.22);
  if (!small) fine(stone, "lobbytile", { per: 1.2, near: 4, far: 18 });
  const shopCeil = lined(256, 256, (g) => { g.fillStyle = "#eeeae3"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#fffaf0"; g.fillRect(112, 0, 32, 256); g.fillStyle = "rgba(0,0,0,.07)"; g.fillRect(110, 0, 2, 256); g.fillRect(144, 0, 2, 256); }, 0.65); if (!small) boxed(shopCeil, "plaster", { tint: 0.4, relief: 0.6, near: 4, far: 18 });
  const shopWall = lined(256, 400, (g) => { g.fillStyle = "#f1ede6"; g.fillRect(0, 0, 256, 400); g.fillStyle = "#cbc2b4"; g.fillRect(0, 388, 256, 12); }, 0.35); if (!small) boxed(shopWall, "plaster", { tint: 0.7, near: 4, far: 18 });
  const putIn = (k, ...v) => put(k + "/in", ...v);   // under a ceiling: no sun on them, so they cast no shadow
  const goods = ["p1", "p2", "p3", "p4", "p5"];
  const dirIn = (pts, e) => { const [nx, nz] = outward(pts, e); return [-nx, -nz]; };
  for (const [name, u] of Object.entries(UNIT)) {
    const F = FRONT.get(u.ring), top = F.head - 0.1, rr = rnd(name.length * 97 + name.charCodeAt(1) * 13 + name.charCodeAt(2));
    const es = edges(u.pts), front = (e) => edges(u.ring).some((f) => lineD(f, ...e.a) < 0.3 && lineD(f, ...e.b) < 0.3), inner = es.filter((e) => !front(e)).map((e) => e.i);
    const fnb = u.kind === "fnb", door = u.door && doorPts[DOORS.indexOf(u.door)];
    add(plate(u.pts, by(fnb ? 2 : 1.2)), fnb ? oak : stone, Y0 + 0.015).castShadow = false;
    add(plate(u.pts, by(2)), fnb ? ceilM : shopCeil, top).castShadow = false;
    if (inner.length) add(band(u.pts, Y0, top, 3, inner), fnb ? wallM : shopWall);
    if (door) { walkIn.push(grow(u.pts, 0.9)); for (const e of es) if (inner.includes(e.i)) roomRims.push([...e.a, ...e.b, 0.35]); }
    const clear = (x, z, r) => !door || Math.hypot(door[0] - x, door[1] - z) > r;
    const keep = grow(u.pts, fnb ? -1.3 : -1.6), L0 = es.reduce((a, e) => (e.len > a.len ? e : a)), ux = (L0.b[0] - L0.a[0]) / L0.len, uz = (L0.b[1] - L0.a[1]) / L0.len;
    const cx = u.pts.reduce((a, p) => a + p[0], 0) / u.pts.length, cz = u.pts.reduce((a, p) => a + p[1], 0) / u.pts.length;
    if (fnb) {   // a bar along the longest wall inside, stools before it, tables on a 2.7 m grid
      const be = es.filter((e) => inner.includes(e.i)).reduce((a, e) => (!a || e.len > a.len ? e : a), null);
      let bar = null;
      if (be && be.len > 4) {
        const [nx, nz] = dirIn(u.pts, be), [mx, mz] = along(be, 0.5), w = Math.min(8, be.len * 0.6), x = mx + nx * 1.5, z = mz + nz * 1.5;
        putIn("bronze", x, Y0, z, w, 1.02, 0.55, be.rot); putIn("white", x, Y0 + 1.02, z, w + 0.1, 0.05, 0.72, be.rot);
        putIn("timber", mx + nx * 0.25, Y0 + 0.9, mz + nz * 0.25, w, 0.04, 0.35, be.rot); putIn("timber", mx + nx * 0.25, Y0 + 1.5, mz + nz * 0.25, w, 0.04, 0.35, be.rot);
        for (let k = -w / 2 + 0.4; k <= w / 2 - 0.3; k += 0.75) { const bx = (be.b[0] - be.a[0]) / be.len, bz = (be.b[1] - be.a[1]) / be.len; putIn("dark", x + bx * k + nx * 0.65, Y0, z + bz * k + nz * 0.65, 0.34, 0.74, 0.34, be.rot); }
        gBlock(x, z, w + 0.2, 1.1, be.rot); bar = be;
      }
      for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
        const x = cx + (ux * i - uz * j) * 2.7, z = cz + (uz * i + ux * j) * 2.7;
        if (!inside(keep, x, z) || (bar && segD(bar, x, z) < 3.4) || !clear(x, z, 2.8)) continue;
        table(x, z, L0.rot, (i + j) % 2 === 0, top);
      }
      continue;
    }
    // shelving round the walls: 1.2 m bays of white shelves on dark uprights, goods on them; a hanging rail in a clothes shop
    for (const e of edges(grow(u.pts, -0.24))) {
      if (!inner.includes(e.i) || e.len < 1.6) continue;
      const [nx, nz] = dirIn(u.pts, e), n = Math.floor((e.len - 0.3) / 1.2), s0 = (e.len - n * 1.2) / 2, dx = (e.b[0] - e.a[0]) / e.len, dz = (e.b[1] - e.a[1]) / e.len;
      for (let k = 0; k <= n; k++) { const [x, z] = along(e, (s0 + k * 1.2) / e.len); putIn("dark", x, Y0, z, 0.04, 2.3, 0.4, e.rot); }
      for (let k = 0; k < n; k++) {
        const [x, z] = along(e, (s0 + (k + 0.5) * 1.2) / e.len);
        putIn("white", x - nx * 0.19, Y0, z - nz * 0.19, 1.2, 2.3, 0.02, e.rot);
        if (u.kind === "fashion" && k % 3 !== 2) {   // a rail of clothes with a shelf of folded ones over it
          putIn("steel", x, Y0 + 1.62, z, 1.16, 0.025, 0.025, e.rot); putIn("white", x, Y0 + 1.95, z, 1.16, 0.03, 0.38, e.rot);
          for (let g = -0.5; g <= 0.5; g += 0.1) putIn(goods[Math.floor(rr() * 5)], x + dx * g, Y0 + 0.75 + rr() * 0.12, z + dz * g, 0.025, 0.85, 0.42, e.rot);
          for (let g = -0.38; g <= 0.38; g += 0.38) putIn(goods[Math.floor(rr() * 5)], x + dx * g, Y0 + 1.98, z + dz * g, 0.3, 0.14, 0.28, e.rot);
        } else for (const h of [0.12, 0.62, 1.1, 1.58, 2.06]) {
          putIn("white", x, Y0 + h - 0.03, z, 1.16, 0.03, 0.38, e.rot);
          if (h > 2) continue;
          for (let g = -0.48; g < 0.46;) { const w = u.kind === "beauty" ? 0.06 + rr() * 0.08 : 0.14 + rr() * 0.22, hh = u.kind === "beauty" ? 0.1 + rr() * 0.12 : 0.12 + rr() * 0.26; if (g + w > 0.52) break; putIn(goods[Math.floor(rr() * 5)], x + dx * (g + w / 2), Y0 + h, z + dz * (g + w / 2), w, hh, u.kind === "beauty" ? 0.08 : 0.26, e.rot); g += w + 0.02 + rr() * 0.06; }
        }
      }
      const [mx, mz] = along(e, 0.5); gBlock(mx, mz, e.len, 0.5, e.rot);
    }
    // a counter by the door
    if (door) {
      const [x0, z0, nx, nz, e] = door, dx = (e.b[0] - e.a[0]) / e.len, dz = (e.b[1] - e.a[1]) / e.len;
      for (const s of [2.4, -2.4]) { const x = x0 - nx * 2.3 + dx * s, z = z0 - nz * 2.3 + dz * s; if (!inside(grow(u.pts, -0.8), x, z)) continue; putIn("white", x, Y0, z, 1.8, 0.95, 0.6, e.rot); putIn("dark", x, Y0 + 0.95, z, 1.9, 0.04, 0.7, e.rot); putIn("dark", x + nx * 0.1, Y0 + 0.99, z + nz * 0.1, 0.35, 0.25, 0.04, e.rot, -0.3); gBlock(x, z, 2, 0.9, e.rot); break; }
    }
    // on the floor: tables of goods, clothes rails, low shelving, on a 2.6 m grid, clear of the door's way in
    let n = 0;
    for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) {
      const x = cx + (ux * i - uz * j) * 2.6, z = cz + (uz * i + ux * j) * 2.6, rot = L0.rot;
      if (!inside(keep, x, z) || !clear(x, z, 3.2)) continue;
      const kind = u.kind === "fashion" ? (n % 2 ? "rail" : "table") : u.kind === "home" ? (n % 3 === 2 ? "gondola" : "table") : n % 3 === 1 ? "table" : "gondola"; n++;
      const c = Math.cos(rot), s = Math.sin(rot), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
      if (kind === "table") {
        putIn("white", x, Y0, z, 1.3, 0.72, 0.7, rot); putIn("timber", x, Y0 + 0.72, z, 1.5, 0.04, 0.85, rot);
        for (const [a, b] of [[-0.5, -0.2], [0, 0.18], [0.48, -0.12], [-0.2, 0.25]]) { const [p, q] = at(a, b), h = u.kind === "fashion" ? 0.05 : 0.08 + rr() * 0.22; for (let k = 0; k < (u.kind === "fashion" ? 3 : 1); k++) putIn(goods[Math.floor(rr() * 5)], p, Y0 + 0.76 + k * 0.05, q, u.kind === "fashion" ? 0.32 : 0.12 + rr() * 0.14, h, u.kind === "fashion" ? 0.26 : 0.12 + rr() * 0.1, rot); }
        pend.push([x, top - 0.7, z, 0.09]); putIn("dark", x, top - 0.65, z, 0.012, 0.65, 0.012, 0);
        gBlock(x, z, 1.7, 1.0, rot);
      } else if (kind === "rail") {
        for (const a of [-0.65, 0.65]) { const [p, q] = at(a, 0); putIn("steel", p, Y0, q, 0.035, 1.5, 0.035, rot); }
        putIn("steel", x, Y0 + 1.48, z, 1.34, 0.03, 0.03, rot); putIn("dark", x, Y0, z, 1.4, 0.03, 0.5, rot);
        for (let a = -0.55; a <= 0.56; a += 0.085) { const [p, q] = at(a, 0); putIn(goods[Math.floor(rr() * 5)], p, Y0 + 0.62 + rr() * 0.1, q, 0.025, 0.82, 0.44, rot); }
        gBlock(x, z, 1.6, 0.8, rot);
      } else {   // a low island of shelves, goods on both sides and on top
        putIn("white", x, Y0, z, 1.6, 1.25, 0.7, rot);
        for (const b of [-0.37, 0.37]) for (const h of [0.15, 0.6]) for (let a = -0.66; a < 0.66; a += 0.22) { const [p, q] = at(a + 0.11, b); putIn(goods[Math.floor(rr() * 5)], p, Y0 + h, q, 0.17, 0.16 + rr() * 0.14, 0.06, rot); }
        for (let a = -0.6; a < 0.6; a += 0.3) { const [p, q] = at(a + 0.15, 0); putIn(goods[Math.floor(rr() * 5)], p, Y0 + 1.25, q, 0.2, 0.12 + rr() * 0.18, 0.2, rot); }
        gBlock(x, z, 1.8, 0.9, rot);
      }
    }
  }

  // ---- everything that repeats, as instances ----
  const MAT = { mazeras: ["#e6cdb2", 0.85], bronze: ["#9a6c42", 0.5], orange: ["#cf7a3c", 0.7], timber: ["#7d5a40", 0.62], pale: ["#e2d8c7", 0.85], white: ["#f7f2ea", 0.8], grey: ["#8f8a82", 0.85], redb: ["#b92725", 0.6], bed: ["#4f7a3d", 1], dark: ["#2b211b", 0.9], mahog: ["#4b2c21", 0.65], linen: ["#e3d5be", 0.95], blue: ["#3d5f86", 0.95], steel: ["#c4c7c9", 0.4], p1: ["#b5523f", 0.8], p2: ["#e3b76a", 0.8], p3: ["#4f6f8f", 0.8], p4: ["#71905e", 0.85], p5: ["#ece5d8", 0.8] };
  const each = (geo, mat, list, set) => { const im = lit(new THREE.InstancedMesh(geo, mat, list.length)); list.forEach((v, i) => { dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); set(v, i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); group.add(im); return im; };
  // stone, plaster and metal get their grain and their softened edges (facade.js); wood, cloth and planting stay as they are
  const FINISH = { mazeras: { bump: 0.0016, size: 0.7, deep: 0.003, tone: 0.06, rough: 0.09, bevel: 0.012 }, pale: { bump: 0.0012, tone: 0.03, bevel: 0.01 }, white: { bump: 0.0008, tone: 0.02, bevel: 0.008 }, grey: { bump: 0.0012, tone: 0.04, bevel: 0.01 }, bronze: { bump: 0.00025, size: 0.12, tone: 0.03, bevel: 0.004 } }, GRAIN = { timber: ["veneer", { tint: 0.9, long: true }], mazeras: ["travertine", { tint: 0.7 }], pale: ["stucco", { tint: 0.9 }], white: ["stucco", { tint: 0.6 }], grey: ["concrete", { tint: 0.55 }], bronze: ["bronze", { tint: 0.7 }], mahog: ["veneer", { tint: 0.8, long: true }], dark: ["powder", { tint: 0.5 }], steel: ["brushed", { tint: 0.6, relief: 0.5 }], linen: ["fabric", { tint: 0.7 }], bed: ["lawn", { tint: 0.8 }] },
    finish = (m, k) => { if (FINISH[k]) skin(m, { ...FINISH[k], small }); return GRAIN[k] && !small ? boxed(m, GRAIN[k][0], { near: 4, far: 24, ...GRAIN[k][1] }) : m; };
  for (const [key, list] of lists) { const [k, part] = key.split("/"), im = each(BOX, finish(clipped({ name: "podium:" + k, color: MAT[k][0], roughness: MAT[k][1], side: THREE.DoubleSide }), k), list, ([x, y, z, w, h, d, rot, tilt, roll]) => { dummy.position.set(x, y + h / 2, z); dummy.rotation.set(tilt, rot, roll, "YXZ"); dummy.scale.set(w, h, d); }); if (part === "in") im.castShadow = false; if (part === "far") simple.push(im); }
  each(BOX, glass, leaves, ([x, z, rot]) => { dummy.position.set(x, Y0 + 1.33, z); dummy.rotation.set(0, rot, 0); dummy.scale.set(1.02, 2.6, 0.025); });   // the doors' leaves, slid open
  shades.forEach(([x, z, y], i) => real.push(["umbrella", x, y, z, i]));
  simple.push(each(new THREE.ConeGeometry(1.7, 0.6, 8, 1, true).translate(0, 2.6, 0), over(clipped({ color: "#e0a878", roughness: 0.9, side: THREE.DoubleSide }), "fabric", { tint: 0.8 }), shades, ([x, z, y], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, i, 0); }));
  simple.push(each(new THREE.CylinderGeometry(0.04, 0.05, 2.7, 6).translate(0, 1.35, 0), over(clipped({ color: "#4a3a2e", roughness: 0.7, side: THREE.DoubleSide }), "powder"), shades, ([x, z, y]) => dummy.position.set(x, y, z)));
  { // the red loungers: one sheet of moulded plastic, curved from the feet up over the knees and up the back
    const c = new THREE.CatmullRomCurve3([[-0.78, 1], [-0.6, 0.62], [-0.38, 0.28], [-0.14, 0.15], [0.16, 0.27], [0.46, 0.14], [0.86, 0.02]].map(([u, v]) => new THREE.Vector3(0, v, u))), N = 28, M = 6, g = new THREE.PlaneGeometry(1, 1, M, N), p = g.attributes.position;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) { const q = c.getPoint(j / N), v = (i / M) * 2 - 1, up = Math.max(0, 1 - j / N / 0.35); p.setXYZ(j * (M + 1) + i, v * (0.4 - 0.03 * up), q.y + v * v * (0.03 + 0.12 * up), q.z); }
    g.computeVertexNormals();
    each(g, clipped({ color: "#c81e2a", roughness: 0.35, side: THREE.DoubleSide }), reds, ([x, z, y]) => { dummy.position.set(x, y, z); dummy.rotation.set(0, Math.PI, 0); });
    each(new THREE.CylinderGeometry(0.24, 0.13, 0.05, 20), clipped({ color: "#ece6da", roughness: 0.6, side: THREE.DoubleSide }), discs, ([x, z, y]) => dummy.position.set(x, y, z));
  }
  // lamp posts in the plaza, and low lights along the terraces
  const lamps = [];
  for (const [x, y] of [[270, 820], [500, 830], [640, 845], [530, 1290], [150, 1290], [960, 1240], [960, 1440], [830, 1330], [960, 700], [960, 520], [880, 240], [700, 1000], [230, 1290], [430, 620], [300, 330]]) { const [a, b] = G(x, y); lamps.push([a, 3.6, b, 0.16]); gPosts.push([a, b, 0.08]); }
  each(new THREE.CylinderGeometry(0.05, 0.07, 3.6, 8).translate(0, -1.8, 0), over(clipped({ color: "#4a4038", roughness: 0.6, side: THREE.DoubleSide }), "powder"), [...lamps], ([x, y, z]) => dummy.position.set(x, y, z));
  for (const [ring, sides, y] of [[BASE, street, T2 + 0.25], [UPPER, [0, 6, 7, 8, 13], DECK + 0.35], [POOLB, [0, 1, 2, 3], DECK + 0.35], [OFFICE, [0, 1, 2, 3], ORF + 0.3], [BARDECK, [6, 11, 12, 13, 14, 15], 18.15]]) for (const e of edges(grow(ring, -0.4))) if (sides.includes(e.i)) for (let i = 0, n = Math.max(1, Math.round(e.len / 5)); i < n; i++) { const [x, z] = along(e, (i + 0.5) / n); if (ring === BARDECK || !inside(SHELL, x, z)) lamps.push([x, y, z, 0.1]); }
  lamps.push(...pend);   // the restaurants' pendants
  const bulb = clipped({ color: "#fff3dc", roughness: 0.5, emissive: "#ffcf8a", emissiveIntensity: 0.25, side: THREE.DoubleSide }); for (const g of glows) if (g[0] === bulb) g[2] = 3;
  each(new THREE.SphereGeometry(1, 10, 8), bulb, lamps, ([x, y, z, s]) => { dummy.position.set(x, y, z); dummy.scale.setScalar(s); }).castShadow = false;
  // the round planters of the plaza
  const round = [[917, 1518, 2.95], [891, 1288, 1.05], [812, 1432, 1]], setRound = (k) => ([x, y, s]) => { const [a, b] = G(x, y); dummy.position.set(a, 0, b); dummy.scale.set(s * k, 1, s * k); }; for (const [x, y, s] of round) gPosts.push([...G(x, y), s]);
  each(new THREE.CylinderGeometry(1, 1.06, 0.6, 40).translate(0, 0.3, 0), over(clipped({ color: "#a36c3e", roughness: 0.8, side: THREE.DoubleSide }), "earth"), round, setRound(1));
  each(new THREE.CylinderGeometry(1, 1, 0.1, 40).translate(0, 0.62, 0), over(clipped({ color: "#5d8348", roughness: 1, side: THREE.DoubleSide }), "lawn", { tint: 0.8 }), round, setRound(0.82));

  // shrubs: the rows and beds of the ground floor sheet, and the planting along the terraces
  const shrubs = [], bush = ([x, z], y, s) => { if (y < DECK - 0.2 || !inside(SHELL, x, z)) shrubs.push([x, y, z, s]); };
  for (let y = 62; y < 640; y += 21) bush(G(1073, y), 0.1, 0.85);
  for (let y = 748; y < 912; y += 22) bush(G(1062, y), 0.1, 0.85);
  for (const [x, y] of [[318, 743], [340, 743], [372, 770], [394, 775], [413, 774], [451, 773], [538, 775], [555, 774], [572, 775], [640, 774], [659, 774], [700, 812], [607, 927], [627, 927], [620, 940], [607, 952], [608, 1028], [608, 1047], [595, 1060], [594, 1078], [612, 1070], [600, 1168], [610, 1190], [600, 1230], [400, 1167], [390, 1184], [372, 1254], [393, 1254], [414, 1254], [440, 1254], [430, 1230], [168, 1131], [168, 1150], [200, 1198], [200, 1218], [1018, 136], [1030, 152], [1044, 166], [1054, 186], [1046, 362], [1032, 376], [1016, 388], [1032, 398], [1005, 458], [1022, 666], [1004, 678], [1016, 692], [996, 697], [1008, 712]]) bush(G(x, y), 0.1, 0.8);
  const hedge = (ring, sides, inset, y, step, s) => { for (const e of edges(grow(ring, -inset))) if (sides.includes(e.i)) for (let i = 0, n = Math.floor(e.len / step); i < n; i++) bush(along(e, (i + 0.3 + r() * 0.4) / n), y, s * (0.7 + r() * 0.6)); };
  hedge(BASE, street, 0.5, T2, 1.5, 0.42); hedge(UPPER, [0, 6, 7, 8, 13], 0.9, DECK - 0.1, 1.3, 0.75); hedge(POOLB, [0, 1, 2, 3], 0.6, DECK - 0.1, 1.5, 0.65); hedge(OFFICE, [0, 1, 2, 3], 1.2, ORF, 1.5, 0.75); hedge(SHOPS, [2, 3, 0], 1, 5.95, 2.2, 0.8); hedge(STRIP, [0, 1, 3, 5, 6, 7], 0.9, 6.3, 1.8, 0.65);
  for (let i = 0; i < 15; i++) bush(L(1158 + i * 9, 621.2 + (i % 2 ? 2 : -2)), 17.95, 0.34 + r() * 0.12);
  for (let i = 0; i < 26; i++) bush(L(1552 + r() * 32 + (i % 2) * 130, 1320 + r() * 188), 13.1, 0.7);
  const herd = (geos, list, set, o) => new Herd(geos, treeMat, list.map((v, i) => { dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); set(v, i); dummy.updateMatrix(); return dummy.matrix.clone(); }), { group, ...o }), kinds = (make, seed) => (small ? [1, 2] : [0, 1, 2]).map((f) => make(seed, f));
  for (const k of [0, 1]) herd(kinds(growShrub, 3 + k * 8), shrubs.filter((_, i) => i % 2 === k), ([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.scale.set(s * 0.92, s * 0.85, s * 0.92); dummy.rotation.set(0, i * 1.9, 0); }, { tall: 1.5, from: small ? [14] : [4, 15] });

  // trees: where the sheet draws them on the ground, and round the towers on level 1 as in the project's pictures
  const trees = [], tree = ([x, z], y, s) => trees.push([x, y, z, s]);
  for (const [x, y] of [[375, 730], [435, 730], [492, 765], [692, 770], [690, 918], [845, 950], [590, 990], [577, 1130], [335, 1240], [382, 1213], [178, 1163], [1066, 260], [1066, 320], [1015, 428], [1036, 475], [1058, 670], [1058, 720]]) tree(G(x, y), 0.05, 1.75);
  for (const [x, y] of [[946, 90], [1018, 193], [944, 268], [944, 355], [933, 430], [946, 565], [942, 753], [929, 838], [917, 1518], [497, 1437], [603, 1437]]) tree(G(x, y), 0.3, 1.35);
  for (const [x, y] of [[470, 95], [560, 135], [650, 178], [745, 222], [838, 262], [165, 590], [200, 515], [262, 380], [318, 258], [370, 140], [250, 800], [300, 905], [420, 950], [540, 965], [640, 905], [748, 835], [716, 905], [880, 818], [960, 822], [1040, 820], [70, 1010], [70, 1390], [640, 1480], [648, 1250]]) tree(L(x, y), DECK - 0.1, 0.85 + r() * 0.35);
  for (const [x, y] of [[1460, 1130], [1470, 1300], [1462, 1450], [1500, 1535], [1640, 1540], [1780, 1538], [1930, 1538], [2020, 1500], [2020, 1300], [2022, 1150], [1880, 1130], [1960, 1260]]) tree(L(x, y), 12, 0.7 + r() * 0.3);
  for (const [x, y] of [[230, 1540], [340, 1545], [450, 1540], [560, 1545], [650, 1200], [770, 1240], [650, 1480], [770, 1420], [650, 1590]]) tree(G(x, y), 5.9, 0.8);
  { // what lies on the ground outdoors: splashes and wet feet by the pools, "no diving", drains and joints in the paving, fallen leaves, the marks of balls and shoes
    const s = new Decals(), up = DECK - 0.076, [ax, az] = POOL[0], [bx, bz] = POOL[2], mx = (ax + bx) / 2, mz = (az + bz) / 2, on = (n, [x, z], y, o) => s.add(n, x, y, z, o);
    s.add("splashA", ax - 0.85, 17.704, mz + 1.4, { rot: 1.4, k: 0.9 }).add("splashB", bx + 0.8, 17.704, az + 2.2, { rot: 0.5, k: 0.8 }).add("splashB", mx - 0.8, 17.704, bz + 0.75, { k: 0.75 }).add("feet", ax - 1.5, 17.705, mz - 0.6, { rot: 1.35 }).add("feet", bx + 1.05, 17.705, az + 3.9, { rot: -2.9 });
    for (const [x, z, r] of [[ax - 0.42, mz, -Math.PI / 2], [bx + 0.42, mz, Math.PI / 2], [mx, bz + 0.42, 0]]) s.add("nodive", x, 17.7045, z, { rot: r });
    on("splashA", L(905, 440), 18.004, { rot: 0.4 }); on("splashB", L(1100, 462), 18.004, { rot: 2.2 }); on("splashA", L(1215, 502), 18.004, { rot: 1.1, k: 0.85 }); on("feet", L(1075, 480), 18.005, { rot: 2.9 }); on("nodive", L(930, 441), 18.0045, { rot: 0.42 + Math.PI }); on("nodive", L(1100, 451), 18.0045, { rot: Math.PI }); on("nodive", L(1262, 491), 18.0045, { rot: Math.PI }); on("norun", L(1000, 470), 18.0045, { rot: Math.PI });
    const open = (x, z) => inside(UPPER, x, z) && ![...holes, ...upLawns, POOLDECK, BARDECK, SHELL].some((p) => inside(p, x, z));   // not under the towers, where rooms are, nor on the grass
    const xs = UPPER.map((p) => p[0]), zs = UPPER.map((p) => p[1]); for (let z = Math.ceil(Math.min(...zs) / 7.2) * 7.2; z < Math.max(...zs); z += 7.2) for (let x = Math.min(...xs); x < Math.max(...xs); x += 1.6) if (open(x - 0.8, z) && open(x + 0.8, z)) { s.add("joint", x, up, z, {}); if (Math.round((x - Math.min(...xs)) / 1.6) % 5 === 2) s.add("gully", x, up + 0.001, z + 0.45, {}); }
    trees.forEach(([x, y, z], i) => { const a = i * 2.4, X = x + Math.sin(a) * 1.5, Z = z + Math.cos(a) * 1.5; if (Math.abs(y - DECK) < 0.5 ? open(X, Z) : y < 0.5 && !greens.some((p) => inside(p, X, Z))) s.add("leaves", X, y < 0.5 ? Y0 + 0.006 : up + 0.002, Z, { rot: a, k: 1 + (i % 3) * 0.2 }); });
    for (let i = 0; i < 9; i++) { const X = cx + (((i * 0.618) % 1) - 0.5) * cw * 0.84, Z = cz + (((i * 0.382 + 0.2) % 1) - 0.5) * cd * 0.8; s.add(["balls", "scuffsL", "balls", "scuffs"][i % 4], X, Y0 + 0.024, Z, { rot: i * 1.9, a: i % 4 === 3 ? 0.4 : 0.75 }); }
    on("scuffs", G(835, 1100), Y0 + 0.025, { a: 0.4 }); on("scuffs", G(960, 975), Y0 + 0.025, { rot: 1.2, a: 0.4 }); on("hairline", G(300, 780), Y0 + 0.006, { rot: 2, a: 0.7 });
    for (const [n, x, y, z, o] of marks) s.add(n, x, y, z, o);
    s.build((o) => dusk(clipped(o), 0.12), group, { wet: 1 }); }
  for (const [x, y, z] of trees) if (Math.abs(y - DECK) < 0.5) posts.push([x, z, 0.22]); else if (y < 0.5) gPosts.push([x, z, 0.24]);
  for (const k of [0, 1]) herd(kinds(growTree, 7 + k * 12), trees.filter((_, i) => i % 2 === k), ([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.scale.set(s * (0.9 + (i % 3) * 0.1), s, s * (1.05 - (i % 4) * 0.05)); dummy.rotation.set(0, i * 2.3, 0); }, { from: small ? [9] : [3, 11] });

  // ---- what a cut through these buildings shows: hatched floors with a dark edge, while the towers rise ----
  const capHatch = new THREE.MeshBasicMaterial({ map: hatch, toneMapped: false }), capEdge = new THREE.MeshBasicMaterial({ color: poche, toneMapped: false });
  // ---- walking on level 1 ----
  const bar = grow(BARDECK, 0.02), pool = grow(POOLDECK, 0.09);
  // the floor under the water, or null outside the pools: the small pool's five steps, and the infinity pool's two flights and its ledges
  const down5 = STEPS.map((s) => L(0, s)[1]), flights8 = [[BARDECK[0], BEDS[0][0]], [BEDS[1][2], BARDECK[6]]].map(([a, b]) => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, w, u: [(b[0] - a[0]) / w, (b[1] - a[1]) / w] }; });
  function bedAt(x, z) {
    if (x > px && x < qx && z > pz && z < qz) { const k = down5.findIndex((e) => z < e); return k < 0 ? BED : WATER - 0.2 * (k + 1); }
    if (!inside(TANK, x, z)) return null;
    for (let i = 0; i < 2; i++) if (inside(BEDS[i], x, z)) return [17.79, 17.72][i];
    for (const { a, w, u } of flights8) { const dx = x - a[0], dz = z - a[1], s = dx * u[0] + dz * u[1], v = dx * u[1] - dz * u[0]; if (s > 0 && s < w && v >= 0 && v < 2.1) return 18 - ((18 - BED) / 8) * (Math.floor(v / 0.3) + 1); }
    return BED;
  }
  // how deep the water is where a visitor stands: 0 on dry floor
  const wade = (x, z) => { const y = bedAt(x, z); return y === null ? 0 : (x > px && x < qx && z > pz && z < qz ? WATER : WATER2) - y; };
  // the height of the floor at a point, or null where there is none to stand on
  function heightAt(x, z) {
    const bed = bedAt(x, z); if (bed !== null) return bed;
    for (const f of flights) {
      const dx = x - f.at[0], dz = z - f.at[1], v = dx * f.dir[0] + dz * f.dir[1];
      if (v > 0 && v < f.land + f.run && Math.abs(dx * f.dir[1] - dz * f.dir[0]) < f.half) return f.top - (f.top - FLAT) * Math.max(0, (v - f.land) / f.run);
    }
    return inside(pool, x, z) ? 17.7 : inside(bar, x, z) ? 18 : inside(SHELL, x, z) ? null : inside(UPPER, x, z) || inside(POOLB, x, z) ? FLAT : null;
  }
  // whether a visitor may stand at a point, having come from floor height `from`; `tower` tells how far off the towers are
  const BODY = 0.26;
  // `open`: where a tower overhead does not stop a visitor (rooms under it). `rooms`: floors built elsewhere (club.js, lobby.js), each
  // with a plan of its own: into() turns a point of the site into one of it, blocks are what stands there
  const rooms = [], walker = ({ heightAt, posts, boxes, rims, open, yard, wade }) => {
  function free(x, z, from, tower) {
    const y = heightAt(x, z);
    if (y === null || (from !== null && Math.abs(y - from) > 0.34) || (tower(x, z) < 0.4 && !(open && open(x, z)))) return false;
    for (const R of rooms) if (R.yard === yard && R.has(x, z)) {
      const [X, Z] = R.into(x, z); for (const [a, b, w, d, s, c] of R.blocks) { const p = X - a, q = Z - b; if (Math.abs(p) + Math.abs(q) > w + d + 1) continue; if (Math.hypot(Math.max(0, Math.abs(p * c - q * s) - w), Math.max(0, Math.abs(p * s + q * c) - d)) < BODY - 0.02) return false; }
      if (R.indoors(x, z)) return true;
    }
    for (const [a, b, r] of posts) if (Math.hypot(x - a, z - b) < r + BODY) return false;
    for (const [a, b, w, d, s, c] of boxes) { const X = x - a, Z = z - b; if (Math.hypot(Math.max(0, Math.abs(X * c - Z * s) - w), Math.max(0, Math.abs(X * s + Z * c) - d)) < BODY) return false; }
    for (const [a, b, c, d, keep] of rims) { const ux = c - a, uz = d - b, k = Math.max(0, Math.min(1, ((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz))); if (Math.hypot(x - a - ux * k, z - b - uz * k) < keep) return false; }
    return true;
  }
  // one step from a point: straight on if that is clear, else along whatever is in the way
  function step(x, z, dx, dz, tower, swim) {   // swim: they may go into the water
    const from = heightAt(x, z);
    if (from === null || !free(x, z, null, tower)) return heightAt(x + dx, z + dz) === null ? [x, z] : [x + dx, z + dz];   // never held fast where they already stand
    // straight at the water's edge: in with a splash, or up and out again, wherever they are
    if (wade && swim && (wade(x, z) > 0 || wade(x + dx, z + dz) > 0) && free(x + dx, z + dz, null, tower)) return [x + dx, z + dz];
    for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.35, -1.35]) {
      const k = Math.cos(a), s = Math.sin(a), X = x + (dx * k - dz * s) * k, Z = z + (dx * s + dz * k) * k;
      if (free(X, Z, from, tower)) return [X, Z];
    }
    return [x, z];
  }
  return { heightAt, free, step, wade };
  };
  const face = ([x, z], [X, Z]) => ({ x, z, a: Math.atan2(X - x, Z - z) });
  const deck = {
    ...walker({ heightAt, wade, posts, boxes, rims, yard: "deck", open: (x, z) => rooms.some((r) => r.yard === "deck" && r.has(x, z)) }), at: { x: 4, z: -4, rot: 0 }, y: DECK, rails: glassRun.concat(cncRun),
    levels: [18, 17.7, FLAT],
    rim: all(L, [[404, 37], [878, 250], [1062, 336], [1300, 339], [1300, 840], [838, 840], [815, 845], [800, 862], [702, 1048], [690, 1080], [669, 1150], [669, 1534], [52, 1534], [52, 958], [66, 840], [104, 712], [100, 706]]),
    start: face(L(1270, 643), L(560, 760)),                                                      // by the pool, with both towers in view
    doors: [face(L(600, 905), L(860, 590)), face(L(830, 660), L(1180, 720))],                   // where each tower's lift lets a visitor out
  };
  // the ground floor, open air and the passage under the pool: everywhere on the plot but inside a building
  // (a building's edge is left open for a metre either side of each restaurant door; inside, the dining rooms are floor too)
  const walls = [BASE0, GROUND, CAFE, SHOPS, STRIP, OFFICE0];
  const gap = ([ax, az, bx, bz, k]) => {
    const ux = bx - ax, uz = bz - az, l = Math.hypot(ux, uz), out = [];
    let s = 0;
    for (const t of doorPts.filter(([dx, dz]) => Math.abs((dx - ax) * uz - (dz - az) * ux) / l < 3.6).map(([dx, dz]) => ((dx - ax) * ux + (dz - az) * uz) / l).filter((t) => t > 0 && t < l).sort((a, b) => a - b)) {
      if (t - 1.05 > s) out.push([ax + (ux * s) / l, az + (uz * s) / l, ax + (ux * (t - 1.05)) / l, az + (uz * (t - 1.05)) / l, k]);
      s = Math.max(s, t + 1.05);
    }
    if (s < l) out.push([ax + (ux * s) / l, az + (uz * s) / l, bx, bz, k]);
    return out;
  };
  doorPts.push(FRONT_DOOR);
  const lobby = buildLobby({ planes: ribs.clippingPlanes, glows, small, leaf: treeMat.map, floor: Y0, wet }); rooms.push(lobby.room); group.add(lobby.group, lobby.far);
  const caps = new THREE.Group(), by5 = (x, z) => [x / 5, z / 5];
  // cut under its ceilings the ground floor shows the architect's own sheet (GF.pdf: walls, columns, doors, stairs and lifts, by
  // ground-plan/plan.py) round the rooms that are built in 3D, which show through; cut higher up, the plain hatch
  const SHEET = { x: -36.69, z: -56.3233, w: 124.5306, d: 101.2473 }, planMat = new THREE.MeshBasicMaterial({ color: "#e9decb", toneMapped: false }), ROOF = 3.2;
  let planAsked = false; const plan = () => { if (planAsked) return; planAsked = true; new THREE.TextureLoader().load(`media/ground-plan${small ? "-2k" : ""}.webp?v=1`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; planMat.map = t; planMat.color.set("#ffffff"); planMat.needsUpdate = true; }, undefined, () => (planAsked = false)); };
  const built = [[GROUND, [ROOM.fb16, ROOM.fb15, ROOM.fb08, lobby.ring]], [CAFE, [CAFE]], [SHOPS, [UNIT.gf01.pts]], [STRIP, [UNIT.gf04.pts, UNIT.gf03.pts]], [OFFICE0, ["rs4", "rs3", "rs22", "rs2", "rs1"].map((n) => UNIT[n].pts)]];
  for (const [ring, rooms] of built) { const c = new THREE.Group(); c.userData = { a: 0, b: ROOF, plan: 1 }; c.add(new THREE.Mesh(plate(ring, (x, z) => [(x - SHEET.x) / SHEET.w, 1 - (z - SHEET.z) / SHEET.d], rooms.map((p) => grow(p, ring === CAFE ? -0.35 : -0.12))), planMat)); caps.add(c); }
  for (const [ring, a, b, towers] of [[GROUND, ROOF, G7, 1], [CAFE, ROOF, G7], [BASE, G7, T2, 1], [UPPER, T2, DECK, 1], [POOLB, G7, DECK], [SHOPS, ROOF, 5.95], [STRIP, ROOF, 6.3], [OFFICE0, ROOF, 1.5 + OY], [OFFICE, 1.5 + OY, ORF]]) {
    const c = new THREE.Group(); c.userData = { a, b };
    c.add(new THREE.Mesh(plate(ring, by5, towers ? holes : ring === CAFE ? [grow(CAFE, -0.5)] : []), capHatch), new THREE.Mesh(plate(ring, null, [grow(ring, -0.5)]), capEdge));
    c.children[1].position.y = 0.01; caps.add(c);
  }
  const gRims = [...edges(PLOT).map((e) => [...e.a, ...e.b, 0.7]), ...walls.flatMap((p) => edges(p).flatMap((e) => gap([...e.a, ...e.b, 0.5]))), ...roomRims];
  const plaza = {
    ...walker({ heightAt: (x, z) => (rooms.some((r) => r.yard === "plaza" && r.has(x, z)) || inside(PLOT, x, z) && (walkIn.some((p) => inside(p, x, z)) || !walls.some((p) => inside(p, x, z))) ? Y0 : null), posts: [...gPosts, ...columns], boxes: gBoxes, rims: gRims, yard: "plaza", open: (x, z) => walkIn.some((p) => inside(p, x, z)) || rooms.some((r) => r.yard === "plaza" && r.has(x, z)) }),
    at: { x: 24, z: 14, rot: 0 }, y: 0, levels: [Y0], rim: PLOT, start: face(G(520, 1290), G(300, 1405)),
  };
  plaza.doors = [plaza.start, plaza.start];                                                       // the lifts' own lobbies are inside, so a visitor comes out by the court
  // where the signs hang outdoors: on the wall under the bar terrace, beside a restaurant's door, and for the restrooms of level 1
  // on the end of the tower's own wall that stands by their door
  const [bx, bz] = L(960, 627), [fx, fz] = [G(622, 1040)[0], 17.55], signs = {
    ground: Y0, level: FLAT, wall: { x: bx, y: FLAT + 0.92, z: bz + 0.03, n: [0, 1] }, food: { x: fx - 0.01, y: 1.62, z: fz, n: [-1, 0] },
    wc: [-0.065, 0.065].map((k) => { const c = Math.cos(SITE[1].rot), s = Math.sin(SITE[1].rot); return { x: SITE[1].x + 15.46 * c + (k - 2.12) * s, y: DECK + 1.5, z: SITE[1].z - 15.46 * s + (k - 2.12) * c, n: [c, -s] }; }),
  };
  const ball = beachBall((map) => dusk(clipped({ map, roughness: 0.32, metalness: 0, envMapIntensity: 1.15 }), 0.09, "#cfeeee")); group.add(ball);
  const blades = lawnBlades({ clipped, small, plot: PLOT, time: wetTime, rise: RISE, lawns: [{ polys: upLawns, bare: [pathUp], y: FLAT + 0.04 }, { polys: greens, y: Y0 + 0.05 }] }); group.add(blades.mesh);
  const outdoor = buildOutdoor({ group, small, list: real, simple, make: (o) => { const m = clipped(o); return m.map ? dusk(m, 0.07) : m; } });
  return { outdoor, wetTime, dropNight, water: { pools: [{ poly: POOL, level: WATER, deep: WATER - BED }, { poly: [TANK[0], ...lip(3.26), ...TANK.slice(4)], level: WATER2, deep: WATER2 - BED, spill: lip(3.26) }], ball: { mesh: ball, at: [px + (qx - px) * 0.42, pz + (qz - pz) * 0.62] }, clip: ribs.clippingPlanes }, pools: { small: WATER, big: WATER2, at: [(px + qx) / 2, (pz + qz) / 2], bigAt: [0, 1].map((k) => TANK.reduce((s, p) => s + p[k], 0) / TANK.length) }, blades: (at, camera) => blades.tick(at, camera, grass.emissiveIntensity),
    group, caps, deck, plaza, signs, rooms, lobby,
    cutAt(h, nt = 0) { for (const c of caps.children) { c.visible = h > c.userData.a + 0.02 && h < c.userData.b; if (c.visible && c.userData.plan) { plan(); planMat.color.set(planMat.map ? "#ffffff" : "#e9decb").multiplyScalar(1 - 0.72 * nt); } } caps.position.y = h - 0.03; },
  };
}
