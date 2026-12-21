// The podium, shops, corner block and plaza of Jabali Towers, built from the project's drawings:
//   plan outlines   DD-DR-A-GAP-100-GF and -L1 (architect, 1:200)
//   floor levels    JAB-QEN-S-FRM-100-GF, MO, P1, P2, P3, L1 (structure, 24.11.2026): 0, 3.5, 7.0, 10.2, 13.4, 16.5 m;
//                   corner block 0, 5.0, 8.5, 12.0 m; low shops about 6 m; pool decks 17.7 and 18.0 m
// The look (pale stone, orange frame, ribbed wall, red lattice, terracotta shops) follows the project's own pictures.
// Window spacing, planting, furniture and the pergolas are indicative.
import * as THREE from "./vendor/three.module.min.js";
import { canvasTex } from "./scene.js";
import { OUT } from "./signs.js?v=1";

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
const POOLB = all(L, [[878, 250], [1062, 336], [1300, 339], [1300, 840], [838, 840], [815, 845]]);
const GROUND = all(H, [[1010, 292], [965, 392], [930, 470], [905, 560], [915, 650], [880, 740], [822, 888], [925, 955], [757, 1285], [757, 1758], [38, 1758], [38, 929], [452, 34]]);
const CAFE = all(G, [[572, 54], [757, 54], [757, 545], [846, 545], [858, 580], [846, 616], [482, 616], [474, 600], [560, 125]]);
const SHOPS = all(G, [[163, 1497], [622, 1497], [622, 1638], [163, 1638]]);
const STRIP = all(G, [[622, 952], [808, 952], [808, 1205], [792, 1205], [792, 1505], [762, 1505], [762, 1612], [622, 1612]]);
const OFFICE0 = all(G, [[1052, 1050], [1770, 1050], [1770, 1640], [1052, 1640]]);
const OFFICE = all(L, [[1434, 1100], [2052, 1100], [2052, 1566], [1434, 1566]]);
const SCREEN = all(L, [[1421, 1096], [2066, 1096], [2066, 1580], [1421, 1580]]);
// The pool is the one on the sheet: 4.5 by 8.8 m, with five steps into the water across its north end (STEPS: where each ends).
// The long box between the two decks is drawn there with a double line and no name: built as a planter.
const POOLDECK = all(L, [[1113, 624.5], [1151.5, 624.5], [1151.5, 611], [1292, 611], [1292, 833], [1113, 833]]), POOL = all(L, [[1187, 659.5], [1260.5, 659.5], [1260.5, 802.5], [1187, 802.5]]), STEPS = [664.5, 670.3, 676.4, 682, 687.5], BOX2 = all(L, [[1151.5, 611], [1292, 611], [1292, 631.5], [1151.5, 631.5]]);
const BARDECK = all(L, [[903, 286], [1056, 358], [1290, 358], [1290, 611], [1151.5, 611], [1151.5, 624.5], [1113, 624.5], [1113, 627], [896, 627], [876, 615], [900, 560], [797, 515]]);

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

