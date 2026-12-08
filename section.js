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
  scene.add(new THREE.HemisphereLight("#fff3e2", "#6b4a3a", 0.3));   // kept low, so the sun and its shadows shape the model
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
  scene.add(rectLoop(POD.w + 16, POD.d + 16, 0.1, 0.55));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.04; ground.receiveShadow = true;
  scene.add(ground);
  const sheet = new THREE.Group();
  const sheetFill = new THREE.Mesh(new THREE.PlaneGeometry(POD.w + 44, POD.d + 44), new THREE.MeshBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false }));
  sheetFill.rotation.x = -Math.PI / 2;
  sheet.add(sheetFill, rectLoop(POD.w + 44, POD.d + 44, 0, 0.6));
  scene.add(sheet);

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

  // ---- Towers ---------------------------------------------------------------
  const lattice = latticeTex();
  const wallMat = clipped({ color: "#f6ecdd", roughness: 0.95 });
  const linerMat = new THREE.MeshStandardMaterial({ color: "#a9c9d6", roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [cut] });
  const stone = clipped({ color: "#dccdb8", roughness: 0.9 });
  const terracotta = clipped({ color: "#b9673f", roughness: 0.8, side: THREE.DoubleSide });
  const railMat = clipped({ map: railTex(), alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide });
  const slabMat = new THREE.MeshStandardMaterial({ color: "#b5a898", roughness: 1 });
  const ghostMat = new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.16, clippingPlanes: [above] });
  const box = new THREE.BoxGeometry(1, 1, 1);

  const towers = TOWERS.map((t) => {
    const L = layout(t), H = t.floors * FH, tex = planTextures(t, L), hw = t.w / 2, hd = t.d / 2;
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z); g.rotation.y = t.rot;
    scene.add(g);
    const skinRing = outline(t.w, t.d, t.r, 8, 0.35), glassRing = outline(t.w - 2 * BAL, t.d - 2 * BAL, Math.max(0.8, t.r - BAL), 8);

    // the finished outside: a glass wall set back behind a balcony on every floor, with terracotta fins
    // between the homes. Each piece simply appears as the cut passes it.
    g.add(lit(new THREE.Mesh(shell(glassRing, 0, H), clipped({ map: glassTex(t), roughness: 0.16, metalness: 0.55, envMapIntensity: 1.25, side: THREE.DoubleSide }))));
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
    const roof = lit(new THREE.Mesh(plate(glassRing), clipped({ color: "#8a7868", roughness: 1 })));
    roof.position.y = H + 0.02; g.add(roof);
    const [c0, c1, ph] = t.crown;
    g.add(new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.5), H, (u) => H + c0 + c1 * Math.sin(u * Math.PI * 2 + ph), 9),
      new THREE.MeshStandardMaterial({ map: lattice, emissiveMap: lattice, emissive: "#ffb574", emissiveIntensity: 0.5, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5, clippingPlanes: [cut], clipShadows: true })));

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
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)), ghostMat));

    return { t, H, tex, level, hl, hlType: "", labels, wallCap, slabCap, edge };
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
  let yaw = 0, pitch = 0, drag = null, active = false;
  addEventListener("pointerdown", (e) => {
    if (!active || !(e.target instanceof Element) || e.target.closest("button,a,input,label,.panel,.modal,#top,footer")) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, mouse: e.pointerType === "mouse" };
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    yaw -= (e.clientX - drag.x) * 0.0065;
    if (drag.mouse) pitch = clamp(pitch + (e.clientY - drag.y) * 0.004, -0.32, 0.42);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, () => (drag = null));

  let W = 1, Hh = 1;
  function resize() {
    W = window.innerWidth; Hh = window.innerHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    camera.fov = W < Hh ? 50 : 38;
    camera.updateProjectionMatrix();
  }
  resize();

  const floorAt = (struct) => Math.min(TOWERS[0].floors, Math.floor((struct * HTOP) / FH));

  // s: { vis, model, struct, pick: { tower, floor, type } | null, shift, lift, dir, mx }   vis fades the dark backdrop, model the model on it
  let live = false, h = 0, homeK = 0, focus = TOWERS[0];
  const look = new THREE.Vector3();
  function set(s) {
    if (s.vis < 0.004) {
      if (live) { live = false; active = false; drag = null; yaw = pitch = 0; canvas.style.opacity = shade.style.opacity = 0; canvas.style.visibility = "hidden"; document.body.classList.remove("cutting"); }
      return;
    }
    if (!live) { live = true; canvas.style.visibility = "visible"; h = s.pick ? HTOP : s.struct * HTOP; homeK = s.pick ? 1 : 0; }
    shade.style.opacity = s.vis; canvas.style.opacity = s.model ?? s.vis;
    if (active !== s.vis > 0.5) { active = s.vis > 0.5; document.body.classList.toggle("cutting", active); }

    // where the cut is: it follows the scroll while the towers rise, and glides to the chosen floor in the home finder
    const want = s.pick ? (s.pick.floor - 1) * FH + CUT_AT : s.struct * HTOP;
    h = lerp(h, want, s.pick ? 0.085 : 0.35);
    if (Math.abs(h - want) < 0.01) h = want;
    cut.constant = h; above.constant = -h;
    sheet.position.y = h - 0.06;
    podCap.visible = h < POD.h; podCap.position.y = h - 0.03;

    towers.forEach((T, i) => {
      const done = h >= T.H, f = Math.min(T.t.floors - 1, Math.floor(h / FH)), y0 = f * FH, inWall = h - y0 < WH;
      T.level.visible = !done; T.level.position.y = y0;
      T.wallCap.visible = !done; T.slabCap.visible = false; T.edge.visible = !done;   // the plan stays drawn at the cut the whole way up, so it never blinks between floors
      T.wallCap.position.y = T.slabCap.position.y = h - 0.01; T.edge.position.y = h;
      const sel = !!s.pick && s.pick.tower === i && !done;
      T.hl.visible = sel;
      if (sel && T.hlType !== s.pick.type) { T.hlType = s.pick.type; T.hl.material.map = T.tex.pick[s.pick.type]; T.hl.material.needsUpdate = true; }
      for (const sp of T.labels) sp.visible = sel && inWall;
    });

    // camera: a wide orbit while the towers rise, a close look down onto the chosen floor in the home finder
    homeK = lerp(homeK, s.pick ? 1 : 0, 0.07);
    if (s.pick) focus = TOWERS[s.pick.tower];
    const tall = W < Hh;
    look.set(lerp(0, focus.x, homeK), lerp(clamp(h - 9, 5, HTOP), h, homeK), lerp(0, focus.z, homeK));   // the camera climbs with the cut, so the plan at the cut stays in view
    const dist = lerp(tall ? 168 : 128, tall ? 98 : 76, homeK);
    const el = clamp(lerp(0.74, 0.95, homeK) + pitch, 0.2, 1.4);
    const az = lerp(tall ? -1.2 + s.struct * 0.7 : -0.7 + s.struct * 1.0, -0.45 * (s.dir || 1), homeK) + yaw + (s.mx || 0) * 0.12;   // on a phone it looks along the podium, so the towers can be larger
    camera.position.set(look.x + dist * Math.sin(az) * Math.cos(el), look.y + dist * Math.sin(el), look.z + dist * Math.cos(az) * Math.cos(el));
    camera.lookAt(look);
    if (s.shift || s.lift) camera.setViewOffset(W, Hh, -s.shift * W, (s.lift || 0) * Hh, W, Hh); else camera.clearViewOffset();
    renderer.render(scene, camera);
  }

  return { set, resize, setText, floorAt };
}
