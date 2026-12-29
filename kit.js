// What the shared rooms (club.js, lobby.js) are built from. Every piece is laid into a few long lists of coloured triangles,
// so a whole floor of furniture is drawn in a handful of calls however many pieces it has. Metres; y up, x and z along the
// plan; a turn of `rot` is the same as a three.js rotation.y. The furniture is modelled here; where each piece stands comes
// from the architect's sheets.
import * as THREE from "./vendor/three.module.min.js";
import { canvasTex } from "./scene.js?v=2";
import { tvPicture } from "./tvpic.js?v=1";

const colours = new Map(), rgb = (c) => { if (!colours.has(c)) { const q = new THREE.Color(c); colours.set(c, [q.r, q.g, q.b]); } return colours.get(c); };
// the plain shapes, one unit each, made once
const shapes = new Map();
const shape = (key, make) => { if (!shapes.has(key)) { const g = make(); shapes.set(key, { p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index.array }); g.dispose(); } return shapes.get(key); };
const BOX = () => shape("box", () => new THREE.BoxGeometry(1, 1, 1));
const CYL = (seg, r2) => shape("cyl" + seg + "/" + r2, () => new THREE.CylinderGeometry(r2, 1, 1, seg));
const BALL = (seg) => shape("ball" + seg, () => new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.65))));
const TORUS = (t, seg) => shape("tor" + t + "/" + seg, () => new THREE.TorusGeometry(1, t, 6, seg).rotateX(Math.PI / 2));
// a cushion: a box of this size with its edges rounded to radius r
const CUSHION = (w, h, d, r) => shape(`cu${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)},${r}`, () => {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], R = Math.min(r, ...half);
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)], at = q.map((v, k) => { const o = Math.round(v * 6); return Math.abs(o) === 3 ? Math.sign(o) * half[k] : Math.sign(o) * (half[k] - R); });
    const core = at.map((v, k) => Math.max(-half[k] + R, Math.min(half[k] - R, v))), off = at.map((v, k) => v - core[k]), l = Math.hypot(...off) || 1;
    p.setXYZ(i, ...core.map((v, k) => v + (off[k] / l) * R)); n.setXYZ(i, off[0] / l, off[1] / l, off[2] / l);
  }
  return g;
});

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

