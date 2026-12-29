// The ground floor's lobby between the two towers, "Lobby Reception & Lobby Cafe Area, 355.8 m2" on DD-DR-A-GAP-100-GF (1:200):
// the porch on the street, the reception, the four curved sofas, the cafe with its counter, round tables and hexagon tables, the
// glass front to the court under the overhang, the corridor, and at its end the core of the 31-storey tower with its lift lobby
// (TB-GF-107 and TB-GF-101) and the two lifts, which stand right under the same lifts of the homes above. Walls, columns, doors and
// furniture stand where the sheet draws them (read to about 3 cm). The look is that of the project's own picture of the lobby.
// Indicative: heights, colours, lamps, trees and rug, and the way north, which is shut by doors here (it runs on to the other tower).
import * as THREE from "./vendor/three.module.min.js";
import { Decals } from "./decal.js?v=5";
import { fine, boxed } from "./finish.js?v=5";
import { Kit, F, dress, lightPlan, tracedLight } from "./kit.js?v=6";
import { polished, translucent } from "./optics.js?v=2";

const P = (x, y) => [x * 0.019739 - 37.429, y * 0.019728 - 8.523], m = 0.01973, PI = Math.PI;   // a point of the sheet, in metres of the site
const HIGH = 6.4, LOW = 3.3, EAVE = 4.4, GATE = 3.6;                                                   // the reception's ceiling, the cafe's, the overhang outside, the porch

const TRACED = { box: [-37, 0.02, -9.5, 36, 6.36, 30], n: [90, 15, 75], top: [0.567, 0.209] };   // as the tracer gave them
// a point of the whole ground floor sheet (GF.pdf, in its own points), in metres of the site
const Q = (x, y) => [x * 0.0705556 - 52.565, y * 0.0705556 - 58.44];
export const LOBBY_SPOTS = [
  { id: "lobby-desk", name: "rLobby", at: P(905, 610), a: -1.62 }, { id: "lobby-cafe", name: "rCafe", at: P(1455, 700), a: 0.35 }, { id: "lobby-lift", name: "rLift", at: Q(526, 1192), a: -PI / 2 },
];
// the core and the lift lobby: the inside faces of the walls, the two shafts and their doors, off that sheet
const IN = [506.4, 522.1], CORE = [462.7, 1112.9, 529.9, 1173], HALL = [496.7, 1176.6, 531.4, 1272.1], LIFTS = [{ y: [1176.6, 1206.3], door: [1183.6, 1199] }, { y: [1209.9, 1239.6], door: [1217, 1232.4] }], SHAFT = [457.7, 493.1], HEAD = 2.12, FLAT = 2.9;
const EXT = [[IN[1], 1105.7], [IN[1], CORE[1]], [CORE[2], CORE[1]], [CORE[2], CORE[3]], [IN[1], CORE[3]], [IN[1], HALL[1]], [HALL[2], HALL[1]], [HALL[2], HALL[3]], [HALL[0], HALL[3]],
  ...[...LIFTS].reverse().flatMap(({ y, door }) => [[HALL[0], door[1]], [SHAFT[1], door[1]], [SHAFT[1], y[1]], [SHAFT[0], y[1]], [SHAFT[0], y[0]], [SHAFT[1], y[0]], [SHAFT[1], door[0]], [HALL[0], door[0]]]),
  [HALL[0], HALL[1]], [IN[0], HALL[1]], [IN[0], CORE[3]], [498.1, CORE[3]], [498.1, 1136.1], [CORE[0], 1136.1], [CORE[0], CORE[1]], [IN[0], CORE[1]], [IN[0], 1105.7]].map((p) => Q(...p));
export const FRONT_DOOR = P(1780, 761);                      // the pair of doors to the court

// a line of points with its corners rounded: [x, y, r]
const bend = (pts) => pts.flatMap(([x, y, r], i) => {
  if (!r || !i || i === pts.length - 1) return [[x, y]];
  const a = pts[i - 1], b = pts[i + 1], u = [a[0] - x, a[1] - y], v = [b[0] - x, b[1] - y], lu = Math.hypot(...u), lv = Math.hypot(...v), out = []; for (let k = 0; k <= 8; k++) { const t = k / 8, p = [x + (u[0] / lu) * r, y + (u[1] / lu) * r], q = [x + (v[0] / lv) * r, y + (v[1] / lv) * r]; out.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * x + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * y + t * t * q[1]]); } return out;
});

