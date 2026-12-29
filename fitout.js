// Jabali Towers: the fit-out of a typical floor. Furniture, doors, lifts, skirting and window frames in 3D.
//
// Where each thing stands, its size and its kind come from the architect's plan (plans.js): a bed is where a bed is
// drawn, a door swings the way its arc is drawn, a lift is in its shaft.
//
// The finishes come from the interior designer's 100% detailed design package (December 2026): the "Minimalistic"
// schedule for the one- to three-bedroom homes and the "Industrial" schedule for the studios. Kitchens, wardrobes, TV
// walls, vanities, doors, skirting, bathroom walls and taps take the veneer, paint, top or tile scheduled for them, and
// loose furniture takes the colour and material of the piece scheduled for that room. Every finish is drawn here in code
// from the schedule's description and sample: none of the makers' pictures are used. The schedule allows approved
// equivalents and asks for samples to be approved, so these are the designed finishes, not a promise of the final ones.
//
// The shapes follow the designer's own pictures of the rooms and joinery in that package: the slatted larch screen
// behind the TV, timber wardrobe doors with round pulls beside a bedroom TV, the panel and line of light behind the bed,
// the hung vanity with its mirror, the wall-hung toilet, the tiled shower behind a glass screen. They are modelled here
// by eye from those pictures and are not the joinery drawings themselves. Where a picture and the schedule disagree
// about a colour, the schedule is followed.
//
// What stays this site's own, and indicative: where a shower stands in its bathroom (the plans draw none), which
// wardrobes are the timber ones, the curtains and ceiling lights, the lifts and lobbies, and the things added to make
// the rooms feel lived in (pictures on the walls, plants, the printed cloth, and what lies on the tables).
import * as THREE from "./vendor/three.module.min.js";
import { fine, boxed } from "./finish.js?v=5";
import { pane, tvLook } from "./tvpic.js?v=1";
import { Decals } from "./decal.js?v=5";
import { showHome, showMaterials, showTextures, pleats, wovenShade } from "./showhome.js?v=4";

const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 18), lamp = new THREE.CylinderGeometry(1, 1, 1, 10), ball = new THREE.SphereGeometry(1, 16, 10);
cyl.userData.round = lamp.userData.round = true;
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
// a leaf: a pointed oval blade lying along +z from its stalk, one unit long and one wide, folded a little along its midrib
// and bending over towards its tip
const blades = new Map();
function blade(nu, nv, bend) {
  const key = nu + "," + nv + "," + bend;
  if (blades.has(key)) return blades.get(key);
  const pos = [], uv = [], idx = [], row = 2 * nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = -nv; j <= nv; j++) {
    const u = i / nu, v = j / nv, w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.78))), 0.72);
    pos.push(v * w * 0.5, 0.075 * Math.abs(v) * w - bend * u * u + 0.05 * Math.sin(u * Math.PI), u);
    uv.push(v * 0.5 + 0.5, u);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < 2 * nv; j++) { const a = i * row + j; idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  blades.set(key, g);
  return g;
}
const twig = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), round32 = new THREE.CylinderGeometry(1, 1, 1, 32), round64 = new THREE.CylinderGeometry(1, 1, 1, 64), potG = new THREE.CylinderGeometry(0.2, 0.145, 1, 32);
twig.userData.round = round32.userData.round = potG.userData.round = true;
// a cushion or pillow: plump in the middle, thin at its seam, its corners standing out a little. One unit each way.
let pillowG = null;
// A wash bowl that stands on a top, one unit across and one high: a rounded oblong with thin walls and a hollow that
// falls to the waste. Sized where it is used.
let bowlG = null;
function bowl() {
  if (bowlG) return bowlG;
  const n = 40, prof = [[0.78, 0], [0.9, 0.05], [0.985, 0.3], [1, 0.9], [0.992, 0.985], [0.975, 1], [0.955, 0.985], [0.945, 0.9], [0.9, 0.5], [0.72, 0.27], [0.4, 0.2], [0.06, 0.18]], pos = [], idx = [];
  for (const [k, y] of prof) for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.2832, c = Math.cos(t), s = Math.sin(t), e = 0.56;
    pos.push(0.5 * k * Math.sign(c) * Math.pow(Math.abs(c), e), y, 0.5 * k * Math.sign(s) * Math.pow(Math.abs(s), e));
  }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  const o = pos.length / 3; pos.push(0, 0.18, 0);
  for (let i = 0; i < n; i++) idx.push((prof.length - 1) * n + i, o, (prof.length - 1) * n + (i + 1) % n);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return (bowlG = g);
}
function pillow() {
  if (pillowG) return pillowG;
  const n = 8, pos = [], idx = [];
  for (const side of [1, -1]) {
    const o = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, t = Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.55) * Math.pow(1 - Math.pow(Math.abs(v), 2.6), 0.55);
      pos.push(0.5 * u * (1 - 0.07 * (1 - v * v)), side * 0.5 * t, 0.5 * v * (1 - 0.07 * (1 - u * u)));
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = o + i * (n + 1) + j, b = a + n + 1; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return (pillowG = g);
}
// a cover lying over a bed: W wide and from z0 to z1 on top, falling `side` down each long edge and `foot` down the far
// end, rounding over the edges, with soft creases running across it and a little fullness in the middle
function cover(W, z0, z1, side, foot, seed, amp, puff, strip) {   // strip: only a band of it across the bed, lifted a little: a throw lying on it
  const r = rnd(seed), waves = [0, 1, 2, 3, 4].map(() => [r() * 6.283, 5 + r() * 10, r() * 6.283, 0.4 + r() * 0.6]);
  const qa = strip ? strip.from : z0, up = strip ? strip.lift : 0, Lx = W + 2 * (strip ? strip.side : side), Lz = (strip ? strip.to : z1 + foot) - qa, nu = Math.max(8, Math.round(Lx / 0.085)), nv = Math.max(5, Math.round(Lz / 0.1)), pos = [], idx = [];
  const ease = (d) => 0.03 * (1 - Math.exp(-d / 0.03));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const a = -Lx / 2 + (Lx * i) / nu, q = qa + (Lz * j) / nv, sg = Math.sign(a), overX = Math.max(0, Math.abs(a) - W / 2), overZ = Math.max(0, q - z1);
    let w = 0;
    for (const [th, f, ph, k] of waves) w += k * Math.sin((a * Math.cos(th) + q * Math.sin(th)) * f + ph);
    w *= amp / 2;
    const kx = Math.min(1, overX / 0.03), kz = Math.min(1, overZ / 0.03), flat = Math.max(0, 1 - kx - kz), full = puff * (1 - Math.pow(Math.min(1, Math.abs(a) / (W / 2)), 4)) * Math.sin(Math.PI * Math.min(1, Math.max(0, (q - z0) / (z1 - z0))) * 0.94 + 0.09);
    pos.push(sg * (Math.min(Math.abs(a), W / 2) + ease(overX) + w * kx * sg + up * kx), (w + full) * flat + up * flat - (overX - ease(overX)) - (overZ - ease(overZ)), Math.min(q, z1) + ease(overZ) + (w + up) * kz);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// the spots round a sofa where a plant might stand, nearest first
const NEAR = [];
for (let i = -36; i <= 36; i++) for (let j = -36; j <= 36; j++) if (Math.hypot(i, j) <= 36) NEAR.push([i * 0.1, j * 0.1]);
NEAR.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
const cones = new Map();
const cone = (top, bottom) => { const k = top + "," + bottom; if (!cones.has(k)) { const g = new THREE.CylinderGeometry(top, bottom, 1, 24); g.userData.round = true; cones.set(k, g); } return cones.get(k); };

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
  // wall tiles stood upright in straight rows, each a little different from the next: the terracotta finger tile of the
  // kitchens (60 x 240 mm) and the larger terracotta tile of the showers
  const tiles = (seed, metres, lum, hue = 17, sat = 34, grout = "#d9cbbb", cols = 8, rows = 2) => drawn(256, metres, (g, n) => {
    const r = rnd(seed), tw = n / cols, th = n / rows;
    g.fillStyle = grout; g.fillRect(0, 0, n, n);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const k = r();
      g.fillStyle = `hsl(${hue + k * 4},${sat + r() * 6}%,${lum + k * (lum > 70 ? 6 : 12)}%)`; g.fillRect(i * tw + 1, j * th + 1, tw - 2, th - 2);
      const gr = g.createLinearGradient(i * tw, 0, (i + 1) * tw, 0);
      gr.addColorStop(0, "rgba(255,238,222,.18)"); gr.addColorStop(0.5, "rgba(255,238,222,0)"); gr.addColorStop(1, "rgba(60,24,10,.14)");
      g.fillStyle = gr; g.fillRect(i * tw + 1, j * th + 1, tw - 2, th - 2);
    }
  });
  const tile = tiles(41, 0.48, 48), shower = tiles(53, 0.6, 44);
  // the "Organic" one-bedroom: cream finger tiles behind the kitchen top, small caramel squares (10 x 10 cm) in the shower
  const sarti = tiles(67, 0.48, 84, 40, 22, "#cfc4b2"), caramel = tiles(71, 0.4, 44, 24, 42, "#8a6a52", 4, 4);
  // the shower wall of the studios: a beige tile with fine upright ribs
  const ribbed = drawn(256, 0.6, (g, n) => {
    g.fillStyle = "#efe9df"; g.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 8) { g.fillStyle = "rgba(90,74,58,.24)"; g.fillRect(x, 0, 2.5, n); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x + 4, 0, 2, n); }
    g.fillStyle = "rgba(90,74,58,.32)"; g.fillRect(0, 0, n, 2); g.fillRect(0, 0, 2, n); g.fillRect(n / 2, 0, 2, n);
  });
  // the larch screen behind the living-room TV: rows of slanted slats between rails, open to a darker back
  const lattice = drawn(512, 0.72, (g, n) => {
    const rows = 3, rh = n / rows, per = n / 8;
    g.fillStyle = "#6b5131"; g.fillRect(0, 0, n, n);
    for (let j = 0; j < rows; j++) {
      const y0 = j * rh + 8, y1 = (j + 1) * rh - 8;
      for (let i = -1; i < 9; i++) for (const up of [0, 1]) {
        const xa = i * per + (up ? per / 2 : 0);
        g.strokeStyle = up ? "#ead29d" : "#d3b57a"; g.lineWidth = 9;
        g.beginPath(); g.moveTo(xa, up ? y0 : y1); g.lineTo(xa + per / 2, up ? y1 : y0); g.stroke();
      }
    }
    g.fillStyle = "#dfc48c"; for (let j = 0; j <= rows; j++) g.fillRect(0, j * rh - 8, n, 16);
  });
  // the slatted front of the studios' wardrobe: narrow upright battens with a shadow between each
  const slats = drawn(256, 0.24, (g, n) => {
    const w = n / 6;
    for (let i = 0; i < 6; i++) { const gr = g.createLinearGradient(i * w, 0, (i + 1) * w, 0); gr.addColorStop(0, "#f4f4f4"); gr.addColorStop(0.6, "#c4c4c4"); gr.addColorStop(0.68, "#262626"); gr.addColorStop(1, "#262626"); g.fillStyle = gr; g.fillRect(i * w, 0, w + 1, n); }
  });
  // black marble with white veins: the top of the round dining table
  const nero = drawn(512, 1.6, (g, n) => {
    const r = rnd(31);
    g.fillStyle = "#1c1c1f"; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 16; i++) {
      const pts = [[r() * n, r() * n]]; let a = r() * 6.28;
      for (let k = 0; k < 16; k++) { a += (r() - 0.5) * 1.1; const q = pts[pts.length - 1]; pts.push([q[0] + Math.cos(a) * 24, q[1] + Math.sin(a) * 24]); }
      g.strokeStyle = `rgba(236,232,224,${0.18 + r() * 0.5})`; g.lineWidth = 0.5 + r() * 1.8;
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q[0] + ox, q[1] + oy) : g.moveTo(q[0] + ox, q[1] + oy))); g.stroke(); }
    }
  });
  // a looped, nubby cloth
  const boucle = drawn(256, 0.4, (g, n) => {
    const r = rnd(77);
    g.fillStyle = "#f1ece4"; g.fillRect(0, 0, n, n);
    g.lineWidth = 1.1;
    for (let i = 0; i < 2600; i++) { const x = r() * n, y = r() * n, a = r() * 6.28; g.strokeStyle = i % 2 ? `rgba(70,55,40,${0.1 + r() * 0.14})` : `rgba(255,255,255,${0.3 + r() * 0.4})`; g.beginPath(); g.arc(x, y, 2 + r() * 2.5, a, a + 3.6); g.stroke(); }
  });
  // a printed cloth for one seat and for the lounge chair: short dashes in the building's colours. The pattern is this site's own.
  const dash = drawn(256, 0.5, (g, n) => {
    const r = rnd(19), inks = ["#b9694a", "#c9903d", "#6f7f52", "#8a4a30"];
    g.fillStyle = "#f0e2c4"; g.fillRect(0, 0, n, n);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      g.fillStyle = inks[Math.floor(r() * 4)]; g.save(); g.translate((i + (j % 2 ? 0.5 : 0)) * 32 + 4, j * 32 + 12); g.rotate(-0.5); g.fillRect(0, 0, 13, 5); g.fillRect(3, 8, 13, 5); g.restore();
    }
  });
  // a hanging cloth: the light and shade of its folds
  const folds = drawn(256, 0.42, (g, n) => {
    const r = rnd(9), w = n / 6;
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 6; i++) { const gr = g.createLinearGradient(i * w, 0, (i + 1) * w, 0), d = 0.2 + r() * 0.16; gr.addColorStop(0, `rgba(60,45,30,${d})`); gr.addColorStop(0.35, "rgba(60,45,30,0)"); gr.addColorStop(0.7, "rgba(60,45,30,0)"); gr.addColorStop(1, `rgba(60,45,30,${d})`); g.fillStyle = gr; g.fillRect(i * w, 0, w + 1, n); }
  });
  // decorative paint: an even colour with soft lighter and darker clouds in it
  const cloud = drawn(256, 1.8, (g, n) => {
    const r = rnd(67);
    g.fillStyle = "#f3f0ea"; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 70; i++) {
      const x = r() * n, y = r() * n, rad = 26 + r() * 70, a = 0.015 + r() * 0.03, ink = i % 2 ? "255,255,255" : "104,94,84";
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, `rgba(${ink},${a})`); gr.addColorStop(1, `rgba(${ink},0)`); g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); }
    }
  });
  // a leaf: deep green, paler along the midrib and the veins that leave it
  const leaf = drawn(128, 0, (g, n) => {
    const gr = g.createLinearGradient(0, 0, n, 0);
    gr.addColorStop(0, "#507542"); gr.addColorStop(0.5, "#3e6135"); gr.addColorStop(1, "#507542");
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
    const r = rnd(29);
    for (let i = 0; i < 60; i++) { g.fillStyle = r() < 0.5 ? "rgba(24,48,22,0.07)" : "rgba(120,150,80,0.07)"; g.beginPath(); g.arc(r() * n, r() * n, n * (0.04 + r() * 0.08), 0, 6.3); g.fill(); }
    g.strokeStyle = "rgba(150,180,110,0.45)"; g.lineWidth = n * 0.008;
    for (let y = n * 0.08; y < n * 1.1; y += n * 0.075) for (const k of [-1, 1]) { g.beginPath(); g.moveTo(n / 2, y); g.quadraticCurveTo(n / 2 + k * n * 0.25, y - n * 0.03, n / 2 + k * n * 0.5, y - n * 0.11); g.stroke(); }
    g.strokeStyle = "rgba(176,200,128,0.9)"; g.lineWidth = n * 0.028; g.beginPath(); g.moveTo(n / 2, 0); g.lineTo(n / 2, n); g.stroke();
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
  return (TEX = { grain, fabric, stone, tile, shower, sarti, caramel, ribbed, lattice, slats, nero, boucle, dash, folds, cloud, leaf, arts, ...showTextures(drawn, rnd) });
}

// The painted walls: pure white (RAL 9010) in the one- to three-bedroom homes, a light textured grey-beige in the studios.
export const WALL = { white: "#f6ecdd", studio: "#d3cbc1", bath: "#cdc6b9" };
const inside = (poly, x, z) => {
  let k = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; }
  return k;
};
// is this spot in a studio? The studios take the Industrial schedule, every other home the Minimalistic one.
export const inStudio = (L, x, z) => L.units.some((u) => u.type === "studio" && inside(u.poly, x, z));