export class Kit {
  // map: where a point of the plan lies in the picture of the room's light, 0..1 each way
  constructor(map) { this.map = map; this.lists = new Map(); this.frames = [{ x: 0, y: 0, z: 0, rot: 0, s: 0, c: 1 }]; this.blocks = []; this.shades = []; }
  get f() { return this.frames[this.frames.length - 1]; }
  // a piece of its own frame: x, z where it stands, rot which way it is turned; +z is its front
  at(x, z, rot, make, y = 0) { const f = this.f, X = f.x + x * f.c + z * f.s, Z = f.z - x * f.s + z * f.c, r = f.rot + rot; this.frames.push({ x: X, y: f.y + y, z: Z, rot: r, s: Math.sin(r), c: Math.cos(r) }); make(this); this.frames.pop(); }
  list(m) { if (!this.lists.has(m)) this.lists.set(m, { p: [], n: [], c: [], l: [], i: [] }); return this.lists.get(m); }
  emit(m, T, sx, sy, sz, col) {   // M holds where the piece stands within the frame
    const wood = m === "timber"; if (wood) this.grain(T, sx, sy, sz);
    const L = this.list(m), f = this.f, e = M.elements, k0 = L.p.length / 3, [r, g, b] = rgb(col), { p, n, i } = T;
    for (let v = 0; v < p.length; v += 3) {
      const x = p[v] * sx, y = p[v + 1] * sy, z = p[v + 2] * sz, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      const a = n[v] / sx, h = n[v + 1] / sy, c = n[v + 2] / sz, A = e[0] * a + e[4] * h + e[8] * c, B = e[1] * a + e[5] * h + e[9] * c, C = e[2] * a + e[6] * h + e[10] * c, l = Math.hypot(A, B, C) || 1;
      const wx = f.x + X * f.c + Z * f.s, wz = f.z - X * f.s + Z * f.c;
      L.p.push(wx, f.y + Y, wz); L.n.push((A * f.c + C * f.s) / l, B / l, (-A * f.s + C * f.c) / l); L.c.push(r, g, b); L.l.push(...this.map(wx, wz));
    }
    for (let q = 0; q < i.length; q++) L.i.push(k0 + i[q]);
  }
  // timber: uv in metres, the grain along the longest side of each part, and no two parts cut from the same place
  grain(T, sx, sy, sz) {
    const L = this.list("timber"), { p, n } = T, S = [sx, sy, sz], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; L.u ||= []; for (let v = 0; v < p.length; v++) { const k = v % 3, q = p[v] * S[k]; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; }
    const d = hi.map((q, k) => q - lo[k]), a = d.indexOf(Math.max(...d)), j = L.p.length * 0.0137, ou = (j * 7.31) % 2.4, ov = (j * 3.17) % 2.4;
    for (let v = 0; v < p.length; v += 3) { const w = [0, 1, 2].map((k) => Math.abs(n[v + k])), f = w.indexOf(Math.max(...w)), [r, s] = [0, 1, 2].filter((k) => k !== f), g = f === a ? s : a, h = g === r ? s : r; L.u.push(p[v + h] * S[h] + ou, p[v + g] * S[g] + ov); }
  }
  set(x, y, z, rot = 0, tilt = 0, roll = 0) { M.compose(V.set(x, y, z), Q.setFromEuler(E.set(tilt, rot, roll, "YXZ")), ONE); }
  box(x, y, z, w, h, d, col, o = {}) { this.set(x, y + h / 2, z, o.rot, o.tilt, o.roll); this.emit(o.m || "matte", BOX(), w, h, d, col); }                         // y: its underside
  soft(x, y, z, w, h, d, col, o = {}) { this.set(x, y + h / 2, z, o.rot, o.tilt, o.roll); this.emit(o.m || "cloth", CUSHION(w, h, d, o.r ?? 0.06), 1, 1, 1, col); }
  cyl(x, y, z, r, h, col, o = {}) { this.set(x, y + h / 2, z); this.emit(o.m || "matte", CYL(o.seg || 16, o.top ?? 1), r, h, r, col); }
  // a round bar from a to b
  bar(a, b, r, col, o = {}) { V.set(...a); W.set(...b).sub(V); const l = W.length(); Q.setFromUnitVectors(UP, W.normalize()); M.compose(V.addScaledVector(W, l / 2), Q, ONE); this.emit(o.m || "metal", CYL(o.seg || 8, 1), r, l, r, col); }
  pipe(pts, r, col, o) { for (let i = 0; i + 1 < pts.length; i++) this.bar(pts[i], pts[i + 1], r, col, o); }
  // a wheel or plate standing on its edge: its axis along `way` (a bearing on plan)
  disc(x, y, z, r, t, way, col, o = {}) { const s = Math.sin(way) * t / 2, c = Math.cos(way) * t / 2; this.bar([x - s, y, z - c], [x + s, y, z + c], r, col, { seg: 20, m: "matte", ...o }); }
  ball(x, y, z, r, col, o = {}) { this.set(x, y, z); this.emit(o.m || "matte", BALL(o.seg || 14), r, r * (o.flat || 1), r, col); }
  hoop(x, y, z, r, t, col, o = {}) { this.set(x, y, z, 0, o.tilt || 0, o.roll || 0); this.emit(o.m || "metal", TORUS(+(t / r).toFixed(3), o.seg || 32), r, r, r, col); }
  // part of a ring, from bearing a0 to a1 (0 along +z, a quarter turn along +x), standing `h` high from y
  arc(x, y, z, ri, ro, a0, a1, h, col, o = {}) {
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * (o.fine || 5))), p = [], nn = [], idx = [], P = (a, r) => [Math.sin(a) * r, Math.cos(a) * r], flat = o.lean || 0;
    const quad = (a, b, c, d, u) => { const k = p.length / 3; for (const q of [a, b, c, d]) p.push(...q); for (let q = 0; q < 4; q++) nn.push(...(Array.isArray(u[0]) ? u[q] : u)); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, [ax, az] = P(a, ri), [bx, bz] = P(b, ri), [cx, cz] = P(b, ro), [dx, dz] = P(a, ro), [ex, ez] = P(b, ro + flat), [gx, gz] = P(a, ro + flat), [jx, jz] = P(a, ri + flat), [kx, kz] = P(b, ri + flat), na = P(a, 1), nb = P(b, 1);
      quad([jx, h, jz], [gx, h, gz], [ex, h, ez], [kx, h, kz], [0, 1, 0]);
      quad([dx, 0, dz], [cx, 0, cz], [ex, h, ez], [gx, h, gz], [[na[0], 0, na[1]], [nb[0], 0, nb[1]], [nb[0], 0, nb[1]], [na[0], 0, na[1]]]);
      quad([bx, 0, bz], [ax, 0, az], [jx, h, jz], [kx, h, kz], [[-nb[0], 0, -nb[1]], [-na[0], 0, -na[1]], [-na[0], 0, -na[1]], [-nb[0], 0, -nb[1]]]);
    }
    for (const [a, s] of [[a0, -1], [a1, 1]]) { const [ax, az] = P(a, ri), [dx, dz] = P(a, ro), [gx, gz] = P(a, ro + flat), [jx, jz] = P(a, ri + flat), u = [Math.cos(a) * s, 0, -Math.sin(a) * s]; if (s < 0) quad([ax, 0, az], [dx, 0, dz], [gx, h, gz], [jx, h, jz], u); else quad([dx, 0, dz], [ax, 0, az], [jx, h, jz], [gx, h, gz], u); }
    this.set(x, y, z); this.emit(o.m || "cloth", { p, n: nn, i: idx }, 1, 1, 1, col);
  }
  // surfaces that wear a picture `bay` metres across: a wall from a to b (going east its front is to the south), a level piece, a leaf
  flat(m, pts, n, uv, col = "#ffffff") { const L = this.list(m), k = L.p.length / 3, [r, g, b] = rgb(col); L.u ||= []; pts.forEach((p, q) => { L.p.push(...p); L.n.push(...n); L.c.push(r, g, b); L.l.push(...this.map(p[0], p[2])); L.u.push(...uv[q]); }); return k; }
  wall(m, a, b, y0, y1, bay = 1, high = bay, col) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], k = this.flat(m, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], n, [[0, y0 / high], [l / bay, y0 / high], [l / bay, y1 / high], [0, y1 / high]], col); this.list(m).i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  level(m, ring, y, bay = 1, up = true, holes = []) { const v = (p) => new THREE.Vector2(p[0], -p[1]), area = ring.reduce((t, p, i) => { const q = ring[(i + 1) % ring.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0), pts = area < 0 ? ring : [...ring].reverse(), all = [...pts, ...holes.flat()]; const k = this.flat(m, all.map(([x, z]) => [x, y, z]), [0, up ? 1 : -1, 0], all.map(([x, z]) => [x / bay, -z / bay])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts.map(v), holes.map((h) => h.map(v)))) { if (up) this.list(m).i.push(k + a, k + b, k + c); else this.list(m).i.push(k + a, k + c, k + b); } }
  card(m, x, y, z, s, rot, tilt, col, [u, v, w] = [0, 0, 1]) { E.set(tilt, rot, 0, "YXZ"); const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { V.set(a * s, b * s, 0).applyEuler(E); return [x + V.x, y + V.y, z + V.z]; }); V.set(0, 0, 1).applyEuler(E); const k = this.flat(m, P, [V.x, V.y, V.z], [[u, v], [u + w, v], [u + w, v + w], [u, v + w]], col); this.list(m).i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  // a strip along a line of points, its joints rounded off by eye: walls that bend, desks, screens. t thick, from y0 to y1.
  // m: a list that wears a picture (bay metres across), or one of plain colours if bay is 0
  ribbon(m, pts, t, y0, y1, col = "#ffffff", { bay = 0, high = bay, top = true, block = true } = {}) {
    const n = pts.length, N = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const f = this.f, T = (x, z) => [f.x + x * f.c + z * f.s, f.z - x * f.s + z * f.c], L = this.list(m), C = rgb(col); if (bay) L.u ||= [];
    const v = (x, y, z, nx, ny, nz, u, w) => { const [X, Z] = T(x, z); L.p.push(X, f.y + y, Z); L.n.push(nx * f.c + nz * f.s, ny, -nx * f.s + nz * f.c); L.c.push(...C); L.l.push(...this.map(X, Z)); if (bay) L.u.push(u, w); };
    for (const s of [1, -1]) { let d = 0; const k = L.p.length / 3; pts.forEach((p, i) => { if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); const [a, b] = N[i], x = p[0] + a * s * t / 2, z = p[1] + b * s * t / 2; v(x, y0, z, a * s, 0, b * s, (s * d) / bay, y0 / high); v(x, y1, z, a * s, 0, b * s, (s * d) / bay, y1 / high); }); for (let i = 0; i + 1 < n; i++) { const q = k + i * 2; if (s > 0) L.i.push(q, q + 2, q + 3, q, q + 3, q + 1); else L.i.push(q, q + 3, q + 2, q, q + 1, q + 3); } }
    if (top) { const k = L.p.length / 3; pts.forEach((p, i) => { const [a, b] = N[i]; for (const s of [1, -1]) v(p[0] + a * s * t / 2, y1, p[1] + b * s * t / 2, 0, 1, 0, p[0] / (bay || 1), p[1] / (bay || 1)); }); for (let i = 0; i + 1 < n; i++) { const q = k + i * 2; L.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    for (const [i, s] of [[0, -1], [n - 1, 1]]) { const [a, b] = N[i], p = pts[i], k = L.p.length / 3, e = [b * s, -a * s]; for (const [q, y] of [[1, y0], [-1, y0], [-1, y1], [1, y1]]) v(p[0] + a * q * t / 2, y, p[1] + b * q * t / 2, e[0], 0, e[1], q > 0 ? 0 : t / (bay || 1), y / (high || 1)); if (s < 0) L.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else L.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    if (block) for (let i = 0; i + 1 < n; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 0.01) this.block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l + 0.02, t, Math.atan2(-(b[1] - a[1]), b[0] - a[0])); }
  }
  // a glass front from a to b: posts about `bay` apart, a sill, a head at y1; `door` [from, to] in metres along it stands open towards `out`
  front(a, b, y1, { bay = 1.5, door = null, out = null, col = "#3a251a", head = 2.4, shut = false } = {}) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, rot = Math.atan2(-uz, ux), P = (t) => [a[0] + ux * t, a[1] + uz * t], m = { m: "frame", rot };
    for (const [s, e] of door ? [[0, door[0]], [door[1], l]] : [[0, l]]) { if (e - s < 0.05) continue; const c = Math.max(1, Math.round((e - s) / bay)); this.wall("pane", P(s), P(e), 0.1, y1); for (let i = 0; i <= c; i++) { const [x, z] = P(s + ((e - s) * i) / c); this.box(x, 0, z, 0.06, y1, 0.15, col, m); } const [x, z] = P((s + e) / 2); this.box(x, 0, z, e - s, 0.1, 0.15, col, m); this.block(x, z, e - s, 0.2, rot); }
    { const [x, z] = P(l / 2); this.box(x, y1 - 0.08, z, l, 0.1, 0.16, col, m); }
    if (door) { const w = door[1] - door[0], [x, z] = P((door[0] + door[1]) / 2), way = Math.atan2(...out); this.box(x, head, z, w, 0.08, 0.16, col, m); this.wall("pane", P(door[0]), P(door[1]), head + 0.08, y1); if (shut) this.block(x, z, w, 0.2, rot);
      for (const e of [0, 1]) { const [hx, hz] = P(e ? door[1] - 0.04 : door[0] + 0.04), wl = w / 2 - 0.045, turn = shut ? Math.atan2(ux * (e ? -1 : 1), uz * (e ? -1 : 1)) : way; this.at(hx, hz, turn, () => { for (const z of [0.03, wl]) this.box(0, 0.02, z, 0.05, head - 0.04, 0.06, col, { m: "frame" }); for (const y of [0.02, head - 0.1]) this.box(0, y, wl / 2, 0.05, 0.08, wl, col, { m: "frame" }); for (const u of [-1, 1]) this.bar([u * 0.06, 0.7, wl - 0.12], [u * 0.06, 1.6, wl - 0.12], 0.014, "#c4c7c9"); const f = this.f; this.wall("pane", [f.x + f.s * 0.05, f.z + f.c * 0.05], [f.x + f.s * wl, f.z + f.c * wl], 0.1, head - 0.1); }); } }
  }
  // what a visitor walks round: a box w by d; and the soft shade it leaves on the floor
  block(x, z, w, d, rot = 0) { const f = this.f, r = f.rot + rot; this.blocks.push([f.x + x * f.c + z * f.s, f.z - x * f.s + z * f.c, w / 2, d / 2, Math.sin(r), Math.cos(r)]); }
  shade(x, z, w, d, k = 0.5, rot = 0) { const f = this.f; this.shades.push([f.x + x * f.c + z * f.s, f.y, f.z - x * f.s + z * f.c, w, d, f.rot + rot, k]); }
  // everything as meshes: mats = { list name: material }
  build(mats, group) {
    for (const [name, L] of this.lists) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(L.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(L.c, 3)); g.setAttribute("uv1", new THREE.Float32BufferAttribute(L.l, 2)); if (L.u) g.setAttribute("uv", new THREE.Float32BufferAttribute(L.u, 2)); g.setIndex(L.i);
      const m = new THREE.Mesh(g, mats[name]); m.name = name; m.receiveShadow = !/^(glow|tvpic)$/.test(name); group.add(m);
    }
    if (this.shades.length) {
      const p = [], u = [], c = [], i = [];
      for (const [x, y, z, w, d, rot, k] of this.shades) { const n = p.length / 3, s = Math.sin(rot), q = Math.cos(rot); for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) { const X = a * w / 2, Z = b * d / 2; p.push(x + X * q + Z * s, y + 0.022 + (n % 5) * 0.0006, z - X * s + Z * q); u.push((a + 1) / 2, (b + 1) / 2); c.push(1, 1, 1, k); } i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 4)); g.setIndex(i);
      const m = new THREE.Mesh(g, mats.shade); m.renderOrder = 1; m.userData.unseen = true; group.add(m);
    }
  }
}

