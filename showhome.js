// The one-bedroom homes, furnished as the one-bedroom show home was built (seen in the developer's own film of it): where
// the sofa, the desk, the console and the kitchen units stand, and what they are made of. Modelled by eye, so sizes of loose
// pieces are indicative. The film shows no TV; one hangs over each console, at the client's wish.
// The four homes mirror each other: A-807 is written out and the rest are its reflections.
import * as THREE from "./vendor/three.module.min.js";

// [kind, x, z, w, d, back] in plan metres, as in plans.js. `~` marks a home that is a mirror image.
const A807 = [
  ["lounge", 10.95, -6.25, 2.6, 0.94, 2], ["chaise", 10.14, -7.1, 0.98, 0.8, 2], ["turnlamp", 9.38, -6.03, 0.42, 0.42, 2],
  ["trays", 11.45, -7.72, 1.05, 0.64, 2], ["console", 10.6, -9.65, 2.7, 0.34, 0], ["desk", 12.93, -9.12, 0.52, 1.38, 1], ["swivel", 12.3, -9.12, 0.56, 0.56, 3],
  ["perch", 12.52, -5.99, 0.42, 0.34, 2],
  ["entry", 7.85, -9.8, 1.6, 0.05, 0], ["fridge", 7.15, -4.61, 0.9, 0.64, 2], ["kitchen", 6.66, -6.575, 0.62, 2.59, 3], ["penin", 7.68, -7.55, 1.42, 0.64, 2],
  ["redside", 10.1, -2.52, 0.44, 0.44, 2], ["redside", 12.12, -2.52, 0.44, 0.44, 2], ["console", 10.9, -5.32, 1.9, 0.3, 0, "bed"], ["tub", 12.62, -4.72, 0.78, 0.74, 0.5],
];
const GONE = /^(sofa|side|table|tv|counter|armchair)$/;
export function showPieces(pieces, tower) {
  if (tower !== 1) return pieces;
  const out = pieces.filter(([k, x, z]) => !(GONE.test(k) && z > -9.95 && z < 5.75 && ((x > 6.3 && x < 13.4) || (x < -5.72 && x > -12.82))));
  for (const hx of [0, 1]) for (const hz of [0, 1]) for (const [k, x, z, w, d, back, extra = ""] of A807)
    out.push([k, hx ? 0.58 - x : x, hz ? -4.2 - z : z, w, d, (hz ? 6 - (hx ? 4 - back : back) : hx ? 4 - back : back) % 4, extra + (hx ^ hz ? "~" : "")]);
  return out;
}

const geos = new Map(), kept = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
// a curved shell standing on the floor plan of an arc: the back of a tub chair, open towards +z
const shellGeo = (r, h, t, open) => kept(`sh${r},${h},${t},${open}`, () => {
  const pts = [], n = 10, k = t / 2;
  for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; pts.push(new THREE.Vector2(r + Math.cos(a) * k, h - k + Math.sin(a) * k)); }
  const prof = [new THREE.Vector2(r - k, 0), ...pts, new THREE.Vector2(r + k, 0)].reverse();
  return new THREE.LatheGeometry(prof, 28, open / 2, Math.PI * 2 - open);
});
// the woven lampshade over the bed: a wide brim that rises and falls, drawn in to a neck above and to a small opening below
export const wovenShade = () => kept("woven", () => {
  const rings = [[0.045, 0.2, 0], [0.13, 0.165, 0.1], [0.26, 0.085, 0.6], [0.37, 0.01, 1], [0.375, -0.005, 1], [0.29, -0.09, 0.5], [0.19, -0.15, 0.15], [0.1, -0.165, 0]], n = 48, pos = [], uv = [], idx = [];
  rings.forEach(([r, y, w], j) => { for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, f = Math.cos(a * 4), q = r * (1 + 0.09 * w * f); pos.push(Math.sin(a) * q, y + 0.03 * w * f, Math.cos(a) * q); uv.push(i / 4, j); } });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
});
// cloth hanging in pleats, `w` wide and one unit tall
export const pleats = (w, deep = 0.035, each = 0.13) => kept(`pl${w.toFixed(2)},${deep},${each}`, () => {
  const n = Math.max(2, Math.round(w / each)), g = new THREE.PlaneGeometry(w, 1, n * 6, 1), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), f = (x / w) * n * 2 * Math.PI, low = P.getY(i) < 0 ? 1.15 : 0.85; P.setZ(i, deep * low * (Math.sin(f) + 0.35 * Math.sin(f * 0.5 + 1.3) + 0.18 * Math.sin(f * 2.3))); }
  g.computeVertexNormals(); return g;
});
const spike = () => kept("spike", () => { const g = new THREE.ConeGeometry(1, 1, 5); g.translate(0, 0.5, 0); return g; });

