// Plants grown by rule, and geometry in detail levels.
// A tree is not drawn but grown: a trunk forks, each limb forks again, each fork thinner than the last by the same rule real wood
// follows, turning by the golden angle and reaching for the light; leaves hang where the twigs end. One seed is one tree, at
// whatever detail it is asked for. The planting is indicative and stands for no species.
// A Herd holds many of one thing. It is kept in clusters over the ground, so that what the eye does not face is not drawn, and each
// single plant is shown as fine as its size on the screen deserves. (Film engines do this for every triangle; a web page can do it
// for every plant.)
import * as THREE from "./vendor/three.module.min.js";

const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), GOLD = 2.39996;
const C = (c) => new THREE.Color(c), bark = C("#5a4636"), deep = C("#2f4f2a"), mid = C("#4f7f3c"), sun = C("#8fae58"), TILES = [[0, 0.5], [0.5, 0.5], [0, 0]];

function maker() {
  const pos = [], nor = [], col = [], uv = [], A = new THREE.Vector3(), B = new THREE.Vector3();
  const put = (p, n, u, v, c) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v); col.push(c.r, c.g, c.b); };
  const frame = (w) => { const u = A.set(1, 0, 0); if (Math.abs(w.x) > 0.8) u.set(0, 0, 1); const v = new THREE.Vector3().crossVectors(w, u).normalize(); return [new THREE.Vector3().crossVectors(v, w).normalize(), v]; };
  return {
    // a limb: a tapering tube of `n` sides
    limb(a, b, ra, rb, n, shade) { const w = B.subVectors(b, a).normalize().clone(), [u, v] = frame(w), c = bark.clone().multiplyScalar(shade), P = (o, r, i) => { const t = (i / n) * 6.28319, d = new THREE.Vector3().addScaledVector(u, Math.cos(t)).addScaledVector(v, Math.sin(t)); return [d.clone().multiplyScalar(r).add(o), d]; };
      for (let i = 0; i < n; i++) { const [a0, n0] = P(a, ra, i), [a1, n1] = P(a, ra, i + 1), [b0] = P(b, rb, i), [b1] = P(b, rb, i + 1); for (const [p, q] of [[a0, n0], [b0, n0], [a1, n1], [a1, n1], [b0, n0], [b1, n1]]) put(p, q, 0.75, 0.25, c); } },
    // a spray of leaves: a flat card, `s` half its width, facing about `w`
    spray(p, w, n, s, c, r) { const t = r() * 6.28319, [u0, v0] = frame(w), u = u0.clone().multiplyScalar(Math.cos(t)).addScaledVector(v0, Math.sin(t)).multiplyScalar(s), v = v0.clone().multiplyScalar(Math.cos(t)).addScaledVector(u0, -Math.sin(t)).multiplyScalar(s), [tu, tv] = TILES[Math.floor(r() * 3)], m = 0.02, K = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [new THREE.Vector3().copy(p).addScaledVector(u, i).addScaledVector(v, j), tu + (i < 0 ? m : 0.5 - m), tv + (j < 0 ? m : 0.5 - m)]);
      for (const i of [0, 1, 2, 0, 2, 3]) put(K[i][0], n, K[i][1], K[i][2], c); },
    done() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [["position", pos, 3], ["normal", nor, 3], ["color", col, 3], ["uv", uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.computeBoundingSphere(); return g; },
  };
}

