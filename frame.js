// The towers' structure, at work. The columns and the core walls are the engineer's own (frame-data.js, from the level 1 formwork
// sheet), the floors are the architect's, 240 mm thick as that sheet says; the columns are carried up unchanged, though on the
// sheets of the upper levels they may be smaller. What it shows is a simulation, not the engineer's calculation:
//   - the load: every bit of floor is carried by the column or wall nearest to it, and adds up from the roof down
//   - the wind: each tower is a cantilever with its first three ways of swinging (the slowest at 46 / height, the usual rule of
//     thumb), 1.5 % damping, pushed by a gusting wind and, across it, by the eddies that leave its sides; stepped live
//   - leaning, the far side is pressed harder and the near side let off: the colours follow
// The movement is drawn many times larger than life, or it could not be seen.
import * as THREE from "./vendor/three.module.min.js";
import { FRAME } from "./frame-data.js?v=1";

const FROM = 5, SLAB = 0.24, B = [1.8751, 4.6941, 7.8548], S = [0.7341, 1.0185, 0.9992];
const phi = (n, x) => { const b = B[n] * x; return (Math.cosh(b) - Math.cos(b) - S[n] * (Math.sinh(b) - Math.sin(b))) / 2; };   // 1 at the top
const bend = (x) => { const b = B[0] * x; return (Math.cosh(b) + Math.cos(b) - S[0] * (Math.sinh(b) + Math.sin(b))) / 2; };        // 1 at the foot
const inPoly = (p, x, z) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };

