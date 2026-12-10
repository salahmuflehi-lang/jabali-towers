// Jabali Towers: the section model. A live 3D model of the podium and both towers that is cut by a
// horizontal plane, the way a section box cuts a building in Revit: below the cut the building is
// solid, and at the cut the floor is open so the homes on that level can be seen from above.
// The page drives it by calling section.set(state) every frame; see app.js.
//
// The floor layout is indicative. It follows the small key plans in the sales presentation (a central
// lift core, a three-bedroom home on one corner, a two-bedroom home beside it, one-bedroom homes and
// studios on the other sides). Replace layout() when the architect's typical floor plan is available.
import * as THREE from "./vendor/three.module.min.js";
import { TOWERS, POD, FH, outline, shell, canvasTex, latticeTex, podiumTex } from "./scene.js";

const SLAB = 0.45;                 // thickness of a floor slab
const WH = FH - SLAB;              // clear wall height
const WT = 0.3;                    // wall thickness
const CUT_AT = 1.35;               // a plan is cut this far above the floor
const PX = 40, PAD = 1;            // plan textures: pixels per metre, margin in metres
const BAL = 1.7;                   // depth of the balcony that runs round every floor
const HTOP = TOWERS[0].floors * FH + 12;   // the cut ends above the taller crown
const POCHE = "#4a2a16";
export const TINT = { studio: "#cfe2dc", "1br": "#f6dfc2", "2br": "#ebe0a9", "3br": "#eec6b1" };   // one soft colour per home type
const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));   // the short way round from angle a to angle b
// how far a point on a floor is from the edge of its plate (a rounded rectangle): negative inside
const edgeDist = (t, x, z) => {
  const qx = Math.abs(x) - (t.w / 2 - t.r), qz = Math.abs(z) - (t.d / 2 - t.r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - t.r;
};
// the point on a floor that lies in direction th from its centre, `inset` metres in from the edge
const ringAt = (t, th, inset) => {
  const sx = Math.sin(th), sz = Math.cos(th);
  let lo = 0, hi = Math.hypot(t.w, t.d);
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (edgeDist(t, sx * m, sz * m) < -inset) lo = m; else hi = m; }
  return [sx * lo, sz * lo];
};
const inPoly = (poly, x, z) => {
  let k = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; }
  return k;
};

// One typical floor of a tower, in metres from the centre of the plate (x across, z down the page).
function layout(t) {
  const hw = t.w / 2, hd = t.d / 2, kx = 5.5, kz = 5, m = t.id === "B" ? -1 : 1;   // the second tower is mirrored
  const units = [
    { type: "3br", at: [-8.5, -7.8], poly: [[-hw, -hd], [0.5, -hd], [0.5, -kz], [-kx, -kz], [-kx, 0], [-hw, 0]] },
    { type: "1br", at: [9, -8.6], poly: [[0.5, -hd], [hw, -hd], [hw, -kz], [0.5, -kz]] },
    { type: "1br", at: [9.3, -1.8], poly: [[kx, -kz], [hw, -kz], [hw, kz], [kx, kz]] },
    { type: "studio", at: [8.8, 8.3], poly: [[4.5, kz], [hw, kz], [hw, hd], [4.5, hd]] },
    { type: "studio", at: [1, 8.6], poly: [[-2.5, kz], [4.5, kz], [4.5, hd], [-2.5, hd]] },
    { type: "2br", at: [-9.6, 5.2], poly: [[-hw, 0], [-kx, 0], [-kx, kz], [-2.5, kz], [-2.5, hd], [-hw, hd]] },
  ];
  const walls = [
    // corridor round the core, with a gap at each front door
    [-kx, -kz, -3.6, -kz], [-2.6, -kz, 1.8, -kz], [2.8, -kz, kx, -kz],
    [kx, -kz, kx, -2.6], [kx, -1.6, kx, kz],
    [-kx, kz, -4.6, kz], [-3.6, kz, 0.4, kz], [1.4, kz, 4.5, kz],
    [-kx, -kz, -kx, kz],
    // lift and stair core
    [-4, -3.5, 1, -3.5], [2.4, -3.5, 4, -3.5], [4, -3.5, 4, 3.5], [4, 3.5, -1, 3.5], [-2.4, 3.5, -4, 3.5], [-4, 3.5, -4, -3.5], [0, -3.5, 0, 3.5], [-4, 0, 4, 0],
    // walls between homes
    [0.5, -hd, 0.5, -kz], [-hw, 0, -kx, 0], [-2.5, kz, -2.5, hd], [4.5, kz, 4.5, hd], [kx, -kz, hw, -kz], [kx, kz, hw, kz],
    // rooms inside the homes
    [-7.5, -hd, -7.5, -7], [-3, -hd, -3, -7], [-hw, -4.6, -8.8, -4.6], [-9.6, -4.6, -9.6, -1.6],
    [6.8, -hd, 6.8, -7.6], [6.8, -7.6, 9.2, -7.6],
    [kx, 0.8, 10.2, 0.8], [10.2, 0.8, 10.2, 2.8],
    [9.5, kz, 9.5, 7.4], [2, kz, 2, 7.4],
    [-9, 0, -9, 3.2], [-7.2, 7.2, -7.2, hd], [-7.2, 7.2, -4.8, 7.2],
  ];
  // furniture, so each room reads at a glance: [kind, centre x, centre z, width, depth]
  const furn = [
    ["bed", -9.9, -8.5, 2.0, 1.8], ["bed", -5.3, -8.5, 2.0, 1.6], ["bed", -1.3, -8.5, 1.3, 1.9], ["sofa", -7.3, -1.1, 2.8, 0.95], ["table", -7.4, -5.8, 0.7], ["counter", -10.3, -2.4, 0.65, 3.4],
    ["bed", 10.1, -8.8, 2.0, 1.6], ["sofa", 3.5, -9.1, 2.4, 0.9], ["table", 3.7, -6.7, 0.6], ["counter", 5.3, -5.6, 2.4, 0.6],
    ["sofa", 9.2, -3.8, 2.4, 0.9], ["table", 8.6, -0.7, 0.6], ["bed", 8.2, 3.1, 2.0, 1.6], ["counter", 6.2, -4.4, 0.6, 0.6],
    ["bed", 11.0, 8.2, 1.5, 1.9], ["sofa", 7.0, 8.9, 2.0, 0.85], ["counter", 7.3, 5.6, 2.4, 0.6],
    ["bed", -0.7, 8.5, 1.9, 1.5], ["counter", 3.2, 6.3, 0.6, 2.0], ["table", 3.2, 9.0, 0.5],
    ["bed", -10.5, 1.7, 1.9, 1.6], ["bed", -4.9, 8.7, 2.0, 1.6], ["sofa", -9.6, 8.9, 2.6, 0.9], ["table", -9.5, 5.7, 0.7], ["counter", -7.9, 4.0, 0.6, 2.0],
  ];
  // front doors: [hinge x, hinge z, along the wall x, z, into the home x, z]
  const doors = [[-3.6, -kz, 1, 0, 0, -1], [1.8, -kz, 1, 0, 0, -1], [kx, -2.6, 0, 1, 1, 0], [-4.6, kz, 1, 0, 0, 1], [0.4, kz, 1, 0, 0, 1], [4.5, kz, 1, 0, 0, 1]];
  // where the walls between homes meet the outside: a full-height fin stands there. [x, z, 1 if on an east or west face]
  const fins = [[0.5, -hd, 0], [-2.5, hd, 0], [4.5, hd, 0], [-hw, 0, 1], [hw, -kz, 1], [hw, kz, 1]];
  return {
    kx, kz, m,
    furn: furn.map((f) => [f[0], f[1], f[2] * m, f[3], f[4]]),
    doors: doors.map((d) => [d[0], d[1] * m, d[2], d[3] * m, d[4], d[5] * m]),
    fins: fins.map((f) => [f[0], f[1] * m, f[2]]),
    units: units.map((u) => ({ type: u.type, at: [u.at[0], u.at[1] * m], poly: u.poly.map(([x, z]) => [x, z * m]) })),
    walls: walls.map(([a, b, c, d]) => [a, b * m, c, d * m]),
  };
}