// fine: 0 from near by, 1 across the garden, 2 far off. About 3.6 m tall before it is scaled.
export function growTree(seed, fine) {
  const r = rnd(seed), leaf = rnd(seed * 31 + fine), g = maker(), ends = [], heart = new THREE.Vector3(0, 2.35, 0), up = new THREE.Vector3(0, 1, 0), sides = [[9, 7, 5, 4], [6, 4, 3, 0], [4, 3, 0, 0]][fine];
  const grow = (a, dir, len, rad, d) => {
    const b = a.clone().addScaledVector(dir, len * 0.52).add(new THREE.Vector3(r() - 0.5, 0, r() - 0.5).multiplyScalar(len * 0.1)), e = b.clone().addScaledVector(dir.clone().lerp(up, 0.12).normalize(), len * 0.48), end = rad * 0.8;
    if (sides[d]) { const t = 0.85 + r() * 0.3; if (fine < 2 && d < 3) { g.limb(a, b, d ? rad : rad * 1.3, rad * 0.9, sides[d], t); g.limb(b, e, rad * 0.9, end, sides[d], t); } else g.limb(a, e, rad, end, sides[d], t); } else r();
    if (d === 3) { ends.push([e, dir]); return; }
    if (d === 2) ends.push([e.clone().lerp(b, 0.3), dir]);
    const n = d === 0 ? 5 : 3, turn = r() * 6.28; for (let i = 0; i < n; i++) {
      const lead = d === 0 && i === n - 1, az = turn + i * (d === 0 ? 6.28 / (n - 1) : GOLD), open = lead ? 0.08 : (d === 0 ? 0.72 : 0.62) + r() * 0.25, side = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)); side.addScaledVector(dir, -side.dot(dir)).normalize();
      const way = dir.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open)).lerp(up, 0.1).normalize(); grow(e, way, len * [0.6, 0.62, 0.66][d] * (0.85 + r() * 0.3) * (lead ? 1.1 : 1), end * Math.sqrt(1 / n) * 1.25, d + 1); }
  };
  grow(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3((r() - 0.5) * 0.1, 1, (r() - 0.5) * 0.1).normalize(), 1.42, 0.105, 0);
  const use = fine === 2 ? ends.filter((_, i) => i % 4 === 0) : fine === 1 ? ends.filter((_, i) => i % 4 !== 1) : ends, per = [9, 4, 3][fine], size = [0.15, 0.29, 0.5][fine], c = C(0);
  for (const [e, dir] of use) for (let i = 0; i < per; i++) {
    const p = new THREE.Vector3(leaf() - 0.5, leaf() - 0.45, leaf() - 0.5).multiplyScalar([0.52, 0.5, 0.62][fine]).add(e), out = p.clone().sub(heart), l = out.length(); out.normalize();
    const lit = Math.max(0, Math.min(1, out.y * 0.5 + 0.35 + l * 0.18)), w = dir.clone().multiplyScalar(0.4).add(out).add(new THREE.Vector3(leaf() - 0.5, leaf() - 0.2, leaf() - 0.5).multiplyScalar(1.5)).normalize(), s = size * (0.8 + leaf() * 0.45);
    c.copy(mid).lerp(sun, lit * (0.25 + leaf() * 0.5)).lerp(deep, (1 - lit) * 0.6).multiplyScalar(0.5 + leaf() * 0.25 + lit * 0.32); g.spray(p, w, out.lerp(w, 0.35).normalize(), s, c.clone(), leaf);
  }
  return g.done();
}
// A shrub: many stems from one root, leaves all over its dome. About 1.5 m tall before it is scaled.
export function growShrub(seed, fine) {
  const r = rnd(seed + fine * 977), g = maker(), n = [300, 92, 26][fine], size = [0.13, 0.24, 0.44][fine], up = new THREE.Vector3(0, 1, 0), heart = new THREE.Vector3(0, 0.45, 0), c = C(0), lumps = Array.from({ length: 6 }, () => [r() * 6.28, r() * 1.2, r() * 0.24 - 0.05]);
  if (fine < 2) for (let i = 0; i < (fine ? 4 : 9); i++) { const a = i * GOLD, o = 0.3 + r() * 0.5; g.limb(new THREE.Vector3(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06), new THREE.Vector3(Math.cos(a) * o * 0.8, 0.55 + r() * 0.4, Math.sin(a) * o * 0.8), 0.03, 0.012, 3, 0.8); }
  for (let i = 0; i < n; i++) {   // evenly over the dome by the golden angle, some deeper in
    const y = 1 - ((i + 0.5) / n) * 1.12, a = i * GOLD, h = Math.sqrt(Math.max(0, 1 - y * y)), d = new THREE.Vector3(Math.cos(a) * h, y, Math.sin(a) * h); let R = 0.92; for (const [la, lh, k] of lumps) R += k * Math.max(0, d.x * Math.cos(la) * Math.cos(lh) + d.y * Math.sin(lh) + d.z * Math.sin(la) * Math.cos(lh)) ** 3;
    const inner = i % 4 === 0 ? 0.68 : 0.88 + r() * 0.16, p = d.clone().multiplyScalar(R * inner); p.y = p.y * 0.82 + 0.6; if (p.y < 0.1) p.y = 0.1 + r() * 0.08;
    const lit = Math.max(0, Math.min(1, (p.y - 0.2) / 1.1)) * (inner < 0.8 ? 0.35 : 1), w = d.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.3, r() - 0.5).multiplyScalar(1.1)).normalize();
    c.copy(mid).lerp(sun, lit * (0.25 + r() * 0.45)).lerp(deep, (1 - lit) * 0.6).multiplyScalar(0.5 + r() * 0.25 + lit * 0.3); g.spray(p, w, d.clone().lerp(up, 0.2).normalize(), size * (0.8 + r() * 0.45), c.clone(), r);
  }
  return g.done();
}

