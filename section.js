// Jabali Towers: the section model. A live 3D model of the podium and both towers that is cut by a
// horizontal plane, the way a section box cuts a building in Revit: below the cut the building is
// solid, and at the cut the floor is open so the homes on that level can be seen from above.
// The page drives it by calling section.set(state) every frame; see app.js.
//
// The floor of each tower is the architect's own typical floor (plans.js): its slab edge, glass line, walls, columns,
// homes, furniture, doors and lifts, from the general arrangement plans (the 3D pieces themselves are modelled in fitout.js). plans.js holds levels 13-19 of the
// 31-storey tower and 8-16 of the other; every other level has its own plan in plans-levels.js (plan-index.js says which), made ready when a visitor comes to it.
import * as THREE from "./vendor/three.module.min.js";
import { finishInit, finishStats, fine, boxed, stack } from "./finish.js?v=5";
import { buildFrame } from "./frame.js?v=1";
import { TOWERS as FILM, FH, shell, canvasTex } from "./scene.js?v=2";
import { PLANS } from "./plans.js";
import { PLAN_INDEX } from "./plan-index.js?v=2";
import { withTVs, realDoors, showersOf } from "./tvs.js?v=13";
import { tvPicture } from "./tvpic.js?v=1";
import { fitOutSteps, wetRooms } from "./fitout.js?v=30";
import { skin, windows, mirrored } from "./facade.js?v=6";
import { yard as mirrorYard } from "./shopfront.js?v=3";
import { daylightField, daylightSteps, daylit, cornerShade, underSlabs } from "./light.js?v=14";
import { softSun, spreadOf, realSky, buildFx, grit, buildWiden } from "./fx.js?v=6";
import { buildPodium, SITE, PLOT, DECK } from "./podium.js?v=46";
import { buildLens, translucent } from "./optics.js?v=2";
import { buildWater } from "./water.js?v=1";
import { Herd, growTree } from "./grow.js?v=1";
import { buildClub, CLUB_SPOTS } from "./club.js?v=12";
import { LOBBY_SPOTS } from "./lobby.js?v=12";
import { buildLife } from "./life.js?v=18";
import { floorSigns, outdoorSigns } from "./signs.js?v=1";
import { REAL, RENDERS, realOf, realPic, realDrop, realGlow } from "./real360.js?v=40";
import { LEVELS } from "./levels.js?v=2";
import { CORNER_B } from "./cornerb.js?v=1";
import { ELEMENT } from "./element.js?v=1";
import { SCREENS } from "./screens.js?v=1";
import { CROWN } from "./crown.js?v=3";

// The towers here take the size of the real floors and stand where the architect's level 1 sheet puts them (podium.js).
// Their heights, floor by floor, and the balcony edge of every level come from the architect's facade sheets (levels.js).
const TOWERS = FILM.map((t, i) => ({ ...t, plan: PLANS[i], w: PLANS[i].w, d: PLANS[i].d, ...SITE[i], lv: LEVELS[i], ys: LEVELS[i].ys, H: LEVELS[i].roof, floors: LEVELS[i].top }));
// the floor a height falls in (1 is the ground), and the balcony edge of a floor (levels 2 and up)
const floorOf = (t, y) => { let k = 1; while (k < t.floors && t.ys[k + 1] <= y + 1e-6) k++; return k; };
const edgeOf = (t, k) => t.lv.shapes[t.lv.edge[clamp(k - 5, 2, t.lv.top - 5) - 2]];
const SMALL = Math.min(window.innerWidth, window.innerHeight) < 820;

const SLAB = 0.45;                 // thickness of a floor slab
const WH = 3.4 - SLAB;             // clear wall height: the sheets' homes are 3.4 m floor to floor
const WT = 0.3;                    // wall thickness
const CUT_AT = 1.35;               // a plan is cut this far above the floor
const GCUT = 2.2;                  // and the ground floor this high: over its furniture, under the heads of its doors
const PX = 40, PAD = 1.5;            // plan textures: pixels per metre, margin in metres
const crownHi = (i) => Math.max(...(CROWN[i].P || CROWN[i].W.concat(CROWN[i].E)));   // the crown's highest point, from its elevation
const HTOP = Math.max(...TOWERS.map((t, i) => crownHi(i))) + 2;   // the cut ends above the taller crown
const POCHE = "#4a2a16";
export const TINT = { studio: "#cfe2dc", "1br": "#f6dfc2", "2br": "#ebe0a9", "3br": "#eec6b1", duplex: "#d9d3ea", penthouse: "#f3d9a4", office: "#d5dde3" };   // one soft colour per home type
// which plan a floor of a tower has: one of plan-index.js, or "base", the plan of plans.js
const planAt = (i, floor) => PLAN_INDEX.find((e) => e.t === i && floor - 5 >= e.from && floor - 5 <= e.to && (floor - 5 - e.from) % e.step === 0)?.id || "base";
const typesAt = (i, floor) => PLAN_INDEX.find((e) => e.id === planAt(i, floor))?.types || PLANS[i].units.map((u) => u.type);
const glassAt = (i, floor) => PLAN_INDEX.find((e) => e.id === planAt(i, floor))?.glass;   // the glass line of a floor, where it is not the usual one
const runSteps = (g) => { let r; while (!(r = g.next()).done); return r.value; };
const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));   // the short way round from angle a to angle b
// how far a point on a floor is from the edge of its slab: negative inside
const edgeDist = (t, x, z, e = t.plan.edge) => {
  let best = Infinity;
  for (let i = 0, j = e.length - 1; i < e.length; j = i++) {
    const ax = e[j][0], az = e[j][1], dx = e[i][0] - ax, dz = e[i][1] - az, l2 = dx * dx + dz * dz, u = l2 ? clamp(((x - ax) * dx + (z - az) * dz) / l2) : 0;
    best = Math.min(best, Math.hypot(x - ax - dx * u, z - az - dz * u));
  }
  return inPoly(e, x, z) ? -best : best;
};
// a ring of points moved outwards by d metres (inwards if d is negative)
const grow = (pts, d) => {
  const n = pts.length;
  let a = 0;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  const s = a > 0 ? d : -d;
  return pts.map((p, i) => {
    const o = pts[(i + n - 1) % n], q = pts[(i + 1) % n];
    let ax = p[1] - o[1], az = o[0] - p[0], bx = q[1] - p[1], bz = p[0] - q[0];
    const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
    ax /= la; az /= la; bx /= lb; bz /= lb;
    let nx = ax + bx, nz = az + bz;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l; nz /= l;
    const k = Math.min(2, 1 / Math.max(0.2, nx * ax + nz * az));
    return [p[0] + nx * s * k, p[1] + nz * s * k];
  });
};
// the point on a floor that lies in direction th from its centre, `inset` metres in from the edge
const ringAt = (t, th, inset, e) => {
  const sx = Math.sin(th), sz = Math.cos(th);
  let lo = 0, hi = Math.hypot(t.w, t.d);
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (edgeDist(t, sx * m, sz * m, e) < -inset) lo = m; else hi = m; }
  return [sx * lo, sz * lo];
}, edgeAt = ringAt;   // (inside a tower's own code ringAt is the slab of a floor)
const inPoly = (poly, x, z) => {
  let k = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; }
  return k;
};

// One typical floor of a tower, as the architect drew it: metres from the middle of the plate (x across, z down the sheet).
function layout(t) {
  const P = t.plan;
  if (!P.open) P.open = openDoors(P);
  return { edge: P.edge, glass: P.glass, core: P.core, units: P.units, walls: P.open.walls, pieces: withTVs(P.pieces, PLANS.indexOf(P)), showers: showersOf(PLANS.indexOf(P)), doors: realDoors(P.open.doors, PLANS.indexOf(P)), lifts: P.lifts, fins: P.fins, furn: P.furn };
}
// a level with a plan of its own (plans-levels.js). What it leaves out is the same on every level: the concrete core, its doors and the lifts.
const CORES = [[-5.63, -5.44, 6.2, 6.68], [-5.57, -8.15, 6.2, 3.92]], MATES = { b24: ["b25", 1], b25: ["b24", -1] };   // the two halves of the duplex homes, and how many floors away the other is
function levelLayout(t, id, all) {
  const C = CORES[TOWERS.indexOf(t)], B = layout(t), e = all[id], up = id === "b24" ? all.b25 : e;
  const walls = B.walls.map(([a, b, c, d]) => [Math.max(a, C[0]), Math.max(b, C[1]), Math.min(c, C[2]), Math.min(d, C[3])]).filter(([a, b, c, d]) => c - a > 0.02 && d - b > 0.02).concat(e.walls);
  const doors = B.doors.filter(([a, b, c, d]) => { const x = (a + c) / 2, z = (b + d) / 2; return x > C[0] + 0.1 && x < C[2] + 0.05 && z > C[1] - 0.05 && z < C[3] + 0.05; }).concat(e.doors);
  // a home that goes all round the concrete core: the core is cut out of its outline
  const mx = (C[0] + C[2]) / 2, mz = (C[1] + C[3]) / 2, units = e.units.map((u) => { if (!inPoly(u.poly, mx, mz)) return u; const n = u.poly.reduce((b, p, i) => (Math.hypot(p[0] - C[0], p[1] - C[1]) < Math.hypot(u.poly[b][0] - C[0], u.poly[b][1] - C[1]) ? i : b), 0), hole = [[C[0], C[1]], [C[2], C[1]], [C[2], C[3]], [C[0], C[3]], [C[0], C[1]]]; return { ...u, outer: u.poly, poly: [...u.poly.slice(0, n + 1), ...hole, ...u.poly.slice(n)] }; });
  const L = { id, coreBox: C, edge: e.edge, glass: e.glass, core: B.core, units, walls, doors, pieces: e.pieces, showers: e.showers, lifts: B.lifts, fins: [], furn: `media/plan-${id}-lines.png`, img: e.img };
  if (MATES[id]) {   // what is open between the two floors of the duplexes: the double-height rooms and the stairs
    const open = up.voids.concat(up.pieces.filter(([k]) => k === "stairdn").map(([, x, z, w, d]) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]));
    if (id === "b24") L.over = open; else { L.under = open; L.voids = up.voids; L.fences = up.fences; }
    // each stair's way in: where it starts on this floor, and the way out of it
    L.stairs = e.pieces.filter(([k]) => k === "stair" || k === "stairdn").map(([k, x, z, w, d, back, half]) => { const o = [[0, -1], [1, 0], [0, 1], [-1, 0]][back], q = half === "b" ? 0.25 : -0.25, wide = o[0] ? d : w; return { go: k === "stair" ? 1 : -1, x: x + (o[0] * w) / 2 + (o[0] ? 0 : q * w), z: z + (o[1] * d) / 2 + (o[0] ? q * d : 0), out: o, half: wide / 4, rect: [x - w / 2, z - d / 2, x + w / 2, z + d / 2] }; });
  }
  return L;
}
// Corrections read off the architect's sheets by hand (plans/work/overlay.py lays the walls and doors over the sheet).
// The plan reading took some symbols for walls (an entrance arrow, an open leaf, a shower head), took shower screens,
// niches and wall panels for doors, and missed doors whose number is written across the opening.
//   clear  patches of floor where nothing stands        drop   [x, z] the middle of a door that is not there
//   doors  the doors as drawn, in the full depth of their wall: as in plans.js
const FIXES = {
  tb: {
    clear: [[-2.05, -6.65, -1.45, -5.45], [-1.6, -6.74, -1.05, -6.4], [3.55, -7.65, 3.76, -7.43], [-2.85, 6.98, -2.64, 7.2], [-3.65, 7.75, -3.42, 8.16],
      [3.22, 7.8, 3.45, 8.1], [3.22, 6.88, 4.3, 7.12], [3.22, 4.9, 3.5, 5.1], [3.22, 5.75, 4.4, 6.15],
      [2.53, -8.05, 2.6, -7.53], [2.6, -8.0, 2.65, -7.53], [-2.95, -6.85, -2.93, -6.7], [-2.93, -6.82, -2.9, -6.7], [-2.9, -6.8, -1.15, -6.75], [-2.9, -6.75, -1.6, -6.65], [4.15, 6.72, 6.2, 6.75], [3.32, 6.75, 4.2, 6.87], [-3.65, 8.15, -2.75, 8.25], [-3.7, 8.2, -3.65, 8.25], [-3.58, 8.25, -3.38, 8.28], [-3.15, 8.25, -2.95, 8.28]],   // the electrics signs by the front doors (plan-tools/realwall.py)
    drop: [[-5.35, -9.42], [-6.55, -8.97], [7.3, -10.3], [9.12, -7.95], [8.3, -13.1], [12.75, -3.9], [-5.5, 7.25], [3.6, 6.7], [3.65, 7], [3.7, 6], [3.62, 8.62], [-6.72, 10.52],
      [-7.9, 11.2], [-12.07, 8.85], [12.75, 8.85]],
    doors: [
      [-1, -6.45, -0.7, -5.65, -0.85, -5.65, -1, 0],          // B-1301 front door
      [-5.83, -12.82, -4.95, -12.5, -4.95, -12.66, 0, -1],    // B-1301.3
      [-4.86, -12.5, -4.57, -11.63, -4.72, -11.63, 1, 0],     // B-1301.4
      [2.76, -7.43, 3.67, -7.1, 2.76, -7.27, 0, -1],          // B-1303 front door
      [9.62, -5.4, 9.88, -4.68, 9.75, -5.4, 1, 0],            // B-1303.5
      [-2.62, 7, -2.33, 7.98, -2.48, 7.98, -1, 0],            // B-1302 front door
      [-7.38, -0.84, -7.12, 0, -7.25, -0.84, -1, 0],          // B-1302.1
      [2.9, 7.03, 3.2, 7.98, 3.05, 7.03, 1, 0],               // B-1306 front door
      [7.85, 0.5, 8.12, 1.32, 7.98, 0.5, 1, 0],               // B-1306.1
      [-6.95, 8.8, -6.69, 9.62, -6.82, 8.8, -1, 0],           // B-1304.1
      [7.1, 8.79, 7.37, 9.62, 7.23, 8.79, 1, 0],              // B-1304.6
      [1.17, -5.44, 2.25, -4.96, 1.17, -5.2, 0, 1],           // core, in the full depth of the concrete
      [2.7, -4.35, 3.1, -3.4, 2.9, -3.4, 1, 0],
      [-3.68, -2.68, -2.66, -2.38, -3.68, -2.53, 0, 1],
      [-3.72, -0.85, -2.66, -0.48, -2.66, -0.67, 0, 1],
      [1.17, -0.85, 2.25, -0.48, 2.25, -0.67, 0, 1],
      [1.17, 6.15, 2.25, 6.66, 1.17, 6.4, 0, -1],
      [2.86, 5.03, 3.21, 6.1, 3.03, 6.1, 1, 0],
    ],
  },
  ta: {
    clear: [[-3.2, 5.98, -2.6, 6.75], [-3.1, 5.6, -2.16, 5.99], [-5.8, -8.72, -5.59, -8.48], [-3.15, -10.45, -2.92, -10.18], [6.26, -8.72, 6.45, -8.48], [5.2, -10.75, 5.52, -10.18],
      [-3.82, -1.25, -2.66, -0.66], [-6.2, 4.25, -5.6, 4.75], [2.84, -7.62, 3.2, -6.54], [3.2, -6.62, 3.5, -6.36], [6.26, 4.28, 6.45, 4.5],
      [-5.22, 5.99, -5.05, 6.2], [-4.5, 6.72, -4.16, 6.96], [4.12, 5.99, 4.3, 6.2], [8.35, 5.99, 8.6, 6.32], [12.6, 5.99, 12.85, 6.32]],
    drop: [[9.87, -11.85], [9.9, -10.9], [-10.82, -11.15], [-5.65, 4], [-5.32, 8.88], [-5.32, 9.55], [12.73, 6.75], [8.48, 6.78], [-4.23, 6.35]],
    doors: [
      [-5.7, -11.54, -4.85, -11.26, -5.7, -11.4, 0, -1],      // A-803.1
      [-7.88, -11.14, -7.61, -10.32, -7.75, -10.32, -1, 0],   // A-803.3
      [-5.58, -9.57, -5.28, -8.6, -5.44, -9.57, -1, 0],       // A-801 front door
      [5.91, -9.57, 6.24, -8.6, 6.07, -9.57, 1, 0],           // A-807 front door
      [-5.58, 4.35, -5.28, 5.29, -5.44, 5.29, -1, 0],         // A-802 front door
      [5.91, 4.35, 6.24, 5.29, 6.07, 5.29, 1, 0],             // A-810 front door
      [8.8, 0.3, 9.08, 1.14, 8.93, 1.14, 1, 0],               // A-810.3
      [-5.21, 5.62, -4.24, 5.98, -4.24, 5.8, 0, 1],           // A-804 front door
      [-3.12, 5.62, -2.16, 5.98, -2.16, 5.8, 0, 1],           // A-806 studio front door
      [-2.1, 6.68, -1.8, 7.45, -1.95, 7.45, 1, 0],            // A-806 studio bathroom
      [4.18, 5.62, 5.14, 5.98, 5.14, 5.8, 0, 1],              // A-808 front door
      [8.2, 7.61, 8.47, 8.47, 8.33, 7.61, 1, 0],              // A-808 main bedroom
      [-7.99, 11.25, -7.09, 11.5, -7.99, 11.38, 0, 1],        // A-804 second bedroom
      [-3.71, -1.02, -2.66, -0.67, -2.66, -0.85, 0, -1],      // core
      [-3.7, 0.88, -2.69, 1.17, -3.7, 1.03, 0, -1],
      [2.86, -7.62, 3.2, -6.54, 3.03, -7.62, 1, 0],
      [1.15, -1.02, 2.25, -0.67, 2.25, -0.85, 0, -1],
    ],
  },
};
// what is left of the rectangle w once the rectangle c is taken out of it
const minus = (w, c) => {
  if (w[0] >= c[2] || w[2] <= c[0] || w[1] >= c[3] || w[3] <= c[1]) return [w];
  const out = [], z0 = Math.max(w[1], c[1]), z1 = Math.min(w[3], c[3]);
  if (w[1] < c[1]) out.push([w[0], w[1], w[2], c[1]]);
  if (w[3] > c[3]) out.push([w[0], c[3], w[2], w[3]]);
  if (w[0] < c[0]) out.push([w[0], z0, c[0], z1]);
  if (w[2] > c[2]) out.push([c[2], z0, w[2], z1]);
  return out.filter((r) => r[2] - r[0] > 0.02 && r[3] - r[1] > 0.02);
};
// The walls and doors of a floor with every doorway open. On the sheets a door shut, or its threshold, is a thin line
// across the opening; read as a wall it stopped a visitor between the corridor and the lifts. Only a line no thicker
// than a door leaf's drawing, lying across a door the architect drew, is taken out, and only over the width of that door.
function openDoors(P) {
  const fix = FIXES[P.id] || {};
  let walls = P.walls;
  for (const c of fix.clear || []) walls = walls.flatMap((w) => minus(w, c));
  // a lift's own sliding doors were read as a hinged door too: the lift is modelled with its doors, so that one goes
  const atLift = ([a, b, c, d]) => P.lifts.some(([x0, z0, x1, z1, side, from, to]) => {
    const cx = (a + c) / 2, cz = (b + d) / 2, along = side % 2 ? cz : cx, out = side === 1 ? cx - x1 : side === 3 ? x0 - cx : side === 2 ? cz - z1 : z0 - cz;
    return along > from - 0.1 && along < to + 0.1 && out > -0.3 && out < 0.6;
  });
  const doors = P.doors.filter((d) => !atLift(d));
  for (const [a, b, c, d, , , , dz] of doors) {
    const x0 = Math.min(a, c), x1 = Math.max(a, c), z0 = Math.min(b, d), z1 = Math.max(b, d);
    const gap = dz !== 0 ? [x0, z0 - 0.12, x1, z1 + 0.12] : [x0 - 0.12, z0, x1 + 0.12, z1];   // the opening, and a little to each side of the wall it is in
    walls = walls.flatMap((w) => {
      const thick = dz !== 0 ? w[3] - w[1] : w[2] - w[0], across = dz !== 0 ? Math.min(x1, w[2]) - Math.max(x0, w[0]) : Math.min(z1, w[3]) - Math.max(z0, w[1]);
      return thick <= 0.12 && across >= 0.5 ? minus(w, gap) : [w];
    });
  }
  // the corrected doors: each stands in for whatever was read near it
  const mine = fix.doors || [], mid = ([a, b, c, d]) => [(a + c) / 2, (b + d) / 2], near = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r;
  for (const [a, b, c, d] of mine) walls = walls.flatMap((w) => minus(w, [a + 0.01, b + 0.01, c - 0.01, d - 0.01]));
  const kept = doors.filter((d) => !(fix.drop || []).some((q) => near(mid(d), q, 0.2)) && !mine.some((m) => near(mid(d), mid(m), 0.5)));
  return { walls, doors: kept.concat(mine) };
}

// A flat plate with the given outline, lying at y = 0 and facing up. uv(x, z) gives its texture coordinates.
// one geometry out of many (all with the same attributes), so a whole tower of slabs is one draw
function mergeAll(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g)), out = new THREE.BufferGeometry();
  for (const name of Object.keys(parts[0].attributes)) {
    const size = parts[0].attributes[name].itemSize, arr = new Float32Array(parts.reduce((n, g) => n + g.attributes[name].array.length, 0));
    let o = 0; for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  for (const g of list) g.dispose();
  return out;
}
function plate(pts, uv, holes = []) {
  const s = new THREE.Shape();
  pts.forEach((p, i) => (i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])));
  s.closePath();
  for (const h of holes) {
    const hp = new THREE.Path();
    h.forEach((p, i) => (i ? hp.lineTo(p[0], -p[1]) : hp.moveTo(p[0], -p[1])));
    hp.closePath();
    s.holes.push(hp);
  }
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  if (uv) {
    const pos = g.attributes.position, a = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const [u, v] = uv(pos.getX(i), pos.getZ(i)); a.setXY(i, u, v); }
  }
  return g;
}

// The floor finishes at their true size, each a small picture that repeats, so they are as sharp underfoot as from above:
// [metres across, metres down, picture]. Sizes and colours are the schedule's; the grain and the mottling are drawn.
let finishes = null;
function floorFinishes() {
  if (finishes) return finishes;
  const px = SMALL ? 200 : 400;
  const make = (w, h, res, draw) => {
    const m = canvasTex(Math.round(w * px * res), Math.round(h * px * res), (g, cw, ch) => { g.setTransform(cw / w, 0, 0, (ch || h * px * res) / h, 0, 0); draw(g, w, h); });
    m.wrapS = m.wrapT = THREE.RepeatWrapping; m.anisotropy = 8; return { map: m, size: new THREE.Vector2(w, h) };
  };
  // boards laid in rows, each row set off from the last; a board that runs past the edge comes back in on the other side
  const boards = (seed, len, wide, n, rows, gap, tone, dark, light) => make(len * n, wide * rows, 1, (g, w, h) => {
    const r = rnd(seed); g.fillStyle = gap; g.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j++) { const off = r() * len; for (let i = 0; i < n; i++) {
      const x = i * len + off, z = j * wide, col = tone(r), marks = Array.from({ length: 46 }, () => [r() * len, r() * wide, 0.12 + r() * 0.9, 0.0012 + r() * 0.0035, r() < 0.62, 0.05 + r() * 0.13, (r() - 0.5) * 0.012]);
      for (const X of [x, x - w]) {
        if (X > w || X + len < 0) continue;
        g.save(); g.beginPath(); g.rect(X + 0.0014, z + 0.0014, len - 0.0028, wide - 0.0028); g.clip();
        g.fillStyle = col; g.fillRect(X, z, len, wide);
        for (const [a, b, l, t, d, o, bend] of marks) { g.strokeStyle = `rgba(${d ? dark : light},${o})`; g.lineWidth = t; g.beginPath(); g.moveTo(X + a, z + b); g.quadraticCurveTo(X + a + l / 2, z + b + bend, X + a + l, z + b); g.stroke(); }
        g.fillStyle = "rgba(255,255,255,.10)"; g.fillRect(X, z + 0.0014, len, 0.0016); g.restore();
      }
    } }
  });
  const tiles = (seed, side, n, res, joint, gap, tone, mottle) => make(side * n, side * n, res, (g, w) => {
    const r = rnd(seed); g.fillStyle = gap; g.fillRect(0, 0, w, w);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = i * side + joint / 2, z = j * side + joint / 2, s = side - joint;
      g.save(); g.beginPath(); g.rect(x, z, s, s); g.clip(); g.fillStyle = tone(r); g.fillRect(x, z, s, s);
      for (let k = 0; k < 26; k++) { const a = x + r() * s, b = z + r() * s, q = (0.08 + r() * 0.3) * side, f = g.createRadialGradient(a, b, 0, a, b, q), c = r() < 0.5 ? "70,42,28" : "255,244,230", o = mottle * r(); f.addColorStop(0, `rgba(${c},${o})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x, z, s, s); }
      for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(${r() < 0.6 ? "80,48,32" : "255,246,234"},${mottle * 1.6 * r()})`; g.fillRect(x + r() * s, z + r() * s, 0.003, 0.003); }
      g.fillStyle = "rgba(255,250,242,.16)"; g.fillRect(x, z, s, 0.003); g.fillRect(x, z, 0.003, s); g.fillStyle = "rgba(60,34,22,.14)"; g.fillRect(x, z + s - 0.003, s, 0.003); g.fillRect(x + s - 0.003, z, 0.003, s);
      g.restore();
    }
  });
  return (finishes = {
    plank: boards(41, 1.2, 0.195, 4, 16, "#6d614e", (r) => `hsl(${35 + r() * 5},${15 + r() * 5}%,${50.5 + r() * 4.5}%)`, "62,48,30", "244,232,208"),
    oak: boards(43, 2.2, 0.19, 2, 16, "#3f372d", (r) => `hsl(${28 + r() * 6},${11 + r() * 5}%,${39 + r() * 6}%)`, "40,30,20", "226,214,196"),
    bath: tiles(47, 0.6, 4, 0.5, 0.004, "#aea696", (r) => `hsl(38,${17 + r() * 4}%,${78.5 + r() * 3}%)`, 0.035),
    lobby: tiles(53, 0.8, 4, 0.5, 0.005, "#cfc3b1", (r) => `hsl(36,${30 + r() * 8}%,${84 + r() * 5}%)`, 0.05),
    salmon: tiles(59, 0.3, 8, 1, 0.006, "#94796a", (r) => `hsl(${21 + r() * 4},${33 + r() * 6}%,${61 + r() * 7}%)`, 0.09),
  });
}
// Lays the finishes on a floor whose map holds its shade; `kinds` says which goes where and `glass` is the glass wall's rectangle.
function floorFinish(m, kinds, glass, place) {
  const F = floorFinishes(), before = m.onBeforeCompile, key = m.customProgramCacheKey, xs = glass.map((p) => p[0]), zs = glass.map((p) => p[1]), names = Object.keys(F);
  const box = new THREE.Vector4(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  const pics = names.map((n) => ({ value: F[n].map })), wide = names.map((n) => ({ value: F[n].size.clone() })), rise = stack(m, ["plank", "oak", "bath", "lobbytile", "salmon"], pics, wide);
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r); sh.uniforms.fRise = rise;
    sh.uniforms.fKind = { value: kinds }; sh.uniforms.fGlass = { value: box };
    names.forEach((n, i) => { sh.uniforms["f_" + n] = pics[i]; sh.uniforms["s_" + n] = wide[i]; });
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray fRise; uniform sampler2D fKind; uniform vec4 fGlass; float fGloss = 1.0; vec2 fTilt;\n" + names.map((n) => `uniform sampler2D f_${n}; uniform vec2 s_${n};`).join("\n"))
      .replace("#include <map_fragment>", `#include <map_fragment>
{ vec2 q = jW.xz - jPlace.xy; q = vec2( q.x * jPlace.z - q.y * jPlace.w, q.x * jPlace.w + q.y * jPlace.z );
  vec2 dx = dFdx( q ), dy = dFdy( q ); vec3 k = texture2D( fKind, vMapUv ).rgb, c; vec2 fS; float fL;
  if ( q.x < fGlass.x || q.y < fGlass.y || q.x > fGlass.z || q.y > fGlass.w || ( k.r > 0.5 && k.b > 0.5 ) ) { c = textureGrad( f_salmon, q / s_salmon, dx / s_salmon, dy / s_salmon ).rgb; fGloss = 1.25; fS = s_salmon; fL = 4.0; }
  else if ( k.b > 0.5 ) { c = textureGrad( f_bath, q / s_bath, dx / s_bath, dy / s_bath ).rgb; fGloss = 0.6; fS = s_bath; fL = 2.0; }
  else if ( k.g > 0.5 ) { c = textureGrad( f_oak, q / s_oak, dx / s_oak, dy / s_oak ).rgb; fGloss = 0.95 - c.r * 0.5; fS = s_oak; fL = 1.0; }
  else if ( k.r > 0.5 ) { c = textureGrad( f_plank, q / s_plank, dx / s_plank, dy / s_plank ).rgb; fGloss = 1.05 - c.r * 0.5; fS = s_plank; fL = 0.0; }
  else { c = textureGrad( f_lobby, q / s_lobby, dx / s_lobby, dy / s_lobby ).rgb; fGloss = 0.55; fS = s_lobby; fL = 3.0; }
  diffuseColor.rgb *= c; fTilt = textureGrad( fRise, vec3( q / fS, fL ), dx / fS, dy / fS ).xy * 2.0 - 1.004; }`)
      .replace("#include <normal_fragment_maps>", "normal = normalize( normal + mat3( viewMatrix ) * ( fTilt.x * vec3( jPlace.z, 0.0, - jPlace.w ) + fTilt.y * vec3( jPlace.w, 0.0, jPlace.z ) ) );")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor *= fGloss;");
  };
  m.customProgramCacheKey = () => key.call(m) + "floor";
  return m;
}