// What the show home adds to the materials of fitout.js.
export const showMaterials = ({ wood, cloth, two, relief, T }) => ({
  mole: { color: "#b8ada2", roughness: 1, map: T.fabric, ...relief(T.fabric, 0.8) }, oat: { color: "#d8c7ae", roughness: 1, map: T.boucle, ...relief(T.boucle, 2.5) }, knit: { color: "#cdb8a2", roughness: 1, map: T.boucle, ...relief(T.boucle, 3) },
  flax: cloth("#dccbb6"), coral: { color: "#a2483f", roughness: 0.4, envMapIntensity: 0.5 }, chalk: { color: "#ece7da", roughness: 0.55 }, ebony: { color: "#1d1917", roughness: 0.5, envMapIntensity: 0.4 },
  walnuts: wood("#7a5a47"), rasp: { color: "#8e2740", roughness: 0.18, envMapIntensity: 0.8 }, smoke: { color: "#17181a", roughness: 0.05, metalness: 0.2, envMapIntensity: 1.1, transparent: true, opacity: 0.72, depthWrite: false },
  fridge: { color: "#1b1c1e", roughness: 0.28, metalness: 0.55, envMapIntensity: 0.8 }, stripe: { color: "#ffffff", roughness: 1, map: T.stripes }, oxblood: { color: "#47291f", roughness: 0.42, envMapIntensity: 0.5 },
  concrete: { color: "#cfc8bc", roughness: 0.9, map: T.cloud }, gilt: { color: "#b98a4a", roughness: 0.28, metalness: 0.85, envMapIntensity: 0.9 }, green: { color: "#6d8a63", roughness: 0.4 }, caned: { color: "#7a5038", roughness: 0.7, map: T.fabric, ...relief(T.fabric, 4) },
  showA: { color: "#ffffff", roughness: 0.9, map: T.showA, own: true }, showB: { color: "#ffffff", roughness: 0.9, map: T.showB, own: true }, lit: { color: "#fff3df", emissive: "#ffc987", emissiveIntensity: 0.95, roughness: 1 },
});
// the striped rug and the two pictures of the show home, painted here after the look of its own
export const showTextures = (drawn, rnd) => ({
  stripes: drawn(1024, 0, (g, n) => {
    const r = rnd(71), tones = ["#cdbda6", "#8b7664", "#d9ccb8", "#4f443d", "#b49e86", "#e0d6c6", "#6d5a4c", "#c4b098"];
    for (let y = 0; y < n; ) { const h = 5 + r() * 24; g.fillStyle = tones[Math.floor(r() * tones.length)]; g.fillRect(0, y, n, h + 1); y += h; }
    for (let i = 0; i < 5200; i++) { g.fillStyle = tones[Math.floor(r() * tones.length)]; g.globalAlpha = 0.25 + r() * 0.4; g.fillRect(r() * n, r() * n, 12 + r() * 80, 1 + r() * 2.5); }
    g.globalAlpha = 0.12; g.fillStyle = "#2a201a"; for (let x = 0; x < n; x += 6) g.fillRect(x, 0, 1.5, n); g.globalAlpha = 1;
  }),
  showA: drawn(512, 0, (g, n) => {
    const r = rnd(83); g.fillStyle = "#d9d2cb"; g.fillRect(0, 0, n, n);
    const blot = (x, y, w, h, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 16; i++) { const t = (i / 16) * 6.283, k = 0.78 + r() * 0.4, px = x + Math.cos(t) * w * k, py = y + Math.sin(t) * h * k; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.fill(); g.globalAlpha = 1; };
    for (const [x, y, w, h, c, a] of [[0.24, 0.24, 0.24, 0.2, "#c98f8c", 0.85], [0.62, 0.2, 0.26, 0.15, "#e7ddd4", 0.9], [0.3, 0.62, 0.26, 0.17, "#b76564", 0.8], [0.18, 0.86, 0.2, 0.12, "#8f3b41", 0.8], [0.66, 0.4, 0.15, 0.13, "#3c3a42", 0.92], [0.7, 0.68, 0.12, 0.19, "#4a464e", 0.9], [0.5, 0.84, 0.24, 0.1, "#dcb3ab", 0.85], [0.84, 0.86, 0.13, 0.11, "#c98f8c", 0.7], [0.46, 0.42, 0.1, 0.17, "#efe9e1", 0.9]]) blot(x * n, y * n, w * n, h * n, c, a);
    for (let i = 0; i < 240; i++) { g.globalAlpha = 0.1 + r() * 0.2; g.strokeStyle = ["#fff8f0", "#8f3b41", "#2f2c33", "#c59a5a"][Math.floor(r() * 4)]; g.lineWidth = 0.6 + r() * 3; const x = r() * n, y = r() * n; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 60, y + r() * 50, x + (r() - 0.5) * 90, y + (r() - 0.3) * 110); g.stroke(); }
    g.globalAlpha = 1;
  }),
  showB: drawn(512, 0, (g, n) => {
    const r = rnd(89), a = g.createLinearGradient(0, 0, n, n * 0.4); a.addColorStop(0, "#8f4a34"); a.addColorStop(0.52, "#b0603c"); a.addColorStop(0.55, "#d07d4c"); a.addColorStop(1, "#c98a62"); g.fillStyle = a; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) { g.globalAlpha = 0.03 + r() * 0.07; g.fillStyle = ["#5d2c20", "#efb489", "#7e3b2a", "#f0c7a2"][Math.floor(r() * 4)]; g.fillRect(r() * n - 30, r() * n, 20 + r() * 130, 1 + r() * 9); }
    g.globalAlpha = 0.35; g.fillStyle = "#6b3324"; g.fillRect(0, n * 0.62, n * 0.5, n * 0.02); g.globalAlpha = 1;
  }),
});