// A flat plate with the given outline, lying at y = 0 and facing up. uv(x, z) gives its texture coordinates.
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

// The three drawings of a floor: what is on the floor, what the cut goes through, and one highlight per home type.
function planTextures(t, L) {
  const hw = t.w / 2, hd = t.d / 2, W = Math.round((t.w + 2 * PAD) * PX), H = Math.round((t.d + 2 * PAD) * PX);
  const ring = outline(t.w, t.d, t.r, 10), skin = outline(t.w, t.d, t.r, 10, 0.35);
  const glassLine = outline(t.w - 2 * BAL, t.d - 2 * BAL, Math.max(0.8, t.r - BAL), 10);
  const frame = (g) => g.setTransform(PX, 0, 0, PX, (hw + PAD) * PX, (hd + PAD) * PX);
  const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
  const line = (g, a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };

  const floor = canvasTex(W, H, (g) => {
    frame(g); path(g, skin); g.clip();
    g.fillStyle = "#e9dcc8"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);
    for (const u of L.units) { path(g, u.poly); g.fillStyle = TINT[u.type]; g.fill(); }
    // the balcony: a timber deck round the edge, with its balustrade
    g.save(); g.beginPath();
    for (const pts of [skin, glassLine]) { pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
    g.clip("evenodd");
    g.fillStyle = "#c9a27e"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);
    g.strokeStyle = "rgba(90,52,30,.28)"; g.lineWidth = 0.04;
    for (let x = -hw - 1; x < hw + 1; x += 0.42) line(g, x, -hd - 1, x, hd + 1);
    g.restore();
    path(g, ring); g.strokeStyle = "#8a4b2c"; g.lineWidth = 0.16; g.stroke();
    g.fillStyle = "#cdbda8"; g.fillRect(-L.kx, -L.kz, 2 * L.kx, 2 * L.kz);                                // corridor
    g.fillStyle = "#a39483"; g.fillRect(-4, -3.5, 8, 7);                                                  // core
    g.strokeStyle = "rgba(50,32,22,.6)"; g.lineWidth = 0.07;
    for (const z0 of [-3.1, 0.4]) { g.strokeRect(0.5, z0, 3.1, 2.7); line(g, 0.5, z0, 3.6, z0 + 2.7); line(g, 3.6, z0, 0.5, z0 + 2.7); }   // two lifts
    for (let x = -3.6; x <= -0.5; x += 0.34) line(g, x, L.m > 0 ? -3.1 : 0.4, x, L.m > 0 ? -0.4 : 3.1);                                   // the stair
    // furniture
    g.lineWidth = 0.055; g.strokeStyle = "rgba(74,42,22,.62)";
    const box = (x, z, w, d, fill) => { g.fillStyle = fill; g.fillRect(x - w / 2, z - d / 2, w, d); g.strokeRect(x - w / 2, z - d / 2, w, d); };
    for (const [kind, x, z, w, d] of L.furn) {
      if (kind === "bed") {
        box(x, z, w, d, "#fbf5ea");
        const long = w >= d, hx = long ? x - w / 2 + 0.28 : x, hz = long ? z : z - d / 2 + 0.28;
        for (const k of [-1, 1]) box(long ? hx : x + k * w * 0.23, long ? z + k * d * 0.23 : hz, long ? 0.36 : w * 0.36, long ? d * 0.36 : 0.36, "#fff");
        if (long) line(g, x - w / 2 + 0.62, z - d / 2, x - w / 2 + 0.62, z + d / 2); else line(g, x - w / 2, z - d / 2 + 0.62, x + w / 2, z - d / 2 + 0.62);
      } else if (kind === "sofa") {
        box(x, z, w, d, "#d9c2a3"); box(x, z + d * 0.33, w, d * 0.34, "#c4a886");
      } else if (kind === "table") {
        g.fillStyle = "#b98f66"; g.beginPath(); g.arc(x, z, w, 0, 7); g.fill(); g.stroke();
        for (let a = 0; a < 4; a++) { g.fillStyle = "#e6d6bf"; g.beginPath(); g.arc(x + Math.cos(a * 1.571 + 0.78) * (w + 0.36), z + Math.sin(a * 1.571 + 0.78) * (w + 0.36), 0.24, 0, 7); g.fill(); g.stroke(); }
      } else {
        box(x, z, w, d, "#a8957f");
        g.beginPath(); g.arc(x, z, 0.16, 0, 7); g.stroke();
      }
    }
    // front doors, drawn open
    g.strokeStyle = "rgba(74,42,22,.75)"; g.lineWidth = 0.07;
    for (const [hx, hz, ax, az, nx, nz] of L.doors) {
      line(g, hx, hz, hx + nx, hz + nz);
      g.beginPath();
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * 1.5708, px = hx + nx * Math.cos(a) + ax * Math.sin(a), pz = hz + nz * Math.cos(a) + az * Math.sin(a); i ? g.lineTo(px, pz) : g.moveTo(px, pz); }
      g.stroke();
    }
    g.strokeStyle = "rgba(74,42,22,.3)"; g.lineWidth = 0.06;
    for (const u of L.units) { path(g, u.poly); g.stroke(); }
  });

  const wall = canvasTex(W, H, (g) => {
    frame(g); g.lineCap = "square"; g.strokeStyle = POCHE; g.lineWidth = WT;
    for (const w of L.walls) line(g, ...w);
    g.strokeStyle = "#31454f"; g.lineWidth = 0.22; path(g, glassLine); g.stroke();                          // the glass wall behind the balcony
  });

  const pick = {};
  for (const type of Object.keys(TINT)) pick[type] = canvasTex(W, H, (g) => {
    frame(g); path(g, skin); g.clip();
    for (const u of L.units) if (u.type === type) {
      path(g, u.poly); g.fillStyle = "rgba(240,150,70,.6)"; g.fill();
      g.strokeStyle = "#ffe0b4"; g.lineWidth = 0.2; g.stroke();
    }
  });
  const uv = (x, z) => [(x + hw + PAD) / (t.w + 2 * PAD), 1 - (z + hd + PAD) / (t.d + 2 * PAD)];
  return { floor, wall, pick, uv };
}

// Daylight glass for the tower walls: panes, a few drawn curtains, a dark band at each floor.
function glassTex(t) {
  const bw = 24, fh = 48, W = t.bays * bw, H = t.floors * fh, r = rnd(t.seed);
  return canvasTex(W, H, (g) => {
    for (let f = 0; f < t.floors; f++) {
      const y = H - (f + 1) * fh;
      for (let b = 0; b < t.bays; b++) {
        const k = r();
        g.fillStyle = k < 0.14 ? "#e2d3b9" : k < 0.3 ? "#9db2bd" : k < 0.68 ? "#7c95a3" : "#657f8e";
        g.fillRect(b * bw, y, bw, fh);
      }
      g.fillStyle = "#5a3524"; g.fillRect(0, y + fh - 7, W, 7);
    }
    g.fillStyle = "#4a2d20";
    for (let b = 0; b < t.bays; b++) g.fillRect(b * bw, 0, 2, H);
  });
}

