// The neighbourhood of the plot as it stands today: the offices north of the park, the greenhouses, the food hall, the township,
// the streets, the two dams and the trees. Where things stand comes from OpenStreetMap (ODbL) and from the drone photograph taken
// 85 m above the plot; heights, trees, colours and the houses of the township are indicative. The data is made by a script (area-data.js).
import * as THREE from "./vendor/three.module.min.js";
import { canvasTex } from "./scene.js?v=2";
import { BUILDINGS, LAKES, TREES, ROADS } from "./area-data.js?v=1";

export const AREA = { near: 300, mid: 1250 };   // half the width of the two ground pictures, in metres

export function buildArea({ small, anisotropy, Herd, growTree, treeMat }) {
  const group = new THREE.Group(), rnd = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(11);
  const C = (h) => new THREE.Color(h), pick = (l) => l[Math.floor(rnd() * l.length)];

  // ---- a sheet of eight by eight bays of wall and window; the lit ones show after dark ----
  const lit = Array.from({ length: 64 }, () => (rnd() < 0.42 ? rnd() * 0.6 + 0.4 : 0));
  const bays = (night) => {
    const t = canvasTex(512, 512, (g) => {
      g.fillStyle = night ? "#000" : "#fff"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 64; i++) {
        const x = (i % 8) * 64, y = Math.floor(i / 8) * 64;
        if (night) { if (lit[i]) { g.fillStyle = `rgba(255,${196 + (i % 5) * 9},${120 + (i % 7) * 12},${lit[i]})`; g.fillRect(x + 15, y + 15, 34, 32); } } else { g.fillStyle = "#39434c"; g.fillRect(x + 15, y + 15, 34, 32); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 31, y + 15, 2, 32); g.fillStyle = "rgba(0,0,0,.16)"; g.fillRect(x, y + 58, 64, 4); }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = anisotropy; return t;
  };
  const make = () => ({ p: [], n: [], c: [], u: [] }), all = make(), tanks = [];
  const quad = (o, a, b, c, d, col, uv) => {   // seen from outside: a, b along the foot, c, d above them
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    const q = uv || [[0.02, 0.98], [0.02, 0.98], [0.02, 0.98], [0.02, 0.98]];
    for (const [v, w] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) { o.p.push(...v); o.n.push(x, y, z); o.c.push(col.r, col.g, col.b); o.u.push(...q[w]); }
  };
  const mesh = (o, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(o.c, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(o.u, 2)); const m = new THREE.Mesh(g, mat); group.add(m); return m; };

  // ---- the buildings of the map ----
  const WALL = { h: ["#cbbda6", "#b9a88f", "#c9c4b8", "#a88f78", "#bfae96"], f: ["#d3c8b6", "#c2ae92", "#b7b2a8", "#a9826a", "#cdbfae", "#9d6a54"], g: ["#c9cbc6"], s: ["#a9adae", "#b7b9b6"], r: ["#c2b8aa"], b: ["#b8bcc0"], t: ["#b9b6a6"], c: ["#4d4a44"], v: ["#8f8778"], q: ["#8a7a6c"], w: ["#e0dcd4"], p: ["#e6e2da"] };
  const ROOF = { h: ["#8b8c89", "#75594c", "#8d4a3d", "#9b978f", "#6f7472"], f: ["#8f8a82", "#7d7a75", "#9a938a"], g: ["#dfe1dc"], s: ["#c3c6c4", "#d2d3ce", "#aeb3b2"], r: ["#a53a46"], b: ["#2b6d9c"], t: ["#5d7a70"], c: ["#5d5650"], v: ["#b5ab99"], q: ["#a5604c"], w: ["#cfc0ae"], p: ["#d8d4cc"] };
  for (const [k, h, f] of BUILDINGS) {
    let P = []; for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]);
    let A = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; }); if (A > 0) P.reverse();   // one way round, so the walls face out
    const wall = C(pick(WALL[k])).multiplyScalar(0.9 + rnd() * 0.14), roof = C(pick(ROOF[k])).multiplyScalar(0.9 + rnd() * 0.14), win = k === "h" || k === "f", s0 = Math.floor(rnd() * 8);
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3.1)) / 8, m = Math.max(1, Math.round(h / 3.1)) / 8, u0 = (s0 + i * 3) / 8;
      quad(all, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], wall, win ? [[u0, 0], [u0 + n, 0], [u0 + n, m], [u0, m]] : null);
    });
    if (k === "p") { const red = C("#a2332c"), g = 0.12; for (const y of [5, 14, 22]) P.forEach((a, i) => { const b = P[(i + 1) % P.length], nx = (a[1] - b[1]), nz = (b[0] - a[0]), l = Math.hypot(nx, nz); quad(all, [a[0] + nx / l * g, y, a[1] + nz / l * g], [b[0] + nx / l * g, y, b[1] + nz / l * g], [b[0] + nx / l * g, y + 3.4, b[1] + nz / l * g], [a[0] + nx / l * g, y + 3.4, a[1] + nz / l * g], red); }); }
    if (P.length === 4 && !"fwcp".includes(k)) {   // a pitched roof along the longer side; the greenhouses have one for every eight metres
      const d = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (d(0, 1) < d(1, 2)) P = [P[1], P[2], P[3], P[0]];
      const W = d(1, 2), n = k === "g" ? Math.max(2, Math.round(W / 8)) : 1, rise = k === "g" ? 2.1 : k === "v" ? 2.6 : Math.min(2.4, W * 0.16), seg = k === "v" ? 7 : 2, vent = C("#7c6a58");
      const at = (e, t, y) => { const [a, b] = e ? [P[1], P[2]] : [P[0], P[3]]; return [a[0] + (b[0] - a[0]) * t, h + y, a[1] + (b[1] - a[1]) * t]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) {
        const y = (q) => (k === "v" ? Math.sin(Math.PI * q) : 1 - Math.abs(2 * q - 1)) * rise, q0 = j / seg, q1 = (j + 1) / seg, t0 = (i + q0) / n, t1 = (i + q1) / n;
        quad(all, at(0, t0, y(q0)), at(1, t0, y(q0)), at(1, t1, y(q1)), at(0, t1, y(q1)), roof);
        for (const e of [0, 1]) { const o = at(e, t0, 0), p = at(e, t1, 0), q = at(e, t1, y(q1)), r = at(e, t0, y(q0)); e ? quad(all, o, p, q, r, wall) : quad(all, p, o, r, q, wall); }
        if (k === "g" && j === 1) { const v0 = at(0, (i + 0.5) / n, rise + 0.12), v1 = at(1, (i + 0.5) / n, rise + 0.12), v2 = at(1, (i + 0.6) / n, rise + 0.02), v3 = at(0, (i + 0.6) / n, rise + 0.02); quad(all, v0, v1, v2, v3, vent); }
      }
    } else {
      const v = P.map(([x, z]) => new THREE.Vector2(x, z));
      for (const t of THREE.ShapeUtils.triangulateShape(v, [])) { const [a, b, c] = t.map((i) => P[i]), up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; for (const q of up ? [a, b, c] : [a, c, b]) { all.p.push(q[0], h, q[1]); all.n.push(0, 1, 0); all.c.push(roof.r, roof.g, roof.b); all.u.push(0.02, 0.98); } }
      // roofs by rule: a parapet round each flat roof, black water tanks on stands, and on the taller houses balconies along the longest side (all indicative)
      if ("fh".includes(k) && !(small && h < 12)) {
        P.forEach((a, i) => { const b = P[(i + 1) % P.length], t = 0.2, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * t, nz = (b[0] - a[0]) / l * t; quad(all, [a[0], h, a[1]], [b[0], h, b[1]], [b[0], h + 0.9, b[1]], [a[0], h + 0.9, a[1]], wall); quad(all, [b[0] - nx, h, b[1] - nz], [a[0] - nx, h, a[1] - nz], [a[0] - nx, h + 0.9, a[1] - nz], [b[0] - nx, h + 0.9, b[1] - nz], wall); });
        const mx = P.reduce((s, p) => s + p[0], 0) / P.length, mz = P.reduce((s, p) => s + p[1], 0) / P.length, r = Math.min(...P.map((p) => Math.hypot(p[0] - mx, p[1] - mz))) * 0.42;
        for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) { const a = rnd() * 6.28; tanks.push([mx + Math.cos(a) * r, h, mz + Math.sin(a) * r, 0.8 + rnd() * 0.5]); }
        let e = 0, best = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; e = i; } });
        if (k === "f" && best > 5) { const a = P[e], b = P[(e + 1) % P.length], ux = (b[0] - a[0]) / best, uz = (b[1] - a[1]) / best, nx = -uz * 1.1, nz = ux * 1.1, side = (nx * ((a[0] + b[0]) / 2 - mx) + nz * ((a[1] + b[1]) / 2 - mz)) > 0 ? 1 : -1, A0 = [a[0] + ux * best * 0.14, a[1] + uz * best * 0.14], B0 = [b[0] - ux * best * 0.14, b[1] - uz * best * 0.14], A1 = [A0[0] + nx * side, A0[1] + nz * side], B1 = [B0[0] + nx * side, B0[1] + nz * side], pale = wall.clone().multiplyScalar(0.82);
          for (let y = 3.2; y < h - 1; y += 3.2) { quad(all, [A1[0], y - 0.15, A1[1]], [B1[0], y - 0.15, B1[1]], [B1[0], y + 0.95, B1[1]], [A1[0], y + 0.95, A1[1]], pale); quad(all, [A0[0], y, A0[1]], [A1[0], y, A1[1]], [B1[0], y, B1[1]], [B0[0], y, B0[1]], roof); for (const [p, q] of [[A0, A1], [B0, B1]]) quad(all, [p[0], y - 0.15, p[1]], [q[0], y - 0.15, q[1]], [q[0], y + 0.95, q[1]], [p[0], y + 0.95, p[1]], pale); } }
      }
      if (k === "f" && h > 12) { const [x, z] = P[0], [X, Z] = P[2], cx = x * 0.62 + X * 0.38, cz = z * 0.62 + Z * 0.38, r = 1.5, B = [[cx - r, cz + r], [cx + r, cz + r], [cx + r, cz - r], [cx - r, cz - r]]; B.forEach((a, i) => { const b = B[(i + 1) % 4]; quad(all, [a[0], h, a[1]], [b[0], h, b[1]], [b[0], h + 2.4, b[1]], [a[0], h + 2.4, a[1]], wall); }); quad(all, ...B.map(([p, q]) => [p, h + 2.4, q]), roof); }   // the stair and tank on the roof
    }
  }
  const town = new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.75, vertexColors: true, map: bays(false), emissive: "#ffffff", emissiveMap: bays(true), emissiveIntensity: 0, side: THREE.DoubleSide });
  // streaks of rain and dust down the walls, sheets and stains on the roofs, worked out from where each point is
  town.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt; varying vec3 vFace;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position; vFace = normal;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vAt; varying vec3 vFace;
      float tH( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float tN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( tH( i ), tH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( tH( i + vec2( 0.0, 1.0 ) ), tH( i + 1.0 ), f.x ), f.y ); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      { float up = abs( vFace.y ), run = dot( vAt.xz, normalize( vec2( - vFace.z, vFace.x ) + 1e-4 ) ), near = 1.0 - smoothstep( 160.0, 420.0, length( vViewPosition ) );
        float wall = 0.80 + 0.30 * tN( vec2( run * 1.7, vAt.y * 0.16 ) ) - 0.16 * smoothstep( 2.2, 0.0, vAt.y ), top = 0.76 + 0.36 * tN( vAt.xz * 0.55 ) + 0.10 * tN( vAt.xz * 2.3 );
        if ( up > 0.2 && up < 0.995 ) top *= 1.0 - 0.16 * near * smoothstep( 0.72, 0.95, abs( fract( run * 1.05 ) * 2.0 - 1.0 ) );
        diffuseColor.rgb *= mix( wall, top, step( 0.2, up ) ); }`);
  };
  town.customProgramCacheKey = () => "town"; mesh(all, town).userData.unseen = true;
  { const g = new THREE.CylinderGeometry(0.62, 0.66, 1.5, small ? 7 : 10).translate(0, 1.25, 0), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#1d1f21", roughness: 0.55, envMapIntensity: 0.6 }), tanks.length), o = new THREE.Object3D(); tanks.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; m.userData.unseen = true; group.add(m); }

  // ---- the two office buildings north of the park: their fronts lean out over a glass ground floor, with pale bands between the windows
  // and slats down the long sides. Size and height are measured on the photograph.
  const face = (kind, night) => {
    const t = canvasTex(512, 256, (g) => {
      g.fillStyle = night ? "#000" : "#15191c"; g.fillRect(0, 0, 512, 256);
      const fl = 5, H = 256 / fl;
      if (kind === "front") for (let f = 0; f < fl; f++) {
        const y = f * H;
        if (!night) { if (f < fl - 1 || true) { g.fillStyle = "#a99e8c"; g.fillRect(0, y, 512, f < fl - 1 ? 20 : 7); g.fillStyle = "rgba(0,0,0,.12)"; for (let x = 0; x < 512; x += 42) g.fillRect(x, y, 1, 20); } g.fillStyle = "#26323a"; for (let x = 0; x < 512; x += 16) g.fillRect(x + 1, y + 21, 13, H - 22); g.fillStyle = "#93a7b5"; for (let x = 8; x < 512; x += 16) if (rnd() < 0.2 && f < 4) g.fillRect(x, y + 21, 7, H - 22); }
        else for (let x = 0; x < 512; x += 32) if (rnd() < 0.6) { g.fillStyle = `rgba(255,214,150,${0.35 + rnd() * 0.5})`; g.fillRect(x + 1, y + 22, 29, H - 24); }
      } else {
        if (!night) { g.fillStyle = "#8f867a"; for (let x = 0; x < 512; x += 8) g.fillRect(x, 0, 2.6, 212); g.fillStyle = "#a99e8c"; g.fillRect(0, 0, 512, 6); } else for (let f = 0; f < fl; f++) for (let x = 0; x < 512; x += 16) if (rnd() < 0.35) { g.fillStyle = `rgba(255,206,140,${0.15 + rnd() * 0.3})`; g.fillRect(x + 3, f * H + 12, 4, H - 20); g.fillRect(x + 11, f * H + 12, 4, H - 20); }
      }
    });
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = anisotropy; return t;
  };
  const office = [], front = make(), long = make(), top = make(), W1 = C("#ffffff"), U = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [w, e, n, s, h, lean] of [[-10.3, 17, -193, -114.5, 18, 3.5], [39.5, 83.5, -193, -114.5, 22, 6]]) {
    const i = 1.2, T = [[w, h, s], [e, h, s], [e, h, n], [w, h, n]], F = [[w + i, 0, s - lean], [e - i, 0, s - lean], [e - i, 0, n + 2], [w + i, 0, n + 2]];
    quad(front, F[0], F[1], T[1], T[0], W1, U); quad(long, F[1], F[2], T[2], T[1], W1, U); quad(front, F[2], F[3], T[3], T[2], W1, U); quad(long, F[3], F[0], T[0], T[3], W1, U);
    const slab = C("#4a4d50"), rim = C("#b3a898"), box = (x0, x1, z0, z1, y0, y1, c, lid) => { const a = [x0, y0, z1], b = [x1, y0, z1], c2 = [x1, y0, z0], d = [x0, y0, z0], u = (q) => [q[0], y1, q[2]]; quad(top, a, b, u(b), u(a), c); quad(top, b, c2, u(c2), u(b), c); quad(top, c2, d, u(d), u(c2), c); quad(top, d, a, u(a), u(d), c); quad(top, u(a), u(b), u(c2), u(d), lid || c); };
    quad(top, T[0], T[1], T[2], T[3], slab);
    for (const b of [[w - 0.3, e + 0.3, s - 0.3, s + 0.3], [w - 0.3, e + 0.3, n - 0.3, n + 0.3], [w - 0.3, w + 0.3, n, s], [e - 0.3, e + 0.3, n, s]]) box(...b, h - 0.5, h + 0.7, rim);
    const cx = (w + e) / 2, cz = (n + s) / 2 + 3, bw = (e - w) * 0.21; box(cx - bw, cx + bw, cz - 20, cz + 20, h, h + 3.4, C("#1f2326"), C("#33383b")); box(cx - bw * 0.6, cx + bw * 0.5, cz + 4, cz + 15, h + 3.4, h + 4.3, C("#8c9092"));
  }
  for (const [o, k] of [[front, "front"], [long, "long"], [top, ""]]) { const m = new THREE.MeshStandardMaterial(k ? { map: face(k, false), emissive: "#ffffff", emissiveMap: face(k, true), emissiveIntensity: 0, roughness: 0.55, envMapIntensity: 0.9 } : { vertexColors: true, roughness: 0.9, envMapIntensity: 0.45 }); m.side = THREE.DoubleSide; mesh(o, m); office.push(m); }

  // ---- trees ----
  const crown = (fine) => {
    const g = new THREE.IcosahedronGeometry(0.5, fine), p = g.attributes.position, col = [], v = new THREE.Vector3(), nn = [];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = v.clone().normalize(), b = 1 + 0.16 * Math.sin(q.x * 7 + 1) * Math.cos(q.z * 6) + 0.12 * Math.sin(q.y * 9 + q.x * 5); v.multiplyScalar(b); v.y = Math.max(v.y, -0.3) * 0.82 + 0.44; p.setXYZ(i, v.x, v.y, v.z); nn.push(q.x, q.y * 0.8 + 0.35, q.z); const k = 0.42 + 0.62 * Math.min(1, Math.max(0, v.y)) + 0.1 * Math.sin(q.x * 13 + q.z * 11); col.push(k, k, k * 0.95); }
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); return g;
  };
  // near the plot stand the leafy trees of the podium, further out simple crowns
  const step = small ? 2 : 1, idx = [], close = [], reach = small ? 210 : 330; for (let i = 0; i < TREES.length / 3; i++) if (Math.hypot(TREES[i * 3] - 20, TREES[i * 3 + 1]) < reach) close.push(i); else if (i % step === 0 || Math.abs(TREES[i * 3]) + Math.abs(TREES[i * 3 + 1]) < 420) idx.push(i);
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.35 }), o = new THREE.Object3D(), tint = ["#34451f", "#3c4a24", "#2c3d1b", "#4a5229", "#2a3a1d", "#565630"].map(C);
  const made = (list, set) => { const M = [], T = []; for (const i of list) { T.push(set(TREES[i * 3 + 2])); o.position.set(TREES[i * 3], 0, TREES[i * 3 + 1]); o.updateMatrix(); M.push(o.matrix.clone()); } return [M, T]; };
  const [woodM, woodC] = made(idx, (s) => { const w = s * (0.85 + rnd() * 0.45); o.rotation.y = rnd() * 6.28; o.scale.set(w, s * (0.85 + rnd() * 0.3), w * (0.85 + rnd() * 0.3)); return tint[Math.floor(rnd() * 6)]; });
  const [nearM, nearC] = made(close, (h) => { const s = h / 3.5; o.rotation.y = rnd() * 6.28; o.scale.set(s * (0.9 + rnd() * 0.3), s, s * (0.9 + rnd() * 0.3)); return C("#ffffff").multiplyScalar(0.6 + rnd() * 0.25); });
  new Herd([1, 2].map((f) => growTree(31, f)), treeMat, nearM, { colours: nearC, group, shadow: false, from: [small ? 5 : 8], cell: 110 });
  new Herd(small ? [crown(0)] : [crown(1), crown(0)], leaf, woodM, { colours: woodC, group, shadow: false, tall: 1, from: small ? [] : [17], cell: 420 });

  // ---- the street lamps, after dark ----
  const at = []; for (const r of ROADS) { let left = 0; for (let i = 2; i < r.length; i += 2) { const dx = r[i] - r[i - 2], dz = r[i + 1] - r[i - 1], L = Math.hypot(dx, dz); let s = left; while (s < L) { const x = r[i - 2] + dx * s / L, z = r[i - 1] + dz * s / L; if (Math.hypot(x, z) < 1250 && !(x > -50 && x < 100 && Math.abs(z) < 55)) at.push(x + 5 * -dz / L, 8, z + 5 * dx / L); s += 38; } left = s - L; } }
  const lampG = new THREE.BufferGeometry(); lampG.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  const lamp = new THREE.PointsMaterial({ size: 9, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, map: canvasTex(64, 64, (c) => { const f = c.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, "rgba(255,236,196,1)"); f.addColorStop(0.12, "rgba(255,206,130,.85)"); f.addColorStop(0.4, "rgba(255,170,80,.16)"); f.addColorStop(1, "rgba(255,150,60,0)"); c.fillStyle = f; c.fillRect(0, 0, 64, 64); }) });
  const lamps = new THREE.Points(lampG, lamp); lamps.userData.unseen = true; lamps.frustumCulled = false; group.add(lamps);

  // ---- the dams: flat sheets, whose material mirrors the photograph's sky (section.js) ----
  const wp = []; for (const f of LAKES) { const q = []; for (let i = 0; i < f.length; i += 2) q.push(new THREE.Vector2(f[i], f[i + 1])); for (const t of THREE.ShapeUtils.triangulateShape(q, [])) for (const i of t) wp.push(q[i].x, 0.03, q[i].y); }
  const lake = new THREE.BufferGeometry(); lake.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));

  group.traverse((m) => { m.matrixAutoUpdate = false; }); group.matrixAutoUpdate = true;
  return { group, lake, counts: { tanks: tanks.length, trees: idx.length, near: close.length, houses: BUILDINGS.length, tris: all.p.length / 9 }, tick(k, night) {   // k: how far the surroundings have come in; they rise out of the ground
    group.visible = k > 0.02; group.scale.y = Math.max(0.001, k * k * (3 - 2 * k)); town.emissiveIntensity = night * 0.9; office.forEach((m) => { m.emissiveIntensity = night * 0.8; }); lamp.opacity = night; lamps.visible = night > 0.02;
  } };
}
