// Level 1 of the 20-storey tower: the residents' floor, level with the pool deck. Rooms, walls, doors, columns and every piece
// of furniture stand where the architect draws them on DD-DR-A-GAP-100-L1-TA (1:100, "Amenity 551.9 m2"): the gym, the
// playground, the multifunctional and meeting areas, the sauna, the games room ("Play & Rest"), changing rooms and WCs.
// Read off the sheet to about 2 cm; the sheet was laid on the tower's own plan by its lifts and its glass, which agree to 3 cm.
// The look follows the project's own pictures of the gym and the co-working space. What the sheet does not give is indicative:
// heights of rooms and furniture, colours, lamps, the make of the machines, and what stands on the tables.
import * as THREE from "./vendor/three.module.min.js";
import { Decals } from "./decal.js?v=5";
import { fine, boxed } from "./finish.js?v=5";
import { Kit, F, dress, lightPlan, tracedLight } from "./kit.js?v=7";
import { readModels, gather, dressModels, gymFile } from "./gymkit.js?v=2";

// points read on the sheet's two halves, in metres from the middle of the tower's plan
const N = (x, y) => [x * 0.012708 - 13.677, y * 0.012708 - 16.421], S = (x, y) => [x * 0.012061 - 13.677, y * 0.012061 + 3.478], n = 0.012708, s = 0.012061;
const TOP = 3.6, LOW = 3.05, DOOR = 2.15, PI = Math.PI;                               // top of the glass; the flat ceilings; door heads

// walls [x0, y0, x1, y1]: c the concrete core, w the block walls
const WN = {
  c: [[640, 653, 1165, 684], [1252, 653, 1561, 684], [640, 684, 672, 1596], [1529, 684, 1561, 1596], [672, 1565, 1165, 1596], [1252, 1565, 1529, 1596], [876, 684, 896, 1215], [672, 1215, 782, 1235], [865, 1215, 1165, 1235], [1252, 1215, 1529, 1235], [896, 846, 1113, 865], [896, 1030, 1093, 1050], [1097, 684, 1113, 695], [1097, 775, 1113, 905], [1093, 990, 1113, 1088], [1093, 1175, 1113, 1215], [1305, 684, 1325, 692], [1305, 778, 1325, 1215], [1325, 1180, 1529, 1191], [1297, 1235, 1317, 1280], [1297, 1383, 1317, 1428], [1317, 1409, 1529, 1428]],
  w: [[160, 653, 640, 665], [53, 670, 81, 686], [355, 665, 371, 855], [55, 1017, 322, 1032], [400, 1017, 640, 1032], [298, 1032, 314, 1404], [298, 1476, 314, 1707], [409, 1032, 424, 1376], [409, 1451, 424, 1596], [424, 1581, 640, 1596], [594, 1383, 640, 1454], [165, 1226, 298, 1234], [165, 1234, 173, 1242], [165, 1305, 173, 1362], [173, 1314, 298, 1323], [424, 1189, 550, 1198], [543, 1198, 550, 1210], [424, 1280, 543, 1288], [543, 1268, 550, 1328], [931, 617, 1010, 653],
    [1659, 653, 2040, 668], [1659, 668, 1675, 683], [1659, 757, 1675, 1114], [1675, 770, 1728, 786], [1804, 770, 1832, 786], [1817, 786, 1832, 1140], [1675, 929, 1817, 945], [1675, 1099, 1690, 1114], [1766, 1099, 1817, 1114], [1832, 1099, 2040, 1114], [1817, 1215, 1832, 1270], [1659, 1241, 1817, 1256], [1659, 1256, 1675, 1707], [1820, 1345, 1832, 1610], [1832, 1420, 1844, 1433], [1920, 1420, 1972, 1433], [1961, 1407, 1972, 1420], [1961, 1433, 1972, 1610], [1961, 1256, 2134, 1272], [1961, 1272, 1972, 1332], [1675, 1608, 2040, 1616], [1675, 1616, 1872, 1650], [2119, 1099, 2149, 1163], [2134, 1242, 2149, 1272],
    [754, 1235, 770, 1380], [770, 1364, 782, 1380], [862, 1364, 877, 1380], [877, 1329, 1120, 1345], [1105, 1345, 1120, 1467], [877, 1345, 900, 1565], [900, 1428, 1105, 1443], [1105, 1555, 1120, 1565], [1297, 1428, 1312, 1438], [1297, 1520, 1312, 1565], [1442, 1428, 1458, 1565]],
  k: [[97, 58, 144, 137], [695, 58, 757, 137], [1332, 58, 1395, 137], [2052, 58, 2107, 137], [81, 631, 160, 686], [2040, 626, 2119, 682], [81, 1107, 160, 1154], [2040, 1099, 2119, 1154], [81, 1565, 160, 1612], [2040, 1561, 2119, 1616]],                      // the columns
};
const WS = {
  w: [[58, 149, 314, 165], [330, 149, 495, 165], [314, 149, 330, 165], [575, 149, 1197, 165], [1182, 165, 1197, 862], [1404, 149, 1471, 165], [1550, 149, 1764, 165], [1404, 165, 1420, 660], [1420, 660, 1470, 705], [1404, 788, 1420, 826], [1764, 82, 1980, 90], [1971, 53, 1980, 82], [1980, 45, 2149, 53], [427, 165, 479, 203], [86, 426, 169, 454], [745, 792, 795, 829]],
  k: [[86, 454, 169, 504], [102, 908, 152, 1024], [737, 421, 795, 537], [745, 829, 795, 911], [1404, 705, 1470, 788]],
};
// doors: the opening [x0, y0, x1, y1], and for one that stands open as drawn its hinge and the way the leaf points (0 south, a quarter turn east)
const DN = [[1165, 653, 1252, 684, [1168, 686], 0], [1165, 1215, 1252, 1235, [1250, 1213], PI], [1165, 1565, 1252, 1596, [1250, 1563], PI], [322, 1017, 400, 1032, [326, 1015], PI], [298, 1404, 314, 1476, [297, 1474], -PI / 2], [409, 1376, 424, 1451, [425, 1449], PI / 2], [1659, 683, 1675, 757, [1676, 755], PI / 2], [1728, 770, 1804, 786, [1800, 788], 0], [1690, 1099, 1766, 1114, [1692, 1097], PI], [1817, 1140, 1832, 1215, [1834, 1142], PI / 2], [1820, 1270, 1832, 1345, [1818, 1272], -PI / 2], [1844, 1420, 1920, 1433, [1846, 1418], PI], [1961, 1332, 1972, 1407, [1974, 1405], PI / 2],
  // shut: stairs, lifts, stores and plant
  [1097, 695, 1113, 775, null, 1], [782, 1215, 865, 1235, null, 0], [1305, 692, 1325, 778, null, -1], [770, 1364, 862, 1380, null, 0], [1105, 1467, 1120, 1555, null, 1], [1297, 1438, 1312, 1520, null, -1]];
const DS = [[495, 149, 575, 165, [498, 166], 0], [1471, 149, 1550, 165, [1474, 166], 0]];
const LIFTS = [[1093, 905, 1113, 990, 1], [1093, 1088, 1113, 1175, 1], [1297, 1280, 1317, 1383, -1]];
// the two ways out to the pool deck, on the glass: the pair of doors at the end of the south corridor, and the one of corridor 2
const OUT = [{ a: [1.435, 13.9], b: [3.269, 13.56], n: [0.18, 0.984] }, { a: [13.42, -1.616], b: [13.42, -0.663], n: [1, 0] }];