// a soft-edged square, for the shade under things
export const shadeTex = () => canvasTex(64, 64, (g) => { const d = g.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const e = (v) => { const t = Math.min(1, Math.min(v, 63 - v) / 20); return t * t * (3 - 2 * t); }, k = (y * 64 + x) * 4; d.data[k + 3] = 255 * e(x) * e(y); } g.putImageData(d, 0, 0); });
const TAU = Math.PI * 2;
// The materials a room is made of, and the makers of more: std() a surface lit by the room's own light, tex() one with a picture.
export function dress({ light, planes, glows, small, day = 1.5, eve = 2.1, traced = null }) {
  const q = small ? 0.5 : 1, rnd = (v) => () => ((v = (v * 1664525 + 1013904223) >>> 0) / 4294967296), wrap = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const pic = (w, h, draw) => wrap(canvasTex(w * q, h * q, (g) => { g.scale(q, q); draw(g, rnd(w + h * 3)); }));
  const std = (o) => { const m = new THREE.MeshStandardMaterial({ clippingPlanes: planes, envMapIntensity: 0.12, lightMap: light, lightMapIntensity: 1, ...o }); glows.push([{ set emissiveIntensity(v) { m.lightMapIntensity = v; } }, day, eve]); traced?.on(m); return m; };
  const tex = (w, h, draw, o = {}) => std({ map: pic(w, h, draw), roughness: 0.85, ...o });
  const speck = (g, r, w, h, count, cols, a = 1, b = 2) => { for (let i = 0; i < count; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(r() * w, r() * h, a + r() * b, a + r() * b); } };
  const mats = {
    matte: std({ vertexColors: true, roughness: 0.88 }), cloth: std({ vertexColors: true, roughness: 0.96 }), satin: std({ vertexColors: true, roughness: 0.45, envMapIntensity: 0.3 }), metal: std({ vertexColors: true, roughness: 0.34, metalness: 0.55, envMapIntensity: 0.55 }), frame: std({ vertexColors: true, roughness: 0.42, metalness: 0.45, envMapIntensity: 0.5 }),
    timber: std({ vertexColors: true, roughness: 0.55, envMapIntensity: 0.3 }), paint: std({ vertexColors: true, roughness: 0.92 }), vinyl: std({ vertexColors: true, roughness: 0.55, envMapIntensity: 0.3 }), step: std({ vertexColors: true, roughness: 0.9 }),   // joinery; painted walls; the pads of the machines; bare stairs
    mirror: std({ vertexColors: true, roughness: 0.06, metalness: 0.9, envMapIntensity: 0.6 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: planes }), tvpic: new THREE.MeshBasicMaterial({ map: tvPicture(), vertexColors: true, color: "#e6e6e6", clippingPlanes: planes }),
    shade: new THREE.MeshBasicMaterial({ map: shadeTex(), vertexColors: true, color: "#000000", transparent: true, depthWrite: false, clippingPlanes: planes }),
    pane: new THREE.MeshStandardMaterial({ color: "#dfeaec", roughness: 0.05, metalness: 0, envMapIntensity: 0.35, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: planes }),
  };
  for (const n in mats) mats[n].name = "room:" + n;
  return { std, tex, pic, speck, mats, rnd };
}
// ---- Path-traced light ----
// The light of these rooms was traced beforehand, on a computer, not in the visitor's browser: from every point of
// a grid through the room, and from every few centimetres of its floor, rays were followed as they bounce between walls, floor and
// furniture until they found the sky, the sun or a lamp. What came of it is kept in two small pictures: what falls on a surface
// from each of the six ways, by day and from the lamps apart, so that the evening can be mixed from both. Until they are here the
// painted plan of the light serves. The lamps' strengths are this site's own estimate.
// info: {box: [x, y, z, w, h, d], n: [across, up, along], top: [day, lamps]} as the tracer gave them; day, eve: how bright, [daylight, lamps]
export function tracedLight(name, info, { glows, day, eve }) {
  const [nx, ny, nz] = info.n, B = info.box, u = { rVolD: { value: null }, rVolL: { value: null }, rFloor: { value: null }, rFrom: { value: new THREE.Vector3(B[0], B[1], B[2]) }, rSize: { value: new THREE.Vector3(B[3], B[4], B[5]) }, rNy: { value: ny }, rMix: { value: new THREE.Vector2() }, rOn: { value: 0 } };
  let ready = false, asked = false; glows.push([{ set emissiveIntensity(t) { if (!ready) return; u.rOn.value = Math.min(1, u.rOn.value + 0.05); if (T.shade) T.shade.opacity = 1 - 0.7 * u.rOn.value; u.rMix.value.set((day[0] + (eve[0] - day[0]) * t) * info.top[0], (day[1] + (eve[1] - day[1]) * t) * info.top[1]); } }, 0, 1]);
  const pixels = async (f) => { const i = new Image(); i.src = f; await i.decode(); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
  const T = { uniforms: u,
    load() { if (asked) return; asked = true; Promise.all([pixels(`media/light-${name}.webp?v=1`), pixels(`media/light-${name}-floor.webp?v=1`)]).then(([v, f]) => {
      for (const [k, half] of [["rVolD", 0], ["rVolL", 1]]) { const D = new Uint8Array(nx * nz * ny * 6 * 4); for (let w = 0; w < 6; w++) for (let h = 0; h < ny; h++) for (let j = 0; j < nz; j++) { const a = (((half * 6 + w) * nz + j) * nx * ny + h * nx) * 4; D.set(v.data.subarray(a, a + nx * 4), ((w * ny + h) * nz + j) * nx * 4); } const t = new THREE.Data3DTexture(D, nx, nz, ny * 6); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; u[k].value = t; }
      const t = new THREE.DataTexture(new Uint8Array(f.data.buffer), f.width, f.height); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; u.rFloor.value = t; ready = true; }).catch(() => {}); },
    on(m) {
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRoom, vFaces;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoom = position; vFaces = normal;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
          precision highp sampler3D; varying vec3 vRoom, vFaces; uniform sampler3D rVolD, rVolL; uniform sampler2D rFloor; uniform vec3 rFrom, rSize; uniform float rNy, rOn; uniform vec2 rMix;
          vec3 rWay( vec3 q, float way ) { vec3 u = vec3( q.xz, ( way * rNy + clamp( q.y * rNy, 0.5, rNy - 0.5 ) ) / ( 6.0 * rNy ) ); vec3 a = textureLod( rVolD, u, 0.0 ).rgb, b = textureLod( rVolL, u, 0.0 ).rgb; return a * a * rMix.x + b * b * rMix.y; }`)
          .replace("#include <lights_fragment_maps>", THREE.ShaderChunk.lights_fragment_maps.replace("irradiance += lightMapIrradiance;", `
          float rHere = rOn${info.till ? ` * ( 1.0 - step( vRoom.x, ${info.till[2].toFixed(2)} ) * smoothstep( ${info.till[0].toFixed(2)}, ${info.till[1].toFixed(2)}, vRoom.z ) )` : ""};   // the traced part of the room; beyond it the painted plan serves
          if ( rHere > 0.0 ) {
            vec3 tN = normalize( vFaces ) * ( gl_FrontFacing ? 1.0 : - 1.0 ), tQ = ( vRoom + tN * 0.24 - rFrom ) / rSize, tW = tN * tN;
            vec3 tE = tW.x * rWay( tQ, tN.x > 0.0 ? 0.0 : 1.0 ) + tW.y * rWay( tQ, tN.y > 0.0 ? 2.0 : 3.0 ) + tW.z * rWay( tQ, tN.z > 0.0 ? 4.0 : 5.0 );
            float tF = step( 0.7, tN.y ) * ( 1.0 - smoothstep( 0.07, 0.13, vRoom.y ) );
            if ( tF > 0.0 ) { vec2 tU = clamp( ( vRoom.xz - rFrom.xz ) / rSize.xz, 0.002, 0.998 ) * vec2( 1.0, 0.5 ); tU.y = clamp( tU.y, 0.002, 0.498 ); vec3 a = textureLod( rFloor, tU, 0.0 ).rgb, b = textureLod( rFloor, tU + vec2( 0.0, 0.5 ), 0.0 ).rgb; tE = mix( tE, a * a * rMix.x + b * b * rMix.y, tF ); }
            irradiance = mix( irradiance + lightMapIrradiance, irradiance * 0.12 + tE * 3.14159, rHere );
          } else irradiance += lightMapIrradiance;`).replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "iblIrradiance += getIBLIrradiance( geometryNormal ) * ( 1.0 - 0.85 * rHere );"));
      };
      m.customProgramCacheKey = () => "traced" + (info.till || ""); return m;
    } };
  return T;
}
// The light of a room, painted on its plan: grey overall, brighter towards the glass and under each lamp, darker along the walls.
// box: [x0, z0, width, depth]; glass: lines of windows; lamps: [x, z, reach, strength]; walls: lines [ax, az, bx, bz]
export function lightPlan([x0, z0, w, d], { glass = [], lamps = [], walls = [], base = 0.3, px = 512 }) {
  const t = canvasTex(px, Math.round((px * d) / w), (g) => {
    const m = px / w; g.setTransform(m, 0, 0, m, -x0 * m, -z0 * m); const v = Math.round(base * 255); g.fillStyle = `rgb(${v},${Math.round(v * 0.96)},${Math.round(v * 0.9)})`; g.fillRect(x0, z0, w, d); g.lineCap = "butt"; g.globalCompositeOperation = "lighter";
    for (const [reach, k] of [[7, 0.05], [4.6, 0.06], [2.8, 0.07], [1.5, 0.08]]) { g.strokeStyle = `rgba(226,238,255,${k})`; g.lineWidth = reach * 2; for (const [a, b, c, e] of glass) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); } }
    for (const [x, z, r, k] of lamps) { const f = g.createRadialGradient(x, z, 0, x, z, r); f.addColorStop(0, `rgba(255,226,184,${k})`); f.addColorStop(0.45, `rgba(255,218,170,${k * 0.45})`); f.addColorStop(1, "rgba(255,214,160,0)"); g.fillStyle = f; g.fillRect(x - r, z - r, r * 2, r * 2); }
    g.globalCompositeOperation = "source-over"; for (const [reach, k] of [[0.7, 0.1], [0.4, 0.13], [0.16, 0.18]]) { g.strokeStyle = `rgba(20,12,8,${k})`; g.lineWidth = reach * 2; for (const [a, b, c, e] of walls) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); } }
  });
  t.channel = 1; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

// ---- furniture ----  each stands at the middle of its frame, its front to +z
export const F = {
  // a chair on four legs, with a woven back
  chair(k, col = "#d9d2c6", leg = "#2b211b") { k.soft(0, 0.42, 0, 0.46, 0.07, 0.44, col, { r: 0.03 }); k.soft(0, 0.52, -0.21, 0.44, 0.36, 0.05, col, { r: 0.025, tilt: -0.14 }); for (const a of [-1, 1]) { k.bar([a * 0.19, 0, 0.18], [a * 0.18, 0.43, 0.17], 0.013, leg); k.bar([a * 0.2, 0, -0.22], [a * 0.18, 0.86, -0.25], 0.013, leg); k.bar([a * 0.225, 0.64, -0.2], [a * 0.225, 0.62, 0.12], 0.013, leg); k.bar([a * 0.225, 0.62, 0.12], [a * 0.19, 0.42, 0.17], 0.012, leg); } k.block(0, 0, 0.46, 0.46); k.shade(0, 0, 0.8, 0.8, 0.4); },
  // a work chair on a star foot
  task(k, col = "#dedad2") { k.soft(0, 0.44, 0, 0.48, 0.07, 0.46, col, { r: 0.03 }); k.soft(0, 0.56, -0.23, 0.44, 0.44, 0.045, "#b9b5ac", { r: 0.022, tilt: -0.12 }); k.cyl(0, 0.1, 0, 0.025, 0.34, "#6d6a66", { m: "metal", seg: 8 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.bar([0, 0.11, 0], [Math.sin(a) * 0.27, 0.07, Math.cos(a) * 0.27], 0.016, "#d5d2cc"); k.ball(Math.sin(a) * 0.27, 0.035, Math.cos(a) * 0.27, 0.03, "#23201d", { seg: 6 }); } for (const s of [-1, 1]) k.pipe([[s * 0.24, 0.46, -0.05], [s * 0.27, 0.64, -0.06], [s * 0.27, 0.65, 0.14]], 0.013, "#6d6a66"); k.block(0, 0, 0.5, 0.5); k.shade(0, 0, 0.8, 0.8, 0.35); },
  // an armchair: a round back that runs on into the arms
  armchair(k, col = "#a06a50") { k.arc(0, 0.1, 0, 0.27, 0.41, 0.95, TAU - 0.95, 0.62, col, { fine: 4, lean: 0.03 }); k.soft(0, 0.12, 0.05, 0.6, 0.3, 0.62, col, { r: 0.08 }); k.soft(0, 0.4, 0.06, 0.52, 0.1, 0.54, col, { r: 0.05 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.cyl(a * 0.24, 0, b * 0.24, 0.018, 0.13, "#4a362c", { seg: 8 }); k.block(0, 0, 0.8, 0.8); k.shade(0, 0, 1.15, 1.15, 0.55); },
  // a sofa w long, in seats of about 0.8 m
  sofa(k, w, col = "#c9bfae", o = {}) {
    const d = o.d || 0.85, n = Math.max(1, Math.round((w - 0.3) / 0.8)), arm = o.arm ?? 0.15, in_ = w - arm * 2;
    k.soft(0, 0.09, 0.02, w, 0.22, d - 0.04, col, { r: 0.05 }); k.soft(0, 0.28, -d / 2 + 0.12, w, 0.5, 0.22, col, { r: 0.08, tilt: -0.05 });
    if (arm) for (const s of [-1, 1]) k.soft(s * (w - arm) / 2, 0.2, 0.02, arm, 0.42, d - 0.06, col, { r: 0.06 });
    for (let i = 0; i < n; i++) k.soft(-in_ / 2 + ((i + 0.5) * in_) / n, 0.3, 0.1, in_ / n - 0.015, 0.15, d - 0.3, col, { r: 0.05 });
    (o.pillows || ["#8d4a2c", "#4b3a2e"]).forEach((c, i, all) => k.soft((all.length > 1 ? (i / (all.length - 1)) * 2 - 1 : 1) * (in_ / 2 - 0.26), 0.43, -d / 2 + 0.32, 0.44, 0.4, 0.13, c, { r: 0.06, tilt: -0.3, rot: i % 2 ? -0.2 : 0.2 }));
    for (const s of [-1, 1]) for (const b of [-1, 1]) k.cyl(s * (w / 2 - 0.12), 0, b * (d / 2 - 0.12), 0.02, 0.1, "#2b211b", { seg: 8 });
    k.block(0, 0, w, d); k.shade(0, 0, w + 0.4, d + 0.4, 0.6);
  },
  // a curved bench with a back outside it, from bearing a0 to a1
  curved(k, ri, ro, a0, a1, col, o = {}) { const y = 0.1; k.arc(0, 0, 0, ri + 0.06, ro - 0.05, a0 + 0.03, a1 - 0.03, y, "#2b211b", { m: "matte" }); k.arc(0, y, 0, ri, ro, a0, a1, 0.33, col); if (o.back !== 0) k.arc(0, y + 0.32, 0, ro - 0.16, ro, a0, a1, o.back || 0.42, o.col2 || col, { lean: 0.05 }); const n = Math.max(2, Math.round((a1 - a0) * 2)); for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / n, r = (ri + ro) / 2; k.block(Math.sin(a) * r, Math.cos(a) * r, ((a1 - a0) * ro) / n, ro - ri, a); } },
  round(k, r, h = 0.45, top = "#4a362c") { k.cyl(0, h - 0.035, 0, r, 0.035, top, { seg: 32, m: "satin" }); k.cyl(0, 0.02, 0, 0.035, h - 0.05, "#2b211b", { seg: 10, m: "metal" }); k.cyl(0, 0, 0, r * 0.6, 0.02, "#2b211b", { seg: 24, m: "metal" }); k.block(0, 0, r * 1.7, r * 1.7); k.shade(0, 0, r * 2.6, r * 2.6, 0.5); },
  // a long table: a timber top on two dark frames
  table(k, w, d, top = "#83634b", h = 0.74) { k.box(0, h - 0.045, 0, w, 0.045, d, top, { m: "timber" }); for (const s of [-1, 1]) { const x = s * (w / 2 - 0.22); for (const b of [-1, 1]) k.box(x, 0, b * (d / 2 - 0.1), 0.06, h - 0.045, 0.06, "#2b211b", { m: "metal" }); k.box(x, h - 0.105, 0, 0.05, 0.06, d - 0.2, "#2b211b", { m: "metal" }); } k.block(0, 0, w, d); k.shade(0, 0, w + 0.3, d + 0.5, 0.45); },
  stool(k, h = 0.74, col = "#a06a50") { k.cyl(0, h - 0.06, 0, 0.18, 0.07, col, { seg: 20, m: "cloth" }); k.cyl(0, 0.02, 0, 0.022, h - 0.07, "#6b4a30", { seg: 8, m: "metal" }); k.cyl(0, 0, 0, 0.19, 0.02, "#6b4a30", { seg: 20, m: "metal" }); k.hoop(0, 0.26, 0, 0.15, 0.011, "#6b4a30", { seg: 18 }); k.block(0, 0, 0.32, 0.32); k.shade(0, 0, 0.6, 0.6, 0.4); },
  laptop(k) { k.box(0, 0, 0, 0.32, 0.014, 0.22, "#b8bbbe", { m: "satin" }); k.box(0, 0.012, -0.13, 0.32, 0.21, 0.008, "#2a2d30", { tilt: -0.25, m: "satin" }); k.box(0, 0.022, -0.1225, 0.3, 0.19, 0.004, "#5f8fb0", { tilt: -0.25, m: "glow" }); },
  // a treadmill 2 m long: the runner faces +z, the console
  treadmill(k) {
    const G = "#c9c8c4", D = "#25282b";
    k.soft(0, 0.05, -0.12, 0.84, 0.16, 1.72, G, { r: 0.05, m: "satin" }); k.box(0, 0.205, -0.17, 0.52, 0.012, 1.5, "#15171a"); for (const s of [-1, 1]) { k.box(s * 0.335, 0.206, -0.17, 0.1, 0.014, 1.52, D, { m: "satin" }); k.box(s * 0.423, 0.1, -0.2, 0.006, 0.05, 1.2, "#7a4636"); }
    k.soft(0, 0.05, 0.72, 0.8, 0.27, 0.5, G, { r: 0.09, m: "satin" });
    for (const s of [-1, 1]) { k.pipe([[s * 0.39, 0.12, 0.62], [s * 0.4, 0.7, 0.72], [s * 0.37, 1.18, 0.62]], 0.034, G); k.pipe([[s * 0.4, 0.86, 0.7], [s * 0.4, 0.94, 0.5], [s * 0.4, 0.93, 0.16]], 0.022, D); }
    k.soft(0, 1.08, 0.6, 0.84, 0.16, 0.14, D, { r: 0.05, m: "satin", tilt: -0.35 }); k.soft(0, 1.2, 0.68, 0.5, 0.34, 0.045, D, { r: 0.02, m: "satin", tilt: -0.3 }); k.box(0, 1.225, 0.652, 0.44, 0.28, 0.006, "#4d86ad", { m: "glow", tilt: -0.3 }); k.bar([-0.3, 1.0, 0.44], [0.3, 1.0, 0.44], 0.018, D);
    k.block(0, 0, 0.92, 2.0); k.shade(0, 0, 1.25, 2.35, 0.7);
  },
  // a spinning bike
  bike(k) {
    const D = "#23262a", R = "#96503e";
    k.box(0, 0, -0.45, 0.5, 0.05, 0.08, D, { m: "metal" }); k.box(0, 0, 0.5, 0.5, 0.05, 0.08, D, { m: "metal" }); k.bar([0, 0.05, -0.45], [0, 0.5, 0.1], 0.035, D); k.bar([0, 0.05, 0.5], [0, 0.5, 0.1], 0.03, D); k.bar([0, 0.42, 0], [0, 0.95, -0.24], 0.028, "#aeb1b4"); k.bar([0, 0.4, 0.2], [0, 1.02, 0.42], 0.03, "#aeb1b4");
    k.disc(0, 0.33, 0.34, 0.24, 0.035, Math.PI / 2, "#8f9397", { m: "metal", seg: 28 }); k.disc(0, 0.33, 0.34, 0.17, 0.05, Math.PI / 2, R, { m: "satin", seg: 28 }); k.disc(0.07, 0.33, -0.02, 0.1, 0.02, Math.PI / 2, D);
    for (const s of [-1, 1]) { k.bar([s * 0.1, 0.33, -0.02], [s * 0.1, 0.33 + s * 0.16, 0.03], 0.012, "#aeb1b4"); k.box(s * 0.16, 0.31 + s * 0.16, 0.03, 0.1, 0.025, 0.09, D); k.pipe([[0, 1.04, 0.42], [s * 0.2, 1.06, 0.44], [s * 0.2, 1.1, 0.68]], 0.016, D); }
    k.soft(0, 0.95, -0.26, 0.2, 0.07, 0.28, "#1c1d1f", { r: 0.03, m: "vinyl" }); k.box(0, 1.1, 0.46, 0.2, 0.13, 0.02, "#4d86ad", { m: "glow", tilt: -0.4 }); k.block(0, 0, 0.56, 1.25); k.shade(0, 0, 0.85, 1.5, 0.55);
  },
  // a cross trainer
  cross(k) {
    const G = "#c9c8c4", D = "#23262a";
    k.box(0, 0, -0.62, 0.62, 0.06, 0.08, D); k.box(0, 0, 0.62, 0.62, 0.06, 0.08, D); k.box(0, 0.04, 0, 0.1, 0.07, 1.3, G, { m: "satin" }); k.soft(0, 0.07, 0.42, 0.3, 0.56, 0.52, G, { r: 0.12, m: "satin" }); for (const s of [-1, 1]) { k.disc(s * 0.18, 0.36, 0.42, 0.2, 0.03, Math.PI / 2, D, { m: "satin", seg: 24 }); k.bar([s * 0.2, 0.36 + s * 0.13, 0.42], [s * 0.2, 0.16, -0.6], 0.028, "#8f9397"); k.soft(s * 0.21, 0.3 + s * 0.05, -0.12, 0.16, 0.05, 0.36, D, { r: 0.02 }); k.pipe([[s * 0.25, 0.3, 0.12], [s * 0.25, 1.0, 0.36], [s * 0.21, 1.35, 0.24], [s * 0.18, 1.5, 0.14]], 0.02, "#8f9397"); }
    k.bar([0, 0.55, 0.45], [0, 1.25, 0.4], 0.04, G); k.box(0, 1.24, 0.37, 0.34, 0.24, 0.05, D, { tilt: -0.3, m: "satin" }); k.box(0, 1.27, 0.342, 0.27, 0.17, 0.006, "#4d86ad", { m: "glow", tilt: -0.3 }); k.block(0, 0, 0.62, 1.4); k.shade(0, 0, 0.95, 1.65, 0.55);
  },
  // a loaded bar: plates at both ends, along x
  barbell(k, y, z, w = 1.9, x0 = 0) { k.bar([x0 - w / 2, y, z], [x0 + w / 2, y, z], 0.014, "#c4c7c9"); for (const s of [-1, 1]) for (const [d, r, c] of [[0, 0.225, "#1b1c1e"], [0.05, 0.225, "#1b1c1e"], [0.1, 0.16, "#7a4636"]]) k.disc(x0 + s * (w / 2 - 0.24 + d), y, z, r, 0.04, Math.PI / 2, c, { seg: 24 }); },
  // a bench press: the head by the bar, the bench running to +z
  press(k) { k.soft(0, 0.38, 0.68, 0.3, 0.09, 1.25, "#1d1e20", { r: 0.03, m: "vinyl" }); k.box(0, 0.32, 0.68, 0.08, 0.06, 1.1, "#8f9397", { m: "metal" }); for (const z of [0.2, 1.2]) { k.box(0, 0, z, 0.5, 0.05, 0.07, "#8f9397", { m: "metal" }); k.box(0, 0.05, z, 0.07, 0.3, 0.07, "#8f9397", { m: "metal" }); } for (const s of [-1, 1]) { k.box(s * 0.55, 0, 0, 0.07, 1.12, 0.07, "#23262a", { m: "metal" }); k.box(s * 0.55, 0, 0.1, 0.07, 0.05, 0.6, "#23262a", { m: "metal" }); k.box(s * 0.55, 0.96, 0.06, 0.05, 0.04, 0.1, "#c4c7c9", { m: "metal" }); } k.box(0, 0.25, 0, 1.1, 0.06, 0.05, "#23262a", { m: "metal" }); F.barbell(k, 1.02, 0.07); k.block(0, 0.05, 1.9, 0.5); k.block(0, 0.72, 0.5, 1.3); k.shade(0, 0.6, 1.5, 1.9, 0.5); },
  // a flat bench on a T foot
  bench(k) { k.soft(0, 0.38, 0, 0.3, 0.09, 1.25, "#1d1e20", { r: 0.03, m: "vinyl" }); k.box(0, 0.3, 0, 0.07, 0.08, 1.2, "#8f9397", { m: "metal" }); for (const z of [-0.5, 0.5]) { k.box(0, 0, z, z > 0 ? 0.56 : 0.34, 0.05, 0.07, "#23262a", { m: "metal" }); k.box(0, 0.05, z, 0.07, 0.27, 0.07, "#8f9397", { m: "metal" }); } k.block(0, 0, 0.5, 1.35); k.shade(0, 0, 0.7, 1.6, 0.5); },
  dumbbell(k, x, y, z, r, way = 0) { const s = Math.sin(way), c = Math.cos(way), L = 0.06 + r * 0.9; k.bar([x - s * L, y, z - c * L], [x + s * L, y, z + c * L], 0.014, "#c4c7c9", { seg: 6 }); for (const q of [-1, 1]) k.disc(x + q * s * L, y, z + q * c * L, r, r * 1.05, way, "#1c1d1f", { seg: 8 }); },
  // a rack of dumbbells w long, its back to the wall behind it
  rack(k, w) { for (const s of [-1, 1]) { k.box(s * (w / 2 - 0.04), 0, -0.05, 0.05, 1.02, 0.07, "#23262a", { m: "metal", tilt: -0.12 }); k.box(s * (w / 2 - 0.04), 0, 0.05, 0.05, 0.05, 0.55, "#23262a", { m: "metal" }); } [[0.24, 0.1, 0.078], [0.6, 0.02, 0.066], [0.95, -0.06, 0.052]].forEach(([y, z, r]) => { k.box(0, y - 0.03, z, w, 0.025, 0.3, "#3a3d41", { m: "metal", tilt: 0.2 }); const n = Math.floor((w - 0.1) / (r * 2.35)); for (let i = 0; i < n; i++) F.dumbbell(k, -w / 2 + 0.08 + ((i + 0.5) * (w - 0.16)) / n, y + r + 0.01, z, r); }); k.block(0, 0, w, 0.65); k.shade(0, 0, w + 0.3, 0.95, 0.65); },
  // a small stand of plates and kettlebells
  stand(k, col = "#1b1c1e") { k.box(0, 0, 0, 0.5, 0.05, 0.44, "#23262a", { m: "metal" }); k.box(0, 0.05, 0, 0.06, 0.95, 0.06, "#23262a", { m: "metal" }); for (const [y, r] of [[0.32, 0.2], [0.72, 0.15]]) for (const s of [-1, 1]) { k.bar([0, y, 0], [s * 0.24, y + 0.02, 0], 0.02, "#c4c7c9"); for (const d of [0.09, 0.14, 0.19]) k.disc(s * d, y + 0.01, 0, r, 0.04, Math.PI / 2, col, { seg: 22 }); } k.block(0, 0, 0.52, 0.46); k.shade(0, 0, 0.8, 0.75, 0.5); },
  // a cage with a guided bar and two stacks of weights, w wide, d deep
  rig(k, w, d) {
    const D = "#23262a", X = w / 2 - 0.04, Z = d / 2 - 0.04; for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * X, 0, b * Z, 0.075, 2.25, 0.075, D, { m: "metal" });
    for (const y of [0, 2.2]) { for (const b of [-1, 1]) k.box(0, y, b * Z, w, 0.07, 0.07, D, { m: "metal" }); for (const a of [-1, 1]) k.box(a * X, y, 0, 0.07, 0.07, d, D, { m: "metal" }); }
    for (const a of [-1, 1]) { k.box(a * (X - 0.02), 0.07, -Z + 0.22, 0.14, 0.95, 0.26, "#8f9397", { m: "metal" }); for (let i = 0; i < 9; i++) k.box(a * (X - 0.02), 0.1 + i * 0.1, -Z + 0.22, 0.15, 0.012, 0.27, D); k.bar([a * (X - 0.02), 1, -Z + 0.22], [a * (X - 0.02), 2.2, -Z + 0.22], 0.008, "#c4c7c9", { seg: 6 }); k.bar([a * (X - 0.14), 0.07, Z - 0.35], [a * (X - 0.14), 2.2, Z - 0.35], 0.016, "#c4c7c9"); k.bar([a * (X - 0.02), 2.12, Z - 0.1], [a * (X - 0.02), 1.35, Z - 0.05], 0.006, "#c4c7c9", { seg: 6 }); k.bar([a * (X - 0.08), 1.32, Z - 0.05], [a * (X + 0.04), 1.32, Z - 0.05], 0.016, "#1d1e20"); }
    F.barbell(k, 1.25, Z - 0.35, w + 0.55); k.bar([-X, 2.05, -Z + 0.5], [X, 2.05, -Z + 0.5], 0.018, "#c4c7c9"); k.block(0, 0, w + 0.1, d); k.shade(0, 0, w + 0.4, d + 0.4, 0.55);
  },
  // a lit frame hung from the ceiling at y, w by d, as in the project's picture of the gym
  frame(k, w, d, y, top, col = "#fff4e2") { for (const [x, z, a, b] of [[0, -d / 2, w, 0.07], [0, d / 2, w, 0.07], [-w / 2, 0, 0.07, d], [w / 2, 0, 0.07, d]]) { k.box(x, y, z, a, 0.075, b, "#1b1a19", { m: "metal" }); k.box(x, y - 0.006, z, a - 0.02, 0.008, b - 0.02, col, { m: "glow" }); } for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar([a * w / 2, y, b * d / 2], [a * w / 2, top, b * d / 2], 0.004, "#1b1a19", { seg: 4 }); },
  // a potted tree clipped into clouds, as in the project's picture of the lobby
  bonsai(k, s = 1) { k.cyl(0, 0, 0, 0.36 * s, 0.55 * s, "#3b3632", { seg: 24, top: 1.12 }); k.cyl(0, 0.53 * s, 0, 0.36 * s, 0.03, "#3a2a1c", { seg: 20 }); const T = [[0, 0.5, 0], [0.1, 0.95, 0.04], [-0.08, 1.35, 0], [0.12, 1.8, -0.05], [0.02, 2.3, 0]].map((p) => p.map((v) => v * s)); T.slice(1).forEach((b, i) => k.bar(T[i], b, (0.075 - i * 0.014) * s, "#6b5038", { m: "matte" }));
    for (const [x, y, z, r] of [[0.02, 2.45, 0, 0.3], [0.42, 2.1, 0.1, 0.24], [-0.36, 1.95, -0.08, 0.25], [0.5, 1.55, -0.12, 0.26], [-0.5, 1.45, 0.14, 0.28], [0.12, 1.75, 0.38, 0.2], [-0.12, 2.15, -0.36, 0.2], [0.34, 1.2, 0.3, 0.19]]) { k.bar([0.02 * s, (y - 0.28) * s, 0], [x * s, (y - 0.06) * s, z * s], 0.02 * s, "#6b5038", { m: "matte" }); k.ball(x * s, y * s, z * s, r * s, "#34462a", { flat: 0.55, m: "leaf" }); const f = k.f; for (let i = 0; i < 26; i++) { const a = i * 2.4, u = 1 - (2 * (i + 0.5)) / 26, q = Math.sqrt(1 - u * u) * r * 1.02 * s, X = x * s + Math.sin(a) * q, Z = z * s + Math.cos(a) * q; k.card("leaves", f.x + X * f.c + Z * f.s, f.y + y * s + u * r * 0.62 * s, f.z - X * f.s + Z * f.c, r * 0.42 * s, a + f.rot, u * 1.2, i % 3 ? "#5f7446" : "#4a5f38", [[0, 0.5, 0.5], [0.5, 0.5, 0.5], [0, 0, 0.5]][i % 3]); } for (let i = 0; i < 5; i++) { const a = i * 1.26; k.ball((x + Math.sin(a) * r * 0.62) * s, (y - 0.02) * s, (z + Math.cos(a) * r * 0.62) * s, r * 0.5 * s, i % 2 ? "#3d5031" : "#2d3e25", { flat: 0.7, m: "leaf", seg: 9 }); } } k.block(0, 0, 0.75 * s, 0.75 * s); k.shade(0, 0, 1.3 * s, 1.3 * s, 0.6); },
  // the bathroom things
  wc(k) { k.soft(0, 0.08, 0.06, 0.36, 0.34, 0.5, "#f4f2ee", { r: 0.12, m: "satin" }); k.soft(0, 0.41, 0.07, 0.37, 0.035, 0.47, "#fbfaf7", { r: 0.015, m: "satin" }); k.box(0, 0.9, -0.215, 0.24, 0.16, 0.015, "#c4c7c9", { m: "metal" }); k.block(0, 0, 0.4, 0.62); },
  basin(k, w = 0.6) { k.box(0, 0.8, 0, w, 0.05, 0.46, "#5a3a28", { m: "timber" }); k.box(0, 0.45, -0.02, w, 0.35, 0.4, "#6f5542", { m: "timber" }); k.cyl(0, 0.85, 0.02, 0.17, 0.12, "#f7f5f1", { seg: 24, m: "satin", top: 1.12 }); k.cyl(0, 0.962, 0.02, 0.165, 0.012, "#c9cdce", { seg: 24 }); k.pipe([[0, 0.85, -0.18], [0, 1.12, -0.18], [0, 1.12, -0.05]], 0.012, "#b98a5a"); k.box(0, 1.2, -0.225, w - 0.1, 0.8, 0.012, "#b9c6cb", { m: "mirror" }); k.block(0, 0, w, 0.5); },
  shower(k) { k.pipe([[0, 1.0, 0], [0, 2.15, 0], [0, 2.15, 0.3]], 0.012, "#b98a5a"); k.cyl(0, 2.1, 0.3, 0.11, 0.015, "#b98a5a", { seg: 20, m: "metal" }); k.box(0, 1.02, 0.02, 0.22, 0.05, 0.05, "#b98a5a", { m: "metal" }); k.cyl(0, 0.021, 0.4, 0.05, 0.004, "#8f9397", { seg: 12, m: "metal" }); },
  // lockers along x, n of them in two tiers
  lockers(k, w, n, d = 0.45) { k.box(0, 0, 0, w, 2, d, "#4b3426", { m: "timber" }); for (let i = 0; i < n; i++) for (const y of [0.09, 1.05]) { const x = -w / 2 + ((i + 0.5) * w) / n; k.box(x, y, d / 2 + 0.008, w / n - 0.012, 0.93, 0.016, "#94755a", { m: "timber" }); k.box(x + w / n * 0.3, y + 0.42, d / 2 + 0.022, 0.018, 0.12, 0.014, "#2b211b", { m: "metal" }); } k.block(0, 0, w, d); k.shade(0, d / 2, w + 0.2, 0.6, 0.45); },
  // a screen on a wall, or on a stand if y is low
tv(k, w, y) {
    const h = w * 0.5625, f = k.f, a = w / 2 - 0.012, P = (x, v) => [f.x + x * f.c + 0.023 * f.s, f.y + v, f.z - x * f.s + 0.023 * f.c]; k.box(0, y, 0, w, h, 0.04, "#101010", { m: "satin" });
    const q = k.flat("tvpic", [P(-a, y + 0.012), P(a, y + 0.012), P(a, y + h - 0.012), P(-a, y + h - 0.012)], [f.s, 0, f.c], [[0, 0], [1, 0], [1, 1], [0, 1]]); k.list("tvpic").i.push(q, q + 1, q + 2, q, q + 2, q + 3);
  },
};