// The three drawings of a floor: what is on the floor, what the cut goes through, and one highlight per home type.
function* planTextures(t, L) {
  const hw = t.w / 2, hd = t.d / 2;
  const sheet = (k, draw) => canvasTex(Math.round((t.w + 2 * PAD) * PX * k), Math.round((t.d + 2 * PAD) * PX * k), (g) => { frame(g, k); draw(g); });
  const frame = (g, k) => g.setTransform(PX * k, 0, 0, PX * k, (hw + PAD) * PX * k, (hd + PAD) * PX * k);
  const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
  const line = (g, a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  const fk = SMALL ? 0.75 : 1;
  // the soft shade that gathers where a wall or a piece of furniture meets a surface. Only the shade is drawn, not the shape.
  const shade = (g, k, reach, strength, rects) => {
    g.save();
    g.shadowColor = `rgba(44,26,14,${strength})`; g.shadowBlur = reach * PX * k; g.shadowOffsetX = 30000;
    g.translate(-30000 / (PX * k), 0);
    g.beginPath(); for (const [x0, z0, x1, z1] of rects) g.rect(x0, z0, x1 - x0, z1 - z0);
    g.fillStyle = "#000"; g.fill();
    g.restore();
  };
  const footprints = L.pieces.map(([, x, z, w, d]) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]);

  // The floor finishes of the homes are the interior designer's (100% detailed design, December 2026), drawn here from
  // the schedule's sizes and samples: wood-look ceramic planks 19.5 x 120 cm in living rooms and bedrooms, cream tiles
  // 60 x 60 cm in bathrooms, salmon tiles 30 x 30 cm on the balconies. Lobbies and corridors are not in that schedule:
  // their stone tiles are this site's own and indicative.
  const wet = wetRooms(L);
  // The sheet itself holds only the soft shade by the walls; the finishes are laid over it at their true size (floorFinish).
  const all = (g, c) => { g.fillStyle = c; g.fillRect(-hw - 1.5, -hd - 1.5, t.w + 3, t.d + 3); };
  const floor = sheet(fk * 0.6, (g) => {
    all(g, "#fff");
    shade(g, fk * 0.6, 0.55, 0.5, L.walls); shade(g, fk * 0.6, 0.16, 0.55, L.walls); shade(g, fk * 0.6, 0.3, 0.45, footprints);
    g.beginPath(); for (const pts of [grow(L.edge, 4), L.glass]) { pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
    g.fillStyle = "#fff"; g.fill("evenodd");   // the balconies are open to the sky
  });
  yield;
  // which finish lies where: red the homes' planks, green the oak of the "Organic" homes, blue the bathrooms, black the lobbies, and red with blue what lies outside the glass
  const kinds = sheet(fk * 0.6, (g) => {
    all(g, "#000");
    for (const u of L.units) { path(g, u.poly); g.fillStyle = g.strokeStyle = /^(1br|duplex|penthouse)$/.test(u.type) ? "#0f0" : "#f00"; g.fill(); }
    g.fillStyle = "#00f"; for (const [a, b, c, d] of wet.runs) g.fillRect(a - 0.07, b - 0.07, c - a + 0.14, d - b + 0.14);
    if (L.glass.length > 4) { g.beginPath(); g.rect(-hw - 1.5, -hd - 1.5, t.w + 3, t.d + 3); L.glass.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = "#f0f"; g.fill("evenodd"); }
  });
  yield; kinds.colorSpace = THREE.NoColorSpace;
  // the architect's own drawing of the furniture and fittings lies over the floor as a sheet of its own, so it can be
  // taken away when a visitor walks the floor among the furniture itself
  const lines = sheet(fk, (g) => {
    path(g, L.glass); g.clip();
    g.globalAlpha = 0.6; for (const u of L.units) { path(g, u.poly); g.fillStyle = TINT[u.type]; g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = "rgba(74,42,22,.3)"; g.lineWidth = 0.06;
    for (const u of L.units) { path(g, u.poly); g.stroke(); }
  });
  const img = new Image();
  img.onload = () => { const g = lines.image.getContext("2d"); frame(g, fk); g.drawImage(img, ...(L.img || [-hw, -hd, t.w, t.d])); if (L.coreBox) { const [a, b, c, d] = L.coreBox; g.clearRect(a + 0.1, b + 0.1, c - a - 0.2, d - b - 0.2); } lines.needsUpdate = true; };
  img.src = L.furn; yield;

  const wall = sheet(0.75, (g) => {
    g.fillStyle = POCHE;
    for (const [x0, z0, x1, z1] of L.walls) g.fillRect(x0, z0, x1 - x0, z1 - z0);
    g.strokeStyle = "#31454f"; g.lineWidth = 0.2; path(g, L.glass); g.stroke();                              // the glass wall behind the balconies
  });

  yield;
  // the ceiling, seen when walking: painted pure white as scheduled, and in the studios the textured grey-beige paint of
  // their schedule. The shade along the walls and the small lights set into it are this site's own (indicative).
  const ceil = sheet(0.6, (g) => {
    path(g, grow(L.edge, 4)); g.clip();
    g.fillStyle = "#ebe6dc"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);
    for (const u of L.units) if (u.type === "studio") {
      const r = rnd(t.seed * 7 + 3);
      g.save(); path(g, u.poly); g.clip();
      g.fillStyle = "#c9c0b6"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);
      for (let i = 0; i < 900; i++) {
        const x = -hw + r() * t.w, z = -hd + r() * t.d, rad = 0.3 + r() * 0.9, gl = g.createRadialGradient(x, z, 0, x, z, rad), ink = i % 2 ? "236,228,218" : "150,140,130";
        gl.addColorStop(0, `rgba(${ink},${0.05 + r() * 0.07})`); gl.addColorStop(1, `rgba(${ink},0)`); g.fillStyle = gl; g.fillRect(x - rad, z - rad, rad * 2, rad * 2);
      }
      g.restore();
    }
    shade(g, 0.6, 0.7, 0.4, L.walls);
    const free = (x, z) => inPoly(L.glass, x, z) && !L.walls.some(([x0, z0, x1, z1]) => x > x0 - 0.45 && x < x1 + 0.45 && z > z0 - 0.45 && z < z1 + 0.45);
    for (let x = -hw + 0.9; x < hw; x += 1.7) for (let z = -hd + 0.9; z < hd; z += 1.7) {
      if (!free(x, z)) continue;
      const gl = g.createRadialGradient(x, z, 0, x, z, 0.55);
      gl.addColorStop(0, "rgba(255,246,228,.95)"); gl.addColorStop(0.3, "rgba(255,240,214,.4)"); gl.addColorStop(1, "rgba(255,240,214,0)");
      g.fillStyle = gl; g.fillRect(x - 0.55, z - 0.55, 1.1, 1.1);
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, z, 0.055, 0, 6.3); g.fill();
      g.strokeStyle = "rgba(120,100,80,.55)"; g.lineWidth = 0.014; g.beginPath(); g.arc(x, z, 0.068, 0, 6.3); g.stroke();
    }
  });

  yield;
  const pick = {};
  for (const type of new Set(L.units.map((u) => u.type))) pick[type] = sheet(0.4, (g) => {
    path(g, L.edge); g.clip();
    for (const u of L.units) if (u.type === type) {
      path(g, u.poly); g.fillStyle = "rgba(240,150,70,.6)"; g.fill(); if (u.outer) path(g, u.outer);
      g.strokeStyle = "#ffe0b4"; g.lineWidth = 0.2; g.stroke();
    }
  });
  const uv = (x, z) => [(x + hw + PAD) / (t.w + 2 * PAD), 1 - (z + hd + PAD) / (t.d + 2 * PAD)];
  return { floor, kinds, lines, wall, pick, ceil, uv };
}

// Daylight glass for the tower walls: panes, a few drawn curtains, a dark band at each floor.
function glassTex(t) {
  const bw = 24, fh = 48, W = t.bays * bw, H = t.floors * fh, r = rnd(t.seed);
  return canvasTex(W, H, (g) => {
    for (let f = 0; f < t.floors; f++) {
      const y = H - (f + 1) * fh;
      for (let b = 0; b < t.bays; b++) {
        const k = r();
        g.fillStyle = k < 0.07 ? "#e9e4dc" : k < 0.14 ? "#cdbda9" : k < 0.3 ? "#9db2bd" : k < 0.68 ? "#7c95a3" : "#657f8e";   // a few drawn curtains, in the white and beige sheers scheduled for the bedrooms
        g.fillRect(b * bw, y, bw, fh);
      }
      g.fillStyle = "#5a3524"; g.fillRect(0, y + fh - 7, W, 7);
    }
    g.fillStyle = "#4a2d20";
    for (let b = 0; b < t.bays; b++) g.fillRect(b * bw, 0, 2, H);
  });
}

// The balustrade as the architect draws it (FD-519, details 4, 5, 6 and 8): 790 mm wide panels of 5-8 mm CNC-cut metal sheet,
// 1600 mm tall, between a 50 mm steel tube at the top (the handrail, 1.10 m above the floor) and one at the foot, 0.60 m below
// the floor, so the sheet also covers the slab's edge. The panels hang about 70 mm outside the slab on gusset plates, with a
// 50 x 25 mm post between each two. The cut pattern is the sheet's own: media/panel790.png is detail 8 traced from its
// vectors (plans/work/panel/seg519.py), white where there is metal, the 50 x 384 mm gusset slot at the foot included.
const RAIL = { top: 1.1, foot: -0.6, tube: 0.05, tubeW: 0.075, panel: 0.79, out: 0.07, post: [0.05, 0.025], color: "#9a6c42",
  tall: { foot: -1.4, panel: 1 } };   // the level above the technical floor: 2500 mm panels, 1 m wide, the same height above the floor (FD-521)
const SOLID_U = 0.322, SOLID_V = 0.508;   // an uncut spot of media/panel2500.png, 0.1 m of metal all round it
const around = (ring) => ring.reduce((l, p, i) => { const q = ring[(i + 1) % ring.length]; return l + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
// The line a crown stands on (crown.js, off the roof plans): four straight sides and four round corners, as points about `step`
// metres apart, each { x, z, nx, nz (the way in, square to the screen), s (metres along) }. The corners are rounder than the
// crown leans in, so the screen never crosses itself however high it rises.
function crownLine(foot, step) {
  const n = foot.length, out = []; let area = 0, s = 0;
  foot.forEach((p, i) => { const q = foot[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
  const w = Math.sign(area), C = foot.map(([x, z, r], i) => {
    const p = foot[(i + n - 1) % n], q = foot[(i + 1) % n], la = Math.hypot(x - p[0], z - p[1]), lb = Math.hypot(q[0] - x, q[1] - z);
    const a = [(x - p[0]) / la, (z - p[1]) / la], b = [(q[0] - x) / lb, (q[1] - z) / lb], turn = Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1)), t = r * Math.tan(turn / 2);
    return { r, turn, a0: Math.atan2(a[1], a[0]), from: [x - a[0] * t, z - a[1] * t], to: [x + b[0] * t, z + b[1] * t], dir: b };
  });
  const put = (x, z, a) => { const l = out[out.length - 1]; if (l) s += Math.hypot(x - l.x, z - l.z); out.push({ x, z, nx: -Math.sin(a) * w, nz: Math.cos(a) * w, s }); };
  C.forEach((c, i) => {
    const m = Math.max(4, Math.ceil((c.r * c.turn) / step)), nx = -Math.sin(c.a0) * w, nz = Math.cos(c.a0) * w, ox = c.from[0] + nx * c.r, oz = c.from[1] + nz * c.r;
    for (let k = 0; k < m; k++) { const a = c.a0 + (w * c.turn * k) / m; put(ox + Math.sin(a) * w * c.r, oz - Math.cos(a) * w * c.r, a); }
    const d = C[(i + 1) % n], L = Math.hypot(d.from[0] - c.to[0], d.from[1] - c.to[1]), j = Math.max(1, Math.round(L / step)), a = Math.atan2(c.dir[1], c.dir[0]);
    for (let k = 0; k < j; k++) put(c.to[0] + (c.dir[0] * L * k) / j, c.to[1] + (c.dir[1] * L * k) / j, a);
  });
  out.long = s + Math.hypot(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z);
  return out;
}
function railTex(small, name = "panel790") {
  const t = new THREE.TextureLoader().load(`media/${name}${small ? "-small" : ""}.png`);
  t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
// points every `step` metres along a ring (the panel joints), with the direction of the ring there
function along(ring, n) {
  const L = around(ring), out = []; let i = 0, acc = 0;
  for (let k = 0; k < n; k++) {
    const want = (k * L) / n;
    for (;;) { const a = ring[i % ring.length], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + l >= want || i > ring.length * 2) { const u = l ? (want - acc) / l : 0; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0])]); break; }
      acc += l; i++; }
  }
  return out;
}
// A steel tube all the way round the floor along the panels: the handrail at the top, and the one at the foot.
function barGeo(edge, y0, y1, w = RAIL.tubeW) {
  const a = grow(edge, w / 2), b = grow(edge, -w / 2), n = a.length, pos = [], idx = [], uv = [];   // uv: across each face, so its edges can be softened
  const strip = (A, ya, B, yb) => {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) { const p = A[i % n], q = B[i % n]; pos.push(p[0], ya, p[1], q[0], yb, q[1]); uv.push(0.5, 0, 0.5, 1); }
    for (let i = 0; i < n; i++) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  };
  strip(a, y0, a, y1); strip(a, y1, b, y1); strip(b, y1, b, y0); strip(b, y0, a, y0);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A tree as one shape: a trunk, and a crown of rounded clumps of leaf, each a little uneven. Its colours are in the shape
