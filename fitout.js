// Jabali Towers: the fit-out of a typical floor. Furniture, doors, lifts, skirting and window frames in 3D.
//
// Where each thing stands, its size and its kind come from the architect's plan (plans.js): a bed is where a bed is
// drawn, a door swings the way its arc is drawn, a lift is in its shaft. What each thing looks like (its shape, its
// finishes and colours) is this site's own modelling and is indicative: the plans do not give it. So are the things
// added to make the rooms feel lived in: pictures on the walls, rugs, plants, hanging lamps and what lies on the tables.
import * as THREE from "./vendor/three.module.min.js";

const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 18), ball = new THREE.SphereGeometry(1, 8, 6);
cyl.userData.round = true;
const TURN = [0, -Math.PI / 2, Math.PI, Math.PI / 2];   // a piece whose back is on -z, +x, +z, -x is turned so its front faces away from its back
const DOOR_H = 2.1;
const lerp = (a, b, t) => a + (b - a) * t;

// a box with eased edges, for anything upholstered
const softs = new Map();
function soft(w, h, d, r) {
  r = Math.max(0.004, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
  const key = [w, h, d, r].map((v) => v.toFixed(3)).join();
  if (softs.has(key)) return softs.get(key);
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = [0, 0, 0], c = [0, 0, 0];
  g.userData.face = N.clone();   // which side of the box each point belongs to, kept for laying the material's texture
  for (let i = 0; i < P.count; i++) {
    v[0] = P.getX(i); v[1] = P.getY(i); v[2] = P.getZ(i);
    let len = 0;
    for (let a = 0; a < 3; a++) {
      const outer = Math.abs(Math.abs(v[a]) - half[a]) < 1e-5, sgn = Math.sign(v[a]);
      c[a] = sgn * (half[a] - r); v[a] = outer ? sgn * r : 0; len += v[a] * v[a];
    }
    len = Math.sqrt(len) || 1;
    P.setXYZ(i, c[0] + (v[0] / len) * r, c[1] + (v[1] / len) * r, c[2] + (v[2] / len) * r);
    N.setXYZ(i, v[0] / len, v[1] / len, v[2] / len);
  }
  softs.set(key, g);
  return g;
}
const cones = new Map();
const cone = (top, bottom) => { const k = top + "," + bottom; if (!cones.has(k)) { const g = new THREE.CylinderGeometry(top, bottom, 1, 16); g.userData.round = true; cones.set(k, g); } return cones.get(k); };

// ---- what the materials are made of: drawn once, repeated over every surface at its true size ----
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
function drawn(px, metres, draw) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  draw(cv.getContext("2d"), px);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (metres) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres); }
  return t;
}
let TEX = null;
function textures() {
  if (TEX) return TEX;
  // timber: fine streaks running up the sheet, light enough for the colour of each wood to come through
  const grain = drawn(512, 1.5, (g, n) => {
    const r = rnd(11);
    g.fillStyle = "#f3ede4"; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) {
      const x = r() * n, k = 1 + Math.floor(r() * 3), amp = 1 + r() * 5, ph = r() * 6.28;
      g.strokeStyle = `rgba(70,40,22,${0.03 + r() * 0.1})`; g.lineWidth = 0.5 + r() * 2.2;
      for (const off of [-n, 0, n]) { g.beginPath(); for (let y = 0; y <= n; y += 16) g.lineTo(x + off + Math.sin((y / n) * 6.2832 * k + ph) * amp, y); g.stroke(); }
    }
  });
  // cloth: a plain weave
  const fabric = drawn(256, 0.3, (g, n) => {
    const r = rnd(5);
    g.fillStyle = "#f4f0ea"; g.fillRect(0, 0, n, n);
    for (let i = 0; i < n; i += 4) {
      g.fillStyle = `rgba(60,45,35,${0.05 + r() * 0.12})`; g.fillRect(0, i, n, 1.4);
      g.fillStyle = `rgba(60,45,35,${0.04 + r() * 0.1})`; g.fillRect(i, 0, 1.4, n);
      g.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.2})`; g.fillRect(0, i + 2, n, 1);
    }
  });
  // stone: pale, with soft clouds and a few thin veins
  const stone = drawn(512, 2.2, (g, n) => {
    const r = rnd(23);
    g.fillStyle = "#f5f2ed"; g.fillRect(0, 0, n, n);
    const wrap = (f) => { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) f(ox, oy); };
    for (let i = 0; i < 26; i++) {
      const x = r() * n, y = r() * n, rad = 40 + r() * 120, a = 0.03 + r() * 0.06;
      wrap((ox, oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, `rgba(120,110,100,${a})`); gr.addColorStop(1, "rgba(120,110,100,0)"); g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); });
    }
    for (let i = 0; i < 9; i++) {
      const pts = [[r() * n, r() * n]]; let a = r() * 6.28;
      for (let k = 0; k < 14; k++) { a += (r() - 0.5) * 0.9; const q = pts[pts.length - 1]; pts.push([q[0] + Math.cos(a) * 26, q[1] + Math.sin(a) * 26]); }
      g.strokeStyle = `rgba(110,100,92,${0.12 + r() * 0.2})`; g.lineWidth = 0.6 + r() * 1.3;
      wrap((ox, oy) => { g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q[0] + ox, q[1] + oy) : g.moveTo(q[0] + ox, q[1] + oy))); g.stroke(); });
    }
  });
  // six pictures for the walls, drawn here in the building's own colours
  const C = { cream: "#efe6d8", paper: "#f6f0e6", clay: "#b9694a", brass: "#dda283", brown: "#4b2a1c", sage: "#8a9a78", ink: "#2c2420", sky: "#cfdad9" };
  const arts = [
    (g, n) => { g.fillStyle = C.cream; g.fillRect(0, 0, n, n); [[0.36, C.clay], [0.26, C.brass], [0.16, C.brown]].forEach(([k, col]) => { g.fillStyle = col; g.beginPath(); g.arc(n / 2, n * 0.52, n * k, Math.PI, 0); g.lineTo(n / 2 + n * k, n * 0.9); g.lineTo(n / 2 - n * k, n * 0.9); g.closePath(); g.fill(); }); },
    (g, n) => { g.fillStyle = "#ead9c2"; g.fillRect(0, 0, n, n); g.fillStyle = C.brass; g.beginPath(); g.arc(n * 0.64, n * 0.34, n * 0.15, 0, 6.3); g.fill(); [[0.56, C.clay, 0.07, 0], [0.68, C.brown, 0.05, 1.7], [0.8, C.sage, 0.04, 3.1]].forEach(([y, col, amp, ph]) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, n); for (let x = 0; x <= n; x += 8) g.lineTo(x, n * (y + amp * Math.sin((x / n) * 5 + ph))); g.lineTo(n, n); g.closePath(); g.fill(); }); },
    (g, n) => { g.fillStyle = C.paper; g.fillRect(0, 0, n, n); g.strokeStyle = C.ink; g.lineWidth = n * 0.012; g.lineCap = "round"; g.beginPath(); g.moveTo(n * 0.5, n * 0.92); g.quadraticCurveTo(n * 0.44, n * 0.5, n * 0.54, n * 0.12); g.stroke(); for (let i = 0; i < 7; i++) { const y = n * (0.8 - i * 0.1), sd = i % 2 ? 1 : -1, x = n * (0.48 + 0.01 * i); g.save(); g.translate(x, y); g.rotate(sd * 0.9); g.beginPath(); g.ellipse(sd * n * 0.09, 0, n * 0.1, n * 0.036, 0, 0, 6.3); if (i % 3 === 0) { g.fillStyle = C.sage; g.fill(); } g.stroke(); g.restore(); } },
    (g, n) => { g.fillStyle = C.cream; g.fillRect(0, 0, n, n); [[0.12, 0.14, 0.46, 0.5, C.clay], [0.44, 0.3, 0.42, 0.34, C.brass], [0.24, 0.56, 0.5, 0.3, C.brown], [0.62, 0.6, 0.22, 0.22, C.sage]].forEach(([x, y, w, h, col]) => { g.fillStyle = col; g.globalAlpha = 0.92; g.fillRect(n * x, n * y, n * w, n * h); }); g.globalAlpha = 1; },
    (g, n) => { const gr = g.createLinearGradient(0, 0, 0, n); gr.addColorStop(0, C.sky); gr.addColorStop(0.55, "#f0dcc4"); gr.addColorStop(0.56, C.clay); gr.addColorStop(1, C.brown); g.fillStyle = gr; g.fillRect(0, 0, n, n); g.strokeStyle = C.paper; g.lineWidth = n * 0.008; g.beginPath(); g.arc(n * 0.5, n * 0.55, n * 0.2, Math.PI, 0); g.stroke(); },
    (g, n) => { g.fillStyle = C.paper; g.fillRect(0, 0, n, n); g.fillStyle = C.brass; g.beginPath(); g.arc(n * 0.5, n * 0.5, n * 0.3, 0, 6.3); g.fill(); g.strokeStyle = C.ink; g.lineWidth = n * 0.006; for (let k = 1; k <= 7; k++) { g.beginPath(); g.arc(n * 0.42, n * 0.58, n * 0.055 * k, 0, 6.3); g.stroke(); } },
  ].map((f) => drawn(256, 0, f));
  return (TEX = { grain, fabric, stone, arts });
}

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

// L is one typical floor (see plans.js). clipped(o) makes a material that the tower's cutting plane cuts.
export function fitOut({ L, clipped, WH, CUT_AT }) {
  const T = textures();
  const M = {
    walnut: { color: "#8a5e3e", roughness: 0.55, map: T.grain, envMapIntensity: 0.35 }, tall: { color: "#8a5e3e", roughness: 0.55, map: T.grain, envMapIntensity: 0.35, side: THREE.DoubleSide }, dark: { color: "#35271f", roughness: 0.7 },
    oak: { color: "#d2b08a", roughness: 0.5, map: T.grain, envMapIntensity: 0.4 }, linen: { color: "#f8f1e6", roughness: 1, map: T.fabric }, white: { color: "#ffffff", roughness: 0.95 }, sand: { color: "#e0cdb2", roughness: 1, map: T.fabric },
    weave: { color: "#c2af95", roughness: 1, map: T.fabric }, taupe: { color: "#94806b", roughness: 1, map: T.fabric }, copper: { color: "#c27050", roughness: 0.95, map: T.fabric },
    lacquer: { color: "#cbbba6", roughness: 0.5 }, stone: { color: "#f0ebe3", roughness: 0.25, envMapIntensity: 0.6, map: T.stone }, slate: { color: "#4a433d", roughness: 0.45 },
    rug: { color: "#d9ccb8", roughness: 1, map: T.fabric }, rug2: { color: "#a48d75", roughness: 1, map: T.fabric }, pot: { color: "#b9694a", roughness: 0.8 },
    leaf: { color: "#4f6a3c", roughness: 0.75 }, leaf2: { color: "#718a4f", roughness: 0.75 },
    steel: { color: "#c3c6c9", roughness: 0.32, metalness: 0.9, envMapIntensity: 0.9, side: THREE.DoubleSide }, black: { color: "#141518", roughness: 0.22, metalness: 0.4, envMapIntensity: 0.8 },
    ceramic: { color: "#fbfaf6", roughness: 0.12, envMapIntensity: 0.6 }, mirror: { color: "#eef2f3", roughness: 0.03, metalness: 1, envMapIntensity: 1 }, bowl: { color: "#cfccc6", roughness: 0.15, envMapIntensity: 0.6 },
    brass: { color: "#a9703f", roughness: 0.34, metalness: 0.75, envMapIntensity: 0.8 }, glow: { color: "#fff1d6", emissive: "#ffd9a0", emissiveIntensity: 1.5, roughness: 1 },
    door: { color: "#9a7050", roughness: 0.5, map: T.grain, envMapIntensity: 0.35 }, frame: { color: "#3b2c22", roughness: 0.5, metalness: 0.3 }, plaster: { color: "#f6ecdd", roughness: 0.95 },
    skirt: { color: "#8a6e58", roughness: 0.8 }, bronze: { color: "#6e5140", roughness: 0.38, metalness: 0.7, envMapIntensity: 0.8, side: THREE.DoubleSide },
    light: { color: "#ffffff", emissive: "#fff4e0", emissiveIntensity: 1.8, roughness: 1 }, cap: { color: "#4a2a16", roughness: 1 },
  };
  T.arts.forEach((map, i) => (M["art" + i] = { color: "#ffffff", roughness: 0.85, map, own: true }));
  const group = new THREE.Group();

  // ---- collecting geometry: everything of one material becomes one mesh ----
  const bins = {}, base = new THREE.Matrix4();
  const at = (x, z, th = 0) => base.makeRotationY(th).setPosition(x, 0, z);
  const put = (key, geo, x, y, z, sx, sy, sz, ry = 0, rx = 0) => {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0, "YXZ")), _s.set(sx, sy, sz)).premultiply(base);
    _n.getNormalMatrix(_m);
    const b = bins[key] || (bins[key] = { pos: [], nor: [], uv: [], idx: [] }), P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, F = geo.userData.face || N, o = b.pos.length / 3, I = geo.index;
    const own = M[key].own, round = geo.userData.round, girth = round ? Math.PI * (sx + sz) : 0;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); b.pos.push(_v.x, _v.y, _v.z);
      const X = _v.x, Y = _v.y, Z = _v.z;
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); b.nor.push(_v.x, _v.y, _v.z);
      if (own) { b.uv.push(U.getX(i), U.getY(i)); continue; }
      _v.fromBufferAttribute(F, i).applyMatrix3(_n).normalize();
      const ax = Math.abs(_v.x), ay = Math.abs(_v.y), az = Math.abs(_v.z);
      if (ay >= ax && ay >= az) b.uv.push(X, Z); else if (round) b.uv.push(U.getX(i) * girth, Y); else if (ax > az) b.uv.push(Z, Y); else b.uv.push(X, Y);
    }
    for (let i = 0; i < I.count; i++) b.idx.push(o + I.getX(i));
  };
  // y is always the underside of the part. A tall box also gets a dark plate where a plan cuts it, so it reads as solid from above.
  const b = (key, x, y, z, w, h, d, ry = 0) => {
    put(key, box, x, y + h / 2, z, w, h, d, ry);
    if (y < CUT_AT - 0.05 && y + h > CUT_AT + 0.05 && Math.min(w, d) > 0.2) put("cap", box, x, CUT_AT - 0.012, z, w - 0.004, 0.004, d - 0.004, ry);
  };
  const s = (key, x, y, z, w, h, d, r = 0.04, ry = 0, rx = 0) => put(key, soft(w, h, d, r), x, y + h / 2, z, 1, 1, 1, ry, rx);
  const c = (key, x, y, z, r, h, rz = r) => put(key, cyl, x, y + h / 2, z, r, h, rz);

  const inWall = (x, z) => L.walls.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const solids = [];   // what a visitor cannot walk through

  // ---- what is added to make a room feel lived in. None of it is on the plans. ----
  const world = (lx, lz) => { _v.set(lx, 0, lz).applyMatrix4(base); return [_v.x, _v.z]; };
  const taken = L.pieces.map(([, x, z, w, d]) => [x - w / 2 - 0.06, z - d / 2 - 0.06, x + w / 2 + 0.06, z + d / 2 + 0.06]);
  const doorways = L.doors.map(([x0, z0, x1, z1]) => [Math.min(x0, x1) - 0.6, Math.min(z0, z1) - 0.6, Math.max(x0, x1) + 0.6, Math.max(z0, z1) + 0.6]);
  const within = (rects, x, z) => rects.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const pick = (n) => { const [x, z] = world(0, 0); return Math.abs(Math.round(x * 7.3 + z * 3.1)) % n; };
  // a picture: a frame, a white mount and the picture itself, hung on the wall behind a piece
  const picture = (x, y, z, w, h, k) => {
    put("frame", box, x, y, z + 0.014, w, h, 0.028); put("white", box, x, y, z + 0.016, w - 0.05, h - 0.05, 0.03);
    put("art" + k, box, x, y, z + 0.018, w - 0.17, h - 0.17, 0.032);
  };
  // a rug, where the floor is clear of walls and of fitted furniture, and inside the glass
  const fixed = L.pieces.filter(([k]) => /counter|wardrobe|unit|vanity|toilet|tv/.test(k)).map(([, x, z, w, d]) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const overlaps = (rects, [a, b, c, d]) => rects.some(([x0, z0, x1, z1]) => a < x1 && c > x0 && b < z1 && d > z0);
  const indoors = (x, z) => { let k = false; for (let i = 0, j = L.glass.length - 1; i < L.glass.length; j = i++) { const [xi, zi] = L.glass[i], [xj, zj] = L.glass[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; } return k; };
  const rugs = [];
  const rug = (cz, w, d) => {
    for (const [kw, kd] of [[1, 1], [1, 0.75], [0.82, 0.75], [0.66, 0.6]]) {
      const rw = w * kw, rd = d * kd, c = cz - (d - rd) / 2, [ax, az] = world(-rw / 2, c - rd / 2), [bx, bz] = world(rw / 2, c + rd / 2);
      const r = [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
      if (overlaps(L.walls, r) || overlaps(fixed, r) || overlaps(rugs, r) || ![[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]].every(([x, z]) => indoors(x, z))) continue;
      rugs.push(r);
      put("rug2", box, 0, 0.044, c, rw, 0.008, rd); put("rug", box, 0, 0.046, c, rw - 0.24, 0.01, rd - 0.24);
      return;
    }
  };
  // a plant in a pot, where there is free floor for it
  const plant = (spots) => {
    for (const [lx, lz] of spots) {
      const [x, z] = world(lx, lz);
      if ([[0, 0], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].some(([ox, oz]) => inWall(x + ox, z + oz)) || within(taken, x, z) || within(doorways, x, z)) continue;
      put("pot", cone(0.19, 0.14), lx, 0.19, lz, 1, 0.38, 1); c("dark", lx, 0.365, lz, 0.17, 0.012);
      const r = rnd(Math.abs(Math.round(x * 91 + z * 57)) + 3);
      for (let i = 0; i < 4; i++) {   // thin stems, each carrying long leaves
        const a = r() * 6.28, lean = 0.1 + r() * 0.22, h = 0.75 + r() * 0.55, tx = lx + Math.sin(a) * Math.sin(lean) * h, tz = lz + Math.cos(a) * Math.sin(lean) * h;
        put("dark", cyl, (lx + tx) / 2, 0.36 + (h * Math.cos(lean)) / 2, (lz + tz) / 2, 0.007, h, 0.007, a, lean);
        for (let k = 0; k < 7; k++) {
          const u = 0.45 + (k / 7) * 0.6, la = a + k * 2.4 + r(), len = 0.15 + r() * 0.1, tilt = -0.25 - r() * 0.75;
          const cx = lx + (tx - lx) * u, cy = 0.36 + h * Math.cos(lean) * u, cz = lz + (tz - lz) * u;
          put(k % 3 ? "leaf" : "leaf2", ball, cx + Math.sin(la) * len * 0.8, cy + 0.03 + Math.sin(-tilt) * len * 0.5, cz + Math.cos(la) * len * 0.8, len * 0.42, 0.008, len, la, tilt);
        }
      }
      taken.push([x - 0.3, z - 0.3, x + 0.3, z + 0.3]); solids.push([x - 0.17, z - 0.17, x + 0.17, z + 0.17]);
      return;
    }
  };
  // a lamp hanging from the ceiling
  const pendant = (x, z) => { c("dark", x, 1.9, z, 0.004, WH - 1.9); put("brass", cone(0.035, 0.2), x, 1.82, z, 1, 0.17, 1); c("glow", x, 1.728, z, 0.17, 0.008); };
  const books = (x, y, z, ry) => { put("copper", box, x, y + 0.015, z, 0.21, 0.03, 0.29, ry); put("linen", box, x + 0.01, y + 0.043, z, 0.18, 0.026, 0.26, ry - 0.25); };
  const vase = (x, y, z) => { put("ceramic", cone(0.035, 0.06), x, y + 0.11, z, 1, 0.22, 1); for (let i = 0; i < 4; i++) put(i % 2 ? "leaf" : "leaf2", ball, x + Math.cos(i * 1.7) * 0.05, y + 0.3 + i * 0.035, z + Math.sin(i * 1.7) * 0.05, 0.06, 0.045, 0.06); };

  // ---- furniture: each piece is built facing +z, with its back at z = -D/2, then turned into place ----
  const make = {
    bed(W, D, extra, wall) {
      const z0 = -D / 2, n = W > 1.3 ? 2 : 1, pw = Math.min(0.72, (W - 0.1) / n - 0.05);
      if (wall) picture(wall.c, 1.62, z0 - wall.gap, Math.min(1.5, W * 0.72), 0.56, pick(6));
      rug(D * 0.36, W + 1.1, D * 0.8);
      b("dark", 0, 0, 0.04, W - 0.02, 0.26, D - 0.1);
      s("linen", 0, 0.26, 0.05, W - 0.03, 0.24, D - 0.12, 0.07);
      s("weave", 0, 0, z0 + 0.05, W + 0.14, 1.12, 0.1, 0.035);
      s("sand", 0, 0.465, D * 0.165, W + 0.03, 0.1, D * 0.62, 0.045);
      s("copper", 0, 0.535, D * 0.34, W + 0.05, 0.04, D * 0.2, 0.018);
      for (let i = 0; i < n; i++) {
        const px = (i - (n - 1) / 2) * (pw + 0.06);
        s("white", px, 0.52, z0 + 0.34, pw, 0.15, 0.42, 0.07, 0, -0.3);
        s("taupe", px, 0.52, z0 + 0.58, pw * 0.72, 0.3, 0.12, 0.055, 0, -0.42);
      }
    },
    side(W, D, extra) {
      const r = Math.min(W, D, 0.6) / 2;
      c("walnut", 0, 0.45, 0, r, 0.035); c("dark", 0, 0.02, 0, 0.022, 0.43); c("dark", 0, 0, 0, r * 0.62, 0.02);
      if (extra === "lamp") { c("brass", 0, 0.485, 0, 0.055, 0.015); c("brass", 0, 0.5, 0, 0.011, 0.24); put("glow", cone(0.075, 0.115), 0, 0.81, 0, 1, 0.17, 1); }
      else if (r > 0.2) books(0.02, 0.485, 0, 0.4);
    },
    sofa(W, D, extra, wall) {
      const arm = Math.min(0.17, W * 0.14), back = 0.22, z0 = -D / 2, n = Math.max(1, Math.round((W - 2 * arm) / 0.8)), cw = (W - 2 * arm) / n;
      if (W >= 1.5) {
        if (wall && wall.m === 1) picture(wall.c, 1.55, z0 - wall.gap, 0.98, 0.72, pick(6));
        else if (wall) { const k = pick(6); for (let i = 0; i < wall.m; i++) picture(wall.c + (i - (wall.m - 1) / 2) * 0.66, 1.55, z0 - wall.gap, 0.54, 0.72, (k + i * 2) % 6); }
        rug(D / 2 + 0.85, W + 0.7, 2.0);
        plant([[W / 2 + 0.42, z0 + 0.3], [-W / 2 - 0.42, z0 + 0.3]]);
      }
      b("dark", 0, 0, 0, W - 0.14, 0.1, D - 0.14);
      s("weave", 0, 0.09, 0, W, 0.2, D, 0.05);
      s("weave", 0, 0.24, z0 + back / 2, W, 0.56, back, 0.075);
      for (const k of [-1, 1]) s("weave", k * (W / 2 - arm / 2), 0.24, 0, arm, 0.36, D, 0.06);
      for (let i = 0; i < n; i++) {
        const px = (i - (n - 1) / 2) * cw;
        s("sand", px, 0.28, back / 2 + 0.01, cw - 0.02, 0.16, D - back - 0.03, 0.06);
        s("sand", px, 0.43, z0 + back + 0.1, cw - 0.05, 0.36, 0.15, 0.07, 0, -0.2);
      }
      if (n > 1) { s("copper", -(W / 2 - arm - 0.24), 0.45, z0 + back + 0.27, 0.4, 0.34, 0.11, 0.05, 0.25, -0.32); s("taupe", W / 2 - arm - 0.26, 0.45, z0 + back + 0.27, 0.36, 0.3, 0.11, 0.05, -0.3, -0.32); }
    },
    chair() {
      s("weave", 0, 0.4, 0.01, 0.44, 0.07, 0.42, 0.03); s("weave", 0, 0.45, -0.19, 0.42, 0.4, 0.055, 0.027, 0, -0.1);
      for (const kx of [-1, 1]) for (const kz of [-1, 1]) b("dark", kx * 0.18, 0, kz * 0.17, 0.03, 0.41, 0.03);
    },
    stool(W, D) {
      const r = Math.min(0.19, Math.min(W, D) / 2);
      c("taupe", 0, 0.66, 0, r, 0.06); c("steel", 0, 0.02, 0, 0.02, 0.64); c("steel", 0, 0, 0, r * 0.9, 0.02); c("steel", 0, 0.26, 0, r * 0.72, 0.012);
    },
    table(W, D, extra) {
      if (Math.max(W, D) >= 1.1) {   // a dining table: lamps over it and a bowl on it
        const long = W >= D, len = Math.max(W, D), m = len >= 1.9 ? 2 : 1;
        for (let i = 0; i < m; i++) { const o = (i - (m - 1) / 2) * len * 0.42; pendant(long ? o : 0, long ? 0 : o); }
        c("ceramic", 0, 0.75, 0, 0.14, 0.045); for (let i = 0; i < 3; i++) put("pot", ball, Math.cos(i * 2.1) * 0.05, 0.815, Math.sin(i * 2.1) * 0.05, 0.036, 0.036, 0.036);
      }
      if (extra === "oval") { c("oak", 0, 0.71, 0, W / 2, 0.04, D / 2); c("dark", 0, 0.03, 0, 0.07, 0.68); c("dark", 0, 0, 0, W * 0.24, 0.03, D * 0.3); return; }
      b("oak", 0, 0.71, 0, W, 0.04, D);
      for (const kx of [-1, 1]) for (const kz of [-1, 1]) b("dark", kx * (W / 2 - 0.07), 0, kz * (D / 2 - 0.07), 0.05, 0.71, 0.05);
    },
    low(W, D) {
      if (Math.max(W, D) <= 0.9) s("taupe", 0, 0, 0, W - 0.04, 0.4, D - 0.04, 0.09);
      else { b("dark", 0, 0, 0, W - 0.2, 0.3, D - 0.2); b("oak", 0, 0.3, 0, W, 0.04, D); books(-W * 0.2, 0.34, 0.02, 0.3); c("ceramic", W * 0.22, 0.34, -0.02, 0.09, 0.05); }
    },
    unit(W, D) {
      const n = Math.max(1, Math.round(W / 0.6));
      b("dark", 0, 0, 0, W - 0.1, 0.12, D - 0.1); b("walnut", 0, 0.12, 0, W, 0.6, D); b("oak", 0, 0.72, 0, W + 0.02, 0.03, D + 0.02);
      for (let i = 1; i < n; i++) b("dark", (i / n - 0.5) * W, 0.14, D / 2 - 0.004, 0.006, 0.56, 0.012);
      if (W >= 0.9) { vase(-W / 2 + 0.2, 0.75, 0); books(W / 2 - 0.24, 0.75, 0, 0.2); }
    },
    counter(W, D, extra, wall) {
      const n = Math.max(1, Math.round(W / 0.6)), z0 = -D / 2;
      b("dark", 0, 0, -0.03, W, 0.1, D - 0.08);
      b("walnut", 0, 0.1, 0, W, 0.76, D - 0.01);
      b("dark", 0, 0.8, D / 2 - 0.006, W, 0.03, 0.012);
      b("stone", 0, 0.86, 0.008, W, 0.04, D + 0.016);
      for (let i = 1; i < n; i++) b("dark", (i / n - 0.5) * W, 0.12, D / 2 - 0.004, 0.006, 0.66, 0.012);
      if (extra === "hob") {
        const hw = Math.min(W - 0.06, 0.6), hd = Math.min(D - 0.12, 0.5);
        b("black", 0, 0.9, 0.01, hw, 0.008, hd);
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) c("slate", kx * hw * 0.24, 0.908, 0.01 + kz * hd * 0.23, Math.min(hw, hd) * 0.16, 0.002);
      }
      if (extra === "sink") {
        const sw = Math.min(W - 0.1, 0.55), sd = Math.min(D - 0.18, 0.4);
        b("steel", 0, 0.9, 0.04, sw, 0.006, sd); b("slate", 0, 0.9, 0.04, sw - 0.06, 0.008, sd - 0.06);
        c("steel", 0, 0.9, z0 + 0.09, 0.016, 0.28); b("steel", 0, 1.16, z0 + 0.17, 0.024, 0.02, 0.18);
      }
      if (wall) {   // against a wall: a splashback and wall cupboards
        b("stone", 0, 0.9, z0 + 0.012, W, 0.52, 0.024);
        b("lacquer", 0, 1.42, z0 + 0.175, W, 0.78, 0.35);
        for (let i = 1; i < n; i++) b("dark", (i / n - 0.5) * W, 1.43, z0 + 0.348, 0.006, 0.76, 0.008);
        if (extra === "hob") b("steel", 0, 1.38, z0 + 0.2, Math.min(W, 0.6), 0.04, 0.4);
      }
    },
    wardrobe(W, D) {
      const n = Math.max(1, Math.round(W / 0.55)), H = Math.min(2.4, WH - 0.3);
      b("tall", 0, 0, 0, W, H, D);
      b("dark", 0, 0, D / 2 - 0.004, W, 0.07, 0.012);
      for (let i = 1; i < n; i++) b("dark", (i / n - 0.5) * W, 0.07, D / 2 - 0.004, 0.008, H - 0.09, 0.012);
      for (let i = 0; i < n; i++) b("brass", ((i + 0.5) / n - 0.5) * W + (i % 2 ? -1 : 1) * (W / n / 2 - 0.045), 0.92, D / 2 + 0.012, 0.014, 0.36, 0.02);
    },
    tv(W, D) {
      const z0 = -D / 2, cd = Math.min(0.42, Math.max(0.3, D)), sw = Math.min(1.5, W * 0.6);
      if (W >= 1.2) b("tall", 0, 0, z0 + 0.02, W, Math.min(2.3, WH - 0.3), 0.04);
      b("walnut", 0, 0.18, z0 + 0.04 + cd / 2, W - 0.1, 0.3, cd); b("oak", 0, 0.48, z0 + 0.04 + cd / 2, W - 0.08, 0.02, cd + 0.01);
      b("black", 0, 1.0, z0 + 0.065, sw, sw * 0.5625, 0.035);
      if (W >= 1.4) { vase(-W / 2 + 0.22, 0.5, z0 + 0.04 + cd / 2); books(W / 2 - 0.26, 0.5, z0 + 0.04 + cd / 2, 0.15); }
    },
    vanity(W, D0) {
      const D = Math.min(D0, 0.56), zc = -D0 / 2 + D / 2, z0 = -D0 / 2, n = W > 1.3 ? 2 : 1;
      b("walnut", 0, 0.38, zc, W, 0.44, D - 0.03); b("stone", 0, 0.82, zc, W + 0.01, 0.03, D);
      for (let i = 0; i < n; i++) {
        const px = (i - (n - 1) / 2) * W * 0.5;
        c("ceramic", px, 0.85, zc + 0.03, 0.2, 0.11, 0.16); c("bowl", px, 0.958, zc + 0.03, 0.17, 0.004, 0.13); c("steel", px, 0.96, zc + 0.03, 0.022, 0.004);
        c("brass", px, 0.85, z0 + 0.07, 0.012, 0.24); b("brass", px, 1.07, z0 + 0.13, 0.02, 0.016, 0.14);
      }
      b("mirror", 0, 1.12, z0 + 0.03, W - 0.1, 0.85, 0.02); b("frame", 0, 1.095, z0 + 0.02, W - 0.05, 0.9, 0.03);
    },
    toilet(W, D) {
      const z0 = -D / 2, w = Math.min(W, 0.4);
      s("ceramic", 0, 0.4, z0 + 0.09, w, 0.38, 0.17, 0.03);
      c("ceramic", 0, 0, z0 + 0.14 + (D - 0.16) / 2, w * 0.36, 0.2, (D - 0.2) * 0.36);
      c("ceramic", 0, 0.2, z0 + 0.14 + (D - 0.16) / 2, w * 0.48, 0.2, (D - 0.16) / 2);
      c("white", 0, 0.4, z0 + 0.14 + (D - 0.16) / 2, w * 0.49, 0.025, (D - 0.16) / 2 + 0.005);
      b("steel", 0, 0.8, z0 + 0.09, 0.1, 0.012, 0.05);
    },
  };
  make.armchair = make.sofa;

  const BACKED = { bed: 1, sofa: 1, armchair: 1, counter: 1, wardrobe: 1, unit: 1, tv: 1, vanity: 1, toilet: 1 }, FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  const BLOCKS = { bed: 1, sofa: 1, armchair: 1, counter: 1, wardrobe: 1, unit: 1, table: 1, tv: 1, vanity: 1, toilet: 1 };
  const hobs = [];
  L.pieces.forEach(([kind, x, z, w, d, back0, extra0], index) => {
    if (!make[kind]) return;
    let extra = extra0;
    if (extra === "hob") { if (hobs.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 3.4)) extra = "sink"; else hobs.push([x, z]); }
    let back = back0, wall = false;
    if (kind === "counter") {   // a kitchen run backs onto the wall behind it; an island has none
      const hits = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dz]) => inWall(x + dx * (w / 2 + 0.15), z + dz * (d / 2 + 0.15)));
      const order = w >= d ? [0, 2, 1, 3] : [1, 3, 0, 2], found = order.find((k) => hits[k] && !hits[(k + 2) % 4]) ?? order.find((k) => hits[k]);
      wall = found !== undefined; back = wall ? found : order[0];
    }
    const turned = back % 2 === 1, W = turned ? d : w;
    let D = turned ? w : d, px = x, pz = z;
    if (BACKED[kind]) {   // a piece drawn a little into the wall behind it is brought forward to stand against the wall's face
      const [fx, fz] = FRONT[back];
      let into = 0;   // the plan's outline of a piece can reach into, or through, a thin wall behind it
      for (let k = 0; k < 0.37 && k < D - 0.3; k += 0.01) for (const u of [-0.25, 0, 0.25]) if (inWall(x - fx * (D / 2 - k - 0.005) + fz * u * W, z - fz * (D / 2 - k - 0.005) + fx * u * W)) into = k + 0.012;
      if (into > 0) { D -= into; px += fx * into / 2; pz += fz * into / 2; }
    }
    if (kind === "bed" || kind === "sofa") {   // the wall behind the piece, if a clear stretch of it is there to hang pictures on
      const [fx, fz] = FRONT[back], loc = (lx, lz) => [px + lx * fz + lz * fx, pz - lx * fx + lz * fz];
      const hit = (k, lx) => inWall(...loc(lx, -(D / 2 + k)));
      const free = (k, lx) => { const [qx, qz] = loc(lx, -(D / 2 + k - 0.14)); return !taken.some((r, i) => i !== index && qx > r[0] && qx < r[2] && qz > r[1] && qz < r[3]) && !within(doorways, qx, qz); };
      const tries = kind === "bed" ? [[1, 0]] : [[3, 0], [2, 0], [2, 0.45], [2, -0.45], [1, 0], [1, 0.5], [1, -0.5]].filter(([m]) => m < 3 || W >= 2.3);
      wall = null;
      for (let k = 0.03, far = kind === "sofa" ? 3.2 : 1.0; k < far; k += 0.03) if (hit(k, 0)) {   // a sofa often stands out in the room, with its wall a few steps behind
        for (const [m, c] of tries) {
          const half = kind === "bed" ? Math.min(0.75, W * 0.36) + 0.05 : m === 1 ? 0.55 : m * 0.33 + 0.08;
          if ([c - half, c, c + half].every((lx) => hit(k + 0.03, lx) && free(k, lx))) { wall = { gap: k - 0.03, m, c }; break; }
        }
        break;
      }
    }
    at(px, pz, TURN[back]);
    make[kind](W, D, extra, wall);
    if (BLOCKS[kind]) solids.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  });
  at(0, 0);

  // ---- doors: a frame in each opening, the wall above it, and the leaf standing open the way its arc is drawn ----
  for (const [x0, z0, x1, z1, hx, hz, dx, dz] of L.doors) {
    const alongX = dz !== 0, len = alongX ? x1 - x0 : z1 - z0, t = (alongX ? z1 - z0 : x1 - x0) + 0.03, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ry = alongX ? 0 : Math.PI / 2;
    b("plaster", cx, DOOR_H, cz, x1 - x0, WH - DOOR_H, z1 - z0);
    b("frame", cx, DOOR_H - 0.045, cz, alongX ? len : t, 0.045, alongX ? t : len);
    for (const k of [-1, 1]) b("frame", cx + (alongX ? k * (len / 2 - 0.02) : 0), 0, cz + (alongX ? 0 : k * (len / 2 - 0.02)), alongX ? 0.04 : t, DOOR_H - 0.045, alongX ? t : 0.04);
    // the leaf: hung just inside the frame, reaching out from the hinge
    const lf = len - 0.09, inX = alongX ? Math.sign(cx - hx) * 0.06 : 0, inZ = alongX ? 0 : Math.sign(cz - hz) * 0.06, off = t / 2 + lf / 2;
    const lx = hx + inX + dx * off, lz = hz + inZ + dz * off;
    put("door", box, lx, (DOOR_H - 0.06) / 2 + 0.01, lz, 0.04, DOOR_H - 0.06, lf, ry);
    const ex = hx + inX + dx * (t / 2 + lf - 0.09), ez = hz + inZ + dz * (t / 2 + lf - 0.09);
    for (const k of [-1, 1]) {   // a lever handle on each face
      const ox = alongX ? k * 0.045 : 0, oz = alongX ? 0 : k * 0.045;
      put("brass", box, ex + ox, 1.0, ez + oz, 0.12, 0.018, 0.018, ry + Math.PI / 2);
      put("brass", cyl, ex + dx * 0.05 + ox * 0.6, 1.0, ez + dz * 0.05 + oz * 0.6, 0.022, 0.03, 0.022, 0, 0);
    }
  }

  // ---- skirting along every wall, and the frames of the glass wall ----
  const g = L.glass;
  g.forEach((p, i) => {
    const q = g[(i + 1) % g.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(len / 1.3)), ry = Math.atan2(p[1] - q[1], q[0] - p[0]);
    if (len < 0.05) return;
    for (let k = 0; k < n; k++) { const u = k / n; put("frame", box, lerp(p[0], q[0], u), WH / 2, lerp(p[1], q[1], u), 0.055, WH, 0.055, ry); }
    for (const y of [0.04, WH - 0.05]) put("frame", box, (p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, len, 0.08, 0.07, ry);
  });

  // ---- lifts: a car standing at this floor behind doors that part when a visitor comes near ----
  const lifts = [], steel = clipped(M.steel);
  for (const [x0, z0, x1, z1, side, a0, a1, service] of L.lifts) {
    const th = TURN[(side + 2) % 4], along = side % 2 === 0, ow = a1 - a0, mid = (a0 + a1) / 2;
    const ox = along ? mid : side === 1 ? x1 : x0, oz = along ? (side === 2 ? z1 : z0) : mid;       // the middle of the opening, on the face of the shaft
    const nx = side === 1 ? 1 : side === 3 ? -1 : 0, nz = side === 2 ? 1 : side === 0 ? -1 : 0;    // the way out of the shaft
    let t = 0.1;   // how thick the wall is here
    while (t < 0.6 && inWall(ox + nx * t + (along ? ow / 2 + 0.12 : 0), oz + nz * t + (along ? 0 : ow / 2 + 0.12))) t += 0.02;
    t = Math.max(0.16, t);
    const cs = Math.cos(th), sn = Math.sin(th), local = (wx, wz) => [(wx - ox) * cs - (wz - oz) * sn, (wx - ox) * sn + (wz - oz) * cs];
    const [ax, az] = local(x0, z0), [bx, bz] = local(x1, z1), sx0 = Math.min(ax, bx) + 0.14, sx1 = Math.max(ax, bx) - 0.14, zb = Math.min(az, bz) + 0.14, zf = -0.1;
    const cw = sx1 - sx0, cd = zf - zb, scx = (sx0 + sx1) / 2, zc = (zf + zb) / 2, wallKey = service ? "steel" : "bronze", CH = 2.32;
    at(ox, oz, th);
    b("slate", scx, 0.0, zc, cw, 0.035, cd);
    b(wallKey, scx, 0.035, zb + 0.015, cw, CH, 0.03);
    for (const k of [-1, 1]) b(wallKey, scx + k * (cw / 2 - 0.015), 0.035, zc, 0.03, CH, cd);
    if (-ow / 2 - sx0 > 0.03) b("steel", (sx0 - ow / 2) / 2, 0.035, zf - 0.015, -ow / 2 - sx0, CH, 0.03);
    if (sx1 - ow / 2 > 0.03) b("steel", (sx1 + ow / 2) / 2, 0.035, zf - 0.015, sx1 - ow / 2, CH, 0.03);
    b("steel", 0, DOOR_H, zf - 0.015, ow, CH - DOOR_H + 0.035, 0.03);
    b("stone", scx, CH + 0.035, zc, cw, 0.03, cd); b("light", scx, CH + 0.015, zc, cw * 0.62, 0.02, cd * 0.62);
    b("mirror", scx, 1.0, zb + 0.038, cw - 0.3, 1.15, 0.008); b("frame", scx, 0.985, zb + 0.033, cw - 0.27, 1.18, 0.006);
    b("brass", scx, 0.9, zb + 0.09, cw - 0.24, 0.035, 0.035);
    for (const k of [-1, 1]) b("brass", scx + k * (cw / 2 - 0.07), 0.9, zc, 0.035, 0.035, cd - 0.3);
    const px = sx1 - ow / 2 > 0.22 ? ow / 2 + 0.12 : -ow / 2 - 0.12;                                  // the buttons inside, beside the doors
    b("steel", px, 0.95, zf - 0.036, 0.13, 0.5, 0.012);
    for (let i = 0; i < 4; i++) b("glow", px, 1.06 + i * 0.08, zf - 0.044, 0.028, 0.028, 0.006);
    // on the landing: the wall above the doors, their frame, the floor indicator and the call button
    b("plaster", 0, DOOR_H + 0.1, t / 2, ow, WH - DOOR_H - 0.1, t);
    b("steel", 0, DOOR_H, t / 2 + 0.01, ow + 0.16, 0.1, t + 0.04);
    for (const k of [-1, 1]) b("steel", k * (ow / 2 + 0.04), 0, t / 2 + 0.01, 0.08, DOOR_H, t + 0.04);
    b("slate", 0, 0, t / 2, ow, 0.012, t + 0.1);
    b("black", 0, DOOR_H + 0.16, t + 0.014, 0.32, 0.11, 0.02); b("glow", 0, DOOR_H + 0.195, t + 0.026, 0.1, 0.04, 0.006);
    b("steel", ow / 2 + 0.3, 1.0, t + 0.008, 0.09, 0.22, 0.012); b("glow", ow / 2 + 0.3, 1.11, t + 0.016, 0.03, 0.03, 0.006);
    // the two door panels are meshes of their own, because they move
    const pair = new THREE.Group();
    pair.position.set(ox, 0, oz); pair.rotation.y = th;
    const panels = [-1, 1].map((k) => { const m = new THREE.Mesh(box, steel); m.scale.set(ow / 2, DOOR_H, 0.04); m.position.set(k * ow / 4, DOOR_H / 2, t / 2 - 0.02); m.castShadow = m.receiveShadow = true; m.userData.k = k; pair.add(m); return m; });
    group.add(pair);
    const pad = 0.05, gate = along ? [a0 - pad, Math.min(oz, oz + nz * t) , a1 + pad, Math.max(oz, oz + nz * t)] : [Math.min(ox, ox + nx * t), a0 - pad, Math.max(ox, ox + nx * t), a1 + pad];
    lifts.push({ panels, ow, open: 0, gate, door: [ox + nx * t, oz + nz * t], shaft: [x0, z0, x1, z1] });
  }
  at(0, 0);

  // skirting is one small box per wall, so it is drawn as instances rather than merged
  const skirt = new THREE.InstancedMesh(box, clipped(M.skirt), L.walls.length), dummy = new THREE.Object3D();
  L.walls.forEach(([x0, z0, x1, z1], i) => { dummy.position.set((x0 + x1) / 2, 0.05, (z0 + z1) / 2); dummy.scale.set(x1 - x0 + 0.024, 0.1, z1 - z0 + 0.024); dummy.updateMatrix(); skirt.setMatrixAt(i, dummy.matrix); });
  skirt.receiveShadow = true;
  group.add(skirt);

  let tris = 0;
  for (const key in bins) {
    const bin = bins[key], geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(bin.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(bin.nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(bin.uv, 2));
    geo.setIndex(bin.idx);
    const { own, ...look } = M[key];
    const mesh = new THREE.Mesh(geo, key === "steel" ? steel : clipped(look));
    mesh.castShadow = !/^(glow|light|cap|rug|rug2|art\d)$/.test(key); mesh.receiveShadow = true;
    group.add(mesh);
    tris += bin.idx.length / 3;
  }

  // the lift doors part when a visitor walking the floor comes near, or stands in the car
  function update(dt, x, z, walking) {
    for (const lift of lifts) {
      const [x0, z0, x1, z1] = lift.shaft, near = walking && (Math.hypot(x - lift.door[0], z - lift.door[1]) < 2.3 || (x > x0 - 0.3 && x < x1 + 0.3 && z > z0 - 0.3 && z < z1 + 0.3));
      const to = near ? 1 : 0;
      if (lift.open === to) continue;
      lift.open = Math.abs(to - lift.open) < 0.01 ? to : lerp(lift.open, to, Math.min(1, dt * 3.2));
      for (const m of lift.panels) m.position.x = m.userData.k * (lift.ow / 4 + lift.open * lift.ow * 0.48);
    }
  }
  // closed lift doors stop a visitor like a wall does
  const gates = () => lifts.filter((l) => l.open < 0.7).map((l) => l.gate);

  return { group, solids, gates, update, lifts, tris };
}