// The pieces, built with the helpers of fitout.js: each faces +z with its back at z = -D/2. `m` is -1 in a mirrored home.
export function showHome({ onTV, put, b, s, c, disc, rod, rrect, cone, ball, box, round32, soft, pillow, cover, vase, books, blade, WH, CUT_AT }) {
  const M = (extra) => (extra && extra.endsWith("~") ? -1 : 1);
  const frame = (x, y, z, w, h, art, key) => { put(key, box, x, y, z + 0.016, w, h, 0.032); put(art, box, x, y, z + 0.02, w - 0.03, h - 0.03, 0.032); };
  const candle = (x, y, z, h) => { c("gilt", x, y, z, 0.045, 0.012); c("gilt", x, y, z, 0.008, h); put("gilt", ball, x, y + h * 0.5, z, 0.02, 0.016, 0.02); c("gilt", x, y + h, z, 0.036, 0.01); c("chalk", x, y + h + 0.01, z, 0.012, 0.05); };
  const tray = (x, y, z, r) => { c("ebony", x, y, z, r, 0.012); put("ebony", cone(1, 0.96), x, y + 0.014, z, r * 1.02, 0.026, r * 1.02); c("smoke", x + r * 0.3, y + 0.012, z, r * 0.28, 0.07); c("chalk", x - r * 0.35, y + 0.012, z + r * 0.2, r * 0.22, 0.05); };
  const mushroom = (x, y, z, key, k = 1) => { c(key, x, y, z, 0.05 * k, 0.21 * k); put(key, ball, x, y + 0.25 * k, z, 0.115 * k, 0.085 * k, 0.115 * k); c("lit", x, y + 0.222 * k, z, 0.1 * k, 0.006); };
  const tv = (y, z, sw) => { put("black", box, 0, y, z + 0.03, sw, sw * 0.5625, 0.03); onTV(y - sw * 0.28125, z + 0.045, sw); };
  const hung = (W, D, y, h) => { const r = D / 2 - 0.01; b("walnuts", 0, y, -0.0, W - 2 * r, h, D - 0.02); for (const k of [-1, 1]) c("walnuts", k * (W / 2 - r), y, 0, r, h); b("dark", 0, y + h * 0.5, D / 2 - 0.012, W - 2 * r, 0.006, 0.006); for (const k of [-0.25, 0, 0.25]) b("dark", k * W, y + 0.01, D / 2 - 0.012, 0.005, h - 0.02, 0.006); };
  return {
    lounge(W, D, extra) {
      const m = M(extra), z0 = -D / 2;
      s("mole", 0, 0.03, 0.03, W, 0.38, D - 0.06, 0.12); s("mole", m * 0.12, 0.28, z0 + 0.19, W - 0.26, 0.44, 0.34, 0.16);
      s("mole", m * (W / 2 - 0.17), 0.24, 0.02, 0.34, 0.42, D - 0.1, 0.16);   // the back runs round the end by the lamp
      const p = (key, x, y, z, w, h, a, t) => put(key, pillow(), m * x, y, z, w, h, w * 0.92, m * a, t);
      p("oat", -0.62, 0.61, z0 + 0.45, 0.46, 0.15, 0.25, 1.15); p("knit", -0.92, 0.6, z0 + 0.5, 0.42, 0.14, -0.2, 1.05); p("caned", -0.78, 0.52, z0 + 0.66, 0.3, 0.12, 0.35, 0.95); p("oat", 0.2, 0.62, z0 + 0.46, 0.5, 0.16, -0.12, 1.2);
      frame(m * -0.05, 1.72, z0 - 0.005, 0.86, 1.1, "showA", "walnuts");
      // the rug under the sofa's front and the tables
      put("stripe", box, m * -0.25, 0.043, 1.4, 2.9, 0.012, 2.0);
    },
    chaise(W, D, extra) {
      const m = M(extra); s("mole", 0, 0.03, -0.06, W, 0.38, D + 0.12, 0.12);
      put("knit", cover(W + 0.01, -D / 2, D / 2 + 0.012, 0.25, 0.25, 77, 0.03, 0.012, { from: -0.24, to: 0.2, side: 0.24, lift: 0.024 }), m * 0.02, 0.43, 0, 1, 1, 1, m * 0.14);
    },
    turnlamp() {
      c("ebony", 0, 0, 0, 0.13, 0.03); let y = 0.03;
      for (const [r, h] of [[0.055, 0.12], [0.085, 0.1], [0.045, 0.05], [0.08, 0.13], [0.05, 0.05], [0.09, 0.1], [0.045, 0.05], [0.075, 0.14], [0.05, 0.05], [0.082, 0.1], [0.04, 0.08]]) { put("ebony", ball, 0, y + h / 2, 0, r, h * 0.62, r); c("ebony", 0, y, 0, r * 0.62, h); y += h; }
      c("ebony", 0, y, 0, 0.012, 0.1); put("lit", round32, 0, y + 0.24, 0, 0.21, 0.36, 0.21);
    },
    trays(W, D, extra) {
      const m = M(extra);
      b("walnuts", 0, 0.3, 0, W, 0.045, D); for (const k of [-1, 1]) put("walnuts", box, k * (W / 2 - 0.2), 0.15, 0, 0.05, 0.32, D * 0.72, 0, 0); b("walnuts", 0, 0.08, 0, W - 0.4, 0.04, D * 0.4);
      tray(m * -0.14, 0.345, 0.02, 0.17); candle(m * 0.32, 0.345, -0.12, 0.2); candle(m * 0.4, 0.345, 0.02, 0.12);
      const x = m * -0.44, z = 0.4;   // the black table beside it, a little higher
      b("ebony", x, 0.36, z, 0.6, 0.04, 0.48); for (const k of [-1, 1]) b("ebony", x + k * 0.22, 0, z, 0.05, 0.36, 0.38); tray(x, 0.4, z, 0.14);
    },
    console(W, D, extra) {
      const m = M(extra), bed = extra.startsWith("bed"), z0 = -D / 2, y = bed ? 0.4 : 0.34;
      hung(W, D, y, 0.19); tv(bed ? 1.22 : 1.28, z0, bed ? 1.05 : 1.4);
      if (bed) vase(m * (W / 2 - 0.3), y + 0.19, 0); else {
        const x = m * -(W / 2 - 0.32);   // a spiky ornament at one end, a bowl at the other
        for (let i = 0; i < 16; i++) put("ebony", spike(), x, y + 0.27, 0, 0.004, 0.11, 0.004, i * 2.4, 0.35 + (i % 5) * 0.55);
        put("chalk", cone(1, 0.5), -x, y + 0.22, 0, 0.12, 0.06, 0.12); books(-x - m * 0.4, y + 0.19, 0, 0.15);
      }
    },
    desk(W, D, extra) {
      const m = M(extra), y = 0.62;
      b("walnuts", 0, y, 0, W, 0.13, D); b("dark", 0, y + 0.02, D / 2 - 0.002, 0.005, 0.09, 0.006);
      const lx = m * -(W / 2 - 0.24), px = m * (W / 2 - 0.2), top = y + 0.13;
      c("gilt", lx, top, -0.06, 0.07, 0.014); for (const k of [-1, 1]) c("gilt", lx + k * 0.045, top, -0.06, 0.007, 0.26); put("gilt", ball, lx, top + 0.29, -0.06, 0.15, 0.09, 0.15); c("lit", lx, top + 0.268, -0.06, 0.13, 0.006);
      books(m * 0.02, top, 0.0, 0.2); c("chalk", m * 0.24, top, 0.06, 0.035, 0.08);
      put("ebony", cone(1, 0.8), px, top + 0.08, -0.06, 0.085, 0.16, 0.085);
      for (let i = 0; i < 22; i++) { const u = i / 22; put(i % 3 ? "leaf" : "leaf2", blade(8, 2, 0.16), px, top + 0.14, -0.06, 0.07, 0.42 - u * 0.12, 0.42 - u * 0.12, i * 2.4, -1.42 + u * 0.85); }
    },
    swivel(W, D, extra) {
      const m = M(extra);
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; put("ebony", box, Math.sin(a) * 0.14, 0.075, Math.cos(a) * 0.14, 0.035, 0.03, 0.28, a); put("ebony", ball, Math.sin(a) * 0.27, 0.03, Math.cos(a) * 0.27, 0.03, 0.03, 0.03); }
      c("ebony", 0, 0.08, 0, 0.026, 0.34); s("oxblood", 0, 0.42, 0.02, 0.5, 0.1, 0.48, 0.045); put("oxblood", shellGeo(0.25, 0.4, 0.06, 2.3), 0, 0.46, 0, 1, 1, 1, m * 0.25);
    },
    entry(W, D, extra) {
      const m = M(extra), px = m * 0.42, mx = m * -0.45, H = Math.min(2.55, WH - 0.1), z = -D / 2;
      b("walnuts", px, 0, z + 0.02, 0.74, H, 0.04); b("walnuts", px, H - 0.05, z + 0.03, 0.8, 0.05, 0.07);   // the arched timber panel by the door
      for (const [ox, y, h] of [[-0.18, 0.06, 0.95], [0.18, 0.4, 1.05], [-0.18, 1.2, 0.85], [0.18, 1.62, 0.5]]) { b("walnutd", px + ox, y, z + 0.045, 0.31, h, 0.03); put("walnutd", round32, px + ox, y + h, z + 0.045, 0.155, 0.03, 0.155, 0, Math.PI / 2); }
      b("frame", mx, 0.02, z + 0.012, 0.66, 2.02, 0.02); b("mirror", mx, 0.035, z + 0.018, 0.63, 1.99, 0.02);
    },
    kitchen(W, D, extra) {   // u runs from the shaft beside the fridge to the corner where the peninsula starts
      const m = M(extra), z0 = -D / 2, X = (u) => m * (u - W / 2), top = Math.min(WH - 0.32, 2.36), f = D / 2;
      const seg = (key, u0, u1, y, z, h, d) => b(key, X((u0 + u1) / 2), y, z, u1 - u0, h, d);
      const U = [0.28, 0.88, 1.36, W - 0.64];   // the oven from, to; the drawers to; the peninsula from. The hob and the sink stand where the sheet draws them
      // the units under the top: a narrow end, the oven, drawers, and a door under the sink
      seg("dark", 0, W, 0, -0.03, 0.1, D - 0.08); seg("rosa", 0, W, 0.1, 0, 0.76, D - 0.01); seg("dark", 0, W, 0.8, f - 0.006, 0.03, 0.012); seg("midnight", 0, W, 0.86, 0.008, 0.04, D + 0.016);
      for (const u of U) seg("dark", u - 0.003, u + 0.003, 0.12, f - 0.004, 0.66, 0.012);
      for (const y of [0.34, 0.57]) seg("dark", U[1] + 0.01, U[2] - 0.01, y, f - 0.004, 0.01, 0.012);
      const o = X((U[0] + U[1]) / 2); b("black", o, 0.14, f, 0.56, 0.5, 0.012); b("steel", o, 0.64, f, 0.56, 0.13, 0.012); rod("steel", o, 0.6, f + 0.045, 0.009, 0.46); for (const k of [-1, 0, 1]) disc("mblack", o + k * 0.12, 0.705, f + 0.014, 0.018, 0.016);
      b("black", o, 0.9, 0.01, 0.56, 0.008, 0.48); for (const kx of [-1, 1]) for (const kz of [-1, 1]) c("slate", o + kx * 0.13, 0.908, 0.01 + kz * 0.11, 0.075, 0.002);
      const k = X(1.7); b("mblack", k, 0.9, 0.04, 0.52, 0.006, 0.4); b("slate", k, 0.902, 0.04, 0.46, 0.006, 0.34); c("mblack", k, 0.9, z0 + 0.09, 0.016, 0.28); b("mblack", k, 1.16, z0 + 0.18, 0.024, 0.02, 0.2); b("mblack", k, 1.11, z0 + 0.27, 0.022, 0.06, 0.022);
      seg("sarti", 0, W, 0.9, z0 + 0.012, 0.56, 0.024);
      // wall cupboards: an open shelf under a plain door, a grooved pair over the hob, two of smoked glass in black frames, and a plain one
      const e = z0 + 0.35, G0 = 0.24, G1 = 0.9, G2 = 2.05, gw = G2 - G1, sy = 1.93;
      seg("rosa", 0, W, 1.46, z0 + 0.012, top - 1.46, 0.024);
      seg("rosa", 0, 0.02, 1.46, z0 + 0.175, sy - 1.46, 0.35); for (const y of [1.46, 1.68]) seg("rosa", 0, G0, y, z0 + 0.175, 0.02, 0.35); seg("rosa", 0, G0, sy, z0 + 0.175, top - sy, 0.35);
      seg("rosa", G0, G1, 1.46, z0 + 0.175, top - 1.46, 0.35); for (let u = G0; u < G1; u += 0.082) seg("dark", u, u + 0.006, 1.47, e, top - 1.48, 0.003);
      for (const y of [1.46, top - 0.02]) seg("dark", G1, G2, y, z0 + 0.175, 0.02, 0.35);
      for (const y of [1.76, 2.05]) { seg("smoke", G1 + 0.02, G2 - 0.02, y, z0 + 0.17, 0.008, 0.3); for (let i = 0; i < 6; i++) c(i % 2 ? "bowl" : "gilt", X(G1 + 0.17 + i * 0.16), y + 0.01, z0 + 0.2, 0.026, 0.11 + (i % 3) * 0.03); }
      seg("smoke", G1 + 0.01, G2 - 0.01, 1.48, e, top - 1.5, 0.006); for (const u of [G1, G1 + gw / 2 - 0.012, G2 - 0.024]) seg("mblack", u, u + 0.024, 1.46, e + 0.002, top - 1.46, 0.014); for (const y of [1.46, top - 0.024]) seg("mblack", G1, G2, y, e + 0.002, 0.024, 0.014);
      seg("rosa", G2, W, 1.46, z0 + 0.175, top - 1.46, 0.35); seg("steel", U[0], U[1], 1.435, z0 + 0.19, 0.025, 0.32);
      seg("glow", 0.04, W - 0.04, 1.446, z0 + 0.05, 0.01, 0.02);
      // on the worktop: canisters with copper lids, a board, the utensils, a white microwave in the corner
      for (const [u, r, h] of [[1.1, 0.045, 0.13], [1.21, 0.04, 0.09]]) { c("mblack", X(u), 0.9, z0 + 0.2, r, h); c("cognac", X(u), 0.9 + h, z0 + 0.2, r * 1.03, 0.016); }
      put("mblack", box, X(1.18), 1.08, z0 + 0.06, 0.18, 0.34, 0.016, 0, -0.12); put("walnuts", round32, X(1.03), 1.0, z0 + 0.1, 0.022, 0.2, 0.022);
      c("mblack", X(0.14), 0.9, z0 + 0.16, 0.04, 0.12); for (let i = 0; i < 4; i++) put("mblack", box, X(0.12 + i * 0.015), 1.09, z0 + 0.15 + (i % 2) * 0.02, 0.012, 0.2, 0.01, i, 0.12);
      const mw = X(W - 0.29); b("chalk", mw, 0.9, z0 + 0.24, 0.46, 0.26, 0.34); b("black", mw - m * 0.05, 0.925, z0 + 0.412, 0.33, 0.21, 0.008); b("steel", mw + m * 0.125, 0.93, z0 + 0.42, 0.014, 0.2, 0.02);
    },
    fridge(W, D, extra) {   // the black fridge in its own rose housing, against the bathroom wall beside its door; a closed filler on the shaft side
      const m = M(extra), top = Math.min(WH - 0.32, 2.36), f = D / 2, fx = m * (W / 2 - 0.355), L0 = m * (W / 2 - 0.011);
      b("rosa", L0, 0, 0, 0.022, top, D); b("rosa", -m * (0.355 - 0.02), 0, 0, W - 0.69, top, D); b("rosa", 0, 1.86, 0, W, top - 1.86, D); b("dark", 0, 1.88, f, 0.006, top - 1.9, 0.004);
      b("fridge", fx, 0.03, 0.01, 0.645, 1.8, D); b("dark", fx, 0.72, f + 0.01, 0.645, 0.012, 0.004); for (const [y, h] of [[0.42, 0.26], [0.78, 0.4]]) b("mblack", fx - m * 0.28, y, f + 0.026, 0.015, h, 0.02);
    },
    perch() {   // the small red table at the window end of the sofa, with two books and a cup
      c("coral", 0, 0, 0, 0.14, 0.018); c("coral", 0, 0.018, 0, 0.016, 0.5); s("coral", 0, 0.518, 0, 0.42, 0.022, 0.34, 0.01); books(-0.04, 0.54, 0, 0.2); c("ebony", 0.13, 0.54, 0.05, 0.035, 0.05);
    },
    penin(W, D, extra) {
      b("rosa", 0, 0.02, 0, W, 0.84, D - 0.03); b("midnight", 0, 0.86, 0, W + 0.02, 0.04, D + 0.02); b("dark", 0, 0, 0, W - 0.06, 0.03, D - 0.1);
      for (const k of [-1, 1]) {
        const x = k * W * 0.24;
        c("gilt", x, 0.9, 0.06, 0.16, 0.004); c("green", x, 0.904, 0.06, 0.13, 0.012); put("chalk", cone(1, 0.55), x, 0.945, 0.06, 0.08, 0.058, 0.08); c("smoke", x + 0.2, 0.9, -0.02, 0.034, 0.16);
        const y = 1.78; c("mblack", x, y + 0.13, 0, 0.004, WH - y - 0.13); c("walnuts", x, WH - 0.05, 0, 0.05, 0.05);   // the pendant: a drum of pale concrete under a black brim
        c("concrete", x, y - 0.06, 0, 0.082, 0.17); c("mblack", x, y + 0.075, 0, 0.15, 0.01); c("walnuts", x, y + 0.11, 0, 0.045, 0.04); c("lit", x, y - 0.066, 0, 0.066, 0.008);
      }
    },
    redside() { c("coral", 0, 0, 0, 0.15, 0.02); c("coral", 0, 0.02, 0, 0.075, 0.42); c("coral", 0, 0.44, 0, 0.225, 0.028); put("coral", cone(1.02, 1.02), 0, 0.472, 0, 0.225, 0.02, 0.225); mushroom(0, 0.482, 0, "chalk", 1.15); },
    tub() {
      s("sage", 0, 0.1, 0.04, 0.62, 0.32, 0.6, 0.12); put("sage", shellGeo(0.29, 0.62, 0.17, 3.5), 0, 0.1, 0.02, 1, 1, 1);   // no arms: the back only curves round behind
       c("ebony", 0, 0, 0.02, 0.24, 0.1);
      for (const k of [-1, 1]) { const a = 1.75, x = k * Math.sin(a) * 0.29, z = 0.02 + Math.cos(a) * 0.29; c("sage", x, 0.1, z, 0.085, 0.535); put("sage", ball, x, 0.635, z, 0.085, 0.085, 0.085); }
    },
    wardrobe(W, D, extra, m) {   // timber, a woven front, and smoked glass over lit shelves
      const H = Math.min(2.6, WH - 0.06), w = W / 3, f = D / 2, x = (i) => m * (i - 1) * w;
      b("walnutd", 0, 0, -0.02, W, H, D - 0.04); for (const i of [0, 1]) { b(i ? "caned" : "walnutd", x(i), 0.06, f - 0.012, w - 0.008, H - 0.08, 0.022); b("mblack", x(i) + m * (i ? -1 : 1) * (w / 2 - 0.03), 0.95, f + 0.008, 0.012, 0.5, 0.018); }
      b("ebony", x(2), 0.06, f - 0.016, w - 0.01, H - 0.08, 0.01); for (const y of [0.55, 1.05, 1.5, 1.95]) { b("walnuts", x(2), y, f - 0.008, w - 0.05, 0.02, 0.01); b("glow", x(2), y - 0.006, f - 0.006, w - 0.08, 0.005, 0.008); }
      b("smoke", x(2), 0.06, f, w - 0.01, H - 0.08, 0.006);
    },
    // the bed of the show home: a green frame and headboard between timber posts, sand-coloured linen, a knitted throw
    bed(W, D, wall) {
      const z0 = -D / 2, top = 0.5, seed = 41;
      s("sage", 0, 0.12, 0.05, W, 0.2, D - 0.06, 0.05); for (const kx of [-1, 1]) for (const kz of [-1, 1]) b("walnutd", kx * (W / 2 - 0.08), 0, 0.05 + kz * (D / 2 - 0.14), 0.05, 0.12, 0.05);
      s("sage", 0, 0.24, z0 + 0.06, W, 0.86, 0.09, 0.04); for (const k of [-1, 1]) c("walnutd", k * (W / 2 + 0.03), 0, z0 + 0.06, 0.028, 1.13);
      s("linen", 0, 0.28, 0.05, W - 0.09, 0.215, D - 0.2, 0.07);
      const dz = -D * 0.14; put("flax", cover(W + 0.01, dz, D / 2 + 0.012, 0.27, 0.27, seed, 0.032, 0.028), 0, top + 0.036, 0, 1, 1, 1); s("flax", 0, top + 0.008, dz + 0.1, W + 0.04, 0.07, 0.3, 0.034);
      put("knit", cover(W + 0.01, dz, D / 2 + 0.012, 0.27, 0.27, seed, 0.032, 0.028, { from: D * 0.12, to: D * 0.4, side: 0.3, lift: 0.026 }), 0, top + 0.036, 0, 1, 1, 1);
      for (const k of [-1, 1]) { const x = k * W * 0.25; put("flax", pillow(), x, top + 0.24, z0 + 0.2, W * 0.47, 0.15, 0.46, 0, 1.25); put("linenw", pillow(), x, top + 0.15, z0 + 0.38, W * 0.46, 0.17, 0.44, k * 0.05, 0.75); }
      if (wall) frame(wall.c, 1.78, z0 - wall.gap + 0.012, 1.15, 0.62, "showB", "gilt");
    },
  };
}