// The balustrade: terracotta slats under a bronze handrail, see-through between the slats.
function railTex() {
  const t = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#c27648"; for (let x = 4; x < w; x += 16) g.fillRect(x, 0, 8, h);
    g.fillStyle = "#6e4a30"; g.fillRect(0, 0, w, 9);
    g.fillStyle = "#b46a40"; g.fillRect(0, h - 6, w, 6);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// The roof garden on the podium, seen from above: lawn, paths, planting beds and the pool deck.
function gardenTex() {
  const S = 10;
  return canvasTex(POD.w * S, POD.d * S, (g, w, h) => {
    g.setTransform(S, 0, 0, S, w / 2, h / 2);
    g.fillStyle = "#6f9552"; g.fillRect(-POD.w / 2, -POD.d / 2, POD.w, POD.d);
    const r = rnd(11);
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? "rgba(88,128,64,.5)" : "rgba(128,160,86,.4)"; g.beginPath(); g.arc((r() - 0.5) * POD.w, (r() - 0.5) * POD.d, 0.6 + r() * 1.6, 0, 7); g.fill(); }
    g.strokeStyle = "#d9c8a8"; g.lineWidth = 1.5; g.lineCap = "round";
    g.beginPath(); g.moveTo(-46, 14); g.bezierCurveTo(-30, 22, -12, 8, 0, 16); g.bezierCurveTo(14, 24, 34, 20, 46, 12); g.stroke();
    g.beginPath(); g.moveTo(-44, -16); g.bezierCurveTo(-34, -22, -8, -20, 0, -10); g.bezierCurveTo(8, -2, 0, 8, 1, 14); g.stroke();
    g.beginPath(); g.moveTo(2, -8); g.bezierCurveTo(10, -18, 30, -20, 46, -14); g.stroke();
    for (const [x, z, rad] of [[-40, 4, 3], [-2, -16, 2.6], [40, -6, 3], [-34, 18, 2.2], [20, 19, 2.4], [42, 17, 2]]) {
      g.fillStyle = "#4f7a3d"; g.beginPath(); g.arc(x, z, rad, 0, 7); g.fill();
      g.strokeStyle = "#cdb890"; g.lineWidth = 0.3; g.stroke();
    }
    g.fillStyle = "#b98f66"; g.fillRect(-11.5, 4.4, 21.5, 11.4);               // timber deck round the pool
    g.strokeStyle = "rgba(90,58,34,.35)"; g.lineWidth = 0.08;
    for (let x = -11.5; x < 10; x += 0.6) { g.beginPath(); g.moveTo(x, 4.4); g.lineTo(x, 15.8); g.stroke(); }
    g.fillStyle = "#f4ead8"; for (let x = -10; x < 8.5; x += 2.4) g.fillRect(x, 5, 1.7, 0.7);   // sun loungers
  });
}