export function buildLobby({ planes, glows, small, leaf, floor, wet }) {
  const group = new THREE.Group(), x0 = -37, z0 = -9.5, W = 36, D = 42, k = new Kit((x, z) => [(x - x0) / W, 1 - (z - z0) / D]), line = (pts) => pts.map(([x, y]) => P(x, y));
  // ---- the walls ----
  const NORTH = bend([[250, 18], [985, 358, 60], [1162, 20]]), EAST = bend([[1350, 104], [1210, 415, 48], [1262, 456, 8], [1780, 500]]), SOUTH = bend([[83, 816], [975, 816, 62], [975, 1425]]), CAFE = [[1190, 953], [1640, 1031], [1780, 1031]];
  const hall = [[1147, 1108], [1212, 1108]], WAY = [[1162, 20], [1350, 104]];
  // lamps, and the light they and the glass give
  const rings = [[620, 300, 0.95, 3.7, 1.9], [720, 385, 0.62, 4.1, 1.5], [545, 390, 0.62, 3.4, 1.6]], lamps = [];
  for (const [x, y] of rings) lamps.push([...P(x, y), 4.2, 0.6]); for (const x of [440, 540, 640, 740]) lamps.push([...P(x, 745), 2.6, 0.5]);
  const pend = [[1320, 562], [1490, 572], [1675, 606], [1514, 896], [1612, 896], [1717, 896], [1250, 850], [1360, 850]], downs = [[1090, 480], [1090, 640], [1090, 780], [1240, 680], [1400, 690], [1560, 700], [1700, 690], [1060, 960], [1060, 1120], [1060, 1290], [1150, 250], [1230, 90], [1300, 925], [250, 90], [200, 740], [330, 745], [850, 745], [900, 560], [390, 470]];
  for (const [x, y] of pend) lamps.push([...P(x, y), 2.6, 0.5]); for (const [x, y] of downs) lamps.push([...P(x, y), 2.4, 0.42]);
  for (const [x, y, q, w] of [[514, 1124, 3.2, 0.62], [514, 1154, 3.2, 0.62], [480, 1124, 2.6, 0.4], [514, 1190, 3.2, 0.66], [514, 1217, 3.2, 0.66], [514, 1246, 3.2, 0.6], ...LIFTS.map((l) => [475, (l.y[0] + l.y[1]) / 2, 2.2, 0.75])]) lamps.push([...Q(x, y), q, w]);
  const segs = [NORTH, EAST, SOUTH, CAFE].flatMap((l) => line(l).slice(1).map((b, i) => [...line(l)[i], ...b]));
  const light = lightPlan([x0, z0, W, D], { glass: [[...P(1780, 505), ...P(1780, 1026)], [...P(320, 275), ...P(265, 630)], [...P(245, 5), ...P(155, 195)]], lamps, walls: segs, base: 0.2, px: small ? 256 : 512 });
  const traced = tracedLight("lobby", { ...TRACED, till: [8, 12.5, -14.5] }, { glows, day: [3, 2.2], eve: [0.04, 3.4] });
  const { tex, std, speck, mats: basic } = dress({ light, planes, glows, small, eve: 3.4, traced }); traced.shade = basic.shade;
  const mats = { ...basic,
    // terracotta tiles 60 cm square; travertine; the bronze panels; the carved white wall; timber slats; a cowhide
    terra: tex(512, 512, (g, r) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = `hsl(${17 + r() * 5},${27 + r() * 7}%,${41 + r() * 8}%)`; g.fillRect(x * 128, y * 128, 128, 128); for (let i = 0; i < 9; i++) { const X = x * 128 + r() * 128, Y = y * 128 + r() * 128, R = 16 + r() * 40, f = g.createRadialGradient(X, Y, 0, X, Y, R); f.addColorStop(0, `rgba(${r() < 0.5 ? "120,60,38" : "206,142,108"},.16)`); f.addColorStop(1, "rgba(160,90,60,0)"); g.save(); g.beginPath(); g.rect(x * 128, y * 128, 128, 128); g.clip(); g.fillStyle = f; g.fillRect(X - R, Y - R, R * 2, R * 2); g.restore(); } g.fillStyle = "rgba(70,34,22,.7)"; g.fillRect(x * 128, y * 128, 128, 1.5); g.fillRect(x * 128, y * 128, 1.5, 128); } speck(g, r, 512, 512, 2400, ["rgba(70,30,18,.14)", "rgba(240,190,160,.12)"], 1, 2); }, { roughness: 0.42, envMapIntensity: 0.3 }),
    stone: tex(512, 512, (g, r) => { g.fillStyle = "#d8cdbc"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "176,158,134" : "242,234,222"},${0.08 + r() * 0.14})`; g.fillRect(r() * 512, 0, 1 + r() * 7, 512); } for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(120,100,78,${0.1 + r() * 0.2})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 1.6, 3 + r() * 16); } }, { roughness: 0.7, side: THREE.DoubleSide }),
    bronze: tex(512, 512, (g, r) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.save(); g.beginPath(); g.rect(x * 256, y * 256, 256, 256); g.clip(); g.fillStyle = `hsl(${24 + r() * 5},${34 + r() * 8}%,${20 + r() * 7}%)`; g.fillRect(x * 256, y * 256, 256, 256); for (let i = 0; i < 26; i++) { const X = x * 256 + r() * 256, Y = y * 256 + r() * 256, R = 26 + r() * 80, f = g.createRadialGradient(X, Y, 0, X, Y, R), c = r() < 0.5 ? "176,112,62" : "28,18,12"; f.addColorStop(0, `rgba(${c},.26)`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(X - R, Y - R, R * 2, R * 2); } g.restore(); g.fillStyle = "#c08f58"; g.fillRect(x * 256, y * 256, 256, 4); g.fillRect(x * 256, y * 256, 4, 256); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(x * 256, y * 256 + 4, 256, 3); g.fillRect(x * 256 + 4, y * 256, 3, 256); } }, { roughness: 0.38, metalness: 0.35, envMapIntensity: 0.5 }),
    relief: tex(1024, 512, (g, r) => {
      g.fillStyle = "#e6ddcf"; g.fillRect(0, 0, 1024, 512); const raised = (path) => { for (const [dx, dy, c] of [[5, 6, "rgba(96,78,58,.5)"], [3, 3, "rgba(120,100,78,.45)"], [-3, -3, "rgba(255,252,246,.95)"], [0, 0, "#e2d8c8"]]) { g.save(); g.translate(dx, dy); g.fillStyle = c; path(); g.fill(); g.restore(); } };
      const rr = (x, y, w, h, q) => () => { g.beginPath(); g.roundRect(x, y, w, h, q); };
      for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { const X = x * 128 + 10, Y = y * 128 + 10, t = Math.floor(r() * 5); if (t === 0) raised(rr(X, Y, 104, 104, 16)); if (t === 1) for (let i = 0; i < 3; i++) raised(rr(X + i * 6, Y + i * 36, 100 - i * 12, 24, 12)); if (t === 2) { raised(rr(X, Y, 106, 48, 24)); raised(rr(X + 8, Y + 60, 44, 44, 22)); raised(rr(X + 60, Y + 60, 44, 44, 8)); } if (t === 3) { raised(() => { g.beginPath(); g.arc(X + 52, Y + 104, 100, PI * 1.02, PI * 1.98); g.arc(X + 52, Y + 104, 66, PI * 1.98, PI * 1.02, true); g.closePath(); }); raised(() => { g.beginPath(); g.arc(X + 52, Y + 96, 22, 0, 7); }); } if (t === 4) { raised(rr(X, Y, 104, 104, 10)); g.strokeStyle = "rgba(110,90,66,.55)"; g.lineWidth = 7; g.strokeRect(X + 22, Y + 22, 60, 60); g.strokeStyle = "rgba(255,252,246,.8)"; g.lineWidth = 3; g.strokeRect(X + 26, Y + 26, 60, 60); } }
    }, { roughness: 0.9, side: THREE.DoubleSide }),
    slats: tex(256, 256, (g, r) => { g.fillStyle = "#17100b"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${22 + r() * 4},${34 + r() * 6}%,${22 + r() * 5}%)`; g.fillRect(i * 32, 0, 21, 256); g.fillStyle = "rgba(255,200,150,.12)"; g.fillRect(i * 32, 0, 2, 256); } }, { roughness: 0.6, side: THREE.DoubleSide }),
    plaster: std({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    hide: tex(512, 512, (g, r) => { g.fillStyle = "#ece5da"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 34; i++) { const X = r() * 512, Y = r() * 512, R = 14 + r() * 44; g.fillStyle = r() < 0.75 ? "#1c1713" : "#3b2a20"; g.beginPath(); for (let a = 0; a <= 12; a++) { const t = (a / 12) * 2 * PI, q = R * (0.65 + r() * 0.5); g.lineTo(X + Math.cos(t) * q, Y + Math.sin(t) * q * 0.7); } g.fill(); } }, { roughness: 1 }),
    threads: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: planes, map: null, vertexColors: true }),
  };
  for (const n in mats) mats[n].name ||= "lobby:" + n;
  const shiny = { value: 0 }; polished(mats.terra, wet, shiny);   // the tiles are polished: the room stands in them upside down
  for (const [n, name, per] of [["terra", "terra", 2.4], ["stone", "travertine", 2.4], ["bronze", "bronze", 3.2]]) fine(mats[n], name, { per, near: 7, far: 30 });
  boxed(mats.plaster, "plaster", { relief: 0.7, tint: 0.5, near: 6, far: 26 }); boxed(mats.cloth, "fabric", { tint: 0.7, near: 3, far: 14 });
  // joinery, painted walls, pads and bare concrete each have their own surface
  fine(mats.timber, "veneer", { per: 1, near: 4, far: 20 }); boxed(mats.vinyl, "leather", { tint: 0.6, near: 3, far: 14 }); boxed(mats.frame, "powder", { tint: 0.6, near: 3, far: 14 });
  boxed(mats.hide, "hide", { tint: 0.8, near: 3, far: 14 }); boxed(mats.relief, "plaster", { relief: 0.7, tint: 0.5, near: 5, far: 20 }); boxed(mats.slats, "veneer", { tint: 0.7, relief: 0.8, near: 5, far: 20 });
  mats.leaf = std({ vertexColors: true, roughness: 0.9 }); mats.leaves = translucent(std({ map: leaf, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1 }));

  const cars = [], leafBox = new THREE.BoxGeometry(1, 1, 1), leafMat = new THREE.MeshStandardMaterial({ color: "#a98867", roughness: 0.4, metalness: 0.5, envMapIntensity: 0.6, emissive: "#5a4330", emissiveIntensity: 0.55, clippingPlanes: planes });
  k.level("terra", [P(83, 380), P(150, 185), P(245, -10), P(1190, -10), P(1400, 60), P(1230, 470), P(1780, 505), P(1780, 1031), P(1640, 1036), P(1215, 965), P(1215, 1240), P(1155, 1240), P(1155, 1425), P(970, 1425), P(964, 890), P(900, 824), P(83, 816)], 0.006 + 0.012, 2.4);
  const wall = (pts, y1, o = {}) => k.ribbon("stone", line(pts), o.t || 0.2, o.y0 || 0, y1, "#ffffff", { bay: 2.4, ...o });
  wall(NORTH.slice(0, 11), HIGH); wall(NORTH.slice(9), HIGH); wall(EAST, HIGH); wall(SOUTH, HIGH); wall(CAFE, HIGH);
  wall([[172, 194], [363, 276]], HIGH, { t: 0.5 }); wall([[80, 647], [300, 647]], HIGH, { t: 0.5 }); wall([[84, 647], [84, 816]], HIGH); wall([[245, 5], [262, 24]], HIGH);
  wall(WAY, LOW + 0.1); wall([[975, 1425], [1043, 1425]], LOW + 0.1); wall([[1100, 1425], [1157, 1425]], LOW + 0.1); wall([[1152, 1235], [1152, 1425]], LOW + 0.1); wall([[1152, 1235], [1212, 1235]], LOW + 0.1); wall([[1211, 1113], [1211, 1235]], LOW + 0.1); wall(hall, LOW + 0.1); wall([[1211, 1040], [1211, 1108]], LOW + 0.1);
  // doors, shut: to the other tower, to the lifts, and the two by the corridor
  const door = (a, b, two, col) => doorAt(P(...a), P(...b), two, col), doorAt = (A, B, two, col = "#6b5242") => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]); k.at((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, Math.atan2(-(B[1] - A[1]), B[0] - A[0]), () => { k.box(0, 0, 0, l + 0.14, 2.36, 0.27, "#3a251a"); for (const e of two ? [-1, 1] : [0]) k.box((e * l) / 4, 0.02, 0, (two ? l / 2 : l) - 0.02, 2.24, 0.31, col, { m: "satin" }); for (const e of two ? [-1, 1] : [1]) for (const f of [-1, 1]) k.bar([two ? e * 0.09 : l / 2 - 0.12, 0.8, f * 0.2], [two ? e * 0.09 : l / 2 - 0.12, 1.35, f * 0.2], 0.013, "#b98a5a"); }); };
  door([1205, 39], [1308, 85], true); door([1211, 1048], [1211, 1103]); door([1211, 1118], [1211, 1170]);
  // ---- the core and the lift lobby of the 31-storey tower ----  (indicative: heights, stone, lamps, the sign and what is in the cars)
  k.level("terra", [[IN[0], 1105.7], [IN[1], 1105.7], [IN[1], CORE[1]], [CORE[2], CORE[1]], [CORE[2], CORE[3]], [IN[1], CORE[3]], [IN[1], HALL[1]], [HALL[2], HALL[1]], [HALL[2], HALL[3]], [HALL[0], HALL[3]], [HALL[0], HALL[1]], [IN[0], HALL[1]], [IN[0], CORE[3]], [498.1, CORE[3]], [498.1, 1136.1], [CORE[0], 1136.1], [CORE[0], CORE[1]], [IN[0], CORE[1]]].map((p) => Q(...p)), 0.018, 2.4);
  k.level("plaster", [Q(CORE[0], CORE[1]), Q(CORE[2], CORE[1]), Q(CORE[2], CORE[3]), Q(CORE[0], CORE[3])], FLAT, 1, false); k.level("plaster", [Q(HALL[0], HALL[1]), Q(HALL[2], HALL[1]), Q(HALL[2], HALL[3]), Q(HALL[0], HALL[3])], FLAT, 1, false);
  { const face = (a, b, y0 = 0, m = "stone", solid = true) => { const A = Q(...a), B = Q(...b), l = Math.hypot(B[0] - A[0], B[1] - A[1]); k.wall(m, A, B, y0, FLAT, 2.4, 2.4); if (solid) k.block((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, l, 0.1, Math.atan2(-(B[1] - A[1]), B[0] - A[0])); };
    const run = (pts) => pts.slice(1).forEach((p, i) => face(pts[i], p));
    run([[IN[1], 1105.7], [IN[1], CORE[1]], [CORE[2], CORE[1]], [CORE[2], CORE[3]], [IN[1], CORE[3]], [IN[1], HALL[1]], [HALL[2], HALL[1]], [HALL[2], HALL[3]], [HALL[0], HALL[3]], [HALL[0], LIFTS[1].door[1]]]);
    run([[HALL[0], LIFTS[1].door[0]], [HALL[0], LIFTS[0].door[1]]]); run([[HALL[0], LIFTS[0].door[0]], [HALL[0], HALL[1]], [IN[0], HALL[1]], [IN[0], CORE[3]], [498.1, CORE[3]], [498.1, 1136.1], [CORE[0], 1136.1], [CORE[0], CORE[1]], [IN[0], CORE[1]], [IN[0], 1105.7]]);
    // the two doors on the way stand open, as their arcs are drawn: over each its head, and its leaf turned back
    for (const [y0, y1, top] of [[1104.2, CORE[1], LOW + 0.1], [CORE[3], HALL[1], FLAT]]) { const [a, z0] = Q(IN[0], y0), [b, z1] = Q(IN[1], y1); k.box((a + b) / 2, 2.24, (z0 + z1) / 2, b - a, top - 2.24, z1 - z0 + 0.02, "#cfc4b3", { m: "plaster" }); k.box((a + b) / 2, 2.2, (z0 + z1) / 2, b - a, 0.05, z1 - z0 + 0.06, "#3a251a");
      for (const x of [a + 0.02, b - 0.02]) k.box(x, 0, (z0 + z1) / 2, 0.05, 2.24, z1 - z0 + 0.06, "#3a251a"); k.box(a + 0.03, 0.02, z0 - 0.55, 0.05, 2.18, 1.05, "#6b5242", { m: "timber" }); for (const s of [-1, 1]) k.bar([a + 0.03 + s * 0.06, 0.95, z0 - 0.92], [a + 0.03 + s * 0.06, 1.15, z0 - 0.92], 0.012, "#c4c7c9"); k.block(a + 0.03, z0 - 0.55, 0.06, 1.05); }
    // doors that stay shut: the tower's own rooms and stairs
    doorAt(Q(464, CORE[1]), Q(484, CORE[1]), true); doorAt(Q(CORE[2], 1121.7), Q(CORE[2], 1136)); doorAt(Q(498.1, 1155.3), Q(498.1, 1171)); doorAt(Q(HALL[0], 1245), Q(HALL[0], 1259.6)); doorAt(Q(HALL[2], 1253.7), Q(HALL[2], 1269.4));
doorAt(Q(CORE[2], 1150.3), Q(CORE[2], 1168.3), true); { const [x, z] = Q(CORE[2], 1159.3), c = Object.assign(document.createElement("canvas"), { width: 256, height: 48 }), g = c.getContext("2d"); g.fillStyle = "#2b1d14"; g.fillRect(0, 0, 256, 48); g.fillStyle = "#e8d9c0"; g.font = '500 24px "Segoe UI", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("SERVICE ONLY", 128, 25); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const q = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.12), new THREE.MeshBasicMaterial({ map: tx, clippingPlanes: planes })); q.position.set(x - 0.09, 2.36, z); q.rotation.y = -PI / 2; group.add(q); }   // the service lift's door
    // bronze panels round the lifts, their frames, the cars: a floor, bronze sides, a pale panel, a rail, buttons and a lit ceiling
    k.wall("bronze", Q(HALL[0] + 0.25, 1239.6), Q(HALL[0] + 0.25, LIFTS[1].door[1]), 0, FLAT, 3.2); k.wall("bronze", Q(HALL[0] + 0.25, LIFTS[1].door[0]), Q(HALL[0] + 0.25, LIFTS[0].door[1]), 0, FLAT, 3.2); k.wall("bronze", Q(HALL[0] + 0.25, LIFTS[0].door[0]), Q(HALL[0] + 0.25, HALL[1]), 0, FLAT, 3.2);
    for (const { y, door: d } of LIFTS) {
      const [x, za] = Q(HALL[0], d[0]), zb = Q(0, d[1])[1], z = (za + zb) / 2, w = zb - za, [sx0, sz0] = Q(SHAFT[0], y[0]), [sx1, sz1] = Q(SHAFT[1], y[1]), a = sx0 + 0.14, b = sx1 - 0.06, c = sz0 + 0.14, e = sz1 - 0.14, cx = (a + b) / 2, cz = (c + e) / 2, B = "#8a6a4e", M = { m: "metal" };
      k.wall("bronze", [x + 0.018, zb], [x + 0.018, za], HEAD, FLAT, 3.2); k.box((x + sx1) / 2, HEAD, z, x - sx1, 0.06, w, "#a98867", M);
      for (const q of [za, zb]) k.box(x - 0.03, 0, q, 0.12, HEAD + 0.08, 0.08, "#a98867", M); k.box(x - 0.03, HEAD, z, 0.12, 0.08, w + 0.16, "#a98867", M); k.box((x + sx1) / 2, 0, z, x - sx1 + 0.14, 0.02, w, "#3d3a37", M);
      for (const [q, s] of [[za, -1], [zb, 1]]) { k.box((x + sx1 + 0.075) / 2, 0, q + s * 0.05, x - sx1 - 0.075, HEAD + 0.06, 0.1, "#a98867", M); k.box((b + sx1 + 0.02) / 2, 0, q + s * 0.05, sx1 + 0.02 - b, HEAD + 0.06, 0.1, "#8a6a4e", M); }   // the sides of the opening; the leaves slide in between them
      k.box(x + 0.03, HEAD + 0.16, z, 0.03, 0.14, 0.36, "#1d1a18", { m: "satin" }); k.box(x + 0.047, HEAD + 0.19, z, 0.004, 0.08, 0.05, "#ffd9a0", { m: "glow" });
      k.box(x + 0.03, 0.95, zb + 0.26, 0.02, 0.24, 0.1, "#b4b7b8", M); k.box(x + 0.043, 1.08, zb + 0.26, 0.004, 0.035, 0.035, "#ffd9a0", { m: "glow" });
      k.box(cx, 0, cz, b - a, 0.02, e - c, "#4a443e", { m: "satin" }); k.box(a + 0.015, 0.02, cz, 0.03, 2.3, e - c, B, M); for (const [q, s] of [[c, 1], [e, -1]]) { k.box(cx, 0.02, q + s * 0.015, b - a, 2.3, 0.03, B, M); k.box(cx, 0.9, q + s * 0.08, b - a - 0.3, 0.035, 0.035, "#c9a66a", M); }
      k.box(a + 0.036, 0.98, cz, 0.008, 1.2, e - c - 0.3, "#b9a58c", { m: "satin" }); k.box(a + 0.09, 0.9, cz, 0.035, 0.035, e - c - 0.24, "#c9a66a", M);
      for (const [q0, q1] of [[c, za], [zb, e]]) if (q1 - q0 > 0.03) { k.box(b - 0.015, 0.02, (q0 + q1) / 2, 0.03, 2.3, q1 - q0, "#a98867", M); k.block(b - 0.015, (q0 + q1) / 2, 0.06, q1 - q0); } k.box(b - 0.015, HEAD, z, 0.03, 2.32 - HEAD, w, "#a98867", M);
      k.box(cx, 2.32, cz, b - a, 0.03, e - c, "#cfc4b3", { m: "plaster" }); k.box(cx, 2.305, cz, (b - a) * 0.6, 0.02, (e - c) * 0.6, "#fff0da", { m: "glow" });
      { const q = zb + 0.12; k.box(b - 0.038, 0.95, q, 0.012, 0.52, 0.14, "#b4b7b8", M); for (let i = 0; i < 33; i++) k.box(b - 0.046, 1.0 + Math.floor(i / 3) * 0.04, q + ((i % 3) - 1) * 0.036, 0.006, 0.02, 0.02, "#ffe6bf", { m: "glow" }); }
      for (const [p, q, u, v] of [[a, cz, 0.06, e - c], [cx, c, b - a, 0.06], [cx, e, b - a, 0.06]]) k.block(p, q, u, v);
      const pair = [-1, 1].map((s) => { const g = new THREE.Mesh(leafBox, leafMat); g.scale.set(0.04, HEAD, w / 2); g.position.set(sx1 + 0.05, HEAD / 2, z + s * w / 4); g.receiveShadow = true; group.add(g); return { g, s, at: z }; });
      cars.push({ pair, w, open: 0, held: false, door: [x, z], box: [a, c, b, e] });
    }
    for (const [x, y] of [[514, 1124], [514, 1154], [480, 1124], [514, 1190], [514, 1217], [514, 1246]]) { const [p, q] = Q(x, y); k.cyl(p, FLAT - 0.012, q, 0.09, 0.014, "#2b211b", { seg: 16, m: "metal" }); k.cyl(p, FLAT - 0.016, q, 0.068, 0.006, "#fff1dc", { seg: 16, m: "glow" }); }
    // the way to the lifts: a lit sign over the corridor's end, and one hung where the corridor begins
    const pic = new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), { width: 512, height: 128 })), draw = () => { const g = pic.image.getContext("2d"); g.fillStyle = "#2b1d14"; g.fillRect(0, 0, 512, 128); g.fillStyle = "#fff0d6"; g.font = '500 66px Jost, "Segoe UI", sans-serif'; if ("letterSpacing" in g) g.letterSpacing = "10px"; g.textBaseline = "middle"; g.fillText("LIFTS", 190, 68); g.lineWidth = 5; g.strokeStyle = "#fff0d6"; g.strokeRect(52, 26, 76, 76); for (const [x, s] of [[74, -1], [106, 1]]) { g.beginPath(); g.moveTo(x - 11, 64 - s * 11); g.lineTo(x + 11, 64 - s * 11); g.lineTo(x, 64 + s * 13); g.fill(); } pic.needsUpdate = true; };
    pic.colorSpace = THREE.SRGBColorSpace; draw(); document.fonts?.ready.then(draw); const signMat = new THREE.MeshBasicMaterial({ map: pic, clippingPlanes: planes });
    for (const [[x, z], y] of [[P(1071.5, 1417.5), 2.62], [P(1075, 880), 2.72]]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), signMat); g.position.set(x, y, z - 0.035); g.rotation.y = PI; group.add(g); k.box(x, y - 0.17, z, 1.26, 0.34, 0.06, "#2b1d14"); }
    { const [x, z] = P(1075, 880); for (const s of [-0.5, 0.5]) k.bar([x + s, 2.88, z], [x + s, LOW, z], 0.008, "#2b211b"); } }
  // columns: round ones 0.8 m across, and square
  for (const [x, y, r = 20] of [[273, 70], [471, 160], [113, 801], [368, 801], [1265, 421, 21], [1723, 470]]) { const [a, b] = P(x, y); k.cyl(a, 0, b, r * m, x > 1000 ? LOW : HIGH, "#cfc4b3", { seg: 28, m: "plaster" }); k.cyl(a, 0, b, r * m + 0.02, 0.1, "#3a251a", { seg: 28 }); k.block(a, b, r * m * 1.8, r * m * 1.8); }
  for (const [x, y, w, d, q] of [[892, 346, 38, 48, -0.42], [868, 292, 32, 32, -0.42], [510, 127, 30, 30, -0.42], [1173, 933, 36, 50, 0], [1171, 1007, 46, 77, 0], [1623, 1008, 36, 50, -0.17]]) { const [a, b] = P(x, y); k.box(a, 0, b, w * m, HIGH, d * m, "#cfc4b3", { rot: q, m: "plaster" }); k.block(a, b, w * m, d * m, q); }

  // ---- ceilings: high over the reception with a round lit recess, low and slatted over the cafe; the carved wall between them ----
  const LINE = [[985, 354], [975, 816]], EDGE = [[985, 345], [980, 830]];
  k.level("plaster", [P(83, 380), P(150, 185), P(245, -10), P(985, 330), P(985, 860), P(83, 860)], HIGH, 1, false); k.level("slats", [P(980, 330), P(1165, -10), P(1400, 60), P(1230, 470), P(1780, 505), P(1780, 1031), P(1640, 1036), P(1215, 965), P(1215, 1240), P(1155, 1240), P(1155, 1425), P(970, 1425), P(975, 830)], LOW, 1, false);
  k.wall("relief", P(...EDGE[1]), P(...EDGE[0]), LOW - 0.02, HIGH, 6.2, 3.1); k.wall("relief", P(EDGE[0][0] + 3, EDGE[0][1]), P(EDGE[1][0] + 3, EDGE[1][1]), LOW - 0.02, HIGH, 6.2, 3.1); { const a = P(...LINE[0]), b = P(...LINE[1]); k.box((a[0] + b[0]) / 2, LOW - 0.05, (a[1] + b[1]) / 2, 0.3, 0.06, 9.4, "#3a251a", { m: "metal" }); }
  { const [a, b] = P(630, 345); k.cyl(a, HIGH - 0.03, b, 3.5, 0.02, "#fff0da", { seg: 56, m: "glow" }); k.cyl(a, HIGH - 0.05, b, 3.36, 0.025, "#efe6d8", { seg: 56, m: "plaster" }); }
  for (const [x, y, r, y0, h] of rings) { const [a, b] = P(x, y), t = mats.threads; k.hoop(a, y0, b, r, 0.028, "#3a2a1c", { seg: 48 }); k.hoop(a, y0 + 0.02, b, r - 0.03, 0.018, "#ffe2b4", { seg: 48, m: "glow" }); k.hoop(a, y0 + h, b, r, 0.028, "#3a2a1c", { seg: 48 }); k.hoop(a, y0 + h - 0.03, b, r - 0.03, 0.018, "#ffe2b4", { seg: 48, m: "glow" }); for (let i = 0, c = small ? 60 : 110; i < c; i++) { const q = (i / c) * 2 * PI, X = a + Math.sin(q) * r, Z = b + Math.cos(q) * r; k.box(X, y0, Z, 0.012, h, 0.012, x === 720 ? "#c9c79a" : "#efdcb8", { m: "threads", rot: q }); } for (let i = 0; i < 3; i++) { const q = (i / 3) * 2 * PI; k.bar([a + Math.sin(q) * r, y0 + h, b + Math.cos(q) * r], [a + Math.sin(q) * r, HIGH, b + Math.cos(q) * r], 0.006, "#2b211b", { seg: 5 }); } }
  for (const [x, y] of downs) { const [a, b] = P(x, y), h = x < 975 && y < 830 ? HIGH : LOW; k.cyl(a, h - 0.012, b, 0.08, 0.014, "#2b211b", { seg: 16, m: "metal" }); k.cyl(a, h - 0.016, b, 0.058, 0.006, "#fff1dc", { seg: 16, m: "glow" }); }
  for (const [x, y] of pend) { const [a, b] = P(x, y); k.bar([a, 2.32, b], [a, LOW, b], 0.006, "#1d1a18", { seg: 5 }); k.cyl(a, 2.24, b, 0.27, 0.1, "#2b211b", { seg: 28, m: "metal", top: 0.25 }); k.cyl(a, 2.232, b, 0.25, 0.01, "#ffe6bf", { seg: 28, m: "glow" }); }

  // ---- the street side: the porch and its glass; the tall window beside it ----
  { const A = P(322, 275), B = P(268, 630), l = Math.hypot(B[0] - A[0], B[1] - A[1]), t = (y) => ((y - 275) / 355) * l; k.ribbon("stone", [A, B], 0.24, GATE - 0.02, HIGH, "#ffffff", { bay: 2.4, block: false, top: false }); k.front(A, B, GATE, { door: [t(392), t(512)], out: [-1, 0.15], bay: 1.15, shut: true, head: 2.6 }); k.front(P(243, 2), P(158, 188), HIGH, { bay: 1.25 }); k.level("plaster", [P(57, 380), P(150, 195), P(330, 275), P(268, 640), P(57, 640)], GATE, 1, false); k.level("terra", [P(57, 380), P(150, 195), P(330, 275), P(268, 640), P(57, 640)], 0.016, 2.4); for (const y of [340, 450, 560]) { const [a, b] = P(185, y); k.cyl(a, GATE - 0.014, b, 0.08, 0.01, "#fff1dc", { seg: 16, m: "glow" }); } }

  // ---- the reception: the bronze wall, the desk with a glow along its foot, the letters ----
  { const [a, b] = P(391, 780), [c, d] = P(788, 811); k.box((a + c) / 2, 0, (b + d) / 2 + 0.02, c - a, HIGH - 0.02, d - b, "#3a2a1c"); k.wall("bronze", [c, b - 0.004], [a, b - 0.004], 0, HIGH - 0.02, 3.2); k.block((a + c) / 2, (b + d) / 2, c - a, d - b);
    const T = (text, font, w, h, y, gap) => { const t = new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), { width: 1024, height: 256 })), draw = () => { const g = t.image.getContext("2d"); g.clearRect(0, 0, 1024, 256); g.font = font; if ("letterSpacing" in g) g.letterSpacing = gap; g.textAlign = "center"; g.textBaseline = "middle"; for (const [blur, c] of [[34, "#ffb35e"], [14, "#ffd9a0"], [0, "#fff0d6"]]) { g.shadowColor = "#ff9d3c"; g.shadowBlur = blur; g.fillStyle = c; g.fillText(text, 512, 132); } t.needsUpdate = true; }; t.colorSpace = THREE.SRGBColorSpace; draw(); document.fonts?.load(font, text).then(draw, () => {}); const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(PI), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, clippingPlanes: planes })); q.position.set((a + c) / 2, y, b - 0.05); q.userData.unseen = true; group.add(q); };
    T("JABALI", "168px Marcellus, Georgia, serif", 2.9, 0.725, 2.72, "4px"); T("TOWERS", '500 118px Jost, "Segoe UI", sans-serif', 2.1, 0.525, 2.26, "26px"); }
  { const desk = line(bend([[402, 711], [402, 669, 30], [520, 669], [600, 669, 12], [628, 656, 12], [645, 667, 8], [672, 652, 16], [695, 666, 10], [716, 655, 14], [738, 669, 14], [755, 678, 10], [755, 711]]));
    k.ribbon("bronze", desk, 0.08, 0.1, 1.06, "#ffffff", { bay: 6 }); k.ribbon("glow", desk, 0.05, 0.02, 0.07, "#ffb35e", { block: false }); const [a, b] = P(402, 675), [c, d] = P(755, 712); k.box((a + c) / 2, 1.05, (b + d) / 2 - 0.16, c - a, 0.05, 0.42, "#2a1c14", { m: "satin" }); k.box((a + c) / 2, 0.72, (b + d) / 2 + 0.1, c - a, 0.05, d - b - 0.1, "#6b5242", { m: "timber" }); k.block((a + c) / 2, (b + d) / 2, c - a, d - b); k.shade((a + c) / 2, (b + d) / 2, c - a + 0.8, d - b + 1, 0.6);
    for (const x of [507, 620]) { k.at(...P(x, 744), PI, () => F.stool(k, 0.66, "#c9a24a")); k.at(...P(x, 700), 0, () => { k.box(0, 0, 0, 0.2, 0.012, 0.15, "#1d1e20", { m: "metal" }); k.box(0, 0, 0, 0.03, 0.2, 0.03, "#1d1e20", { m: "metal" }); k.box(0, 0.14, 0.02, 0.5, 0.3, 0.025, "#1d1e20", { m: "satin" }); k.box(0, 0.152, 0.034, 0.47, 0.276, 0.004, "#4e6f7f", { m: "glow" }); }, 0.75); } }
  { let v = 9; const r = () => ((v = (v * 1664525 + 1013904223) >>> 0) / 4294967296); for (let i = 0, c = small ? 22 : 40; i < c; i++) { const t = r(), [x, z] = P(430 + t * 320, 690 + r() * 40), y = 3.15 + Math.sin(t * 9) * 0.16 + r() * 0.3, R = 0.07 + r() * 0.09; k.ball(x, y, z, R, "#d9a24e", { m: "bubble", flat: 0.8, seg: 12 }); k.ball(x, y, z, 0.022, "#fff0cc", { m: "glow", seg: 6 }); k.bar([x, y + R * 0.8, z], [x, HIGH, z], 0.0035, "#2b211b", { seg: 4 }); } }
  mats.bubble = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.2, transparent: true, opacity: 0.5, depthWrite: false, emissive: "#c07a28", emissiveIntensity: 0.35, clippingPlanes: planes });

  // ---- the four curved sofas round their tables ----
  const GOLD = "#a5916a", CREAM = "#d2c8b7";
  for (const [x, y, nx, ny, c] of [[542, 184, 0.145, -0.989, GOLD], [517, 388, -0.147, 0.989, CREAM], [775, 268, 0.417, -0.91, GOLD], [722, 468, -0.32, 0.948, CREAM]]) { const [a, b] = P(x - nx * 139, y - ny * 139), q = Math.atan2(nx, ny); k.at(a, b, q, () => { F.curved(k, 1.78, 2.74, -0.72, 0.72, c, { back: 0.44 }); for (const e of [-0.45, 0.05, 0.5]) k.soft(Math.sin(e) * 2.42, 0.44, Math.cos(e) * 2.42, 0.42, 0.36, 0.13, e < 0 ? "#6b4a36" : "#8d6a3c", { rot: e + PI, tilt: -0.25 }); k.shade(0, 2.3, 4, 1.7, 0.45); }); }
  for (const [x, y, r] of [[562, 261, 0.32], [503, 305, 0.32], [725, 335, 0.32], [755, 401, 0.32]]) k.at(...P(x, y), 0, () => F.round(k, r, 0.42, "#4a362c"));
  { const [a, b] = P(635, 330), o = []; for (let i = 0; i < 40; i++) { const t = (i / 40) * 2 * PI, r = 1 + 0.13 * Math.sin(t * 4 + 0.6) + 0.07 * Math.sin(t * 7); o.push([a + Math.sin(t) * 2.7 * r, b + Math.cos(t) * 1.7 * r]); } k.level("hide", o, 0.03, 3); }
  for (const [x, y, s] of [[395, 175, 1.25], [858, 756, 1], [1050, 372, 0.95], [1745, 975, 0.9]]) k.at(...P(x, y), x * 0.01, () => F.bonsai(k, s));
  // dark woven panels on the wall north of the sofas
  for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.17, a = [250 + 690 * t, 18 + 319 * t], b = [250 + 690 * (t + 0.13), 18 + 319 * (t + 0.13)], n = [-0.42 * 0.13, 0.907 * 0.13], A = P(...a), B = P(...b), q = Math.atan2(-(B[1] - A[1]), B[0] - A[0]), l = Math.hypot(B[0] - A[0], B[1] - A[1]); k.at((A[0] + B[0]) / 2 + n[0], (A[1] + B[1]) / 2 + n[1], q, () => { k.box(0, 1.3 + (i % 2) * 0.35, 0, l, 2.7, 0.05, "#1f1814"); for (let j = 0; j < 14; j++) k.box(0, 1.42 + (i % 2) * 0.35 + j * 0.18, 0.035, l - 0.12, 0.07, 0.03, j % 3 ? "#4a372a" : "#6b4a33"); }); }

  // ---- the cafe: the counter, the lit niches behind it, the tables ----
  { const c = line(bend([[1176, 905], [1176, 825, 42], [1425, 825]])); k.ribbon("stone", c, 0.62, 0.08, 1.04, "#ffffff", { bay: 1.2 }); k.ribbon("matte", c, 0.5, 0, 0.09, "#1d1814", { block: false }); k.ribbon("satin", c, 0.74, 1.04, 1.1, "#2a1c14", { block: false });
    const A = P(1205, 940), B = P(1420, 978), q = Math.atan2(-(B[1] - A[1]), B[0] - A[0]); k.at((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, q, () => { const w = 4.1; k.box(0, 0, -0.1, w, 0.9, 0.6, "#4a362c"); k.box(0, 0.9, -0.1, w + 0.04, 0.04, 0.64, "#2a1c14", { m: "satin" }); k.block(0, -0.1, w, 0.6); });
    k.at((A[0] + B[0]) / 2 + 0.03, (A[1] + B[1]) / 2 + 0.02, q + PI, () => { for (const x of [-1.25, 0, 1.25]) { k.box(x, 1.05, -0.1, 0.78, 1.45, 0.05, "#a9784a", { m: "metal" }); k.cyl(x, 0, 0, 0.001, 0.001, "#a9784a"); k.disc(x, 2.5, -0.1, 0.39, 0.05, 0, "#a9784a", { m: "metal", seg: 28 }); k.box(x, 1.1, -0.07, 0.62, 1.4, 0.02, "#ffc987", { m: "glow" }); k.disc(x, 2.5, -0.075, 0.31, 0.02, 0, "#ffc987", { m: "glow", seg: 28 }); for (const y of [1.45, 1.85, 2.25]) { k.box(x, y, 0, 0.66, 0.03, 0.16, "#4a362c", { m: "satin" }); for (let i = 0; i < 5; i++) k.cyl(x - 0.24 + i * 0.12, y + 0.03, 0, 0.032, 0.14 + (i % 3) * 0.04, ["#7c4b32", "#d9cdb8", "#4e5a44", "#a98046", "#3a2a22"][(i + Math.round(y * 10)) % 5], { seg: 10, m: "satin" }); } }
      k.box(1.0, 0.94, 0.15, 0.7, 0.42, 0.42, "#b9b4ab", { m: "metal" }); k.box(1.0, 1.36, 0.15, 0.74, 0.05, 0.46, "#2a1c14", { m: "metal" }); for (const e of [-0.18, 0.18]) k.cyl(1.0 + e, 1.0, 0.4, 0.035, 0.05, "#2a1c14", { seg: 10, m: "metal" }); for (let i = 0; i < 6; i++) k.cyl(-1.5 + i * 0.12, 0.94, 0.12, 0.04, 0.09, "#efe9de", { seg: 12, m: "satin" }); });
    const [x, z] = P(1330, 825); k.box(x, 1.1, z, 1.1, 0.34, 0.42, "#cfdadb", { m: "pane2" }); for (let i = 0; i < 7; i++) k.ball(x - 0.42 + i * 0.14, 1.16, z + (i % 2 ? 0.08 : -0.08), 0.055, i % 3 ? "#b98350" : "#8d5a34", { flat: 0.7, seg: 9 }); }
  mats.pane2 = Object.assign(basic.pane.clone(), { vertexColors: true, opacity: 0.22 }); mats.pane2.clippingPlanes = planes;
  for (const x of [1514, 1612, 1717]) for (const y of [850, 942]) { k.at(...P(x, y), 0, () => F.round(k, 0.43, 0.74, "#4a362c")); for (const e of [-1, 1]) k.at(...P(x, y + e * 33), e > 0 ? PI : 0, () => F.chair(k, "#8d6a4c", "#3a2a1c")); }
  // hexagon tables in threes, with round stools between them, before a wall that runs in waves
  const hex = (x, y, h, col) => { const [a, b] = P(x, y); k.at(a, b, 0, () => { k.cyl(0, h - 0.05, 0, 0.67, 0.05, col, { seg: 6, m: "satin" }); k.cyl(0, 0, 0, 0.3, h - 0.05, "#3a2a1c", { seg: 6 }); k.block(0, 0, 1.15, 1.15); k.shade(0, 0, 1.7, 1.7, 0.5); }); };
  [[1320, 535, 0.44], [1288, 588, 0.38], [1350, 588, 0.38], [1481, 553, 0.44], [1542, 558, 0.38], [1450, 606, 0.38], [1674, 573, 0.44], [1644, 623, 0.38], [1705, 623, 0.38]].forEach(([x, y, h], i) => hex(x, y, h, ["#6b5242", "#83634b", "#94755a"][i % 3]));
  [[1250, 530], [1412, 534], [1525, 621], [1604, 551], [1751, 564]].forEach(([x, y], i) => k.at(...P(x, y), 0, () => { k.cyl(0, 0.03, 0, 0.3, 0.36, ["#a06a50", "#a5916a", "#7c7f68"][i % 3], { seg: 24, m: "cloth" }); k.cyl(0, 0.39, 0, 0.29, 0.03, ["#a06a50", "#a5916a", "#7c7f68"][i % 3], { seg: 24, m: "cloth", top: 0.86 }); k.block(0, 0, 0.55, 0.55); k.shade(0, 0, 0.9, 0.9, 0.5); }));
  { const w = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 6 * 2 * PI; w.push(P(1262 + t * 498, 489 + t * 36 - Math.cos(a) * 21)); } k.ribbon("plaster", w, 0.05, 0, LOW, "#d8cdbc", {}); k.ribbon("glow", w, 0.09, 0.0, 0.03, "#ffcf96", { block: false }); }
  // a basin in the corridor's recess
  k.at(...P(1181, 1212), PI, () => F.basin(k, 0.8));

  // ---- the glass front to the court: posts, a pair of doors standing open, stone over it up to the overhang ----
  { const A = P(1780, 505), B = P(1780, 1026); k.front(A, B, LOW, { door: [(700 - 505) * m, (823 - 505) * m], out: [1, 0], bay: 1.6, head: 2.5 }); k.ribbon("stone", [A, B], 0.24, LOW - 0.02, EAVE + 0.02, "#ffffff", { bay: 2.4, block: false, top: false }); }

  for (let i = 0; i < 4; i++) for (const e of [0, 1]) { const x = 0.2 + i * 2.1, z = 4 + e * 5; if (x > 6 && e) continue; k.cyl(x, EAVE - 0.012, z, 0.09, 0.012, "#2b211b", { seg: 16, m: "metal" }); k.cyl(x, EAVE - 0.016, z, 0.068, 0.006, "#fff1dc", { seg: 16, m: "glow" }); }   // lamps in the overhang
  // ---- what a floor and its glass carry: hair-fine scratches in the polish, sockets, the marks on the glass that warn of it, the way out ----
  { const s = new Decals(), put = (n, [x, z], y, o) => s.add(n, x, y, z, o);
    [[905, 610], [720, 575], [1130, 660], [1440, 755], [1650, 765], [480, 560]].forEach((p, i) => put("scratch", P(...p), 0.022, { rot: i * 1.1, k: 1.5, a: 0.5 }));
    put("scuffs", P(1730, 762), 0.022, { rot: 0.4, k: 0.8, a: 0.28 }); put("scuffs", P(352, 455), 0.022, { rot: 2, k: 0.8, a: 0.25 });
    put("floorbox", P(838, 700), 0.022, {}); put("floorbox", P(1565, 700), 0.022, {});
    const dots = (a, b, clear) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = Math.floor(l / 0.8), w = Math.atan2(-u[1], u[0]); for (let i = 0; i < n; i++) { const t = (l - n * 0.8) / 2 + (i + 0.5) * 0.8; if (t > clear[0] - 0.4 && t < clear[1] + 0.4) continue; for (const y of [1.0, 1.5]) for (const e of [0, PI]) s.add("dots", a[0] + u[0] * t + Math.sin(w + e) * 0.012, y, a[1] + u[1] * t + Math.cos(w + e) * 0.012, { way: w + e, a: 0.8 }); } };
    dots(P(1780, 505), P(1780, 1026), [(700 - 505) * m, (823 - 505) * m]); dots(P(322, 275), P(268, 630), [0, 0]);
    s.add("exit", FRONT_DOOR[0] - 0.12, 2.72, FRONT_DOOR[1], { way: -PI / 2 }); { const [x, z] = P(295, 452); s.add("exit", x + 0.14, 2.8, z, { way: PI / 2 - 0.15 }); }
    s.build(std, group, { map: k.map, wet: 0.4 }); }
  k.build(mats, group); group.position.y = floor;
  // from far off the glass is plain dark glass and nothing of the rooms is drawn
  const far = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: "#2f3a40", roughness: 0.1, envMapIntensity: 0.9, side: THREE.DoubleSide, clippingPlanes: planes }); far.userData.unseen = true;
  for (const [a, b, h] of [[P(1780, 505), P(1780, 1026), LOW], [P(322, 275), P(268, 630), GATE], [P(243, 2), P(158, 188), HIGH]]) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0], 0, a[1]), new THREE.Vector3(b[0], 0, b[1]), new THREE.Vector3(b[0], h, b[1]), new THREE.Vector3(a[0], h, a[1])]); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); far.add(new THREE.Mesh(g, dark)); }
  const ring = [P(83, 380), P(150, 185), P(245, -10), P(940, 337), P(1000, 340), P(1190, -10), P(1400, 60), P(1230, 440), P(1780, 500), P(1780, 1031), P(1640, 1036), P(1215, 965), P(1215, 1240), P(1155, 1240), P(1155, 1425), ...EXT, P(970, 1425), P(970, 830), P(920, 820), P(83, 816)];
  const inside = (x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; };
  const porch = (x, z) => x > FRONT_DOOR[0] - 0.4 && x < FRONT_DOOR[0] + 3 && Math.abs(z - FRONT_DOOR[1]) < 1.15;
  // the two lifts a visitor can ride. They are numbers 1 and 2 of the tower's own three (fitout.js), so a car is the same car upstairs
  const lift = {
    car: (x, z) => { const i = cars.findIndex(({ box: [a, b, c, d] }) => x > a + 0.05 && x < c - 0.1 && z > b + 0.05 && z < d - 0.05); return i < 0 ? -1 : i + 1; },
    hold(i, on) { if (cars[i - 1]) cars[i - 1].held = on; }, shut: (i) => !cars[i - 1] || cars[i - 1].open < 0.03,
    update(dt, x, z, walking) {   // the doors part when a visitor comes into the lift lobby, or stands in the car
      let moved = false; for (const c of cars) { const [a, b, e, d] = c.box, near = walking && !c.held && (Math.hypot(x - c.door[0], z - c.door[1]) < 3.2 || (x > a && x < e + 0.4 && z > b && z < d)), to = near ? 1 : 0; if (c.open === to) continue;
        c.open = Math.abs(to - c.open) < 0.01 ? to : c.open + (to - c.open) * Math.min(1, dt * 3.2); moved = true; for (const { g, s, at } of c.pair) g.position.z = at + s * (c.w / 4 + c.open * c.w * 0.48); }
      return moved; },
  };
  return { group, far, shiny, ring, lift, load: traced.load, level: floor + 0.018, middle: new THREE.Vector3(-18, 2, 6), room: { name: "lobby", yard: "plaza", has: (x, z) => inside(x, z) || porch(x, z), indoors: inside, into: (x, z) => [x, z], blocks: k.blocks }, size: [...k.lists].map(([a, L]) => [a, L.i.length / 3]) };
}