// The bathrooms of a floor. The plans mark no rooms, so a bathroom is taken to be the floor that can be reached from a
// toilet the architect drew without passing a wall, a doorway or the glass wall. Where the reading of the plan left a
// room open (an opening with no door drawn), the room is found again by not letting the search through any gap narrower
// than a doorway. Kept as a grid of 5 cm cells; `runs` are its rows and `rooms` the cells of each bathroom.
export function wetRooms(L) {
  if (L.wet) return L.wet;
  const C = 0.05, xs = L.edge.map((p) => p[0]), zs = L.edge.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs);
  const nx = Math.ceil((Math.max(...xs) - x0) / C), nz = Math.ceil((Math.max(...zs) - z0) / C), grid = new Uint8Array(nx * nz);   // 1 wall, doorway or glass, 2 bathroom
  const block = (a, b, c, d) => {
    const i0 = Math.max(0, Math.floor((Math.min(a, c) - x0) / C)), i1 = Math.min(nx, Math.ceil((Math.max(a, c) - x0) / C)), j0 = Math.max(0, Math.floor((Math.min(b, d) - z0) / C)), j1 = Math.min(nz, Math.ceil((Math.max(b, d) - z0) / C));
    for (let j = j0; j < j1; j++) grid.fill(1, j * nx + i0, j * nx + i1);
  };
  const cell = (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
  for (const [a, b, c, d] of L.walls) block(a, b, c, d);
  for (const [a, b, c, d] of L.doors) block(a, b, c, d);
  (L.glass || []).forEach((p, i) => {
    const q = L.glass[(i + 1) % L.glass.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (C / 2)));
    for (let k = 0; k <= n; k++) { const c = cell(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n); if (c >= 0) grid[c] = 1; }
  });
  const LIMIT = 14 / (C * C);   // a room larger than 14 m² is not a bathroom: the way out of it was not found, so it is left alone
  const near4 = (k) => { const i = k % nx; return [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]; };
  const near8 = (k) => { const i = k % nx, l = i > 0, r = i < nx - 1; return [l ? k - 1 : -1, r ? k + 1 : -1, k - nx, k + nx, l ? k - nx - 1 : -1, r ? k - nx + 1 : -1, l ? k + nx - 1 : -1, r ? k + nx + 1 : -1]; };
  const ok = (n) => n >= 0 && n < grid.length;
  // every cell within `steps` cells of a wall, measured the way a square brush would paint it
  const tights = {};
  const tight = (steps) => {
    if (tights[steps]) return tights[steps];
    const t = new Uint8Array(grid.length);
    let edge = [];
    for (let k = 0; k < grid.length; k++) if (grid[k] === 1) { t[k] = 1; edge.push(k); }
    for (let s = 0; s < steps; s++) { const next = []; for (const k of edge) for (const n of near8(k)) if (ok(n) && !t[n]) { t[n] = 1; next.push(n); } edge = next; }
    return (tights[steps] = t);
  };
  const rooms = [], seen = new Uint8Array(grid.length);
  for (const [kind, x, z] of L.pieces) {
    if (kind !== "toilet") continue;
    const s = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].map(([ox, oz]) => cell(x + ox, z + oz)).find((k) => k >= 0 && grid[k] !== 1);   // the toilet itself, or the floor just beside it
    if (s === undefined || grid[s] === 2) continue;
    let found = null;
    if (!grid[s]) {   // first the plain way: everything that can be reached
      const q = [s]; seen.fill(0); seen[s] = 1;
      for (let h = 0; h < q.length && q.length <= LIMIT; h++) for (const n of near4(q[h])) if (ok(n) && !grid[n] && !seen[n]) { seen[n] = 1; q.push(n); }
      if (q.length <= LIMIT) found = q;
    }
    for (const R of found ? [] : [0.42, 0.32]) {   // then with every gap narrower than a doorway closed
      const steps = Math.round(R / C), t = tight(steps);
      // the nearest floor with room to stand, reached from the toilet without leaving its room
      const near = [s]; seen.fill(0); seen[s] = 1;
      let core = -1;
      for (let h = 0, d = 0, end = 1; h < near.length && d < 30 && core < 0; h++) {
        if (h === end) { d++; end = near.length; }
        const k = near[h];
        if (!t[k]) { core = k; break; }
        for (const n of near4(k)) if (ok(n) && grid[n] !== 1 && !seen[n]) { seen[n] = 1; near.push(n); }
      }
      if (core < 0) continue;
      const q = [core]; seen.fill(0); seen[core] = 1;
      for (let h = 0; h < q.length && q.length <= LIMIT; h++) for (const n of near4(q[h])) if (ok(n) && grid[n] !== 1 && !t[n] && !seen[n]) { seen[n] = 1; q.push(n); }
      if (q.length > LIMIT) continue;
      let edge = q.slice();   // and back out to the walls
      for (let st = 0; st <= steps; st++) { const next = []; for (const k of edge) for (const n of near8(k)) if (ok(n) && grid[n] !== 1 && !seen[n]) { seen[n] = 1; next.push(n); q.push(n); } edge = next; }
      if (q.length <= LIMIT) { found = q; break; }
    }
    if (!found) continue;
    const cells = found.filter((k) => grid[k] !== 2);
    for (const k of cells) grid[k] = 2;
    rooms.push({ cells, toilet: [x, z] });
  }
  // a shower bay the search did not reach (behind a narrow gap beside a column) belongs to the bathroom next to it
  for (const [hx, hz, k] of L.showers || []) {
    const x = hx + [0, -1, 0, 1][k] * 0.35, z = hz + [1, 0, -1, 0][k] * 0.35, s = cell(x, z);
    if (s < 0 || grid[s] || !rooms.length) continue;
    const room = rooms.reduce((p, q) => (Math.hypot(q.toilet[0] - x, q.toilet[1] - z) < Math.hypot(p.toilet[0] - x, p.toilet[1] - z) ? q : p)), q = [s];
    grid[s] = 2;
    for (let h = 0; h < q.length; h++) for (const n of near4(q[h])) if (ok(n) && !grid[n] && Math.abs(x0 + (n % nx) * C - x) < 0.85 && Math.abs(z0 + Math.floor(n / nx) * C - z) < 0.85) { grid[n] = 2; q.push(n); }
    room.cells.push(...q);
  }
  const runs = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (grid[j * nx + i] === 2) { const a = i; while (i < nx && grid[j * nx + i] === 2) i++; runs.push([x0 + a * C, z0 + j * C, x0 + i * C, z0 + (j + 1) * C]); }
  return (L.wet = { grid, nx, nz, x0, z0, C, runs, rooms, has: (x, z) => grid[cell(x, z)] === 2, area: runs.reduce((s, r) => s + (r[2] - r[0]) * C, 0) });
}

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

// Which finish each material wears close to (finish.js), at true size: [finish, options]
const FINE = (() => {
  const t = {}, put = (names, ...v) => names.split(" ").forEach((n) => (t[n] = v)), true_ = { own: true };
  put("oakv larch wal xilo walnutd wpanel bedpanel walnut ashblk greywood walnuts dark oakd ebony bedframe", "veneer"); put("stone", "slab", true_); put("quartz midnight", "slab", { relief: 0.4 }); put("nero", "nero", true_);
  put("mattone", "ct01", true_); put("showerm", "ct03", true_); put("showeri", "ribbed"); put("sarti", "sarti", true_); put("caramel", "caramel", true_);
  put("plaster plasteri plastero rosew niche bath", "plaster", { relief: 0.7 }); put("concrete", "concrete");
  put("linen sand cream weave taupe copper grey umber ivory velvet blanket sage ochre linenwp mole flax linenw", "fabric"); put("rug rug2", "wool", { relief: 1.3 }); put("boucle oat knit towel", "boucle"); put("leather cognac blackl oxblood dove", "leather");
  put("steel liftd bronze brass fridge", "brushed", { relief: 0.5 });
  put("frame mblack plate", "powder"); put("pot", "earth"); put("rattan caned", "cane"); put("cloth8", "baize"); put("soil", "soil"); return t;
})();
// what already wears a picture of its own (folds, slats, stripes) keeps it, and has the cloth or the wood laid over it
const OVER = { patt: ["fabric", { tint: 0.5 }], drape: ["fabric", { tint: 0.5, relief: 0.7 }], sheer: ["fabric", { tint: 0.4, relief: 0.4 }], shade: ["fabric", { tint: 0.6, relief: 0.6 }], stripe: ["wool", { tint: 0.7 }], jetslat: ["veneer", { tint: 0.6 }], lattice: ["veneer", { tint: 0.8 }], ...Object.fromEntries(["paintw", "ipaint", "rosa", "skirt"].map((n) => [n, ["powder", { tint: 0, relief: 0.3 }]])), wardw: ["veneer", { tint: 0, relief: 1 }] };   // the wardrobes are flamed veneer painted white (WD03): only the grain shows
const WOOD = new Set(Object.keys(FINE).filter((k) => FINE[k][0] === "veneer"));
// a unit box whose uv is in metres once it is drawn w by h by d
const boardOf = (w, h, d) => { const g = box.clone(), u = g.attributes.uv; for (let i = 0; i < 24; i++) { const f = i >> 2; u.setXY(i, u.getX(i) * (f < 2 ? d : w), u.getY(i) * (f === 2 || f === 3 ? d : h)); } return g; };

