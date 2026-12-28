// Decals: small see-through pictures laid a hair above the finishes: drains, joints, water, scuffs, ball marks, painted games
// and signs. All stand on one sheet drawn by finish-tools/decals.py, so a whole room's decals are drawn in one go. Where they lie
// is indicative, except the drains of the showers, which follow the plans.
import * as THREE from "./vendor/three.module.min.js";
import { DECALS } from "./decal-data.js?v=1";
import { decalSheet, near } from "./finish.js?v=1";

const LIFT = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: true };
export class Decals {
  constructor() { this.lists = [[], []]; }
  // way: which way it faces: null for a floor, else a bearing (0 south, a quarter turn east). rot: turned on the floor. size: its own unless given. a: how strong
  add(name, x, y, z, { way = null, rot = 0, k = 1, size = null, a = 1 } = {}) {
    const D = DECALS[name], [w, h] = size || [D.m[0] * k, D.m[1] * k], s = Math.sin(way ?? rot), c = Math.cos(way ?? rot);
    this.lists[D.wet ? 1 : 0].push({ u: D.u, p: [x, y, z], U: [c * w / 2, 0, -s * w / 2], V: way === null ? [-s * h / 2, 0, -c * h / 2] : [0, h / 2, 0], n: way === null ? [0, 1, 0] : [s, 0, c], a }); return this;
  }
  // make: gives a material lit as the room is; map: where a point lies in the picture of the room's light, if it has one
  build(make, group, { map = null, wet = 0.9, sheen = 0.3 } = {}) {
    this.lists.forEach((L, k) => {
      if (!L.length) return; const p = [], n = [], u = [], c = [], l = [], i = [];
      for (const q of L) { const o = p.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const P = [0, 1, 2].map((e) => q.p[e] + q.U[e] * s + q.V[e] * t); p.push(...P); n.push(...q.n); u.push(s < 0 ? q.u[0] : q.u[2], t < 0 ? q.u[3] : q.u[1]); c.push(1, 1, 1, q.a); if (map) l.push(...map(P[0], P[2])); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      const g = new THREE.BufferGeometry(), set = (name, d, m) => g.setAttribute(name, new THREE.Float32BufferAttribute(d, m)); set("position", p, 3); set("normal", n, 3); set("uv", u, 2); set("color", c, 4); if (map) set("uv1", l, 2); g.setIndex(i);
      const S = decalSheet(), m = make({ ...LIFT, map: S.colour, normalMap: S.relief, roughness: k ? 0.05 : 0.72, envMapIntensity: k ? wet : sheen }), mesh = new THREE.Mesh(g, m); m.map = S.colour; m.normalMap = S.relief; S.wear(m); near(m, S.load, 24);
      mesh.renderOrder = 1; mesh.receiveShadow = true; mesh.userData.unseen = mesh.userData.decal = true; group.add(mesh);
    });
  }
}