const HERDS = new Set();
// geos: from fine to coarse; mats: one, or one for each; list: matrices (and colours); tall: how tall one is before it is scaled;
// from: at how many of its own heights (seen at 90 degrees) it passes from one detail to the next; cell: how wide a cluster is, in metres
export class Herd {
  constructor(geos, mats, list, { colours = null, tall = 3.6, from = [3, 13], cell = 45, shadow = true, group }) {
    this.from = from; this.at = new THREE.Vector3(1e9, 0, 0); this.was = 0; this.cells = []; const by = new Map(), v = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    list.forEach((m, i) => { m.decompose(v, q, s); const k = Math.floor(v.x / cell) + "," + Math.floor(v.z / cell); if (!by.has(k)) by.set(k, []); by.get(k).push({ m, c: colours?.[i], x: v.x, y: v.y + (tall * s.y) / 2, z: v.z, h: tall * s.y, l: -1 }); });
    for (const all of by.values()) {
      const ball = new THREE.Box3(); for (const o of all) { const h = o.h * 0.75; ball.expandByPoint(v.set(o.x - h, o.y - h, o.z - h)); ball.expandByPoint(v.set(o.x + h, o.y + h, o.z + h)); } const sphere = ball.getBoundingSphere(new THREE.Sphere());
      const meshes = geos.map((g, l) => { const im = new THREE.InstancedMesh(g, Array.isArray(mats) ? mats[l] : mats, all.length); im.boundingSphere = sphere; im.castShadow = shadow; im.receiveShadow = shadow; im.userData.far = "leaf"; im.userData.unseen = true; im.userData.herd = true; im.count = 0; if (colours) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(all.length * 3), 3); group.add(im); return im; });
      this.cells.push({ all, meshes });
    }
    HERDS.add(this);
  }
  tick(camera) {
    const t = Math.tan((camera.fov * Math.PI) / 360) || 0.5; if (this.at.distanceToSquared(camera.position) < 0.8 && Math.abs(t / this.was - 1) < 0.04) return; this.at.copy(camera.position); this.was = t; const e = camera.position, F = this.from;
    for (const { all, meshes } of this.cells) {
      let moved = false; for (const o of all) { const k = (Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) * t) / o.h; let l = o.l; while (l < 0 || (l < F.length && k > F[l] * 1.08)) l++; while (l > 0 && k < F[l - 1] * 0.92) l--; if (l !== o.l) { o.l = l; moved = true; } }
      if (!moved) continue; const n = meshes.map(() => 0); for (const o of all) { const m = meshes[o.l]; m.setMatrixAt(n[o.l], o.m); if (o.c) m.setColorAt(n[o.l], o.c); n[o.l]++; } meshes.forEach((m, l) => { m.count = n[l]; m.visible = n[l] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    }
  }
  static tick(camera) { for (const h of HERDS) h.tick(camera); }
  static get count() { const n = []; for (const h of HERDS) for (const c of h.cells) c.meshes.forEach((m, l) => (n[l] = (n[l] || 0) + (m.visible ? m.count : 0))); return n; }
}