// L is one typical floor (see plans.js). clipped(o) makes a material that the tower's cutting plane cuts.
// built in small steps (a generator), so a level's furniture can be made ready while the page keeps moving; fitOut does it in one go
export const fitOut = (o) => { const g = fitOutSteps(o); let r; while (!(r = g.next()).done); return r.value; };
export function* fitOutSteps({ L, clipped, WH, CUT_AT }) {
  const T = textures();
  const wood = (color, more) => ({ color, roughness: 0.55, map: T.grain, envMapIntensity: 0.35, ...more }), cloth = (color) => ({ color, roughness: 1, map: T.fabric }), two = { side: THREE.DoubleSide }, relief = (bumpMap, bumpScale) => ({ bumpMap, bumpScale });
  const M = {
    // the designer's schedule: veneers, painted joinery, tops, tiles and paints. Each colour is read off the schedule's own sample.
    oakv: wood("#b79d78", two),      // oak veneer, flamed: kitchens, living-room units, consoles (Minimalistic); the vanity (Industrial)
    larch: wood("#dcbf86", two),     // larch: the panel behind the TV (Minimalistic)
    wal: wood("#6b5342"),            // striped walnut veneer: the vanity (Minimalistic)
    xilo: wood("#3a3231", two),      // black flamed veneer: console and night table (Industrial)
    paintw: { color: "#f4efe5", roughness: 0.6, ...two }, wardw: { color: "#f4efe5", roughness: 0.6, ...two },   // joinery, doors and frames painted pure white, RAL 9010
    jet: { color: "#1f2022", roughness: 0.5, ...two },      // wardrobe painted jet black, RAL 9005 (Industrial)
    ipaint: { color: "#c5b49f", roughness: 0.6, ...two },   // kitchen fronts in the beige paint of the Industrial schedule
    stone: { color: "#fbfaf7", roughness: 0.22, envMapIntensity: 0.6, map: T.stone },   // white veined porcelain slab: kitchen and vanity tops
    quartz: { color: "#f8f5f0", roughness: 0.15, envMapIntensity: 0.6 },                 // white polished quartz: kitchen top (Industrial)
    nero: { color: "#ffffff", roughness: 0.16, envMapIntensity: 0.8, map: T.nero },      // black marble with white veins: the round dining table (Minimalistic)
    mattone: { color: "#ffffff", roughness: 0.7, map: T.tile, ...relief(T.tile, 1) },    // terracotta finger tiles: kitchen wall (Minimalistic)
    showerm: { color: "#ffffff", roughness: 0.55, map: T.shower, ...relief(T.shower, 1) },   // terracotta tiles: shower walls (Minimalistic)
    showeri: { color: "#cdbfa9", roughness: 0.7, map: T.ribbed, ...relief(T.ribbed, 1.5) },  // ribbed beige tiles: shower walls (Industrial)
    // the "Organic" scheme of the one-bedroom show home (the designer's pictures and schedule of March 2026, and the show home as built)
    rosa: { color: "#c69086", roughness: 0.6, ...two },                                   // kitchen fronts painted a dusty terracotta rose
    midnight: { color: "#35373b", roughness: 0.5, envMapIntensity: 0.4 },                 // near-black quartz top with a concrete finish
    sarti: { color: "#ffffff", roughness: 0.3, envMapIntensity: 0.5, map: T.sarti, ...relief(T.sarti, 1) },       // cream finger tiles, 6 x 24 cm: kitchen wall
    caramel: { color: "#ffffff", roughness: 0.25, envMapIntensity: 0.6, map: T.caramel, ...relief(T.caramel, 1) }, // caramel tiles, 10 x 10 cm: shower walls
    walnutd: wood("#4f392d", two),                                                        // dark walnut veneer: doors, frames, wardrobe, console
    plastero: { color: "#ddd6cc", roughness: 0.95, map: T.cloud },                        // the soft mottled plaster paint of the walls
    rosew: { color: "#cba29b", roughness: 0.95, map: T.cloud },                           // the rose wall covering behind the bed
    linenwp: cloth("#aaa59c"),                                                            // the grey woven wall covering behind the TV
    sage: cloth("#84917c"), ochre: cloth("#b89a52"), terra: { color: "#b4705c", roughness: 0.62, envMapIntensity: 0.3 },   // green upholstery, mustard throw, the matt terra rosa basin
    rattan: { color: "#c9a271", roughness: 1, map: T.fabric, ...relief(T.fabric, 3), emissive: "#7a5326", emissiveIntensity: 0.45, ...two },      // the woven shade over the bed
    wpanel: { color: "#8a6648", roughness: 0.5, map: T.grain, envMapIntensity: 0.35 }, liftd: { color: "#a98867", roughness: 0.36, metalness: 0.85, envMapIntensity: 0.9, side: THREE.DoubleSide },   // and the brushed bronze of its lift doors    // walnut wall panels of the lift lobbies (the designer's lobby picture)
    lattice: { color: "#ffffff", roughness: 0.6, map: T.lattice, ...relief(T.lattice, 2.5), ...two },   // the larch screen behind the TV (Minimalistic)
    niche: { color: "#c98d63", roughness: 0.95, map: T.cloud },                          // the coloured recess behind a bedroom TV (Minimalistic)
    oakd: { color: "#6c5839", roughness: 0.85 },                                         // the shadow inside a round door pull
    jetslat: { color: "#35363b", roughness: 0.55, map: T.slats, ...relief(T.slats, 2.5), ...two },   // black slatted wardrobe front (Industrial)
    frosted: { color: "#edf1f0", roughness: 0.85, transparent: true, opacity: 0.86 },
    bedpanel: wood("#cdb999"), screen: { color: "#dfe8e8", roughness: 0.05, metalness: 0.2, envMapIntensity: 1, transparent: true, opacity: 0.2, depthWrite: false, ...two },   // the panel behind the bed; clear glass
    bath: { color: WALL.bath, roughness: 0.95, map: T.cloud },                            // bathroom walls: textured beige decorative paint
    plaster: { color: WALL.white, roughness: 0.95 }, plasteri: { color: WALL.studio, roughness: 0.95, map: T.cloud },
    skirt: { color: "#f4efe5", roughness: 0.6 },                                         // skirting painted as the walls, RAL 9010
    mblack: { color: "#1b1b1d", roughness: 0.5, metalness: 0.35, envMapIntensity: 0.5 }, // taps, sinks, flush plates and handles: matt black
    // loose furniture, in the colour and material of the piece scheduled for the room
    walnut: wood("#7a5540"), ashblk: wood("#352f2c"), greywood: wood("#5c5651"), dark: { color: "#35271f", roughness: 0.7 },
    linen: cloth("#f8f1e6"), linenw: cloth("#ffffff"), white: { color: "#ffffff", roughness: 0.95 }, sand: cloth("#e0cdb2"), cream: cloth("#e9dfd0"), weave: cloth("#c2af95"), taupe: cloth("#94806b"), copper: { color: "#c27050", roughness: 0.95, map: T.fabric },
    grey: cloth("#dedcd7"), umber: cloth("#5e4c46"), ivory: cloth("#ece8df"), dove: { color: "#a69d93", roughness: 0.6 }, leather: { color: "#74432a", roughness: 0.5, envMapIntensity: 0.4 }, cognac: { color: "#a9603a", roughness: 0.55 },
    rug: cloth("#d9ccb8"), rug2: cloth("#a48d75"), pot: { color: "#b9694a", roughness: 0.8 },
    bedframe: { color: "#7d4534", roughness: 0.6 }, blackl: { color: "#1c1b1c", roughness: 0.55 }, velvet: { color: "#b9ab99", roughness: 1, map: T.cloud }, blanket: cloth("#c9a58b"),
    boucle: { color: "#ebe1d1", roughness: 1, map: T.boucle, ...relief(T.boucle, 1.5) }, patt: { color: "#ffffff", roughness: 1, map: T.dash }, blush: { color: "#d9a892", roughness: 0.5 },
    shade: { color: "#f6ecdc", emissive: "#ffd9a0", emissiveIntensity: 0.7, roughness: 1 },
    // curtains: the beige drape and the white sheer of the schedule
    drape: { color: "#b8a68e", roughness: 1, map: T.folds, ...relief(T.folds, 2.5), ...two }, sheer: { color: "#f4f0e8", roughness: 1, map: T.folds, transparent: true, opacity: 0.6, depthWrite: false, ...two },
    // this site's own
    slate: { color: "#4a433d", roughness: 0.45 }, leaf: { color: "#b4c2ab", roughness: 0.36, envMapIntensity: 0.5, map: T.leaf, own: true, ...two }, leaf2: { color: "#ffffff", roughness: 0.4, envMapIntensity: 0.45, map: T.leaf, own: true, ...two },
    plate: { color: "#e6e1d7", roughness: 0.35 }, pages: { color: "#f3eee2", roughness: 0.9 }, towel: { color: "#f1eadf", roughness: 1, map: T.boucle, ...relief(T.boucle, 1) }, amber: { color: "#6a4526", roughness: 0.18, envMapIntensity: 0.7 },
    fruit: { color: "#c9a646", roughness: 0.6 }, fruit2: { color: "#8f9a4c", roughness: 0.55 },
    stem: { color: "#56482c", roughness: 0.8 }, bud: { color: "#8a3f2e", roughness: 0.45 }, soil: { color: "#2b2019", roughness: 1 },
    steel: { color: "#c3c6c9", roughness: 0.32, metalness: 0.9, envMapIntensity: 0.9, side: THREE.DoubleSide }, black: { color: "#141518", roughness: 0.22, metalness: 0.4, envMapIntensity: 0.8 },
    ceramic: { color: "#fbfaf6", roughness: 0.12, envMapIntensity: 0.6 },
    mirror: { color: "#dde6e9", roughness: 0.02, metalness: 1, envMapIntensity: 1.25 }, bowl: { color: "#cfccc6", roughness: 0.15, envMapIntensity: 0.6 },
    brass: { color: "#a9703f", roughness: 0.34, metalness: 0.75, envMapIntensity: 0.8 }, glow: { color: "#fff1d6", emissive: "#ffd9a0", emissiveIntensity: 1.5, roughness: 1 },
    frame: { color: "#3b2c22", roughness: 0.5, metalness: 0.3 }, bronze: { color: "#6e5140", roughness: 0.38, metalness: 0.7, envMapIntensity: 0.8, side: THREE.DoubleSide },
    cloth8: { color: "#3f6b52", roughness: 1, map: T.fabric }, spa: { color: "#7db4bb", roughness: 0.06, envMapIntensity: 1 },   // the cloth of the billiard table; the water of the spa pool
    light: { color: "#ffffff", emissive: "#fff4e0", emissiveIntensity: 1.8, roughness: 1 }, cap: { color: "#4a2a16", roughness: 1 },
    ...showMaterials({ wood, cloth, two, relief, T }),
  };
  for (const n in M) M[n].name = "home:" + n;   // so that every surface can be found by name
  const close = (key, m) => (OVER[key] ? boxed(m, OVER[key][0], { near: 3.2, far: 26, ...OVER[key][1] }) : FINE[key] ? fine(m, FINE[key][0], { near: 3.2, far: 26, ...FINE[key][1] }) : m);
  // Which finish each part of a piece takes in the two schemes. A part not named here is the same in both.
  const MIN = {
    kfront: "oakv", kwall: "oakv", ktop: "stone", ksplash: "mattone", ward: "wardw", wardo: "oakv", tvpanel: "lattice", console: "oakv", ctop: "oakv", joinery: "oakv", vfront: "wal", vtop: "stone",
    door: "paintw", dframe: "paintw", handle: "mblack", basin: "ceramic", wallp: "plaster", wallb: "bath", showerw: "showerm",
    bedbase: "bedframe", bedleg: "dark", bedhead: "velvet", duvet: "linen", throw: "copper", cush: "sand", sofa: "boucle", seat: "patt", arm: "patt", chair: "dove", cleg: "greywood", ttop: "ashblk", tleg: "ashblk", rtop: "nero", rbase: "walnut",
    ltable: "pot", ctable: "walnut", night: "walnut", lampb: "blush", pend: "pot", plate: "mblack", rocker: "black", bench: "velvet",   // switch and socket plates are matt black in the schedule
  };
  const IND = {
    ...MIN, kfront: "ipaint", kwall: "ipaint", ktop: "quartz", ksplash: "steel", ward: "jetslat", wardo: "jetslat", console: "xilo", ctop: "quartz", joinery: "xilo", vfront: "oakv", wallp: "plasteri", showerw: "showeri",
    bedbase: "ashblk", bedhead: "blackl", throw: "umber", cush: "grey", sofa: "leather", seat: "leather", arm: "leather", chair: "cognac", cleg: "oakv", ttop: "stone", tleg: "oakv", rtop: "stone", rbase: "oakv", ltable: "dark", night: "xilo", lampb: "black", pend: "brass", rug: "ivory", rug2: "ivory", plate: "mblack", rocker: "black", bench: "leather",
  };
  // The one-bedroom homes take the "Organic" scheme of the one-bedroom show home.
  const ORG = {
    ...MIN, kfront: "rosa", kwall: "rosa", ktop: "midnight", ksplash: "sarti", ward: "walnutd", wardo: "walnutd", tvpanel: "linenwp", console: "walnutd", ctop: "walnutd", joinery: "walnutd", vfront: "walnuts", vtop: "midnight",
    door: "walnutd", dframe: "walnutd", basin: "rasp", wallp: "plastero", showerw: "caramel",
    bedbase: "oakv", bedleg: "oakv", bedhead: "sage", throw: "ochre", cush: "ochre", seat: "sand", arm: "sage", rbase: "walnutd", chair: "oakv", cleg: "oakv", ltable: "wal", ctable: "wal", night: "wal", lampb: "sand", pend: "blush", bench: "sage",
  };
  const SCHEME = { min: MIN, ind: IND, org: ORG };
  const boxOf = new Map(L.units.map((u) => [u, u.poly.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9])]));
  const lookAt = (x, z) => { for (const u of L.units) { const q = boxOf.get(u); if (x >= q[0] && x <= q[2] && z >= q[1] && z <= q[3] && inside(u.poly, x, z)) return u.type === "studio" ? IND : /^(1br|duplex|penthouse)$/.test(u.type) ? ORG : MIN; } return MIN; };   // as each sheet names the finishes of its homes
  const typeAt = (x, z) => L.units.find((u) => inside(u.poly, x, z))?.type;
  let look = MIN;
  M.tvpic = tvLook();
  T.arts.forEach((map, i) => (M["art" + i] = { color: "#ffffff", roughness: 0.85, map, own: true }));
  const group = new THREE.Group();

  // ---- collecting geometry: everything of one material becomes one mesh ----
  const bins = {}, base = new THREE.Matrix4();
  const stuck = new Decals(), stick = (name, x, y, z, o = {}) => { const e = base.elements, th = Math.atan2(e[8], e[0]); _v.set(x, y, z).applyMatrix4(base); stuck.add(name, _v.x, _v.y, _v.z, { ...o, ...(o.way === undefined ? { rot: (o.rot || 0) + th } : { way: o.way + th }) }); };
  const at = (x, z, th = 0) => base.makeRotationY(th).setPosition(x, 0, z);
  const put = (key, geo, x, y, z, sx, sy, sz, ry = 0, rx = 0) => {
    key = look[key] || key;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0, "YXZ")), _s.set(sx, sy, sz)).premultiply(base);
    _n.getNormalMatrix(_m);
    const b = bins[key] || (bins[key] = { pos: [], nor: [], uv: [], idx: [] }), P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, F = geo.userData.face || N, o = b.pos.length / 3, I = geo.index;
    const own = M[key].own, round = geo.userData.round, girth = round ? Math.PI * (sx + sz) : 0;
    // wood: boards stand up, but the grain of a long rail, a shelf or a table top runs along it
    let lx = 0, lz = 0; if (WOOD.has(key) && !round) { if (!geo.boundingBox) geo.computeBoundingBox(); const B = geo.boundingBox, w = (B.max.x - B.min.x) * sx, h = (B.max.y - B.min.y) * sy, d = (B.max.z - B.min.z) * sz, e = _m.elements, k = w > d ? 0 : 8, far = Math.max(w, d), mid = Math.max(Math.min(w, d), h); if (far > mid * 1.15 && (h < 0.08 || mid < 0.22)) { lx = Math.abs(e[k]); lz = Math.abs(e[k + 2]); } }
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); b.pos.push(_v.x, _v.y, _v.z);
      const X = _v.x, Y = _v.y, Z = _v.z;
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); b.nor.push(_v.x, _v.y, _v.z);
      if (own) { b.uv.push(U.getX(i), U.getY(i)); continue; }
      _v.fromBufferAttribute(F, i).applyMatrix3(_n).normalize();
      const ax = Math.abs(_v.x), ay = Math.abs(_v.y), az = Math.abs(_v.z);
      if (ay >= ax && ay >= az) { if (lx > lz) b.uv.push(Z, X); else b.uv.push(X, Z); } else if (round) b.uv.push(U.getX(i) * girth, Y); else if (ax > az) { if (lz > lx) b.uv.push(Y, Z); else b.uv.push(Z, Y); } else if (lx > lz) b.uv.push(Y, X); else b.uv.push(X, Y);
    }
    for (let i = 0; i < I.count; i++) b.idx.push(o + I.getX(i));
  };
  // y is always the underside of the part. A tall box also gets a dark plate where a plan cuts it, so it reads as solid from above.
  const b = (key, x, y, z, w, h, d, ry = 0) => {
    put(key, box, x, y + h / 2, z, w, h, d, ry);
    if (y < CUT_AT - 0.05 && y + h > CUT_AT + 0.05 && Math.min(w, d) > 0.2) put("cap", box, x, CUT_AT - 0.012, z, w - 0.004, 0.004, d - 0.004, ry);
  };
  // the picture on a TV sw wide whose underside is at y and its front at z, inside a thin black edge
  const onTV = (y, z, sw) => put("tvpic", pane, 0, y + sw * 0.28125, z + 0.003, sw - 0.024, sw * 0.5625 - 0.024, 1);
  const s = (key, x, y, z, w, h, d, r = 0.04, ry = 0, rx = 0) => put(key, soft(w, h, d, r), x, y + h / 2, z, 1, 1, 1, ry, rx);
  const c = (key, x, y, z, r, h, rz = r) => put(key, Math.max(r, rz) >= 0.1 ? round32 : Math.max(r, rz) < 0.02 ? lamp : cyl, x, y + h / 2, z, r, h, rz);   // the wider a round thing, the more sides it is turned with
  // for these three, y is the middle of the part: a round plate standing against a wall, an upright plate with rounded corners, and a bar lying flat along x
  const disc = (key, x, y, z, r, t = 0.008) => put(key, r >= 0.2 ? round64 : r >= 0.1 ? round32 : cyl, x, y, z, r, t, r, 0, Math.PI / 2);
  const rrect = (key, x, y, z, w, h, r, t) => {
    put(key, box, x, y, z, w - 2 * r, h, t);
    for (const k of [-1, 1]) { put(key, box, x + k * (w / 2 - r / 2), y, z, r, h - 2 * r, t); for (const j of [-1, 1]) put(key, cyl, x + k * (w / 2 - r), y + j * (h / 2 - r), z, r, t, r, 0, Math.PI / 2); }
  };
  let blobGeo = null;   // an uneven, pebble-like outline, one unit in half-width and half-height
  const blob = () => blobGeo || (blobGeo = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 56 }, (_, i) => {
    const a = (i / 56) * Math.PI * 2, r = 0.88 + 0.07 * Math.cos(2 * a - 0.9) + 0.06 * Math.cos(3 * a + 0.6);
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  }))));
  const rod = (key, x, y, z, r, len) => put(key, r < 0.02 ? lamp : cyl, x, y, z, r, len, r, Math.PI / 2, Math.PI / 2);

  // the walls by the half-metre square they stand in: asked tens of thousands of times
  const byCell = new Map(); for (const q of L.walls) for (let i = Math.floor(q[0] * 2); i <= Math.floor(q[2] * 2); i++) for (let j = Math.floor(q[1] * 2); j <= Math.floor(q[3] * 2); j++) { const k = i * 1000 + j; byCell.has(k) ? byCell.get(k).push(q) : byCell.set(k, [q]); }
  const inWall = (x, z) => { const at = byCell.get(Math.floor(x * 2) * 1000 + Math.floor(z * 2)); if (at) for (const q of at) if (x > q[0] && x < q[2] && z > q[1] && z < q[3]) return true; return false; };
  const solids = [], showers = [], lights = [], plants = [];   // what a visitor cannot walk through; where the showers were stood

  // ---- what is added to make a room feel lived in. None of it is on the plans. ----
  const world = (lx, lz) => { _v.set(lx, 0, lz).applyMatrix4(base); return [_v.x, _v.z]; };
  const taken = L.pieces.map(([, x, z, w, d]) => [x - w / 2 - 0.06, z - d / 2 - 0.06, x + w / 2 + 0.06, z + d / 2 + 0.06]);
  const doorways = L.doors.map(([x0, z0, x1, z1]) => [Math.min(x0, x1) - 0.6, Math.min(z0, z1) - 0.6, Math.max(x0, x1) + 0.6, Math.max(z0, z1) + 0.6]);
  const within = (rects, x, z) => rects.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  // a stretch of floor beside the piece being built, in the piece's own measure (x across it, z out from its back): where
  // it lies on the floor, whether it is free of walls, doorways and other furniture, and the same stretch taken
  const spot = (lx0, lz0, lx1, lz1) => { const [ax, az] = world(lx0, lz0), [bx, bz] = world(lx1, lz1); return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)]; };
  const clear = (lx0, lz0, lx1, lz1) => {
    const r = spot(lx0, lz0, lx1, lz1);
    return !overlaps(L.walls, r) && !overlaps(taken, r) && !overlaps(doorways, r) && [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]].every(([x, z]) => indoors(x, z));
  };
  const claim = (lx0, lz0, lx1, lz1) => { const r = spot(lx0, lz0, lx1, lz1); taken.push([r[0] - 0.06, r[1] - 0.06, r[2] + 0.06, r[3] + 0.06]); solids.push(r); };
  const pick = (n) => { const [x, z] = world(0, 0); return Math.abs(Math.round(x * 7.3 + z * 3.1)) % n; };
  // a picture: a frame, a white mount and the picture itself, hung on the wall behind a piece
  const picture = (x, y, z, w, h, k) => {
    put("frame", box, x, y, z + 0.014, w, h, 0.028); put("pages", box, x, y, z + 0.016, w - 0.05, h - 0.05, 0.03);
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
  // A plant in a pot: a rubber plant, a few stems of broad glossy leaves. It stands only in a corner of the room the sofa is
  // in, between two walls and clear of furniture and of doors, so it is never in the way of someone walking through.
  const doorwide = L.doors.map(([x0, z0, x1, z1]) => [Math.min(x0, x1) - 1, Math.min(z0, z1) - 1, Math.max(x0, x1) + 1, Math.max(z0, z1) + 1]);
  let wg = null;   // the walls marked on a grid of 5 cm squares, made the first time it is asked for, so a corner is quick to look for
  const walled = (x, z) => {
    if (!wg) {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (const [a, b2, c2, d] of L.walls) { x0 = Math.min(x0, a); z0 = Math.min(z0, b2); x1 = Math.max(x1, c2); z1 = Math.max(z1, d); }
      const nx = Math.ceil((x1 - x0) / 0.05) + 1, nz = Math.ceil((z1 - z0) / 0.05) + 1, data = new Uint8Array(nx * nz);
      for (const [a, b2, c2, d] of L.walls) for (let j = Math.max(0, Math.round((b2 - z0) / 0.05)); j < Math.min(nz, Math.round((d - z0) / 0.05)); j++) data.fill(1, j * nx + Math.max(0, Math.round((a - x0) / 0.05)), j * nx + Math.min(nx, Math.round((c2 - x0) / 0.05)));
      wg = { x0, z0, nx, nz, data };
    }
    const i = Math.floor((x - wg.x0) / 0.05), j = Math.floor((z - wg.z0) / 0.05);
    return i >= 0 && j >= 0 && i < wg.nx && j < wg.nz && wg.data[j * wg.nx + i] === 1;
  };
  const reach = (x, z, dx, dz) => { for (let d = 0.05; d <= 0.5; d += 0.05) if (walled(x + dx * d, z + dz * d)) return d; return 9; };
  const seen = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08); for (let i = 1; i < n; i++) if (walled(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; };
  const plant = () => {
    const [sx, sz] = world(0, 0);
    let spot = null;
    for (const [ox, oz] of NEAR) {
      let x = sx + ox, z = sz + oz;
      if (walled(x, z)) continue;
      const xm = reach(x, z, -1, 0), xp = reach(x, z, 1, 0), zm = reach(x, z, 0, -1), zp = reach(x, z, 0, 1);
      if (Math.min(xm, xp) > 0.5 || Math.min(zm, zp) > 0.5) continue;
      x += xm < xp ? 0.32 - xm : xp - 0.32; z += zm < zp ? 0.32 - zm : zp - 0.32;   // tucked in, the pot just clear of both walls
      if ([[0, 0], [0.27, 0], [-0.27, 0], [0, 0.27], [0, -0.27], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]].some(([px, pz], i) => (i < 5 && walled(x + px, z + pz)) || within(taken, x + px, z + pz))) continue;
      if (!indoors(x, z) || within(doorwide, x, z) || !seen(sx, sz, x, z)) continue;
      spot = [x, z];
      break;
    }
    if (!spot) return;
    const [x, z] = spot, keep = base.clone(), r = rnd(Math.abs(Math.round(x * 91 + z * 57)) + 3);
    base.identity();
    put("pot", round32, x, 0.011, z, 0.185, 0.022, 0.185); put("pot", potG, x, 0.2, z, 1, 0.36, 1);       // a saucer and a tapered clay pot
    put("pot", round32, x, 0.366, z, 0.212, 0.034, 0.212); put("soil", round32, x, 0.38, z, 0.186, 0.012, 0.186);   // its rolled rim, and the soil
    const stems = 3 + (r() < 0.4 ? 1 : 0);
    for (let i = 0; i < stems; i++) {
      const a = (i / stems) * 6.28 + r() * 1.2, h = (i ? 0.85 : 1.25) + r() * 0.4, lean = 0.1 + r() * 0.16, bx = x + Math.sin(a) * 0.06, bz = z + Math.cos(a) * 0.06;
      const at2 = (t) => [bx + Math.sin(a) * lean * h * t * t, 0.38 + h * t, bz + Math.cos(a) * lean * h * t * t];   // the stem leans out a little more as it rises
      for (let k = 0; k < 6; k++) {
        const p0 = at2(k / 6), p1 = at2((k + 1) / 6), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), rad = lerp(0.011, 0.005, k / 5);
        put("stem", twig, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2, rad, len * 1.04, rad, a, Math.acos((p1[1] - p0[1]) / len));
      }
      const n = Math.round(h * 10), turn = r() * 6.28;
      for (let k = 0; k < n; k++) {   // leaves wind up the stem: broad and level low down, smaller and more upright towards the top
        const t = 0.28 + (0.72 * (k + 0.5)) / n, [px, py, pz] = at2(t), la = turn + k * 2.4, up = (k + 0.5) / n;
        const len = lerp(0.33, 0.19, up) * (0.85 + r() * 0.3), tilt = lerp(0.12, -1.05, up * up) + (r() - 0.5) * 0.3;
        put(up > 0.72 ? "leaf2" : "leaf", blade(8, 2, r() < 0.5 ? 0.16 : 0.34), px + Math.sin(la) * 0.012, py, pz + Math.cos(la) * 0.012, len * (0.54 + r() * 0.1), len, len, la, tilt);
      }
      const [tx, ty, tz] = at2(1);
      put("bud", cone(0.12, 1), tx + Math.sin(a) * 0.012, ty + 0.04, tz + Math.cos(a) * 0.012, 0.009, 0.1, 0.009, a, 2 * lean);   // the red sheath of the next leaf
    }
    base.copy(keep);
    taken.push([x - 0.4, z - 0.4, x + 0.4, z + 0.4]); solids.push([x - 0.2, z - 0.2, x + 0.2, z + 0.2]); plants.push([x, z]);
  };
  // a lamp hanging from the ceiling: a clay bell in the homes, a slim brass tube in the studios
  const pendant = (x, z) => {
    if (look === IND) { c("dark", x, 2.0, z, 0.003, WH - 2.0); c("pend", x, 1.62, z, 0.017, 0.38); c("glow", x, 1.612, z, 0.015, 0.008); return; }
    c("dark", x, 1.92, z, 0.004, WH - 1.92); put("pend", ball, x, 1.9, z, 0.05, 0.045, 0.05); put("pend", cone(0.3, 1), x, 1.75, z, 0.16, 0.24, 0.16); c("glow", x, 1.624, z, 0.14, 0.006);
  };
  // two books lying one on the other: each a block of pages between boards, with a spine down one long side
  const books = (x, y, z, ry) => {
    const book = (key, bx, by, w, h, d, a) => {
      const sx = Math.cos(a), sz = -Math.sin(a);
      put(key, box, bx, by + 0.0015, z, w, 0.003, d, a); put(key, box, bx, by + h - 0.0015, z, w, 0.003, d, a);
      put(key, box, bx - sx * (w / 2 - 0.0015), by + h / 2, z - sz * (w / 2 - 0.0015), 0.003, h, d, a);
      put("pages", box, bx + sx * 0.002, by + h / 2, z + sz * 0.002, w - 0.008, h - 0.006, d - 0.01, a);
    };
    book("copper", x, y, 0.21, 0.03, 0.29, ry); book("linen", x + 0.01, y + 0.03, 0.18, 0.026, 0.26, ry - 0.25);
  };
  // a row of books standing on a shelf, from x0 to x1
  const SPINES = ["copper", "linen", "sand", "umber", "taupe", "grey", "blanket", "dove", "slate"];
  const row = (x0, x1, y, z, seed) => {
    const r = rnd(seed);
    for (let x = x0; x < x1 - 0.02; ) {
      const t = 0.018 + r() * 0.022, h = 0.19 + r() * 0.07, d = 0.14 + r() * 0.05;
      if (x + t > x1) break;
      put(SPINES[Math.floor(r() * SPINES.length)], box, x + t / 2, y + h / 2, z + d / 2 - 0.1, t, h, d);
      x += t + 0.001;
    }
  };
  // open shelves at each end of a wide TV wall, as the designer draws the living rooms: a cupboard below, and shelves
  // above it with a line of light under each. What stands on them is this site's own.
  const shelves = (cx, wB, z0, PH, seed) => {
    const dp = 0.3, zc = z0 + 0.04 + dp / 2, r = rnd(seed), ys = [0.62];
    while (ys[ys.length - 1] + 0.44 < PH - 0.3) ys.push(ys[ys.length - 1] + 0.44);
    b("joinery", cx, 0, z0 + 0.03, wB, PH, 0.02);
    for (const k of [-1, 1]) b("joinery", cx + k * (wB / 2 - 0.011), 0, zc, 0.022, PH, dp);
    b("dark", cx, 0, zc - 0.02, wB - 0.044, 0.08, dp - 0.06); b("console", cx, 0.08, zc - 0.004, wB - 0.044, 0.54, dp - 0.012);
    b("joinery", cx, PH - 0.022, zc, wB - 0.044, 0.022, dp);
    ys.forEach((y, i) => {
      b("joinery", cx, y, zc, wB - 0.044, 0.022, dp);
      b("glow", cx, (ys[i + 1] || PH - 0.022) - 0.006, z0 + 0.06, wB - 0.1, 0.006, 0.012);
      const top = y + 0.022, x0 = cx - wB / 2 + 0.035, x1 = cx + wB / 2 - 0.035, kind = (i + Math.floor(r() * 3)) % 3;
      if (kind === 0) row(x0, x0 + (x1 - x0) * (0.55 + r() * 0.35), top, zc, seed + i * 7);
      else if (kind === 1) { put("ceramic", cone(0.55, 1), cx - 0.07, top + 0.085, zc, 0.042, 0.17, 0.042); put("pot", ball, cx + 0.08, top + 0.05, zc + 0.02, 0.05, 0.05, 0.05); }
      else { books(cx - 0.02, top, zc, 0.08 + r() * 0.2); put("ceramic", cone(0.6, 1), cx - 0.02, top + 0.056 + 0.04, zc, 0.036, 0.08, 0.036); }
    });
  };
  // a vase with a few cut sprigs in it: thin stems fanning out, small leaves in pairs along each
  const vase = (x, y, z) => {
    put("ceramic", cone(0.03, 0.058), x, y + 0.1, z, 1, 0.2, 1); put("ceramic", round32, x, y + 0.204, z, 0.034, 0.008, 0.034);
    const [wx, wz] = world(x, z), r = rnd(Math.abs(Math.round(wx * 131 + wz * 71)) + 5);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + r() * 0.6, lean = i ? 0.2 + r() * 0.3 : 0.06, h = 0.2 + r() * 0.1, dx = Math.sin(a) * Math.sin(lean), dz = Math.cos(a) * Math.sin(lean), dy = Math.cos(lean), y0 = y + 0.19;
      put("stem", twig, x + (dx * h) / 2, y0 + (dy * h) / 2, z + (dz * h) / 2, 0.0022, h, 0.0022, a, lean);
      for (let k = 0; k < 6; k++) {
        const t = 0.3 + (0.7 * k) / 5, la = a + (k % 2 ? 1.25 : -1.25) + (r() - 0.5) * 0.5, len = lerp(0.062, 0.04, k / 5) * (0.9 + r() * 0.3);
        put(k > 3 ? "leaf2" : "leaf", blade(4, 1, 0.2), x + dx * h * t, y0 + dy * h * t, z + dz * h * t, len * 0.62, len, len, la, -0.55 - r() * 0.4);
      }
    }
  };

  // ---- furniture: each piece is built facing +z, with its back at z = -D/2, then turned into place ----
  const kettles = [];
  const make = {
    bed(W, D, extra, wall) {
      if (look === ORG) return orgBed(W, D, wall);
      const z0 = -D / 2, n = W > 1.3 ? 2 : 1, pw = Math.min(0.72, (W - 0.1) / n - 0.05), ind = look === IND;
      if (wall) {
        const zw = z0 - wall.gap;
        if (!ind && look !== ORG && wall.l + wall.r >= W) {   // the panel on the wall behind the bed, with a line of light along its top
          const span = wall.l + wall.r, mid = (wall.r - wall.l) / 2;
          put("bedpanel", box, mid, 0.63, zw + 0.011, span, 1.06, 0.022); put("bedpanel", box, mid, 1.175, zw + 0.03, span, 0.03, 0.06);
          put("glow", box, mid, 1.196, zw + 0.014, span - 0.08, 0.012, 0.022);
        }
        if (look === ORG && wall.l + wall.r >= W) put("rosew", box, (wall.r - wall.l) / 2, WH / 2, zw + 0.014, wall.l + wall.r, WH, 0.012);   // the whole wall behind the bed in rose
        picture(wall.c, ind ? 1.62 : 1.86, zw, Math.min(1.5, W * 0.72), 0.56, pick(6));
        for (const sg of [-1, 1]) if (wall[sg < 0 ? "l" : "r"] >= W / 2 + 0.36) {   // a twin socket by each side of the bed
          put("plate", box, sg * (W / 2 + 0.24), 0.72, zw + 0.022, 0.15, 0.086, 0.012);
          for (const k of [-1, 1]) put("rocker", box, sg * (W / 2 + 0.24) + k * 0.035, 0.72, zw + 0.029, 0.04, 0.04, 0.003);
        }
      }
      rug(D * 0.36, W + 1.1, D * 0.8);
      if (look === ORG && WH > 2.5) {   // a wide woven shade hung over the bed
        const py = WH - 0.72;
        c("dark", 0, py + 0.2, 0.1, 0.004, WH - py - 0.2); put("rattan", wovenShade(), 0, py + 0.08, 0.1, 1, 1, 1); put("glow", ball, 0, py + 0.08, 0.1, 0.06, 0.06, 0.06);
      }
      if (ind) {   // a low dark platform, wider than the mattress, with a dark headboard
        b("bedbase", 0, 0.07, 0.05, W + 0.14, 0.15, D + 0.02); b("dark", 0, 0, 0.05, W - 0.3, 0.07, D - 0.4);
        s("bedhead", 0, 0.2, z0 + 0.05, W + 0.14, 0.72, 0.1, 0.03);
      } else {     // a slim frame on thin legs, and a padded headboard in two halves
        b("bedbase", 0, 0.19, 0.05, W, 0.09, D - 0.08);
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) b("bedleg", kx * (W / 2 - 0.05), 0, 0.05 + kz * (D / 2 - 0.1), 0.03, 0.19, 0.03);
        for (let i = 0; i < n; i++) s("bedhead", (i - (n - 1) / 2) * (W / n), 0.26, z0 + 0.065, W / n - 0.015, 0.76, 0.13, 0.05);
      }
      const my = ind ? 0.22 : 0.28;
      s("linen", 0, my, 0.06, W - 0.04, 0.22, D - 0.14, 0.07);
      // made up as a bed is: the duvet turned back below the pillows and hanging at the sides and the foot, a throw laid
      // across it, two pillows a side with one propped on the other, and a cushion in front
      const top = my + 0.22, [bx, bz] = world(0, 0), seed = Math.abs(Math.round(bx * 97 + bz * 53)) + 11, dz = -D * 0.14;
      put("duvet", cover(W + 0.01, dz, D / 2 + 0.012, 0.25, 0.25, seed, 0.032, 0.018), 0, top + 0.034, 0, 1, 1, 1);
      s("duvet", 0, top + 0.006, dz + 0.1, W + 0.04, 0.062, 0.27, 0.03);
      put("throw", cover(W + 0.01, dz, D / 2 + 0.012, 0.25, 0.25, seed, 0.032, 0.018, { from: D * 0.2, to: D * 0.45, side: 0.36, lift: 0.026 }), 0, top + 0.034, 0, 1, 1, 1);
      for (let i = 0; i < n; i++) {
        const px = (i - (n - 1) / 2) * (pw + 0.06);
        put("linenw", pillow(), px, top + 0.215, z0 + (ind ? 0.2 : 0.23), pw, 0.15, 0.46, 0, 1.2);
        put("linenw", pillow(), px + 0.012, top + 0.125, z0 + 0.43, pw, 0.16, 0.44, 0.04, 0.5);
        put("cush", pillow(), px * 0.6, top + 0.15, z0 + 0.63, Math.min(0.46, pw * 0.7), 0.13, 0.3, i ? -0.12 : 0.1, 1.0);
      }
      // a bench across the foot, as the designer's bedrooms have, wherever the room leaves a way past it
      const bw = Math.min(1.4, W * 0.78), f0 = D / 2 + 0.08;
      if (clear(-bw / 2 - 0.05, f0, bw / 2 + 0.05, f0 + 1.17)) {
        claim(-bw / 2, f0, bw / 2, f0 + 0.4);
        s("bench", 0, 0.3, f0 + 0.2, bw, 0.13, 0.4, 0.045);
        b(ind ? "dark" : "bedleg", 0, 0.26, f0 + 0.2, bw - 0.04, 0.04, 0.36);
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) b(ind ? "dark" : "bedleg", kx * (bw / 2 - 0.05), 0, f0 + 0.2 + kz * 0.15, 0.03, 0.26, 0.03);
      }
    },
    side(W, D, extra) {
      const r = Math.min(W, D, 0.5) / 2, top = 0.478;
      if (extra === "pouf") {   // a round upholstered stool: what a small round thing standing by itself in a room is taken to be
        const pr = Math.min(W, D, 0.6) / 2;
        put("sofa", cone(1, 0.9), 0, 0.1, 0, pr, 0.2, pr); put("sofa", cone(0.88, 1), 0, 0.3, 0, pr, 0.2, pr); c("sofa", 0, 0.4, 0, pr * 0.88, 0.012);
        return;
      }
      if (look === IND) { c("night", 0, 0, 0, r * 0.6, 0.05); c("night", 0, 0.05, 0, r * 0.3, 0.35); c("night", 0, 0.4, 0, r, 0.078); }   // a small black pedestal
      else { put("night", cone(0.62, 1), 0, 0.115, 0, r, 0.23, r); put("night", cone(1, 0.62), 0, 0.345, 0, r, 0.23, r); c("night", 0, 0.46, 0, r * 1.02, 0.018); }   // a turned timber drum, waisted like an hourglass
      if (extra === "lamp") { put("lampb", ball, 0, top + 0.1, 0, 0.085, 0.1, 0.085); c("lampb", 0, top + 0.18, 0, 0.012, 0.07); put("shade", cone(0.72, 1), 0, top + 0.33, 0, 0.14, 0.18, 0.14); }
      else if (r > 0.2) books(0.02, top, 0, 0.4);
    },
    sofa(W, D, extra, wall) {
      const z0 = -D / 2, ind = look === IND, n = Math.max(1, Math.round(W / 0.85)), arm = ind ? 0.09 : 0, cw = (W - 2 * arm) / n;
      if (W >= 1.5) {
        if (wall && wall.m === 1) picture(wall.c, 1.55, z0 - wall.gap, 0.98, 0.72, pick(6));
        else if (wall) { const k = pick(6); for (let i = 0; i < wall.m; i++) picture(wall.c + (i - (wall.m - 1) / 2) * 0.66, 1.55, z0 - wall.gap, 0.54, 0.72, (k + i * 2) % 6); }
        rug(D / 2 + 0.85, W + 0.7, 2.0);
        plant();
      }
      if (ind) {   // leather cushions on a timber frame
        b("tleg", 0, 0.13, 0, W, 0.06, D); b("tleg", 0, 0.19, z0 + 0.03, W, 0.4, 0.06);
        for (const kx of [-1, 1]) { for (const kz of [-1, 1]) b("tleg", kx * (W / 2 - 0.05), 0, kz * (D / 2 - 0.05), 0.06, 0.13, 0.06); b("tleg", kx * (W / 2 - 0.03), 0.19, 0, 0.06, 0.34, D); }
        for (let i = 0; i < n; i++) { const px = (i - (n - 1) / 2) * cw; s("seat", px, 0.19, 0.04, cw - 0.02, 0.2, D - 0.1, 0.07); s("seat", px, 0.37, z0 + 0.2, cw - 0.04, 0.38, 0.2, 0.08, 0, -0.18); }
        if (n > 1) put("cush", pillow(), W / 2 - arm - 0.27, 0.6, z0 + 0.42, 0.42, 0.13, 0.4, -0.3, 1.15);
        return;
      }
      // a low, rounded sofa in a looped cream cloth, without arms
      s("sofa", 0, 0.04, 0.02, W, 0.36, D - 0.04, 0.13);
      for (let i = 0; i < n; i++) s("sofa", (i - (n - 1) / 2) * cw, 0.3, z0 + 0.19, cw - 0.02, 0.5, 0.36, 0.17);
      if (n > 1) {   // one seat in a printed cloth with a bolster, and a blanket thrown over the other end
        const ex = -(W / 2 - cw / 2);
        s("seat", ex, 0.385, 0.19, cw - 0.1, 0.05, D - 0.5, 0.024); rod("throw", ex, 0.52, z0 + 0.44, 0.085, cw * 0.78);
        // a folded blanket on the other end, and two loose cushions against the back
        for (let k = 0; k < 3; k++) s("blanket", -ex + 0.04, 0.398 + k * 0.03, 0.14 - k * 0.006, cw * 0.5 - k * 0.012, 0.032, D * 0.4, 0.015, 0.12);
        put("cush", pillow(), -ex + cw * 0.12, 0.605, z0 + 0.47, 0.44, 0.14, 0.42, 0.22, 1.15);
        put("throw", pillow(), -ex - cw * 0.42, 0.59, z0 + 0.48, 0.38, 0.13, 0.38, -0.18, 1.1);
      }
    },
    armchair(W, D) {   // a deep, rounded lounge chair on a low timber base
      const z0 = -D / 2;
      b("rbase", 0, 0, 0, W - 0.24, 0.12, D - 0.24);
      s("arm", 0, 0.12, 0.02, W, 0.3, D - 0.04, 0.13); s("arm", 0, 0.34, z0 + 0.16, W, 0.4, 0.3, 0.14);
      put(look === IND ? "cush" : "linen", pillow(), 0, 0.6, z0 + 0.43, 0.4, 0.13, 0.36, 0, 1.15);
    },
    chair() {   // a padded shell on splayed legs
      s("chair", 0, 0.42, 0.01, 0.46, 0.07, 0.44, 0.034); s("chair", 0, 0.45, -0.2, 0.46, 0.36, 0.06, 0.03, 0, -0.12);
      for (const k of [-1, 1]) s("chair", k * 0.215, 0.46, -0.05, 0.04, 0.17, 0.3, 0.02);
      for (const kx of [-1, 1]) for (const kz of [-1, 1]) put("cleg", box, kx * 0.19, 0.21, kz * 0.19, 0.028, 0.43, 0.028, 0, -kz * 0.1);
    },
    stool(W, D) {
      const r = Math.min(0.19, Math.min(W, D) / 2);
      c("taupe", 0, 0.66, 0, r, 0.06); c("steel", 0, 0.02, 0, 0.02, 0.64); c("steel", 0, 0, 0, r * 0.9, 0.02); c("steel", 0, 0.26, 0, r * 0.72, 0.012);
    },
    table(W, D, extra) {
      if (Math.max(W, D) >= 0.95) {   // a dining table: lamps over it and a bowl on it
        const long = W >= D, len = Math.max(W, D), m = len >= 1.9 ? 2 : 1;
        for (let i = 0; i < m; i++) { const o = (i - (m - 1) / 2) * len * 0.42; pendant(long ? o : 0, long ? 0 : o); }
        put("ceramic", cone(1, 0.5), 0, 0.756 + 0.032, 0, 0.15, 0.064, 0.15); c("bowl", 0, 0.82, 0, 0.138, 0.0015);   // a wide bowl of fruit
        for (let i = 0; i < 4; i++) put(i === 2 ? "fruit2" : "fruit", ball, i < 3 ? Math.cos(i * 2.1) * 0.058 : 0, i < 3 ? 0.853 : 0.905, i < 3 ? Math.sin(i * 2.1) * 0.058 : 0, 0.036, i === 2 ? 0.033 : 0.031, 0.036);
      }
      if (extra === "oval") {   // a round top on a base of timber drums
        const r = Math.min(W, D);
        c("rtop", 0, 0.72, 0, W / 2, 0.035, D / 2);
        if (look === IND) for (let i = 0; i < 3; i++) c("rbase", Math.cos(i * 2.1) * r * 0.13, 0, Math.sin(i * 2.1) * r * 0.13, r * 0.075, 0.72);
        else { c("rbase", -r * 0.07, 0, 0, r * 0.17, 0.72); c("rbase", r * 0.15, 0, r * 0.03, r * 0.1, 0.72); }
        return;
      }
      b("ttop", 0, 0.71, 0, W, 0.04, D);
      for (const kx of [-1, 1]) for (const kz of [-1, 1]) b("tleg", kx * (W / 2 - 0.07), 0, kz * (D / 2 - 0.07), 0.05, 0.71, 0.05);
    },
    low(W, D) {
      if (Math.max(W, D) <= 0.9) {   // a small round side table: a clay mushroom in the homes, a dark drum in the studios
        const r = Math.min(W, D, look === IND ? 0.66 : 0.56) / 2 - 0.02;
        if (look === IND) { c("ltable", 0, 0, 0, r * 0.9, 0.42); if (r > 0.25) { books(-0.06, 0.42, 0.04, 0.4); c("ceramic", r * 0.45, 0.42, -0.06, 0.04, 0.07); } }
        else { put("ltable", cone(0.6, 0.8), 0, 0.14, 0, r, 0.28, r); c("ltable", 0, 0.28, 0, r, 0.09); c("ceramic", r * 0.25, 0.37, 0, 0.04, 0.05); }
      } else { b("dark", 0, 0, 0, W - 0.2, 0.3, D - 0.2); b("ctable", 0, 0.3, 0, W, 0.04, D); books(-W * 0.2, 0.34, 0.02, 0.3); c("ceramic", W * 0.22, 0.34, -0.02, 0.09, 0.05); }
    },
    dresser(W, D) {   // the studios' dressing table: a shelf with a drawer hung on the wall, and a tall mirror over it
      const z0 = -D / 2, mh = 0.95, mw = Math.min(0.55, W - 0.2);
      b("console", 0, 0.58, 0, W, 0.14, D); b("ctop", 0, 0.72, 0, W + 0.01, 0.03, D + 0.01); b("dark", 0, 0.6, D / 2 - 0.003, 0.006, 0.1, 0.008);
      rrect("glow", 0, 1.42, z0 + 0.012, mw + 0.03, mh + 0.03, 0.09, 0.012); rrect("mblack", 0, 1.42, z0 + 0.02, mw, mh, 0.08, 0.012); rrect("mirror", 0, 1.42, z0 + 0.024, mw - 0.024, mh - 0.024, 0.07, 0.012);
      books(-W / 2 + 0.2, 0.75, 0.02, 0.2); c("amber", W / 2 - 0.16, 0.75, -0.04, 0.026, 0.1); c("ceramic", W / 2 - 0.25, 0.75, 0.04, 0.035, 0.06);
    },
    blob(W, D) {   // the free-form mirror beside the studios' table (LF-58 of the designer's elevation), 0.95 x 1.2 m
      const z0 = -D / 2; put("mblack", blob(), 0, 1.45, z0 + 0.016, W / 2 + 0.012, 0.612, 1); put("mirror", blob(), 0, 1.45, z0 + 0.024, W / 2, 0.6, 1);
    },
    unit(W, D) {
      const n = Math.max(1, Math.round(W / 0.6));
      b("dark", 0, 0, 0, W - 0.1, 0.12, D - 0.1); b("joinery", 0, 0.12, 0, W, 0.6, D); b("ctop", 0, 0.72, 0, W + 0.02, 0.03, D + 0.02);
      for (let i = 1; i < n; i++) b("dark", (i / n - 0.5) * W, 0.14, D / 2 - 0.004, 0.006, 0.56, 0.012);
      if (W >= 0.9) { vase(-W / 2 + 0.2, 0.75, 0); books(W / 2 - 0.24, 0.75, 0, 0.2); }
    },
    counter(W, D, extra, wall) {
      const n = Math.max(1, Math.round(W / 0.6)), z0 = -D / 2, ind = look === IND, top = Math.min(WH - 0.32, 2.36), mw = W / n;
      b("dark", 0, 0, -0.03, W, 0.1, D - 0.08);
      if (extra === "tall") {   // a tall unit with the fridge built in behind its doors: the freezer below, a cupboard over the top
        b("kfront", 0, 0.1, 0, W, top - 0.1, D - 0.01);
        for (const y of [0.84, top - 0.4]) b("dark", 0, y, D / 2 - 0.004, W - 0.004, 0.006, 0.012);
        for (const [y, h] of [[0.48, 0.3], [0.9, 0.46]]) b("handle", W / 2 - 0.045, y, D / 2 + 0.012, 0.014, h, 0.02);
        return;
      }
      b("kfront", 0, 0.1, 0, W, 0.76, D - 0.01);
      b("dark", 0, 0.8, D / 2 - 0.006, W, 0.03, 0.012);   // the fronts are opened by a shadow gap under the top, not by handles
      b("ktop", 0, 0.86, 0.008, W, 0.04, D + 0.016);
      for (let i = 1; i < n; i++) b("dark", (i / n - 0.5) * W, 0.12, D / 2 - 0.004, 0.006, 0.66, 0.012);
      if (!extra && n > 1) for (const y of [0.34, 0.57]) b("dark", -W / 2 + mw / 2, y, D / 2 - 0.004, mw - 0.03, 0.012, 0.012);   // one bank of drawers
      if (extra === "hob") {
        const hw = Math.min(W - 0.06, 0.6), hd = Math.min(D - 0.12, 0.5);
        b("black", 0, 0.9, 0.01, hw, 0.008, hd);
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) c("slate", kx * hw * 0.24, 0.908, 0.01 + kz * hd * 0.23, Math.min(hw, hd) * 0.16, 0.002);
        stick("hob", 0, 0.9095, 0.01, { size: [hw * 0.96, hd * 0.96], a: 0.8 });
        // the oven under it: a black glass door with a steel bar to pull it by, and two knobs
        const ow = Math.min(W - 0.04, 0.56), zf = D / 2 - 0.001;
        b("black", 0, 0.14, zf, ow, 0.64, 0.01); b("slate", 0, 0.22, zf + 0.0045, ow - 0.16, 0.3, 0.002);
        rod("steel", 0, 0.62, zf + 0.04, 0.008, ow - 0.12);
        for (const k of [-1, 1]) { b("steel", k * (ow / 2 - 0.09), 0.612, zf + 0.02, 0.012, 0.016, 0.04); disc("steel", k * 0.07, 0.72, zf + 0.01, 0.015, 0.012); }
      }
      const [kx, kz] = world(0, 0);
      if (!extra && wall && W >= 0.5 && !kettles.some(([a, c2]) => Math.hypot(a - kx, c2 - kz) < 3.2)) {   // a kettle, and a board leaning on the wall
        kettles.push([kx, kz]);
        const x = W >= 0.85 ? W * 0.22 : 0, y = 0.9, z = 0.03;
        c("mblack", x, y, z, 0.076, 0.016); put("steel", cone(0.78, 1), x, y + 0.016 + 0.085, z, 0.07, 0.17, 0.07); put("mblack", cone(0.35, 1), x, y + 0.186 + 0.011, z, 0.054, 0.022, 0.054);
        c("mblack", x, y + 0.205, z, 0.011, 0.016); b("steel", x - 0.068, y + 0.14, z, 0.03, 0.026, 0.028);
        b("mblack", x + 0.1, y + 0.04, z, 0.014, 0.13, 0.022); for (const yy of [0.04, 0.156]) b("mblack", x + 0.082, y + yy, z, 0.04, 0.014, 0.022);
        if (W >= 0.85) put("walnut", box, -W * 0.22, y + 0.155, z0 + 0.062, 0.24, 0.31, 0.018, 0, -0.16);
      }
      if (extra === "sink") {
        const sw = Math.min(W - 0.1, 0.55), sd = Math.min(D - 0.18, 0.4);
        b("mblack", 0, 0.9, 0.04, sw, 0.006, sd); b("slate", 0, 0.9, 0.04, sw - 0.06, 0.008, sd - 0.06);   // the sink and its tap are scheduled in matt black
        c("mblack", 0, 0.9, z0 + 0.09, 0.016, 0.28); b("mblack", 0, 1.16, z0 + 0.17, 0.024, 0.02, 0.18);
      }
      if (wall) {   // against a wall: a splashback, and wall cupboards up to the ceiling with a light under them
        b("ksplash", 0, 0.9, z0 + 0.012, W, 0.56, 0.024);
        if (!extra && W >= 0.5) { put("plate", box, W / 2 - 0.13, 1.12, z0 + 0.029, 0.15, 0.086, 0.01); for (const k of [-1, 1]) put("rocker", box, W / 2 - 0.13 + k * 0.035, 1.12, z0 + 0.0355, 0.04, 0.04, 0.003); }   // a twin socket over the worktop
        const glass = !ind && extra === "sink" && n > 1 ? n - 1 : -1;
        for (let i = 0; i < n; i++) {
          const mx = ((i + 0.5) / n - 0.5) * W;
          if (i !== glass) { b("kwall", mx, 1.46, z0 + 0.175, mw - 0.004, top - 1.46, 0.35); if (ind) b("dark", mx, 1.46 + (top - 1.46) * 0.52, z0 + 0.351, mw - 0.004, 0.006, 0.004); continue; }
          // one cupboard has glass doors in a dark frame, and lit shelves
          b("kwall", mx, 1.46, z0 + 0.012, mw, top - 1.46, 0.024); b("kwall", mx, 1.46, z0 + 0.175, mw, 0.02, 0.35); b("kwall", mx, top - 0.02, z0 + 0.175, mw, 0.02, 0.35);
          for (const k of [-1, 1]) b("kwall", mx + k * (mw / 2 - 0.01), 1.46, z0 + 0.175, 0.02, top - 1.46, 0.35);
          for (const y of [1.76, 2.06]) if (y < top - 0.15) { b("dark", mx, y, z0 + 0.17, mw - 0.04, 0.012, 0.3); b("glow", mx, y - 0.008, z0 + 0.04, mw - 0.08, 0.006, 0.012); c("ceramic", mx - 0.08, y + 0.012, z0 + 0.18, 0.05, 0.06); c("pot", mx + 0.1, y + 0.012, z0 + 0.2, 0.035, 0.1); }
          b("glow", mx, 1.482, z0 + 0.04, mw - 0.08, 0.006, 0.012); c("ceramic", mx, 1.48, z0 + 0.19, 0.07, 0.04);
          b("screen", mx, 1.48, z0 + 0.346, mw - 0.04, top - 1.5, 0.006);
          for (const k of [-1, 0, 1]) b("black", mx + k * (mw / 2 - 0.012), 1.46, z0 + 0.35, k ? 0.024 : 0.016, top - 1.46, 0.012);
          for (const y of [1.46, top - 0.024]) b("black", mx, y, z0 + 0.35, mw, 0.024, 0.012);
        }
        b("glow", 0, 1.448, z0 + 0.3, W - 0.08, 0.008, 0.02);
        if (extra === "hob") b("steel", 0, 1.38, z0 + 0.2, Math.min(W, 0.6), 0.07, 0.4);
      }
    },
    wardrobe(W, D, extra) {
      if (look === ORG) { const [, wz] = world(1, 0), [, oz] = world(0, 0); return org.wardrobe(W, D, extra, (wz - oz) * (oz > -2.1 ? -1 : 1) > 0 ? -1 : 1); }   // the glass front is at the end away from the bed's head
      const n = Math.max(1, Math.round(W / 0.55)), H = Math.min(2.4, WH - 0.3), oak = extra === "oak" && look === MIN;
      b(oak ? "wardo" : "ward", 0, 0, 0, W, H, D);
      b("dark", 0, 0, D / 2 - 0.004, W, 0.07, 0.012);
      for (let i = 1; i < n; i++) b("dark", (i / n - 0.5) * W, 0.07, D / 2 - 0.004, 0.006, H - 0.09, 0.012);
      if (oak) {   // beside a TV: timber doors with slim handles where each pair meets, under a row of top cupboards
        const split = H - 0.52;
        b("dark", 0, split, D / 2 - 0.004, W, 0.006, 0.012);
        for (let i = 0; i < n; i++) { const sx = ((i + 0.5) / n - 0.5) * W + (i % 2 ? -1 : 1) * (W / n / 2 - 0.045); b("handle", sx, 0.92, D / 2 + 0.012, 0.014, 0.36, 0.02); b("handle", sx, split + 0.05, D / 2 + 0.012, 0.014, 0.14, 0.02); }
      } else if (look === MIN) for (let i = 0; i < n; i++) b("handle", ((i + 0.5) / n - 0.5) * W + (i % 2 ? -1 : 1) * (W / n / 2 - 0.045), 0.92, D / 2 + 0.012, 0.014, 0.36, 0.02);
    },
    washer(W, D) {   // the laundry: a washing machine and a dryer side by side, under a top with a cupboard over it
      const n = Math.max(1, Math.round(W / 0.66)), m = W / n, H = 0.86, f = D / 2 - 0.02;
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * W;
        b("ceramic", x, 0.02, -0.02, m - 0.05, H - 0.03, D - 0.04); b("dark", x, 0.76, f + 0.001, m - 0.12, 0.05, 0.006);
        disc("steel", x, 0.42, f + 0.006, 0.2, 0.014); disc("dark", x, 0.42, f + 0.012, 0.155, 0.014);
      }
      b("ctop", 0, H, 0, W, 0.03, D); b("ward", 0, 1.5, -D / 2 + 0.18, W, 0.8, 0.36);
      for (let i = 1; i < n; i++) b("dark", (i / n - 0.5) * W, 1.5, -D / 2 + 0.357, 0.006, 0.8, 0.008);
    },
    tv(W, D, extra) {
      if (extra === "flat") {   // the screen on a thin panel, where there is no room for a console
        const pw = Math.min(W, 1.5), z0 = -D / 2, sw = pw * 0.84;
        b("niche", 0, 0.6, z0 + 0.012, pw, 1.2, 0.024); b("black", 0, 0.95, z0 + 0.045, sw, sw * 0.5625, 0.03); onTV(0.95, z0 + 0.06, sw);
        return;
      }
      const z0 = -D / 2, cd = Math.min(0.4, Math.max(0.3, D)), zc = z0 + 0.04 + cd / 2, PH = Math.min(2.4, WH - 0.3), ind = look === IND, niche = extra === "niche" && !ind;
      let cwid = W - 0.06, topY = 0.56, sw = Math.min(1.45, Math.max(W * 0.6, Math.min(W * 0.85, 1.1)));
      if (ind) { b("console", 0, 0.4, zc, cwid, 0.13, cd); b("ctop", 0, 0.53, zc, cwid + 0.02, 0.03, cd + 0.01); }   // studios: on the bare wall, over a long shelf hung clear of the floor
      else if (niche) {   // bedrooms: in a coloured recess beside the wardrobe, over a hung console with a stone top
        b("niche", 0, 0, z0 + 0.012, W, PH, 0.024);
        b("console", 0, 0.4, zc, cwid, 0.2, cd); b("vtop", 0, 0.6, zc, cwid + 0.02, 0.025, cd + 0.01); b("dark", 0, 0.41, zc + cd / 2 - 0.003, 0.006, 0.18, 0.008);
        topY = 0.625;
      } else {        // living rooms: a screen of slanted larch slats, framed, with a console hung on it
        const bay = W >= 2.2 ? 0.42 : 0, pw = W - 2 * bay, [tx, tz] = world(0, 0);   // a wide wall has open shelves at each end of the screen
        if (W >= 1.2) { b("tvpanel", 0, 0, z0 + 0.02, pw, PH, 0.04); for (const k of [-1, 1]) b("joinery", k * (pw / 2 - 0.012), 0, z0 + 0.03, 0.024, PH, 0.06); b("joinery", 0, PH - 0.024, z0 + 0.03, pw, 0.024, 0.06); }
        if (bay) for (const k of [-1, 1]) shelves(k * (W / 2 - bay / 2), bay, z0, PH, Math.abs(Math.round(tx * 61 + tz * 29)) + 20 + k);
        cwid = bay ? pw - 0.12 : Math.max(0.8, W * 0.72); topY = 0.61;
        if (bay) sw = Math.min(sw, pw - 0.24);
        b("console", 0, 0.42, zc, cwid, 0.19, cd); for (const k of [-1, 1]) b("dark", (k * cwid) / 6, 0.43, zc + cd / 2 - 0.003, 0.006, 0.17, 0.008);
      }
      b("black", 0, ind || niche ? 0.95 : 1.05, z0 + 0.075, sw, sw * 0.5625, 0.03); onTV(ind || niche ? 0.95 : 1.05, z0 + 0.09, sw);
      if (W >= 1.4) { vase(-cwid / 2 + 0.2, topY, zc); books(cwid / 2 - 0.24, topY, zc, 0.15); }
    },
    vanity(W, D0) {
      const D = Math.min(D0, 0.5), zc = -D0 / 2 + D / 2, z0 = -D0 / 2, n = W > 1.3 ? 2 : 1, ind = look === IND, bd = Math.min(0.38, D - 0.1);
      b("vfront", 0, 0.56, zc, W, 0.22, D - 0.03); b("vtop", 0, 0.78, zc, W + 0.01, 0.035, D);   // a drawer unit hung on the wall, clear of the floor
      if (W > 0.7) b("dark", 0, 0.57, zc + D / 2 - 0.018, 0.006, 0.2, 0.008);
      {   // a rail under the unit with a hand towel over it
        const zr = zc + D / 2 - 0.07, rl = Math.min(0.5, W * 0.6), tx = n > 1 ? 0 : Math.min(0.06, W / 2 - 0.2);
        rod("mblack", 0, 0.5, zr, 0.007, rl); for (const k of [-1, 1]) b("mblack", k * (rl / 2 - 0.02), 0.5, zr, 0.01, 0.07, 0.01);
        rod("towel", tx, 0.502, zr, 0.017, 0.26); s("towel", tx, 0.2, zr + 0.012, 0.26, 0.305, 0.012, 0.005); s("towel", tx, 0.28, zr - 0.012, 0.26, 0.225, 0.012, 0.005);
      }
      for (let i = 0; i < n; i++) {
        const px = (i - (n - 1) / 2) * W * 0.5, bw = Math.min(0.5, W / n - 0.14);
        // the basin of the schedule: a bowl that stands on the top, 500 x 380 x 155 mm where there is room for it
        put("basin", bowl(), px, 0.815, zc + 0.03, bw, 0.155, bd); c("mblack", px, 0.815 + 0.155 * 0.19, zc + 0.03, 0.02, 0.003);
        c("mblack", px, 0.815, z0 + 0.06, 0.014, 0.3); b("mblack", px, 1.085, z0 + 0.12, 0.02, 0.016, 0.134); c("mblack", px, 1.115, z0 + 0.06, 0.006, 0.05);   // the tall black mixer of the schedule, 335 mm high
        if (W / n - bw >= 0.13) {   // a soap bottle and a glass beside the basin
          const ox = bw / 2 + Math.min(0.06, (W / n - bw) / 4 + 0.01);
          c("amber", px + ox, 0.815, zc - 0.03, 0.025, 0.1); c("mblack", px + ox, 0.915, zc - 0.03, 0.007, 0.034); b("mblack", px + ox, 0.943, zc - 0.015, 0.011, 0.007, 0.042);
          c("ceramic", px - ox, 0.815, zc + 0.06, 0.028, 0.085);
        }
        if (ind) { const mw = Math.min(0.6, W / n - 0.12), mh = 0.95; rrect("glow", px, 1.55, z0 + 0.012, mw + 0.034, mh + 0.034, 0.09, 0.012); rrect("mblack", px, 1.55, z0 + 0.02, mw, mh, 0.08, 0.012); rrect("mirror", px, 1.55, z0 + 0.024, mw - 0.024, mh - 0.024, 0.07, 0.012); }   // an upright mirror with rounded corners, lit from behind
        else if (look === ORG) { const mw = Math.min(0.45, W / n - 0.14), mh = 0.9; rrect("glow", px, 1.55, z0 + 0.012, mw + 0.03, mh + 0.03, mw / 2 + 0.01, 0.012); rrect("mirror", px, 1.55, z0 + 0.02, mw, mh, mw / 2 - 0.004, 0.012); }   // the scheduled oval mirror, 900 x 450 mm, lit from behind
        else { const r = Math.min(0.36, W / n / 2 - 0.07); disc("mblack", px, 1.5, z0 + 0.016, r, 0.016); disc("mirror", px, 1.5, z0 + 0.02, r - 0.014, 0.014); b("mblack", px, 1.5 + r - 0.01, z0 + 0.012, 0.022, 0.1, 0.008); }   // a round mirror in a thin black frame
      }
    },
    toilet(W, D) {   // hung on the wall in front of a boxed-in cistern, with a black flush plate and a hand spray
      const z0 = -D / 2, w = Math.min(W, 0.38), led = 0.16, len = Math.max(0.46, D - led), zc = z0 + led + len / 2, lw = Math.max(W, 0.5) + 0.1;
      b("wallb", 0, 0, z0 + led / 2, lw, 1.1, led); b(look === ORG ? "walnuts" : "slate", 0, 1.1, z0 + led / 2 + 0.005, lw, 0.02, led + 0.01);
      b("mblack", 0, 0.9, z0 + led + 0.004, 0.24, 0.16, 0.008);
      put("ceramic", cone(1, 0.7), 0, 0.3, zc, w / 2, 0.2, len / 2); c("ceramic", 0, 0.4, zc, w / 2 + 0.005, 0.03, len / 2 + 0.005);
      c("mblack", lw / 2 - 0.06, 0.76, z0 + led + 0.014, 0.012, 0.13);
      for (let k = 0; k < 2; k++) s("towel", -lw / 2 + 0.17, 1.12 + k * 0.042, z0 + led / 2, 0.22 - k * 0.012, 0.042, 0.125, 0.018);   // folded towels and a jar on the ledge
      c("ceramic", lw / 2 - 0.16, 1.12, z0 + led / 2, 0.032, 0.075); c("walnut", lw / 2 - 0.16, 1.195, z0 + led / 2, 0.034, 0.008);
    },
  };

  // ---- what only some levels have: the stairs of the duplexes, bath tubs, glass partitions, a billiard table and a spa pool ----
  Object.assign(make, {
    bath(W, D) {   // a free-standing tub with a black tap on the floor beside it
      const w = Math.min(W, 1.75), d = Math.min(D, 0.82);
      put("ceramic", bowl(), 0, 0.02, 0, w, 0.56, d); c("mblack", 0, 0.12, 0, 0.026, 0.004);
      c("mblack", w * 0.32, 0, -d / 2 + 0.03, 0.017, 0.86); b("mblack", w * 0.32, 0.85, -d / 2 + 0.12, 0.022, 0.018, 0.2);
      s("towel", -w / 2 + 0.2, 0.56, 0, 0.24, 0.03, d * 0.7, 0.012);
    },
    glasswall(W, D) {
      const n = Math.max(1, Math.round(W / 1.2)), H = 2.5;
      b("screen", 0, 0, 0, W, H, 0.012); b("mblack", 0, 0, 0, W, 0.05, 0.05); b("mblack", 0, H, 0, W, 0.05, 0.05); b("wallp", 0, H + 0.05, 0, W, WH - H - 0.05, 0.1);
      for (let i = 0; i <= n; i++) b("mblack", (i / n - 0.5) * (W - 0.04), 0, 0, 0.04, H, 0.05);
    },
    billiard(W, D) {
      for (const x of [-1, 1]) for (const z of [-1, 0, 1]) b("walnutd", x * (W / 2 - 0.16), 0, z * (D / 2 - 0.2), 0.13, 0.6, 0.13);
      b("walnutd", 0, 0.58, 0, W, 0.2, D); b("cloth8", 0, 0.78, 0, W - 0.24, 0.012, D - 0.24);
      for (const k of [-1, 1]) { b("walnutd", k * (W / 2 - 0.06), 0.78, 0, 0.12, 0.05, D); b("walnutd", 0, 0.78, k * (D / 2 - 0.06), W - 0.24, 0.05, 0.12); }
      for (const x of [-1, 1]) for (const z of [-1, 0, 1]) c("mblack", x * (W / 2 - 0.12), 0.829, z * (D / 2 - 0.12), 0.055, 0.003);
      ["copper", "brass", "amber", "ceramic", "slate", "fruit", "pot"].forEach((m, i) => put(m, ball, ((i * 37) % 10 - 5) * 0.08, 0.818, ((i * 53) % 10 - 5) * 0.14, 0.028, 0.028, 0.028));
      const y = WH - 0.95; b("mblack", 0, y, 0, 0.3, 0.09, D * 0.62); b("light", 0, y - 0.008, 0, 0.24, 0.01, D * 0.6); for (const k of [-1, 1]) c("mblack", 0, y + 0.09, k * D * 0.24, 0.006, WH - y - 0.09);
    },
    jacuzzi(W, D) {
      s("joinery", 0, 0, 0, W, 0.78, D, 0.09); s("ceramic", 0, 0.74, 0, W, 0.09, D, 0.04); b("spa", 0, 0.8, 0, W - 0.5, 0.034, D - 0.5);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c("ceramic", x * (W / 2 - 0.33), 0.79, z * (D / 2 - 0.33), 0.17, 0.045);
      for (let i = 0; i < 2; i++) b("joinery", -W * 0.2, 0, D / 2 + 0.16 + (1 - i) * 0.26, 0.8, 0.2 * (i + 1), 0.26);
    },
    // two flights with a landing between, one storey high. The piece's back is the side it is entered from; extra tells on which
    // half the first flight goes up: "b" the half with the larger coordinate
    stair(W, D, extra) {
      const o = world(0, 0), q = world(1, 0), sg = (q[0] - o[0] + q[1] - o[1] > 0 ? 1 : -1) * (extra === "b" ? 1 : -1), n = 18, rise = (L.rise || 3.49) / n, w = W / 2 - 0.05, land = 1.05, go = Math.min(0.3, (D - land) / 9), zl = D / 2 - land;
      const flight = (x, up) => {
        const y0 = up ? 0 : rise * 9, len = go * 8, pitch = Math.atan2(rise * 8, len);
        for (let i = 0; i < 9; i++) { const y = y0 + rise * (i + 1), z = up ? zl - go * (8 - i) + go / 2 - go : zl - go * i - go / 2; if (i === 8) continue; b("oakv", x, y - 0.04, z, w, 0.04, go + 0.03); b("wallp", x, y - rise, z + (up ? -go / 2 : go / 2), w - 0.02, rise - 0.03, 0.02); }
        for (const k of [-1, 1]) put("mblack", box, x + k * (w / 2 + 0.012), y0 + rise * 4.4, zl - go * 4.5, 0.024, 0.26, Math.hypot(len, rise * 8) + 0.2, 0, up ? -pitch : pitch);
        // on the side of the well, a glass balustrade with a slim black rail
        const xi = x - Math.sign(x) * (w / 2 + 0.012); put("screen", box, xi, y0 + rise * 4.5 + 0.55, zl - go * 4.5, 0.012, 0.78, Math.hypot(len, rise * 8) * 0.97, 0, up ? -pitch : pitch); put("mblack", box, xi, y0 + rise * 4.5 + 0.97, zl - go * 4.5, 0.036, 0.036, Math.hypot(len, rise * 8), 0, up ? -pitch : pitch);
      };
      flight(sg * (W / 4), true); flight(-sg * (W / 4), false);
      b("oakv", 0, rise * 9 - 0.05, D / 2 - land / 2, W - 0.02, 0.05, land); b("wallp", 0, rise * 9 - 0.2, D / 2 - land / 2, W - 0.04, 0.15, land - 0.02);
    },
    stairdn(W, D, extra) {   // the opening it comes up through: a balustrade on every side without a wall, but for the way in
      const o = world(0, 0), q = world(1, 0), sg = (q[0] - o[0] + q[1] - o[1] > 0 ? 1 : -1) * (extra === "a" ? -1 : 1);
      const rail = (x, z, len, along) => { const at = along ? [x, z] : [x, z], [wx, wz] = world(...at); if ([0, 0.12, -0.12, 0.2, -0.2].some((e) => { const [a, c2] = world(at[0] + (along ? e : 0), at[1] + (along ? 0 : e)); return inWall(a, c2); })) return; b("screen", x, 0, z, along ? 0.012 : len, 1.05, along ? len : 0.012); b("mblack", x, 1.05, z, along ? 0.045 : len, 0.035, along ? len : 0.045); };
      for (const k of [-1, 1]) rail(k * (W / 2 + 0.03), 0, D, true);
      rail(0, D / 2 + 0.03, W, false); rail(-sg * (W / 4), -D / 2 - 0.03, W / 2, false);
    },
  });

  // the one-bedroom homes, as the show home stands (showhome.js)
  const org = showHome({ onTV, put, b, s, c, disc, rod, rrect, cone, ball, box, round32, soft, pillow, cover, vase, books, blade, WH, CUT_AT });
  for (const k of ["lounge", "chaise", "turnlamp", "trays", "console", "desk", "swivel", "entry", "kitchen", "fridge", "perch", "penin", "redside", "tub"]) make[k] = org[k];
  function orgBed(W, D, wall) {
    const z0 = -D / 2;
    if (wall && wall.l + wall.r >= W) put("rosew", box, (wall.r - wall.l) / 2, WH / 2, z0 - wall.gap + 0.014, wall.l + wall.r + 0.6, WH, 0.012);   // the whole wall behind the bed in rose, on behind the wardrobe
    if (WH > 2.5) { const py = WH - 0.62; c("dark", 0, py + 0.16, 0.1, 0.004, WH - py - 0.16); put("rattan", wovenShade(), 0, py + 0.08, 0.1, 1, 1, 1); put("glow", ball, 0, py + 0.05, 0.1, 0.06, 0.06, 0.06); }   // a wide woven shade hung over the bed
    rug(D * 0.36, W + 1.1, D * 0.8);
    org.bed(W, D, wall);
  }

  const BACKED = { dresser: 1, bed: 1, sofa: 1, armchair: 1, counter: 1, wardrobe: 1, unit: 1, tv: 1, vanity: 1, toilet: 1, washer: 1, bath: 1 }, FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  const BLOCKS = { dresser: 1, lounge: 1, chaise: 1, turnlamp: 1, trays: 1, console: 1, desk: 1, swivel: 1, kitchen: 1, fridge: 1, perch: 1, penin: 1, redside: 1, tub: 1, bed: 1, sofa: 1, armchair: 1, counter: 1, wardrobe: 1, unit: 1, table: 1, tv: 1, vanity: 1, toilet: 1, washer: 1, bath: 1, glasswall: 1, billiard: 1, jacuzzi: 1, stair: 1, stairdn: 1 };
  // what a TV looks at: the nearest bed or sofa on the side it faces
  const seat = (x, z, fx, fz) => {
    let near = null, far = 4.5;
    for (const [k2, x2, z2] of L.pieces) if ((k2 === "bed" || k2 === "sofa") && (x2 - x) * fx + (z2 - z) * fz > 0.3 && Math.hypot(x2 - x, z2 - z) < far) { far = Math.hypot(x2 - x, z2 - z); near = k2; }
    return near;
  };
  const hobs = [], fridges = L.pieces.filter((p) => p[6] === "tall").map(([, x, z]) => [x, z]), tall = L.pieces.filter(([k]) => k === "wardrobe").map(([, x, z, w, d]) => [x - w / 2 - 0.05, z - d / 2 - 0.05, x + w / 2 + 0.05, z + d / 2 + 0.05]);
  // how far a spot is from the edge of the floor, and the way in from there
  const fromEdge = (x, z) => {
    let best = [99, 0, 0];
    const e = L.edge;
    for (let i = 0; i < e.length; i++) {
      const a = e[i], q = e[(i + 1) % e.length], vx = q[0] - a[0], vz = q[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)));
      const nx = x - a[0] - vx * k, nz = z - a[1] - vz * k, far = Math.hypot(nx, nz);
      if (far < best[0]) best = [far, nx / (far || 1), nz / (far || 1)];
    }
    return best;
  };
  const one = ([kind, x, z, w, d, back0, extra0], index) => {
    if (!make[kind]) return;
    if (kind === "side" || kind === "low") {
      // A small table the plan reading left standing in a wall is moved clear of it, or left out if it is deep in one;
      // one on a balcony is kept back from the railing.
      for (const wl of L.walls) {
        const ox = Math.min(x + w / 2, wl[2]) - Math.max(x - w / 2, wl[0]), oz = Math.min(z + d / 2, wl[3]) - Math.max(z - d / 2, wl[1]);
        if (ox <= 0.005 || oz <= 0.005) continue;
        if (Math.min(ox, oz) > 0.14) return;
        if (ox < oz) x += (x > (wl[0] + wl[2]) / 2 ? 1 : -1) * (ox + 0.01); else z += (z > (wl[1] + wl[3]) / 2 ? 1 : -1) * (oz + 0.01);
      }
      const [far, nx, nz] = fromEdge(x, z), need = Math.min(w, d) / 2 + 0.2;
      if (far < need) { x += nx * (need - far); z += nz * (need - far); }
      // a lamp belongs on a table beside a bed or a seat; a small round thing by itself is a stool to sit on
      const lone = !L.pieces.some(([k2, x2, z2, w2, d2]) => (k2 === "bed" || k2 === "sofa" || k2 === "armchair") && Math.max(Math.abs(x2 - x) - w2 / 2 - w / 2, Math.abs(z2 - z) - d2 / 2 - d / 2) < 0.45);
      if (kind === "side" && lone) extra0 = Math.max(w, d) < 0.7 && indoors(x, z) ? "pouf" : undefined;
    }
    let extra = extra0;
    if (extra === "cook") extra = "hob";   // read from the sheet: a cooker whatever stands behind the wall
    else if (extra === "hob") { if (hobs.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 3.4)) extra = "sink"; else hobs.push([x, z]); }
    // A TV that faces a bed is a bedroom's: it hangs in the coloured recess over a console, and the wardrobes of that room
    // are the timber ones that go with it (FF-05 of the schedule). The other wardrobes are the painted ones (FF-03).
    if (kind === "tv" && extra !== "flat" && seat(x, z, ...FRONT[back0]) === "bed") extra = "niche";
    if (kind === "wardrobe" && L.pieces.some(([k, ox, oz, , , ob]) => k === "tv" && Math.hypot(ox - x, oz - z) < 3.3 && [1, -1].some((sd) => { const [fx, fz] = FRONT[ob]; return ((x - ox) * fx + (z - oz) * fz) * sd > 0 && seat(ox, oz, fx * sd, fz * sd) === "bed"; }))) extra = "oak";
    let back = back0, wall = false;
    if (kind === "counter") {   // a kitchen run backs onto the wall behind it; an island has none
      const hits = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dz]) => inWall(x + dx * (w / 2 + 0.15), z + dz * (d / 2 + 0.15)));
      const order = w >= d ? [0, 2, 1, 3] : [1, 3, 0, 2], found = back0 ? back0 : order.find((k) => hits[k] && !hits[(k + 2) % 4]) ?? order.find((k) => hits[k]);
      wall = found !== undefined; back = wall ? found : order[0];
      // The square unit at the end of a run, as the plans draw the fridge, is built tall: one in each kitchen, where the
      // floor in front of it is open. The designer's kitchens have tall units; which unit it is here is indicative.
      if (wall && !extra && Math.min(w, d) >= 0.5 && Math.max(w, d) <= 0.7 && !fridges.some(([a, c2]) => Math.hypot(a - x, c2 - z) < 3.4)) {
        const [fx, fz] = FRONT[back], ww = back % 2 ? d : w, dd = back % 2 ? w : d;
        const there = (qx, qz, only) => L.pieces.some(([k2, x2, z2, w2, d2], i2) => i2 !== index && (only ? k2 === "counter" : BLOCKS[k2]) && Math.abs(qx - x2) < w2 / 2 && Math.abs(qz - z2) < d2 / 2);
        const open = [-0.2, 0, 0.2].every((u) => { const qx = x + fx * (dd / 2 + 0.4) + fz * u, qz = z + fz * (dd / 2 + 0.4) - fx * u; return !inWall(qx, qz) && !there(qx, qz); });
        const beside = [-1, 1].filter((sg) => there(x + fz * sg * (ww / 2 + 0.15), z - fx * sg * (ww / 2 + 0.15), true)).length;
        if (open && beside < 2) { extra = "tall"; fridges.push([x, z]); }
      }
      // failing that, the free end of a longer run against a wall
      if (wall && !extra && Math.max(w, d) >= 1.15 && Math.min(w, d) >= 0.5 && Math.min(w, d) <= 0.72 && !fridges.some(([a, c2]) => Math.hypot(a - x, c2 - z) < 3.4)) {
        const [fx, fz] = FRONT[back], ww = back % 2 ? d : w, dd = back % 2 ? w : d;
        const there = (qx, qz, only) => L.pieces.some(([k2, x2, z2, w2, d2], i2) => i2 !== index && (only ? k2 === "counter" : BLOCKS[k2]) && Math.abs(qx - x2) < w2 / 2 && Math.abs(qz - z2) < d2 / 2);
        const end = [1, -1].find((sg) => {
          const ex = x + fz * sg * (ww / 2 - 0.3), ez = z - fx * sg * (ww / 2 - 0.3);
          return !there(x + fz * sg * (ww / 2 + 0.15), z - fx * sg * (ww / 2 + 0.15), true) && inWall(ex - fx * (dd / 2 + 0.15), ez - fz * (dd / 2 + 0.15))
            && [-0.2, 0, 0.2].every((u) => { const qx = ex + fx * (dd / 2 + 0.4) + fz * u, qz = ez + fz * (dd / 2 + 0.4) - fx * u; return !inWall(qx, qz) && !there(qx, qz); });
        });
        if (end) { extra = end > 0 ? "tall+" : "tall-"; fridges.push([x + fz * end * (ww / 2 - 0.3), z - fx * end * (ww / 2 - 0.3)]); }
      }
    }
    const turned = back % 2 === 1, W = turned ? d : w;
    let D = turned ? w : d, px = x, pz = z, rear = 0;
    const D0 = D;
    if (BACKED[kind] && back % 1 === 0) {   // (one that stands at an angle stands free) a piece drawn a little into the wall behind it is brought forward to stand against the wall's face
      const [fx, fz] = FRONT[back];
      let into = 0, first = -1;   // the plan's outline of a piece can reach into, or through, a wall behind it
      const deep = kind === "tv" || kind === "vanity" ? 0.7 : 0.37, keep = extra === "flat" ? 0.06 : kind === "tv" ? 0.18 : 0.3;
      for (let k = 0; k < deep && k < D - keep; k += 0.01) for (const u of [-0.25, 0, 0.25]) if (inWall(x - fx * (D / 2 - k - 0.005) + fz * u * W, z - fz * (D / 2 - k - 0.005) + fx * u * W)) { into = k + 0.012; if (first < 0) first = k; }
      if (kind === "tv" && first > 0.18) rear = first;   // a TV drawn across a wall is two, hung back to back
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
      if (wall && kind === "bed") {   // how far that wall runs to each side of the bed, up to a corner, a doorway or a wardrobe
        const clear = (lx) => { const q = loc(lx, -(D / 2 + wall.gap - 0.12)); return hit(wall.gap + 0.06, lx) && !inWall(q[0], q[1]) && !within(doorways, q[0], q[1]) && !within(tall, q[0], q[1]); };
        for (const sg of [-1, 1]) { let e = 0; while (e < W / 2 + 0.7 && clear(sg * (e + 0.1))) e += 0.1; wall[sg < 0 ? "l" : "r"] = e; }
      }
    }
    at(px, pz, TURN[back] ?? (-back * Math.PI) / 2);   // a chair can stand cornerwise
    look = lookAt(x, z);
    if (extra === "tall+" || extra === "tall-") {   // a run whose end unit is the tall one: built as the two parts it is
      const sg = extra === "tall+" ? 1 : -1, [fx, fz] = FRONT[back], tw = 0.6;
      at(px + fz * sg * (W / 2 - tw / 2), pz - fx * sg * (W / 2 - tw / 2), TURN[back]); make.counter(tw, D, "tall", wall);
      at(px - (fz * sg * tw) / 2, pz + (fx * sg * tw) / 2, TURN[back]); make.counter(W - tw, D, undefined, wall);
    } else make[kind](W, D, extra, wall);
    if (rear) {   // the one on the other side of the wall, which may be in a different kind of room
      const [fx, fz] = FRONT[back];
      at(x - fx * (D0 / 2 - rear / 2), z - fz * (D0 / 2 - rear / 2), TURN[(back + 2) % 4]);
      make.tv(W, rear, seat(x, z, -fx, -fz) === "bed" ? "niche" : undefined);
    }
    if (BLOCKS[kind]) solids.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  };
  yield;
  for (let i = 0; i < L.pieces.length; i++) { one(L.pieces[i], i); if (i % 6 === 5) yield; }
  at(0, 0); look = MIN;

  // ---- doors: a frame in each opening, the wall above it, and a leaf that stands shut until a visitor comes near, ----
  // ---- then swings the way its arc is drawn ----
  const doors = [], doorSets = new Map();
  let step = 0;
  for (const [x0, z0, x1, z1, hx, hz, dx, dz] of L.doors) {
    if (++step % 4 === 0) yield;
    const alongX = dz !== 0, len = alongX ? x1 - x0 : z1 - z0, t = (alongX ? z1 - z0 : x1 - x0) + 0.03, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ry = alongX ? 0 : Math.PI / 2;
    look = [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].map(([ox, oz]) => lookAt(cx + ox, cz + oz)).find((k) => k !== MIN) || MIN;
    b("wallp", cx, DOOR_H, cz, x1 - x0, WH - DOOR_H, z1 - z0);
    b("dframe", cx, DOOR_H - 0.045, cz, alongX ? len : t, 0.045, alongX ? t : len);
    for (const k of [-1, 1]) b("dframe", cx + (alongX ? k * (len / 2 - 0.02) : 0), 0, cz + (alongX ? 0 : k * (len / 2 - 0.02)), alongX ? 0.04 : t, DOOR_H - 0.045, alongX ? t : 0.04);
    // the leaf hangs from the hinge, just inside the face of the frame on the side it opens to
    const ux = alongX ? Math.sign(cx - hx) : 0, uz = alongX ? 0 : Math.sign(cz - hz), shut = Math.atan2(-uz, ux);
    let turn = Math.atan2(-dz, dx) - shut;
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
    doors.push({ set: look === IND ? "ind" : look === ORG ? "org" : "min", lf: len - 0.105, px: hx + ux * 0.05 + dx * (t / 2 - 0.026), pz: hz + uz * 0.05 + dz * (t / 2 - 0.026), shut, turn, at: [cx, cz], gate: [x0, z0, x1, z1], open: 0, want: 0, i: 0 });
    // a light switch on the wall beside the latch, on each face of that wall that is bare
    const lat = alongX ? (hx < cx ? x1 + 0.17 : x0 - 0.17) : (hz < cz ? z1 + 0.17 : z0 - 0.17), th = (alongX ? z1 - z0 : x1 - x0) / 2;
    if (inWall(alongX ? lat : cx, alongX ? cz : lat)) for (const k of [-1, 1]) {
      const qx = alongX ? lat : cx + k * (th + 0.1), qz = alongX ? cz + k * (th + 0.1) : lat;
      if (inWall(qx, qz) || within(taken, qx, qz)) continue;
      look = lookAt(qx, qz);
      const sx = alongX ? lat : cx + k * (th + 0.02), sz = alongX ? cz + k * (th + 0.02) : lat;
      put("plate", box, sx, 1.2, sz, alongX ? 0.086 : 0.012, 0.086, alongX ? 0.012 : 0.086);
      put("rocker", box, sx + (alongX ? 0 : k * 0.007), 1.2, sz + (alongX ? k * 0.007 : 0), alongX ? 0.04 : 0.003, 0.05, alongX ? 0.003 : 0.04);
    }
  }

  look = MIN;

  // ---- wall finishes that differ from the white of the walls themselves: a thin lining on each wall face that looks
  // into a bathroom (the bathroom paint) or into a studio (the studios' textured paint) ----
  const wet = wetRooms(L);
  // the lift lobby: common floor within a few steps of a lift's doors, not inside a shaft or a home
  const lobby = (x, z) => indoors(x, z) && !L.units.some((u) => inside(u.poly, x, z)) && !L.lifts.some(([a, b, c, d]) => x > a - 0.05 && x < c + 0.05 && z > b - 0.05 && z < d + 0.05)
    && L.lifts.some(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d)) < 2.6);
  for (const [x0, z0, x1, z1] of L.walls) {
    if (++step % 6 === 0) yield;
    for (const [face, out, alongX] of [[z0, -1, true], [z1, 1, true], [x0, -1, false], [x1, 1, false]]) {
      const a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1;
      let from = 0, kind = "";
      for (let a = a0 + 0.025; ; a += 0.05) {
        // beside a small step in the wall the point 8 cm out is inside the step: then the point just off the face counts, so the edge is painted like the rest
        const far = inWall(alongX ? a : face + out * 0.08, alongX ? face + out * 0.08 : a) ? 0.03 : 0.08, u = alongX ? a : face + out * far, v = alongX ? face + out * far : a;
        const lk = a >= a1 || inWall(u, v) ? null : lookAt(u, v);
        const k = a >= a1 ? "" : wet.has(u, v) ? "bath" : lk === IND ? "plasteri" : lk === ORG ? "plastero" : lk && lobby(u, v) ? "wpanel" : "";
        if (k !== kind) {
          const to = Math.min(a1, a - 0.025);
          if (kind === "wpanel" && to - from > 0.1) {
            const n = Math.max(1, Math.round((to - from) / 0.9)), w = (to - from) / n, off = face + out * 0.009;
            put("dark", box, alongX ? (from + to) / 2 : face + out * 0.003, WH / 2, alongX ? face + out * 0.003 : (from + to) / 2, alongX ? to - from : 0.006, WH, alongX ? 0.006 : to - from);
            for (let i = 0; i < n; i++) { const mid = from + (i + 0.5) * w; put(kind, box, alongX ? mid : off, WH / 2, alongX ? off : mid, alongX ? w - 0.012 : 0.012, WH, alongX ? 0.012 : w - 0.012); }
          } else if (kind && kind !== "wpanel" && to - from > 0.02) { const mid = (from + to) / 2, off = face + out * 0.008; put(kind, box, alongX ? mid : off, WH / 2, alongX ? off : mid, alongX ? to - from : 0.016, WH, alongX ? 0.016 : to - from); }
          from = to; kind = k;
        }
        if (a >= a1) break;
      }
    }
  }

  {
    const M4 = new THREE.Matrix4(), L4 = new THREE.Matrix4(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), QX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    // where a door's leaf and its two lever handles stand, for how far open it is
    doors.swing = (door) => {
      const st = doorSets.get(door.set), k = door.open * door.open * (3 - 2 * door.open), H = DOOR_H - 0.06;
      M4.makeRotationY(door.shut + door.turn * k).setPosition(door.px, 0, door.pz);
      const place = (mesh, n, x, y, z, sx, sy, sz, q = Q0) => { L4.compose(V.set(x, y, z), q, S3.set(sx, sy, sz)).premultiply(M4); mesh.setMatrixAt(n, L4); };
      place(st.leaf, door.i, door.lf / 2, H / 2 + 0.01, 0, door.lf, H, 0.04);
      for (const e of [0, 1]) {
        const sg = e ? 1 : -1;
        place(st.lever, door.i * 2 + e, door.lf - 0.13, 1.0, sg * 0.045, 0.12, 0.018, 0.018);
        place(st.rose, door.i * 2 + e, door.lf - 0.075, 1.0, sg * 0.027, 0.022, 0.03, 0.022, QX);
      }
    };
    for (const key of ["min", "ind", "org"]) {   // the leaves and handles are drawn as instances, because they move
      const list = doors.filter((d) => d.set === key);
      if (!list.length) continue;
      const lk = SCHEME[key], mat = (name) => { const { own, ...o } = M[lk[name] || name]; return clipped(o); }, hm = mat("handle");
      const st = { leaf: new THREE.InstancedMesh(boardOf(list.reduce((a, d) => a + d.lf, 0) / list.length, DOOR_H - 0.06, 0.04), close(lk.door || "door", mat("door")), list.length), lever: new THREE.InstancedMesh(box, hm, list.length * 2), rose: new THREE.InstancedMesh(cyl, hm, list.length * 2) };
      for (const m of Object.values(st)) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
      doorSets.set(key, st);
      list.forEach((d, i) => { d.i = i; doors.swing(d); });
    }
  }

  // ---- showers. Where the sheet's shower head was read (L.showers), the shower stands round it. The others, whose
  // realistic pictures were made before, keep the place found for them: the corner or recess left clear by the basin,
  // the toilet and the door. How large each is, and its screen, are this site's own and indicative; the wall tile, the glass screen and the black shower fittings are the ones scheduled. ----
  {
    const { grid, nx, x0: gx, z0: gz, C } = wet;
    const fixt = L.pieces.filter(([k]) => k === "vanity" || k === "toilet" || k === "bath").map(([, x, z, w, d, back]) => {
      const [fx, fz] = FRONT[back], reach = 0.55;   // the fixture, and room to stand in front of it
      return [x - w / 2 + Math.min(0, fx * reach) - 0.05, z - d / 2 + Math.min(0, fz * reach) - 0.05, x + w / 2 + Math.max(0, fx * reach) + 0.05, z + d / 2 + Math.max(0, fz * reach) + 0.05];
    });
    // a shower round the head the sheet draws: out from its wall about a metre, and along the wall to whatever stops it
    const body = L.pieces.filter(([k]) => k === "vanity" || k === "toilet" || k === "bath").map(([, x, z, w, d]) => [x - w / 2 - 0.06, z - d / 2 - 0.06, x + w / 2 + 0.06, z + d / 2 + 0.06]);
    const round = (hx, hz, k) => {
      const go = (x, z, dx, dz, far) => {   // how far it is free that way, and what is there: 1 a wall or the glass, 0 nothing
        for (let t = 0, last = 0; t <= far + 0.001; t += 0.01) {
          const px = x + dx * t, pz = z + dz * t;
          if (inWall(px, pz)) return [t - 0.01, 1];
          if (within(body, px, pz)) return [t - 0.01, 0];
          if (grid[cellOf(px, pz)] === 2) last = t; else if (t - last > 0.16) return [last, 1];
        }
        return [far, 0];
      };
      const [ox, oz] = FRONT[k], back = go(hx, hz, -ox, -oz, 1), bx = hx - ox * back[0], bz = hz - oz * back[0], front = go(bx + ox * 0.02, bz + oz * 0.02, ox, oz, 1.3), deep = front[1] ? front[0] + 0.02 : Math.min(0.95, front[0] + 0.02);
      const side = (sg) => [0.12, 0.45, deep - 0.08].map((e) => go(bx + ox * e, bz + oz * e, oz * sg, -ox * sg, 0.8)).reduce((p, q) => (q[0] < p[0] ? q : p)), a = side(-1), b2 = side(1);
      for (const e of [a, b2]) if (!e[1]) e[0] = Math.min(e[0], 0.5);
      const p = [bx - oz * a[0], bz + ox * a[0]], q = [bx + oz * b2[0] + ox * deep, bz - ox * b2[0] + oz * deep], walled = [false, false, false, false], at4 = (dx, dz) => (dx < 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);
      walled[at4(-ox, -oz)] = true; walled[at4(ox, oz)] = !!front[1]; walled[at4(-oz, ox)] = !!a[1]; walled[at4(oz, -ox)] = !!b2[1];
      return { score: 0, walled, r: [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])] };
    };
    const cellOf = (x, z) => Math.floor((z - gz) / C) * nx + Math.floor((x - gx) / C);
    const wallAt = (x, z) => L.walls.find(([a, b2, c2, d]) => x > a && x < c2 && z > b2 && z < d);
    for (const room of wet.rooms) {
      const has = (x, z) => room.cells.includes(cellOf(x, z)), head = (L.showers || []).map(([x, z, k]) => [x + FRONT[k][0] * 0.35, z + FRONT[k][1] * 0.35, k]).find(([x, z]) => has(x, z));
      yield;
      if (!head && (room.cells.length * C * C < 2.6 || L.pieces.some(([k, x, z]) => k === "bath" && has(x, z)))) continue;   // a cloakroom has no shower, nor has a bathroom with a tub unless its sheet draws one
      let i0 = nx, i1 = 0, j0 = 1e9, j1 = 0;
      for (const k of room.cells) { const i = k % nx, j = (k - i) / nx; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
      const w = i1 - i0 + 1, h = j1 - j0 + 1, S = new Int32Array((w + 1) * (h + 1)), mine = new Uint8Array(w * h);
      for (const k of room.cells) { const i = k % nx, j = (k - i) / nx; mine[(j - j0) * w + (i - i0)] = 1; }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = gx + (i0 + i + 0.5) * C, z = gz + (j0 + j + 0.5) * C, free = mine[j * w + i] && !within(fixt, x, z) && !within(doorways, x, z) ? 1 : 0;
        S[(j + 1) * (w + 1) + i + 1] = free + S[j * (w + 1) + i + 1] + S[(j + 1) * (w + 1) + i] - S[j * (w + 1) + i];
      }
      const count = (a, b2, c2, d) => S[d * (w + 1) + c2] - S[b2 * (w + 1) + c2] - S[d * (w + 1) + a] + S[b2 * (w + 1) + a];
      const shut = (i, j) => { const gi = i0 + i, gj = j0 + j; return gi < 0 || gj < 0 || gi >= nx || gj * nx + gi >= grid.length || grid[gj * nx + gi] === 1; };
      const door = L.doors.map(([a, b2, c2, d]) => [(a + c2) / 2, (b2 + d) / 2]);
      let best = head && round(...head);
      if (!best) for (const [cw, ch] of [[18, 18], [18, 22], [22, 18], [18, 26], [26, 18], [18, 30], [30, 18], [16, 22], [22, 16], [16, 16]]) {
        if (best && cw * ch <= 16 * 22) break;   // the smaller sizes are only for a room where nothing larger fits
        for (let b2 = 0; b2 + ch <= h; b2++) for (let a = 0; a + cw <= w; a++) {
          if (count(a, b2, a + cw, b2 + ch) !== cw * ch) continue;
          const sides = [0, 0, 0, 0];   // how much of each side is against a wall: -x, +x, -z, +z
          for (let j = 0; j < ch; j++) { if (shut(a - 1, b2 + j)) sides[0]++; if (shut(a + cw, b2 + j)) sides[1]++; }
          for (let i = 0; i < cw; i++) { if (shut(a + i, b2 - 1)) sides[2]++; if (shut(a + i, b2 + ch)) sides[3]++; }
          const walled = [sides[0] >= ch * 0.9, sides[1] >= ch * 0.9, sides[2] >= cw * 0.9, sides[3] >= cw * 0.9], m = walled.filter(Boolean).length;
          if (m < 2) continue;
          const cx = gx + (i0 + a + cw / 2) * C, cz = gz + (j0 + b2 + ch / 2) * C, far = Math.min(3, ...door.map(([dx, dz]) => Math.hypot(dx - cx, dz - cz)));
          const score = cw * ch * C * C + m * 0.5 + far * 0.15;
          if (!best || score > best.score + 1e-6) best = { score, walled, r: [gx + (i0 + a) * C, gz + (j0 + b2) * C, gx + (i0 + a + cw) * C, gz + (j0 + b2 + ch) * C] };
        }
      }
      if (!best) continue;
      showers.push(best.r);
      const [X0, Z0, X1, Z1] = best.r, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, lx = X1 - X0, lz = Z1 - Z0;
      look = lookAt(cx, cz);
      at(0, 0);
      // side k of the shower: where its middle is, which way is out of the shower, and how long it is
      const SIDE = [[X0, cz, -1, 0, lz], [X1, cz, 1, 0, lz], [cx, Z0, 0, -1, lx], [cx, Z1, 0, 1, lx]], BACK = [3, 1, 0, 2];
      const faces = SIDE.map(([sx, sz, ox, oz], k) => {   // the face of the wall on that side, if a wall (and not the glass) is there
        if (!best.walled[k]) return null;
        const wl = [0, 0.25, -0.25].map((t) => wallAt(sx + ox * 0.07 + (oz ? t * lx : 0), sz + oz * 0.07 + (ox ? t * lz : 0))).find(Boolean);
        return wl ? (ox ? (ox < 0 ? wl[2] : wl[0]) : oz < 0 ? wl[3] : wl[1]) : null;
      });
      SIDE.forEach(([sx, sz, ox, oz, len], k) => {
        if (head && best.walled[k]) {   // the wall may step in or out along the shower: each stretch is tiled on its own face
          const near = (a) => { for (let t = -0.04; t < 0.42; t += 0.01) if (inWall(ox ? sx + ox * t : sx + a, ox ? sz + a : sz + oz * t)) return Math.round(t * 100); return null; };
          for (let a = -len / 2 + 0.01, from = -len / 2, was = near(a); ; a += 0.02) {
            const now = a > len / 2 ? undefined : near(a);
            if (now === was) continue;
            const to = Math.min(len / 2, a - 0.01), mid = (from + to) / 2;
            if (was !== null && to - from > 0.03) put("showerw", box, ox ? sx + ox * (was / 100 - 0.016) : sx + mid, WH / 2, ox ? sz + mid : sz + oz * (was / 100 - 0.016), ox ? 0.022 : to - from, WH, ox ? to - from : 0.022);
            if (now === undefined) break;
            from = to; was = now;
          }
          return;
        }
        if (faces[k] === null) return;
        const f = faces[k] - (ox || oz) * 0.011;   // tiles from floor to ceiling
        put("showerw", box, ox ? f : sx, WH / 2, ox ? sz : f, ox ? 0.022 : len, WH, ox ? len : 0.022);
      });
      // the glass screen: along the longest open side, leaving the way in clear
      const open = [0, 1, 2, 3].filter((k) => !best.walled[k]).sort((p, q) => SIDE[q][4] - SIDE[p][4]);
      if (open.length) {
        const k = open[0], [sx, sz, ox, oz, len] = SIDE[k], part = open.length > 1 ? len : Math.max(0.3, Math.min(len * 0.55, len - 0.62)), GH = 2.1;
        // if it is the only open side, the screen starts at one end and stops short of the other
        const mid = open.length > 1 ? 0 : (look === ORG && head?.[2] === 2 ? 1 : -1) * (len - part) / 2, px = sx - ox * 0.02 + (oz ? mid : 0), pz = sz - oz * 0.02 + (ox ? mid : 0);
        put("screen", box, px, GH / 2, pz, ox ? 0.01 : part, GH, ox ? part : 0.01);
        at(0, 0); { const m = Math.floor(part / 0.9) + 1; for (let i = 0; i < m; i++) for (const y of [0.54, 1.56]) { const t = ((i + 0.5) / m - 0.5) * part; stick("drops", px + (oz ? t : 0) - ox * 0.008, y, pz + (ox ? t : 0) - oz * 0.008, { way: Math.atan2(-ox, -oz), size: [part / m, 1.02], a: 0.42 }); } }
        put("mblack", box, px, GH + 0.008, pz, ox ? 0.02 : part, 0.016, ox ? part : 0.02); put("mblack", box, px, 0.008, pz, ox ? 0.02 : part, 0.016, ox ? part : 0.02);
        for (const e of [-1, 1]) put("mblack", box, px + (oz ? (e * part) / 2 : 0), GH / 2, pz + (ox ? (e * part) / 2 : 0), 0.016, GH, 0.016);
        solids.push(ox ? [px - 0.02, pz - part / 2, px + 0.02, pz + part / 2] : [px - part / 2, pz - 0.02, px + part / 2, pz + 0.02]);
      }
      // the shower itself, on a tiled wall: a riser with a square head over it, the mixer and a hand shower, and a long drain in the floor
      const on = head ? [2, 1, 3, 0][head[2]] : [0, 1, 2, 3].filter((k) => faces[k] !== null).sort((p, q) => SIDE[p][4] - SIDE[q][4])[0];
      if (on !== undefined && faces[on] !== null) {
        const [sx, sz, ox, oz, len] = SIDE[on], f = faces[on] - (ox || oz) * 0.022;
        at(ox ? f : sx, ox ? sz : f, TURN[BACK[on]]);
        c("mblack", 0, 0.98, 0.05, 0.011, 1.18); b("mblack", 0, 2.14, 0.2, 0.02, 0.02, 0.32); b("mblack", 0, 2.1, 0.31, 0.29, 0.014, 0.18);
        rod("mblack", 0, 1.0, 0.06, 0.021, 0.3); b("mblack", 0, 1.0, 0.025, 0.03, 0.03, 0.05); b("mblack", 0, 1.9, 0.025, 0.02, 0.02, 0.05);
        b("mblack", 0.1, 1.28, 0.06, 0.035, 0.2, 0.024); c("mblack", 0.1, 1.05, 0.06, 0.006, 0.24);
        b("steel", 0, 0.028, 0.1, Math.min(0.8, len - 0.1), 0.004, 0.05); stick("drain", 0, 0.0332, 0.1, { size: [Math.min(0.8, len - 0.1), 0.05] });
        at(cx, cz); stick("splashA", 0, 0.0325, 0, { rot: sx * 3, size: [Math.min(lx, 1) * 0.8, Math.min(lz, 1) * 0.8], a: 0.7 });
        at(0, 0);
      }
    }
    look = MIN;
  }

  // ---- bathroom windows: frosted, so nobody looks in and the window does not read as a way out to the balcony. The
  // bathrooms with a realistic picture keep the clear glass of that picture. ----
  {
    const own = wet.rooms.filter((r) => (L.showers || []).some(([x, z, k]) => r.cells.includes(Math.floor((z + FRONT[k][1] * 0.35 - wet.z0) / wet.C) * wet.nx + Math.floor((x + FRONT[k][0] * 0.35 - wet.x0) / wet.C)))), cells = new Set(own.flatMap((r) => r.cells));
    const wetAt = (x, z) => cells.has(Math.floor((z - wet.z0) / wet.C) * wet.nx + Math.floor((x - wet.x0) / wet.C));
    L.glass.forEach((p, i) => {
      const q = L.glass[(i + 1) % L.glass.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len, ry = Math.atan2(-uz, ux);
      if (len < 0.3) return;
      for (const sg of [1, -1]) for (let t = 0, from = -1; t <= len + 0.05; t += 0.05) {
        const okay = t <= len && wetAt(p[0] + ux * t - uz * sg * 0.14, p[1] + uz * t + ux * sg * 0.14);
        if (okay && from < 0) from = t;
        if (okay || from < 0) continue;
        const mid = (from + t) / 2;
        if (t - from > 0.2) put("frosted", box, p[0] + ux * mid - uz * sg * 0.05, WH / 2, p[1] + uz * mid + ux * sg * 0.05, t - from, WH - 0.1, 0.012, ry);
        from = -1;
      }
    });
  }

  // ---- curtains: at each end of every window wall of a home, a heavy drape drawn back with a sheer beside it ----
  {
    const home = (x, z) => L.units.some((u) => inside(u.poly, x, z));
    L.glass.forEach((p, i) => {
      const q = L.glass[(i + 1) % L.glass.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 1.4) return;
      const ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      const sg = indoors(mx - uz * 0.3, mz + ux * 0.3) ? 1 : -1, ix = -uz * sg, iz = ux * sg, ry = Math.atan2(-uz, ux);   // (ix, iz) points indoors
      const clear = (t) => { const x = p[0] + ux * t, z = p[1] + uz * t; return !inWall(x + ix * 0.16, z + iz * 0.16) && !inWall(x + ix * 0.3, z + iz * 0.3) && home(x + ix * 0.5, z + iz * 0.5); };
      const hang = (key, t, off, wid, thick) => put(key, pleats(wid, thick / 2, key === "sheer" ? 0.11 : 0.085), p[0] + ux * t + ix * off, (WH - 0.03) / 2, p[1] + uz * t + iz * off, 1, WH - 0.03, 1, ry);   // cloth in pleats, not a flat board
      for (let t = 0.05, from = -1; t <= len + 0.1; t += 0.1) {
        const okay = t < len && clear(t);
        if (okay && from < 0) from = t;
        if (!okay && from >= 0) {
          const to = t - 0.1, run = to - from;
          if (run >= 1.5) {
            const dw = Math.min(0.42, run * 0.15), organic = typeAt(p[0] + ux * (from + to) / 2 + ix * 0.6, p[1] + uz * (from + to) / 2 + iz * 0.6) === "1br", sw = organic ? run / 2 - dw - 0.02 : Math.min(0.34, run * 0.12);   // in the one-bedroom homes the sheers are drawn right across, as in the show home
            for (const e of [0, 1]) { hang("drape", e ? to - dw / 2 : from + dw / 2, 0.15, dw, 0.06); hang("sheer", e ? to - dw - sw / 2 - 0.02 : from + dw + sw / 2 + 0.02, 0.11, sw, 0.03); }
            put("frame", box, p[0] + ux * (from + to) / 2 + ix * 0.13, WH - 0.015, p[1] + uz * (from + to) / 2 + iz * 0.13, run, 0.02, 0.09, ry);   // the track they hang from
          }
          from = -1;
        }
      }
    });
  }

  // ---- lights in the ceiling: small recessed downlights in the homes, black spotlights standing off the studios' ceiling ----
  for (const u of L.units) {
    const xs = u.poly.map((p) => p[0]), zs = u.poly.map((p) => p[1]), studio = u.type === "studio";
    for (let x = Math.min(...xs) + 0.95; x < Math.max(...xs) - 0.5; x += 1.9) for (let z = Math.min(...zs) + 0.95; z < Math.max(...zs) - 0.5; z += 1.9) {
      if (!inside(u.poly, x, z) || !indoors(x, z) || (L.over && within(L.over, x, z)) || [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([ox, oz]) => inWall(x + ox, z + oz))) continue;
      lights.push([x, z]);
      if (studio) { put("black", lamp, x, WH - 0.055, z, 0.035, 0.11, 0.035); put("glow", lamp, x, WH - 0.113, z, 0.026, 0.004, 0.026); }
      else { put("white", lamp, x, WH - 0.004, z, 0.062, 0.008, 0.062); put("glow", lamp, x, WH - 0.01, z, 0.046, 0.004, 0.046); }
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
  const lifts = [], steel = close("steel", clipped(M.steel)), liftd = close("liftd", clipped(M.liftd));
  yield;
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
    for (let i = 0; i < 24; i++) b("glow", px + ((i % 3) - 1) * 0.034, 1.0 + Math.floor(i / 3) * 0.05, zf - 0.044, 0.02, 0.02, 0.006);
    // on the landing: the wall above the doors, their frame, the floor indicator and the call button
    b("plaster", 0, DOOR_H + 0.1, t / 2, ow, WH - DOOR_H - 0.1, t);
    b("liftd", 0, DOOR_H, t / 2 + 0.01, ow + 0.16, 0.1, t + 0.04); b("glow", 0, DOOR_H + 0.16, t + 0.035, ow + 0.16, 0.022, 0.07);
    for (const k of [-1, 1]) b("liftd", k * (ow / 2 + 0.04), 0, t / 2 + 0.01, 0.08, DOOR_H, t + 0.04);
    b("slate", 0, 0, t / 2, ow, 0.012, t + 0.1);
    b("black", 0, DOOR_H + 0.16, t + 0.014, 0.32, 0.11, 0.02); b("glow", 0, DOOR_H + 0.195, t + 0.026, 0.1, 0.04, 0.006);
    b("steel", ow / 2 + 0.3, 1.0, t + 0.008, 0.09, 0.22, 0.012); b("glow", ow / 2 + 0.3, 1.11, t + 0.016, 0.03, 0.03, 0.006);
    // the two door panels are meshes of their own, because they move
    const pair = new THREE.Group();
    pair.position.set(ox, 0, oz); pair.rotation.y = th;
    const panels = [-1, 1].map((k) => { const m = new THREE.Mesh(boardOf(ow / 2, DOOR_H, 0.04), liftd); m.scale.set(ow / 2, DOOR_H, 0.04); m.position.set(k * ow / 4, DOOR_H / 2, t / 2 - 0.02); m.castShadow = m.receiveShadow = true; m.userData.k = k; pair.add(m); return m; });
    group.add(pair);
    const pad = 0.05, gate = along ? [a0 - pad, Math.min(oz, oz + nz * t) , a1 + pad, Math.max(oz, oz + nz * t)] : [Math.min(ox, ox + nx * t), a0 - pad, Math.max(ox, ox + nx * t), a1 + pad];
    lifts.push({ service: !!service, out: [nx, nz], panels, ow, open: 0, hold: false, gate, door: [ox + nx * t, oz + nz * t], shaft: [x0, z0, x1, z1] });
  }
  at(0, 0);

  // skirting is one small box per wall, so it is drawn as instances rather than merged
  const skirt = new THREE.InstancedMesh(box, close("skirt", clipped(M.skirt)), L.walls.length), dummy = new THREE.Object3D();
  L.walls.forEach(([x0, z0, x1, z1], i) => { dummy.position.set((x0 + x1) / 2, 0.05, (z0 + z1) / 2); dummy.scale.set(x1 - x0 + 0.024, 0.1, z1 - z0 + 0.024); dummy.updateMatrix(); skirt.setMatrixAt(i, dummy.matrix); });
  skirt.receiveShadow = true;
  group.add(skirt);

  yield; stuck.build(clipped, group);
  let tris = 0;
  for (const key in bins) {
    yield;
    const bin = bins[key], geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(bin.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(bin.nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(bin.uv, 2));
    geo.setIndex(bin.idx);
    const { own, ...look } = M[key];
    const mesh = new THREE.Mesh(geo, key === "steel" ? steel : own ? clipped(look) : close(key, clipped(look)));
    mesh.castShadow = !/^(glow|light|cap|rug|rug2|ivory|art\d|shade|sheer|screen|tvpic)$/.test(key); mesh.receiveShadow = true; if (key === "sheer") mesh.userData.cloth = true;
    group.add(mesh);
    tris += bin.idx.length / 3;
  }

  // the lift doors part when a visitor walking the floor comes near, or stands in the car
  // caller: the lift a resident is using, held open for them
  function update(dt, x, z, walking, caller = null) {
    let moved = false;
    for (const door of doors) {
      const far = Math.hypot(x - door.at[0], z - door.at[1]);
      door.want = walking && far < (door.want ? 2.5 : 1.9) ? 1 : 0;
      if (door.open === door.want) continue;
      const gap = door.want - door.open;
      door.open += Math.sign(gap) * Math.min(Math.abs(gap), dt * 2.4);
      doors.swing(door); moved = true;
    }
    if (moved) for (const st of doorSets.values()) for (const m of Object.values(st)) m.instanceMatrix.needsUpdate = true;
    for (const lift of lifts) {
      const [x0, z0, x1, z1] = lift.shaft, near = walking && (Math.hypot(x - lift.door[0], z - lift.door[1]) < 2.3 || (x > x0 - 0.3 && x < x1 + 0.3 && z > z0 - 0.3 && z < z1 + 0.3));
      const to = (near || (walking && caller === lift)) && !lift.hold ? 1 : 0;
      if (lift.open === to) continue;
      lift.open = Math.abs(to - lift.open) < 0.01 ? to : lerp(lift.open, to, Math.min(1, dt * 3.2)); moved = true;
      for (const m of lift.panels) m.position.x = m.userData.k * (lift.ow / 4 + lift.open * lift.ow * 0.48);
    }
    return moved;
  }
  // closed doors stop a visitor like a wall does
  const gates = () => lifts.filter((l) => l.open < 0.7).map((l) => l.gate).concat(doors.filter((d) => d.open < 0.55).map((d) => d.gate));
  // the lift a visitor is standing in, holding its doors shut for the ride, and whether they have closed
  const car = (x, z) => lifts.findIndex(({ shaft: [x0, z0, x1, z1] }) => x > x0 + 0.12 && x < x1 - 0.12 && z > z0 + 0.12 && z < z1 - 0.12);
  const hold = (i, on) => { if (lifts[i]) lifts[i].hold = on; };
  const shut = (i) => !lifts[i] || lifts[i].open < 0.03;

  return { group, solids, showers, lights, plants, fridges, gates, update, lifts, car, hold, shut, tris };
}