// where a visitor is put by one press, and the way they look (0 south, a quarter turn east)
export const CLUB_SPOTS = [
  { id: "club-gym", name: "rGym", at: S(660, 345), a: -0.35 }, { id: "club-play", name: "rKids", at: S(1530, 330), a: 1.35 },
  { id: "club-work", name: "rCowork", at: N(1210, 560), a: 2.55 }, { id: "club-meet", name: "rMeeting", at: N(645, 470), a: -1.95 },
  { id: "club-sauna", name: "rSauna", at: N(560, 965), a: -2.05 }, { id: "club-games", name: "rGames", at: N(1880, 1040), a: 2.6 },
];

const TRACED = { box: [-13.6, 0.1, -16.8, 27.8, 3.5, 33.8], n: [70, 8, 84], top: [0.565, 0.19] };   // as the tracer gave them
export function buildClub({ ring, cut, glows, small, leaf }) {
  const group = new THREE.Group(), x0 = -13.6, z0 = -16.8, W = 27.8, D = 33.8, k = new Kit((x, z) => [(x - x0) / W, 1 - (z - z0) / D]);
  // ---- the light: the lamps, then the picture of what they and the glass give ----
  const [SE, SW, NW, NE] = ring, lamps = [];
  const frames = [[230, 420], [480, 420], [960, 300], [960, 560], [300, 740], [560, 640], [620, 300]].map(([x, y]) => S(x, y)); for (const [x, z] of frames) lamps.push([x, z, 3.4, 0.5]);
  const squares = []; for (let x = -11.4; x < 13; x += 2.4) for (const z of [-14.6, -12.2, -9.8]) squares.push([x, z]); for (const [x, z] of squares) lamps.push([x, z, 2.5, 0.3]);
  const spots = [...[[420, 1650], [700, 1650], [980, 1650], [1210, 1650], [1450, 1650], [361, 1120], [361, 1300], [361, 1500], [1610, 760], [1610, 960], [1610, 1160], [1610, 1360], [1610, 1540], [1210, 760], [1210, 900], [1210, 1080], [1210, 1290], [1210, 1470], [1000, 1280], [215, 1120], [230, 1210], [230, 1420], [215, 1640], [490, 1110], [500, 1230], [500, 1420], [560, 1500], [130, 930], [300, 940], [560, 940], [200, 760], [500, 760], [1740, 725], [1750, 1175], [1890, 1330], [1930, 1210], [2070, 1210], [1745, 1330], [1745, 1500], [1900, 1520], [2050, 1340], [2050, 1500], [1920, 800], [1920, 960], [2030, 880]].map(([x, y]) => N(x, y)), ...[[1290, 240], [1290, 440], [1290, 640], [1560, 260], [1857, 200], [2100, 260], [1560, 500], [1857, 365], [2100, 480], [1700, 640]].map(([x, y]) => S(x, y))];
  for (const [x, z] of spots) lamps.push([x, z, 2.1, 0.42]);
  const rect = (f, r) => { const [a, b] = f(r[0], r[1]), [c, d] = f(r[2], r[3]); return [a, b, c, d]; };
  const lines = [...[...WN.c, ...WN.w].map((r) => rect(N, r)), ...WS.w.map((r) => rect(S, r))].map(([a, b, c, d]) => (c - a > d - b ? [a, (b + d) / 2, c, (b + d) / 2] : [(a + c) / 2, b, (a + c) / 2, d]));
  const light = lightPlan([x0, z0, W, D], { glass: [[...SE, ...SW], [...SW, ...NW], [...NW, ...NE], [...NE, ...SE]], lamps, walls: lines, base: 0.24, px: small ? 256 : 512 });

  const traced = tracedLight("club", TRACED, { glows, day: [3, 2.2], eve: [0.04, 3.4] });
  const { std, tex, speck, mats: basic, rnd } = dress({ light, planes: [cut], glows, small, traced }); traced.shade = basic.shade;
  const mats = { ...basic,
    // FT 08: carpet tiles, as in the co-working picture; FT 05: the gym's rubber; FT 09: stone tiles; FT 06: the playground's soft floor
    carpet: tex(512, 512, (g, r) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = `hsl(28,${3 + r() * 4}%,${[34, 42, 50, 58, 46][Math.floor(r() * 5)]}%)`; g.fillRect(x * 128, y * 64, 128, 64); } speck(g, r, 512, 512, 26000, ["rgba(20,18,16,.16)", "rgba(255,250,240,.12)"], 1, 2); g.fillStyle = "rgba(20,16,12,.25)"; for (let y = 0; y < 512; y += 64) g.fillRect(0, y, 512, 1); }, { roughness: 1 }),
    rubber: tex(512, 512, (g, r) => { g.fillStyle = "#34383c"; g.fillRect(0, 0, 512, 512); speck(g, r, 512, 512, 9000, ["#4a4f54", "#23262a", "#5e6469", "#2c3034"], 1, 2); g.fillStyle = "rgba(10,10,12,.6)"; for (const v of [0, 256]) { g.fillRect(v, 0, 2, 512); g.fillRect(0, v, 512, 2); } }, { roughness: 0.8 }),
    tile: tex(256, 256, (g, r) => { g.fillStyle = "#bdb3a4"; g.fillRect(0, 0, 256, 256); for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) { g.fillStyle = `hsl(34,${14 + r() * 4}%,${72 + r() * 5}%)`; g.fillRect(x + 1.5, y + 1.5, 125, 125); } speck(g, r, 256, 256, 900, ["rgba(120,96,70,.18)", "rgba(255,255,255,.2)"], 1, 3); }, { roughness: 0.4, envMapIntensity: 0.3 }),
    soft: tex(512, 512, (g, r) => { g.fillStyle = "#b98a6c"; g.fillRect(0, 0, 512, 512); speck(g, r, 512, 512, 7000, ["rgba(90,50,30,.3)", "rgba(236,200,166,.35)", "rgba(206,150,112,.5)"], 2, 2); }, { roughness: 1 }),
    wood: tex(512, 512, (g, r) => { for (let x = 0; x < 4; x++) { g.fillStyle = `hsl(${27 + r() * 3},${26 + r() * 5}%,${40 + r() * 5}%)`; g.fillRect(x * 128, 0, 128, 512); for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(${r() < 0.6 ? "60,30,14" : "230,180,130"},${0.05 + r() * 0.09})`; g.fillRect(x * 128 + r() * 126, 0, 1 + r() * 2, 512); } g.fillStyle = "rgba(24,12,6,.85)"; g.fillRect(x * 128, 0, 3, 512); } g.fillStyle = "rgba(24,12,6,.7)"; g.fillRect(0, 0, 512, 3); }, { roughness: 0.55, envMapIntensity: 0.25 }),
    concrete: tex(512, 512, (g, r) => { g.fillStyle = "#a39d94"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { const x = r() * 512, y = r() * 512, R = 20 + r() * 70, f = g.createRadialGradient(x, y, 0, x, y, R), c = r() < 0.5 ? "84,78,70" : "206,200,190"; f.addColorStop(0, `rgba(${c},.035)`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - R, y - R, R * 2, R * 2); } speck(g, r, 512, 512, 900, ["rgba(60,54,48,.10)", "rgba(230,226,220,.10)"], 1, 1.5); for (const [x, y] of [[64, 128], [448, 128], [64, 384], [448, 384]]) { g.fillStyle = "rgba(50,44,38,.5)"; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } g.fillStyle = "rgba(50,44,38,.28)"; g.fillRect(0, 0, 512, 1.5); g.fillRect(0, 0, 1.5, 512); }, { roughness: 0.95 }),
    plaster: tex(64, 64, (g) => { g.fillStyle = "#efe8dc"; g.fillRect(0, 0, 64, 64); }, { roughness: 0.95, side: THREE.DoubleSide }),
    steam: tex(256, 256, (g, r) => { g.fillStyle = "#8d8172"; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 16) for (let x = 0; x < 256; x += 16) { g.fillStyle = `hsl(${24 + r() * 10},${22 + r() * 16}%,${52 + r() * 16}%)`; g.fillRect(x + 0.7, y + 0.7, 14.6, 14.6); } }, { roughness: 0.3, envMapIntensity: 0.4 }),
    pine: tex(256, 256, (g, r) => { for (let y = 0; y < 256; y += 32) { g.fillStyle = `hsl(${31 + r() * 4},${36 + r() * 6}%,${56 + r() * 7}%)`; g.fillRect(0, y, 256, 32); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(110,60,24,${0.06 + r() * 0.12})`; g.fillRect(0, y + r() * 31, 256, 1); } g.fillStyle = "rgba(60,30,12,.7)"; g.fillRect(0, y, 256, 2); } }, { roughness: 0.7 }),
    mural: tex(1024, 512, (g, r) => { g.fillStyle = "#f3dfc0"; g.fillRect(0, 0, 1024, 512); for (const [c, y, a] of [["#e9a867", 330, 60], ["#c96f3f", 390, 46], ["#7f9a55", 440, 30]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 1024; x += 8) g.lineTo(x, y - Math.sin((x / 1024) * PI * 4 + y) * a * 0.6 - Math.sin((x / 1024) * PI * 2 + a) * a * 0.4); g.lineTo(1024, 512); g.fill(); } g.fillStyle = "#e07b39"; g.beginPath(); g.arc(770, 150, 62, 0, 7); g.fill();
      for (const [x, y, z] of [[180, 372, 1], [420, 340, 0.8], [900, 380, 1.1]]) { g.fillStyle = "#5a3a28"; g.fillRect(x - 5 * z, y - 120 * z, 10 * z, 130 * z); g.fillStyle = "#55753c"; for (const [a, b, c] of [[0, -132, 74], [-44, -112, 50], [46, -116, 52]]) { g.beginPath(); g.ellipse(x + a * z, y + b * z, c * z, 17 * z, 0, 0, 7); g.fill(); } } }, { roughness: 0.95 }),
    leaves: leaf, leaf: std({ vertexColors: true, roughness: 0.9 }),
  };
  for (const n in mats) mats[n].name ||= "club:" + n;
  for (const [n, name, per, more] of [["carpet", "carpet", 2], ["rubber", "rubber", 1], ["tile", "clubtile", 1.2], ["soft", "soft", 1.4], ["wood", "panel", 2.4], ["concrete", "concrete", 3], ["plaster", "plaster", 1, { relief: 0.7 }], ["steam", "steam", 1.2], ["pine", "pine", 1.2]]) fine(mats[n], name, { per, near: 6, far: 26, ...more });
  boxed(mats.cloth, "fabric", { tint: 0.7, near: 3, far: 14 });
  // joinery, painted walls, pads and bare concrete each have their own surface
  fine(mats.timber, "veneer", { per: 1, near: 4, far: 20 }); boxed(mats.vinyl, "leather", { tint: 0.6, near: 3, far: 14 }); boxed(mats.frame, "powder", { tint: 0.6, near: 3, far: 14 });
  boxed(mats.paint, "plaster", { relief: 0.7, tint: 0.5, near: 6, far: 26 }); boxed(mats.step, "stucco", { tint: 0.8, near: 4, far: 18 }); boxed(mats.mural, "plaster", { relief: 0.7, tint: 0.4, near: 5, far: 20 });

  // ---- walls, columns, doors ----
  const caps = [], blockOf = ([a, b, c, d]) => k.block((a + c) / 2, (b + d) / 2, c - a, d - b), slab = ([a, b, c, d], y, h, col, m) => k.box((a + c) / 2, y, (b + d) / 2, c - a, h, d - b, col, { m });
  const inGym = ([a, b, c, d]) => a < 0.8 && b > 5.2;
  for (const r of [...WN.c.map((v) => rect(N, v)), ...WN.w.map((v) => rect(N, v)), ...WS.w.map((v) => rect(S, v))]) { slab(r, 0, TOP, "#ece5d8", "paint"); blockOf(r); caps.push(r); }
  for (const r of [...WN.k.map((v) => rect(N, v)), ...WS.k.map((v) => rect(S, v))]) { slab(r, 0, TOP, inGym(r) ? "#8f8a82" : "#c9c0b2"); blockOf(r); caps.push(r); }
  { const [x, z] = S(2162, 622); k.at(x, z, 0.175, () => { k.box(0, 0, 0, 1.49, TOP, 0.72, "#c9c0b2", { m: "paint" }); k.block(0, 0, 1.49, 0.72); }); }                    // the column turned square to the slanted front
  const leafAt = (hx, hz, way, w, col = "#83634b") => k.at(hx, hz, way, () => { k.box(0, 0.01, w / 2, 0.045, DOOR - 0.03, w, col, { m: "timber" }); for (const e of [-1, 1]) k.bar([e * 0.055, 1.02, w - 0.1], [e * 0.055, 1.02, w - 0.24], 0.011, "#c4c7c9"); });
  for (const [f, list, m] of [[N, DN, n], [S, DS, s]]) for (const [a, b, c, d, hinge, way] of list) {
    const r = rect(f, [a, b, c, d]), wide = c - a > d - b, w = (wide ? c - a : d - b) * m; slab(r, DOOR, TOP - DOOR, "#ece5d8");
    for (const e of [0, 1]) { const x = wide ? (e ? r[2] - 0.02 : r[0] + 0.02) : (r[0] + r[2]) / 2, z = wide ? (r[1] + r[3]) / 2 : (e ? r[3] - 0.02 : r[1] + 0.02); k.box(x, 0, z, wide ? 0.04 : r[2] - r[0] + 0.03, DOOR, wide ? r[3] - r[1] + 0.03 : 0.04, "#4b2c21", { m: "timber" }); }
    k.box((r[0] + r[2]) / 2, DOOR - 0.04, (r[1] + r[3]) / 2, r[2] - r[0] + (wide ? 0 : 0.03), 0.04, r[3] - r[1] + (wide ? 0.03 : 0), "#4b2c21", { m: "timber" });
    if (hinge) leafAt(...f(...hinge), way, w - 0.09); else { const x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2; k.box(x, 0.01, z, wide ? w - 0.08 : 0.05, DOOR - 0.05, wide ? 0.05 : w - 0.08, "#6b5242", { m: "timber" }); blockOf(r); caps.push(r); }
  }
  for (const v of LIFTS) {   // the lifts' steel doors, shut
    const [a, b, c, d] = rect(N, v), x = v[4] > 0 ? c - 0.09 : a + 0.09, z = (b + d) / 2, w = d - b, o = v[4]; slab([a, b, c, d], 2.12, TOP - 2.12, "#ece5d8"); blockOf([a, b, c, d]); caps.push([a, b, c, d]);
    for (const e of [-1, 1]) { k.box(x, 0.01, z + (e * w) / 4, 0.04, 2.1, w / 2 - 0.008, "#b9b4ab", { m: "metal" }); k.box(x + o * 0.09, 0, z + e * (w / 2 + 0.04), 0.05, 2.18, 0.09, "#6f5542", { m: "metal" }); } k.box(x + o * 0.09, 2.11, z, 0.05, 0.09, w + 0.17, "#6f5542", { m: "metal" }); k.box(x + o * 0.12, 1.05, z + w / 2 + 0.24, 0.015, 0.22, 0.09, "#b9b4ab", { m: "metal" }); k.box(x + o * 0.13, 1.14, z + w / 2 + 0.24, 0.008, 0.035, 0.035, "#ffd49a", { m: "glow" });
  }

  // ---- floors and ceilings ----
  const box4 = (f, a, b, c, d) => [f(a, b), f(c, b), f(c, d), f(a, d)], inner = ring;
  k.level("carpet", inner, 0.004, 2);
  k.level("rubber", [S(55, 165), S(1190, 165), S(1190, 868), [SW[0] + 0.02, SW[1]]], 0.012, 1); k.level("rubber", box4(N, 1675, 668, 2140, 1107), 0.012, 1);
  k.level("tile", box4(N, 45, 665, 640, 1032), 0.012, 1.2); k.level("tile", [N(45, 1032), N(306, 1032), N(306, 1707), N(45, 1707)], 0.013, 1.2); k.level("tile", box4(N, 416, 1032, 640, 1588), 0.013, 1.2); k.level("tile", box4(N, 1665, 1114, 2140, 1612), 0.012, 1.2);
  k.level("soft", [S(1412, 157), S(1764, 157), S(1764, 86), S(1975, 86), S(1975, 49), [13.4, S(0, 49)[1]], [SE[0], SE[1]], S(1412, 835)], 0.012, 1.4);
  for (const [x, y, R, c] of [[1857, 365, 1.75, "#e7b071"], [2110, 200, 0.75, "#7f9a55"], [1560, 560, 0.95, "#4f7f94"], [1640, 260, 0.5, "#e9d6a8"], [2060, 560, 0.55, "#b9432c"]]) { const [a, b] = S(x, y); k.cyl(a, 0.0135, b, R, 0.004, c, { seg: 40, m: "cloth" }); }
  // behind the shut doors of the core: bare floors, the two stairs and the lift cars, as seen from above
  for (const r of [[672, 684, 1097, 1215], [1325, 684, 1529, 1180], [1317, 1191, 1529, 1428], [672, 1235, 1105, 1565], [1312, 1428, 1529, 1565]]) k.level("concrete", box4(N, ...r), 0.012, 3);
  for (const [r, up] of [[[676, 690, 874, 1210], -1], [[1329, 690, 1525, 1176], 1]]) { const [a, b, c, d] = rect(N, r), w = (c - a) / 2 - 0.06, l = d - b, m = Math.floor((l - 2.5) / 0.28); for (let i = 0; i < m; i++) { const z = up < 0 ? d - 1.25 - (i + 0.5) * 0.28 : b + 1.25 + (i + 0.5) * 0.28; k.box(a + w / 2, i * 0.17, z, w, 0.17, 0.28, i % 2 ? "#a8a196" : "#b4ada2", { m: "step" }); k.box(c - w / 2, 0.012, z - up * 0.13, w, 0.006, 0.02, "#5b554d"); } k.box((a + c) / 2, 0, (b + d) / 2, 0.07, 1.6, l - 2.5, "#3a251a", { m: "metal" }); }
  for (const r of [[900, 869, 1088, 1026], [900, 1054, 1088, 1211], [1324, 1240, 1500, 1404]]) { const [a, b, c, d] = rect(N, r), X = (a + c) / 2, Z = (b + d) / 2, w = c - a - 0.24, e = d - b - 0.24; k.box(X, 0.02, Z, w, 0.03, e, "#6b5242", { m: "timber" }); for (const q of [-1, 1]) { k.box(X, 0, Z + (q * e) / 2, w, 2.2, 0.03, "#b9b4ab", { m: "metal" }); } k.box(r[0] < 1000 ? a + 0.12 : c - 0.12, 0, Z, 0.03, 2.2, e, "#b9b4ab", { m: "metal" }); }
  const flatTop = [box4(N, 45, 653, 640, 1707), box4(N, 640, 1590, 1667, 1716), box4(N, 1555, 653, 1667, 1600), box4(N, 1659, 653, 2140, 1614), box4(N, 1113, 684, 1305, 1565), box4(N, 672, 1235, 1113, 1380), box4(S, 1190, 157, 1412, 866), [S(1404, 157), S(1764, 157), S(1764, 86), S(1980, 86), S(1980, 45), [13.4, S(0, 45)[1]], [SE[0], SE[1]], S(1404, 835)]];
  flatTop.forEach((p, i) => k.level("plaster", p, LOW + (i % 2) * 0.004, 1, false));
  k.level("concrete", [S(45, 150), S(1197, 150), S(1197, 868), SW], TOP - 0.02, 3, false);
  k.level("wood", [NW, NE, [NE[0], N(0, 660)[1]], [NW[0], N(0, 660)[1]]], TOP - 0.02, 2.4, false);
  // the edge of the lower ceilings against the glass, so no gap shows from outside
  { const y = LOW, h = TOP - LOW; k.wall("plaster", N(60, 653), N(60, 1716), y, TOP, 1); k.wall("plaster", N(2122, 1716), N(2122, 653), y, TOP, 1); k.wall("plaster", S(1412, 822), S(2235, 676), y, TOP, 1); k.wall("plaster", S(1190, 850), S(1404, 812), y, TOP, 1); }
  // the timber grid over the multifunctional area, with lit squares in it
  { const x1 = NW[0] + 0.15, x2 = NE[0] - 0.15, a = NW[1] + 0.15, b = N(0, 645)[1]; for (let x = x1; x <= x2; x += 0.6) k.box(x, 3.36, (a + b) / 2, 0.035, 0.2, b - a, "#7d5f49", { m: "timber" }); for (let z = a; z <= b; z += 0.6) k.box((x1 + x2) / 2, 3.365, z, x2 - x1, 0.19, 0.035, "#86664e", { m: "timber" }); for (const [x, z] of squares) { const X = x1 + (Math.round((x - x1) / 0.6 - 0.5) + 0.5) * 0.6, Z = a + (Math.round((z - a) / 0.6 - 0.5) + 0.5) * 0.6; k.box(X, 3.43, Z, 0.56, 0.02, 0.56, "#fff1dc", { m: "glow" }); } }
  for (const [x, z] of spots) { k.cyl(x, LOW - 0.012, z, 0.075, 0.014, "#2b211b", { seg: 16, m: "metal" }); k.cyl(x, LOW - 0.016, z, 0.055, 0.006, "#fff1dc", { seg: 16, m: "glow" }); }
  for (const [x, z] of frames) k.at(x, z, 0, () => F.frame(k, 1.9, 1.3, 2.85, TOP - 0.03));

  // ---- the glass front: posts 1.47 m apart as drawn, a sill and a head, and the ways out ----
  const E2 = [[SE, SW], [SW, NW], [NW, NE], [NE, SE]], outs = [];
  E2.forEach(([a, b], side) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, rot = Math.atan2(-uz, ux), P = (t) => [a[0] + ux * t, a[1] + uz * t], T = ([x, z]) => (x - a[0]) * ux + (z - a[1]) * uz;
    const o = side === 0 ? OUT[0] : side === 3 ? OUT[1] : null, gap = o ? [T(o.a), T(o.b)].sort((p, r) => p - r) : null, runs = gap ? [[0, gap[0]], [gap[1], l]] : [[0, l]];
    const pane = (t0, t1, y0, y1) => { const A = P(t0), B = P(t1); k.wall("pane", A, B, y0, y1); };
    for (const [t0, t1] of runs) {
      const c = Math.max(1, Math.round((t1 - t0) / 1.47)); pane(t0, t1, 0.1, TOP); for (let i = 0; i <= c; i++) { const [x, z] = P(t0 + ((t1 - t0) * i) / c); k.box(x, 0, z, 0.06, TOP + 0.03, 0.15, "#3a251a", { m: "frame", rot }); }
      const [x, z] = P((t0 + t1) / 2), w = t1 - t0; k.box(x, 0, z, w, 0.1, 0.15, "#3a251a", { m: "frame", rot }); k.block(x, z, w, 0.2, rot);
    }
    const [x, z] = P(l / 2); k.box(x, TOP - 0.05, z, l, 0.1, 0.16, "#3a251a", { m: "frame", rot });
    if (gap) {   // doors standing open, a head over them, and the ground before them
      const m = P((gap[0] + gap[1]) / 2), w = gap[1] - gap[0]; pane(gap[0], gap[1], 2.45, TOP); k.box(m[0], 2.4, m[1], w, 0.08, 0.16, "#3a251a", { m: "frame", rot });
      const way = Math.atan2(o.n[0], o.n[1]), two = w > 1.4, wl = two ? w / 2 - 0.04 : w - 0.05;
      for (const e of two ? [0, 1] : [0]) { const [hx, hz] = P(gap[0] + (e ? w - 0.04 : 0.04)); k.at(hx, hz, way, () => { k.box(0, 0.02, 0.03, 0.05, 2.36, 0.06, "#3a251a", { m: "frame" }); k.box(0, 0.02, wl, 0.05, 2.36, 0.06, "#3a251a", { m: "frame" }); for (const y of [0.02, 2.31]) k.box(0, y, wl / 2, 0.05, 0.08, wl, "#3a251a", { m: "frame" }); for (const u of [-1, 1]) k.bar([u * 0.06, 0.7, wl - 0.12], [u * 0.06, 1.6, wl - 0.12], 0.014, "#c4c7c9"); const f = k.f; k.wall("pane", [f.x + f.s * 0.05, f.z + f.c * 0.05], [f.x + f.s * wl, f.z + f.c * wl], 0.1, 2.31); }); }
      outs.push({ m, u: [ux, uz], n: o.n, w });
    }
  });
  // black blinds, half drawn up, in the gym (as in its picture)
  for (const [a, b] of [[[SW[0] + 0.12, SW[1] - 0.25], [SW[0] + 0.12, S(0, 175)[1]]], [S(75, 1050), S(1175, 850)]]) for (let i = 0; i < 9; i++) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); k.box((a[0] + b[0]) / 2, TOP - 0.12 - i * 0.075, (a[1] + b[1]) / 2, l, 0.012, 0.07, "#1d1a18", { rot: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), tilt: 0.5 }); }

  // ---- the gym ----
  const put = (f, x, y, rot, make) => k.at(...f(x, y), rot, make);
  for (const [a, b, y] of [[58, 491, 0.08], [579, 1182, 0.08], [491, 579, DOOR + 0.01]]) k.wall("wood", S(a, 165.6), S(b, 165.6), y, TOP - 0.02, 2.4, 2.4);   // timber panels on the north wall
  // The machines stand here twice: drawn simply (in `far`), for the view from afar and until the models have come, and as real
  // models (`near`, gymkit.js), one line each: name, where on the sheet, the turn, then its place, size and turn within that.
  const far = new Kit(k.map), near = [], ONE = [1, 1, 1], stands = (x, y, rot, make, parts) => { const [X, Z] = S(x, y), s = Math.sin(rot), c = Math.cos(rot); far.at(X, Z, rot, make); for (const [name, a = 0, h = 0, b = 0, r = 0, size = ONE, tilt = 0] of parts) near.push([name, X + a * c + b * s, h + 0.013, Z - a * s + b * c, rot + r, size, tilt]); };
  const plates = (y, z, l) => [-1, 1].flatMap((e) => l.map(([x, d, t]) => ["plate", e * x, y, z, 0, [t, d, d]]));
  for (const x of [345, 459, 573, 685, 840]) stands(x, x === 840 ? 805 : 895 - (x - 345) * 0.185, 0, () => F.treadmill(far), [["treadmill"]]);
  for (const y of [543, 621]) stands(155, y, -PI / 2, () => F.bike(far), [["bike"]]); for (const y of [712, 790]) stands(162, y, -PI / 2, () => F.cross(far), [["cross"]]);
  for (const x of [611, 710]) stands(x, 240, 0, () => F.bench(far), [["bench"]]);
  // a bench press: a cage round the flat bench, its bar on the hooks above the head; two sizes of plate at each end
  for (const y of [308, 448]) stands(913, y, PI / 2, () => { F.press(far); far.block(0, 0.5, 1.2, 1.3); }, [["cage", 0, 0, 0.51, PI], ["benchflat", 0, 0, 0.72], ["bar", 0, 1.014, 0.07], ...plates(1.014, 0.07, [[0.628, 0.45, 0.048], [0.678, 0.45, 0.048], [0.72, 0.32, 0.034]])]);
  for (const y of [256, 390]) stands(1153, y, -PI / 2, () => F.stand(far), [["tree"], ...plates(0.32, 0, [0.075, 0.123, 0.171].map((x) => [x, 0.42, 0.044])), ...plates(0.74, 0, [0.075, 0.123, 0.171].map((x) => [x, 0.3, 0.044]))]);
  stands(1153, 324, -PI / 2, () => F.stand(far), [["shelf"], ["kettle", -0.11, 0.15, 0, 0.5], ["kettle", 0.1, 0.15, 0.02, -0.4, [0.92, 0.92, 0.92]], ["ball", -0.1, 0.51, 0, 0.7, [0.88, 0.88, 0.88]], ["ball", 0.12, 0.51, 0.02, 2.2, [0.62, 0.62, 0.62]], ["towel", 0, 0.84, 0, 0, [0.95, 0.8, 0.9]]]);
  for (const y of [510, 647]) stands(1152, y, -PI / 2, () => F.rack(far, 1.4), [["rack", 0, 0, 0.02]]);
  // two towers of cables where the sheet draws the multi-gym, open to the floor
  stands(978, 650, 0, () => { const n = far.blocks.length; F.rig(far, 1.29, 1.9); far.blocks.length = n; far.block(0, 0, 0.85, 1.92); }, [["cable", 0, 0, 0, -PI / 2]]);
  { const [x, z] = rect(S, [285, 292, 402, 329]); near.push(["towel", x, 1.13, z, 0.08, [1, 0.8, 1], 0]); }   // on the desk's ledge
  { // the desk by the door: an L of timber with a stone front
    const [a, b, c, d] = rect(S, [249, 254, 402, 329]), [e, f, , h] = rect(S, [361, 190, 402, 254]); for (const r of [[a, b, c, d], [e, f, c, h]]) blockOf(r);
    k.box((a + c) / 2, 0, d - 0.06, c - a, 1.08, 0.12, "#83634b", { m: "timber" }); k.box((a + c) / 2, 0.16, d + 0.005, c - a - 0.5, 0.78, 0.02, "#b9b6b0", { m: "satin" }); k.box((a + c) / 2, 1.08, d - 0.16, c - a + 0.06, 0.05, 0.36, "#4b2c21", { m: "satin" }); k.box((a + c) / 2, 0.7, (b + d) / 2, c - a, 0.05, d - b, "#83634b", { m: "timber" }); k.box((e + c) / 2, 0.7, (f + h) / 2, c - e, 0.05, h - f, "#83634b", { m: "timber" }); k.box(c - 0.03, 0, (f + d) / 2, 0.06, 0.7, d - f, "#83634b", { m: "timber" }); k.box(a + 0.03, 0, (b + d) / 2, 0.06, 0.7, d - b, "#83634b", { m: "timber" }); k.shade((a + c) / 2, (b + d) / 2, c - a + 0.5, d - b + 0.6, 0.6);
    k.at((a + c) / 2 + 0.2, (b + d) / 2 - 0.05, 0, () => { k.box(0, 0.02, 0, 0.22, 0.012, 0.16, "#8f9397", { m: "metal" }); k.box(0, 0.02, 0, 0.04, 0.2, 0.03, "#8f9397", { m: "metal" }); k.box(0, 0.16, 0.02, 0.56, 0.34, 0.03, "#1d1e20", { m: "satin" }); k.box(0, 0.175, 0.003, 0.53, 0.31, 0.004, "#5f8fb0", { m: "glow" }); }, 0.75); put(S, 317, 230, 0, () => F.task(k)); }
  { // the columns in the middle wear climbing plants, as in the picture
    const r = rnd(77); for (const v of [WS.k[2], WS.k[3]]) { const [a, b, c, d] = rect(S, v), cx = (a + c) / 2, cz = (b + d) / 2; for (let i = 0, m = small ? 150 : 330; i < m; i++) { const e = i % 4, u = r() - 0.5, x = e < 2 ? cx + u * (c - a) : e === 2 ? a - 0.05 : c + 0.05, z = e < 2 ? (e ? d + 0.05 : b - 0.05) : cz + u * (d - b); k.card("leaves", x, 0.25 + r() * (TOP - 0.4), z, 0.19 + r() * 0.13, e < 2 ? (e ? 0 : PI) + (r() - 0.5) : (e === 2 ? -PI / 2 : PI / 2) + (r() - 0.5), -0.5 + r() * 0.5, ["#6f8f4a", "#4f7538", "#839c58", "#40602f"][i % 4], [[0, 0.5, 0.5], [0.5, 0.5, 0.5], [0, 0, 0.5]][i % 3]); } } }
  // mats, kettlebells and rollers on the open floor
  for (const [x, y, c] of [[560, 470, "#77707e"], [500, 560, "#5c6d7a"]]) { const [a, b] = S(x, y); k.soft(a, 0.013, b, 0.62, 0.018, 1.8, c, { r: 0.008, rot: PI / 2 }); }
  for (const [x, y, r] of [[612, 520, 0.11], [630, 545, 0.09]]) { const [a, b] = S(x, y), q = r / 0.11; far.ball(a, r + 0.012, b, r, "#2a2c2f", { m: "satin" }); far.hoop(a, r * 2.1, b, r * 0.55, 0.014, "#2a2c2f", { tilt: PI / 2, seg: 16 }); near.push(["kettle", a, 0.012, b, x, [q, q, q], 0]); }
  // the same for the club's other rooms; a laptop stands at a height h, a and b metres along and across from the point given
  const real = (x, y, rot, make, parts) => { const [X, Z] = N(x, y), s = Math.sin(rot), c = Math.cos(rot); far.at(X, Z, rot, make); for (const [name, a = 0, h = 0, b = 0, r = 0, size = ONE] of parts) near.push([name, X + a * c + b * s, h + 0.006, Z - a * s + b * c, rot + r, size, 0]); };
  const laptop = (x, y, rot, h, a = 0, b = 0) => real(x, y, rot, () => far.at(a, b, 0, () => F.laptop(far), h), [["laptop", a, h - 0.006, b]]);
  const lockers = (x, y, rot, w, n, d, bays) => real(x, y, rot, () => F.lockers(far, w, n, d), Array.from({ length: bays }, (_, i) => ["locker", -w / 2 + ((i + 0.5) * w) / bays, 0, 0, 0, [w / bays / 1.14, 1.08, d / 0.515]]));
  for (const [x, y, r] of [[436, 470, 0.06], [455, 476, -0.05]]) { const [a, b] = S(x, y); near.push(["mat", a, 0.012, b, PI / 2 + r, ONE, 0]); }

  // ---- the playground: the round seat in four parts, on a soft floor (the painted wall and the cushions are indicative) ----
  put(S, 1857, 365, 0, () => { const g = [0.38, 1.84, 3.53, 4.98]; g.forEach((a, i) => F.curved(k, 0.83, 1.34, a + 0.05, (g[i + 1] ?? g[0] + 2 * PI) - 0.05, ["#efdcae", "#e9cf94", "#efdcae", "#e9cf94"][i], { back: 0 })); k.shade(0, 0, 3.4, 3.4, 0.35); for (const [x, z, c] of [[0.25, 0.1, "#b9432c"], [-0.3, 0.25, "#4f7f94"], [0.02, -0.35, "#7f9a55"]]) k.soft(x, 0.014, z, 0.42, 0.14, 0.42, c, { r: 0.06, rot: x * 3 }); });
  k.wall("mural", S(1420.6, 659), S(1420.6, 166), 0.08, LOW, 6, LOW); k.wall("mural", S(1981, 53.8), S(2140, 53.8), 0.08, LOW, 6, LOW);

  // ---- the multifunctional and meeting areas ----
  const RUST = "#a06a50", SAND = "#c9bfae", MOSS = "#7c7f68";
  for (const [x, y, c] of [[847, 163, RUST], [1043, 163, MOSS], [1235, 161, RUST]]) { put(N, x, 143, 0, () => F.curved(k, 0.76, 1.17, PI / 2 + 0.02, PI * 1.5 - 0.02, c, { back: 0.72 })); put(N, x, y, 0, () => F.round(k, 0.4, 0.72)); }
  for (const [x, y, t] of [[790, 222, 847], [880, 222, 847], [994, 222, 1043], [1083, 222, 1043], [1198, 215, 1235], [1292, 215, 1235]]) put(N, x, y, PI + (x < t ? -0.55 : 0.55), () => F.armchair(k, SAND));
  for (const x of [850.5, 1089]) { put(N, x, 499, PI / 2, () => F.table(k, 3.4, 1.05)); for (const y of [397, 464, 535, 597]) for (const e of [-1, 1]) put(N, x + e * 52, y, -e * PI / 2, () => F.task(k)); [430, 565].forEach((y, i) => laptop(x + (i ? 18 : -18), y, i ? PI / 2 : -PI / 2, 0.745)); }
  { const [a, b, c, d] = rect(N, [1395, 61, 2048, 107]); k.box((a + c) / 2, 0.98, (b + d) / 2, c - a, 0.06, d - b, "#83634b", { m: "timber" }); for (let i = 0; i <= 5; i++) k.box(a + 0.1 + ((c - a - 0.2) * i) / 5, 0, (b + d) / 2, 0.05, 0.98, d - b - 0.12, "#2b211b", { m: "metal" }); blockOf([a, b, c, d]); k.shade((a + c) / 2, (b + d) / 2, c - a, 1, 0.4); [1470, 1625, 1805, 1960].forEach((x) => laptop(x, 84, 0, 1.04)); }   // the counter along the north glass
  { const list = [1431, 1492, 1565, 1625, 1691, 1746, 1805, 1863, 1937, 1998]; for (const x of list) put(N, x, 138, PI, () => { F.stool(k, 0.72, RUST); k.soft(0, 0.76, -0.16, 0.36, 0.22, 0.04, RUST, { r: 0.018 }); }); }
  for (const [x, y, a0] of [[1471, 403, 0.75], [1729, 340, 0.45]]) put(N, x, y, a0, () => { F.round(k, 0.4, 0.42); F.curved(k, 0.6, 1.0, 0.5 + PI / 2 - 0.35, 0.5 + PI * 1.5 - 0.95, MOSS); F.curved(k, 0.6, 1.0, 0.5 + PI * 1.5 - 0.35, 0.5 + PI * 2.5 - 0.95, SAND); });
  for (const [x, y, r] of [[1912, 268, PI / 2 + 0.3], [1896, 453, PI / 2 - 0.2], [1700, 612, PI - 0.5], [1808, 612, PI + 0.5]]) put(N, x, y, r, () => F.armchair(k, RUST));
  for (const [x, y] of [[1997, 286], [2012, 491], [1934, 531], [1753, 569]]) put(N, x, y, 0, () => F.round(k, 0.25, 0.42));
  for (const y of [262, 477]) put(N, 2073, y, -PI / 2, () => F.sofa(k, 1.8, SAND)); put(N, 1971, 587, PI, () => F.sofa(k, 1.8, SAND));
  { const [a, b] = N(1659, 652), [c] = N(2040, 652); for (let x = a + 0.05; x < c; x += 0.255) k.box(x, 0, b - 0.045, 0.1, TOP - 0.1, 0.08, "#7d5f49", { m: "timber" }); }   // the upright timbers drawn on the wall of the games room
  put(N, 295, 260, 0, () => { F.table(k, 1.7, 1.08); }); laptop(295, 260, 0, 0.745, 0.2, 0.1); for (const [x, y, r] of [[267, 205, 0], [326, 205, 0], [267, 315, PI], [326, 315, PI], [216, 260, PI / 2], [377, 260, -PI / 2]]) put(N, x, y, r, () => F.chair(k));
  put(N, 533, 188, PI / 2, () => F.table(k, 1.7, 1.08)); for (const [x, y, r] of [[533, 107, 0], [533, 269, PI], [476, 157, PI / 2], [476, 216, PI / 2], [590, 157, -PI / 2], [590, 216, -PI / 2]]) put(N, x, y, r, () => F.chair(k));
  for (const [x, y, r] of [[192, 418, 0.35], [305, 437, -0.4], [415, 425, 0.3], [535, 434, -0.35]]) put(N, x, y, r, () => F.armchair(k, RUST)); for (const x of [253, 466]) put(N, x, 519, 0, () => F.round(k, 0.4, 0.42));
  put(N, 221, 598, PI, () => F.sofa(k, 2.4, SAND, { d: 0.68, arm: 0 })); put(N, 154, 548, PI / 2, () => F.sofa(k, 1.1, SAND, { d: 0.68, arm: 0, pillows: [RUST] })); put(N, 491, 598, PI, () => F.sofa(k, 3.35, SAND, { d: 0.68, arm: 0 })); put(N, 596, 548, -PI / 2, () => F.sofa(k, 1.1, SAND, { d: 0.68, arm: 0, pillows: [MOSS] }));

  // ---- the sauna: the steam room, the sauna with its benches and stove, the plunge tub and its steps ----
  { const [a, b, c, d] = rect(N, [60, 855, 640, 866]), Z = (b + d) / 2; k.wall("pane", [a, Z], [c, Z], 0.05, LOW); for (const x of [57, 222, 363, 482, 638]) k.box(N(x, 0)[0], 0, Z, 0.05, LOW, 0.09, "#3a251a", { m: "metal" }); for (const y of [0, 2.2, LOW - 0.06]) k.box((a + c) / 2, y, Z, c - a, 0.05, 0.08, "#3a251a", { m: "metal" }); for (const x of [262, 430]) k.bar([N(x, 0)[0], 0.8, Z + 0.07], [N(x, 0)[0], 1.5, Z + 0.07], 0.014, "#b98a5a"); k.block((a + c) / 2, Z, c - a, 0.1); }
  k.wall("steam", N(161, 666), N(355, 666), 0, LOW, 1.2); k.wall("steam", N(354.6, 666), N(354.6, 855), 0, LOW, 1.2);
  k.wall("pine", N(371, 666), N(639, 666), 0, LOW, 1.2); k.wall("pine", N(371.4, 855), N(371.4, 666), 0, LOW, 1.2); k.wall("pine", N(639.4, 666), N(639.4, 855), 0, LOW, 1.2); k.level("pine", box4(N, 371, 666, 640, 855), 0.02, 1.2);
  { const [a, b, c, d] = rect(N, [555, 667, 639, 840]), Z = (b + d) / 2; for (const [x, w, y] of [[c - 0.27, 0.54, 0.86], [a + 0.26, 0.52, 0.42]]) { for (let i = 0; i < 5; i++) k.box(x - w / 2 + ((i + 0.5) * w) / 5, y, Z, w / 5 - 0.015, 0.035, d - b, "#c99a63", { m: "timber" }); k.box(x - w / 2 + 0.03, y - 0.09, Z, 0.03, 0.09, d - b, "#a97c4b", { m: "timber" }); } k.box(c - 0.3, 0.42, Z, 0.03, 0.44, d - b, "#b58752", { m: "timber" }); k.box(c - 0.04, 1.3, Z, 0.03, 0.1, d - b, "#c99a63", { m: "timber" }); k.box(c - 0.06, 0.78, Z, 0.01, 0.03, d - b, "#ffb869", { m: "glow" }); blockOf([a, b, c, d]); }
  put(N, 490, 751, 0, () => { k.box(0, 0.04, 0, 0.42, 0.62, 0.5, "#2b2a2a", { m: "satin" }); const r = rnd(5); for (let i = 0; i < 26; i++) k.ball((r() - 0.5) * 0.34, 0.66 + r() * 0.09, (r() - 0.5) * 0.42, 0.05 + r() * 0.03, r() < 0.5 ? "#5c5854" : "#76716b", { seg: 6 }); for (const e of [-1, 1]) { k.box(e * 0.28, 0, 0, 0.03, 0.8, 0.66, "#c99a63", { m: "timber" }); k.box(0, 0.4, e * 0.33, 0.56, 0.05, 0.03, "#c99a63", { m: "timber" }); } k.block(0, 0, 0.6, 0.7); });
  put(N, 141, 932, 0, () => { k.cyl(0, 0, 0, 0.7, 0.9, "#a9743f", { seg: 40, m: "timber" }); for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * PI; k.box(Math.sin(a) * 0.703, 0, Math.cos(a) * 0.703, 0.006, 0.9, 0.01, "#6d4422", { rot: a }); } for (const y of [0.16, 0.74]) k.hoop(0, y, 0, 0.706, 0.012, "#3a251a", { seg: 40 }); k.hoop(0, 0.9, 0, 0.67, 0.035, "#b98350", { m: "satin", seg: 40 }); k.cyl(0, 0.895, 0, 0.64, 0.012, "#5f9fa8", { seg: 40, m: "satin" }); k.block(0, 0, 1.36, 1.36); k.shade(0, 0, 1.9, 1.9, 0.6); });
  put(N, 214, 932, 0, () => { for (let i = 0; i < 3; i++) { k.box(0.22 - i * 0.2, 0.22 + i * 0.22, 0, 0.22, 0.04, 0.62, "#b98350", { m: "timber" }); } for (const e of [-1, 1]) k.bar([0.32, 0.02, e * 0.3], [-0.22, 0.72, e * 0.3], 0.028, "#83634b", { m: "matte" }); k.block(0, 0, 0.62, 0.7); });

  // ---- changing rooms and WCs ----
  for (const y of [1080, 1175]) put(N, 296, y, -PI / 2, () => F.shower(k)); put(N, 126, 1034, 0, () => F.shower(k)); put(N, 265, 1034, 0, () => F.shower(k)); for (const x of [462, 532, 603]) put(N, x, 1034, 0, () => F.shower(k));
  put(N, 262, 1274, -PI / 2, () => F.wc(k)); put(N, 462, 1239, PI / 2, () => F.wc(k)); for (const x of [205, 265]) put(N, x, 1345, 0, () => F.basin(k)); for (const x of [457, 509]) put(N, x, 1311, 0, () => F.basin(k));
  lockers(532, 1563, PI, 2.7, 8, 0.45, 3); lockers(281, 1599, -PI / 2, 2.7, 8, 0.45, 3); lockers(100, 1660, PI / 2, 1.1, 4, 0.4, 1);
  { const [a, b] = N(200, 1590); k.at(a, b, PI / 2, () => { k.box(0, 0.4, 0, 1.5, 0.05, 0.36, "#83634b", { m: "timber" }); for (const e of [-0.6, 0.6]) k.box(e, 0, 0, 0.06, 0.4, 0.3, "#2b211b", { m: "metal" }); k.block(0, 0, 1.5, 0.36); }); }
  for (const y of [1293, 1361]) put(N, 1695, y, PI / 2, () => F.basin(k, 0.8)); for (const x of [1712, 1784, 1874, 2010, 2084]) put(N, x, 1576, PI, () => F.wc(k)); for (const x of [2009, 2077]) put(N, x, 1292, 0, () => F.basin(k, 0.8)); put(N, 1942, 1467, -PI / 2, () => F.basin(k, 0.5));
  for (const x of [1748, 2047]) { const [a, b] = N(x, 1562); k.box(a, 0.15, b, 0.03, 1.95, 1.15, "#83634b", { m: "timber" }); k.block(a, b, 0.05, 1.15); }

  // ---- the games room: the long low unit round two walls, the screen on the east side (the seats and games are indicative) ----
  { const [a, b, c, d] = rect(N, [1927, 683, 2093, 711]), [e, , f, h] = rect(N, [2060, 711, 2093, 1099]); for (const r of [[a, b, c, d], [e, d, f, h]]) { blockOf(r); k.box((r[0] + r[2]) / 2, 0.08, (r[1] + r[3]) / 2, r[2] - r[0], 0.4, r[3] - r[1], "#6f5542", { m: "timber" }); k.box((r[0] + r[2]) / 2, 0.48, (r[1] + r[3]) / 2, r[2] - r[0] + 0.03, 0.035, r[3] - r[1] + 0.03, "#2b211b", { m: "satin" }); k.box((r[0] + r[2]) / 2, 0.05, (r[1] + r[3]) / 2, r[2] - r[0] - 0.05, 0.02, r[3] - r[1] - 0.05, "#ffb869", { m: "glow" }); } }
  put(N, 2106, 1017, -PI / 2, () => F.tv(k, 1.5, 0.6)); { const [a, b] = N(2077, 1017); k.box(a, 0.515, b, 0.2, 0.06, 0.3, "#1d1e20", { m: "satin" }); k.box(a + 0.1, 0.515, b + 0.6, 0.12, 0.3, 0.16, "#1d1e20", { m: "satin" }); }
  for (const [x, y, c, r] of [[1955, 985, RUST, 1.4], [1965, 1062, "#5c6d7a", 1.75]]) real(x, y, r, () => { far.soft(0, 0.01, 0, 0.86, 0.34, 0.86, c, { r: 0.16 }); far.soft(0, 0.18, -0.3, 0.74, 0.5, 0.34, c, { r: 0.16, tilt: -0.35 }); far.block(0, 0, 0.8, 0.8); far.shade(0, 0, 1.15, 1.15, 0.6); }, [["beanbag", 0, 0.004, 0, 0, [0.92, 0.92, 0.92]]]);
  k.wall("wood", N(1832.6, 1098), N(1832.6, 787), 0.08, LOW, 2.4, 2.4);

  // ---- lined walls ----
  k.wall("wood", N(1560.5, 652.4), N(1252, 652.4), 0.08, TOP - 0.05, 2.4, 2.4); k.wall("wood", N(1165, 652.4), N(1010.5, 652.4), 0.08, TOP - 0.05, 2.4, 2.4); k.wall("wood", N(930.5, 652.4), N(161, 652.4), 0.08, TOP - 0.05, 2.4, 2.4);
  k.wall("concrete", N(1561.6, 1595), N(1561.6, 654), 0.08, LOW, 3); k.wall("concrete", N(641, 1596.6), N(1165, 1596.6), 0.08, LOW, 3); k.wall("concrete", N(1252, 1596.6), N(1560, 1596.6), 0.08, LOW, 3);
  k.wall("steam", N(56, 1032.6), N(297.4, 1032.6), 0, LOW, 1.2); k.wall("steam", N(297.4, 1033), N(297.4, 1225), 0, LOW, 1.2); k.wall("steam", N(425, 1032.6), N(639, 1032.6), 0, LOW, 1.2);

  // the walls as the cutting plane shows them: dark, a finger under the cut
  const capG = new THREE.BufferGeometry(); { const p = [], i = []; for (const [a, b, c, d] of caps) { const v = p.length / 3; p.push(a, 0, b, a, 0, d, c, 0, d, c, 0, b); i.push(v, v + 1, v + 2, v, v + 2, v + 3); } capG.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); capG.setIndex(i); }
  const cap = new THREE.Mesh(capG, new THREE.MeshBasicMaterial({ color: "#4a2a16", toneMapped: false })); cap.visible = false; group.add(cap);

  // ---- signs of use, and what a floor carries: rubber marks and chalk in the gym, water by the tub, drains, sockets, the way out ----
  { const s = new Decals(), put = (n, [x, z], y, o) => s.add(n, x, y, z, o);
    [[660, 640, 0], [900, 380, 1.2], [1050, 450, 2.1], [1040, 600, 0.4], [430, 500, 2.8], [720, 420, 1.7]].forEach(([x, y, r], i) => put(i % 3 ? "scuffs" : "scuffsL", S(x, y), 0.018, { rot: r, a: 0.55 }));
    for (const [x, y, r] of [[1085, 520, 0], [1080, 655, 1.4], [660, 310, 2.2]]) put("chalk", S(x, y), 0.019, { rot: r, a: 0.7 });
    put("hopscotch", S(1560, 500), 0.018, { rot: 0.35 });
    for (const [x, y] of [[850.5, 499], [1089, 499], [1600, 470]]) put("floorbox", N(x, y), 0.018, { rot: 0 });
    put("gully", N(262, 985), 0.02, {}); put("gully", N(258, 770), 0.024, {}); put("splashA", N(190, 985), 0.021, { rot: 0.8, k: 0.62 }); put("splashB", N(262, 935), 0.021, { rot: 2, k: 0.5 }); put("feet", N(330, 960), 0.021, { rot: -1.45, a: 0.9 }); put("ring", N(528, 806), 0.026, { rot: 1 });
    for (const { m, n } of outs) { const w = Math.atan2(-n[0], -n[1]); s.add("exit", m[0] - n[0] * 0.09, 2.6, m[1] - n[1] * 0.09, { way: w }); }
    s.build(std, group, { map: k.map }); }
  k.blocks.push(...far.blocks); k.shades.push(...far.shades); far.shades = [];
  k.build(mats, group);
  const drawn = new THREE.Group(); far.build(mats, drawn); group.add(drawn);
  // the real models: asked for when a visitor comes near, shown once the graphics card has them ready; prepare(what) hands them to it
  let gear = null; const load = (prepare) => { traced.load(); if (gear) return; gear = new THREE.Group(); gear.visible = false; gear.ready = false;
    (async () => {
      const H = await readModels(gymFile(small)), names = [...new Set(near.flatMap(([m]) => H.models[m].map((g) => g.m)))], mat = await dressModels(H, std, small, names);
      for (const [m, g] of await gather(H, near, k.map)) { mat[m].name = "gym:" + m; const o = new THREE.Mesh(g, mat[m]); o.name = "gym:" + m; o.receiveShadow = true; gear.add(o); }
      group.add(gear); prepare?.(gear); setTimeout(() => (gear.ready = true), small ? 900 : 500);
    })().catch(() => {});   // nothing lost: the simple ones stay
  };
  const show = (d) => { if (!gear?.ready) return; gear.visible = d < (gear.visible ? 46 : 42); drawn.visible = !gear.visible; };
  for (const m of group.children) if (m.name === "frame") m.castShadow = true;

  // ---- on foot ----
  const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const indoors = (x, z) => inside(ring, x, z), porch = (x, z) => outs.some(({ m, u, n: o, w }) => { const X = x - m[0], Z = z - m[1], a = Math.abs(X * u[0] + Z * u[1]), b = X * o[0] + Z * o[1]; return b > -0.4 && b < 3.6 && a < w / 2 + 0.2; });
  return { group, cap, load, show, blocks: k.blocks, indoors, has: (x, z) => indoors(x, z) || porch(x, z), outs, size: [...k.lists].map(([a, L]) => [a, L.i.length / 3]) };
}