export function buildFrame(towers, { small }) {
  const group = new THREE.Group(); group.visible = false;
  const night = { value: 0 }, gain = { value: 0.22 }, all = [];
  const COLOR = `vec3 fRamp( float k ) { k = clamp( k, 0.0, 1.0 ) * 3.0; vec3 a = vec3( 0.10, 0.25, 0.36 ), b = vec3( 0.72, 0.66, 0.46 ), c = vec3( 0.80, 0.26, 0.05 ), d = vec3( 0.40, 0.012, 0.012 ); return k < 1.0 ? mix( a, b, k ) : k < 2.0 ? mix( b, c, k - 1.0 ) : mix( c, d, k - 2.0 ); }`;
  const sway = (m, u, tint) => { m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { fA: u, fNight: night, fGain: gain });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aMode; attribute float aLoad; uniform vec2 fA[ 3 ]; uniform float fGain; varying float vLoad; varying float vTop;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.xz += fA[ 0 ] * aMode.x + fA[ 1 ] * aMode.y + fA[ 2 ] * aMode.z; vLoad = aLoad < 0.0 ? - 1.0 - aLoad : aLoad + fGain * aMode.w * dot( fA[ 0 ], position.xz ) / 13.0; vTop = aLoad < 0.0 ? 1.0 : 0.0;");
    if (tint) sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vLoad; varying float vTop; uniform float fNight;\n" + COLOR)
      .replace("#include <color_fragment>", "vec3 fC = mix( fRamp( vLoad ), mix( vec3( 0.40, 0.37, 0.33 ), fRamp( vLoad ), 0.55 * smoothstep( 0.05, 0.6, vLoad ) ), vTop ); diffuseColor.rgb = fC;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = fC * mix( 0.1, 0.5, fNight ) * ( 1.0 - 0.6 * vTop );");
  }; m.customProgramCacheKey = () => (tint ? "frame" : "frame-depth"); return m; };

  towers.forEach((t, ti) => {
    const F = FRAME[ti], ys = t.ys, last = t.floors + 1, y0 = ys[FROM], H = ys[last] - y0, L = t.lv, ring = (k) => L.shapes[L.edge[Math.min(L.edge.length - 1, Math.max(0, k - 6))]] || t.plan.edge;
    // what each column, and the core as one, carries: floor by floor from the roof down
    const cols = F.columns, coreA = F.walls.reduce((s, [a, b, c, d]) => s + (c - a) * (d - b), 0), far = (x, z) => { let m = 1e9, w = -1; cols.forEach(([cx, cz], i) => { const d = Math.hypot(x - cx, z - cz); if (d < m) { m = d; w = i; } }); let k = 1e9; for (const [a, b, c, d] of F.walls) k = Math.min(k, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d))); return k < m ? [k, -1] : [m, w]; };
    const G = 0.6, net = []; for (let x = -18; x < 18; x += G) for (let z = -21; z < 21; z += G) net.push([x, z, ...far(x, z)]);
    const load = []; let now = new Float32Array(cols.length + 1); for (let k = last; k > FROM; k--) { const e = ring(k); now = now.slice(); for (const [x, z, , w] of net) if (inPoly(e, x, z)) now[w < 0 ? cols.length : w] += G * G; load[k - 1] = now; }   // load[k]: in the storey that stands on floor k
    const work = (k, i) => (i < 0 ? load[k][cols.length] / coreA : load[k][i] / (cols[i][2] * cols[i][3])); let top = 0; cols.forEach((_, i) => (top = Math.max(top, work(FROM, i))));
    const P = [], N = [], M = [], Q = [], I = [], vert = (x, y, z, nx, ny, nz, q) => { const s = (y - y0) / H; P.push(x, y, z); N.push(nx, ny, nz); M.push(phi(0, s), phi(1, s), phi(2, s), bend(s)); Q.push(q); return P.length / 3 - 1; };
    const post = (c, k, q0, q1) => { const a = ys[k], b = ys[k + 1] - SLAB; for (let i = 0; i < 4; i++) { const u = c[i], v = c[(i + 1) % 4], l = Math.hypot(v[0] - u[0], v[1] - u[1]), nx = (v[1] - u[1]) / l, nz = -(v[0] - u[0]) / l, o = vert(u[0], a, u[1], nx, 0, nz, q0); vert(v[0], a, v[1], nx, 0, nz, q0); vert(v[0], b, v[1], nx, 0, nz, q1); vert(u[0], b, u[1], nx, 0, nz, q1); I.push(o, o + 2, o + 1, o, o + 3, o + 2); } };
    const corners = cols.map(([x, z, w, d, r]) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * Math.cos(r) + b * Math.sin(r), z - a * Math.sin(r) + b * Math.cos(r)])), box = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];
    for (let k = FROM; k < last; k++) { const n = Math.min(k + 1, last - 1); corners.forEach((c, i) => post(c, k, work(k, i) / top, work(n, i) / top)); for (const w of F.walls) post(box(w), k, work(k, -1) / top, work(n, -1) / top); }
    // the floors: how far each bit of them has to reach to what carries it
    for (let k = FROM + 1; k <= last; k++) { let e = ring(k); const y = ys[k], v2 = e.map(([x, z]) => new THREE.Vector2(x, z)); if (THREE.ShapeUtils.isClockWise(v2)) { e = e.slice().reverse(); v2.reverse(); } const f = THREE.ShapeUtils.triangulateShape(v2, []);
      for (const s of [1, 0]) { const o = P.length / 3; for (const [x, z] of e) vert(x, s ? y : y - SLAB, z, 0, s ? 1 : -1, 0, -1 - Math.min(1, far(x, z)[0] / 8)); for (const [a, b, c] of f) s ? I.push(o + a, o + c, o + b) : I.push(o + a, o + b, o + c); }
      for (let i = 0; i < e.length; i++) { const u = e[i], v = e[(i + 1) % e.length], l = Math.hypot(v[0] - u[0], v[1] - u[1]); if (l < 0.02) continue; const nx = (v[1] - u[1]) / l, nz = -(v[0] - u[0]) / l, o = vert(u[0], y - SLAB, u[1], nx, 0, nz, -1); vert(v[0], y - SLAB, v[1], nx, 0, nz, -1); vert(v[0], y, v[1], nx, 0, nz, -1); vert(u[0], y, u[1], nx, 0, nz, -1); I.push(o, o + 2, o + 1, o, o + 3, o + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("aMode", new THREE.Float32BufferAttribute(M, 4)); g.setAttribute("aLoad", new THREE.Float32BufferAttribute(Q, 1)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 8;
    const u = { value: [0, 1, 2].map(() => new THREE.Vector2()) }, mesh = new THREE.Mesh(g, sway(new THREE.MeshStandardMaterial({ roughness: 0.86, side: THREE.DoubleSide, envMapIntensity: 0.5 }), u, true));
    mesh.customDepthMaterial = sway(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), u, false); mesh.castShadow = mesh.receiveShadow = true; mesh.name = "frame";
    mesh.position.set(t.x, 0, t.z); mesh.rotation.y = t.rot; group.add(mesh);
    const w1 = (2 * Math.PI * 46) / (ys[last]), size = (ys[last] / 127) ** 1.6;
    all.push({ u: u.value, rot: t.rot, size, w: [w1, w1 * 6.27, w1 * 17.5], q: Array.from({ length: 6 }, () => [0, 0]), wide: 29, mesh, seed: ti * 31.7 });
  });

  // the wind made visible: threads of air that part round the towers
  const ways = small ? 34 : 64, bits = 9, air = new Float32Array(ways * bits * 6), airG = new THREE.BufferGeometry(); airG.setAttribute("position", new THREE.BufferAttribute(air, 3).setUsage(THREE.DynamicDrawUsage)); airG.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 60, 0), 400);
  const airM = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }), wind = new THREE.LineSegments(airG, airM); wind.frustumCulled = false; group.add(wind);
  const rnd = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }, WAY = 0.62, C = Math.cos(WAY), SN = Math.sin(WAY), LONG = 170;   // the wind blows towards WAY
  let speed = 0.55, now = 0.55, time = 0, run = 0;
  const gust = (s, k) => { let v = 0; for (let i = 1; i < 7; i++) v += Math.sin(s * (0.13 + 0.19 * i * i * 0.35) * (1 + 0.07 * k) + i * 2.3 + k * 1.7) / Math.sqrt(i); return v / 2.4; };
  return { group, night,
    // how hard it blows: 0 calm, 0.55 a breeze, 1 a strong wind
    wind: (v) => { speed = v; },
    // still: for visitors who asked for no movement, the towers stand as they lean on average
    tick(dt, still) {
      now += (speed - now) * Math.min(1, dt * 1.2); const V2 = now * now;
      for (const T of all) { const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
        for (let s = 0; s < n; s++) { time += h / all.length; const g0 = gust(time, T.seed), shed = Math.sin(T.w[0] * (0.55 + 0.5 * now) * time + T.seed) * 0.3;
          const push = [[V2 * (1.25 + 0.75 * g0), V2 * (shed + 0.22 * gust(time * 1.3, T.seed + 5))], [V2 * 0.3 * gust(time * 5, T.seed + 2), V2 * 0.12 * gust(time * 6, T.seed + 3)], [V2 * 0.08 * gust(time * 12, T.seed + 7), 0]];
          for (let m = 0; m < 3; m++) for (let a = 0; a < 2; a++) { const q = T.q[m * 2 + a], w = T.w[m]; if (still) { q[0] = m || a ? 0 : V2 * 1.25; q[1] = 0; continue; } q[1] += (w * w * (push[m][a] - q[0]) - 2 * 0.015 * w * q[1] * (m ? 3 : 1)) * h; q[0] += q[1] * h; } }
        const c = Math.cos(T.rot), s = Math.sin(T.rot); for (let m = 0; m < 3; m++) { const al = T.q[m * 2][0] * T.size * 1.7, ac = T.q[m * 2 + 1][0] * T.size * 1.7, x = al * C - ac * SN, z = al * SN + ac * C; T.u[m].set(x * c - z * s, x * s + z * c); } }
      if (!still) run += dt * now * 34; airM.opacity += ((now > 0.05 ? 0.1 + 0.34 * now : 0) * (still ? 0 : 1) - airM.opacity) * Math.min(1, dt * 3); wind.visible = airM.opacity > 0.01;
      if (wind.visible) for (let i = 0; i < ways; i++) { const len = 16 + 16 * rnd(i + 900), side0 = (rnd(i) - 0.5) * 150, y = 22 + rnd(i + 300) * 118, along0 = ((rnd(i + 600) * 2 * LONG + run * (0.8 + 0.4 * rnd(i + 77))) % (2 * LONG)) - LONG; let px = 0, py = 0, pz = 0;
        for (let b = 0; b <= bits; b++) { const al = along0 + (b / bits) * len; let sd = side0; for (const T of all) { const tx = T.mesh.position.x, tz = T.mesh.position.z, ta = tx * C + tz * SN, ts = -tx * SN + tz * C, d = sd - ts, near = Math.exp(-(((al - ta) / 30) ** 2)); if (y < 145) sd = ts + (d < 0 ? -1 : 1) * Math.sqrt(d * d + 25 * 25 * near); }
          const x = al * C - sd * SN, z = al * SN + sd * C, yy = y + Math.sin(al * 0.06 + i) * 0.8; if (b) air.set([px, py, pz, x, yy, z], (i * bits + b - 1) * 6); px = x; py = yy; pz = z; } }
      if (wind.visible) airG.attributes.position.needsUpdate = true;
    } };
}