// A soft sky for the glass to reflect.
function skyTex() {
  const t = canvasTex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#9fc0e4"); gr.addColorStop(0.46, "#e8eef2"); gr.addColorStop(0.5, "#f6e7d2"); gr.addColorStop(0.56, "#8a6b55"); gr.addColorStop(1, "#4a3428");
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  const small = Math.min(window.innerWidth, window.innerHeight) < 820;        // phones: a lighter picture
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 3000);
  scene.environment = skyTex();
  const hemi = new THREE.HemisphereLight("#fff3e2", "#6b4a3a", 0.3);   // kept low, so the sun and its shadows shape the model
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff1dc", 3.0); sun.position.set(-210, 235, 85); sun.target.position.set(0, 40, 0);   // from the left, so the taller tower throws its shadow across the garden
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 125, bottom: -115, near: 20, far: 640 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight("#9fb0e0", 0.22); fill.position.set(180, 120, -140); scene.add(fill);
  const lit = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const clipped = (o) => new THREE.MeshStandardMaterial({ clippingPlanes: [cut], clipShadows: true, envMapIntensity: 0.2, ...o });

  const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);     // keeps what is below the cut
  const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);    // keeps what is above it (the ghost of the rest)
  const dummy = new THREE.Object3D();

  // drafting table: a faint grid, the plot, and the plane that does the cutting
  const grid = new THREE.GridHelper(640, 64, "#e9b27a", "#e9b27a");
  grid.material.transparent = true; grid.material.opacity = 0.1; grid.material.depthWrite = false;
  scene.add(grid);
  const rectLoop = (w, d, y, opacity) => {
    const p = [-w / 2, y, -d / 2, w / 2, y, -d / 2, w / 2, y, d / 2, -w / 2, y, d / 2];
    return new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity }));
  };
  const plotLoop = rectLoop(POD.w + 16, POD.d + 16, 0.1, 0.55);
  scene.add(plotLoop);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.04; ground.receiveShadow = true; ground.renderOrder = -18;
  scene.add(ground);
  const sheet = new THREE.Group();
  const sheetFill = new THREE.Mesh(new THREE.PlaneGeometry(POD.w + 44, POD.d + 44), new THREE.MeshBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false }));
  sheetFill.rotation.x = -Math.PI / 2;
  sheet.add(sheetFill, rectLoop(POD.w + 44, POD.d + 44, 0, 0.6));
  scene.add(sheet);

  // ---- The real surroundings ------------------------------------------------
  // A 360-degree drone photograph taken at the plot, 81 m above the ground. Below the horizon it is laid
  // onto the ground as seen from where the drone was, so the view changes correctly with the height of the
  // floor; above the horizon it is a dome. Used in the home finder only. See PANO for where the drone was.
  const PANO = { origin: new THREE.Vector3(-58, 81, 13), yaw: 65.5, far: 2600 };
  const cityU = { map: { value: null }, origin: { value: PANO.origin }, yaw: { value: PANO.yaw / 360 }, reach: { value: PANO.far }, k: { value: 0 } };
  const cityVert = "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  const cityLook = `
    uniform sampler2D map; uniform float yaw, k, reach; uniform vec3 origin; varying vec3 vW;
    vec3 pano(vec3 d) {
      float u = fract(atan(d.x, -d.z) / 6.2831853 - yaw + 0.5), v = 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265;
      vec3 c = texture2D(map, vec2(u, v)).rgb;
      vec3 g = pow(c, vec3(0.4545));                                     // graded as the eye sees it: a little contrast and warmth, to sit with the model
      g = mix(g, g * g * (3.0 - 2.0 * g), 0.22) * vec3(1.04, 1.0, 0.95);
      return pow(g, vec3(2.2));
    }`;
  const cityMat = (main) => new THREE.ShaderMaterial({ uniforms: cityU, vertexShader: cityVert, fragmentShader: cityLook + main, transparent: true, depthWrite: false, toneMapped: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), cityMat("void main(){ gl_FragColor = vec4(pano(normalize(vW - cameraPosition)), k);\n#include <colorspace_fragment>\n}"));
  dome.material.side = THREE.BackSide; dome.renderOrder = -20; dome.frustumCulled = false; dome.visible = false;
  const land = new THREE.Mesh(new THREE.CircleGeometry(PANO.far, 72), cityMat(`void main(){
    vec3 c = pano(normalize(vW - origin));
    c = mix(c, pano(normalize(vW - cameraPosition)), smoothstep(reach * 0.4, reach, distance(vW.xz, origin.xz)));   // melts into the dome towards the horizon
    gl_FragColor = vec4(c, k);
    #include <colorspace_fragment>
  }`));
  land.rotation.x = -Math.PI / 2; land.position.set(PANO.origin.x, 0.01, PANO.origin.z); land.renderOrder = -19; land.visible = false;
  scene.add(dome, land);
  let panoState = 0;   // 0 not asked for, 1 loading, 2 ready, 3 failed (the drafting table stays)
  function prepare() {
    if (panoState) return;
    panoState = 1;
    const big = !small && renderer.capabilities.maxTextureSize >= 8192;
    new THREE.TextureLoader().load(big ? "media/pano-81m.jpg" : "media/pano-81m-small.jpg", (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.wrapS = THREE.RepeatWrapping;
      cityU.map.value = tx; renderer.initTexture(tx); panoState = 2;
    }, undefined, () => { panoState = 3; });
  }

  // ---- Podium ---------------------------------------------------------------
  const pt = podiumTex();
  const podSide = clipped({ map: pt, roughness: 0.85 });
  const podTop = clipped({ map: gardenTex(), roughness: 1 });
  const pod = lit(new THREE.Mesh(new THREE.BoxGeometry(POD.w, POD.h, POD.d), [podSide, podSide, podTop, podTop, podSide, podSide]));
  pod.position.set(POD.x, POD.h / 2, POD.z);
  scene.add(pod);
  const parapet = lit(new THREE.Mesh(shell([[-POD.w / 2, -POD.d / 2], [POD.w / 2, -POD.d / 2], [POD.w / 2, POD.d / 2], [-POD.w / 2, POD.d / 2]], POD.h, POD.h + 1.1), clipped({ color: "#8a5a3c", roughness: 0.9, side: THREE.DoubleSide })));
  scene.add(parapet);
  const holes = TOWERS.map((t) => {
    const c = Math.cos(t.rot), s = Math.sin(t.rot);
    return outline(t.w, t.d, t.r, 8, 0.4).map(([x, z]) => [t.x + x * c + z * s, t.z - x * s + z * c]);
  });
  const podRect = (g) => [[-POD.w / 2 + g, -POD.d / 2 + g], [POD.w / 2 - g, -POD.d / 2 + g], [POD.w / 2 - g, POD.d / 2 - g], [-POD.w / 2 + g, POD.d / 2 - g]];
  const hatch = canvasTex(64, 64, (g) => {
    g.fillStyle = "#dccbb4"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "rgba(74,42,22,.34)"; g.lineWidth = 2;
    for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); }
  });
  hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping;
  const podCap = new THREE.Group();
  podCap.add(
    new THREE.Mesh(plate(podRect(0), (x, z) => [x / 5, z / 5], holes), new THREE.MeshBasicMaterial({ map: hatch, toneMapped: false })),
    new THREE.Mesh(plate(podRect(0), null, [podRect(0.7)]), new THREE.MeshBasicMaterial({ color: POCHE, toneMapped: false }))
  );
  podCap.children[1].position.y = 0.01;
  scene.add(podCap);
  // the roof garden on the podium
  const pool = new THREE.Mesh(new THREE.BoxGeometry(17, 0.4, 7.5), clipped({ color: "#49c3c0", roughness: 0.08, metalness: 0.1, envMapIntensity: 1.2, emissive: "#1c6f6c", emissiveIntensity: 0.35 }));
  pool.position.set(-0.5, POD.h + 0.05, 10); pool.receiveShadow = true;
  scene.add(pool);
  const spots = [];
  for (let i = 0; i < 90 && spots.length < 30; i++) {
    const x = (((i * 37) % 91) / 91 - 0.5) * (POD.w - 8), z = (((i * 53) % 43) / 43 - 0.5) * (POD.d - 6);
    if (TOWERS.some((t) => Math.abs(x - t.x) < t.w / 2 + 2.5 && Math.abs(z - t.z) < t.d / 2 + 2.5)) continue;
    if (Math.abs(x + 0.8) < 11.5 && Math.abs(z - 10) < 6.2) continue;
    spots.push([x, z, 1.2 + ((i * 7) % 5) * 0.25]);
  }
  const garden = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), clipped({ color: "#55863f", roughness: 1, flatShading: true }), spots.length);
  lit(garden);
  spots.forEach(([x, z, s], i) => { dummy.position.set(x, POD.h + s * 0.8, z); dummy.scale.setScalar(s); dummy.rotation.set(0, i, 0); dummy.updateMatrix(); garden.setMatrixAt(i, dummy.matrix); });
  scene.add(garden);
  // the model stands on a base board, as an architect's model does, with street trees along the pavement
  const base = new THREE.Mesh(new THREE.BoxGeometry(POD.w + 16, 0.6, POD.d + 16), new THREE.MeshStandardMaterial({ color: "#4b3526", roughness: 0.95, envMapIntensity: 0.15, transparent: true }));
  base.position.set(0, -0.28, 0);
  scene.add(base);
  const street = [], sx = POD.w / 2 + 4.2, sz = POD.d / 2 + 4.2;
  const nx = Math.round((2 * sx) / 9), nz = Math.round((2 * sz) / 9);
  for (let i = 0; i <= nx; i++) street.push([-sx + (2 * sx * i) / nx, -sz], [-sx + (2 * sx * i) / nx, sz]);
  for (let i = 1; i < nz; i++) street.push([-sx, -sz + (2 * sz * i) / nz], [sx, -sz + (2 * sz * i) / nz]);
  const crowns = lit(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), clipped({ color: "#4f7d3c", roughness: 1, flatShading: true }), street.length));
  const trunks = lit(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 1, 6), clipped({ color: "#5b4232", roughness: 1 }), street.length));
  street.forEach(([x, z], i) => {
    const k = 1.45 + ((i * 7) % 5) * 0.11;
    dummy.rotation.set(0, i * 1.7, 0);
    dummy.position.set(x, 2.5 + k, z); dummy.scale.set(k, k * 1.12, k); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 1.5, z); dummy.scale.set(1, 3, 1); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
  });
  scene.add(crowns, trunks);

  // ---- Towers ---------------------------------------------------------------
  const lattice = latticeTex();
  // walls: a skirting board at the foot and a little shade towards the floor, so rooms read from inside
  const wallTex = canvasTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#e4d8c8");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#a88f76"; g.fillRect(0, h - 9, w, 9);
  });
  const wallAll = clipped({ color: "#f6ecdd", map: wallTex, roughness: 0.95 });
  const linerAll = new THREE.MeshStandardMaterial({ color: "#a9c9d6", roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [cut] });
  const stoneAll = clipped({ color: "#dccdb8", roughness: 0.9 });
  const terracottaAll = clipped({ color: "#b9673f", roughness: 0.8, side: THREE.DoubleSide });
  const railAll = clipped({ map: railTex(), alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide });
  const slabMat = new THREE.MeshStandardMaterial({ color: "#b5a898", roughness: 1 });
  const plantAll = clipped({ color: "#8d8d88", roughness: 0.6, metalness: 0.3 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  // the walk-through: furniture as simple solid things, a ceiling, and a soft lamp that goes with the visitor
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 20);
  const mat = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.2 });
  const FURN = { wood: mat("#9a6f4b", 0.7), linen: mat("#f4ecdf"), pillow: mat("#ffffff"), sofa: mat("#cdb292"), sofaBack: mat("#b89a78"), counter: mat("#a8957f", 0.6), top: mat("#5e4a3c", 0.4), chair: mat("#e2d2ba") };
  const lamp = new THREE.PointLight("#ffe9cf", 0, 20, 1.5);
  scene.add(lamp);

  const towers = TOWERS.map((t) => {
    const L = layout(t), H = t.floors * FH, tex = planTextures(t, L), hw = t.w / 2, hd = t.d / 2;
    // each tower has its own cutting plane, so one can be opened at a floor while the other stands whole beside it
    const tcut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), tabove = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const own = (m) => { const c = m.clone(); c.clippingPlanes = [tcut]; return c; };
    const clipped = (o) => new THREE.MeshStandardMaterial({ clippingPlanes: [tcut], clipShadows: true, envMapIntensity: 0.2, ...o });
    const stone = own(stoneAll), terracotta = own(terracottaAll), railMat = own(railAll), wallMat = own(wallAll), linerMat = own(linerAll), plantMat = own(plantAll);
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z); g.rotation.y = t.rot;
    scene.add(g);
    const skinRing = outline(t.w, t.d, t.r, 8, 0.35), glassRing = outline(t.w - 2 * BAL, t.d - 2 * BAL, Math.max(0.8, t.r - BAL), 8);

    // the finished outside: a glass wall set back behind a balcony on every floor, with terracotta fins
    // between the homes. Each piece simply appears as the cut passes it.
    // the glass wall has a cutting plane of its own: when the visitor is inside a floor it stops at that floor, so they look out through clear glass
    const tglass = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    g.add(lit(new THREE.Mesh(shell(glassRing, 0, H), new THREE.MeshStandardMaterial({ map: glassTex(t), roughness: 0.16, metalness: 0.55, envMapIntensity: 1.25, side: THREE.DoubleSide, clippingPlanes: [tglass], clipShadows: true }))));
    const f0 = Math.ceil(POD.h / FH), n = t.floors - f0 + 1;
    const perFloor = (geo, mat, count = n) => {
      const m = lit(new THREE.InstancedMesh(geo, mat, count));
      for (let i = 0; i < count; i++) { dummy.position.set(0, (f0 + i) * FH, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
      g.add(m);
      return m;
    };
    perFloor(plate(skinRing, null, [glassRing]), stone);                                          // balcony floors
    perFloor(shell(skinRing, -SLAB, 0), terracotta);                                              // their terracotta edge
    perFloor(shell(outline(t.w, t.d, t.r, 8, 0.28), 0, 1.05, 38), railMat, n - 1);                // balustrades
    const fins = lit(new THREE.InstancedMesh(box, terracotta, L.fins.length));
    L.fins.forEach(([x, z, side], i) => {
      const deep = BAL + 0.4;
      dummy.rotation.set(0, 0, 0);
      if (side) { dummy.position.set(Math.sign(x) * (hw - BAL / 2 + 0.2), H / 2, z); dummy.scale.set(deep, H, 0.34); }
      else { dummy.position.set(x, H / 2, Math.sign(z) * (hd - BAL / 2 + 0.2)); dummy.scale.set(0.34, H, deep); }
      dummy.updateMatrix(); fins.setMatrixAt(i, dummy.matrix);
    });
    g.add(fins);
    // the roof: pavers inside a parapet, with the lift and stair core rising through it and plant beside it
    const roof = lit(new THREE.Mesh(plate(glassRing), clipped({ color: "#a39484", roughness: 1 })));
    roof.position.y = H + 0.02; g.add(roof);
    g.add(lit(new THREE.Mesh(shell(skinRing, H, H + 1.15), terracotta)));
    const roofBox = (x, z, w, hh, d, mat) => { const m = lit(new THREE.Mesh(box, mat)); m.position.set(x, H + hh / 2, z); m.scale.set(w, hh, d); g.add(m); };
    roofBox(0, 0, t.w * 0.3, 3.3, t.d * 0.26, stone);
    roofBox(-t.w * 0.26, t.d * 0.2, t.w * 0.13, 1.5, t.d * 0.14, plantMat);
    roofBox(t.w * 0.25, -t.d * 0.21, t.w * 0.16, 1.7, t.d * 0.12, plantMat);
    const [c0, c1, ph] = t.crown;
    g.add(new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.5), H, (u) => H + c0 + c1 * Math.sin(u * Math.PI * 2 + ph), 9),
      new THREE.MeshStandardMaterial({ map: lattice, emissiveMap: lattice, emissive: "#ffb574", emissiveIntensity: 0.5, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5, clippingPlanes: [tcut], clipShadows: true })));

    // the floor the cut is passing through: its walls, its floor finish, the picked home and the labels
    const level = new THREE.Group();
    g.add(level);
    const walls = new THREE.InstancedMesh(box, wallMat, L.walls.length);
    L.walls.forEach(([x1, z1, x2, z2], i) => {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      dummy.position.set((x1 + x2) / 2, WH / 2, (z1 + z2) / 2); dummy.rotation.set(0, Math.atan2(-dz, dx), 0); dummy.scale.set(len + WT, WH, WT);
      dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix);
    });
    lit(walls);
    level.add(walls, new THREE.Mesh(shell(glassRing, 0, WH), linerMat));
    const floor = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshStandardMaterial({ map: tex.floor, roughness: 0.9, envMapIntensity: 0.2 }));
    floor.position.y = 0.03; floor.receiveShadow = true;
    const hl = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: tex.pick["1br"], transparent: true, depthWrite: false, toneMapped: false }));
    hl.position.y = 0.06; hl.visible = false;
    level.add(floor, hl);
    const labels = L.units.map((u) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      sp.position.set(u.at[0], CUT_AT + 1.4, u.at[1]); sp.scale.set(8.4, 2.1, 1); sp.renderOrder = 5; sp.visible = false; sp.userData.type = u.type;
      level.add(sp);
      return sp;
    });

    // what the cutting plane leaves behind: dark wall tops inside a floor, a solid plate inside a slab
    const wallCap = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: tex.wall, transparent: true, alphaTest: 0.4, toneMapped: false }));
    const slabCap = new THREE.Mesh(plate(skinRing), slabMat);
    const edge = new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.55), -0.08, 0.08), new THREE.MeshBasicMaterial({ color: "#ffe6c2", side: THREE.DoubleSide, toneMapped: false }));
    g.add(wallCap, slabCap, edge);

    // the rest of the tower, still to come: one faint loop per floor
    const gp = [], pts = outline(t.w, t.d, t.r, 5);
    for (let f = 1; f <= t.floors; f++) pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; gp.push(p[0], f * FH, p[1], q[0], f * FH, q[1]); });
    pts.forEach((p, i) => { if (i % 3 === 0) gp.push(p[0], 0, p[1], p[0], H, p[1]); });
    const ghost = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)), new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.16, clippingPlanes: [tabove] }));
    g.add(ghost);

    // the light that marks a level while the visitor scrolls up and down the tower
    const glow = (grow, y0, y1, opacity) => {
      const m = new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, grow), y0, y1), new THREE.MeshBasicMaterial({ color: "#ffd9a3", transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.userData.o = opacity; m.renderOrder = 4;
      return m;
    };
    const band = new THREE.Group();
    band.add(glow(0.5, 0, FH, 0.42), glow(1.4, -0.6, FH + 0.6, 0.14), glow(0.58, -0.12, 0.12, 0.95), glow(0.58, FH - 0.12, FH + 0.12, 0.95));
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    tag.position.set((t.x < 0 ? -1 : 1) * (hw + 15), FH / 2, hd); tag.scale.set(24, 6, 1); tag.renderOrder = 6;
    band.add(tag);
    band.visible = false;
    g.add(band);

    // where a visitor stands to look out from each home: on its balcony, facing away from the tower. Kept as an angle
    // round the floor (th) and the way they face (fa), in order round the tower, so the view can step on to the next home's side.
    const stand = {}, ring = [];
    for (const u of L.units) {
      const [ux, uz] = u.at, side = Math.abs(ux) / hw > Math.abs(uz) / hd;
      const ex = side ? Math.sign(ux) * (hw - 0.6) : ux, ez = side ? uz : Math.sign(uz) * (hd - 0.6), th = Math.atan2(ex, ez);
      const spot = { th, fa: th + turnTo(th, side ? Math.sign(ux) * Math.PI / 2 : uz > 0 ? 0 : Math.PI) };
      ring.push(spot);
      stand[u.type] ||= spot;
    }
    ring.sort((a, b) => a.th - b.th);

    // the walk-through starts just inside the front door of the chosen type of home
    const start = {};
    for (const [hx, hz, ax, az, nx, nz] of L.doors) {
      const x = hx + ax * 0.5 + nx * 1.3, z = hz + az * 0.5 + nz * 1.3, u = L.units.find((u) => inPoly(u.poly, x, z));
      if (u && !start[u.type]) start[u.type] = { x, z, a: Math.atan2(nx, nz) };
    }
    const ceil = new THREE.Mesh(plate(skinRing), new THREE.MeshBasicMaterial({ color: "#d9cfc0", side: THREE.BackSide, transparent: true, opacity: 0, toneMapped: false }));
    ceil.position.y = WH - 0.04; ceil.visible = false;
    const furn = new THREE.Group();
    furn.visible = false;
    const solid = (x, y, z, w, hgt, d, m, geo = box) => { const o = lit(new THREE.Mesh(geo, m)); o.position.set(x, y + hgt / 2, z); o.scale.set(w, hgt, d); furn.add(o); };
    for (const [kind, x, z, w, d] of L.furn) {
      if (kind === "bed") {
        const long = w >= d;
        solid(x, 0, z, w, 0.3, d, FURN.wood); solid(x, 0.3, z, w - 0.1, 0.2, d - 0.1, FURN.linen);
        if (long) { solid(x - w / 2 + 0.05, 0, z, 0.1, 0.95, d, FURN.wood); for (const k of [-1, 1]) solid(x - w / 2 + 0.36, 0.5, z + k * d * 0.23, 0.36, 0.11, d * 0.36, FURN.pillow); }
        else { solid(x, 0, z - d / 2 + 0.05, w, 0.95, 0.1, FURN.wood); for (const k of [-1, 1]) solid(x + k * w * 0.23, 0.5, z - d / 2 + 0.36, w * 0.36, 0.11, 0.36, FURN.pillow); }
      } else if (kind === "sofa") {
        solid(x, 0, z, w, 0.42, d, FURN.sofa); solid(x, 0, z + d * 0.33, w, 0.8, d * 0.34, FURN.sofaBack);
      } else if (kind === "table") {
        solid(x, 0.7, z, w, 0.05, w, FURN.wood, cyl); solid(x, 0, z, 0.06, 0.7, 0.06, FURN.top, cyl);
        for (let a = 0; a < 4; a++) solid(x + Math.cos(a * 1.571 + 0.78) * (w + 0.36), 0, z + Math.sin(a * 1.571 + 0.78) * (w + 0.36), 0.24, 0.45, 0.24, FURN.chair, cyl);
      } else {
        solid(x, 0, z, w, 0.88, d, FURN.counter); solid(x, 0.88, z, w + 0.04, 0.04, d + 0.04, FURN.top);
      }
    }
    level.add(ceil, furn);

    return { t, L, H, tex, level, hl, hlType: "", labels, wallCap, slabCap, edge, cut: tcut, above: tabove, ghost, band, tag, tagText: "", stand, ring, start, ceil, furn, liner: linerMat, glass: tglass, hh: 0 };
  });

  function setText(names) {
    const made = {};
    for (const T of towers) for (const sp of T.labels) {
      const type = sp.userData.type;
      made[type] ||= labelTex(names[type] || type);
      sp.material.map?.dispose?.();
      sp.material.map = made[type]; sp.material.needsUpdate = true;
    }
  }

  // ---- Free rotation: drag anywhere on the picture ---------------------------
  let yaw = 0, pitch = 0, lookYaw = 0, lookPitch = 0, looking = false, drag = null, active = false;
  // walking a floor: where the visitor stands (metres from the centre of the plate), which way they face, and where they were asked to go
  let walking = false, wx = 0, wz = 0, wa = 0, wp = 0, goal = null, walkKey = "", steerF = 0, steerT = 0, lastTap = null;
  const keys = {}, KEYS = { ArrowUp: "f", KeyW: "f", ArrowDown: "b", KeyS: "b", ArrowLeft: "tl", ArrowRight: "tr", KeyA: "sl", KeyD: "sr" };
  const api = { onDouble: null };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const aimRay = (x, y) => { ndc.set((x / W) * 2 - 1, 1 - (y / Hh) * 2); ray.setFromCamera(ndc, camera); return ray.ray; };
  // which tower and floor is under a point on the screen
  function hit(x, y) {
    const r = aimRay(x, y);
    let best = null;
    TOWERS.forEach((t, i) => {
      const c = Math.cos(t.rot), sn = Math.sin(t.rot), H = t.floors * FH;
      const ox = (r.origin.x - t.x) * c - (r.origin.z - t.z) * sn, oz = (r.origin.x - t.x) * sn + (r.origin.z - t.z) * c;
      const dx = r.direction.x * c - r.direction.z * sn, dz = r.direction.x * sn + r.direction.z * c;
      let t0 = 0, t1 = Infinity;
      for (const [o, d, lo, hi] of [[ox, dx, -t.w / 2, t.w / 2], [r.origin.y, r.direction.y, 0, H], [oz, dz, -t.d / 2, t.d / 2]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return; continue; }
        const a = (lo - o) / d, b = (hi - o) / d;
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1 && (!best || t0 < best.at)) best = { tower: i, at: t0, floor: clamp(Math.floor((r.origin.y + r.direction.y * t0) / FH) + 1, 1, t.floors) };
    });
    return best;
  }
  addEventListener("pointerdown", (e) => {
    if (!active || !(e.target instanceof Element) || e.target.closest("button,a,input,label,.panel,.dock,#planCard,#modes,#sides,#pad,.modal,#top,footer")) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, mouse: e.pointerType === "mouse", moved: 0 };
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (walking) {   // inside the floor: turn the head
      wa += dx * 0.004;
      wp = clamp(wp + dy * 0.003, -0.75, 0.6);
    } else if (looking) {   // on the balcony: turn the head
      lookYaw = clamp(lookYaw + dx * 0.003, -1.5, 1.5);
      lookPitch = clamp(lookPitch + dy * 0.0024, -0.5, 0.35);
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
    if (walking) {   // a press on the floor: walk to that spot
      const r = aimRay(e.clientX, e.clientY), y0 = camera.position.y - 1.57;
      if (r.direction.y > -0.04) return;
      const k = (y0 - r.origin.y) / r.direction.y, c = Math.cos(focus.rot), sn = Math.sin(focus.rot);
      const X = r.origin.x + r.direction.x * k - focus.x, Z = r.origin.z + r.direction.z * k - focus.z, lx = X * c - Z * sn, lz = X * sn + Z * c;
      if (k < 45 && edgeDist(focus, lx, lz) < -0.3) goal = { x: lx, z: lz, stuck: 0 };
    } else if (twice) api.onDouble?.(hit(e.clientX, e.clientY));   // a double press on a level goes straight inside it
  });
  addEventListener("pointercancel", () => (drag = null));
  addEventListener("keydown", (e) => {
    const k = KEYS[e.code];
    if (!walking || !k || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof Element && e.target.closest("input,textarea,select"))) return;
    keys[k] = true; goal = null; e.preventDefault();
  });
  addEventListener("keyup", (e) => { const k = KEYS[e.code]; if (k) keys[k] = false; });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
  // keeps the visitor clear of the walls and inside the balustrade
  function keepClear(T, x, z) {
    const R = WT / 2 + 0.27;
    for (let n = 0; n < 3; n++) {
      for (const [x1, z1, x2, z2] of T.L.walls) {
        const dx = x2 - x1, dz = z2 - z1, l2 = dx * dx + dz * dz, u = l2 ? clamp(((x - x1) * dx + (z - z1) * dz) / l2) : 0, cx = x1 + dx * u, cz = z1 + dz * u, d = Math.hypot(x - cx, z - cz);
        if (d < R && d > 1e-4) { x = cx + ((x - cx) / d) * R; z = cz + ((z - cz) / d) * R; }
      }
      const over = edgeDist(T.t, x, z) + 0.55;
      if (over > 0) {
        const qx = Math.abs(x) - (T.t.w / 2 - T.t.r), qz = Math.abs(z) - (T.t.d / 2 - T.t.r);
        let nx = 0, nz = 0;
        if (qx > 0 && qz > 0) { const l = Math.hypot(qx, qz) || 1; nx = (Math.sign(x) * qx) / l; nz = (Math.sign(z) * qz) / l; }
        else if (qx > qz) nx = Math.sign(x); else nz = Math.sign(z);
        x -= nx * over; z -= nz * over;
      }
    }
    return [x, z];
  }

  let W = 1, Hh = 1;
  function resize() {
    W = window.innerWidth; Hh = window.innerHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    fov0 = camera.fov = W < Hh ? 50 : 38;
    camera.updateProjectionMatrix();
  }
  let fov0 = 38;
  resize();

  const floorAt = (struct) => Math.min(TOWERS[0].floors, Math.floor((struct * HTOP) / FH));

  // s: { vis, model, struct, pick, shift, lift, dir, mx }   vis fades the dark backdrop, model the model on it.
  // pick: null while the towers rise, or { tower, floor, type, open, top, walk, view, side, label } in the home finder:
  //   neither open nor view: the towers stand whole and a band of light marks the floor
  //   open: the chosen tower is cut at that floor, showing its plan      top: that plan seen from straight above
  //   walk: the visitor is inside the floor, at eye height               view: the visitor stands on that home's balcony;
  //                                                                       side steps round to the other faces of the tower
  let live = false, h = 0, homeK = 0, openK = 0, viewK = 0, walkK = 0, topK = 0, cityK = 0, bandK = 0, bandY = 0, eyeY = 0, focus = TOWERS[0];
  let wasTop = false, vTh = 0, vHead = 0, lastT = 0;
  const look = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), tags = new Map();
  const smooth = (k) => k * k * (3 - 2 * k);
  function set(s) {
    if (s.vis < 0.004) {
      if (live) { live = false; active = false; looking = walking = false; walkKey = ""; goal = null; drag = null; yaw = pitch = lookYaw = lookPitch = 0; canvas.style.opacity = shade.style.opacity = 0; canvas.style.visibility = "hidden"; document.body.classList.remove("cutting"); }
      return;
    }
    const p = s.pick, walk = !!p && !!p.walk, view = !!p && !!p.view && !walk, open = !!p && (!!p.open || walk) && !view, top = open && !walk && !!p.top;
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (p) prepare();
    if (!live) {
      live = true; canvas.style.visibility = "visible";
      h = p ? HTOP : s.struct * HTOP; homeK = p ? 1 : 0; openK = viewK = walkK = topK = bandK = 0; cityK = p && panoState === 2 ? 1 : 0;
      for (const T of towers) T.hh = h;
      if (p) bandY = eyeY = (p.floor - 1) * FH;
    }
    shade.style.opacity = s.vis; canvas.style.opacity = s.model ?? s.vis;
    if (active !== s.vis > 0.5) { active = s.vis > 0.5; document.body.classList.toggle("cutting", active); }
    if (looking !== view) {
      looking = view; lookYaw = lookPitch = 0;
      if (view) { const st = towers[p.tower].stand[p.type] || towers[p.tower].ring[0]; vTh = st.th; vHead = st.fa; }
    }
    if (wasTop !== top) { wasTop = top; pitch = 0; if (top) yaw = 0; }
    if (walking !== walk) { walking = walk; steerF = steerT = 0; for (const k in keys) keys[k] = false; if (!walk) { walkKey = ""; goal = null; } }

    // where the cut is: it follows the scroll while the towers rise, and glides to the chosen floor when a home is opened
    const yFloor = p ? (p.floor - 1) * FH : 0;
    const want = p ? (open ? yFloor + (walk ? WH - 0.02 : CUT_AT) : HTOP) : s.struct * HTOP;   // a plan is cut at table height; to walk the floor its walls stand to the ceiling
    h = lerp(h, want, p ? 0.085 : 0.35);
    if (Math.abs(h - want) < 0.01) h = want;
    cut.constant = h; above.constant = -h;
    sheet.position.y = h - 0.06; sheet.visible = h < HTOP - 0.5 && walkK < 0.3;
    podCap.visible = h < POD.h; podCap.position.y = h - 0.03;

    // the real surroundings come in for the home finder
    cityK = lerp(cityK, p && panoState === 2 ? 1 : 0, 0.06);
    if (cityK < 0.003) cityK = 0;
    dome.visible = land.visible = cityK > 0;
    cityU.k.value = cityK;
    grid.material.opacity = 0.1 * (1 - cityK); plotLoop.material.opacity = 0.55 * (1 - cityK);
    base.material.opacity = 1 - cityK; base.visible = cityK < 0.98;

    homeK = lerp(homeK, p ? 1 : 0, 0.07); openK = lerp(openK, open ? 1 : 0, 0.07); viewK = lerp(viewK, view ? 1 : 0, 0.05);
    walkK = lerp(walkK, walk ? 1 : 0, 0.06); topK = lerp(topK, top ? 1 : 0, 0.07);
    if (walkK < 0.002) walkK = 0;
    bandK = lerp(bandK, p && !open && !view ? 1 : 0, 0.14);
    if (p) { bandY = lerp(bandY, yFloor, 0.22); eyeY = lerp(eyeY, yFloor, 0.1); }
    const pulse = 0.86 + 0.14 * Math.sin(performance.now() / 420);

    towers.forEach((T, i) => {
      const mine = !p || p.tower === i;
      if (p) { const w = mine ? want : HTOP; T.hh = lerp(T.hh, w, walk && walkK > 0.9 ? 0.3 : 0.085); if (Math.abs(T.hh - w) < 0.01) T.hh = w; } else T.hh = h;   // inside a floor the lift is quick
      const hh = T.hh;
      T.cut.constant = hh; T.above.constant = -hh;
      const done = hh >= T.H, f = Math.min(T.t.floors - 1, Math.floor(hh / FH)), y0 = f * FH, inWall = hh - y0 < WH;
      T.level.visible = !done; T.level.position.y = y0;
      T.wallCap.visible = !done; T.slabCap.visible = false; T.edge.visible = !done && walkK < 0.4;   // the plan stays drawn at the cut the whole way up, so it never blinks between floors
      T.wallCap.position.y = T.slabCap.position.y = hh - 0.01; T.edge.position.y = hh;
      T.ghost.visible = (cityK < 0.5 || (mine && open)) && walkK < 0.3;
      const sel = !!p && mine && !done, inside = mine && !done ? walkK : 0;
      T.hl.visible = sel && inside < 0.98; T.hl.material.opacity = 1 - inside;
      T.ceil.visible = T.furn.visible = inside > 0.02; T.ceil.material.opacity = inside;
      T.liner.opacity = lerp(0.4, 0.12, inside); T.liner.roughness = lerp(0.08, 0.7, inside);
      T.glass.constant = inside > 0.5 ? Math.min(hh, y0) : hh;
      if (sel && T.hlType !== p.type) { T.hlType = p.type; T.hl.material.map = T.tex.pick[p.type]; T.hl.material.needsUpdate = true; }
      for (const sp of T.labels) sp.visible = sel && inWall && walkK < 0.3;
      // the band of light on the chosen floor
      const glowOn = !!p && mine && bandK > 0.01;
      T.band.visible = glowOn;
      if (glowOn) {
        T.band.position.y = bandY;
        for (const m of T.band.children) m.material.opacity = (m.userData.o ?? 1) * bandK * (m === T.tag ? 1 : pulse);
        if (p.label && T.tagText !== p.label) {
          T.tagText = p.label;
          if (!tags.has(p.label)) tags.set(p.label, labelTex(p.label));
          T.tag.material.map = tags.get(p.label); T.tag.material.needsUpdate = true;
        }
      }
    });

    // camera: a wide orbit while the towers rise; the whole tower while a floor is being chosen; a close look
    // down onto the floor once a home is opened; and the visitor's own eyes on the balcony for the view
    if (p) focus = TOWERS[p.tower];
    const tall = W < Hh, T = towers[p ? p.tower : 0];
    const wholeY = lerp(T.H * 0.5, yFloor, 0.12), pickY = lerp(wholeY, h, openK), pickX = lerp(focus.x * 0.55, focus.x, openK), pickZ = lerp(focus.z * 0.55, focus.z, openK);
    look.set(lerp(0, pickX, homeK), lerp(clamp(h - 9, 5, HTOP), pickY, homeK), lerp(0, pickZ, homeK));   // the camera climbs with the cut, so the plan at the cut stays in view
    const tk = smooth(clamp(topK));
    const dist = lerp(lerp(tall ? 168 : 128, lerp(tall ? 285 : 232, tall ? 98 : 76, openK), homeK), tall ? 96 : 60, tk);
    const el = clamp(lerp(lerp(0.74, lerp(0.2, 0.95, openK), homeK), 1.5, tk) + pitch, 0.06, 1.52);
    const azFree = lerp(tall ? -1.2 + s.struct * 0.7 : -0.7 + s.struct * 1.0, -0.45 * (s.dir || 1), homeK) + (s.mx || 0) * 0.12;   // on a phone it looks along the podium, so the towers can be larger
    const azPlan = focus.rot + Math.round((azFree - focus.rot) / (Math.PI / 2)) * (Math.PI / 2);                                // from above, the plan sits square on the screen
    const az = lerp(azFree, azPlan, tk) + yaw;
    camera.position.set(look.x + dist * Math.sin(az) * Math.cos(el), look.y + dist * Math.sin(el), look.z + dist * Math.cos(az) * Math.cos(el));
    const e = smooth(clamp(viewK)), c = Math.cos(focus.rot), sn = Math.sin(focus.rot);
    const onFloor = (x, z, y) => eye.set(focus.x + x * c + z * sn, y, focus.z - x * sn + z * c);
    const facing = (a, pt, far) => aim.set(eye.x + Math.sin(a) * Math.cos(pt) * far, eye.y + Math.sin(pt) * far, eye.z + Math.cos(a) * Math.cos(pt) * far);
    if (e > 0.001 && p) {
      // the balcony of the chosen home; `side` steps on round the tower, one home's balcony at a time
      const n = T.ring.length, i = T.ring.indexOf(T.stand[p.type] || T.ring[0]) + (p.side | 0), spot = T.ring[((i % n) + n) % n], turns = Math.floor(i / n) * 2 * Math.PI;
      vTh = lerp(vTh, spot.th + turns, 0.07); vHead = lerp(vHead, spot.fa + turns, 0.07);
      const [x, z] = ringAt(T.t, vTh, 0.6);
      onFloor(x, z, eyeY + 1.62); facing(vHead + focus.rot + lookYaw, -0.1 + lookPitch, 80);
      camera.position.lerp(eye, e); look.lerp(aim, e);
    }
    const w = smooth(clamp(walkK));
    if (walk && p) {
      const key = p.tower + p.type;
      if (walkKey !== key) { walkKey = key; const st = T.start[p.type] || Object.values(T.start)[0]; wx = st.x; wz = st.z; wa = st.a; wp = -0.06; goal = null; }
      const f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0) + steerF, side = (keys.sr ? 1 : 0) - (keys.sl ? 1 : 0), turn = (keys.tl ? 1 : 0) - (keys.tr ? 1 : 0) + steerT;
      wa += turn * 1.9 * dt;
      if (f || side) goal = null;
      let mx = 0, mz = 0;
      if (goal) {
        const dx = goal.x - wx, dz = goal.z - wz, d = Math.hypot(dx, dz), step = Math.min(d, 3 * dt);
        if (d < 0.12 || goal.stuck > 18) goal = null;
        else { mx = (dx / d) * step; mz = (dz / d) * step; wa += turnTo(wa, Math.atan2(dx, dz)) * Math.min(1, 3.5 * dt); }
      } else { mx = (Math.sin(wa) * f - Math.cos(wa) * side) * 2.7 * dt; mz = (Math.cos(wa) * f + Math.sin(wa) * side) * 2.7 * dt; }
      if (mx || mz) {
        const [x, z] = keepClear(T, wx + mx, wz + mz);
        if (goal) goal.stuck = Math.hypot(x - wx, z - wz) < Math.hypot(mx, mz) * 0.25 ? goal.stuck + 1 : 0;
        wx = x; wz = z;
      }
    }
    if (w > 0.001 && p) {
      onFloor(wx, wz, T.level.position.y + 1.6); facing(wa + focus.rot, wp, 20);   // on the floor that is drawn, so going up or down a level is a clean step
      camera.position.lerp(eye, w); look.lerp(aim, w);
      lamp.position.copy(eye);
    }
    lamp.intensity = 0.9 * w; hemi.intensity = 0.3 + 0.8 * w;
    const ew = Math.max(e, w);
    const fov = lerp(lerp(fov0, tall ? 80 : 66, e), tall ? 84 : 72, w), near = w > 0.4 ? 0.12 : e > 0.4 ? 0.3 : 1;
    if (Math.abs(camera.fov - fov) > 0.01 || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    camera.lookAt(look);
    dome.position.copy(camera.position);
    const sh = s.shift * (1 - ew), lf = lerp(s.lift || 0, tall ? 0.2 : 0.13, ew);   // on the balcony and inside the view is raised, so it shows above the bar
    if (sh || lf) camera.setViewOffset(W, Hh, -sh * W, lf * Hh, W, Hh); else camera.clearViewOffset();
    renderer.render(scene, camera);
  }

  return Object.assign(api, { set, resize, setText, floorAt, prepare, city: () => panoState === 2, steer: (f, turn) => { steerF = f; steerT = turn; } });
}