export function buildPodium({ plate, grow, clipped, lit, treeGeo, treeMat, glows, hatch, poche, small, holes }) {
  const group = new THREE.Group(), q = small ? 0.5 : 1, r = rnd(5), dummy = new THREE.Object3D();
  const wrap = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  // a front drawn twice: by day, and what shines after dark (draw gets night = true for that one)
  const front = (w, h, draw, o = {}, glow = 0.9) => {
    const t = [false, true].map((night) => wrap(canvasTex(w * q, h * q, (g) => { g.scale(q, q); if (night) { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); } draw(g, night, rnd(31)); })));
    const m = clipped({ map: t[0], emissiveMap: t[1], emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.8, ...o });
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
  const put = (key, x, y, z, w, h, d, rot = 0, tilt = 0) => { if (!lists.has(key)) lists.set(key, []); lists.get(key).push([x, y, z, w, h, d, rot, tilt]); };   // y is the underside
  const warm = (g, night, x, y, w, h, rr) => {   // a pane of glass, with a lit room behind it
    const f = g.createLinearGradient(0, y, 0, y + h);
    if (night) { const on = 0.35 + rr() * 0.65; f.addColorStop(0, `rgba(255,214,150,${on})`); f.addColorStop(1, `rgba(236,150,74,${on})`); } else { f.addColorStop(0, "#7d929c"); f.addColorStop(0.45, "#3f4e57"); f.addColorStop(1, "#564a3f"); }
    g.fillStyle = f; g.fillRect(x, y, w, h);
  };

  // ---- fronts ----
  // the stone base, 10.2 m: shopfronts, the windows of the mezzanine, and a tall band of panels under the terrace
  const PXM = 1024 / 24, up = (m) => (10.2 - m) * PXM;
  const stone = front(1024, 435, (g, night, rr) => {
    if (!night) {
      g.fillStyle = "#d9cdb9"; g.fillRect(0, 0, 1024, 435);
      for (let y = 0; y < 435; y += 17) for (let x = -(y % 34 ? 21 : 0); x < 1024; x += 42) { g.fillStyle = `hsl(${36 + rr() * 5},${22 + rr() * 8}%,${76 + rr() * 9}%)`; g.fillRect(x + 0.6, y + 0.6, 41, 16); }
    }
    for (let b = 0; b < 4; b++) {
      const x = b * 256;
      if (!night) { g.fillStyle = "#efe6d6"; g.fillRect(x, 0, 22, 435); g.fillStyle = "rgba(90,70,50,.35)"; g.fillRect(x + 22, 0, 3, 435); }
      warm(g, night, x + 44, up(3.2), 188, 3.2 * PXM, rr);                                        // shop
      for (let i = 0; i < 4; i++) warm(g, night, x + 44 + i * 49, up(6.3), 41, 2.3 * PXM, rr);    // mezzanine
      if (night) continue;
      g.fillStyle = "#33302c"; for (let i = 0; i <= 4; i++) g.fillRect(x + 43 + i * 47, up(3.2), 3, 3.2 * PXM); g.fillRect(x + 44, up(3.2), 188, 4); g.fillRect(x + 44, up(2.5), 188, 3);
      g.fillStyle = "#5b4a3a"; g.fillRect(x + 36, up(3.55), 204, 0.3 * PXM);
      if (b % 2) { g.fillStyle = "#c9b48e"; g.fillRect(x + 44, up(9.6), 190, 2.6 * PXM); g.strokeStyle = "rgba(96,68,36,.5)"; g.lineWidth = 2; for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { const X = x + 44 + i * 19, Y = up(9.6) + j * 18.5; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + 9, Y + 18); g.lineTo(X + 19, Y); g.stroke(); } }
      else { g.fillStyle = "#4a4139"; g.fillRect(x + 44, up(9.6), 190, 2.6 * PXM); g.fillStyle = "#8b7a66"; for (let i = 0; i < 27; i++) g.fillRect(x + 46 + i * 7, up(9.6), 4, 2.6 * PXM); }
      g.fillStyle = "#f3ebdd"; g.fillRect(x, 0, 256, 9); g.fillStyle = "rgba(80,60,40,.4)"; g.fillRect(x, 9, 256, 3);
    }
  }, { roughness: 0.85 });
  // glass behind the orange frame: one storey of a four metre bay
  const pane = front(256, 205, (g, night, rr) => {
    if (!night) { g.fillStyle = "#2c363c"; g.fillRect(0, 0, 256, 205); }
    for (let i = 0; i < 3; i++) warm(g, night, i * 85 + 3, 4, 80, 197, rr);
    if (!night) { g.fillStyle = "rgba(230,240,244,.14)"; g.beginPath(); g.moveTo(20, 205); g.lineTo(110, 0); g.lineTo(160, 0); g.lineTo(70, 205); g.fill(); }
  }, { roughness: 0.2, metalness: 0.4, envMapIntensity: 1 }, 0.75);
  const ribs = clipped({ roughness: 0.9, map: wrap(canvasTex(128, 16, (g) => { g.fillStyle = "#8d8b86"; g.fillRect(0, 0, 128, 16); for (let i = 0; i < 8; i++) { g.fillStyle = "#b3b0a9"; g.fillRect(i * 16, 0, 8, 16); g.fillStyle = "#5f5d59"; g.fillRect(i * 16 + 13, 0, 3, 16); } })) });
  const speckle = (base, a, b, size) => wrap(canvasTex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); const rr = rnd(8); for (let i = 0; i < 2200 / size; i++) { g.fillStyle = rr() < 0.5 ? a : b; g.beginPath(); g.ellipse(rr() * 256, rr() * 256, (2 + rr() * 3) * size, (1.5 + rr() * 2) * size, rr() * 3, 0, 7); g.fill(); } }));
  const ivy = clipped({ roughness: 1, map: speckle("#2f4a27", "#3f6b33", "#24401f", 1) });
  // the low shops: carved terracotta with arched and square shopfronts
  const clay = front(768, 384, (g, night, rr) => {
    if (!night) {
      g.fillStyle = "#b5623a"; g.fillRect(0, 0, 768, 384); for (let y = 0; y < 384; y += 12) { g.fillStyle = `rgba(${rr() < 0.5 ? "80,32,14" : "226,140,96"},.13)`; g.fillRect(0, y, 768, 11); }
      g.fillStyle = "#8f4526"; g.fillRect(0, 0, 768, 14); g.fillRect(0, 118, 768, 8);
      g.strokeStyle = "rgba(104,42,20,.65)"; g.lineWidth = 3; for (let i = 0; i < 32; i++) { g.beginPath(); g.moveTo(i * 24, 108); g.lineTo(i * 24 + 12, 30); g.lineTo(i * 24 + 24, 108); g.stroke(); }
    }
    for (let b = 0; b < 3; b++) {
      const x = b * 256 + 34, arch = b !== 1, shape = () => { g.beginPath(); if (arch) { g.moveTo(x, 390); g.lineTo(x, 236); g.arc(x + 94, 236, 94, Math.PI, 0); g.lineTo(x + 188, 390); } else g.rect(x, 150, 188, 244); };
      g.save(); shape(); g.clip(); warm(g, night, x, 140, 188, 244, rr); g.restore();
      if (!night) { g.strokeStyle = "#5d2a15"; g.lineWidth = 7; shape(); g.stroke(); g.lineWidth = 3; for (const k of [63, 125]) { g.beginPath(); g.moveTo(x + k, 384); g.lineTo(x + k, arch ? 160 : 150); g.stroke(); } }
    }
  });
  const shop = front(512, 256, (g, night, rr) => { for (let i = 0; i < 4; i++) warm(g, night, i * 128, 0, 128, 256, rr); if (!night) { g.fillStyle = "#2b2825"; for (let i = 0; i <= 4; i++) g.fillRect(i * 128 - 3, 0, 6, 256); g.fillRect(0, 60, 512, 5); g.fillRect(0, 0, 512, 12); } }, { roughness: 0.25, metalness: 0.3 }, 1.1);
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
  const plain = clipped({ color: "#d8ccb9", roughness: 0.9 }), soffit = clipped({ color: "#b9ab97", roughness: 0.95, side: THREE.DoubleSide });
  add(band(BASE, 0, T2, 24, street), stone);
  add(band(GROUND, 0, G7, 8, [0, 1, 2, 3, 4, 5, 6]), shop); add(band(CAFE, 0, G7, 8), shop);
  add(plate(POOLB), soffit, G7 - 0.02);
  // the link between the towers: a ribbed wall towards the plaza, part of it green, over a glazed lobby
  add(band(BASE, 4.4, 17.4, 3.2, link), ribs); add(band(BASE, 0, 4.4, 8, link), shop);
  { const g = band(grow(BASE, 0.12), 4.6, 17.2, 4, [4, 5]), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 3); add(g, ivy); }
  const terrace = dusk(clipped({ map: paper((g) => pavers(g, 28, 18, 68, "#c2b199", 0.9)), roughness: 0.95 }), 0.16);
  add(plate(BASE, inPlot), terrace, T2);
  const rail = new THREE.MeshStandardMaterial({ color: "#cfe0e2", roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: ribs.clippingPlanes });
  { const m = new THREE.Mesh(band(grow(BASE, -0.12), T2, T2 + 1.15, 24, street), rail); m.userData.unseen = true; group.add(m); }

  // ---- the orange frame of the upper storeys, in front of set-back glass ----
  const frame = (ring, sides, ys, gap = 4) => {
    const back = grow(ring, -0.75), top = ys[ys.length - 1];
    for (let k = 0; k + 1 < ys.length; k++) add(band(back, ys[k], ys[k + 1], gap, sides), pane);
    for (const e of edges(ring)) if (sides.includes(e.i)) {
      const n = Math.max(1, Math.round(e.len / gap)), [mx, mz] = along(e, 0.5);
      for (let i = 0; i <= n; i++) { const [x, z] = along(e, i / n); put("orange", x, ys[0], z, 0.42, top - ys[0], 0.7, e.rot); }
      ys.forEach((y, k) => put("orange", mx, k ? y - 0.42 : y, mz, e.len + 0.3, 0.42, y === top ? 0.9 : 0.6, e.rot));
      for (let i = 0; i < n; i++) { const [x, z] = along(e, (i + 0.5) / n); put("orange", x, ys[0], z, 0.12, top - ys[0], 0.3, e.rot); }
    }
  };
  frame(UPPER, [0, 6, 7, 8, 13], [T2, 13.4, DECK]);
  frame(POOLB, [0, 1, 2, 3], [G7, T2, 13.4, DECK]);
  for (const [a, b] of [[T2, 13.4], [13.4, DECK]]) add(band(UPPER, a, b, 4, [9, 10, 11, 12]), pane);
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
  add(plate(UPPER, by(7.2)), roof, FLAT); add(plate(POOLB, by(7.2)), roof, FLAT);
  for (const p of [[[408, 46], [870, 260], [862, 282], [420, 80]], [[404, 46], [106, 700], [130, 712], [424, 70]], [[225, 780], [330, 800], [430, 826], [560, 842], [660, 890], [640, 990], [520, 985], [380, 955], [230, 930]], [[690, 780], [812, 846], [720, 1010], [690, 960]], [[56, 968], [84, 968], [84, 1528], [56, 1528]], [[84, 1500], [664, 1500], [664, 1530], [84, 1530]], [[634, 1160], [666, 1160], [666, 1500], [634, 1500]], [[842, 808], [1110, 808], [1110, 834], [842, 834]], [[882, 262], [1062, 345], [1292, 345], [1292, 356], [1058, 356], [884, 280]]]) add(plate(all(L, p), by(3)), grass, FLAT + 0.04);
  { // the winding path over the garden, 1.5 m wide
    const p = all(L, [[220, 860], [330, 850], [430, 905], [560, 900], [690, 850]]), c = [], mid = (i) => [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
    for (let i = 1; i < p.length - 1; i++) { const a = i === 1 ? p[0] : mid(i - 1), b = i === p.length - 2 ? p[i + 1] : mid(i); for (let k = i === 1 ? 0 : 1; k <= 8; k++) { const t = k / 8, u = 1 - t; c.push([0, 1].map((q) => u * u * a[q] + 2 * u * t * p[i][q] + t * t * b[q])); } }
    const side = (s) => c.map((q, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [q[0] - ((b[1] - a[1]) / l) * s, q[1] + ((b[0] - a[0]) / l) * s]; });
    add(plate([...side(0.75), ...side(-0.75).reverse()], by(7.2)), roof, FLAT + 0.08);
  }
  const wood = clipped({ roughness: 0.8, map: wrap(canvasTex(1024, 1024, (g) => {   // 2.4 m of timber squares, their boards laid this way and that, as round the pool in the project's pictures
    const rr = rnd(4); g.fillStyle = "#2e1c12"; g.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) {
      const a = i * 128, b = j * 128, up = (i + j) % 2, [x, y, w, h] = up ? [a + k * 32 + 1.5, b + 1.5, 29, 125] : [a + 1.5, b + k * 32 + 1.5, 125, 29];
      g.fillStyle = `hsl(${19 + rr() * 8},${33 + rr() * 12}%,${30 + rr() * 15}%)`; g.fillRect(x, y, w, h);
      for (let n = 0; n < 5; n++) { g.fillStyle = rr() < 0.5 ? "rgba(30,14,6,.16)" : "rgba(255,214,170,.09)"; const q = rr() * 27; if (up) g.fillRect(x + q, y, 1.5, h); else g.fillRect(x, y + q, w, 1.5); }
    }
  })) });
  dusk(wood, 0.16, "#ffd9b0"); dusk(ribs, 0.14); dusk(ivy, 0.2); glows.push([red, 0, 0.12]);
  const planks = by(2.4);
  add(plate(BARDECK, planks), wood, 18); add(band(BARDECK, DECK - 0.1, 18, 24), plain);
  const WATER = 17.62, BED = 16.46, [px, pz] = POOL[0], [qx, qz] = POOL[2];   // the depth is mine: the sheet gives none
  add(plate(POOLDECK, planks, [grow(POOL, 0.2)]), wood, 17.7); add(band(POOLDECK, DECK - 0.1, 17.7, 24, [3, 4, 5]), plain);
  // the basin, in small sea-green tiles, lit from inside after dark; the light playing on it is part of the picture
  const mosaic = dusk(clipped({ roughness: 0.35, side: THREE.DoubleSide, map: wrap(canvasTex(1024, 1024, (g) => {   // 2 m
    const rr = rnd(12); g.fillStyle = "#8fd6d4"; g.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${180 + rr() * 8},${50 + rr() * 16}%,${45 + rr() * 13}%)`; g.fillRect(i * 25.6 + 1, j * 25.6 + 1, 23.6, 23.6); }
    g.lineCap = "round"; for (let n = 0; n < 60; n++) { const x = rr() * 1024, y = rr() * 1024, w = 50 + rr() * 90, h = 30 + rr() * 60, a = rr() * 3, s = rr() * 6; g.strokeStyle = `rgba(226,255,252,${0.12 + rr() * 0.22})`; g.lineWidth = 3 + rr() * 6; for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { g.beginPath(); g.ellipse(x + dx, y + dy, w, h, a, s, s + 3.4); g.stroke(); } }
  })) }), 0.8, "#9ff5ee");
  {
    const pos = [], nor = [], uv = [], idx = [], quad = (a, b, c, d, n) => { const k = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(...p); nor.push(...n); uv.push(...(n[1] ? [p[0], p[2]] : n[0] ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 2)); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const flat = (y, z0, z1) => quad([px, y, z0], [px, y, z1], [qx, y, z1], [qx, y, z0], [0, 1, 0]), rise = (z, y0, y1, n = 1) => quad([px, y0, z], [qx, y0, z], [qx, y1, z], [px, y1, z], [0, 0, n]);
    let z = pz, y = WATER;
    for (const s of STEPS) { const e = L(0, s)[1], t = y - 0.2; flat(t, z, e); rise(e, Math.max(BED, t - 0.2), t); put("blue", (px + qx) / 2, t - 0.02, e - 0.03, qx - px, 0.025, 0.065); z = e; y = t; }
    flat(BED, z, qz); rise(pz, BED, 17.7); rise(qz, BED, 17.7, -1);
    for (const [x, n] of [[px, 1], [qx, -1]]) quad([x, BED, pz], [x, BED, qz], [x, 17.7, qz], [x, 17.7, pz], [n, 0, 0]);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); add(g, mosaic).castShadow = false;
    const w = new THREE.Mesh(plate(POOL), new THREE.MeshStandardMaterial({ color: "#2fb6bd", roughness: 0.05, metalness: 0.25, envMapIntensity: 1.1, transparent: true, opacity: 0.34, depthWrite: false, clippingPlanes: ribs.clippingPlanes })); w.position.y = WATER; w.userData.unseen = true; group.add(w);
    // the timber grille round the water
    for (const [a, b, n, sx, sz] of [[px - 0.1, pz, Math.round((qz - pz) / 0.07), 0, 1], [qx + 0.1, pz, Math.round((qz - pz) / 0.07), 0, 1], [px - 0.2, pz - 0.1, Math.round((qx - px + 0.4) / 0.07), 1, 0], [px - 0.2, qz + 0.1, Math.round((qx - px + 0.4) / 0.07), 1, 0]]) {
      const l = n * 0.07; put("dark", a + (sx * l) / 2, 17.62, b + (sz * l) / 2, sx ? l : 0.2, 0.04, sz ? l : 0.2);
      for (let i = 0; i < n; i++) put("timber", a + sx * (i + 0.5) * 0.07, 17.67, b + sz * (i + 0.5) * 0.07, sx ? 0.045 : 0.19, 0.035, sz ? 0.045 : 0.19);
    }
  }
  { const [a, b] = BOX2[0], [c, d] = BOX2[2]; put("pale", (a + c) / 2, 17.7, (b + d) / 2, c - a, 0.42, d - b); put("bed", (a + c) / 2, 18.1, (b + d) / 2, c - a - 0.3, 0.05, d - b - 0.3); }
  for (let i = 0; i < 5; i++) { const [x, z] = L(1110.6 - i * 4.8, 772); put("pale", x, DECK - 0.08, z, 0.3, (1.28 * (5 - i)) / 6, 1.47); }                               // steps up to the pool
  for (let i = 0; i < 7; i++) { const [x, z] = L(838 - i * 2.4, 566 + i * 5.2); put("pale", x, DECK - 0.08, z, 5.2, 1.5 - i * 0.21, 0.36, SITE[1].rot); }         // and to the upper deck
  // What a visitor on foot must walk round: boxes [x, z, half width, half depth, sin, cos], posts [x, z, radius], and edges
  // [ax, az, bx, bz, how far off to stay]. Kept as the things themselves are placed.
  const boxes = [], posts = [], rims = [];
  const block = (x, z, w, d, rot = 0) => boxes.push([x, z, w / 2, d / 2, Math.sin(rot), Math.cos(rot)]);
  block(OUT.board.x, OUT.board.z, 0.5, 0.3);                                                      // the board that points the way (signs.js)
  for (const p of [POOL, BOX2]) block((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2, p[2][0] - p[0][0], p[2][1] - p[0][1]);
  // umbrellas, loungers and two pergolas
  const lounger = (x, y, z, rot) => { const s = Math.sin(rot), c = Math.cos(rot); put("white", x + s * 0.3, y + 0.26, z + c * 0.3, 0.66, 0.13, 1.3, rot); put("white", x - s * 0.6, y + 0.43, z - c * 0.6, 0.66, 0.12, 0.72, rot, 0.6); put("orange", x - s * 0.42, y + 0.4, z - c * 0.42, 0.46, 0.12, 0.28, rot, 0.6); put("blue", x + s * 0.72, y + 0.38, z + c * 0.72, 0.68, 0.025, 0.34, rot); put("timber", x, y + 0.19, z, 0.7, 0.07, 1.9, rot); for (const k of [-0.7, 0.7]) put("timber", x + s * k, y, z + c * k, 0.62, 0.2, 0.07, rot); block(x, z, 0.75, 1.9, rot); };
  const shades = [];
  for (let i = 0; i < 6; i++) { lounger(...((p) => [p[0], 17.7, p[1]])(L(1152, 670 + i * 24)), Math.PI / 2); if (i % 2 === 0) shades.push([...L(1132, 682 + i * 24), 17.7], [...L(1279, 682 + i * 24), 17.7]); }
  for (const [x, y] of [[960, 430], [1010, 470], [930, 500], [980, 560], [1060, 570], [1230, 560], [1250, 500]]) shades.push([...L(x, y), 18]);
  for (const [x, y] of [[680, 1010], [740, 1010], [680, 1120], [745, 1120], [690, 1300], [690, 1400], [735, 1560]]) shades.push([...G(x, y), 6.3]);
  for (const [x, y] of [[590, 950], [455, 858], [345, 915]]) { const [a, b] = L(x, y); shades.push([a, b, DECK - 0.08]); put("timber", a, DECK + 0.32, b + 0.75, 1.9, 0.08, 0.5); for (const k of [-0.7, 0.7]) put("pale", a + k, DECK - 0.08, b + 0.75, 0.14, 0.4, 0.44); block(a, b + 0.75, 1.9, 0.5); }   // with a bench under each
  const pergola = (x, z, y, w, d, h = 3) => {
    for (const a of [-1, 1]) { for (const b of [-1, 0, 1]) { put("pale", x + (a * w) / 2, y, z + (b * d) / 2, 0.22, h, 0.22); posts.push([x + (a * w) / 2, z + (b * d) / 2, 0.16]); } put("pale", x + (a * w) / 2, y + h, z, 0.24, 0.3, d + 0.8); }
    for (let i = 0, n = Math.round(d / 0.45); i <= n; i++) put("pale", x, y + h + 0.3, z - d / 2 + (d * i) / n, w + 1, 0.16, 0.12);
  };
  pergola(...L(1130, 480), 18, 9, 6);
  for (const [x, z] of shades) posts.push([x, z, 0.06]);
  // the bar under the pergola, and low seats round a table under each umbrella of the upper deck (indicative)
  { const [x, z] = L(1130, 480); put("timber", x, 18, z - 0.9, 5.2, 1.04, 0.66); put("pale", x, 19.04, z - 0.9, 5.5, 0.07, 0.86); block(x, z - 0.9, 5.5, 0.86); for (let i = 0; i < 5; i++) { const a = x - 2 + i; put("timber", a, 18.68, z + 0.05, 0.4, 0.08, 0.4); put("grey", a, 18, z + 0.05, 0.07, 0.68, 0.07); posts.push([a, z + 0.05, 0.2]); } }
  for (const [X, Y, n] of [[960, 430, 0.2], [1010, 470, 0.7], [930, 500, -0.3], [980, 560, 0.4], [1060, 570, 0], [1230, 560, 0.1], [1250, 500, 0.5]]) {
    const [x, z] = L(X, Y); put("timber", x, 18.36, z, 0.9, 0.06, 0.9, n); put("grey", x, 18, z, 0.34, 0.36, 0.34, n); posts.push([x, z, 1.35]);
    for (let i = 0; i < 4; i++) { const a = n + (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a); put("white", x + s * 1.1, 18.12, z + c * 1.1, 0.64, 0.26, 0.6, a); put("timber", x + s * 1.1, 18, z + c * 1.1, 0.56, 0.12, 0.52, a); put("orange", x + s * 1.36, 18.36, z + c * 1.36, 0.64, 0.34, 0.12, a); }
  }
  // the ways up: a landing joins each flight to its deck, and the bar's deck steps down to the pool's
  const tr = SITE[1].rot, down = [Math.sin(tr), Math.cos(tr)], B8 = edges(BARDECK)[10], top8 = L(838, 566);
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
  for (const e of edges(grow(POOLB, -0.15))) if ([0, 3, 4].includes(e.i)) guard(e.a, e.b, FLAT, 0);
  { const u = grow(UPPER, -0.15), q = grow(POOLB, -0.15); guard(u[1], q[0], FLAT, 0); guard(q[5], u[2], FLAT, 0); }   // where the two roofs meet
  rimOf(UPPER, [0, 6, 7, 8, 13], 1.75); rimOf(UPPER, [2, 3, 4, 5], 0.5); rimOf(POOLB, [0, 3, 4], 1.4);
  for (const e of edges(grow(BARDECK, -0.1))) {
    if ([0, 1, 2, 7, 8, 9, 11].includes(e.i)) guard(e.a, e.b, 18);
    if (e.i === 10) { const k = ((foot8[0] - e.a[0]) * (e.b[0] - e.a[0]) + (foot8[1] - e.a[1]) * (e.b[1] - e.a[1])) / (e.len * e.len), w = 2.6 / e.len; if (k - w > 0) guard(e.a, along(e, k - w), 18); if (k + w < 1) guard(along(e, k + w), e.b, 18); }
  }
  for (const s of [-1, 1]) { const x = foot8[0] + s * 2.55 * down[1], z = foot8[1] - s * 2.55 * down[0]; const t = [x + down[0] * land8, z + down[1] * land8]; guard([x, z], t, 18); handrail(t, down, 7 * 0.351, 18, FLAT, 0.34); }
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
  greens.forEach((p, i) => { add(plate(p, by(3)), grass, Y0 + 0.05 + i * 0.001).castShadow = false; add(band(p, Y0 - 0.02, Y0 + 0.05, 24), plain).castShadow = false; });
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
  add(plate([[COURT[0][0], COURT[0][1]], [COURT[1][0], COURT[0][1]], [COURT[1][0], COURT[1][1]], [COURT[0][0], COURT[1][1]]], (x, z) => [(x - COURT[0][0]) / cw, 1 - (z - COURT[0][1]) / cd]), dusk(clipped({ map: courtTex, roughness: 0.7 }), 0.2), Y0 + 0.02).castShadow = false;
  for (const k of [1, -1]) {   // a hoop at each end: post behind the line, arm, board, ring and net
    const x = cx - (k * cw) / 2;
    put("grey", x - k * 0.7, 0, cz, 0.16, 3.3, 0.16); put("grey", x - k * 0.1, 3.16, cz, 1.3, 0.12, 0.12); put("grey", x - k * 0.7, 0.06, cz, 0.7, 0.12, 0.7); gPosts.push([x - k * 0.7, cz, 0.35]);
    put("white", x + k * 0.55, 2.9, cz, 0.05, 1.07, 1.8); put("orange", x + k * 0.585, 3.05, cz, 0.01, 0.05, 0.6); for (const e of [-0.28, 0.28]) put("orange", x + k * 0.585, 3.05, cz + e, 0.01, 0.42, 0.05); put("orange", x + k * 0.585, 3.44, cz, 0.01, 0.05, 0.6);
    const rx = x + k * 0.9; put("orange", x + k * 0.63, 3.02, cz, 0.12, 0.03, 0.12);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI; put("orange", rx + Math.cos(a) * 0.23, 3.03, cz + Math.sin(a) * 0.23, 0.095, 0.025, 0.025, -a - Math.PI / 2); put("white", rx + Math.cos(a) * 0.19, 2.62, cz + Math.sin(a) * 0.19, 0.012, 0.41, 0.012); }
  }
  // the seating beside the court: two long steps to sit on, between trees in boxes
  const strip = all(G, [[446, 1316], [618, 1316], [618, 1495], [446, 1495]]); add(plate(strip, planks), wood, Y0 + 0.02).castShadow = false;
  for (const [y, e] of [[1326, 1345], [1395, 1408]]) { const a = G(486, y), b = G(612, e), w = b[0] - a[0], d = b[1] - a[1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; put("pale", x, 0, z, w, 0.4, d); put("timber", x, 0.4, z, w + 0.04, 0.06, d + 0.06); gBlock(x, z, w, d); }
  // the playground: a soft floor with rings, a tower with a slide, one with a net to climb, and swings
  const PLAY = all(G, [[288, 858], [428, 858], [478, 940], [400, 1114], [292, 1114], [236, 984]]), soft = wrap(canvasTex(512, 512, (g) => { const rr = rnd(9); g.fillStyle = "#b0603c"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { g.fillStyle = ["rgba(70,28,14,.35)", "rgba(236,164,116,.35)", "rgba(210,120,80,.5)"][i % 3]; g.fillRect(rr() * 512, rr() * 512, 2 + rr() * 3, 2 + rr() * 3); } }));
  const rubber = dusk(clipped({ map: soft, roughness: 0.95 }), 0.16); add(plate(PLAY, by(1.6)), rubber, Y0 + 0.02).castShadow = false;
  for (const [x, y, a, c] of [[330, 960, 2.4, "blue"], [380, 1010, 1.5, "orange"], [330, 1070, 1.1, "blue"]]) for (let i = 0, n = 44, [X, Z] = G(x, y); i < n; i++) { const t = (i / n) * 2 * Math.PI; put(c, X + Math.cos(t) * a, Y0 + 0.018, Z + Math.sin(t) * a, (2 * Math.PI * a) / n + 0.02, 0.008, 0.16, -t - Math.PI / 2); }
  { // tower with a slide
    const [x, z] = G(326, 935); for (const i of [-0.7, 0.7]) for (const j of [-0.7, 0.7]) put("timber", x + i, 0, z + j, 0.12, 2.9, 0.12);
    put("timber", x, 1.35, z, 1.5, 0.1, 1.5); put("redb", x, 2.85, z, 1.8, 0.1, 1.8); put("redb", x, 2.95, z, 1.1, 0.16, 1.1); for (const j of [-0.7, 0.7]) for (const y of [1.7, 2.05]) put("timber", x, y, z + j, 1.4, 0.05, 0.05);
    for (let i = 0; i < 5; i++) put("timber", x - 0.86 - 0.05 * (4 - i), 0.2 + i * 0.27, z, 0.06, 0.05, 1); for (const j of [-0.5, 0.5]) put("timber", x - 0.92, 0, z + j, 0.07, 1.5, 0.07);
    for (let i = 0, n = 12; i < n; i++) { const t = (i + 0.5) / n, y = 1.4 - 1.18 * t; put("orange", x + 0.75 + t * 2.4, y - 0.02, z, 0.24, 0.05, 0.6); for (const j of [-0.31, 0.31]) put("orange", x + 0.75 + t * 2.4, y, z + j, 0.24, 0.2, 0.04); }
    gBlock(x + 1.1, z, 4.6, 1.7);
  }
  { // climbing net between two frames
    const [x, z] = G(386, 1010); for (const j of [-1.1, 1.1]) for (const i of [-0.6, 0.6]) put("blue", x + i, 0, z + j, 0.1, 2.3, 0.1); for (const i of [-0.6, 0.6]) put("blue", x + i, 2.25, z, 0.1, 0.1, 2.3); for (const j of [-1.1, 1.1]) put("blue", x, 2.25, z + j, 1.3, 0.1, 0.1);
    for (let i = 0; i < 8; i++) put("white", x - 0.6, 0.25 + i * 0.27, z, 0.03, 0.03, 2.2); for (let i = 0; i < 8; i++) put("white", x - 0.6, 0.1, z - 0.96 + i * 0.275, 0.03, 2.15, 0.03); gBlock(x, z, 1.5, 2.4);
  }
  { // swings
    const [x, z] = G(318, 1066); put("redb", x, 2.3, z, 3.4, 0.1, 0.1); for (const i of [-1.65, 1.65]) for (const j of [-0.55, 0.55]) put("redb", x + i, 0, z + j, 0.09, 2.36, 0.09); for (const i of [-1.65, 1.65]) put("redb", x + i, 2.3, z, 0.09, 0.09, 1.2);
    gBlock(x, z, 3.6, 1.4);   // the seats move: they are in life.js
  }
  const asphalt = dusk(clipped({ roughness: 0.95, map: speckle("#6b665f", "#5b564f", "#7d776e", 1) }), 0.12);
  { const p = all(G, [[808, 985], [880, 985], [880, 1206], [808, 1206]]), s = all(G, [[878, 916], [1050, 916], [1050, 1036], [980, 1036], [980, 1066], [878, 1066]]); for (const v of [p, s]) add(plate(v, by(5)), asphalt, Y0 + 0.02).castShadow = false; }
  // the long curved benches
  for (const line of [[[610, 795], [690, 800], [684, 860], [684, 900], [610, 905]], [[510, 992], [585, 1030], [580, 1080], [544, 1108]], [[542, 1152], [580, 1190], [572, 1238]], [[232, 1110], [214, 1160], [214, 1208], [262, 1208]], [[995, 487], [1056, 560], [1050, 610], [1020, 640]], [[1000, 735], [1036, 760], [1034, 832]], [[1022, 286], [1040, 320], [1022, 360]], [[950, 1320], [918, 1372], [950, 1395]]]) {
    const p = all(G, line), c = [], mid = (i) => [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2], N = p.length;
    for (let i = 1; i < N - 1; i++) { const a = i === 1 ? p[0] : mid(i - 1), b = i === N - 2 ? p[N - 1] : mid(i); for (let k = i === 1 ? 0 : 1; k <= 10; k++) { const t = k / 10, u = 1 - t; c.push([0, 1].map((v) => u * u * a[v] + 2 * u * t * p[i][v] + t * t * b[v])); } }
    for (let i = 0; i + 1 < c.length; i++) { const [a, b] = [c[i], c[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; put("pale", x, 0, z, l + 0.1, 0.4, 0.5, rot); put("timber", x, 0.4, z, l + 0.1, 0.06, 0.62, rot); gBlock(x, z, l, 0.6, rot); }
  }

  // ---- the low shops along the south street ----
  add(band(SHOPS, 0, 6.6, 18), clay); add(band(STRIP, 0, 6.9, 18), clay);
  add(plate(SHOPS, (x, z) => [x / 8, z / 8]), dusk(clipped({ map: speckle("#6f9552", "rgba(84,124,62,.5)", "rgba(134,166,90,.45)", 3), roughness: 1 }), 0.14), 5.95); add(plate(STRIP, inPlot), terrace, 6.3);

  // ---- the corner block: glass at the foot, a red lattice over two storeys, a garden on the roof ----
  add(band(OFFICE0, 0, 5, 8), shop); add(plate(OFFICE), soffit, 4.95);
  for (const [a, b] of [[5, 8.5], [8.5, 12]]) add(band(OFFICE, a, b, 4), pane);
  for (const [a, b] of [[4.7, 8.95], [8.95, 13.2]]) { const m = lit(new THREE.InstancedMesh(leafKind(band(SCREEN, a, b, 3.65, [1, 2, 3])), red, 1)); m.setMatrixAt(0, new THREE.Matrix4()); group.add(m); }
  add(band(OFFICE, 12, 13, 24), plain); add(plate(OFFICE, inPlot), terrace, 12);
  for (const e of edges(SCREEN)) if (e.i) { const [x, z] = along(e, 0.5); for (const y of [4.6, 13.15]) put("redb", x, y, z, e.len + 0.2, 0.22, 0.3, e.rot); }
  for (const [xa, ya, xb, yb, h, key] of [[1602, 1100, 1698, 1216, 4.4, "pale"], [1790, 1133, 1833, 1226, 0.8, "grey"], [1548, 1314, 1588, 1513, 1.2, "bed"], [1678, 1314, 1718, 1513, 1.2, "bed"]]) { const a = L(xa, ya), b = L(xb, yb); put(key, (a[0] + b[0]) / 2, 12, (a[1] + b[1]) / 2, b[0] - a[0], h, b[1] - a[1]); }
  pergola(...L(1840, 1400), 12, 10, 9, 3.2); for (const [a, b] of [[1780, 1330], [1800, 1470], [1920, 1440]]) shades.push([...L(a, b), 12]);
  for (const e of edges(grow(OFFICE, -0.6))) for (let i = 0; i < 4; i++) { const [x, z] = along(e, i / 4); put("pale", x, 0, z, 0.7, 5, 0.7); gBlock(x, z, 0.7, 0.7); }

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

  // ---- everything that repeats, as instances ----
  const MAT = { orange: ["#cf7a3c", 0.7], timber: ["#9c6238", 0.8], pale: ["#e2d8c7", 0.85], white: ["#f7f2ea", 0.8], grey: ["#8f8a82", 0.85], redb: ["#b92725", 0.6], bed: ["#4f7a3d", 1], dark: ["#2b211b", 0.9], blue: ["#3d5f86", 0.95] };
  const each = (geo, mat, list, set) => { const im = lit(new THREE.InstancedMesh(geo, mat, list.length)); list.forEach((v, i) => { dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); set(v, i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); group.add(im); return im; };
  for (const [key, list] of lists) each(BOX, clipped({ color: MAT[key][0], roughness: MAT[key][1], side: THREE.DoubleSide }), list, ([x, y, z, w, h, d, rot, tilt]) => { dummy.position.set(x, y + h / 2, z); dummy.rotation.set(tilt, rot, 0, "YXZ"); dummy.scale.set(w, h, d); });
  each(new THREE.ConeGeometry(1.7, 0.6, 8, 1, true).translate(0, 2.6, 0), clipped({ color: "#e0a878", roughness: 0.9, side: THREE.DoubleSide }), shades, ([x, z, y], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, i, 0); });
  each(new THREE.CylinderGeometry(0.04, 0.05, 2.7, 6).translate(0, 1.35, 0), clipped({ color: "#4a3a2e", roughness: 0.7, side: THREE.DoubleSide }), shades, ([x, z, y]) => dummy.position.set(x, y, z));
  // lamp posts in the plaza, and low lights along the terraces
  const lamps = [];
  for (const [x, y] of [[270, 820], [500, 830], [640, 845], [530, 1290], [150, 1290], [960, 1240], [960, 1440], [830, 1330], [960, 700], [960, 520], [880, 240], [700, 1000], [230, 1290], [430, 620], [300, 330]]) { const [a, b] = G(x, y); lamps.push([a, 3.6, b, 0.16]); gPosts.push([a, b, 0.08]); }
  each(new THREE.CylinderGeometry(0.05, 0.07, 3.6, 8).translate(0, -1.8, 0), clipped({ color: "#4a4038", roughness: 0.6, side: THREE.DoubleSide }), [...lamps], ([x, y, z]) => dummy.position.set(x, y, z));
  for (const [ring, sides, y] of [[BASE, street, T2 + 0.25], [UPPER, [0, 6, 7, 8, 13], DECK + 0.35], [POOLB, [0, 1, 2, 3], DECK + 0.35], [OFFICE, [0, 1, 2, 3], 12.3], [BARDECK, [0, 1, 2, 7, 8, 9, 10, 11], 18.15]]) for (const e of edges(grow(ring, -0.4))) if (sides.includes(e.i)) for (let i = 0, n = Math.max(1, Math.round(e.len / 5)); i < n; i++) { const [x, z] = along(e, (i + 0.5) / n); lamps.push([x, y, z, 0.1]); }
  const bulb = clipped({ color: "#fff3dc", roughness: 0.5, emissive: "#ffcf8a", emissiveIntensity: 0.25, side: THREE.DoubleSide }); for (const g of glows) if (g[0] === bulb) g[2] = 3;
  each(new THREE.SphereGeometry(1, 10, 8), bulb, lamps, ([x, y, z, s]) => { dummy.position.set(x, y, z); dummy.scale.setScalar(s); }).castShadow = false;
  // the round planters of the plaza
  const round = [[917, 1518, 2.95], [891, 1288, 1.05], [812, 1432, 1]], setRound = (k) => ([x, y, s]) => { const [a, b] = G(x, y); dummy.position.set(a, 0, b); dummy.scale.set(s * k, 1, s * k); }; for (const [x, y, s] of round) gPosts.push([...G(x, y), s]);
  each(new THREE.CylinderGeometry(1, 1.06, 0.6, 40).translate(0, 0.3, 0), clipped({ color: "#a36c3e", roughness: 0.8, side: THREE.DoubleSide }), round, setRound(1));
  each(new THREE.CylinderGeometry(1, 1, 0.1, 40).translate(0, 0.62, 0), clipped({ color: "#5d8348", roughness: 1, side: THREE.DoubleSide }), round, setRound(0.82));

  // shrubs: the rows and beds of the ground floor sheet, and the planting along the terraces
  const shrubs = [], bush = ([x, z], y, s) => shrubs.push([x, y, z, s]);
  for (let y = 62; y < 640; y += 21) bush(G(1073, y), 0.1, 0.85);
  for (let y = 748; y < 912; y += 22) bush(G(1062, y), 0.1, 0.85);
  for (const [x, y] of [[318, 743], [340, 743], [372, 770], [394, 775], [413, 774], [451, 773], [538, 775], [555, 774], [572, 775], [640, 774], [659, 774], [700, 812], [607, 927], [627, 927], [620, 940], [607, 952], [608, 1028], [608, 1047], [595, 1060], [594, 1078], [612, 1070], [600, 1168], [610, 1190], [600, 1230], [400, 1167], [390, 1184], [372, 1254], [393, 1254], [414, 1254], [440, 1254], [430, 1230], [168, 1131], [168, 1150], [200, 1198], [200, 1218], [1018, 136], [1030, 152], [1044, 166], [1054, 186], [1046, 362], [1032, 376], [1016, 388], [1032, 398], [1005, 458], [1022, 666], [1004, 678], [1016, 692], [996, 697], [1008, 712]]) bush(G(x, y), 0.1, 0.8);
  const hedge = (ring, sides, inset, y, step, s) => { for (const e of edges(grow(ring, -inset))) if (sides.includes(e.i)) for (let i = 0, n = Math.floor(e.len / step); i < n; i++) bush(along(e, (i + 0.3 + r() * 0.4) / n), y, s * (0.7 + r() * 0.6)); };
  hedge(BASE, street, 0.5, T2, 1.5, 0.42); hedge(UPPER, [0, 6, 7, 8, 13], 0.9, DECK - 0.1, 1.3, 0.75); hedge(POOLB, [0, 1, 2, 3], 0.6, DECK - 0.1, 1.5, 0.65); hedge(OFFICE, [0, 1, 2, 3], 1.2, 12, 1.5, 0.75); hedge(SHOPS, [2, 3, 0], 1, 5.95, 2.2, 0.8); hedge(STRIP, [0, 1, 3, 5, 6, 7], 0.9, 6.3, 1.8, 0.65);
  for (let i = 0; i < 15; i++) bush(L(1158 + i * 9, 621.2 + (i % 2 ? 2 : -2)), 17.95, 0.34 + r() * 0.12);
  for (let i = 0; i < 26; i++) bush(L(1552 + r() * 32 + (i % 2) * 130, 1320 + r() * 188), 13.1, 0.7);
  const leafy = new THREE.IcosahedronGeometry(1, 1), lp = leafy.attributes.position, seen = new Map();
  for (let i = 0; i < lp.count; i++) { const key = [lp.getX(i), lp.getY(i), lp.getZ(i)].map((v) => v.toFixed(3)).join(); if (!seen.has(key)) seen.set(key, 0.78 + r() * 0.4); const k = seen.get(key); lp.setXYZ(i, lp.getX(i) * k, lp.getY(i) * k * 0.85 + 0.6, lp.getZ(i) * k); }
  leafy.computeVertexNormals(); leafKind(leafy); for (let i = 0; i < lp.count; i++) { const k = 0.62 + lp.getY(i) * 0.3; leafy.attributes.color.setXYZ(i, k, k, k * 0.95); }
  const sh = each(leafy, clipped({ color: "#ffffff", roughness: 1, ...LEAF, map: speckle("#6c9150", "#86a862", "#4d6f3a", 1) }), shrubs, ([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.scale.set(s * 0.9, s * 0.85, s * 0.9); dummy.rotation.set(0, i * 1.9, 0); });
  sh.userData.far = "leaf"; sh.userData.unseen = true;

  // trees: where the sheet draws them on the ground, and round the towers on level 1 as in the project's pictures
  const trees = [], tree = ([x, z], y, s) => trees.push([x, y, z, s]);
  for (const [x, y] of [[375, 730], [435, 730], [492, 765], [692, 770], [690, 918], [845, 950], [590, 990], [577, 1130], [335, 1240], [382, 1213], [178, 1163], [1066, 260], [1066, 320], [1015, 428], [1036, 475], [1058, 670], [1058, 720]]) tree(G(x, y), 0.05, 1.75);
  for (const [x, y] of [[946, 90], [1018, 193], [944, 268], [944, 355], [933, 430], [946, 565], [942, 753], [929, 838], [917, 1518], [497, 1437], [603, 1437]]) tree(G(x, y), 0.3, 1.35);
  for (const [x, y] of [[470, 95], [560, 135], [650, 178], [745, 222], [838, 262], [165, 590], [200, 515], [262, 380], [318, 258], [370, 140], [250, 800], [300, 905], [420, 950], [540, 965], [640, 905], [748, 835], [716, 905], [880, 818], [960, 822], [1040, 820], [70, 1010], [70, 1390], [640, 1480], [648, 1250]]) tree(L(x, y), DECK - 0.1, 0.85 + r() * 0.35);
  for (const [x, y] of [[1460, 1130], [1470, 1300], [1462, 1450], [1500, 1535], [1640, 1540], [1780, 1538], [1930, 1538], [2020, 1500], [2020, 1300], [2022, 1150], [1880, 1130], [1960, 1260]]) tree(L(x, y), 12, 0.7 + r() * 0.3);
  for (const [x, y] of [[230, 1540], [340, 1545], [450, 1540], [560, 1545], [650, 1200], [770, 1240], [650, 1480], [770, 1420], [650, 1590]]) tree(G(x, y), 5.9, 0.8);
  for (const [x, y, z] of trees) if (Math.abs(y - DECK) < 0.5) posts.push([x, z, 0.22]); else if (y < 0.5) gPosts.push([x, z, 0.24]);
  const grove = each(treeGeo(7), treeMat, trees, ([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.scale.set(s * (0.9 + (i % 3) * 0.1), s, s * (1.05 - (i % 4) * 0.05)); dummy.rotation.set(0, i * 2.3, 0); });
  grove.userData.far = "leaf"; grove.userData.unseen = true;   // leaves are outlines on flat sprays: left out when the shade in corners is worked out

  // ---- what a cut through these buildings shows: hatched floors with a dark edge, while the towers rise ----
  const capHatch = new THREE.MeshBasicMaterial({ map: hatch, toneMapped: false }), capEdge = new THREE.MeshBasicMaterial({ color: poche, toneMapped: false });
  const caps = new THREE.Group(), by5 = (x, z) => [x / 5, z / 5];
  for (const [ring, a, b, towers] of [[GROUND, 0, G7, 1], [CAFE, 0, G7], [BASE, G7, T2, 1], [UPPER, T2, DECK, 1], [POOLB, G7, DECK], [SHOPS, 0, 5.95], [STRIP, 0, 6.3], [OFFICE0, 0, 5], [OFFICE, 5, 12]]) {
    const c = new THREE.Group(); c.userData = { a, b };
    c.add(new THREE.Mesh(plate(ring, by5, towers ? holes : []), capHatch), new THREE.Mesh(plate(ring, null, [grow(ring, -0.5)]), capEdge));
    c.children[1].position.y = 0.01; caps.add(c);
  }
  // ---- walking on level 1 ----
  const bar = grow(BARDECK, 0.02), pool = grow(POOLDECK, 0.09);
  // the height of the floor at a point, or null where there is none to stand on
  function heightAt(x, z) {
    for (const f of flights) {
      const dx = x - f.at[0], dz = z - f.at[1], v = dx * f.dir[0] + dz * f.dir[1];
      if (v > 0 && v < f.land + f.run && Math.abs(dx * f.dir[1] - dz * f.dir[0]) < f.half) return f.top - (f.top - FLAT) * Math.max(0, (v - f.land) / f.run);
    }
    return inside(pool, x, z) ? 17.7 : inside(bar, x, z) ? 18 : inside(UPPER, x, z) || inside(POOLB, x, z) ? FLAT : null;
  }
  // whether a visitor may stand at a point, having come from floor height `from`; `tower` tells how far off the towers are
  const BODY = 0.26;
  const walker = ({ heightAt, posts, boxes, rims }) => {
  function free(x, z, from, tower) {
    const y = heightAt(x, z);
    if (y === null || (from !== null && Math.abs(y - from) > 0.34) || tower(x, z) < 0.4) return false;
    for (const [a, b, r] of posts) if (Math.hypot(x - a, z - b) < r + BODY) return false;
    for (const [a, b, w, d, s, c] of boxes) { const X = x - a, Z = z - b; if (Math.hypot(Math.max(0, Math.abs(X * c - Z * s) - w), Math.max(0, Math.abs(X * s + Z * c) - d)) < BODY) return false; }
    for (const [a, b, c, d, keep] of rims) { const ux = c - a, uz = d - b, k = Math.max(0, Math.min(1, ((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz))); if (Math.hypot(x - a - ux * k, z - b - uz * k) < keep) return false; }
    return true;
  }
  // one step from a point: straight on if that is clear, else along whatever is in the way
  function step(x, z, dx, dz, tower) {
    const from = heightAt(x, z);
    if (from === null || !free(x, z, null, tower)) return heightAt(x + dx, z + dz) === null ? [x, z] : [x + dx, z + dz];   // never held fast where they already stand
    for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.35, -1.35]) {
      const k = Math.cos(a), s = Math.sin(a), X = x + (dx * k - dz * s) * k, Z = z + (dx * s + dz * k) * k;
      if (free(X, Z, from, tower)) return [X, Z];
    }
    return [x, z];
  }
  return { heightAt, free, step };
  };
  const face = ([x, z], [X, Z]) => ({ x, z, a: Math.atan2(X - x, Z - z) });
  const deck = {
    ...walker({ heightAt, posts, boxes, rims }), at: { x: 4, z: -4, rot: 0 }, y: DECK, rails: glassRun,
    levels: [18, 17.7, FLAT],
    rim: all(L, [[404, 37], [878, 250], [1062, 336], [1300, 339], [1300, 840], [838, 840], [815, 845], [800, 862], [702, 1048], [690, 1080], [669, 1150], [669, 1534], [52, 1534], [52, 958], [66, 840], [104, 712], [100, 706]]),
    start: face(L(1270, 643), L(560, 760)),                                                      // by the pool, with both towers in view
    doors: [face(L(600, 905), L(860, 590)), face(L(830, 660), L(1180, 720))],                   // where each tower's lift lets a visitor out
  };
  // the ground floor, open air and the passage under the pool: everywhere on the plot but inside a building
  const walls = [BASE, GROUND, CAFE, SHOPS, STRIP, OFFICE0], gRims = [...edges(PLOT).map((e) => [...e.a, ...e.b, 0.7]), ...walls.flatMap((p) => edges(p).map((e) => [...e.a, ...e.b, 0.5]))];
  const plaza = {
    ...walker({ heightAt: (x, z) => (inside(PLOT, x, z) && !walls.some((p) => inside(p, x, z)) ? Y0 : null), posts: gPosts, boxes: gBoxes, rims: gRims }),
    at: { x: 24, z: 14, rot: 0 }, y: 0, levels: [Y0], rim: PLOT, start: face(G(520, 1290), G(300, 1405)), swing: G(318, 1066),
  };
  plaza.doors = [plaza.start, plaza.start];                                                       // the lifts' own lobbies are inside, so a visitor comes out by the court
  // where the signs hang outdoors: on the wall under the bar terrace, beside a restaurant's door, and for the restrooms of level 1
  // on the end of the tower's own wall that stands by their door
  const [bx, bz] = L(960, 627), [fx, fz] = [G(622, 1040)[0], 17.55], signs = {
    ground: Y0, level: FLAT, wall: { x: bx, y: FLAT + 0.92, z: bz + 0.03, n: [0, 1] }, food: { x: fx - 0.01, y: 1.62, z: fz, n: [-1, 0] },
    wc: [-0.065, 0.065].map((k) => { const c = Math.cos(SITE[1].rot), s = Math.sin(SITE[1].rot); return { x: SITE[1].x + 15.46 * c + (k - 2.12) * s, y: DECK + 1.5, z: SITE[1].z - 15.46 * s + (k - 2.12) * c, n: [c, -s] }; }),
  };
  return {
    group, caps, deck, plaza, signs,
    cutAt(h) { for (const c of caps.children) c.visible = h > c.userData.a + 0.02 && h < c.userData.b; caps.position.y = h - 0.03; },
  };
}