// itself: bark below, and leaf that is darker underneath than on top. About three and a half units tall.
// Sprays of leaves for the trees, drawn here: three different sprays, and one plain square for the bark and the heart of
// the crown. The colour comes from each tree's own shading; this only gives the leaves their outline.
function leafTex() {
  const t = canvasTex(256, 256, (g) => {
    const r = rnd(5);
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = "#fff"; g.fillRect(128, 128, 128, 128);
    for (const [ox, oy] of [[0, 0], [128, 0], [0, 128]]) {
      for (let i = 0; i < 46; i++) {
        const a = r() * 6.28, d = Math.sqrt(r()) * 44, x = ox + 64 + Math.cos(a) * d, y = oy + 64 + Math.sin(a) * d, len = 15 + r() * 13, v = 200 + Math.floor(r() * 55);
        g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 1.6);
        g.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        g.beginPath(); g.moveTo(-len / 2, 0); g.quadraticCurveTo(0, -len * 0.34, len / 2, 0); g.quadraticCurveTo(0, len * 0.34, -len / 2, 0); g.fill();
        g.strokeStyle = "rgba(120,120,120,.6)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke();
        g.restore();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}
// A soft sky for the glass to reflect.
function skyTex(night, size) {   // size: a quarter of it is the size of the room's own reflections, so materials are prepared once for both
  const t = canvasTex(size, size / 2, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    (night ? [[0, "#070c1c"], [0.46, "#18213c"], [0.5, "#2b2f47"], [0.56, "#15100d"], [1, "#0a0706"]] : [[0, "#9fc0e4"], [0.46, "#e8eef2"], [0.5, "#f6e7d2"], [0.56, "#8a6b55"], [1, "#4a3428"]]).forEach(([k, c]) => gr.addColorStop(k, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

function labelTex(text) {
  return canvasTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '500 50px Jost, "IBM Plex Sans Arabic", sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    const tw = Math.min(w - 40, g.measureText(text).width + 56), x0 = (w - tw) / 2, r = 44;
    g.fillStyle = "rgba(20,11,8,.82)";
    g.beginPath(); g.moveTo(x0 + r, 20); g.arcTo(x0 + tw, 20, x0 + tw, 108, r); g.arcTo(x0 + tw, 108, x0, 108, r); g.arcTo(x0, 108, x0, 20, r); g.arcTo(x0, 20, x0 + tw, 20, r); g.closePath(); g.fill();
    g.fillStyle = "#ffe2bd"; g.fillText(text, w / 2, 66, w - 70);
  });
}

export function createSection(canvas, shade) {
  if (Math.min(window.innerWidth, window.innerHeight) >= 820) softSun();   // before any material is prepared; a phone keeps the plainer shadows
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  const small = Math.min(window.innerWidth, window.innerHeight) < 820;        // phones: a lighter picture
  finishInit(renderer, small);
  const fullRatio = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
  renderer.setPixelRatio(fullRatio);
  renderer.debug.checkShaderErrors = false;   // asking for errors makes the page wait for every material
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 3000);
  const sky = skyTex(false, small ? 512 : 1024), skyNight = skyTex(true, small ? 512 : 1024);
  scene.environment = sky; let skyReal = null;   // the real sky of the drone photograph, once that is here
  // Day and night. After dark the sun becomes a low moon, the homes are lit from inside, whatever gives off light is
  // turned up, and the photograph of the surroundings is darkened with a scatter of lights. An imitation, not a record.
  const C = (hex) => new THREE.Color(hex);
  const sunDay = C("#fff1dc"), sunNight = C("#9db6ea"), skyDay = C("#fff3e2"), skyNightOut = C("#33436f"), skyNightIn = C("#ffcf9c"), lampDay = C("#ffe9cf"), lampNight = C("#ffc78a"), sunDusk = C("#ff9a55"), hemiDusk = C("#e6b79e"), ceilDay = C("#ffffff"), ceilNight = C("#a98a68"), mixC = C("#000"), mixD = C("#000"), skyIn = C("#f4f6fa");   // skyIn: daylight in a room is whiter than the sun outside
  const glows = [];   // [material, strength by day, strength by night]
  const glowing = (m, k = 2.6) => { if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0) glows.push([m, m.emissiveIntensity, m.emissiveIntensity * (m.emissiveMap === tvPicture() ? 0.75 : k)]); return m; };   // a TV does not grow brighter after dark
  let nightK = 0, roomNight = 0;
  // inside a home, what shines reflects the room itself and the city beyond its glass: a picture of the surroundings
  // taken from where the visitor stands, and taken again when they pause somewhere new. It is drawn one side a frame,
  // so walking never stutters.
  const roomRT = new THREE.WebGLCubeRenderTarget(small ? 128 : 256, { type: THREE.HalfFloatType }), room = new THREE.CubeCamera(0.1, 2600, roomRT), roomAt = new THREE.Vector3(1e9, 0, 0), lastEye = new THREE.Vector3();
  let roomSide = -1, roomReady = false;
  // what the fronts round the court mirror: the same kind of picture, taken once from the middle of the plaza (and again after dark)
  const yardRT = new THREE.WebGLCubeRenderTarget(small ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), yardCam = new THREE.CubeCamera(0.3, 2600, yardRT);
  let yardSide = -1, yardNight = -1;
  const hemi = new THREE.HemisphereLight("#fff3e2", "#6b4a3a", 0.3);   // kept low, so the sun and its shadows shape the model
  scene.add(hemi);
  const groundOut = new THREE.Color("#6b4a3a"), groundIn = new THREE.Color("#d3c8bb");
  const sun = new THREE.DirectionalLight("#fff1dc", 3.0); sun.position.set(190, 235, 95); sun.target.position.set(0, 40, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 125, bottom: -115, near: 20, far: 640 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
  scene.add(sun, sun.target);
  // Over the whole site the sun stands high. For a visitor inside a floor it is lower, so it reaches in through the
  // glass, and its shadows are drawn finely for that one floor.
  // The day starts with a morning sun in the east, on the side of the pool, the garden and the courts, so the towers throw their
  // shade away from them; as evening comes it crosses over to the west, where the glow of the sunset is.
  const sunWay = new THREE.Vector3(), sunLine = new THREE.Vector3();
  const sunFrom = (high, east) => sunWay.set(lerp(-204, 190, east), high + 60 * Math.sin(Math.PI * east), lerp(84, 95, east));
  let sunFor = "";
  function aimSun(place, x, y, z) {
    const east = 1 - smooth(clamp((nightK - 0.08) / 0.42)), key = place + "|" + Math.round(east * 40);
    if (sunFor === key) return;
    sunFor = key;
    const sc = sun.shadow.camera;
    if (place === "deck" || place === "plaza") {   // the whole deck, or the plaza, with the towers' shadows across it
      sun.position.copy(sunFrom(220, east)); if (place === "plaza") sun.position.x += x;
      sun.target.position.set(x, y, z);
      Object.assign(sc, { left: -50, right: 50, top: 46, bottom: -46, near: 20, far: 640 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.12;
    } else if (!place) {
      sun.position.copy(sunFrom(235, east)); sun.target.position.set(0, 40, 0);
      Object.assign(sc, { left: -105, right: 105, top: 125, bottom: -115, near: 20, far: 640 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
    } else {
      sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(sunFrom(128, east).normalize(), 58);
      Object.assign(sc, { left: -28, right: 28, top: 28, bottom: -28, near: 18, far: 98 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = small ? 0.05 : 0.025;
    }
    sun.shadow.radius = spreadOf(sc); sc.updateProjectionMatrix();
  }
  const fill = new THREE.DirectionalLight("#9fb0e0", 0.22); fill.position.set(-180, 120, -140); scene.add(fill);
  const lit = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const clipped = (o) => glowing(new THREE.MeshStandardMaterial({ clippingPlanes: [cut], clipShadows: true, envMapIntensity: 0.2, ...o }));

  const treeCut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);     // keeps what is below the cut
  const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);    // keeps what is above it (the ghost of the rest)
  const dummy = new THREE.Object3D();

  // drafting table: a faint grid, the plot, and the plane that does the cutting
  const grid = new THREE.GridHelper(640, 64, "#dda283", "#dda283");
  grid.material.transparent = true; grid.material.opacity = 0.1; grid.material.depthWrite = false;
  scene.add(grid);
  const [SX, SZ, SW, SD] = ((x, z) => [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...z) + Math.max(...z)) / 2, Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)])(PLOT.map((p) => p[0]), PLOT.map((p) => p[1]));   // the plot: its middle and size
  const rectLoop = (w, d, y, opacity) => {
    const p = [-w / 2, y, -d / 2, w / 2, y, -d / 2, w / 2, y, d / 2, -w / 2, y, d / 2];
    return new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity }));
  };
  const plotLoop = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(grow(PLOT, 1).flatMap(([x, z]) => [x, 0.12, z]), 3)), new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.55 }));
  scene.add(plotLoop);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.04; ground.receiveShadow = true; ground.renderOrder = -18;
  scene.add(ground);
  const sheet = new THREE.Group();
  const sheetFill = new THREE.Mesh(new THREE.PlaneGeometry(SW + 30, SD + 30), new THREE.MeshBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false }));
  sheetFill.rotation.x = -Math.PI / 2;
  sheet.add(sheetFill, rectLoop(SW + 30, SD + 30, 0, 0.6));
  sheet.position.set(SX, 0, SZ); scene.add(sheet);

  // ---- The real surroundings ------------------------------------------------
  // The drone's place is set so that the excavated plot in the photograph lies under the plot line of the drawings.
  // A 360-degree drone photograph taken at the plot, 81 m above the ground. Below the horizon it is laid
  // onto the ground as seen from where the drone was, so the view changes correctly with the height of the
  // floor; above the horizon it is a dome. Used in the home finder only. See PANO for where the drone was.
  const PANO = { origin: new THREE.Vector3(-33.9, 85.3, 20.06), yaw: 65.5, far: 2600 };
  const cityU = { map: { value: null }, origin: { value: PANO.origin }, yaw: { value: PANO.yaw / 360 }, reach: { value: PANO.far }, k: { value: 0 }, night: { value: 0 }, near: { value: null }, mid: { value: null }, area: { value: 0 }, gritty: { value: grit() } };
  const cityVert = "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  const cityLook = `
    uniform sampler2D map, near, mid, gritty; uniform float yaw, k, reach, night, area; uniform vec3 origin; varying vec3 vW;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 grade(vec3 c, float u, float v, vec3 d) {
      vec3 g = pow(c, vec3(0.4545));                                     // graded as the eye sees it: a little contrast and warmth, to sit with the model
      g = mix(g, g * g * (3.0 - 2.0 * g), 0.22) * vec3(1.04, 1.0, 0.95);
      if (night > 0.0) {
        // after dark: the same photograph, darkened and cooled, with a paler band at the horizon, a scatter of
        // lamps on the land (more of them far off) and a few stars. The lamps and stars are invented.
        float l = dot(g, vec3(0.3, 0.59, 0.11));
        vec3 n = vec3(0.085, 0.12, 0.23) * (0.22 + 1.1 * l) + vec3(0.05, 0.045, 0.06) * exp(-abs(v - 0.5) * 26.0);
        vec2 cell = vec2(u * 2600.0, v * 1300.0), id = floor(cell);
        float r = length(fract(cell) - 0.5 - (vec2(hash(id + 3.0), hash(id + 5.0)) - 0.5) * 0.6);   // each lamp sits anywhere in its patch, so they never line up
        float away = smoothstep(0.2, 0.49, v) * (1.0 - smoothstep(0.494, 0.499, v));
        n += vec3(1.0, 0.7, 0.36) * smoothstep(0.2, 0.04, r) * step(1.0 - 0.016 * away * away, hash(id)) * (0.35 + 0.65 * hash(id + 9.0));
        n += vec3(0.8, 0.86, 1.0) * smoothstep(0.18, 0.03, r) * step(0.9985, hash(id * 1.3 + 4.0)) * smoothstep(0.54, 0.66, v) * 0.75;
        g = mix(g, n, night);
        float dusk = 4.0 * night * (1.0 - night), west = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), vec2(-0.927, 0.375));   // the glow of the evening, strongest where the sun goes down
        g = g * mix(vec3(1.0), vec3(1.08, 0.9, 0.82), dusk) + vec3(0.62, 0.25, 0.06) * dusk * (0.22 + 0.78 * west * west) * exp(-abs(v - 0.5) * (v > 0.5 ? 11.0 : 34.0));
      }
      return pow(g, vec3(2.2));
    }
    vec2 where(vec3 d) { return vec2(fract(atan(d.x, -d.z) / 6.2831853 - yaw + 0.5), 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265); }
    vec3 pano(vec3 d) { vec2 q = where(d); return grade(texture2D(map, q).rgb, q.x, q.y, d); }`;
  const cityMat = (main) => new THREE.ShaderMaterial({ uniforms: cityU, vertexShader: cityVert, fragmentShader: cityLook + main, transparent: true, depthWrite: false, toneMapped: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), cityMat("void main(){ gl_FragColor = vec4(pano(normalize(vW - cameraPosition)), k);\n#include <colorspace_fragment>\n}"));
  dome.material.side = THREE.BackSide; dome.renderOrder = -20; dome.frustumCulled = false; dome.visible = false;
  const land = new THREE.Mesh(new THREE.CircleGeometry(PANO.far, 72), cityMat(`void main(){
    vec3 d = normalize(vW - origin); vec2 q = where(d); vec3 c = texture2D(map, q).rgb;
    if (area > 0.0) {   // the true ground plan of the neighbourhood (area.js), cleared of the leaning shapes of a photograph taken from one point
      vec3 m = texture2D(mid, vec2(0.5 + vW.x / 2500.0, 0.5 - vW.z / 2500.0)).rgb, n = texture2D(near, vec2(0.5 + vW.x / 600.0, 0.5 - vW.z / 600.0)).rgb;
      m = mix(n, m, smoothstep(0.86, 0.985, max(abs(vW.x), abs(vW.z)) / 300.0));
      c = mix(c, m, area * (1.0 - smoothstep(0.8, 0.985, length(vW.xz) / 1250.0)));
    }
    float close = 1.0 - smoothstep(30.0, 260.0, distance(cameraPosition, vW));
    if (close > 0.0) {   // seen from near by the pictures are too coarse: grit, tufts and tracks finer than they hold are worked out here
      vec4 s4 = texture2D(gritty, vW.xz / 47.0); float n = dot(s4, vec4(0.3, 0.3, 0.2, 0.2)) * 0.6 + 0.4 * texture2D(gritty, vW.zx / 7.3).b, green = smoothstep(0.0, 0.05, c.g - c.r);
      c *= mix(1.0, 0.62 + 0.76 * n, close * mix(0.75, 1.0, green)); c += close * 0.05 * smoothstep(0.62, 0.8, s4.a) * mix(vec3(1.0, 0.72, 0.5), vec3(0.45, 0.6, 0.2), green) * c.g * 4.0;
    }
    c = grade(c, q.x, q.y, d);
    c = mix(c, pano(normalize(vW - cameraPosition)), smoothstep(reach * 0.4, reach, distance(vW.xz, origin.xz)));   // melts into the dome towards the horizon
    gl_FragColor = vec4(c, k);
    #include <colorspace_fragment>
  }`));
  land.rotation.x = -Math.PI / 2; land.position.set(PANO.origin.x, 0.01, PANO.origin.z); land.renderOrder = -19; land.visible = false;
  scene.add(dome, land);
  // The neighbourhood itself, fetched once the photograph is there: its ground, buildings, trees and water. Should it fail, the photograph stays.
  let area = null, water = null, areaK = 0;
  function prepareArea() {
    const tex = (f) => new THREE.TextureLoader().loadAsync(f).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); return t; });
    Promise.all([import("./area.js?v=3"), tex("media/area-near.jpg"), tex("media/area-mid.jpg")]).then(([m, near, mid]) => {
      cityU.near.value = near; cityU.mid.value = mid; renderer.initTexture(near); renderer.initTexture(mid);
      const made = m.buildArea({ small, anisotropy: small ? 2 : 8, Herd, growTree, treeMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.2, map: treeMat.map, alphaTest: 0.42, side: THREE.DoubleSide }) });
      water = new THREE.Mesh(made.lake, cityMat("void main(){ vec3 e = normalize(vW - cameraPosition); float f = 0.06 + 0.94 * pow(1.0 - clamp(-e.y, 0.0, 1.0), 4.0); vec3 s = pano(normalize(vec3(e.x + 0.004 * sin(vW.x * 0.7 + vW.z * 0.4), max(0.03, -e.y), e.z))); gl_FragColor = vec4(mix(vec3(0.045, 0.062, 0.05) * mix(1.0, 0.12, night), s * mix(1.0, 0.45, night), f * 0.85), k * area);\n#include <colorspace_fragment>\n}"));
      water.material.side = THREE.DoubleSide; water.renderOrder = -18; water.frustumCulled = false; water.visible = false; made.group.visible = false;
      scene.add(water, made.group); area = made;
    }).catch(() => {});
  }

  // ---- The realistic rooms (real360.js) -----------------------------------------
  // a sphere round the spot, painted inside with its 360 picture and drawn over the model, lined up with it, and a
  // ring on the floor at each spot of the home. The ball is drawn last and ignores depth; the rings keep it, so walls
  // and furniture of the model hide them just as the picture's own walls would.
  const realG = new THREE.Group();
  const realBall = new THREE.Mesh(new THREE.SphereGeometry(3, 96, 48).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  realBall.renderOrder = 30; realBall.frustumCulled = false; realBall.visible = false;
  // After dark the same picture is graded to match: the view beyond the glass goes to night, the room to lamplight. Which
  // is which comes from the model: how far away things are, all round the spot, with glass and curtains left out.
  const realNight = { value: 0 }, realOpen = { value: 0 }, realLit = { value: 0 }, realLight = { value: null }, realTime = { value: 0 }, realAlive = { value: 0 }, outRT = new THREE.WebGLCubeRenderTarget(small ? 512 : 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), outCam = new THREE.CubeCamera(0.1, 2600, outRT);
  const outMat = new THREE.ShaderMaterial({ uniforms: { pane: { value: 0 } }, clipping: true, side: THREE.DoubleSide,
    vertexShader: "#include <common>\n#include <clipping_planes_pars_vertex>\nvarying vec3 vFar;\nvoid main(){\n#ifdef USE_INSTANCING\n vec4 q = instanceMatrix * vec4(position, 1.0);\n#else\n vec4 q = vec4(position, 1.0);\n#endif\n vec4 mvPosition = modelViewMatrix * q; vFar = mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;\n#include <clipping_planes_vertex>\n}",
    fragmentShader: "#include <clipping_planes_pars_fragment>\nuniform float pane; varying vec3 vFar;\nvoid main(){\n#include <clipping_planes_fragment>\n gl_FragColor = vec4(vec3(pane == 3.0 ? min(1.0, length(vFar) / 60.0) : pane == 1.0 ? 1.0 : pane == 2.0 ? 0.0 : smoothstep(13.0, 17.0, length(vFar))), 1.0); }" });
  let outFor = "";
  function lookOut(spot, y, plane, skip, pane) {   // skip: the balustrades, too fine for this; they go with the view. pane: the glass itself, which decides for a window left open
    if (outFor === spot.id) return;
    outFor = spot.id;
    const hidden = [], auto = renderer.shadowMap.autoUpdate, a = renderer.getClearAlpha(), c = renderer.getClearColor(new THREE.Color());
    scene.traverseVisible((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (o === realG || skip.includes(o) || (m && (!o.isMesh || o.userData.unseen || m.depthWrite === false || m.colorWrite === false))) { o.visible = false; hidden.push(o); } });
    outMat.clippingPlanes = plane ? [plane] : null; scene.overrideMaterial = outMat; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0xffffff, 1);
    pane.visible = !!spot.open; outMat.uniforms.pane.value = spot.open ? 2 : 0;
    outCam.position.set(spot.pos[0], y, spot.pos[1]); outCam.updateMatrixWorld(); outCam.update(renderer, scene);
    pane.visible = false;
    renderer.setClearColor(c, a); renderer.shadowMap.autoUpdate = auto; scene.overrideMaterial = null;
    for (const o of hidden) o.visible = true;
  }
  // Depth: a picture alone is flat, and stands right from its own spot only. So it is measured in the model how far away everything
  // is all round the spot (one side of the cube a frame), and the picture is drawn at those distances: a visitor can step
  // about in it, near things pass before far ones, and walking off it lies on the model as it fades. For the homes; the garden's
  // pictures still show an earlier deck, so there the model's distances would not fit them.
  const realFar = new THREE.WebGLCubeRenderTarget(small ? 512 : 1024, { type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), farCam = new THREE.CubeCamera(0.05, 200, realFar);
  const realDeep = { value: 0 }, realOff = { value: new THREE.Vector3() }, realUv = { value: new THREE.Vector4() }, STEP = 0.3;   // STEP: metres one may go from the spot before the picture gives way
  let farSpot = null, farSide = 6, widen = null, sway = 0, swayWas = 0;
  const deepOn = (spot) => !!spot && farSpot === spot && farSide === 6, covered3 = () => !noMotion && !small && realK === 1 && !!realAt && !realAt.out && deepOn(realAt);
  function measureFar(spot, y, plane) {
    if (farSpot !== spot) { farSpot = spot; farSide = 0; farCam.position.set(spot.pos[0], y, spot.pos[1]); if (farCam.coordinateSystem !== renderer.coordinateSystem) { farCam.coordinateSystem = renderer.coordinateSystem; farCam.updateCoordinateSystem(); } farCam.updateMatrixWorld(); }
    if (farSide > 5) return;
    const hidden = [], auto = renderer.shadowMap.autoUpdate, a = renderer.getClearAlpha(), c = renderer.getClearColor(new THREE.Color());
    scene.traverseVisible((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (o === realG || (m && (!o.isMesh || o.userData.unseen || (m.depthWrite === false && !o.userData.cloth) || m.colorWrite === false))) hidden.push(o); }); for (const o of hidden) o.visible = false;
    outMat.clippingPlanes = plane ? [plane] : null; outMat.uniforms.pane.value = 3; scene.overrideMaterial = outMat; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0xffffff, 1);
    widen ||= buildWiden(renderer, small ? 512 : 1024, small ? 5 : 10); renderer.setRenderTarget(widen.first); renderer.render(scene, farCam.children[farSide]);
    scene.overrideMaterial = null; widen.to(realFar, farSide++); renderer.setClearColor(c, a); renderer.shadowMap.autoUpdate = auto; for (const o of hidden) o.visible = true;
  }
  // outdoors and from above: how much light each part of a picture has at dusk (the lower half of its light picture) and at night (the upper), next to midday
  const timeOfDay = `vec2 q = vec2(vMapUv.x, vMapUv.y * 0.496 + 0.002);
        vec3 d = pow(texture2D(realLight, q).rgb, vec3(2.2)) * 6.0, n = pow(texture2D(realLight, q + vec2(0.0, 0.5)).rgb, vec3(2.2)) * 6.0;
        vec3 k = realNight < 0.5 ? mix(vec3(1.0), d, realNight * 2.0) : mix(d, n, realNight * 2.0 - 1.0);
        diffuseColor.rgb = max(vec3(0.0), (diffuseColor.rgb + 0.004) * k - 0.004);`;
  realBall.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { realNight, realOpen, realLit, realLight, realTime, realAlive, realOut: { value: outRT.texture }, realFar: { value: realFar.texture }, realDeep, realOff, realUv });
    sh.vertexShader = "varying vec3 vDir;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vDir = (modelMatrix * vec4(position, 0.0)).xyz;");
    sh.fragmentShader = "uniform float realNight, realOpen, realLit, realTime, realAlive; uniform samplerCube realOut, realFar; uniform sampler2D realLight; varying vec3 vDir; uniform float realDeep; uniform vec3 realOff; uniform vec4 realUv;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      vec3 rDir = vDir; vec2 gx = dFdx(vMapUv), gy = dFdy(vMapUv);
      if (realDeep > 0.0) {   // off the spot: the line of sight is followed until it meets the room as measured, and the picture is read there
        vec3 r = normalize(vDir - realOff), p = realOff + r * 60.0; float t = 0.12, was = 0.0; bool front = true;
        for (int i = 0; i < 34; i++) {
          vec3 q = realOff + r * t; bool past = length(q) > textureLod(realFar, q, 0.0).r * 60.0;
          if (past && front) {
            float a = was, b = t; for (int j = 0; j < 6; j++) { float m = 0.5 * (a + b); vec3 k = realOff + r * m; if (length(k) > textureLod(realFar, k, 0.0).r * 60.0) b = m; else a = m; }
            vec3 k = realOff + r * b; p = realOff + r * a;   // what the spot never saw is filled with what lies right beside it
            if (length(k) - textureLod(realFar, k, 0.0).r * 60.0 < 0.03 + 0.03 * b) break;   // a surface met; otherwise the sight only passed behind something: on
          }
          if (t > 59.0) break;
          front = !past; was = t; t = t < 1.0 ? t * 1.16 : t > 16.0 ? 60.0 : 1.0 / (1.0 / t - 0.055);   // even steps to the eye: what is far hardly shifts
        }
        rDir = p; vec3 n = normalize(vec3(p.x * realUv.x - p.z * realUv.y, p.y, p.x * realUv.y + p.z * realUv.x));
        diffuseColor.rgb = textureGrad(map, vec2(fract(atan(n.z, n.x) / 6.2831853) * realUv.z + realUv.w, 0.5 + asin(clamp(n.y, -1.0, 1.0)) / 3.14159265), gx, gy).rgb;
      }
      if (realAlive > 0.0) {   // outdoors the still picture stirs: leaves (what is green) sway a little, and the pool (turquoise, below the eye) ripples
        vec3 a = normalize(vDir), s = texture2D(map, vMapUv, 3.0).rgb;
        float leaf = smoothstep(0.004, 0.05, s.g - 1.08 * max(s.r, s.b)) * smoothstep(-0.3, -0.05, a.y);
        float pool = smoothstep(0.02, 0.12, min(s.g, s.b) - 1.7 * s.r) * smoothstep(0.62, 0.8, s.g / (s.b + 0.001)) * smoothstep(-0.02, -0.06, a.y);
        if (leaf + pool > 0.01) {
          float g = 0.6 + 0.4 * sin(realTime * 0.31 + a.x * 2.0), t = realTime;
          vec2 sway = vec2(sin(t * 1.25 + a.x * 23.0 + a.y * 17.0) + 0.5 * sin(t * 2.3 + a.z * 41.0 + a.y * 29.0), 0.6 * sin(t * 1.6 + a.z * 27.0 + a.x * 19.0)) * 0.00042 * g * leaf;
          vec2 p = a.xz / max(0.05, -a.y) * 1.6;
          vec2 w = vec2(sin(p.x * 5.1 + t * 1.4) + sin(p.y * 7.3 - t * 1.9 + p.x * 2.0), sin(p.y * 6.2 + t * 1.1) + sin(p.x * 8.4 + t * 1.7 - p.y * 3.0));
          diffuseColor.rgb = texture2D(map, vMapUv + sway + w * 0.0007 * pool * min(1.0, -a.y * 3.0)).rgb;
          diffuseColor.rgb *= 1.0 + 0.13 * pool * w.x * w.y * 0.5;
        }
      }
      if (realLit > 0.0) {
        ${timeOfDay}
      } else if (realNight > 0.0) {
        vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float beyond = smoothstep(0.25, 0.75, textureCube(realOut, rDir, 1.0).r);
        vec3 lamps = c * vec3(0.78, 0.58, 0.38) / (1.0 + 0.7 * l), dark = vec3(0.006, 0.010, 0.024) + c * vec3(0.03, 0.04, 0.075) + c * vec3(0.2, 0.15, 0.1) * smoothstep(0.75, 1.5, (c.r - c.b) / (l + 0.02));
        float dusk = 4.0 * realNight * (1.0 - realNight);
        diffuseColor.rgb = mix(c, mix(lamps, dark, beyond), realNight) * mix(vec3(1.0), mix(vec3(1.04, 0.95, 0.84), vec3(1.5, 0.95, 0.68), beyond), dusk);
      }
      if (realOpen > 0.0) diffuseColor.a *= 1.0 - smoothstep(0.3, 0.7, textureCube(realOut, rDir, 0.0).r);   // a window left open: the model's own view shows through`);
  };
  // the ring: terracotta edged in white by day, so it stands out on a pale floor; glowing gold after dark. A low wall of
  // light stands on it, seen over furniture from across the room, and a wave runs out from it
  const ringTex = (night) => {
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const g = c.getContext("2d"), m = 256, star = (R, r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r : R, a = (i * Math.PI) / 4; g.lineTo(m + Math.sin(a) * q, m - Math.cos(a) * q); } g.closePath(); g.fill(); };
    const rgb = night ? "255,196,120" : "150,52,14";
    const glow = g.createRadialGradient(m, m, 0, m, m, 254); glow.addColorStop(0, `rgba(${rgb},${night ? 0.34 : 0.22})`); glow.addColorStop(0.62, `rgba(${rgb},${night ? 0.3 : 0.2})`); glow.addColorStop(0.74, `rgba(${rgb},0.6)`); glow.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = glow; g.fillRect(0, 0, 512, 512);
    g.lineWidth = 40; g.strokeStyle = night ? "rgba(255,190,105,0.85)" : "#fffaf2"; g.beginPath(); g.arc(m, m, 184, 0, 7); g.stroke();
    g.lineWidth = 22; g.strokeStyle = night ? "#fff6e2" : "#c4481a"; g.beginPath(); g.arc(m, m, 184, 0, 7); g.stroke();
    g.fillStyle = night ? "rgba(255,190,105,0.85)" : "#fffaf2"; star(104, 30);
    g.fillStyle = night ? "#fff6e2" : "#c4481a"; star(80, 21);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const beamTex = (() => {
    const c = document.createElement("canvas"); c.width = 4; c.height = 128;
    const g = c.getContext("2d"), f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, "rgba(255,255,255,0)"); f.addColorStop(0.6, "rgba(255,255,255,0.28)"); f.addColorStop(1, "rgba(255,255,255,0.95)");
    g.fillStyle = f; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c);
  })();
  const ringDay = new THREE.Color("#d2521f"), ringNight = new THREE.Color("#ffc878");
  const flat = (map, o) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false, ...o });
  const ringMats = { day: flat(ringTex(false)), night: flat(ringTex(true)), beam: flat(beamTex, { side: THREE.DoubleSide }), wave: flat(null, { side: THREE.DoubleSide }) };
  const ringGeo = { disc: new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), beam: new THREE.CylinderGeometry(0.4, 0.4, 0.75, 48, 1, true).translate(0, 0.375, 0), wave: new THREE.RingGeometry(0.37, 0.4, 64).rotateX(-Math.PI / 2) };
  const noMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ringK = 0;
  const rings = Array.from({ length: 8 }, () => {
    const r = new THREE.Group(); r.visible = false;
    [["disc", "day"], ["disc", "night"], ["wave", "wave"], ["beam", "beam"]].forEach(([g, m], i) => { const q = new THREE.Mesh(ringGeo[g], ringMats[m]); q.renderOrder = 31 + i; r.add(q); });
    return r;
  });
  realG.add(realBall, ...rings); scene.add(realG);
  let panoState = 0;   // 0 not asked for, 1 loading, 2 ready, 3 failed (the drafting table stays)
  function prepare() {
    if (panoState) return;
    panoState = 1;
    const big = !small && renderer.capabilities.maxTextureSize >= 8192;
    new THREE.TextureLoader().load(big ? "media/pano-81m.jpg" : "media/pano-81m-small.jpg", (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.wrapS = THREE.RepeatWrapping;
      cityU.map.value = tx; renderer.initTexture(tx); panoState = 2; skyReal = mirrored.sky.value = realSky(renderer, tx, PANO.yaw / 360, sky, small ? 512 : 1024); prepareArea();
    }, undefined, () => { panoState = 3; });
  }

  // ---- Podium ---------------------------------------------------------------
  const hatch = canvasTex(64, 64, (g) => {
    g.fillStyle = "#dccbb4"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "rgba(74,42,22,.34)"; g.lineWidth = 2;
    for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); }
  });
  hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping;
  const holes = TOWERS.map((t) => {
    const c = Math.cos(t.rot), s = Math.sin(t.rot);
    return grow(t.plan.glass, 0.25).map(([x, z]) => [t.x + x * c + z * s, t.z - x * s + z * c]);
  });
  // each tower's plan within its glass, drawn small as seen from above: tells the light in the air (fx.js) what is indoors
  const indoorsOf = (t, glass) => {
    const c = Math.cos(t.rot), s = Math.sin(t.rot), ring = grow(glass, -0.12).map(([x, z]) => [t.x + x * c + z * s, t.z - x * s + z * c]), X = ring.map((q) => q[0]), Z = ring.map((q) => q[1]), x0 = Math.min(...X) - 1, z0 = Math.min(...Z) - 1, w = Math.max(...X) + 1 - x0, d = Math.max(...Z) + 1 - z0;
    const map = canvasTex(512, 512, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#fff"; g.beginPath(); ring.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"]((x - x0) / w * 512, (z - z0) / d * 512)); g.fill(); });
    map.flipY = false; map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; return { map, box: new THREE.Vector4(x0, z0, w, d) };
  }, indoors = TOWERS.map((t) => indoorsOf(t, t.plan.glass));
  const treeMat = translucent(clipped({ clippingPlanes: [treeCut], vertexColors: true, roughness: 1, map: leafTex(), alphaTest: 0.42, side: THREE.DoubleSide }));
  const corner = cornerShade(renderer, small), rich = buildFx({ renderer, scene, sun, corner, small, still: noMotion });
  const podium = buildPodium({ plate, grow, clipped, lit, treeMat, glows, hatch, poche: POCHE, small, holes, wet: rich.wet });
  scene.add(podium.group, podium.caps);
  // rings on the pools, and the camera's own softness and trails (optics.js)
  const ripples = buildWater(renderer, { ...podium.water, still: noMotion, small, noise: (p) => api.onSplash?.(p) }), lens = small ? null : buildLens(renderer, small); rich.ripples = ripples; rich.Herd = Herd; podium.group.add(ripples.spray);
  // where a shared room lies on the site, drawn as the towers' plans are: the light in the air shines only within it
  const roomPlan = (r) => r.plan ||= (() => {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let x = -80; x < 80; x++) for (let z = -80; z < 80; z++) if (r.indoors(x, z)) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); }
    const N = 160, D = new Uint8Array(N * N), x0 = a - 2, z0 = b - 2, w = c - a + 4, l = d - b + 4; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) D[j * N + i] = r.indoors(x0 + (i + 0.5) / N * w, z0 + (j + 0.5) / N * l) ? 255 : 0;
    const map = new THREE.DataTexture(D, N, N, THREE.RedFormat); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; return { map, box: new THREE.Vector4(x0, z0, w, l) }; })();
  // The podium as a level of its own: the visitor walks its deck, level 1, among the towers. Its `at` is the point it is seen
  // round and walked from; the light along its edge marks it while a level is being chosen.
  // The ground floor, with its court, is walked the same way: `yard` is whichever of the two the visitor is on.
  const deck = podium.deck, plaza = podium.plaza; let yard = deck;
  REAL["plaza:lobby"] = LOBBY_SPOTS.map((q, i) => ({ id: q.id, name: q.name, pos: q.at, yaw: Math.PI - q.a, plain: true, out: true, link: i ? "" : "plaza" }));
  const towerGroups = [];
  const towerOff = (x, z) => Math.min(...TOWERS.map((t) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.rot), n = Math.sin(t.rot); return edgeDist(t, dx * c - dz * n, dx * n + dz * c); }));
  const edgeGlow = (place, tagAt) => {
    const all = new THREE.Group(), Y = place.y;
    for (const [out, y0, y1, o] of [[0.5, -2.6, 1.3, 0.5], [1.6, -3.6, 2.2, 0.18], [0.6, -0.2, 0.2, 1], [0.6, 1.1, 1.35, 1]]) { const m = new THREE.Mesh(shell(grow(place.rim, out), Y + (Y ? y0 : Math.max(0.1, y0)), Y + y1), new THREE.MeshBasicMaterial({ color: "#ffd9a3", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.userData.o = o; m.renderOrder = 4; all.add(m); }
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    tag.position.set(...tagAt); tag.scale.set(24, 6, 1); tag.renderOrder = 6; all.add(tag); all.visible = false; scene.add(all);
    return { place, all, tag };
  };
  const glowsOut = [edgeGlow(deck, [46, DECK + 4, 4]), edgeGlow(plaza, [40, 5, 40])];
  // the model stands on a base board, as an architect's model does, with street trees along the pavement
  const board = grow(PLOT, 7), baseMat = new THREE.MeshStandardMaterial({ color: "#4b3526", roughness: 0.95, envMapIntensity: 0.15, transparent: true, side: THREE.DoubleSide });
  const base = new THREE.Group(); base.add(new THREE.Mesh(plate(board), baseMat), new THREE.Mesh(shell(board, -0.6, 0), baseMat)); base.position.y = 0.02;
  scene.add(base);
  const street = [], kerb = grow(PLOT, 3.6);
  kerb.forEach((a, i) => { const b = kerb[(i + 1) % kerb.length], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9); for (let k = 0; k < n; k++) street.push([lerp(a[0], b[0], (k + 0.5) / n), lerp(a[1], b[1], (k + 0.5) / n)]); });
  const avenue = new THREE.Group(); scene.add(avenue);
  new Herd((small ? [1, 2] : [0, 1, 2]).map((f) => growTree(23, f)), treeMat, street.map(([x, z], i) => {
    const k = (2.5 + 2 * (1.45 + ((i * 7) % 5) * 0.11)) / 3.5;
    dummy.rotation.set(0, i * 1.7, 0); dummy.position.set(x, 0, z); dummy.scale.set(k * (0.92 + (i % 3) * 0.08), k, k); dummy.updateMatrix(); return dummy.matrix.clone();
  }), { group: avenue, from: small ? [9] : [3, 11] });
  // what moves by itself: the cars, and what stands among the realistic pictures
  const life = buildLife({ grow, plot: PLOT, clipped, small, still: noMotion, floors: (place, x, z) => ((place === "plaza" ? plaza : podium.deck).heightAt(x, z) ?? 0) + 0.02 }), lifeEye = new THREE.Vector3();
  scene.add(life.group); realG.add(life.actors);
  // the signs outdoors stand among the realistic pictures too, so they are drawn the way the people are
  const signsOut = outdoorSigns({ cast: life.cast, small, ...podium.signs });
  life.actors.add(signsOut.group);

  // ---- Towers ---------------------------------------------------------------
  // walls: painted pure white (RAL 9010) as the designer schedules, with a little shade towards the floor so rooms read from
  // inside. The studios' own paint and the bathroom paint are thin linings over these walls (fitout.js).
  let bones = null, bonesK = 0;   // the structure at work (frame.js), made the first time it is asked for
  const wallTex = canvasTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#e9dfd1"); gr.addColorStop(0.07, "#ffffff"); gr.addColorStop(0.7, "#f8f1e6"); gr.addColorStop(1, "#dccfbd");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  // balcony floors seen from outside: the salmon 30 x 30 cm tile scheduled for the balconies
  const tileTex = canvasTex(64, 64, (g, w) => {
    const r = rnd(9);
    g.fillStyle = "#9c8373"; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = `hsl(${21 + r() * 4},${33 + r() * 6}%,${61 + r() * 7}%)`; g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
  });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.repeat.set(1 / 0.6, 1 / 0.6);
  const wallAll = clipped({ color: "#fbf6ee", map: wallTex, roughness: 0.95 });
  const linerAll = new THREE.MeshStandardMaterial({ color: "#a9c9d6", roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [cut] });
  const stoneAll = clipped({ color: "#dccdb8", roughness: 0.9 });
  const tileAll = clipped({ map: tileTex, roughness: 0.85 });
  const terracottaAll = clipped({ color: "#8f5844", roughness: 0.8, side: THREE.DoubleSide });
  const railAll = clipped({ color: RAIL.color, alphaMap: railTex(small), alphaTest: 0.5, roughness: 0.42, metalness: 0.2, envMapIntensity: 0.85, side: THREE.DoubleSide });
  const copperAll = clipped({ color: RAIL.color, roughness: 0.4, metalness: 0.2, envMapIntensity: 0.85, side: THREE.DoubleSide });
  const slabMat = new THREE.MeshStandardMaterial({ color: "#b5a898", roughness: 1 });
  const underAll = clipped({ color: "#f0e0cc", roughness: 0.95, side: THREE.BackSide });   // the underside of the balcony slabs, seen from the podium and the street
  const plantAll = clipped({ color: "#8d8d88", roughness: 0.6, metalness: 0.3 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  // the walk-through: a ceiling, and a soft lamp that goes with the visitor
  const lamp = new THREE.PointLight("#ffe9cf", 0, 20, 1.5);
  scene.add(lamp);
  // the ceiling lights nearest the visitor light the room from where they are fixed: faint by day, the room's light after dark
  const ceilLamps = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight("#ffd3a0", 0, 7.5, 2); l.userData = { at: -1, k: 0, on: false }; scene.add(l); return l; });
  let spotWant = [], spotTick = 0, spotFor = "";
  // indoors by day the light falls off away from the glass, and shade gathers in the corners (light.js)
  const dayK = { value: 0 };

  const towers = TOWERS.map((t) => {
    const L = layout(t), H = t.H, tex = runSteps(planTextures(t, L)), hw = t.w / 2, hd = t.d / 2, ti = TOWERS.indexOf(t);
    const field = daylightField(L, t.w, t.d, PAD), place = new THREE.Vector4(t.x, t.z, Math.cos(t.rot), Math.sin(t.rot)), lightOf = (m) => daylit(m, field, place, dayK);
    // each tower has its own cutting plane, so one can be opened at a floor while the other stands whole beside it
    const tcut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), tabove = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const own = (m) => { const c = m.clone(); c.clippingPlanes = [tcut]; return c; };
    const clippedIn = (light) => (o) => light(glowing(new THREE.MeshStandardMaterial({ clippingPlanes: [tcut], clipShadows: true, envMapIntensity: 0.2, ...o }))), clipped = clippedIn(lightOf);
    const metal = { bump: 0.00025, size: 0.12, rough: 0.07, tone: 0.045, small }, clad = { bump: 0.0022, size: 0.8, deep: 0.004, rough: 0.09, tone: 0.05, bevel: 0.012, small };   // powder coat has the faintest orange peel; the cladding a trowelled one, 2 mm high (facade.js)
    const stone = skin(own(stoneAll), { bump: 0.0014, tone: 0.03, bevel: 0.015, small }), tile = skin(own(tileAll), { bump: 0.0006, size: 0.5, tone: 0.04, small }), terracotta = skin(own(terracottaAll), clad), railMat = skin(own(railAll), { ...metal, cut: true }), copper = skin(own(copperAll), { ...metal, bevel: 0.005 }), under = skin(own(underAll), { bump: 0.0008, tone: 0.02, small }), linerMat = own(linerAll), plantMat = own(plantAll);
    if (!small) { for (const m of [stone, terracotta, under]) boxed(m, "stucco", { tint: 0.6, near: 5, far: 22 }); fine(tile, "salmon", { own: true, near: 5, far: 22 }); }   // close to: trowelled plaster, the salmon tiles, the painted walls
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z); g.rotation.y = t.rot;
    scene.add(g); towerGroups.push(g);
    const skinRing = L.edge, glassRing = L.glass;

    // the finished outside: a glass wall set back behind a balcony on every floor, with terracotta fins
    // between the homes. Each piece simply appears as the cut passes it.
    // the glass wall has a cutting plane of its own: when the visitor is inside a floor it stops at that floor, so they look out through clear glass
    const tglass = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const glassMat = new THREE.MeshStandardMaterial({ emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.04, metalness: 0, envMapIntensity: 1.1, side: THREE.DoubleSide, clippingPlanes: [tglass], clipShadows: true });
    underSlabs(glassMat, t.ys.slice(7, t.floors + 2), SLAB, H); windows(glassMat, { ring: glassRing, floors: t.ys.slice(0, t.floors + 2), slab: SLAB, top: H, bays: t.bays, seed: t.seed });
    glows.push([glassMat, 0, 0.55]);   // after dark the homes behind the glass are lit
    // from +7.00: the podium's ground storey, with its restaurants, runs under the tower. On the 20-storey tower level 1 is the
    // residents' floor (club.js), with rooms and clear glass of its own; seen from far off the plain glass stands in for it (clubFar)
    const isClub = t === TOWERS[1], y1 = t.ys[6], y2 = t.ys[7] - SLAB;
    const panes = isClub ? [shell(glassRing, 7, y1 - 0.08)] : [];   // the top levels stand further in, on glass lines of their own
    for (let k = 7, from = isClub ? y2 : 7; k <= t.floors; k++) { const line = glassAt(ti, k) || glassRing, next = k < t.floors ? glassAt(ti, k + 1) || glassRing : null; if (next === line) continue; const to = (k < t.floors ? t.ys[k + 1] : H) - SLAB; panes.push(shell(line, from, to)); from = to; }
    const glassWall = lit(new THREE.Mesh(panes.length > 1 ? mergeAll(panes) : panes[0], glassMat));
    let club = null;
    if (isClub) {
      const far = new THREE.Mesh(shell(glassRing, y1 - 0.08, y2), glassMat); far.receiveShadow = true; far.userData.far = far.userData.unseen = true; g.add(far);
      club = buildClub({ ring: glassRing, cut: tcut, glows, small, leaf: translucent(own(treeMat)) }); club.group.position.y = y1 - 0.08; g.add(club.group); club.far = far;
      const c = Math.cos(t.rot), s = Math.sin(t.rot), into = (x, z) => [(x - t.x) * c - (z - t.z) * s, (x - t.x) * s + (z - t.z) * c];
      club.out = (x, z) => [t.x + x * c + z * s, t.z - x * s + z * c]; club.middle = new THREE.Vector3(t.x, y1 + 2, t.z);
      podium.rooms.push({ has: (x, z) => club.has(...into(x, z)), indoors: (x, z) => club.indoors(...into(x, z)), into, blocks: club.blocks, yard: "deck", name: "club" });
      REAL["deck:club"] = CLUB_SPOTS.map((q) => ({ id: q.id, name: q.name, pos: club.out(...q.at), yaw: Math.PI - q.a - t.rot, plain: true, out: true, link: q.id === "club-gym" ? "deck" : "" }));
    }
    glassWall.userData.far = true; glassWall.userData.unseen = true;   // not counted when the shade in corners is worked out: indoors it is cut away at the floor
    g.add(glassWall);
    // every level its own slab: the sheets' balcony edges step in as the tower rises, and their bumps move from floor to floor
    const f0 = 7, kTop = t.floors, ys = t.ys;   // floor 7 is level 2, the first with balconies
    const lineAt = (k) => edgeOf(t, Math.min(k, kTop));                  // the railing line as the sheets draw it
    const midRing = lineAt(Math.round((f0 + kTop) / 2));                 // a middle level's, for what is drawn once for the whole tower
    const slabOf = new Map(), ringAt = (k) => { if (k > kTop) return roofRing; const r = lineAt(k); if (!slabOf.has(r)) slabOf.set(r, grow(r, -RAIL.out)); return slabOf.get(r); };   // the slab edge, 70 mm inside it
    // the roof's slab has the crown's own line, just inside the screen that hangs past it
    const CR = CROWN[TOWERS.indexOf(t)], crownFoot = crownLine(CR.foot, 0.4), CY = H - CR.low, roofRing = crownFoot.map((p) => [p.x + p.nx * 0.22, p.z + p.nz * 0.22]);
    const stackOn = (at, make, k0, k1) => { const parts = []; for (let k = k0; k <= k1; k++) parts.push(make(at(k), k).translate(0, ys[k], 0)); return mergeAll(parts); };
    const stack = (make, k0 = f0, k1 = kTop + 1) => stackOn(ringAt, make, k0, k1);
    const put = (geo, mat) => { const m = lit(new THREE.Mesh(geo, mat)); g.add(m); return m; };
    // the open floor wears its own level's slab: its floor reaches the edge of that level's balcony, inside the railing, and
    // the ceiling seen while walking is the slab of the level above, so both line up with the balconies around them
    const ringFor = (k) => (k >= f0 ? ringAt(k) : k === 6 && !isClub ? glassRing : skinRing), plates = new Map();   // level 1 has no balconies: its floor ends at the glass
    const plateAt = (r, open) => { const of = plates.get(r) || plates.set(r, new Map()).get(r), key = open || r; if (!of.has(key)) of.set(key, plate(r, tex.uv, (open || []).map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]]))); return of.get(key); };   // open: what is left out of the slab
    const topGlass = glassAt(ti, kTop), inHole = topGlass?.length > 5 ? grow(topGlass, -0.3) : grow(glassRing, -1.2), holeOf = (r, k) => [r === roofRing ? inHole : glassAt(ti, k) || glassRing];   // the crown's round corners cut inside the glass line's square ones
    put(stack((r, k) => plate(r, null, holeOf(r, k))), tile);                                          // balcony floors
    // the underside is painted plaster: darker towards the glass, with small downlights, lit after dark
    const sx = skinRing.map((v) => v[0]), sz = skinRing.map((v) => v[1]), ux = Math.min(...sx), uz = Math.min(...sz), us = Math.max(Math.max(...sx) - ux, Math.max(...sz) - uz), UN = small ? 1024 : 2048;
    const soffit = stack((r, k) => plate(r, (x, z) => [(x - ux) / us, 1 - (z - uz) / us], holeOf(r, k)).translate(0, -SLAB, 0));
    const paint = (night) => canvasTex(night ? UN / 2 : UN, night ? UN / 2 : UN, (g, w) => {
      const k = w / us, path = (r, o = 0) => { g.beginPath(); r.forEach(([x, z], i) => { const X = (x - ux) * k + o, Z = (z - uz) * k; if (i) g.lineTo(X, Z); else g.moveTo(X, Z); }); g.closePath(); };
      g.fillStyle = night ? "#000" : "#fff"; g.fillRect(0, 0, w, w); g.lineJoin = "round";
      if (!night) {
        for (const [reach, a] of [[7, 0.6], [2.6, 0.45], [0.7, 0.55]]) { g.save(); g.shadowColor = `rgba(38,24,16,${a})`; g.shadowBlur = reach * k; g.shadowOffsetX = 4 * w; path(glassRing, -4 * w); g.fill(); g.restore(); }   // only the blur falls on the picture
      }
      const line = grow(midRing, -0.8); let left = 1;   // set in from a middle level's own balcony edge
      line.forEach((a, i) => { const b = line[(i + 1) % line.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; left < l; left += 2.4) { const x = (a[0] + ((b[0] - a[0]) * left) / l - ux) * k, z = (a[1] + ((b[1] - a[1]) * left) / l - uz) * k;
        if (night) { const p = g.createRadialGradient(x, z, 0, x, z, 1.1 * k); p.addColorStop(0, "#ffe2b4"); p.addColorStop(0.07, "#ffd49a"); p.addColorStop(0.1, "rgba(150,98,52,1)"); p.addColorStop(1, "rgba(60,36,16,0)"); g.fillStyle = p; g.fillRect(x - 1.1 * k, z - 1.1 * k, 2.2 * k, 2.2 * k); }
        else { g.beginPath(); g.arc(x, z, 0.085 * k, 0, 7); g.fillStyle = "#6d5a4c"; g.fill(); g.beginPath(); g.arc(x, z, 0.055 * k, 0, 7); g.fillStyle = "#fff6e6"; g.fill(); } }
        left -= l; });
    });
    under.map = paint(false); under.emissiveMap = paint(true); under.emissive.set("#ffffff"); under.emissiveIntensity = 0; glows.push([under, 0, 0.45]);
    put(soffit, under).name = "soffit";                   // and their underside, so each is a solid slab carried out from the building
    put(stack((r) => { const g2 = shell(r, -SLAB, 0), u = g2.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 0.5); return g2; }), terracotta);                                              // their terracotta edge
    // balustrades (FD-519): on every floor the CNC-cut panels, 790 mm each, between the handrail tube and the tube at the foot;
    // the level above the technical floor has the 2500 mm panels of FD-521, which hang down over most of that floor. FD-521 is
    // drawn for the 20-storey tower; no sheet draws the same spot on the 31-storey one, which is taken to be alike.
    const kTall = ys.findIndex((y, k) => k && y > t.lv.tech), usual = [], RT = RAIL.tall;
    for (let k = f0; k <= kTop; k++) if (k !== kTall) usual.push(k);
    const panels = (ks, foot, w) => mergeAll(ks.map((k) => { const r = lineAt(k); return shell(r, foot + RAIL.tube, RAIL.top - RAIL.tube, Math.max(1, Math.round(around(r) / w))).translate(0, ys[k], 0); }));
    const rails = put(panels(usual, RAIL.foot, RAIL.panel), railMat);
    rails.castShadow = false; rails.count = 0;
    const tallMat = skin(own(railAll), { ...metal, cut: true }); tallMat.alphaMap = railTex(small, "panel2500");
    const tallRail = lit(new THREE.Mesh(panels([kTall], RT.foot, RT.panel), tallMat)); tallRail.castShadow = false; rails.add(tallRail);
    const tubes = (ks, foot) => ks.map((k) => mergeAll([barGeo(lineAt(k), RAIL.top - RAIL.tube, RAIL.top), barGeo(lineAt(k), foot, foot + RAIL.tube)]).translate(0, ys[k], 0));
    put(mergeAll([...tubes(usual, RAIL.foot), ...tubes([kTall], RT.foot)]), copper);
    {   // a 50 x 25 mm post at every joint between two panels
      const joints = []; for (let k = f0; k <= kTop; k++) { const r = lineAt(k), tall = k === kTall; for (const j of along(r, Math.max(1, Math.round(around(r) / (tall ? RT.panel : RAIL.panel))))) joints.push([j, ys[k], tall ? RT.foot : RAIL.foot]); }
      const posts = lit(new THREE.InstancedMesh(box, copper, joints.length));
      joints.forEach(([[x, z, a], y, foot], i) => { const h = RAIL.top - foot - 2 * RAIL.tube; dummy.position.set(x, y + foot + RAIL.tube + h / 2, z); dummy.rotation.set(0, -a, 0); dummy.scale.set(RAIL.post[1], h, RAIL.post[0]); dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix); });
      posts.castShadow = false; g.add(posts);
    }
    let treeCut;   // the sheets with the trees cut into them, for the screens on the balconies too
    {
      // Tower B's corner screens (cornerb.js: its floor plans, and FD-522 under the crown) follow its railing, 0.11 m outside it, down
      // from the crown to level 2. Its sheets draw no steel frames, so only the thin seams between the sheets are shown.
      const tallT = t === TOWERS[0];
      // Tower A's facade element (FD-519; its line on every level from FD-523..526): at each rounded corner six CNC-cut
      // metal sheets on steel frames stand off the railing, and from level to level they lean out or in, so together they
      // make the barrel the elevation draws, wide at the foot, slim at level 11, wider again at the top. The sheets run from
      // each level's line to the next one's; the frames (200 x 100 mm at the ends, 150 x 100 mm between) stand at their joints.
      // Level 2 draws the element only in part and level 20 is not drawn in full: the level-3 line is carried down to level 2,
      // and the level-19 line up to level 20. The sheets' own cut is not drawn on these sheets: they wear the tree cut of the
      // 2500 mm panel (FD-521), one 3 m repeat to 3 m of sheet.
      const tex = railTex(small, "panel2500"); tex.wrapT = THREE.RepeatWrapping;
      const sheetMat = skin(own(clipped({ color: RAIL.color, alphaMap: tex, alphaTest: 0.5, roughness: 0.42, metalness: 0.2, envMapIntensity: 0.85, side: THREE.DoubleSide })), { ...metal, cut: true });
      const N = 30, U = 3, V = 2.5;
      const resample = (line) => {
        const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
        const L = cum[cum.length - 1], out = []; let j = 0;
        for (let i = 0; i <= N; i++) { const w = (i / N) * L; while (j < line.length - 2 && cum[j + 1] < w) j++; const u = (w - cum[j]) / (cum[j + 1] - cum[j] || 1); out.push([line[j][0] + (line[j + 1][0] - line[j][0]) * u, line[j][1] + (line[j + 1][1] - line[j][1]) * u]); }
        return out;
      };
      const yOf = (lv) => ys[lv + 5];
      // Under the crown both elevations spread the sheets out sideways along its foot, and there they end, tucked just inside the
      // screen. On FD-519 the sheets' inner edge stands 2.2 m in from the crown's end at level 20, 3.0 m at 2.4 m below the roof,
      // 4.2 m at 0.85 m below it and 6.6 m at the foot. FD-522's spread is in cornerb.js already; it is only laid onto the crown's line.
      const last = ELEMENT[ELEMENT.length - 1], tuck = 0.12, long = crownFoot.long;
      const onFoot = (s) => { s = ((s % long) + long) % long; let i = crownFoot.length - 1; while (i && crownFoot[i].s > s) i--; const p = crownFoot[i], q = crownFoot[(i + 1) % crownFoot.length], u = (s - p.s) / (((q.s - p.s) + long) % long || 1); return [lerp(p.x + p.nx * tuck, q.x + q.nx * tuck, u), lerp(p.z + p.nz * tuck, q.z + q.nz * tuck, u)]; };
      const nearFoot = (c) => crownFoot.reduce((m, p) => { const d = Math.hypot(p.x - c[0], p.z - c[1]); return d < m[0] ? [d, p.s] : m; }, [1e9, 0])[1];
      // a corner's chain part of the way (k, 0..1) to the crown's foot, where it reaches `half` metres each way round from the corner's middle
      const toFoot = (step, k, half) => {
        const chains = [], frames = step.chains.map((c, i) => {
          const A = resample(c), s0 = nearFoot(A[0]), mid = nearFoot(A[N / 2]), way = Math.sign(((mid - s0 + long * 1.5) % long) - long / 2) || 1, end = Math.abs(((nearFoot(A[N]) - s0 + long * 1.5) % long) - long / 2);
          const h = half || end / 2, m = half ? mid : s0 + (way * end) / 2, B = A.map((p, j) => { const q = onFoot(m + way * h * ((2 * j) / N - 1)); return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)]; });
          chains.push(B);
          return step.frames[i].map((f) => B[A.reduce((b, p, j) => { const d = Math.hypot(p[0] - f[0], p[1] - f[1]); return d < b[0] ? [d, j] : b; }, [1e9, 0])[1]]);
        });
        return { chains, frames };
      };
      const steps = tallT ? CORNER_B.map((c) => (c.lv ? c : { ...toFoot(c, clamp(1 + c.up / 1.15)), y: CY + c.up })) : [{ lv: 2, chains: ELEMENT[0].chains, frames: ELEMENT[0].frames }, ...ELEMENT, { ...last, lv: last.lv + 1 },
        { ...toFoot(last, 0.18, 5.5), y: H - 2.4 }, { ...toFoot(last, 0.45, 5.5), y: H - 0.85 }, { ...toFoot(last, 1, 5.5), y: CY }];
      const pos = [], uv = [], idx = [], bars = [];
      for (let s = 0; s + 1 < steps.length; s++) {
        const a = steps[s], b = steps[s + 1], ya = a.y ?? yOf(a.lv), yb = b.y ?? yOf(b.lv);
        for (let c = 0; c < 4; c++) {
          const A = resample(a.chains[c]), B = resample(b.chains[c]), base = pos.length / 3;
          let ua = 0, ub = 0;
          for (let i = 0; i <= N; i++) {
            if (i) { ua += Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]); ub += Math.hypot(B[i][0] - B[i - 1][0], B[i][1] - B[i - 1][1]); }
            pos.push(A[i][0], ya, A[i][1], B[i][0], yb, B[i][1]); uv.push(ua / U, ya / V, ub / U, yb / V);
            if (i) { const k = base + (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
          }
          a.frames[c].forEach((f, i) => bars.push([f, b.frames[c][i], ya, yb, i === 0 || i === a.frames[c].length - 1]));
        }
      }
      const sheets = new THREE.BufferGeometry();
      sheets.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sheets.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); sheets.setIndex(idx); sheets.computeVertexNormals();
      const el = put(sheets, sheetMat); el.castShadow = true;
      const frames = lit(new THREE.InstancedMesh(box, copper, bars.length)), q = new THREE.Vector3();
      bars.forEach(([f0, f1, y0, y1, end], i) => {
        dummy.position.set((f0[0] + f1[0]) / 2, (y0 + y1) / 2, (f0[1] + f1[1]) / 2); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        dummy.lookAt(q.set(f1[0], y1, f1[1]));
        dummy.scale.set(tallT ? 0.05 : end ? 0.2 : 0.15, tallT ? 0.03 : 0.1, Math.hypot(f1[0] - f0[0], y1 - y0, f1[1] - f0[1]));
        dummy.updateMatrix(); frames.setMatrixAt(i, dummy.matrix);
      });
      g.add(frames);
      treeCut = sheetMat;
    }
    // the technical floor: no homes and no balconies. The window wall runs on past it (FD-519); behind it the plant breathes
    // through louvre grilles, where the technical floors' plans put them (L12-13-TEC-TB; FD-519 for the 20-storey tower's north
    // side, 0.7 m wide). Their height, 1.05 m, is FD-519's.
    {
      const N = "N", S = "S", W = "W", E = "E", yc = t.lv.tech + 0.375, hh = 1.05, slats = [], backs = [];
      const at2 = t === TOWERS[0]
        ? [[W, -5.18, -0.83], [W, 1.29, 4.63], [E, -8.16, -5.4], [E, -3.47, -0.12], [E, 1.32, 3.65], [E, 9.08, 12.42], [S, -7.64, -5.34], [S, -3.22, 0.09], [S, 4.42, 7.76], [S, 8.8, 12.15]]
        : [[N, 10.8, 11.5], [N, -3.35, -2.5]];
      const gx = glassRing.map((p) => p[0]), gz = glassRing.map((p) => p[1]), lim = { W: Math.min(...gx), E: Math.max(...gx), N: Math.min(...gz), S: Math.max(...gz) };
      for (const [s2, a, b] of at2) {
        const flat = s2 === N || s2 === S, o = s2 === W || s2 === N ? -1 : 1, mid = (a + b) / 2, w = b - a;
        const spot = (y, out, h, dep) => [flat ? mid : lim[s2] + o * out, y, flat ? lim[s2] + o * out : mid, flat ? w : dep, h, flat ? dep : w];
        backs.push(spot(yc, 0.03, hh, 0.04));
        for (let i = 0; i < 9; i++) slats.push(spot(yc - hh / 2 + (i + 0.5) * (hh / 9), 0.09, 0.03, 0.09));
      }
      const boxes = (list, mat) => { const m = lit(new THREE.InstancedMesh(box, mat, list.length)); list.forEach(([x, y, z, w, h, d], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(w, h, d); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.castShadow = false; g.add(m); };
      boxes(backs, own(clipped({ color: "#3b332d", roughness: 0.9 }))); boxes(slats, copper);
    }
    const rods = new THREE.Group();   // (the panels are fine enough to stay on the visitor's own floor too)
    rods.visible = false;
    // The walls between homes run out across the balconies, and the patterned screens (screens.js) stand across their ends, floor to
    // ceiling, right behind the railing; the 20-storey tower's plans draw some on their own as well. Every level wears those of its own
    // plan. The floor that is open shows the site's one plan, so it wears that plan's instead: a screen is never in front of the wrong room.
    const SC = SCREENS[t === TOWERS[0] ? 0 : 1], solidsAt = new Map();
    const inTo = (r, x, z) => { const e = 0.05, a = edgeDist(t, x - e, z, r) - edgeDist(t, x + e, z, r), b = edgeDist(t, x, z - e, r) - edgeDist(t, x, z + e, r), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    const screenLines = (k, home) => {   // the screens of a floor, each set back so that its nearest point stands 0.13 m inside that level's railing
      const r = lineAt(k);
      return SC.sets[home ? SC.home : SC.of[k - f0]].map((line) => {
        const a = line[0], b = line[line.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        let nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (nx * mx + nz * mz > 0) { nx = -nx; nz = -nz; }   // towards the tower
        const pts = [];   // a point at every panel joint, 0.57 m apart
        line.forEach((p, i) => { if (!i) return pts.push(p); const q = line[i - 1], n = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.57)); for (let m = 1; m <= n; m++) pts.push([q[0] + ((p[0] - q[0]) * m) / n, q[1] + ((p[1] - q[1]) * m) / n]); });
        let d = 0; for (let n = 0; n < 3; n++) d += Math.max(...pts.map(([x, z]) => edgeDist(t, x + nx * d, z + nz * d, r))) + 0.13;
        return { pts: pts.map(([x, z]) => [x + nx * d, z + nz * d]), nx, nz };
      });
    };
    const screensOf = (ks, home) => {
      const pos = [], uv = [], idx = [], from = new Map();
      const quad = (a, b, y0, y1, A, B, q) => { const n = pos.length / 3; pos.push(a[0], y0, a[1], b[0], y0, b[1], A[0], y1, A[1], B[0], y1, B[1]); uv.push(...q); idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
      for (const k of ks) {
        from.set(k, idx.length); const tech = t.lv.tech > ys[k] && t.lv.tech < ys[k + 1], next = tech && !home ? screenLines(k + 1) : null;
        for (const { pts, nx, nz } of screenLines(k, home)) {
          const y0 = ys[k] + 0.05, y1 = ys[k + 1] - SLAB, mid = (p) => [(p[0][0] + p[p.length - 1][0]) / 2, (p[0][1] + p[p.length - 1][1]) / 2], c = mid(pts);
          // past the technical floor they lean over to meet the ones of the level above (FD-519)
          const up = next?.find((s) => { const e = mid(s.pts); return Math.hypot(e[0] - c[0], e[1] - c[1]) < 1.2; }), u0 = up?.pts, flip = u0 && Math.hypot(u0[0][0] - pts[0][0], u0[0][1] - pts[0][1]) > Math.hypot(u0[0][0] - pts[pts.length - 1][0], u0[0][1] - pts[pts.length - 1][1]);
          const top = pts.map((p, i) => { if (!u0) return p; let w = (i / (pts.length - 1)) * (u0.length - 1); if (flip) w = u0.length - 1 - w; const m = Math.min(u0.length - 2, Math.floor(w)); return [lerp(u0[m][0], u0[m + 1][0], w - m), lerp(u0[m][1], u0[m + 1][1], w - m)]; });
          let u = (c[0] + c[1] + k) * 0.37;
          pts.forEach((p, i) => {
            if (i) { const q = pts[i - 1], v = u + Math.hypot(p[0] - q[0], p[1] - q[1]) / 3; quad(q, p, y0, y1, top[i - 1], top[i], [u, y0 / 2.5, v, y0 / 2.5, u, y1 / 2.5, v, y1 / 2.5]); u = v; }
            // the post behind the joint, 25 x 57 mm: its two sides and its back, in the metal of an uncut spot of the sheet
            const Y1 = y1, s = 0.0125, w = 0.057, at = (o, x, z) => [o[0] + x * -nz + z * nx, o[1] + x * nx + z * nz], S = [SOLID_U, SOLID_V, SOLID_U, SOLID_V, SOLID_U, SOLID_V, SOLID_U, SOLID_V];
            for (const [x0, z0, x1, z1] of [[-s, 0.004, -s, w], [-s, w, s, w], [s, w, s, 0.004]]) quad(at(p, x0, z0), at(p, x1, z1), y0 - 0.05, Y1, at(top[i], x0, z0), at(top[i], x1, z1), S);
          });
        }
      }
      from.set("end", idx.length);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      return { geo, from };
    };
    const finLines = (k) => {   // a floor's walls, from the glass out to where its plan ends them, by the railing: a point on each, its way in, and where along that way it begins and ends
      const r = lineAt(k), glass = glassAt(ti, k) || glassRing;
      return SC.walls[SC.of[k - f0]].map(([x, z]) => {
        const [ix, iz] = inTo(r, x, z), flat = Math.abs(ix) > Math.abs(iz), vx = flat ? Math.sign(ix) : 0, vz = flat ? 0 : Math.sign(iz);
        let a = -0.6; while (a < 2 && edgeDist(t, x + vx * a, z + vz * a, r) > -0.2) a += 0.05;
        let b = a; while (b < 6 && !inPoly(glass, x + vx * b, z + vz * b)) b += 0.05;
        return { x, z, vx, vz, a, b, flat };
      });
    }, finsOf = (k) => finLines(k).map(({ x, z, vx, vz, a, b, flat }) => finBox(x + (vx * (a + b)) / 2, z + (vz * (a + b)) / 2, flat ? 0 : Math.PI / 2, b - a, ys[k], ys[k + 1]));
    // the same as boxes a visitor cannot walk through, carried on out past the railing
    const finRects = (k) => (k < f0 || k > kTop ? [] : finLines(k).map(({ x, z, vx, vz, a, b }) => { const X0 = x + vx * (a - 3), Z0 = z + vz * (a - 3), X1 = x + vx * b, Z1 = z + vz * b, w = Math.abs(vz) * 0.15, d = Math.abs(vx) * 0.15; return [Math.min(X0, X1) - w, Math.min(Z0, Z1) - d, Math.max(X0, X1) + w, Math.max(Z0, Z1) + d]; }));
    const finBox = (x, z, turn, l, y0, y1) => new THREE.BoxGeometry(l, y1 - y0, 0.3).rotateY(turn).translate(x, (y0 + y1) / 2, z);
    const homeFins = (k) => {   // the same for the plan the site shows
      const r = lineAt(k);
      return L.fins.map(([x1, z1, x2, z2]) => {
        const l0 = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / l0, uz = (z2 - z1) / l0;
        let l = 0.2; while (l < 8 && edgeDist(t, x1 + ux * (l + 0.05), z1 + uz * (l + 0.05), r) < -0.2) l += 0.05;
        return finBox(x1 + (ux * l) / 2, z1 + (uz * l) / 2, Math.atan2(z1 - z2, x2 - x1), l, ys[k], ys[k + 1]);
      });
    };
    // one drawing for the whole tower, in two parts: what is below the open floor and what is above it; the open floor has its own
    const levels = []; for (let k = f0; k <= kTop; k++) levels.push(k);
    const split = (geo, from, mat) => { const over = new THREE.BufferGeometry(); for (const n in geo.attributes) over.setAttribute(n, geo.attributes[n]); over.setIndex(geo.index); return { a: put(geo, mat), b: put(over, mat), own: put(new THREE.BufferGeometry(), mat), from }; };
    const scr = screensOf(levels), finFrom = new Map(), finParts = []; let nf = 0;
    for (const k of levels) { finFrom.set(k, nf); for (const f of finsOf(k)) { finParts.push(f); nf += 36; } } finFrom.set("end", nf);
    const finGeo = mergeAll(finParts); finGeo.setIndex(Array.from({ length: nf }, (_, i) => i));
    const layers = [split(scr.geo, scr.from, treeCut), split(finGeo, finFrom, terracotta)], ownAt = new Map();
    const openLevel = (k, home) => {   // home: the floor shows the plan of plans.js, which wears its own; every other plan goes with the level's own screens and walls
      const on = home && k >= f0 && k <= kTop;
      if (on && !ownAt.has(k)) ownAt.set(k, [screensOf([k], true).geo, mergeAll(homeFins(k))]);
      layers.forEach(({ a, b, own, from }, i) => {
        const end = from.get("end"), s = on ? from.get(k) : end, e = on ? from.get(k < kTop ? k + 1 : "end") : end;
        a.geometry.setDrawRange(0, s); b.geometry.setDrawRange(e, end - e); b.visible = e < end; own.visible = on; if (on) own.geometry = ownAt.get(k)[i];
      });
    };
    openLevel(-1);
    // the open floor's screens, as boxes a visitor cannot walk through
    const screenSolids = (n, home) => {
      if (n < f0 || n > kTop) return [];
      const k = home ? n : -n;
      if (!solidsAt.has(k)) solidsAt.set(k, screenLines(n, home).flatMap(({ pts }) => pts.slice(1).map((p, i) => { const q = pts[i]; return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; })));
      return solidsAt.get(k);
    };
    // the roof: pavers out to the crown, with the lift and stair core rising through it and plant beside it
    const roofM = clipped({ color: "#a39484", roughness: 1 }); if (!small) boxed(roofM, "stucco", { tint: 0.6, near: 5, far: 22 }); const roof = lit(new THREE.Mesh(plate(roofRing), roofM));
    roof.position.y = H + 0.02; g.add(roof);
    const roofBox = (x, z, w, hh, d, mat) => { const m = lit(new THREE.Mesh(box, mat)); m.position.set(x, H + hh / 2, z); m.scale.set(w, hh, d); g.add(m); };
    roofBox((L.core[0] + L.core[2]) / 2, (L.core[1] + L.core[3]) / 2, L.core[2] - L.core[0], 3.3, L.core[3] - L.core[1], stone);
    roofBox(-t.w * 0.26, t.d * 0.2, t.w * 0.13, 1.5, t.d * 0.14, plantMat);
    roofBox(t.w * 0.25, -t.d * 0.21, t.w * 0.16, 1.7, t.d * 0.12, plantMat);
    // the crown (sheet DD-DR-A-FD-522; the 20-storey tower's from FD-519's elevation): a screen of powder-coated aluminium cut
    // in the same flowing pattern as the railings, on 200 x 200 mm steel posts about 2.2 m apart with a standing seam at each
    // (FD-522's level 32 plan: 160 mm seams between 2.04 m sheets), leaning in as it rises as far as its ends do in the
    // elevation, and capped by a coping. Its top follows the elevations' lines (crown.js): the 31-storey tower's, seen from the
    // west, is high at the north-west and south-east corners and low at the south-west; the 20-storey tower's, seen from the
    // north, is high to the east and falls to the west. The tree cut itself is FD-521's (the crown's own perforation is not drawn).
    // It stands on its own line off the roof plans (L21-TA; FD-522's level 32 plan), smooth and round-cornered, not on the
    // balconies' line below, and every part of it leans straight in from there: L22-TA draws its top 3 m in at the high corner.
    const wide = crownFoot.map((p) => (CR.axis === "z" ? p.z : p.x)), deep = crownFoot.map((p) => p.x), pad = CR.lean * (CR.low + CR.read);
    const U0 = Math.min(...wide) + pad, U1 = Math.max(...wide) - pad, X0 = Math.min(...deep), X1 = Math.max(...deep), Z0 = Math.min(...crownFoot.map((p) => p.z)), Z1 = Math.max(...crownFoot.map((p) => p.z));
    const prof = (arr, u) => { const T = CR.t; u = clamp(u, T[0], T[T.length - 1]); let i = 0; while (i < T.length - 2 && T[i + 1] < u) i++; return lerp(arr[i], arr[i + 1], (u - T[i]) / (T[i + 1] - T[i])); };
    const ease = (v) => v * v * (3 - 2 * v);
    const at = (p, y, back = 0) => { const d = CR.lean * (y - CY) + back; return [p.x + p.nx * d, y, p.z + p.nz * d]; };
    // the elevations give the height where the top edge itself stands, leaned in
    const topAt = ([x, , z]) => CR.axis === "z" ? lerp(prof(CR.W, (z - U0) / (U1 - U0)), prof(CR.E, (z - U0) / (U1 - U0)), ease(clamp((x - X0 - 2) / (X1 - X0 - 4)))) : prof(CR.P, (x - U0) / (U1 - U0));
    const topOf = (p) => { let y = H + 5; for (let i = 0; i < 12; i++) y = topAt(at(p, y)); return y; };
    crownFoot.forEach((p) => { p.top = topOf(p); });
    const phi = Math.atan(CR.lean), [capW, capH] = CR.cap, cN = crownFoot.length;
    const cpos = [], cuv = [], cidx = [];
    crownFoot.concat([{ ...crownFoot[0], s: crownFoot.long }]).forEach((p, i) => {
      const y1 = p.top - capH * 0.7;   // up into the coping
      cpos.push(...at(p, CY), ...at(p, y1)); cuv.push(p.s / 3, CY / 2.5, p.s / 3, y1 / 2.5);
      if (i) { const k = (i - 1) * 2; cidx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    });
    const screenGeo = new THREE.BufferGeometry();
    screenGeo.setAttribute("position", new THREE.Float32BufferAttribute(cpos, 3)); screenGeo.setAttribute("uv", new THREE.Float32BufferAttribute(cuv, 2)); screenGeo.setIndex(cidx); screenGeo.computeVertexNormals();
    const crownCut = railTex(small, "panel2500"); crownCut.wrapT = THREE.RepeatWrapping;
    const screen = lit(new THREE.Mesh(screenGeo, skin(own(clipped({ color: RAIL.color, alphaMap: crownCut, alphaTest: 0.5, roughness: 0.42, metalness: 0.2, envMapIntensity: 0.85, side: THREE.DoubleSide })), { ...metal, cut: true }))); g.add(screen);
    {   // the coping (FD-522, head detail): one closed box all the way round, square to the leaning screen and 40 mm proud of it
      const cap = [], capIdx = [], edge = (p, across, down) => { const a = across - 0.04, q = at(p, p.top), d = a * Math.cos(phi) - down * Math.sin(phi); return [q[0] + p.nx * d, q[1] - a * Math.sin(phi) - down * Math.cos(phi), q[2] + p.nz * d]; };
      const corners = [[0, 0], [capW, 0], [capW, capH], [0, capH]];
      corners.forEach((A, f) => { const B = corners[(f + 1) % 4], m = cap.length / 3; crownFoot.forEach((p, i) => { cap.push(...edge(p, ...A), ...edge(p, ...B)); const k = m + i * 2, l = m + ((i + 1) % cN) * 2; capIdx.push(k, k + 1, l, k + 1, l + 1, l); }); });   // each face has its own points, so its edges are crisp
      const capGeo = new THREE.BufferGeometry(); capGeo.setAttribute("position", new THREE.Float32BufferAttribute(cap, 3)); capGeo.setIndex(capIdx); capGeo.computeVertexNormals();
      const capM = own(clipped({ color: "#8a6040", roughness: 0.45, metalness: 0.3 })); if (!small) boxed(capM, "powder", { near: 4, far: 18 }); g.add(lit(new THREE.Mesh(capGeo, capM)));
    }
    { // the posts behind the screen and the standing seam on its face, every 2.2 m (FD-522, level 32 plan)
      const P = Array.from({ length: Math.round(crownFoot.long / 2.2) }, (_, i, a) => { const s = (i * crownFoot.long) / Math.round(crownFoot.long / 2.2); return crownFoot.reduce((b, p) => (Math.abs(p.s - s) < Math.abs(b.s - s) ? p : b)); });
      const bars = lit(new THREE.InstancedMesh(box, copper, P.length * 2)), up = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3(), M = new THREE.Matrix4();
      P.forEach((p, i) => {
        for (const [k, back, w, d, y0] of [[0, 0.2, 0.2, 0.2, H], [1, -0.04, 0.16, 0.06, CY]]) {
          const b = at(p, y0, back), q = at(p, p.top - capH, back), l = Math.hypot(q[0] - b[0], q[1] - b[1], q[2] - b[2]);
          up.set(q[0] - b[0], q[1] - b[1], q[2] - b[2]).normalize(); side.set(-p.nz, 0, p.nx); out.crossVectors(side, up).normalize();
          M.makeBasis(side.multiplyScalar(w), up.multiplyScalar(l), out.multiplyScalar(d)).setPosition((b[0] + q[0]) / 2, (b[1] + q[1]) / 2, (b[2] + q[2]) / 2); bars.setMatrixAt(i * 2 + k, M);
        }
      });
      g.add(bars);
    }
    // the channel letters (FD-522 elevation 6: JABALI 1540 mm high over a 6.09 m run, 70 mm gap, TOWERS 600 mm over 3.95 m), on
    // the crown's face where each elevation puts them: the 31-storey tower's west face near its north end, the 20-storey
    // tower's north face towards its east end; standing 0.45 m proud on their supports
    const S = CR.sign, faces = crownFoot.filter((p) => CR.axis === "z" ? p.x < (X0 + X1) / 2 : p.z < (Z0 + Z1) / 2);
    const want = U0 + S.t * (U1 - U0);
    const sp = faces.reduce((a, p) => Math.abs((CR.axis === "z" ? p.z : p.x) - want) < Math.abs((CR.axis === "z" ? a.z : a.x) - want) ? p : a);
    const HOOK = 0.25;   // room under the line for the hook of the J, as a share of the letters' height
    const letters = (text, font, spacing) => { const draw = (g2, w, hh) => { const h = hh / (1 + HOOK); g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.clearRect(0, 0, w, hh); g2.fillStyle = "#fff3e4"; g2.textAlign = "center"; g2.textBaseline = "alphabetic";
      if ("letterSpacing" in g2) g2.letterSpacing = spacing; g2.font = font; const m = g2.measureText(text), s2 = Math.min(w / m.width, h / (m.actualBoundingBoxAscent || h));
      g2.setTransform(s2, 0, 0, s2, w / 2, h); g2.fillText(text, 0, 0);
    }, tex = canvasTex(1024, 320, draw);
      document.fonts?.load(font, text).then(() => { draw(tex.image.getContext("2d"), 1024, 320); tex.needsUpdate = true; }, () => {});   // drawn again once its own typeface has come
      return tex; };
    const n = [sp.nx, sp.nz], tilt = phi;
    for (const [text, font, spacing, top, bot, wd] of [["JABALI", "200px Marcellus, Georgia, serif", "0px", S.jt, S.jb, S.jw], ["TOWERS", '500 200px Jost, "Segoe UI", sans-serif', "40px", S.tt, S.tb, S.tw]]) {
      const tex = letters(text, font, spacing), mat = glowing(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: "#fff0d8", emissiveIntensity: 0.3, transparent: true, alphaTest: 0.3, roughness: 0.4, metalness: 0.3, clippingPlanes: [tcut] }), 2.4);
      const low = bot - (top - bot) * HOOK, y = (top + low) / 2, c = at(sp, y, -0.45), m = new THREE.Mesh(new THREE.PlaneGeometry(wd, top - low), mat);
      m.position.set(c[0], c[1], c[2]); m.lookAt(c[0] - n[0] * Math.cos(tilt), c[1] + Math.sin(tilt), c[2] - n[1] * Math.cos(tilt)); g.add(m);
    }

    // the floor the cut is passing through: its walls, its floor finish, the picked home and the labels
    // what the cutting plane leaves behind: dark wall tops inside a floor, a solid plate inside a slab
    const slabCap = new THREE.Mesh(plate(skinRing), slabMat);
    const edge = new THREE.Mesh(shell(grow(midRing, 0.2), -0.08, 0.08), new THREE.MeshBasicMaterial({ color: "#ffe6c2", side: THREE.DoubleSide, toneMapped: false }));
    const edges = new Map([[midRing, edge.geometry]]), edgeAt2 = (k) => { const r = k >= f0 ? lineAt(k) : k === 6 && !isClub ? glassRing : midRing; if (!edges.has(r)) edges.set(r, shell(grow(r, 0.2), -0.08, 0.08)); return edges.get(r); };   // the outline of the level on show
    g.add(slabCap, edge);

    // the rest of the tower, still to come: one faint loop per floor
    const gp = [], pts = midRing.filter((_, i) => i % 3 === 0);
    for (let f = 2; f <= t.floors + 1; f++) pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; gp.push(p[0], ys[f], p[1], q[0], ys[f], q[1]); });
    pts.forEach((p, i) => { if (i % 3 === 0) gp.push(p[0], 0, p[1], p[0], H, p[1]); });
    const ghost = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)), new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.16, clippingPlanes: [tabove] }));
    g.add(ghost);

    // the light that marks a level while the visitor scrolls up and down the tower
    // (it wears the balcony line of the level it stands on)
    const glow = (out, y0, y1, opacity) => {
      const made = new Map(), at = (r) => { if (!made.has(r)) made.set(r, shell(grow(r, out - 0.35), y0, y1)); return made.get(r); };
      const m = new THREE.Mesh(at(midRing), new THREE.MeshBasicMaterial({ color: "#ffd9a3", transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.userData.o = opacity; m.userData.at = at; m.renderOrder = 4;
      return m;
    };
    const band = new THREE.Group();
    band.add(glow(0.5, 0, FH, 0.42), glow(1.4, -0.6, FH + 0.6, 0.14), glow(0.58, -0.12, 0.12, 0.95), glow(0.58, FH - 0.12, FH + 0.12, 0.95));
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    tag.position.set((t === TOWERS[0] ? -1 : 1) * (hw + 15), FH / 2, hd); tag.scale.set(24, 6, 1); tag.renderOrder = 6;
    band.add(tag);
    band.visible = false;
    g.add(band);

    // A plan with all that stands on it: the walls, the floor finish, the labels, the furniture, the door numbers. It is made in small steps, so
    // that a level's own plan can be made ready while the page keeps moving. kMid: a level in the middle of those that have it
    function* makePlan(L, key, kMid) {
      const base = key === "base", tex2 = base ? tex : yield* planTextures(t, L); if (!base) yield;
      const field2 = base ? field : yield* daylightSteps(L, t.w, t.d, PAD), midLine = base || kMid < f0 ? midRing : lineAt(kMid);
      return yield* furnish(L, key, tex2, field2, base ? glassRing : L.glass, (m) => daylit(m, field2, place, dayK), base, kMid, midLine);
    }
    function* furnish(L, key, tex, field, glassRing, lightOf, base, kMid, midLine) {
    const clipped = clippedIn(lightOf), wallMat = lightOf(own(wallAll)); if (!small) boxed(wallMat, "plaster", { relief: 0.7, tint: 0.25, near: 4.5, far: 22 });   // close to: painted walls
    yield;
    const level = new THREE.Group();
    level.visible = false; g.add(level);
    const walls = new THREE.InstancedMesh(box, wallMat, L.walls.length);
    L.walls.forEach(([x0, z0, x1, z1], i) => {
      dummy.position.set((x0 + x1) / 2, WH / 2, (z0 + z1) / 2); dummy.rotation.set(0, 0, 0); dummy.scale.set(x1 - x0, WH, z1 - z0);
      dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix);
    });
    lit(walls); yield;
    level.add(walls, new THREE.Mesh(shell(glassRing, 0, WH), linerMat));
    const floor = new THREE.Mesh(plate(skinRing, tex.uv), floorFinish(lightOf(new THREE.MeshStandardMaterial({ map: tex.floor, roughness: 0.58, envMapIntensity: 0.3 })), tex.kinds, L.glass, place));
    floor.position.y = 0.03; floor.receiveShadow = true;
    const hl = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: Object.values(tex.pick)[0], transparent: true, depthWrite: false, toneMapped: false })); hl.name = "pick";
    hl.position.y = 0.06; hl.visible = false;
    const lines = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshStandardMaterial({ map: tex.lines, transparent: true, depthWrite: false, roughness: 0.9, envMapIntensity: 0.2 }));
    lines.position.y = 0.045; lines.receiveShadow = true;
    level.add(floor, lines, hl);
    const labels = L.units.map((u) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      sp.position.set(u.at[0], CUT_AT + 1.4, u.at[1]); sp.scale.set(7.2, 1.8, 1); sp.renderOrder = 5; sp.visible = false; sp.userData.unit = u;
      level.add(sp);
      return sp;
    });

    // where a visitor stands to look out from each home: on its balcony, facing away from the tower. Kept as an angle
    // round the floor (th) and the way they face (fa), in order round the tower, so the view can step on to the next home's side.
    const openScreens = (kMid < f0 ? [] : screenLines(kMid, base)).map((q) => q.pts);
    const stand = {}, ring = [], o = TOWERS.find((q) => q !== t);
    for (const u of L.units) {
      const [ux, uz] = u.at, side = Math.abs(ux) / hw > Math.abs(uz) / hd;
      const ex = side ? Math.sign(ux) * (hw - 0.6) : ux, ez = side ? uz : Math.sign(uz) * (hd - 0.6), th = Math.atan2(ex, ez);
      const spot = { th, fa: th + turnTo(th, side ? Math.sign(ux) * Math.PI / 2 : uz > 0 ? 0 : Math.PI) };
      // a screen of its balcony straight ahead: a step or two along the railing, so the view goes past it
      const ahead = (q) => { const [x, z] = edgeAt(t, q, 0.6, midLine), dx = Math.sin(spot.fa), dz = Math.cos(spot.fa); return Math.min(9, ...openScreens.flat().map(([a, b]) => ((a - x) * dx + (b - z) * dz > -0.5 ? Math.abs((a - x) * dz - (b - z) * dx) : 9))); };
      if (ahead(th) < 0.6) { let d = 0; while (d < 0.2 && ahead(th + d) < 1 && ahead(th - d) < 1) d += 0.01; spot.th += ahead(th + d) >= 1 ? d : -d; }
      ring.push(spot);
      // of the homes of one type, the visitor is shown the one that looks away from the other tower
      const open = (Math.sin(spot.fa + t.rot) * (t.x - o.x) + Math.cos(spot.fa + t.rot) * (t.z - o.z)) / Math.hypot(t.x - o.x, t.z - o.z);
      if (!stand[u.type] || open > stand[u.type].open + 0.01) { stand[u.type] = spot; spot.open = open; spot.unit = u; }
    }
    ring.sort((a, b) => a.th - b.th);

    // the walk-through starts just inside the front door of the chosen type of home, looking into it
    const start = {};
    for (const type in stand) { const u = stand[type].unit; start[type] = { x: u.door[0], z: u.door[1], a: u.face }; }
    const ceil = new THREE.Mesh(plate(skinRing, tex.uv), lightOf(new THREE.MeshBasicMaterial({ map: tex.ceil, side: THREE.BackSide, transparent: true, opacity: 0, toneMapped: false })));
    ceil.position.y = WH - 0.04; ceil.visible = false;
    // the slab overhead is not drawn, but it keeps the sun off the floor, so daylight comes in through the glass alone
    const lid = new THREE.Mesh(plate(skinRing), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    lid.position.y = WH + 0.02; lid.castShadow = true; lid.visible = false;
    // furniture, doors, lifts, skirting and window frames, standing where the architect drew them
    yield; const fit = yield* fitOutSteps({ L, clipped, WH, CUT_AT }), furn = fit.group; yield;
    level.add(ceil, lid, furn); if (base) level.add(rods);
    // the numbers beside the front doors, and the boards by the lifts and in the corridors that say which way they run
    const signs = floorSigns({ L, clipped, small, first: t === TOWERS[0] ? [[1.6, 1.68, 1, 0], [1.6, -5, 0, -1], [0.6, 7, 0, 1]] : [[1.6, -2.85, 1, 0], [1.6, -8.6, 0, -1], [1.6, 4.4, 0, 1]] });
    level.add(signs.mesh);
    // the glass of the floor on its own, just inside its frames, drawn only to find where the windows of a realistic room are (lookOut)
    const pane = new THREE.Mesh(shell(grow(glassRing, -0.045), 0, WH), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const paneIs = (v) => (r, s, c, g, m) => { if (m.uniforms?.pane) { m.uniforms.pane.value = v; m.uniformsNeedUpdate = true; } };
    pane.visible = false; pane.onBeforeRender = paneIs(1); pane.onAfterRender = paneIs(2); level.add(pane);

    if (L.under) {   // the upper floor of the duplexes: the edge of the slab round what is open, and the balustrades along it
      const lining = boxed(clipped({ color: "#f1ebe1", roughness: 0.95, side: THREE.DoubleSide }), "plaster", { relief: 0.7, tint: 0.4, near: 4, far: 22 }), rail = clipped({ color: "#1b1b1d", roughness: 0.5, metalness: 0.35 }), clear = clipped({ color: "#dfe8e8", roughness: 0.05, metalness: 0.2, envMapIntensity: 1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
      const drop = ys[25 + 5] - ys[24 + 5] - WH + 0.05; level.add(lit(new THREE.Mesh(mergeAll(L.under.map(([a, b, c, d]) => shell([[a, b], [c, b], [c, d], [a, d]], -drop, 0.03))), lining)));
      const bar = (x0, z0, x1, z1, y, h, w, mat) => { const m = lit(new THREE.Mesh(box, mat)); m.position.set((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2); m.scale.set(Math.max(w, x1 - x0), h, Math.max(w, z1 - z0)); m.castShadow = mat === rail; level.add(m); };
      for (const [x0, z0, x1, z1] of L.fences) { bar(x0, z0, x1, z1, 0.03, 1.05, 0.014, clear); bar(x0, z0, x1, z1, 1.08, 0.035, 0.05, rail); }
      fit.solids.push(...L.voids);
    }
    const wallCap = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: tex.wall, transparent: true, alphaTest: 0.4, toneMapped: false })); wallCap.visible = false; g.add(wallCap);
    for (const m of [tex.floor, tex.kinds, tex.wall, tex.ceil, ...Object.values(tex.pick)]) { renderer.initTexture(m); if (!base) yield; }
    const l8 = (x1, z1, x2, z2) => { const l = Math.hypot(x2 - x1, z2 - z1), X = x1 + ((x2 - x1) / l) * 8, Z = z1 + ((z2 - z1) / l) * 8; return [Math.min(x1, X) - 0.15, Math.min(z1, Z) - 0.15, Math.max(x1, X) + 0.15, Math.max(z1, Z) + 0.15]; };
    return { key, L, tex, field, level, hl, hlType: "", labels, wallCap, stand, ring, start, ceil, lid, furn, fit, signs, lines, floorM: floor, pane, finWalls: L.fins.map((f) => l8(...f)), near: null, guest: undefined, spots: null, stoodAt: -1, air: !base && L.glass.length > 4 ? indoorsOf(t, L.glass) : null };
    }
    const basePlan = runSteps(makePlan(L, "base", Math.round((f0 + kTop) / 2)));

    return { t, ti, club, openLevel, screenSolids, finRects, screens: [], H, slabCap, edge, cut: tcut, above: tabove, ghost, band, tag, tagText: "", ringFor, lineAt, plateAt, edgeFor: edgeAt2, kAt: -1, liner: linerMat, glass: tglass, hh: 0, rails, rods, f0, railAt: -1, plans: new Map([["base", basePlan]]), makePlan, ...basePlan };
  });

  // ---- every level its own plan ----
  // Made just before it is needed, a few milliseconds in each frame, and kept while there is room; the oldest is thrown away.
  let planData = null, planAsked = false, job = null, names = {}, wantKey = "", wantAt = 0;
  const KEEP = SMALL ? 2 : 5, used = [];
  const loadPlans = () => { if (planAsked) return; planAsked = true; import("./plans-levels.js?v=4").then((m) => (planData = m.LEVEL_PLANS)).catch(() => (planData = {})); };
  function dropPlan(T, key) {
    const b = T.plans.get(key), mats = new Set(); T.plans.delete(key);
    const shared = (g) => g === T.floorM.geometry || g === T.ceil.geometry || g === b.floorM.geometry || g === b.ceil.geometry;
    for (const top of [b.level, b.wallCap]) { top.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !shared(o.geometry)) o.geometry.dispose(); for (const m of [].concat(o.material || [])) if (m !== T.liner) mats.add(m); }); top.removeFromParent(); }
    for (let i = glows.length - 1; i >= 0; i--) if (mats.has(glows[i][0])) glows.splice(i, 1);
    for (const m of mats) m.dispose();
    for (const x of [b.tex.floor, b.tex.kinds, b.tex.lines, b.tex.wall, b.tex.ceil, b.field.map, b.air?.map, b.signs.mesh.material.map, ...Object.values(b.tex.pick)]) x?.dispose();
  }
  // whether the plan of a floor is ready; if not, some more of it is made
  function ready(T, key, ms) {
    const need = (MATES[key] ? [key, MATES[key][0]] : [key]).filter((k) => !T.plans.has(k));
    if (!need.length) { for (const k of [key, MATES[key]?.[0]]) if (k && k !== "base") { const i = used.findIndex((u) => u.T === T && u.key === k); if (i >= 0) used.push(...used.splice(i, 1)); } return true; }
    loadPlans(); if (!planData) return false;
    if (!planData[need[0]]) return true;   // it could not be fetched: the plan that is there stays
    if (!job) { const e = PLAN_INDEX.find((q) => q.id === need[0]); job = { T, key: need[0], steps: T.makePlan(levelLayout(T.t, need[0], planData), need[0], 5 + Math.round((e.from + e.to) / 2)) }; }   // one begun for another floor is finished first
    const t0 = performance.now(); let step;
    try { do step = job.steps.next(); while (!step.done && performance.now() - t0 < ms); } catch (e) { console.error("plan " + job.key, e); planData[job.key] = null; job = null; return false; }   // a level that cannot be made keeps the plan that is there
    if (!step.done) return false;
    const b = step.value, last = job; last.T.plans.set(last.key, b); used.push({ T: last.T, key: last.key }); job = null; nameLabels([b]);
    while (used.length > KEEP) { const i = used.findIndex((u) => u.key !== u.T.key && u.key !== MATES[u.T.key]?.[0] && !(u.T === T && (u.key === key || u.key === MATES[key]?.[0]))); if (i < 0) break; const [u] = used.splice(i, 1); dropPlan(u.T, u.key); }
    return need.length < 2 && last.T === T && last.key === need[0];
  }
  const SWAP = ["hlType", "near", "guest", "spots", "stoodAt", "finWalls"];
  function swapPlan(T, key) {
    const was = T.plans.get(T.key), b = T.plans.get(key), old = T.fit.lifts;
    if (was) { for (const k of SWAP) was[k] = T[k]; was.level.visible = was.wallCap.visible = false; }
    if (T.mate) { T.mate.level.visible = false; T.mate = null; }
    Object.assign(T, b); T.near = T.spots = null; T.kAt = -1;
    // the lifts are the same lifts: a door held shut for a ride stays shut
    T.fit.lifts.forEach((l, i) => { l.hold = old[i].hold; l.open = old[i].open; for (const m of l.panels) m.position.x = m.userData.k * (l.ow / 4 + l.open * l.ow * 0.48); });
    const m = MATES[key]; if (m && T.plans.has(m[0])) T.mate = Object.assign(T.plans.get(m[0]), { away: m[1] });
  }
  // A visitor inside stays on the floor that is drawn until the plan of the next one is ready; then the picture of the old floor fades off the new one
  let walkedIn = false, seen = null, snap = false, holding = false, lastPick = null, climbTo = null;
  function holdFloor(p) {
    snap = holding = false; if (!p) { seen = null; for (const T of towers) if (T.key !== "base") swapPlan(T, "base"); return (lastPick = p); }
    if (p.podium && !ride) { seen = null; return (lastPick = p); }
    const T = towers[p.tower], k = p.podium ? "" : planAt(p.tower, p.floor), now = performance.now(), at = p.tower + ":" + p.floor;
    if (p.podium) return (lastPick = p);
    if (at !== wantKey) { wantKey = at; wantAt = now; }
    const inside = p.walk || p.view, done = T.plans.has(k) || (ride ? now - wantAt > 150 : inside) || p.open || now - wantAt > 300 ? ready(T, k, inside || ride ? 16 : p.open ? 12 : 6) : false;
    if (ride && !done && lastPick) { holding = true; return lastPick; }
    if (inside && !done && !seen && !ride) return lastPick?.podium && walking ? lastPick : (lastPick = { ...p, walk: false, view: false, open: true });   // the door opens once the level is ready
    if (ride || !p.walk || !walking || strolling || !seen || seen.tower !== p.tower) { seen = p.walk ? { tower: p.tower, floor: p.floor, type: p.type } : null; return (lastPick = p); }
    if (seen.floor !== p.floor && k !== T.key) {
      if (seen.shot) { seen = { tower: p.tower, floor: p.floor, type: p.type }; snap = true; return (lastPick = p); }
      seen.want = done; return (lastPick = { ...p, floor: seen.floor, type: seen.type });
    }
    seen = { tower: p.tower, floor: p.floor, type: p.type }; return (lastPick = p);
  }
  // the stairs of a duplex home: up or down to its other floor
  function climb(st) {
    if (climbTo || ride || !lastPick || (seen && seen.want)) return;
    climbTo = st; goal = hopTo = null; api.onFloor?.(lastPick.floor + st.go);
  }
  const stairUnder = (T) => {
    for (const st of T.L.stairs || []) {
      const dx = wx - st.x, dz = wz - st.z, out = dx * st.out[0] + dz * st.out[1], across = Math.abs(dx * st.out[1]) + Math.abs(dz * st.out[0]); if (across > st.half || out < -0.1 || out > 0.42) continue;
      const to = goal && goal.x > st.rect[0] && goal.x < st.rect[2] && goal.z > st.rect[1] && goal.z < st.rect[3];
      if (to || ((keys.f || steerF > 0) && -(Math.sin(wa) * st.out[0] + Math.cos(wa) * st.out[1]) > 0.6)) return st;
    }
    return null;
  };

  function setText(list) { names = list; nameLabels(towers.flatMap((T) => [...T.plans.values()])); }
  function nameLabels(all) {
    const made = {};
    for (const T of all) for (const sp of T.labels) {
      const u = sp.userData.unit, text = `${names[u.type] || u.type} · ${u.area} ${names.m2 || "m²"}`;
      made[text] ||= labelTex(text);
      sp.material.map?.dispose?.();
      sp.material.map = made[text]; sp.material.needsUpdate = true;
    }
  }

  // ---- Free rotation: drag anywhere on the picture ---------------------------
  let yaw = 0, pitch = 0, lookYaw = 0, lookPitch = 0, looking = false, drag = null, active = false;
  // zoom: 1 as the page frames it; above 1 the camera backs away until the whole tower is in view, below 1 it comes in
  // closer (inside a home, the view narrows). It goes back to 1 whenever the way of looking changes.
  let zoom = 1, zoomGoal = 1, zoomMode = "";
  const pinch = new Map(), zoomBy = (f) => { zoomGoal = clamp(zoomGoal * f, 0.35, 4); };
  // the lens: + and - step through five, as on a full-frame camera (24 mm high, 36 on an upright screen). Until one is chosen the page's own
  // is on: about the 16 inside and the 35 outside. The camera stays where it is; only what it takes in changes.
  const LENS = [10, 16, 35, 50, 70], lensOwn = () => (walking || looking ? 16 : 35), lensFov = (mm) => (2 * Math.atan((W < Hh && !walking && !looking ? 18 : 12) / mm) * 180) / Math.PI;   // indoors an upright screen keeps the height of a level one: wider, and things by the edge are drawn out

  let lensOn = 0, lensNow = 0;
  // walking a floor: where the visitor stands (metres from the centre of the plate), which way they face, and where they were asked to go
  let liftAt = -1, liftT = null, ride = null;   // the lift car the visitor stands in; a ride under way: { T, car, go, stage, t }
  let strolling = false, wasOut = false, blink = 0, outY = DECK + 1.62, arrive = -1;   // out on the podium; just gone in or out; the blink that covers it; eye height there; the tower whose lift brought them
  let walking = false, wx = 0, wz = 0, wa = 0, wp = 0, goal = null, faceTo = null, walkKey = "", steerF = 0, steerT = 0, lastTap = null;
  // the realistic rooms: the home's spots (with plan metres lx, lz), the one stood on, the one just left (offered
  // again once the visitor is well clear of it), the one in the picture, how far it has faded in, how long still
  let realKey = "", realSpots = [], ringSpots = [], realAt = null, realLeft = null, realShown = null, realK = 0, realIdle = 0, realBusy = false;
  // one press on a spot, on its ring or on its sign, goes straight there: what is on the screen is held as a still, the
  // visitor is stood exactly where the picture was taken, facing as it does, and the still fades off the new room
  let landing = "", hopTo = null, veilK = 0, veilNew = false, spotHome = "", ringTags = [];
  const veil = document.createElement("canvas"), veilInk = veil.getContext("2d");
  veil.id = "veil"; veil.setAttribute("aria-hidden", "true"); canvas.after(veil);
  function goSpot(s, x = W / 2, y = Hh / 2) {
    if (!s || !walking || ride || (s === realAt && !hopTo)) return;
    if (s.climb) return climb(s.climb);
    hopTo = { s, at: performance.now() }; goal = null; faceTo = null; veil.style.transformOrigin = `${x}px ${y}px`;
    if (!s.asked) fetchReal(s);
  }
  // the ring under a press: its disc or the light that stands on it, on the screen, so a far one is as easy to press as a near one
  const pin = new THREE.Vector3();
  function ringAt(x, y) {
    let best = null, bd = 1;
    rings.forEach((r, i) => {
      if (!r.visible) return;
      const at = (h) => { pin.copy(r.position); pin.y += h; pin.project(camera); return pin.z < 1 ? [(pin.x + 1) / 2 * W, (1 - pin.y) / 2 * Hh] : null; };
      const a = at(0), b = at(0.75); if (!a || !b) return;
      const far = r.position.distanceTo(camera.position), R = Math.max(24, 0.5 * (Hh / 2) * camera.projectionMatrix.elements[5] / far);
      const k = clamp(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / Math.max(1, (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)), d = Math.hypot(x - a[0] - k * (b[0] - a[0]), y - a[1] - k * (b[1] - a[1])) / R;
      if (d < bd) { bd = d; best = ringSpots[i]; }
    });
    return best;
  }
  const keys = {}, KEYS = { ArrowUp: "f", KeyW: "f", ArrowDown: "b", KeyS: "b", ArrowLeft: "tl", ArrowRight: "tr", KeyA: "sl", KeyD: "sr" };
  const api = { onDouble: null, onSplash: null };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const aimRay = (x, y) => { ndc.set((x / W) * 2 - 1, 1 - (y / Hh) * 2); ray.setFromCamera(ndc, camera); return ray.ray; };
  // which tower and floor is under a point on the screen
  function hit(x, y) {
    const r = aimRay(x, y);
    let best = null;
    TOWERS.forEach((t, i) => {
      const c = Math.cos(t.rot), sn = Math.sin(t.rot), H = t.H;
      const ox = (r.origin.x - t.x) * c - (r.origin.z - t.z) * sn, oz = (r.origin.x - t.x) * sn + (r.origin.z - t.z) * c;
      const dx = r.direction.x * c - r.direction.z * sn, dz = r.direction.x * sn + r.direction.z * c;
      let t0 = 0, t1 = Infinity;
      for (const [o, d, lo, hi] of [[ox, dx, -t.w / 2, t.w / 2], [r.origin.y, r.direction.y, 0, H], [oz, dz, -t.d / 2, t.d / 2]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return; continue; }
        const a = (lo - o) / d, b = (hi - o) / d;
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1 && (!best || t0 < best.at)) best = { tower: i, at: t0, floor: floorOf(t, r.origin.y + r.direction.y * t0) };
    });
    const k = (DECK - r.origin.y) / r.direction.y;   // the podium's deck, where no tower stands in front of it
    if (k > 0 && (!best || k < best.at) && inPoly(deck.rim, r.origin.x + r.direction.x * k, r.origin.z + r.direction.z * k)) best = { tower: -1, at: k, floor: 0 };
    const g = -r.origin.y / r.direction.y;           // and the open ground beside it
    if (g > 0 && (!best || g < best.at) && plaza.heightAt(r.origin.x + r.direction.x * g, r.origin.z + r.direction.z * g) !== null) best = { tower: -2, at: g, floor: 0 };
    return best;
  }
  // ctrl + wheel (and a trackpad's pinch, which arrives as one) zooms; inside a home, where the page does not scroll, the plain wheel does
  addEventListener("wheel", (e) => {
    if (!active || !(e.ctrlKey || walking || looking) || (e.target instanceof Element && e.target.closest("#menu,.modal,.panel,.dock,#planCard"))) return;
    e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.01 : 0.0025)));
  }, { passive: false });
  // two fingers on a touch screen: pinch to zoom
  addEventListener("pointerdown", (e) => { if (active && e.pointerType === "touch") pinch.set(e.pointerId, [e.clientX, e.clientY]); });
  addEventListener("pointermove", (e) => {
    if (!pinch.has(e.pointerId)) return;
    const was = [...pinch.values()], d0 = was.length === 2 ? Math.hypot(was[0][0] - was[1][0], was[0][1] - was[1][1]) : 0;
    pinch.set(e.pointerId, [e.clientX, e.clientY]);
    if (was.length !== 2) return;
    const now = [...pinch.values()], d1 = Math.hypot(now[0][0] - now[1][0], now[0][1] - now[1][1]);
    if (d0 > 10 && d1 > 10) { zoomBy(d0 / d1); drag = null; }   // two fingers apart: in; together: out
  });
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, (e) => pinch.delete(e.pointerId));
  addEventListener("touchmove", (e) => { if (active && e.touches.length === 2 && !(e.target instanceof Element && e.target.closest(".panel,.dock,.modal,#menu"))) e.preventDefault(); }, { passive: false });
  addEventListener("pointerdown", (e) => {
    if (!active || pinch.size > 1 || !(e.target instanceof Element) || e.target.closest("button,a,input,label,.panel,.dock,#planCard,#modes,#sky,#sides,#pad,#car,.modal,#top,footer")) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, mouse: e.pointerType === "mouse", moved: 0 };
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (walking) {   // inside the floor: turn the head
      wa += dx * 0.004; faceTo = null;
      wp = clamp(wp + dy * 0.003, -1.1, 1.42);   // down to the feet, and up to the sky
    } else if (looking) {   // on the balcony: turn the head
      lookYaw = clamp(lookYaw + dx * 0.003, -1.5, 1.5);
      lookPitch = clamp(lookPitch + dy * 0.0024, -0.5, 1.45);   // down to the feet, and up to the sky
    } else {
      yaw -= dx * 0.0065;
      if (drag.mouse) pitch = clamp(pitch + dy * 0.004, -0.32, 1.32);   // all the way up to looking straight down
    }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  addEventListener("pointerup", (e) => {
    const d = drag;
    drag = null;
    if (!d || e.pointerId !== d.id || d.moved > 8) return;
    const now = performance.now(), twice = lastTap && now - lastTap.at < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 34;
    lastTap = twice ? null : { at: now, x: e.clientX, y: e.clientY };
    if (walking) {   // a press on a ring goes straight to its room; one on the floor walks there
      const on = ringAt(e.clientX, e.clientY); if (on) return goSpot(on, e.clientX, e.clientY);
      hopTo = null;
      const r = aimRay(e.clientX, e.clientY), y0 = camera.position.y - 1.57;
      if (r.direction.y > -0.04) return;
      if (strolling) {   // the deck has several heights: the first floor the press meets
        if (yard === deck && !noMotion) { const far = ripples.meets(r); if (far > 0 && far < 40) { ripples.hit(r.direction.x, r.direction.z); return; } }   // a press on the ball sends it off
        for (const y of yard === deck ? [podium.pools.big, podium.pools.small] : []) {   // a press on the water splashes, and the visitor wades there
          const k = (y - r.origin.y) / r.direction.y, X = r.origin.x + r.direction.x * k, Z = r.origin.z + r.direction.z * k;
          if (k > 0 && k < 40 && ripples.wet(X, Z) === (y === podium.pools.big ? 2 : 1)) { if (!noMotion) ripples.splash(X, Z, 0.75); goal = { x: X - yard.at.x, z: Z - yard.at.z, stuck: 0 }; return; }
        }
        for (const y of yard.levels) {
          const k = (y - r.origin.y) / r.direction.y, X = r.origin.x + r.direction.x * k, Z = r.origin.z + r.direction.z * k, at = k > 0 && k < 60 ? yard.heightAt(X, Z) : null;
          if (at !== null && Math.abs(at - y) < 0.08) { goal = { x: X - yard.at.x, z: Z - yard.at.z, stuck: 0 }; return; }
        }
        return;
      }
      const k = (y0 - r.origin.y) / r.direction.y, c = Math.cos(focus.rot), sn = Math.sin(focus.rot);
      const X = r.origin.x + r.direction.x * k - focus.x, Z = r.origin.z + r.direction.z * k - focus.z, lx = X * c - Z * sn, lz = X * sn + Z * c;
      if (k < 45 && edgeDist(focus, lx, lz, lineOf(towers[TOWERS.findIndex((t) => t.x === focus.x && t.z === focus.z)] || towers[0])) < 0) goal = { x: lx, z: lz, stuck: 0 };
    } else if (twice) api.onDouble?.(hit(e.clientX, e.clientY));   // a double press on a level goes straight inside it
  });
  addEventListener("pointercancel", () => (drag = null));
  addEventListener("keydown", (e) => {
    const k = KEYS[e.code];
    if (!walking || !k || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof Element && e.target.closest("input,textarea,select"))) return;
    keys[k] = true; goal = hopTo = null; e.preventDefault();
  });
  addEventListener("keyup", (e) => { const k = KEYS[e.code]; if (k) keys[k] = false; });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
  // keeps the visitor clear of the walls and inside the balustrade. Every level has its own balcony line, so the edge is the one
  // of the level stood on, and a visitor can come up to its railing: REACH metres from the slab's edge, which the rail stands 70 mm past
  const REACH = 0.28, lineOf = (T) => T.ringFor(Math.max(1, T.kAt));
  // whether a visitor can stand at a point of a floor, doors taken as open; walls and furniture are looked up by square metre
  function canStand(T, x, z) {
    const at = (T.near ||= (() => { const m = new Map(), put = (rects, R) => { for (const q of rects) { const e = [...q, R - 0.02]; for (let i = Math.floor(q[0] - R); i <= Math.floor(q[2] + R); i++) for (let j = Math.floor(q[1] - R); j <= Math.floor(q[3] + R); j++) { const k = i * 1000 + j; m.has(k) ? m.get(k).push(e) : m.set(k, [e]); } } }; put(T.fit.solids, 0.16); put(T.L.walls, 0.27); put(T.finWalls, 0.2); return m; })());
    for (const [x0, z0, x1, z1, R] of at.get(Math.floor(x) * 1000 + Math.floor(z)) || []) { const dx = x - clamp(x, x0, x1), dz = z - clamp(z, z0, z1); if (dx * dx + dz * dz < R * R) return false; }
    for (const [x0, z0, x1, z1] of T.screens) if (Math.hypot(x - clamp(x, x0, x1), z - clamp(z, z0, z1)) < 0.14) return false;
    return edgeDist(T.t, x, z, lineOf(T)) + REACH < 0.02;
  }
  function keepClear(T, x, z, way) {   // way: on a way that was found clear, only shut doors stop them
    const d0 = 0.05, gates = T.fit.gates(), e = lineOf(T);
    const clear = (rects, R) => {
      for (const [x0, z0, x1, z1] of rects) {
        const cx = clamp(x, x0, x1), cz = clamp(z, z0, z1), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
        if (d >= R) continue;
        if (d > 1e-4) { x = cx + (dx / d) * R; z = cz + (dz / d) * R; }
        else {   // inside it: out by its nearest face
          const m = Math.min(x - x0, x1 - x, z - z0, z1 - z);
          if (m === x - x0) x = x0 - R; else if (m === x1 - x) x = x1 + R; else if (m === z - z0) z = z0 - R; else z = z1 + R;
        }
      }
    };
    for (let n = 0; n < 3; n++) {
      clear(gates, 0.27);          // doors that are shut
      if (way) continue;
      clear(T.fit.solids, 0.16);   // furniture, with a little less room kept than from a wall
      clear(T.L.walls, 0.27); clear(T.finWalls, 0.2); clear(T.screens, 0.16);
      const over = edgeDist(T.t, x, z, e) + REACH;
      if (over > 0) {
        const nx = edgeDist(T.t, x + d0, z, e) - edgeDist(T.t, x - d0, z, e), nz = edgeDist(T.t, x, z + d0, e) - edgeDist(T.t, x, z - d0, e), l = Math.hypot(nx, nz) || 1;
        x -= (nx / l) * over; z -= (nz / l) * over;
      }
    }
    return [x, z];
  }

  // The rooms of each home, one press away. Where the floor has no places picked by hand (real360.js), they are read from what stands in the
  // rooms: a bed, a sofa, a cooker, a toilet. The visitor is put where a person would stop to look: in front of it, with room round them.
  function roomSpots(T, units) {
    const t = T.t, L = T.L, c = Math.cos(t.rot), sn = Math.sin(t.rot), F = [[0, 1], [-1, 0], [0, -1], [1, 0]], out = [], sees = T.field.sees, free = (x, z) => canStand(T, x, z);
    for (const u of units) {
      const mine = L.pieces.filter((p) => inPoly(u.poly, p[1], p[2])), of = (...k) => mine.filter((p) => k.includes(p[0])).sort((a, b) => b[3] * b[4] - a[3] * a[4]), done = {};
      const add = (name, x, z, wa, more) => { const n = (done[name] = (done[name] || 0) + 1); out.push({ id: u.no + "-" + name + n, name, pos: [t.x + x * c + z * sn, t.z - x * sn + z * c], yaw: Math.PI - wa - t.rot, plain: true, home: u.no, ...more }); };
      const elbow = (x, z) => { let n = 0; for (let a = 0; a < 8; a++) if (free(x + Math.sin(a * 0.785) * 0.4, z + Math.cos(a * 0.785) * 0.4)) n++; return n / 8; };
      // through a doorway is not from inside the room
      const through = (x, z, X, Z) => L.doors.some(([a, b, c, d]) => { for (let k = 0; k <= 1; k += 0.04) { const u0 = x + (X - x) * k, v0 = z + (Z - z) * k; if (u0 > a - 0.02 && u0 < c + 0.02 && v0 > b - 0.02 && v0 < d + 0.02) return true; } return false; });
      const byDoor = (x, z, X, Z) => L.doors.reduce((n, [a, b, c, d, hx, hz, dx, dz]) => {   // a door opens for whoever stands near it: its leaf should not swing across the view
        if (Math.hypot((a + c) / 2 - x, (b + d) / 2 - z) > 1.7) return n; let hit = Math.hypot((a + c) / 2 - x, (b + d) / 2 - z) < 1 ? 0.7 : 0;
        const l = Math.max(c - a, d - b), cr = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px), ex = hx + dx * l, ez = hz + dz * l;
        for (const w of [-0.6, 0, 0.6]) { const TX = X + w * (Z - z) / 2, TZ = Z - w * (X - x) / 2; if (cr(x, z, TX, TZ, hx, hz) * cr(x, z, TX, TZ, ex, ez) < 0 && cr(hx, hz, ex, ez, x, z) * cr(hx, hz, ex, ez, TX, TZ) < 0) hit += 1; }
        return n + hit; }, 0);
      // looking in through a narrow opening is not from inside the room either
      const narrow = (x, z, X, Z) => { const l = Math.hypot(X - x, Z - z) || 1, nx = (-(Z - z) / l) * 0.65, nz = ((X - x) / l) * 0.65; for (let q = 0.4; q < l - 0.5; q += 0.25) { const a = x + ((X - x) * q) / l, b = z + ((Z - z) * q) / l; if (!sees(a, b, a + nx, b + nz) && !sees(a, b, a - nx, b - nz)) return 1.6; } return 0; };
      // the best place to look at a piece from: `far` metres off, in front of it
      const look = (p, far) => {
        const [, px, pz, w, d, back] = p, f = F[Math.round(back) % 4], tx = px + (f[0] * w) / 2 + f[0] * 0.05, tz = pz + (f[1] * d) / 2 + f[1] * 0.05, all = [];
        for (let x = px - 3.6; x <= px + 3.6; x += 0.3) for (let z = pz - 3.6; z <= pz + 3.6; z += 0.3) { const k = Math.hypot(x - px, z - pz); if (k < 0.7 || k > 3.8) continue; all.push([-Math.abs(k - far) + (0.8 * ((x - px) * f[0] + (z - pz) * f[1])) / k, x, z]); }
        all.sort((a, b) => b[0] - a[0]); let best = null;
        for (const [m, x, z] of all) { if (best && m + 0.9 < best[0]) break; if (!inPoly(L.glass, x, z) || !inPoly(u.poly, x, z) || !free(x, z) || !sees(x, z, tx, tz) || through(x, z, tx, tz)) continue; const v = m + 0.9 * elbow(x, z) - byDoor(x, z, tx, tz) - narrow(x, z, tx, tz); if (!best || v > best[0]) best = [v, x, z]; }
        return best && [best[1], best[2], Math.atan2(px - best[1], pz - best[2])];
      };
      const rooms = (list, gap) => list.filter((p, i) => !list.slice(0, i).some((q) => Math.hypot(p[1] - q[1], p[2] - q[2]) < gap && sees(p[1] + F[Math.round(p[5]) % 4][0] * 0.5, p[2] + F[Math.round(p[5]) % 4][1] * 0.5, q[1] + F[Math.round(q[5]) % 4][0] * 0.5, q[2] + F[Math.round(q[5]) % 4][1] * 0.5)));
      let main = null; const baths = (p) => mine.filter((q) => /bath|vanity/.test(q[0]) && Math.hypot(q[1] - p[1], q[2] - p[2]) < 2.6).reduce((n, q) => n + q[3] * q[4], 0);   // the larger bathrooms first
      if (u.type === "office") for (const p of of("table").slice(0, 1)) { const q = look(p, 2.4); if (q) add("rOffice", ...(main = q)); }
      if (u.type !== "studio" && u.type !== "office") rooms(of("sofa"), 5).slice(0, 3).forEach((p) => { const q = look(p, 2.8); if (q) { main ||= q; add(done.rLiving ? "rLiving2" : "rLiving", ...q); } });
      rooms(of("bed"), 3).forEach((p, i) => { const q = look(p, 2.7); if (q) { main ||= q; add(u.type === "studio" ? "rStudio" : i ? "rBed" + (i + 1) : "rBedroom", ...q); } });
      [...mine.filter((p) => p[0] === "counter" && (p[6] === "hob" || p[6] === "cook")), ...of("counter").filter((p) => u.type !== "office" && Math.max(p[3], p[4]) > 0.5)].some((p) => { const q = look(p, 1.7); if (q) add("rKitchen", ...q); return !!q; });
      of("toilet").sort((a, b) => baths(b) - baths(a)).forEach((p) => { if (done.rBath > 1) return; const q = look(p, 1.5); if (q) add("rBath", ...q); });
      for (const p of of("billiard")) { const q = look(p, 2.6); if (q) add("rBilliard", ...q); }
      for (const p of of("jacuzzi")) { const q = [0, 1, 2, 3].map((b) => { const f = F[b], x = p[1] + f[0] * 2, z = p[2] + f[1] * 2; return [x, z, Math.atan2(-f[0], -f[1])]; }).find(([x, z]) => free(x, z)); if (q) add("rSpa", ...q); }
      if (u.bal && T.kAt > 6) {   // the balcony outside the main room, looking out
        let best = null; const o = main || u.at, g = L.glass;
        g.forEach((a, i) => { const b = g[(i + 1) % g.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, sg = inPoly(g, (a[0] + b[0]) / 2 - uz * 0.2, (a[1] + b[1]) / 2 + ux * 0.2) ? 1 : -1, nx = uz * sg, nz = -ux * sg;
          for (let k = 0.6; k < l - 0.6; k += 0.4) { const x = a[0] + ux * k, z = a[1] + uz * k; if (!inPoly(u.poly, x - nx * 0.6, z - nz * 0.6)) continue; let deep = 0; while (deep < 2.4 && free(x + nx * (deep + 0.35), z + nz * (deep + 0.35))) deep += 0.05; if (deep < 0.1) continue;   // near the glass, looking out and along the side with more room
            const e = 0.35 + Math.min(deep * 0.35, 0.6), px = x + nx * e, pz = z + nz * e, run = (sg) => { let q = 0; while (q < 4 && free(px + ux * sg * (q + 0.1), pz + uz * sg * (q + 0.1))) q += 0.1; return q; }, L1 = run(1), L2 = run(-1), sd = L1 >= L2 ? 1 : -1, turn = 1.35 - Math.min(deep, 2.4) * 0.35;
            const v = Math.hypot(x - o[0], z - o[1]) - 2.5 * Math.min(deep, 1.6) - 0.6 * Math.max(L1, L2); if (!best || v < best[0]) best = [v, px, pz, Math.atan2(nx * Math.cos(turn) + ux * sd * Math.sin(turn), nz * Math.cos(turn) + uz * sd * Math.sin(turn))]; } });
        if (best) add("rBalcony", ...best.slice(1));
      }
      for (const st of L.stairs || []) if (inPoly(u.poly, st.x + st.out[0] * 0.5, st.z + st.out[1] * 0.5)) add(st.go > 0 ? "rUp" : "rDown", st.x + st.out[0] * 0.5, st.z + st.out[1] * 0.5, Math.atan2(-st.out[0], -st.out[1]), { climb: st });
    }
    return out;
  }
  function spotsOf(T) {
    if (T.spots) return T.spots;
    const own = T.key === "base" ? realOf(T.ti) : [], t = T.t, c = Math.cos(t.rot), sn = Math.sin(t.rot), local = (s) => { const dx = s.pos[0] - t.x, dz = s.pos[1] - t.z; return { ...s, lx: dx * c - dz * sn, lz: dx * sn + dz * c, tex: null, asked: !!s.plain }; }, by = own.map(local);
    return (T.spots = by.concat(roomSpots(T, T.L.units.filter((u) => !by.some((s) => inPoly(u.poly, s.lx, s.lz)))).map(local)));
  }
  const firstSpot = (T, type) => (T.key === "base" && REAL[T.ti + ":" + type] ? spotsOf(T).find((s) => s.home === T.ti + ":" + type) : spotsOf(T).find((s) => s.home === T.stand[type]?.unit.no && !s.climb));

  let W = 1, Hh = 1;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight; if (w === W && h === Hh) return;   // the canvas's own box: a phone can give old window sizes while its address bar moves or it is being turned
    W = w; Hh = h;
    renderer.setSize(W, Hh, false);
    corner.resize(W, Hh, renderer.getPixelRatio());
    camera.aspect = W / Hh;
    fov0 = camera.fov = W < Hh ? 50 : 38;
    camera.updateProjectionMatrix();
  }
  let fov0 = 38;
  resize();

  // A slow computer gets a softer picture rather than a jerky one: while frames come late the model is drawn with fewer
  // pixels, and with more again once there is time to spare. A realistic room costs little, so it is always drawn sharp.
  // Busy moments (a flight in, a change of level) are not judged, and a step up that proves too much is not soon tried again.
  let ease = 1, late = 1 / 60, easeAt = 0, easedAt = 0, calm = 0, patience = 2500, ratio = fullRatio;
  function pacePixels(gap, now, covered, busy) {
    calm = busy || covered || document.visibilityState !== "visible" || gap > 0.6 ? 0 : calm + gap;
    if (calm === 0) late = 1 / 45;
    else if (calm > 0.5) {
      late += (gap - late) * 0.12;
      if (now - easeAt > 700) {
        if (late > 1 / 24 && ease > 0.56) { if (now - easedAt < 3000) patience = Math.min(60000, patience * 3); ease = Math.max(0.55, ease * (late > 1 / 12 ? 0.7 : 0.85)); easeAt = easedAt = now; }
        else if (late < 1 / 38 && ease < 1 && now - easedAt > patience) { ease = Math.min(1, ease * 1.18); easeAt = easedAt = now; }
      }
    }
    const to = covered ? fullRatio : Math.max(0.6, fullRatio * ease);
    if (Math.abs(to - ratio) < 0.01) return;
    ratio = to; renderer.setPixelRatio(ratio); corner.resize(W, Hh, ratio);
  }

  // Every material is prepared ahead, while the towers are on show, so stepping inside does not stop the page: once as
  // drawn on the screen and once as drawn into the room's reflections. Materials are taken by how many planes cut them,
  // which the renderer only knows from what it drew last.
  let warmAt = 0, handed = false;
  function warm(only = scene) {
    const sets = new Map();
    only.traverse((o) => { for (const m of [].concat(o.material || [])) { const n = m.clippingPlanes?.length || 0, k = n + (m.clipIntersection ? "i" : ""); if (!sets.has(k)) sets.set(k, { n, both: m.clipIntersection, list: [] }); sets.get(k).list.push({ o }); } });
    const speck = new THREE.Scene(), geo = new THREE.PlaneGeometry(0.001, 0.001);
    for (const rt of [roomRT, null]) {
      renderer.setRenderTarget(rt, 0);
      for (const { n, both, list } of sets.values()) {
        const q = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, clippingPlanes: n ? Array.from({ length: n }, () => cut) : null, clipIntersection: !!both }));
        q.frustumCulled = false; speck.clear(); speck.add(q); renderer.render(speck, camera);
        const objects = [...new Set(list.map((e) => e.o))];
        renderer.compile({ traverse: (f) => objects.forEach(f), traverseVisible() {} }, camera, scene);
        q.material.dispose();
      }
    }
    renderer.setRenderTarget(null); geo.dispose();
  }

  // the way to a spot that was pressed: nothing if it can be walked straight, else the corners to turn at on the shortest way
  // round what stands between. free(x, z, X, Z): whether one may stand at x, z having come from X, Z. Doors count as open, for
  // they open to whoever walks up to them. A spot that cannot be reached is walked towards as near as one can get.
  function route(ax, az, bx, bz, free, C = 0.16) {   // C: the step it looks in; finer if nothing is found, for a narrow doorway
    const line = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.08); let X = x0, Z = z0; for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!free(x, z, X, Z)) return false; X = x; Z = z; } return true; };
    // standing too close to a railing or a piece of furniture to set off (a realistic spot by the balcony's edge): first the step that clears it
    if (!free(ax, az, ax, az)) for (const r of [0.15, 0.3, 0.45, 0.6]) for (let q = 0; q < 16; q++) {
      const x = ax + r * Math.cos(q * Math.PI / 8), z = az + r * Math.sin(q * Math.PI / 8);
      if (free(x, z, x, z)) { const R = route(x, z, bx, bz, free, C); if (R.sure) return { way: [[x, z], ...R.way], sure: true }; q = 16; }
    }
    const D = Math.hypot(bx - ax, bz - az), open = free(bx, bz, bx, bz), near = open ? 0.3 : 0.6;
    if (D < near || line(ax, az, bx, bz)) return { way: [], sure: true };
    const cells = new Map(), key = (i, j) => i * 4096 + j, first = { i: 0, j: 0, x: ax, z: az, g: 0, h: D, up: null }, heap = [first]; cells.set(0, first);
    const less = (a, b) => a.g + a.h * 1.15 < b.g + b.h * 1.15, push = (c) => { let k = heap.push(c) - 1; while (k) { const u = (k - 1) >> 1; if (!less(heap[k], heap[u])) break; [heap[k], heap[u]] = [heap[u], heap[k]]; k = u; } };
    const pull = () => { const c = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let k = 0; for (;;) { let m = 2 * k + 1; if (m >= heap.length) break; if (m + 1 < heap.length && less(heap[m + 1], heap[m])) m++; if (!less(heap[m], heap[k])) break; [heap[k], heap[m]] = [heap[m], heap[k]]; k = m; } } return c; };
    let best = first, end = null;
    for (let n = 0; heap.length && n < (C > 0.1 ? 30000 : 14000); n++) {
      const c = pull(); if (c.done) continue; c.done = true;
      if (c.h < best.h) best = c;
      if (c.h < near && (!open || line(c.x, c.z, bx, bz))) { end = c; break; }
      for (let q = 0; q < 8; q++) {
        const a = q * Math.PI / 4, di = Math.round(Math.cos(a)), dj = Math.round(Math.sin(a)), i = c.i + di, j = c.j + dj, K = key(i, j), g = c.g + C * Math.hypot(di, dj), was = cells.get(K);
        if (was && (was.done || was.no || was.g <= g)) continue;
        const x = ax + i * C, z = az + j * C;
        if (!free(x, z, c.x, c.z)) { if (!was && free(x, z, x, z) === false) cells.set(K, { no: true }); continue; }
        const t = { i, j, x, z, g, h: Math.hypot(bx - x, bz - z), up: c }; cells.set(K, t); push(t);
      }
    }
    if (!end && C > 0.1 && !strolling) return route(ax, az, bx, bz, free, 0.07);
    const pts = []; for (let c = end || best; c; c = c.up) pts.unshift([c.x, c.z]);
    const way = []; for (let k = 0; k < pts.length - 1;) { let m = Math.min(pts.length - 1, k + Math.round(13 / C)); while (m > k + 1 && !line(...pts[k], ...pts[m])) m = k + Math.max(1, Math.floor((m - k) * 0.8)); way.push(pts[m]); k = m; }
    return { way, sure: !!end };
  }

  // one frame of walking, from the keys, the pad or a spot pressed on the floor: how far to go, and whether by hand
  function stride(dt, still, free) {
    const f = ((keys.f ? 1 : 0) - (keys.b ? 1 : 0) + steerF) * still, side = ((keys.sr ? 1 : 0) - (keys.sl ? 1 : 0)) * still, turn = (keys.tl ? 1 : 0) - (keys.tr ? 1 : 0) + steerT;
    wa += turn * 1.9 * dt;
    // stopped on a ring with a `look`: the visitor is turned gently to what it is there to show, unless they turn or walk themselves
    if (faceTo !== null) { if (turn || f || side || goal) faceTo = null; else { const o = turnTo(wa, faceTo); wa += o * Math.min(1, 2.4 * dt); if (Math.abs(o) < 0.01) faceTo = null; } }
    if (f || side) goal = null;
    let mx = 0, mz = 0;
    if (goal) {
      if (!goal.way) Object.assign(goal, route(wx, wz, goal.x, goal.z, free));
      if (goal.real && ((!goal.sure && Math.hypot(goal.x - wx, goal.z - wz) > 1.2) || goal.stuck > 0.9)) {   // a ring no way leads to, as at the two corners behind the towers: there in a blink
        wx = goal.x; wz = goal.z; wa = Math.PI - goal.real.yaw - (strolling ? yard.at : focus).rot; blink = 1; realAt = realLeft = null; realK = 0; goal = null;
        return [0, 0, false];
      }
      const way = goal.way;
      while (way.length && Math.hypot(way[0][0] - wx, way[0][1] - wz) < 0.1) way.shift();
      const [tx, tz] = way[0] || [goal.x, goal.z], dx = tx - wx, dz = tz - wz, d = Math.hypot(dx, dz), step = Math.min(d, 3 * dt);
      if ((d < 0.12 && !way.length) || goal.stuck > 0.9) goal = null;   // there, or held up for most of a second
      else { mx = (dx / d) * step; mz = (dz / d) * step; wa += turnTo(wa, Math.atan2(dx, dz)) * Math.min(1, 3.5 * dt); }
    } else { mx = (Math.sin(wa) * f - Math.cos(wa) * side) * 2.7 * dt; mz = (Math.cos(wa) * f + Math.sin(wa) * side) * 2.7 * dt; }
    return [mx, mz, f || side];
  }

  const floorAt = (struct) => floorOf(TOWERS[0], struct * HTOP) - 1;

  // s: { vis, model, struct, pick, shift, lift, dir, mx }   vis fades the dark backdrop, model the model on it.
  // pick: null while the towers rise, or { tower, floor, type, open, top, walk, view, side, label } in the home finder:
  //   neither open nor view: the towers stand whole and a band of light marks the floor
  //   open: the chosen tower is cut at that floor, showing its plan      top: that plan seen from straight above
  //   walk: the visitor is inside the floor, at eye height               view: the visitor stands on that home's balcony;
  //                                                                       side steps round to the other faces of the tower
  let quiet = 0, live = false, h = 0, homeK = 0, openK = 0, viewK = 0, walkK = 0, topK = 0, cityK = 0, podK = 0, bandK = 0, bandY = 0, eyeY = 0, focus = TOWERS[0];
  let lastEl = 0, wasTop = false, vTh = 0, vHead = 0, lastT = 0;
  const look = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), tags = new Map();
  const smooth = (k) => k * k * (3 - 2 * k);
  function set(s) {
    if (s.vis < 0.004) {
      if (live) { live = false; active = false; looking = walking = strolling = wasOut = false; walkKey = ""; goal = hopTo = null; veilK = 0; veil.style.opacity = 0; drag = null; yaw = pitch = lookYaw = lookPitch = 0; canvas.style.opacity = shade.style.opacity = 0; canvas.style.visibility = "hidden"; document.body.classList.remove("cutting"); }
      return;
    }
    const p = holdFloor(s.pick), pod = !!p && !!p.podium, walk = !!p && !!p.walk, stroll = walk && pod, view = !!p && !!p.view && !walk && !pod, open = !!p && (!!p.open || walk) && !view, top = open && !walk && !!p.top;
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000);
    const gap = (now - lastT) / 1000, beats = Math.min(0.3, gap) * 60, pace = (k) => 1 - Math.pow(1 - k, beats);   // glides take the same time on a slow computer as on a fast one
    lastT = now;
    if (p) { prepare(); if (warmAt >= 0 && ++warmAt > 20) { warmAt = -1; warm(); } }
    if (!live) {
      live = true; canvas.style.visibility = "visible";
      h = p ? HTOP : s.struct * HTOP; homeK = p ? 1 : 0; openK = viewK = walkK = topK = bandK = 0; podK = pod ? 1 : 0; cityK = p && panoState === 2 ? 1 : 0;
      for (const T of towers) T.hh = h;
      if (p) bandY = eyeY = TOWERS[p.tower].ys[p.floor];
    }
    const moved0 = pod && yard !== (p.ground ? plaza : deck); if (moved0) yard = p.ground ? plaza : deck;
    const hop = walk && walking && (stroll !== wasOut || (stroll && moved0));   // from a floor out to the podium, or back in: a blink, not a flight through walls
    wasOut = strolling = stroll;
    if (!walk || hop) { hopTo = null; veilK = 0; }
    if (veilNew) veilNew = false; else veilK = Math.max(0, veilK - Math.min(gap, 0.05) / 0.6);   // it starts to fade only once the new room has been drawn
    veil.style.opacity = smooth(veilK); if (veilK && !noMotion) veil.style.transform = `scale(${1.1 - 0.1 * smooth(veilK)})`;
    if (hop) { blink = 1; realK = 0; realAt = realLeft = null; goal = null; } else blink = Math.max(0, blink - gap / 0.5);
    shade.style.opacity = s.vis; canvas.style.opacity = (s.model ?? s.vis) * (1 - smooth(blink));
    if (active !== s.vis > 0.5) { active = s.vis > 0.5; document.body.classList.toggle("cutting", active); }
    if (looking !== view) {
      looking = view; lookYaw = lookPitch = 0;
      if (view) { const st = towers[p.tower].stand[p.type] || towers[p.tower].ring[0]; vTh = st.th; vHead = st.fa; }
    }
    if (wasTop !== top) { wasTop = top; pitch = 0; if (top) yaw = 0; }
    if (walking !== walk) { walking = walk; steerF = steerT = 0; for (const k in keys) keys[k] = false; if (!walk) { walkKey = ""; goal = null; } }

    // where the cut is: it follows the scroll while the towers rise, and glides to the chosen floor when a home is opened
    const yFloor = pod ? yard.y : p ? TOWERS[p.tower].ys[p.floor] : 0;
    const gfPlan = pod && open && !walk && yard === plaza;   // the ground floor on show, cut at the heads of its doors
    const want = p ? (open && !pod ? yFloor + (walk ? WH - 0.02 : CUT_AT) : gfPlan ? GCUT : HTOP) : s.struct * HTOP;   // a plan is cut at table height; to walk the floor its walls stand to the ceiling
    h = lerp(h, want, pace(p ? 0.085 : 0.35));
    if (hop || snap || Math.abs(h - want) < 0.01) h = want; if (snap) eyeY = bandY = yFloor;
    cut.constant = h; above.constant = -h; treeCut.constant = Math.max(h, gfPlan ? 9 : 0);   // the court's trees stay whole over the ground floor's plan
    sheet.position.y = h - 0.06; sheet.visible = h < HTOP - 0.5 && walkK < 0.3;
    podium.cutAt(h, smooth(nightK)); if (!noMotion) podium.wetTime.value = (performance.now() / 1000) % 3600;

    const nWant = clamp(+s.night || 0);   // the time of day: 0 by day, 1 after dark, and the evening between
    nightK = lerp(nightK, nWant, pace(0.07));
    if (Math.abs(nightK - nWant) < 0.004) nightK = nWant;
    const nt = smooth(nightK), dusk = 4 * nt * (1 - nt);
    cityU.night.value = nt; realNight.value = nt; podium.dropNight.value = nt;
    for (const [m, d, n] of glows) m.emissiveIntensity = lerp(d, n, nt);
    sun.color.lerpColors(sunDay, sunNight, nt).lerp(sunDusk, dusk * 0.75); sun.intensity = lerp(3.0, 0.75, nt); fill.intensity = lerp(0.22, 0.07, nt);
    renderer.toneMappingExposure = lerp(1.12 + 0.24 * smooth(clamp(walkK)) * (1 - podK), 1.0, nt);   // indoors the eye opens up a little

    // the real surroundings come in for the home finder
    cityK = lerp(cityK, p && panoState === 2 ? 1 : 0, pace(0.06));
    if (cityK < 0.003) cityK = 0;
    dome.visible = land.visible = cityK > 0;
    cityU.k.value = cityK;
    if (area) { areaK = hop ? 1 : lerp(areaK, 1, pace(0.05)); if (areaK > 0.997) areaK = 1; const far = areaK * (1 - smooth(clamp(Math.max(viewK, pod ? 0 : walkK) * 1.6))); cityU.area.value = far; area.tick(Math.min(cityK, far), nt); water.visible = cityK > 0 && far > 0; }   // from a home's window or balcony the photograph itself is the truer view, for it was taken from there
    grid.material.opacity = 0.1 * (1 - cityK); plotLoop.material.opacity = 0.55 * (1 - cityK);
    baseMat.opacity = 1 - cityK; base.visible = cityK < 0.98;

    homeK = lerp(homeK, p ? 1 : 0, pace(0.07)); openK = lerp(openK, open ? 1 : 0, pace(0.07)); viewK = lerp(viewK, view ? 1 : 0, pace(0.05));
    walkK = lerp(walkK, walk ? 1 : 0, pace(0.06)); topK = lerp(topK, top ? 1 : 0, pace(0.07));
    if (walkK < 0.002) walkK = 0;
    bandK = lerp(bandK, p && !open && !view ? 1 : 0, pace(0.14));
    if (p) { bandY = lerp(bandY, yFloor, pace(0.22)); eyeY = lerp(eyeY, yFloor, pace(0.1)); }
    const pulse = 0.86 + 0.14 * Math.sin(performance.now() / 420);

    let stirred = false;   // whether anything that throws a shadow has moved
    towers.forEach((T, i) => {
      const was = T.hh, mine = !p || p.tower === i;
      if (p) { const w = p.frame ? T.t.ys[5] + 0.05 : pod ? (gfPlan ? GCUT : open && !walk ? DECK + CUT_AT : HTOP) : mine ? want : HTOP; if (hop || (snap && mine)) T.hh = w; T.hh = lerp(T.hh, w, pace(walk && walkK > 0.9 ? 0.3 : 0.085)); if (Math.abs(T.hh - w) < 0.01) T.hh = w; } else T.hh = h;   // inside a floor the lift is quick
      const hh = T.hh;
      // inside a home (or zoomed far out from it) the tower above stays standing, so from a balcony the slabs, railings and crown overhead are there;
      // only the glass stops at the visitor's floor (its own plane), and the open floor's furniture belongs to that floor alone
      const roofed = mine && !!p && !pod && ((walk && walkK > 0.9) || (!walk && !view && zoom > 2.2));   // also when zoomed far out: the whole tower
      T.cut.constant = roofed ? HTOP : hh; T.above.constant = -hh;
      const done = hh >= T.H, f = floorOf(T.t, hh) - 1, y0 = T.t.ys[f + 1], inWall = hh - y0 < WH;
      T.level.visible = !done; T.level.position.y = y0;
      if (T.club) {   // the residents' floor: its rooms from near by or when the cut runs through them, the plain glass from far off
        const cutHere = f === 5 && !done, C = T.club, close = camera.position.distanceTo(C.middle); C.on = cutHere || (close < (C.on ? 84 : 78) && !(pod && walk && yard === plaza)); if (close < 30) C.load(warm); C.show(close);
        C.group.visible = C.on; C.far.visible = !C.on; C.cap.visible = cutHere; C.cap.position.y = hh - 0.012 - C.group.position.y; if (cutHere) T.level.visible = false;
      }
      if (p && mine && !pod) { const k = planAt(i, p.floor); if (k !== T.key && T.plans.has(k) && (!MATES[k] || T.plans.has(MATES[k][0])) && (done || f + 1 === p.floor)) { swapPlan(T, k); T.level.visible = !done; T.level.position.y = y0; } }
      if (T.kAt !== f + 1) {   // a new level: its own floor outline, and the slab above it for the ceiling
        const home = T.key === "base"; T.kAt = f + 1; T.openLevel(T.kAt, home); T.screens = T.screenSolids(T.kAt, home); if (!home) T.finWalls = T.finRects(T.kAt); T.near = T.spots = null; T.edge.geometry = T.edgeFor(T.kAt);
        const fl = T.plateAt(T.ringFor(f + 1), T.L.under), cl = T.plateAt(T.ringFor(f + 2), T.L.over);
        if (T.mate) { const M = T.mate, k = f + 1 + M.away; M.floorM.geometry = T.plateAt(T.ringFor(k), M.L.under); M.ceil.geometry = M.lid.geometry = T.plateAt(T.ringFor(k + 1), M.L.over); M.hl.visible = M.lines.visible = M.wallCap.visible = false; for (const sp of M.labels) sp.visible = false; M.signs.floor(k - 5); }
        T.floorM.geometry = T.lines.geometry = T.hl.geometry = fl; T.ceil.geometry = T.lid.geometry = cl;
      }
      T.wallCap.visible = !done && !roofed && !(T.club && f === 5); T.slabCap.visible = false; T.edge.visible = !done && walkK < 0.4;   // the plan stays drawn at the cut the whole way up, so it never blinks between floors
      T.wallCap.position.y = T.slabCap.position.y = hh - 0.01; T.edge.position.y = hh;
      T.ghost.visible = (cityK < 0.5 || ((mine || pod) && open)) && walkK < 0.3 && topK < 0.4;
      const sel = !!p && mine && !done && !pod, inside = mine && !done && !pod ? walkK : 0;
      if (T.mate) { const M = T.mate; M.level.visible = sel && (M.away < 0 || inside > 0.5); M.level.position.y = T.t.ys[Math.max(1, f + 1 + M.away)]; M.ceil.visible = M.lid.visible = inside > 0.5; M.ceil.material.opacity = 1; M.ceil.material.color.copy(T.ceil.material.color); }   // the other floor of the duplex homes, seen through what is open between the two
      // the chosen floor wears real rods, and its picture of them steps aside
      const near = -1;
      T.rods.visible = near >= 0;
      if (near !== T.railAt) {
        for (const [i, k] of [[T.railAt, 1], [near, 0]]) if (i >= 0 && i < T.rails.count) { dummy.position.set(0, (T.f0 + i) * FH, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); T.rails.setMatrixAt(i, dummy.matrix); }
        T.rails.instanceMatrix.needsUpdate = true; T.railAt = near;
      }
      T.hl.visible = sel && inside < 0.98 && !!T.tex.pick[p.type]; T.hl.material.opacity = 1 - inside;
      T.ceil.visible = inside > 0.02; T.ceil.material.opacity = inside; T.ceil.material.color.lerpColors(ceilDay, ceilNight, nt); T.lid.visible = inside > 0.5;
      T.lines.visible = inside < 0.98; T.lines.material.opacity = 1 - inside;
      const caller = life.resident(T, dt, wx, wz, walk && mine && !done && !pod && !ride && !realBall.visible && inside > 0.5);
      if (T.fit.update(dt, wx, wz, walk && mine && !done && !pod, caller) || T.hh !== was || hop) stirred = true;
      if (sel && (T.hh === was || !T.signs.mesh.visible)) T.signs.floor(f + 1 - 5);   // the door numbers carry the architect's level
      T.liner.opacity = lerp(0.4, 0.12, inside); T.liner.roughness = lerp(0.08, 0.7, inside);
      T.glass.constant = inside > 0.5 ? Math.min(hh, T.mate?.away < 0 ? T.mate.level.position.y : y0) : hh;
      if (sel && T.hlType !== p.type && T.tex.pick[p.type]) { T.hlType = p.type; T.hl.material.map = T.tex.pick[p.type]; T.hl.material.needsUpdate = true; }
      for (const sp of T.labels) sp.visible = sel && inWall && walkK < 0.3;
      // the band of light on the chosen floor
      const glowOn = !!p && mine && !pod && bandK > 0.01;
      T.band.visible = glowOn;
      if (glowOn) {
        T.band.position.y = bandY;
        const onRing = T.lineAt(floorOf(T.t, bandY + 0.1));
        for (const m of T.band.children) if (m.userData.at) m.geometry = m.userData.at(onRing);
        for (const m of T.band.children) m.material.opacity = (m.userData.o ?? 1) * bandK * (m === T.tag ? 1 : pulse);
        if (p.label && T.tagText !== p.label) {
          T.tagText = p.label;
          if (!tags.has(p.label)) tags.set(p.label, labelTex(p.label));
          T.tag.material.map = tags.get(p.label); T.tag.material.needsUpdate = true;
        }
      }
    });

    towers.forEach((T, i) => { towerGroups[i].visible = !(gfPlan && T.hh < DECK); });   // the towers' homes begin on level 1: on the ground floor the sheet's own plan lies there
    // the structure: the finished tower sinks away floor by floor and leaves what carries it
    { const on = !!p && !!p.frame; if (on && !bones) { bones = buildFrame(TOWERS, { small }); scene.add(bones.group); rich.bones = bones; }
      if (bones) { bones.group.visible = on || (!!p && !walk && !pod && towers.some((T) => T.hh < T.H && bonesK > 0)); bonesK = bones.group.visible ? 1 : 0;
        towers.forEach((T, i) => { if (on && T.hh < T.t.ys[5] + 0.4) towerGroups[i].visible = false; }); if (bones.group.visible) { bones.night.value = nt; bones.wind(p?.wind ?? 0.55); bones.tick(dt, noMotion); stirred = true; } } }

    { const L = podium.lobby, on = (pod && walk && yard === plaza) || gfPlan || camera.position.distanceTo(L.middle) < (L.on ? 66 : 60); L.on = on && !(walk && camera.position.y > 12); if (L.on) L.load(); L.group.visible = L.on; L.far.visible = !L.on; }
    { const out = pod || (walk && camera.position.y < 70); if (out) podium.outdoor.load(warm); podium.outdoor.tick(camera.position, out); }   // the open air's furniture, as real models

    for (const { place, all: deckGlow, tag: deckTag } of glowsOut) {
      deckGlow.visible = pod && place === yard && bandK > 0.01;
      if (!deckGlow.visible) continue;
      for (const m of deckGlow.children) m.material.opacity = (m.userData.o ?? 1) * bandK * (m === deckTag ? 1 : pulse);
      if (p.label && deckGlow.userData.text !== p.label) { deckGlow.userData.text = p.label; if (!tags.has(p.label)) tags.set(p.label, labelTex(p.label)); deckTag.material.map = tags.get(p.label); deckTag.material.needsUpdate = true; }
    }

    // camera: a wide orbit while the towers rise; the whole tower while a floor is being chosen; a close look
    // down onto the floor once a home is opened; and the visitor's own eyes on the balcony for the view
    if (p) focus = pod ? yard.at : TOWERS[p.tower];
    podK = hop ? (pod ? 1 : 0) : lerp(podK, pod ? 1 : 0, pace(0.07));
    const tall = W < Hh, T = towers[p ? p.tower : 0];
    const reach = crownHi(TOWERS.indexOf(T.t)), fitK = reach / 114, wholeY = lerp(reach * 0.5, yFloor, 0.12), pickY = lerp(wholeY, lerp(h, yard.y + 1, podK), openK), pickX = lerp(focus.x * 0.55, focus.x, openK), pickZ = lerp(focus.z * 0.55, focus.z, openK);
    look.set(lerp(0, pickX, homeK), lerp(clamp(h - 9, 5, HTOP), pickY, homeK), lerp(0, pickZ, homeK));   // the camera climbs with the cut, so the plan at the cut stays in view
    const tk = smooth(clamp(topK));
    let dist = lerp(lerp((tall ? 190 : 142) * (HTOP / 126), lerp((tall ? 285 : 232) * fitK, tall ? 108 : 86, openK), homeK), tall ? 108 : 74, tk) * lerp(1, tall ? 1.6 : 1.62, podK * openK * (1 - tk));   // the podium is wider than a tower
    const el = clamp(lerp(lerp(0.74, lerp(0.2, 0.95, openK), homeK), 1.5, tk) + pitch, 0.06, 1.52);
    lastEl = el;
    const azFree = lerp(tall ? 0.95 + s.struct * 0.35 : 0.4 + s.struct * 0.75, 0.95 - 0.12 * (s.dir || 1), homeK) + (s.mx || 0) * 0.12;   // from the south-east, where neither tower hides the other
    const azPlan = pod ? (tall ? Math.PI / 2 : 0) : focus.rot + Math.round((azFree - focus.rot) / (Math.PI / 2)) * (Math.PI / 2);                                // from above, the plan sits square on the screen
    if (pod && tk > 0) {   // the whole site in the free part of the screen, above the bar
      const far = tall ? 245 : 184, high = 2 * far * Math.tan((fov0 * Math.PI) / 360), cx = tall ? 25 : 17, cz = tall ? 6 : -4;
      const up = tall ? 0 : (0.085 - (s.lift || 0)) * high, side = s.shift * high * (W / Hh);
      dist = lerp(dist, far, tk); look.x = lerp(look.x, tall ? cx + up : cx + side, tk); look.z = lerp(look.z, tall ? cz - side : cz + up, tk);
    }
    const zm = p ? (walk ? "w" : view ? "v" : top ? "t" : open ? "o" : "f") + p.tower + (pod ? "p" : "") : "";
    if (zm !== zoomMode) { zoomMode = zm; zoomGoal = 1; lensOn = 0; }
    zoom = lerp(zoom, zoomGoal, pace(0.15)); if (Math.abs(zoom - zoomGoal) < 0.002) zoom = zoomGoal;
    dist *= zoom;
    if (zoom > 1) look.y = lerp(look.y, reach * 0.48, clamp((zoom - 1) / 1.6) * homeK * (1 - podK));   // backing away, the camera turns to the middle of the tower
    const az = lerp(azFree, azPlan, tk) + yaw;
    camera.position.set(look.x + dist * Math.sin(az) * Math.cos(el), look.y + dist * Math.sin(el), look.z + dist * Math.cos(az) * Math.cos(el));
    const e = smooth(clamp(viewK)), c = Math.cos(focus.rot), sn = Math.sin(focus.rot);
    const onFloor = (x, z, y) => eye.set(focus.x + x * c + z * sn, y, focus.z - x * sn + z * c);
    const facing = (a, pt, far) => aim.set(eye.x + Math.sin(a) * Math.cos(pt) * far, eye.y + Math.sin(pt) * far, eye.z + Math.cos(a) * Math.cos(pt) * far);
    if (e > 0.001 && p) {
      // the balcony of the chosen home; `side` steps on round the tower, one home's balcony at a time
      const n = T.ring.length, i = T.ring.indexOf(T.stand[p.type] || T.ring[0]) + (p.side | 0), spot = T.ring[((i % n) + n) % n], turns = Math.floor(i / n) * 2 * Math.PI;
      vTh = lerp(vTh, spot.th + turns, pace(0.07)); vHead = lerp(vHead, spot.fa + turns, pace(0.07));
      const [x, z] = edgeAt(T.t, vTh, 0.6, T.ringFor(p.floor));   // by the railing of that level
      onFloor(x, z, eyeY + 1.62); facing(vHead + focus.rot + lookYaw, -0.1 + lookPitch, 80);
      camera.position.lerp(eye, e); look.lerp(aim, e);
    }
    const w = smooth(clamp(walkK));
    // the lobby's lifts are the same two cars as in the 31-storey tower: a ride between them carries the visitor on where they stand
    const G = stroll && yard === plaza ? podium.lobby.lift : null, through = !!ride && ride.T === towers[0] && ride.car > 0;
    if (stroll && ride && !(G && through)) arrive = TOWERS.indexOf(ride.T.t);   // any other lift opens on to the podium
    if (!(walk && p) || (pod && !(G && through))) { liftAt = -1; if (ride) { ride.T.fit.hold(ride.car, false); ride = null; } }
    if (!ride) for (const i of [1, 2]) podium.lobby.lift.hold(i, false);
    if (stroll) {
      const yk = yard === plaza ? "plaza" : "deck";
      if (walkKey !== yk && G && ride) { walkKey = yk; wx += TOWERS[0].x - yard.at.x; wz += TOWERS[0].z - yard.at.z; wa += TOWERS[0].rot; goal = realLeft = null; landing = ""; outY = yard.y + 1.69; }
      if (walkKey !== yk) {
        walkKey = yk; const s = arrive < 0 && (landing && [yk, ...podium.rooms.map((r) => yk + ":" + r.name)].flatMap((k) => REAL[k] || []).find((q) => q.id === landing) || REAL[yk]?.[0]), st = s ? { x: s.pos[0], z: s.pos[1], a: Math.PI - s.yaw } : arrive >= 0 ? yard.doors[arrive] : yard.start; arrive = -1; realLeft = null; landing = "";   // at the place asked for, else by the pool, on its realistic spot, or outside the lift that was taken
        wx = st.x - yard.at.x; wz = st.z - yard.at.z; wa = st.a; wp = -0.04; goal = null; outY = yard.heightAt(st.x, st.z) + 1.62;
      }
      // the way from one dry place to another goes round the pools; the way to a place in the water, or out of it, goes straight over their edge
      const wadeAt = (x, z) => yard.wade?.(x + yard.at.x, z + yard.at.z) || 0, inPool = wadeAt(wx, wz), dry = goal && !inPool && !wadeAt(goal.x, goal.z);
      const [ax, az, moved] = stride(dt, ride ? 0 : 1, (x, z, X, Z) => !(dry && wadeAt(x, z)) && yard.free(x + yard.at.x, z + yard.at.z, wadeAt(x, z) || wadeAt(X, Z) ? null : yard.heightAt(X + yard.at.x, Z + yard.at.z), towerOff)), slow = 1 - 0.5 * clamp(inPool / 1.1), mx = ax * slow, mz = az * slow;   // the deeper, the slower
      if (mx || mz) {
        const [x, z] = goal?.sure ? [wx + mx + yard.at.x, wz + mz + yard.at.z] : yard.step(wx + yard.at.x, wz + yard.at.z, mx, mz, towerOff, !dry), X = x - yard.at.x, Z = z - yard.at.z;
        if (goal) goal.stuck = Math.hypot(X - wx, Z - wz) < Math.hypot(mx, mz) * 0.25 ? goal.stuck + dt : 0;
        wx = X; wz = Z;
      }
      outY = lerp(outY, (yard.heightAt(wx + yard.at.x, wz + yard.at.z) ?? outY - 1.62) + 1.62, pace(0.2));
      const gx = wx + yard.at.x, gz = wz + yard.at.z;
      if (G) {
        liftAt = G.car(gx, gz); liftT = towers[0]; if (G.update(dt, gx, gz, true)) stirred = true;
        if (ride) { ride.t += dt; goal = null; if (ride.stage === 0 && G.shut(ride.car) && ride.t > 0.5) { ride.stage = 1; ride.t = 0; ride.go(); } else if (ride.stage === 1 && ride.t > 1.1 && !holding && ride.there()) { ride.T.fit.hold(ride.car, false); ride = null; } }
      }
      realStep(p, dt, !!(moved || (goal && goal.real !== realAt) || ride), true);
    } else if (walk && p) {
      const key = p.tower + p.type + ":" + T.key;
      if (walkKey === "plaza" && ride && through) { walkKey = key; wx += yard.at.x - T.t.x; wz += yard.at.z - T.t.z; wa -= T.t.rot; goal = realLeft = null; }   // up from the lobby, in the same car
      if (walkKey && walkKey !== key && walkKey[0] === String(p.tower) && T.fit.car(wx, wz) >= 0) walkKey = key;   // stood in the lift, they stay in it
      if (climbTo && walkKey !== key) { const st = climbTo; climbTo = null; walkKey = key; const to = (T.L.stairs || []).reduce((b, q) => { const d = Math.hypot((q.rect[0] + q.rect[2] - st.rect[0] - st.rect[2]) / 2, (q.rect[1] + q.rect[3] - st.rect[1] - st.rect[3]) / 2); return d < b[0] ? [d, q] : b; }, [3, null])[1]; if (to) { wx = to.x + to.out[0] * 0.62; wz = to.z + to.out[1] * 0.62; let far = 0; const from = Math.atan2(to.out[0], to.out[1]);
          for (let a = -2.7; a <= 2.71; a += 0.15) { let q = 0; const sx = Math.sin(from + a), sz = Math.cos(from + a); while (q < 9 && inPoly(T.L.glass, wx + sx * (q + 0.3), wz + sz * (q + 0.3)) && T.field.sees(wx, wz, wx + sx * (q + 0.3), wz + sz * (q + 0.3)) && !T.L.doors.some(([a0, b0, c0, d0, hx, hz, dx, dz]) => { const X = wx + sx * q, Z = wz + sz * q, k = clamp((X - hx) * dx + (Z - hz) * dz, 0, 1); return (X > a0 - 0.16 && X < c0 + 0.16 && Z > b0 - 0.16 && Z < d0 + 0.16) || Math.hypot(X - hx - dx * k, Z - hz - dz * k) < 0.3; })) q += 0.3; if (q - Math.abs(a) * 0.15 > far) { far = q - Math.abs(a) * 0.15; wa = from + a; } }
          wp = -0.06; goal = realLeft = null; spotHome = T.L.units.find((u) => inPoly(u.poly, wx, wz))?.no || ""; } }
      if (walkKey !== key) {   // a home walked into, or asked for again: on its first realistic spot, looking the way its picture does; else at its door
        walkKey = key;
        const st = T.start[p.type] || Object.values(T.start)[0], s = firstSpot(T, p.type);
        if (s) { wx = s.lx; wz = s.lz; wa = Math.PI - s.yaw - focus.rot; realLeft = null; }
        else { wx = st.x; wz = st.z; wa = st.a; }
        wp = -0.06; goal = climbTo = null; realKey = ""; walkedIn = true;
      }
      liftAt = T.fit.car(wx, wz); liftT = T;
      if (ride && (ride.T !== T || liftAt !== ride.car)) { ride.T.fit.hold(ride.car, false); ride = null; }
      if (ride) {   // the doors close, the car goes to the level asked for, and they open again
        ride.t += dt; goal = null;
        if (ride.stage === 0 && T.fit.shut(ride.car) && ride.t > 0.5) { ride.stage = 1; ride.t = 0; ride.go(); }
        else if (ride.stage === 1 && ride.t > 1.1 && !holding && ride.there() && Math.abs(T.hh - want) < 0.011) { T.fit.hold(ride.car, false); ride = null; }
      }
      const still = ride ? 0 : 1;
      const [mx, mz, moved] = stride(dt, still, (x, z) => canStand(T, x, z));
      if (mx || mz) {
        // the last steps on to a realistic room's spot are taken as they are: the picture was taken there, even if it is close to a chair
        const [x, z] = goal?.real && Math.hypot(goal.x - wx, goal.z - wz) < 0.7 ? [wx + mx, wz + mz] : keepClear(T, wx + mx, wz + mz, goal?.sure);
        if (goal) goal.stuck = Math.hypot(x - wx, z - wz) < Math.hypot(mx, mz) * 0.25 ? goal.stuck + dt : 0;
        wx = x; wz = z;
      }
      if (T.L.stairs && !ride && !veilK && w > 0.99) { const st = stairUnder(T); if (st) climb(st); }
      if (T.stoodAt !== T.kAt && Math.abs(T.hh - want) < 0.011) {   // come to a level whose balcony is shallower: back inside its railing
        T.stoodAt = T.kAt;
        if (edgeDist(T.t, wx, wz, lineOf(T)) > -0.2) [wx, wz] = keepClear(T, wx, wz);
      }
      realStep(p, dt, !!(moved || (goal && goal.real !== realAt) || ride));
    }
    if (w > 0.001 && p) {
      onFloor(wx, wz, pod ? outY : T.level.position.y + 1.6); facing(wa + focus.rot, wp, 20);   // on the floor that is drawn, so going up or down a level is a clean step
      // standing in a picture with depth, the head goes a hand's width along with a turn and comes back to rest after it: near things pass before far ones
      const turned = wa - swayWas; swayWas = wa;
      sway = lerp(sway, covered3() && dt > 0 ? clamp(turned / dt * 0.11, -0.13, 0.13) : 0, pace(0.12)); if (Math.abs(sway) < 0.0015 && Math.abs(turned) < 1e-5) sway = 0;
      if (sway) { const a = wa + focus.rot; eye.x += Math.cos(a) * sway; eye.z -= Math.sin(a) * sway; aim.x += Math.cos(a) * sway; aim.z -= Math.sin(a) * sway; }
      camera.position.lerp(eye, w); look.lerp(aim, w);
      lamp.position.copy(eye); lamp.position.y += 0.9;   // from up by the ceiling, as the room's own lights would be
    }
    // the rings of the realistic rooms, but not the one stood on
    const signOn = walk && !!p && (!pod || stroll) && w > 0.9 && realSpots.length > 0 && (realKey === (yard === plaza ? "plaza" : "deck")) === pod && (pod || realKey !== "plaza" && realKey !== "deck"), ringOn = RENDERS && signOn;
    ringK = !ringOn && pod ? 0 : lerp(ringK, ringOn ? 1 : 0, pace(0.12));
    const wave = noMotion ? 1 : (performance.now() / 1900) % 1, beat = noMotion ? 1 : 0.9 + 0.1 * Math.sin(performance.now() / 380);
    ringMats.day.opacity = ringK * (1 - nt); ringMats.night.opacity = ringK * nt * beat;
    ringMats.beam.opacity = ringK * lerp(0.6, 0.5, nt) * beat; ringMats.beam.color.lerpColors(ringDay, ringNight, nt);
    ringMats.wave.opacity = ringK * (1 - wave) * 0.9; ringMats.wave.color.copy(ringMats.beam.color);
    ringSpots = ringOn ? realSpots.map((s) => [Math.hypot(s.lx - wx, s.lz - wz), s]).filter(([d]) => d < (pod ? 60 : 12)).sort((a, b) => a[0] - b[0]).slice(0, rings.length).map((q) => q[1]) : ringSpots;
    rings.forEach((r, i) => {
      const s = ringSpots[i];
      r.visible = !!s && ringK > 0.01 && Math.hypot(s.lx - wx, s.lz - wz) > 0.55;
      if (r.visible) { r.position.set(s.pos[0], pod ? yard.heightAt(...s.pos) + 0.1 : T.level.position.y + 0.058, s.pos[1]); r.children[2].scale.setScalar(1 + wave * 0.55); const f = pod ? THREE.MathUtils.smoothstep(Math.hypot(s.lx - wx, s.lz - wz), 5, 14) : 0; r.children[3].scale.set(1 - 0.75 * f, 1 + 3 * f, 1 - 0.75 * f); }   // just over the rugs; outside, a far one is a slim tall beam
    });
    // indoors the light that comes back off the floor and walls is pale, not the dark of the ground outside
    // after dark the room is lit by its own lamps: warm, and stronger than the daytime fill
    const wi = pod ? 0 : w, wo = pod ? w : 0;   // indoors, and out on the podium
    const fx = T.fit.lights, lit4 = walk && !!p && !pod && w > 0.3 && fx.length > 0, key = p ? p.tower + ":" + T.level.position.y : "";
    if (spotFor !== key) { spotFor = key; spotWant = []; spotTick = 0; for (const l of ceilLamps) { l.userData.at = -1; l.userData.k = 0; } }
    if (lit4 && spotTick++ % 8 === 0)   // the four nearest that can be seen from where the visitor stands
      spotWant = fx.map(([x, z], i) => [Math.hypot(x - wx, z - wz), i]).filter(([far, i]) => far < 7 && T.field.sees(wx, wz, fx[i][0], fx[i][1])).sort((a, b) => a[0] - b[0]).slice(0, ceilLamps.length).map((f) => f[1]);
    let cover = 0;
    for (const l of ceilLamps) {
      const u = l.userData;
      u.on = lit4 && spotWant.includes(u.at);
      if (lit4 && !u.on && u.k < 0.02) {   // a light that has gone out is free to be the next one wanted
        const next = spotWant.find((i) => !ceilLamps.some((o) => o.userData.at === i));
        if (next !== undefined) { u.at = next; u.on = true; const [x, z] = fx[next]; l.position.set(focus.x + x * c + z * sn, 0, focus.z - x * sn + z * c); }
      }
      u.k = lerp(u.k, u.on ? 1 : 0, 0.1);
      l.position.y = T.level.position.y + WH - 0.28;
      l.intensity = u.k * lerp(0.8, 1.9, nt) * w; l.color.lerpColors(lampDay, lampNight, nt);
      cover += u.k;
    }
    // the lamp that goes with the visitor is only a fill now, and less of one where fixed lights reach
    lamp.intensity = pod ? 1.5 * nt * w : lerp(0.4, lerp(1.9, 0.5, clamp(cover / 2)), nt) * w; lamp.color.lerpColors(lampDay, lampNight, nt);
    dayK.value = wi * (1 - nt);
    const litK = Math.max(wi, openK * 0.9 * (1 - wo * 0.75));   // an open floor is lit from within too, so its plan still reads after dark
    hemi.intensity = lerp(0.3 + 1.4 * wi + 0.85 * wo, 0.28 + 0.62 * litK + 0.5 * wo, nt); hemi.groundColor.lerpColors(groundOut, groundIn, Math.max(w, litK * nt));
    hemi.color.lerpColors(mixD.lerpColors(skyDay, skyIn, wi), mixC.lerpColors(skyNightOut, skyNightIn, litK), nt).lerp(hemiDusk, dusk * 0.5);
    if (stroll && walkK > 0.5) yard === plaza ? aimSun("plaza", yard.at.x, 0, yard.at.z) : aimSun("deck", yard.at.x - 2, DECK, yard.at.z); else if (walk && p && walkK > 0.5) aimSun(p.tower + ":" + T.level.position.y, focus.x, T.level.position.y + 1.4, focus.z); else aimSun("");
    const ew = Math.max(e, w);
    const fovOwn = lerp(lerp(fov0, tall ? 74 : 66, e), tall ? 74 : 72, w) * lerp(1, Math.min(1, zoom), ew), near = w > 0.4 ? 0.12 : e > 0.4 ? 0.3 : 1;
    if (!lensNow || (!lensOn && Math.abs(lensNow - fovOwn) < 0.05)) lensNow = fovOwn;
    lensNow = lerp(lensNow, lensOn ? lensFov(lensOn) : fovOwn, noMotion ? 1 : pace(0.16)); const fov = lensOn || Math.abs(lensNow - fovOwn) > 0.05 ? lensNow : fovOwn;
    if (Math.abs(camera.fov - fov) > 0.01 || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    camera.lookAt(look);
    dome.position.copy(camera.position);
    const sh = s.shift * (1 - ew), lf = lerp(s.lift || 0, tall ? 0.2 : 0.13, ew);   // on the balcony and inside the view is raised, so it shows above the bar
    if (sh || lf) camera.setViewOffset(W, Hh, -sh * W, lf * Hh, W, Hh); else camera.clearViewOffset();
    const inRoom = !!p && !pod && w > 0.95, paused = lastEye.distanceToSquared(eye) < 1e-6, moved = roomAt.distanceToSquared(eye);
    lastEye.copy(eye);
    if (!inRoom) { roomSide = -1; roomReady = false; roomAt.set(1e9, 0, 0); }
    else if (roomSide < 0 && !realAt && (moved > 49 || (paused && moved > 1.4) || Math.abs(nightK - roomNight) > 0.05)) {   // and again as day turns to night
      roomSide = 0; roomAt.copy(eye); room.position.copy(eye); roomNight = nightK;
      if (room.coordinateSystem !== renderer.coordinateSystem) { room.coordinateSystem = renderer.coordinateSystem; room.updateCoordinateSystem(); }
      room.updateMatrixWorld();
    }
    if (roomSide >= 0) {
      const auto = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      realG.visible = false;   // the room's reflections are of the model, never of its picture
      renderer.setRenderTarget(roomRT, roomSide); renderer.render(scene, room.children[roomSide]); renderer.setRenderTarget(null);
      realG.visible = true;
      renderer.shadowMap.autoUpdate = auto;
      if (++roomSide === 6) { roomSide = -1; roomReady = true; roomRT.texture.needsPMREMUpdate = true; }
    }
    if (yardSide < 0 && pod && walk && w > 0.95 && yard === plaza && skyReal && Math.abs(nightK - yardNight) > 0.04) {
      yardSide = 0; yardNight = nightK; const c = mirrorYard.at.value; yardCam.position.set(c.x, c.y, c.z);
      if (yardCam.coordinateSystem !== renderer.coordinateSystem) { yardCam.coordinateSystem = renderer.coordinateSystem; yardCam.updateCoordinateSystem(); }
      yardCam.updateMatrixWorld();
    }
    if (yardSide >= 0) {   // one side a frame; the glass itself mirrors only the sky while its picture is being made
      const auto = renderer.shadowMap.autoUpdate, seen = life.actors.visible; renderer.shadowMap.autoUpdate = false; life.actors.visible = false; mirrorYard.map.value = null; mirrorYard.on.value = 0;
      yardRT.texture.generateMipmaps = yardSide === 5;
      renderer.setRenderTarget(yardRT, yardSide); renderer.render(scene, yardCam.children[yardSide]); renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = auto; life.actors.visible = seen; if (++yardSide === 6) { yardSide = -1; mirrorYard.map.value = yardRT.texture; mirrorYard.on.value = 1; }
    }
    // inside, the sun's shadows are drawn again only when something moves
    quiet = nightK !== nWant || !walk || !p || w < 0.9985 || stirred ? 0 : quiet + 1;
    renderer.shadowMap.autoUpdate = quiet < 4;
    const env = inRoom && roomReady ? roomRT.texture : nightK > 0.5 ? skyNight : skyReal || sky;
    if (scene.environment !== env) scene.environment = env;
    mirrored.on.value = skyReal && env === skyReal ? 1 : 0;
    // the realistic room fades in once its picture is ready and the visitor stands still on its spot
    const realOn = walk && !!p && !!realAt?.tex && (!pod || stroll) && w > 0.9985;   // only once the visitor has landed
    const headed = walk && !pod && !!p && w > 0.9985 ? realAt || goal?.real : null; if (headed?.tex && !headed.out && (headed === realShown || realK < 0.01)) measureFar(headed, camera.position.y, T.cut);
    const near3 = !realAt && deepOn(headed) && Math.hypot(headed.lx - wx, headed.lz - wz) < 0.8;   // gliding on to a spot: its picture already comes in, for with its depth it is right from here too
    realK = clamp(realK + Math.min(0.3, gap) / (realOn || near3 ? 0.7 : deepOn(realShown) ? -0.6 : -0.35));
    if (realOn) realShown = realAt; else if (near3) realShown = headed;
    realBall.visible = realK > 0.001 && !!realShown?.tex;
    if (realBall.visible) {
      const m = realBall.material;
      if (m.map !== realShown.tex) { m.map?.dispose(); m.map = realShown.tex; m.needsUpdate = true; }   // one picture on the card at a time
      realBall.position.set(realShown.pos[0], camera.position.y, realShown.pos[1]);
      realBall.rotation.y = 1.5 * Math.PI - realShown.yaw;
      m.map.repeat.x = realShown.flip ? -1 : 1; m.map.offset.x = realShown.flip ? 1 : 0;
      realOff.value.copy(camera.position).sub(realBall.position); realDeep.value = deepOn(realShown) && realOff.value.lengthSq() > 1e-5 && realOff.value.lengthSq() < 6 ? 1 : 0;
      realUv.value.set(Math.cos(realBall.rotation.y), Math.sin(realBall.rotation.y), m.map.repeat.x, m.map.offset.x);
      m.opacity = smooth(realK); realOpen.value = realShown.open ? 1 : 0;
      realAlive.value = realShown.out && !noMotion ? 1 : 0; realTime.value = (now / 1000) % 3600;
      realLight.value = realShown.light || null; realLit.value = nt > 0 && realShown.light ? 1 : 0;
      if (!realShown.out && (nt > 0.001 || realShown.open) && w > 0.9985) lookOut(realShown, camera.position.y, T.cut, [T.rods, T.rails], T.pane);
    }
    // once the picture covers everything, nothing behind it is drawn; a ring is then shown only where no wall stands between
    const covered = realK === 1 && realOn;
    Herd.tick(camera);   // every plant as fine as it deserves from here (grow.js)
    if (realOn && realShown.out && w > 0.9985) life.measure(renderer, scene, realShown.id, lifeEye.set(realShown.pos[0], camera.position.y, realShown.pos[1]), [realG, dome, land, ...(area ? [area.group, water] : [])]);
    life.actors.visible = pod && (!realBall.visible || !!realShown.out); if (pod) signsOut.open();
    life.tick(dt, nt, cityK, covered && realShown.out ? lifeEye : null, camera.position, pod ? (yard === plaza ? "plaza" : "deck") : "");
    if (covered) rings.forEach((r, i) => { if (r.visible) r.visible = pod || T.field.sees(wx, wz, ringSpots[i].lx, ringSpots[i].lz); });
    // where the sign of every other spot of this home (or garden) floats: over its ring, seen through the walls, for it is the way to the next room
    ringTags = [];
    if (signOn && !veilK) for (const s of realSpots) {
      const far = Math.hypot(s.lx - wx, s.lz - wz); if (far < 0.55 || (s.home !== spotHome && s.link !== spotHome)) continue;
      pin.set(s.pos[0], (pod ? yard.heightAt(...s.pos) ?? 0 : T.level.position.y) + (pod ? 1.4 : 1.2), s.pos[1]);
      const side = pin.applyMatrix4(camera.matrixWorldInverse).x < 0 ? -1 : 1, front = pin.z < -0.2; pin.applyMatrix4(camera.projectionMatrix);
      const seen = front && Math.abs(pin.x) < 1 && Math.abs(pin.y) < 1;   // one out of view waits at the edge of the screen it lies towards
      ringTags.push({ id: s.id, name: s.name, x: (pin.x + 1) / 2 * W, y: (1 - pin.y) / 2 * Hh, far, side: seen ? 0 : side });
    }
    pacePixels(gap, now, covered, stirred || (walk && w < 0.9985));
    // the richer picture (fx.js): blades on the lawn walked by, the mirror of the pools from near by, light and dust in the air
    const near0 = pod && !covered && stroll && w > 0.5, near2 = pod && !covered && h > DECK, onYard = near2 && stroll && w > 0.5; podium.blades(onYard ? (yard === plaza ? 1 : 0) : -1, camera);
    const roomIn = near0 && podium.rooms.find((r) => r.yard === (yard === plaza ? "plaza" : "deck") && r.indoors(camera.position.x, camera.position.z)) || null, hall = roomIn?.name === "lobby" && podium.lobby.on;
    podium.lobby.shiny.value = 0;
    const pools = podium.pools, toBig = Math.hypot(camera.position.x - pools.bigAt[0], camera.position.z - pools.bigAt[1]), toSmall = Math.hypot(camera.position.x - pools.at[0], camera.position.z - pools.at[1]);
    const nearWater = near2 && camera.position.y > pools.big ? 1 - smooth(clamp((Math.min(toBig, toSmall) - 38) / 14)) : 0;
    if (!handed) { handed = true; warm(); }   // before the first picture: all the graphics programs are handed over at once, so the computer prepares them side by side and not one by one
    ripples.sun(sunLine.copy(sun.position).sub(sun.target.position)); ripples.night(nt); ripples.tick(dt, nearWater, near0 && yard === deck ? [camera.position.x, camera.position.z, deck.wade(camera.position.x, camera.position.z), camera.position.y] : null, podium.wetTime.value, ripples.pools[toSmall < toBig ? 0 : 1]); rich.busy.ball = ripples.ballGoes(camera.position);
    if (hall) { rich.mirror(camera, podium.lobby.level, 1, [rich.dust, ground, ...(area ? [water, area.group] : []), realG]); podium.lobby.shiny.value = rich.wet.mK.value; }
    else rich.mirror(camera, toSmall < toBig ? pools.small : pools.big, nearWater, [rich.dust, ground, ...podium.group.children.filter((o) => o.userData.sheet), ...(area ? [water, area.group] : []), realG]);
    rich.air(camera, (!pod && p && !covered) || roomIn ? w : 0, nt, dusk, roomIn ? roomPlan(roomIn) : p && !pod ? T.air || indoors[p.tower] : null); rich.keepUp(gap, !(covered || stirred || (walk && w < 0.9985)), ratio < 0.62);
    // seen from above, the towers lie wholly under the picture of the site: once it is fully there (and the shadows are still) they need no drawing
    renderer.render(covered && !realShown.open ? realG : scene, camera);
    const inK = Math.max(w, e);   // from outside the shade reaches far, inside it is fine; between the two one fades out before the other comes in
    if (!covered && inK >= 0.5) corner.draw(scene, camera, (inK * 2 - 1) * (1 - realK), T.cut, dt);
    if (!covered && inK < 0.5 && !bonesK) corner.drawOut(scene, camera, (1 - inK * 2) * lerp(1, 0.55, nt), towers.reduce((n, t, i) => n + t.hh * (i + 1), h * 7) + (podium.group?.visible ? 1000 : 0), gap);
    { const lensK = lens && rich.on.lens && walk && !covered && w > 0.6 && !hopTo ? smooth(clamp((w - 0.6) / 0.39)) * (1 - realK) : 0; rich.busy.lens = lensK > 0.02; lens?.draw(camera, corner.depth, lensK, life.movers(pod ? (yard === plaza ? "plaza" : "deck") : "", camera.position), dt); }
    if (!covered) rich.after(camera, { inside: roomIn ? inK : pod || !p ? 0 : inK, nt, dusk, near: p ? 1 : 0, k: (1 - realK) });
    if (seen?.want && !seen.shot) {   // the next floor is ready: this picture of the old one is held, and fades off it
      const k = Math.min(1, 1600 / canvas.width); veil.width = Math.round(canvas.width * k); veil.height = Math.round(canvas.height * k); veilInk.drawImage(canvas, 0, 0, veil.width, veil.height);
      veilK = 1; veilNew = true; veil.style.opacity = 1; veil.style.transform = "none"; veil.style.transformOrigin = "50% 50%"; seen.shot = true; hopTo = null;
    }
    // the pressed spot, once its picture is here (or after three seconds without it: the picture then fades in over the model)
    if (hopTo && walk && p && w > 0.9985 && (hopTo.s.tex || hopTo.s.plain || now - hopTo.at > 3000)) {
      const s = hopTo.s, k = Math.min(1, 1600 / canvas.width); hopTo = null;
      if (realSpots.includes(s)) {
        veil.width = Math.round(canvas.width * k); veil.height = Math.round(canvas.height * k); veilInk.drawImage(canvas, 0, 0, veil.width, veil.height);
        veilK = 1; veilNew = true; veil.style.opacity = 1; veil.style.transform = "none";
        wx = s.lx; wz = s.lz; wa = Math.PI - (s.look ?? s.yaw) - (pod ? yard.at : focus).rot; wp = -0.06; goal = faceTo = realLeft = null; realIdle = 0;
        if (pod) outY = (yard.heightAt(...s.pos) ?? outY - 1.62) + 1.62;
        realAt = s; realK = s.tex ? 1 : 0; if (s.tex) realShown = s; spotHome = s.home;
      }
    }
  }

  function fetchReal(s) {
    const max = renderer.capabilities.maxTextureSize; s.asked = realBusy = true;
    return realPic(s, max).then((t) => { s.tex = t; if (s.out) realGlow(s).then((g) => (s.light = g)).catch(() => {}); }).catch(() => {}).finally(() => (realBusy = false));
  }

  // the realistic rooms of the home walked in: a visitor who stops near a spot glides on to it and the picture fades in;
  // any step away fades it out, and that spot is offered again only once they have been well clear of it
  function realStep(p, dt, moving, out) {   // out: on the podium, where the spots are placed round the garden
    const at = yard === plaza ? "plaza" : "deck", T0 = towers[p.tower], key = out ? at : p.tower + ":" + p.type + (T0.key === "base" ? "" : ":" + T0.key);
    if (realKey !== key || (!out && realSpots !== spotsOf(T0))) {
      realKey = key; realAt = realLeft = hopTo = null; realIdle = 0;
      const o = out ? yard.at : focus, c = Math.cos(o.rot), sn = Math.sin(o.rot);
      realSpots = !out ? spotsOf(T0) : realOf(at).map((s) => { const dx = s.pos[0] - o.x, dz = s.pos[1] - o.z; return { ...s, lx: dx * c - dz * sn, lz: dx * sn + dz * c, tex: null, asked: !!s.plain }; }); ringSpots = []; if (out) spotHome = key; else if (!realSpots.some((s) => s.home === spotHome) || walkedIn) spotHome = firstSpot(T0, p.type)?.home || key; walkedIn = false;
    }
    if (!realSpots.length) return;
    // the pictures are fetched one after another while the visitor looks round, always the nearest one next
    if (!realBusy) {
      const max = renderer.capabilities.maxTextureSize, held = realSpots.filter((s) => s.tex), away = (s) => Math.hypot(s.lx - wx, s.lz - wz);
      if (new Set(held.map((s) => s.tex)).size > 7) {   // only the nearest pictures are kept
        const last = [...new Set(held.map((s) => s.tex))].map((t) => [Math.min(...held.filter((s) => s.tex === t).map(away)), t]).sort((a, b) => b[0] - a[0])[0][1];
        if (last !== realBall.material.map && last !== hopTo?.s.tex) { realDrop(held.find((s) => s.tex === last), max); for (const s of held) if (s.tex === last) { s.tex = null; s.asked = false; } }
      }
      let next = null, far = out ? 90 : held.length > 6 ? 5 : 12;   // and only the rooms around are fetched
      for (const s of realSpots) if (!s.asked) { const d = Math.hypot(s.lx - wx, s.lz - wz); if (d < far) { far = d; next = s; } }
      if (next) fetchReal(next);
    }
    if (hopTo) return;
    if (out) spotHome = podium.rooms.some((r) => r.indoors(wx + yard.at.x, wz + yard.at.z) && r.yard === at) ? at + ":" + podium.rooms.find((r) => r.yard === at && r.indoors(wx + yard.at.x, wz + yard.at.z)).name : at;   // the signs shown are those of the garden, or of the rooms the visitor is in
    let near = null, nd = Infinity;
    for (const s of realSpots) if (!s.plain) { const d = Math.hypot(s.lx - wx, s.lz - wz); if (d < nd) { nd = d; near = s; } }
    if (!near) {   // no pictures: only which home's signs to show, for a visitor who walks over into the neighbour's
      const s = out ? null : realSpots.reduce((b, q) => { const d = Math.hypot(q.lx - wx, q.lz - wz); return d < b[0] ? [d, q] : b; }, [3, null])[1];
      if (s && s.home !== spotHome && towers[p.tower]?.field.sees(wx, wz, s.lx, s.lz)) spotHome = s.home;
      return;
    }
    if (!out && near.home !== spotHome && (realAt || (nd < 3 && towers[p.tower]?.field.sees(wx, wz, near.lx, near.lz)))) spotHome = near.home;   // walked over into a neighbour's home
    const off = realAt ? Math.hypot(realAt.lx - wx, realAt.lz - wz) : 0; if (deepOn(realAt) && off < STEP) moving = false;   // a step about in a picture that has its depth
    if (off > (deepOn(realAt) ? STEP : 0.3)) moving = true;   // stood elsewhere (a new floor plan, a jump)
    if (moving) { realIdle = 0; if (realAt) { realLeft = realAt; realAt = null; } } else realIdle += dt;
    if (realLeft) { const d = Math.hypot(realLeft.lx - wx, realLeft.lz - wz); if (d > 1.3 || (d < 0.2 && realIdle > 0.5) || (out && realIdle > 2.5)) realLeft = null; }   // also if the step was blocked; and outdoors, where water and railings are close, after a short stay
    if (realAt || moving || near === realLeft) return;
    if (nd < 0.13) { realAt = near; wx = near.lx; wz = near.lz; goal = null; if (near.look !== undefined) faceTo = Math.PI - near.look - (out ? yard.at : focus).rot; }
    else if (nd < 0.9 && realIdle > 0.35 && !goal && (out || towers[p.tower].field.sees(wx, wz, near.lx, near.lz))) goal = { x: near.lx, z: near.lz, stuck: 0, real: near };
  }

  return Object.assign(api, { set, resize, setText, floorAt, prepare,
    // which homes a tower has, on one floor or on any; the nearest floor that has a type; the home of that type now on show
    has: (i, type, floor) => (floor ? typesAt(i, floor).includes(type) : api.near(i, type, 18) > 0),
    near: (i, type, floor) => { let best = 0; for (let k = i ? 7 : 6; k <= TOWERS[i].floors; k++) if (typesAt(i, k).includes(type) && (!best || Math.abs(k - floor) < Math.abs(best - floor))) best = k; return best; },
    unit: (i, type) => towers[i].stand[type]?.unit, plan: (i, floor) => planAt(i, floor), made: (i) => towers[i].key, city: () => panoState === 2, steer: (f, turn) => { steerF = f; steerT = turn; },
    // back to the first realistic spot of the home walked in
    first: () => { if (walking && !ride && realSpots.length) walkKey = ""; },
    // for checking a room and for filming: stand the visitor at a spot on the open floor's plan (metres), facing a
    yard: () => ({ ...yard, off: towerOff, garden: yard.at }),
    zoom: (f) => zoomBy(f),
    lens: (step = 0) => { const at = lensOn || lensOwn(); if (step) { lensOn = LENS[clamp(LENS.indexOf(at) + step, 0, LENS.length - 1)]; zoomGoal = 1; } return lensOn || lensOwn(); },   // 1: the next longer one, -1: the next wider; gives the one that is on
    warp: (x, z, a = wa) => { wx = x; wz = z; wa = a; goal = null; },
    // the spots one press away: those of the home (or the garden) the visitor is in, the one on the way to, and where the signs of those in view float
    landAt: (id) => { landing = id; walkKey = ""; },   // the shared place the visitor will be put down at
    spots: () => ({ at: walking && !ride && strolling ? realSpots.reduce((b, s) => { const d = Math.hypot(s.lx - wx, s.lz - wz); return d < b[0] ? [d, s.id] : b; }, [4, ""])[1] : "", list: walking && !ride ? realSpots.filter((s) => s.home === spotHome || s.link === spotHome || s.home.startsWith(spotHome + ":")) : [], to: hopTo?.s.id || "", tags: walking && !ride ? ringTags : [] }),
    goSpot: (id, x, y) => goSpot(realSpots.find((s) => s.id === id), x, y),
    // the realistic rooms: whether the home walked in has them, how far the picture has faded in, and its room's text key
    real: () => ({ has: walking && !strolling && realSpots.length > 0, out: strolling, k: realK, room: realShown?.name || "", on: realAt?.id || "", at: [wx, wz] }),
    // the lift: whether the visitor stands in a car, whether it is on its way, and a ride: `go` is called once the doors have shut
    lift: () => liftAt >= 0, riding: () => !!ride,
    ride: (go, there) => { if (liftAt < 0 || ride) return false; ride = { T: liftT, car: liftAt, go, there, stage: 0, t: 0 }; liftT.fit.hold(liftAt, true); if (liftT === towers[0]) podium.lobby.lift.hold(liftAt, true); return true; },
    corner, fx: rich });
}
