// What moves in the model besides the visitor: cars on a road round the plot, and the seats of the swings.
// The road is indicative: the drawings show the plot only. Kenya drives on the left, and so do these cars.
//
// Things that stand among the realistic pictures (`actors`) are drawn over them as well. A picture has no depth of its own, so the
// distances of the model all round the spot are drawn once into a small cube when the visitor arrives, and an actor is hidden
// wherever something in that cube is nearer: a post in front of a seat stays in front of it.
import * as THREE from "./vendor/three.module.min.js";
import { flakes } from "./optics.js?v=1";
import { canvasTex } from "./scene.js?v=2";
import { WHO, SHEET, FIGURES } from "./people.js?v=7";

const V = THREE.Vector3;
// pieces welded into one geometry: [geometry, colour] each; the colour goes on its corners
function weld(parts) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [g0, tone] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); c.set(tone || "#ffffff"); for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// a closed ring of points with its corners rounded, as evenly spaced points with the way ahead at each
function ringRoad(pts, r) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const o = pts[(i + n - 1) % n], p = pts[i], q = pts[(i + 1) % n], a = Math.hypot(o[0] - p[0], o[1] - p[1]), b = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, a / 2.2, b / 2.2);
    const A = [p[0] + ((o[0] - p[0]) / a) * k, p[1] + ((o[1] - p[1]) / a) * k], B = [p[0] + ((q[0] - p[0]) / b) * k, p[1] + ((q[1] - p[1]) / b) * k];
    for (let j = 0; j <= 10; j++) { const t = j / 10, u = 1 - t; out.push(new V(u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], 0, u * u * A[1] + 2 * u * t * p[1] + t * t * B[1])); }
  }
  const curve = new THREE.CurvePath(); for (let i = 0; i < out.length; i++) curve.add(new THREE.LineCurve3(out[i], out[(i + 1) % out.length]));
  const len = curve.getLength(), N = Math.round(len / 1.5), at = curve.getSpacedPoints(N).slice(0, N);
  const dir = at.map((p, i) => at[(i + 1) % N].clone().sub(at[(i + N - 1) % N]).normalize());
  return { at, dir, len, N };
}

export function buildLife({ grow, plot, clipped, swing, small, still, floors }) {
  const group = new THREE.Group(), actors = new THREE.Group(), night = { value: 0 }, tmp = new THREE.Object3D();

  // ---- the road and its cars ----
  const road = ringRoad(grow(plot, 11), 13), half = 3.6;
  {
    const pos = [], nor = [], uv = [], idx = [], N = road.N, turns = Math.round(road.len / 8);
    for (let i = 0; i <= N; i++) { const p = road.at[i % N], d = road.dir[i % N]; for (const e of [-1, 1]) { pos.push(p.x - d.z * half * e, 0, p.z + d.x * half * e); nor.push(0, 1, 0); uv.push((e + 1) / 2, (i / N) * turns); } if (i < N) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const map = canvasTex(256, 256, (c) => {
      let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      c.fillStyle = "#57534e"; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { c.fillStyle = r() < 0.5 ? "rgba(30,28,26,.28)" : "rgba(150,142,132,.22)"; c.fillRect(r() * 256, r() * 256, 2, 2); }
      c.fillStyle = "rgba(240,236,226,.85)"; c.fillRect(8, 0, 5, 256); c.fillRect(243, 0, 5, 256); c.fillRect(125, 20, 5, 110);
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
    const m = clipped({ map, roughness: 0.95, side: THREE.DoubleSide }); m.transparent = true;
    const mesh = new THREE.Mesh(g, m); mesh.position.y = 0.045; mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.userData.unseen = true; group.add(mesh); group.userData.road = m;
  }
  const side = (pts, w) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 2, steps: 1 }).translate(0, 0, -w / 2); };
  const wheel = (x, z) => new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16).rotateX(Math.PI / 2).translate(x, 0.33, z), hub = (x, z) => new THREE.CylinderGeometry(0.19, 0.19, 0.24, 10).rotateX(Math.PI / 2).translate(x, 0.33, z);
  // the length runs along x, nose towards +x
  const body = weld([[side([[-2.1, 0.34], [2.08, 0.34], [2.12, 0.62], [1.98, 0.8], [1.0, 0.94], [-1.9, 0.98], [-2.12, 0.84]], 1.62)], [side([[-1.2, 1.42], [-1.05, 1.46], [0.15, 1.46], [0.3, 1.42]], 1.18)], [side([[-1.82, 0.96], [-1.2, 1.43], [-1.1, 1.43], [-1.66, 0.96]], 1.4)], [side([[0.98, 0.92], [0.24, 1.43], [0.33, 1.43], [1.1, 0.92]], 1.4)]]);
  const dark = weld([[side([[-1.66, 0.95], [-1.14, 1.4], [0.24, 1.4], [0.96, 0.95]], 1.36), "#12161a"], ...[-1.3, 1.32].flatMap((x) => [-0.78, 0.78].flatMap((z) => [[wheel(x, z), "#131313"], [hub(x, z), "#9a9a9a"]])), [box(4.2, 0.12, 1.6, 0, 0.32, 0), "#191919"]]);
  const lamps = weld([-0.58, 0.58].flatMap((z) => [[box(0.08, 0.13, 0.34, 2.1, 0.69, z), "#fff3d6"], [box(0.06, 0.13, 0.32, -2.14, 0.8, z), "#c01810"]]));
  const beam = new THREE.PlaneGeometry(9, 4.4).rotateX(-Math.PI / 2).translate(6.6, 0.07, 0), blob = new THREE.PlaneGeometry(5, 2.7).rotateX(-Math.PI / 2).translate(0, 0.06, 0);
  const soft = (paint) => canvasTex(128, 64, paint);
  const paints = ["#e9e6df", "#b9bec2", "#4b5157", "#f4f2ec", "#7d1f1b", "#20344f", "#8b8f8c", "#d8d2c4", "#2b2d2f", "#5d6b58"], n = still ? 6 : small ? 8 : 14;
  const parts = [
    [body, flakes(clipped({}))], [dark, clipped({ vertexColors: true, roughness: 0.3, envMapIntensity: 0.7 })],
    [lamps, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })],
    [blob, new THREE.MeshBasicMaterial({ map: soft((c) => { const f = c.createRadialGradient(64, 32, 4, 64, 32, 34); f.addColorStop(0, "rgba(0,0,0,.62)"); f.addColorStop(0.55, "rgba(0,0,0,.4)"); f.addColorStop(1, "rgba(0,0,0,0)"); c.setTransform(1.85, 0, 0, 0.94, -54, 2); c.fillStyle = f; c.fillRect(0, 0, 128, 64); }), transparent: true, depthWrite: false })],
    [beam, new THREE.MeshBasicMaterial({ map: soft((c) => { const f = c.createRadialGradient(6, 32, 2, 6, 32, 118); f.addColorStop(0, "rgba(255,226,170,.75)"); f.addColorStop(0.35, "rgba(255,214,150,.3)"); f.addColorStop(1, "rgba(255,210,140,0)"); c.fillStyle = f; c.beginPath(); c.moveTo(0, 24); c.lineTo(128, 0); c.lineTo(128, 64); c.lineTo(0, 40); c.fill(); }), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })],
  ];
  // The cars are moved by the graphics card itself: it holds the road as a row of points, and is only told how far everyone has come.
  // (Sending it a new place for every car in every picture held it up by a third.)
  const row = new Float32Array(road.N * 4); for (let i = 0; i < road.N; i++) row.set([road.at[i].x, road.at[i].z, road.dir[i].x, road.dir[i].z], i * 4);
  const way = new THREE.DataTexture(row, road.N, 1, THREE.RGBAFormat, THREE.FloatType), gone = { value: 0 }; way.needsUpdate = true;
  const each = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);   // which way round, where it starts, how tall and how long
  for (let i = 0; i < n; i++) each.setXYZW(i, i % 2 ? -1 : 1, (Math.floor(i / 2) + 0.24 * Math.sin(i * 7.3)) / Math.ceil(n / 2), (i * 5) % 3 === 0 ? 1.16 : 1, 1 + 0.06 * ((i % 3) - 1));
  const steer = `uniform highp sampler2D carWay; uniform float carGone; attribute vec4 car;
    vec4 carAt(float gone){ float f = fract(car.y + car.x * gone * (car.x > 0.0 ? 1.0 : 0.92)) * ${road.N}.0; int a = int(f) % ${road.N}; vec4 q = mix(texelFetch(carWay, ivec2(a, 0), 0), texelFetch(carWay, ivec2((a + 1) % ${road.N}, 0), 0), fract(f)); q.zw = normalize(q.zw) * car.x; return q; }
    vec3 carPut(vec4 q, vec3 p){ vec3 v = p * vec3(car.w, car.z, 1.0); return vec3(q.x + v.x * q.z - v.z * q.w + q.w * 1.75, v.y + 0.05, q.y + v.x * q.w + v.z * q.z - q.z * 1.75); }   // 1.75 m left of the middle
  `;
  const cars = new THREE.Group(); group.add(cars);
  const kinds = parts.map(([g, m], i) => {
    const mesh = new THREE.InstancedMesh(g, m, n), was = m.onBeforeCompile; g.setAttribute("car", each); mesh.frustumCulled = false; if (i > 2) mesh.renderOrder = 2; mesh.userData.unseen = true;
    for (let k = 0; k < n; k++) mesh.setMatrixAt(k, tmp.matrix);
    m.onBeforeCompile = (sh, gl) => {
      was?.call(m, sh, gl); sh.uniforms.carWay = { value: way }; sh.uniforms.carGone = gone;
      sh.vertexShader = steer + sh.vertexShader
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n { vec4 q = carAt(carGone); objectNormal = vec3(objectNormal.x * q.z - objectNormal.z * q.w, objectNormal.y, objectNormal.x * q.w + objectNormal.z * q.z); }")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed = carPut(carAt(carGone), transformed);");
    };
    m.customProgramCacheKey = () => "car" + i; cars.add(mesh); return mesh;
  });
  for (let i = 0; i < n; i++) kinds[0].setColorAt(i, new THREE.Color(paints[i % paints.length]));
  const drive = (dt) => (gone.value = (gone.value + (dt * 7.5) / road.len) % 25);   // 27 km/h; 25 rounds bring both directions back to where they were

  // ---- things seen in the realistic pictures too ----
  const ahead = new V(), now = { value: 0 }, over = { on: { value: 0 }, spot: { value: new V() }, far: { value: null }, night };
  // makes a plain material answer to the hour, and to what stands before it in a picture
  function cast(m, extra = {}) {
    m.toneMapped = false; m.fog = false; m.transparent = true;   // see-through things are drawn last: after the picture
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { lifeOn: over.on, lifeSpot: over.spot, lifeFar: over.far, lifeNight: night, lifeT: now, lifeSway: { value: extra.sway || 0 }, lifeSlack: { value: extra.slack || 0.12 }, lifeDark: { value: new THREE.Vector3(...(extra.dark || [0.16, 0.15, 0.2])) } });
      sh.vertexShader = "varying vec3 vLife; uniform float lifeT, lifeSway;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n if (lifeSway != 0.0) { float u = uv.y * uv.y, p = lifeT + lifeSway * 40.0; transformed.x += u * abs(lifeSway) * (0.011 * sin(p * 0.9) + 0.006 * sin(p * 1.7)); transformed.y += uv.y * 0.004 * sin(p * 1.5); }").replace("#include <project_vertex>", "#include <project_vertex>\n vLife = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = "uniform float lifeOn, lifeNight, lifeSlack; uniform vec3 lifeSpot, lifeDark; uniform samplerCube lifeFar; varying vec3 vLife;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        if (lifeOn > 0.5) { vec3 d = vLife - lifeSpot; vec4 f = textureCube(lifeFar, d); if (length(d) > (f.r * 255.0 + f.g) * 0.5 + lifeSlack) discard; }
        diffuseColor.rgb *= mix(vec3(1.0), lifeDark, lifeNight) * mix(vec3(1.0), vec3(1.12, 0.86, 0.66), 4.0 * lifeNight * (1.0 - lifeNight));`);
    };
    m.customProgramCacheKey = () => "life"; return m;
  }
  // the seats: each hangs from the beam and swings with a time of its own
  const seats = [];
  if (swing) for (const i of [-0.75, 0.75]) {
    const g = weld([[box(0.022, 1.8, 0.022, -0.22, -0.9, 0), "#8f9296"], [box(0.022, 1.8, 0.022, 0.22, -0.9, 0), "#8f9296"], [box(0.5, 0.05, 0.2, 0, -1.81, 0), "#1b1b1d"], [box(0.49, 0.004, 0.19, 0, -1.783, 0), "#3a3a3e"]]);
    const m = new THREE.Mesh(g, cast(new THREE.MeshBasicMaterial({ vertexColors: true }))); m.position.set(swing[0] + i, 2.32, swing[1]); m.renderOrder = 31; m.userData.unseen = true; actors.add(m); seats.push(m);
  }
  actors.renderOrder = 31;

  // ---- people ----
  const folk = [], sheet = { map: null }, face = new V(), flank = new V();
  const one = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ballGeo = new THREE.SphereGeometry(0.12, 20, 14);
  const shade = canvasTex(64, 64, (c) => { const f = c.createRadialGradient(32, 32, 1, 32, 32, 31); f.addColorStop(0, "rgba(20,12,8,.6)"); f.addColorStop(0.5, "rgba(20,12,8,.3)"); f.addColorStop(1, "rgba(20,12,8,0)"); c.fillStyle = f; c.fillRect(0, 0, 64, 64); });
  // the shadow of each seat runs along the ground with it
  const under = seats.map((m) => { const q = new THREE.Mesh(flat, cast(new THREE.MeshBasicMaterial({ map: shade, depthWrite: false }), { slack: 0.6 })); q.scale.set(0.75, 1, 0.42); q.position.set(m.position.x, 0.115, m.position.z); q.renderOrder = 30.5; q.userData.unseen = true; actors.add(q); return q; });
  function settle(img) {
    const base = img; base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 4; sheet.map = base;
    for (const place of ["plaza", "deck"]) WHO[place].forEach((w, i) => {
      const f = FIGURES[w.fig]; if (!f) return;
      const [u, v, fw, fh] = f.box, steps = f.steps || 1, rows = f.rows || 1, cols = steps / rows, map = base.clone(); map.repeat.set(fw / cols, fh / rows); map.needsUpdate = true;
      const step = (k) => map.offset.set(u + ((k % cols) * fw) / cols, 1 - v - ((Math.floor(k / cols) + 1) * fh) / rows); step(0);
      const m = new THREE.Mesh(one, cast(new THREE.MeshBasicMaterial({ map, depthWrite: false, alphaTest: 0.02, side: THREE.DoubleSide }), { sway: w.swing !== undefined || w.path ? 0 : (w.sway || 1) * (i % 2 ? 1 : 0.8), slack: 0.4, dark: [0.42, 0.33, 0.28] }));
      const tall = f.m, wide = (tall * f.ratio); m.scale.set(wide, tall, 1); m.renderOrder = 31.2; m.userData.unseen = true;
      const who = { m, w, place, step, steps, wide, tall, y: floors(place, ...(w.at || w.path?.[0] || [0, 0])), go: (w.from || 0) * 2, len: 0 };
      if (w.swing !== undefined) { m.rotation.y = -Math.PI / 2; m.position.set(0.0, -1.79 - f.seat[1] * tall, 0); m.geometry = one.clone().translate(0.5 - f.seat[0], 0, 0); m.renderOrder = 31.5; seats[w.swing].add(m); }
      else {
        const s = new THREE.Mesh(flat, cast(new THREE.MeshBasicMaterial({ map: shade, depthWrite: false }), { slack: 0.6 })); s.scale.set(Math.max(0.8, wide * 1.05), 1, 0.6); s.renderOrder = 31; s.userData.unseen = true; actors.add(s, m); who.s = s;
        if (w.path) { who.legs = w.path.slice(1).map((q, k) => Math.hypot(q[0] - w.path[k][0], q[1] - w.path[k][1])); who.len = who.legs.reduce((a, b) => a + b); } else { m.position.set(w.at[0], who.y, w.at[1]); s.position.set(w.at[0], who.y + 0.02, w.at[1]); }
        if (w.ball) { const b = new THREE.Mesh(ballGeo, cast(new THREE.MeshBasicMaterial({ map: canvasTex(64, 32, (c) => { c.fillStyle = "#c4622a"; c.fillRect(0, 0, 64, 32); const g = c.createLinearGradient(0, 0, 0, 32); g.addColorStop(0, "rgba(255,220,180,.5)"); g.addColorStop(0.5, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.5)"); c.fillStyle = g; c.fillRect(0, 0, 64, 32); c.strokeStyle = "#3a1a0c"; c.lineWidth = 1.2; for (const x of [0, 16, 32, 48]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 32); c.stroke(); } c.beginPath(); c.moveTo(0, 16); c.lineTo(64, 16); c.stroke(); }) }), { slack: 0.4 })); b.renderOrder = 31; b.userData.unseen = true; actors.add(b); who.ball = b; }
      }
      folk.push(who);
    });
  }
  // a resident on the visitor's floor: steps out of one lift, crosses the lobby, takes the other. Drawn with the model, so walls and
  // doors hide them. Returns the lift whose doors must stand open. `on`: the visitor is walking this floor and sees the model itself
  const LIFT_FOLK = ["walkA", "walkD", "walkC", "walkB"];
  function resident(T, dt, x, z, on) {
    let q = T.guest;
    if (!on || (q && q.none)) { if (q?.m) q.m.visible = q.s.visible = false; return null; }
    if (!q) {
      const pair = T.fit.lifts.filter((l) => !l.service).slice(0, 2); if (pair.length < 2) { T.guest = { none: true }; return null; }
      q = T.guest = { pair, n: 0, t: 0, stage: 0, mid: [(pair[0].door[0] + pair[1].door[0]) / 2, (pair[0].door[1] + pair[1].door[1]) / 2] };
    }
    if (Math.hypot(x - q.mid[0], z - q.mid[1]) > 13) { if (q.m) q.m.visible = q.s.visible = false; return null; }
    call(); if (!sheet.map?.isTexture) return null;
    const heart = (l) => [(l.shaft[0] + l.shaft[2]) / 2, (l.shaft[1] + l.shaft[3]) / 2], before = (l) => [l.door[0] + l.out[0] * 0.95, l.door[1] + l.out[1] * 0.95];
    if (!q.m) {
      q.m = new THREE.Mesh(one, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02, side: THREE.DoubleSide, toneMapped: false }));
      q.s = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: shade, depthWrite: false, transparent: true, toneMapped: false }));
      q.s.renderOrder = 1; q.m.renderOrder = 2; q.m.userData.unseen = q.s.userData.unseen = true; T.level.add(q.s, q.m);
    }
    if (!q.f) {   // the next one
      const f = q.f = FIGURES[LIFT_FOLK[q.n % LIFT_FOLK.length]], [u, v, fw, fh] = f.box, cols = f.steps / (f.rows || 1), map = sheet.map.clone(), [a, b] = q.n % 2 ? [q.pair[1], q.pair[0]] : q.pair;
      map.repeat.set(fw / cols, fh / (f.rows || 1)); map.needsUpdate = true; q.m.material.map?.dispose(); q.m.material.map = map; q.m.material.needsUpdate = true;
      q.step = (k) => map.offset.set(u + ((k % cols) * fw) / cols, 1 - v - ((Math.floor(k / cols) + 1) * fh) / (f.rows || 1)); q.step(0);
      q.a = a; q.b = b; q.path = [heart(a), before(a), before(b), heart(b)]; q.legs = q.path.slice(1).map((p, i) => Math.hypot(p[0] - q.path[i][0], p[1] - q.path[i][1])); q.len = q.legs.reduce((i, j) => i + j); q.d = 0;
    }
    q.t += dt;
    const inCar = T.fit.car(x, z), mine = inCar >= 0 && (T.fit.lifts[inCar] === q.a || T.fit.lifts[inCar] === q.b);
    // 0 on the way, 1 the doors open, 2 across the lobby, 3 the doors close behind them
    if (q.stage === 0 && q.t > (q.n ? 5 : 1.5) && !mine) { q.stage = 1; q.t = 0; }
    else if (q.stage === 1 && q.a.open > 0.85) { q.stage = 2; q.t = 0; }
    else if (q.stage === 2) { q.d = Math.min(q.len, q.d + dt * 1.05); if (q.d >= q.len) { q.stage = 3; q.t = 0; } }
    else if (q.stage === 3 && (q.b.open < 0.03 || q.t > 4)) { q.stage = 0; q.t = 0; q.n++; q.f = null; q.m.visible = q.s.visible = false; return null; }
    let d = q.d, k = 0; while (k < q.legs.length - 1 && d > q.legs[k]) d -= q.legs[k++];
    const [ax, az] = q.path[k], [bx, bz] = q.path[k + 1], j = d / q.legs[k], px = ax + (bx - ax) * j, pz = az + (bz - az) * j, ux = (bx - ax) / q.legs[k], uz = (bz - az) / q.legs[k];
    let gx = -uz, gz = ux; if (gx * (x - px) + gz * (z - pz) < 0) { gx = -gx; gz = -gz; }
    const flat0 = Math.atan2(gx, gz); let off = Math.atan2(x - px, z - pz) - flat0; off = Math.atan2(Math.sin(off), Math.cos(off));
    const turn = flat0 + Math.sign(off) * Math.min(Math.abs(off), 0.9);
    q.step(q.stage === 2 ? Math.floor((q.d * q.f.steps) / 1.45) % q.f.steps : 0);
    const wide = q.f.m * q.f.ratio; q.m.scale.set(wide * (Math.cos(turn) * ux - Math.sin(turn) * uz < 0 ? -1 : 1), q.f.m, 1);
    q.m.position.set(px, 0.012, pz); q.m.rotation.y = turn; q.s.position.set(px, 0.02, pz); q.s.rotation.y = turn; q.s.scale.set(0.85, 1, 0.55);
    const lit = 0.96 - 0.2 * night.value; q.m.material.color.setRGB(lit, lit * (1 - 0.05 * night.value), lit * (1 - 0.14 * night.value));
    q.m.visible = q.s.visible = q.stage > 0 && Math.hypot(x - px, z - pz) > 0.95;
    return q.stage === 1 ? q.a : q.stage === 2 ? (q.d < q.legs[0] + 0.5 ? q.a : q.d > q.len - q.legs[2] - 1.3 ? q.b : null) : null;
  }
  const call = () => { if (sheet.map || !Object.keys(FIGURES).length) return; sheet.map = true; new THREE.TextureLoader().load(SHEET, settle); };   // fetched when the visitor first goes outside
  function mill(dt, eye, place) {
    call();
    for (const p of folk) {
      const { m, w } = p, here = p.place === place, seen = here && !(w.child && night.value > 0.85); m.visible = seen; if (p.s) p.s.visible = seen; if (p.ball) p.ball.visible = seen;
      if (!seen || w.swing !== undefined) continue;
      if (w.path) {
        if (!still) p.go = (p.go + (dt * w.speed) / p.len) % 2;
        const back = p.go > 1; let d = (back ? 2 - p.go : p.go) * p.len, k = 0; while (k < p.legs.length - 1 && d > p.legs[k]) d -= p.legs[k++];
        const a = w.path[k], b = w.path[k + 1], q = d / p.legs[k]; m.position.set(a[0] + (b[0] - a[0]) * q, p.y, a[1] + (b[1] - a[1]) * q);
        ahead.set(b[0] - a[0], 0, b[1] - a[1]).normalize().multiplyScalar(back ? -1 : 1);
        p.step(Math.floor((p.go * p.len * p.steps) / 1.45) % p.steps); p.s.position.set(m.position.x, p.y + 0.02, m.position.z);
      }
      face.set(eye.x - m.position.x, 0, eye.z - m.position.z).normalize(); let turn = Math.atan2(face.x, face.z);
      if (w.path) {   // seen from the side, and never turned more than 50 degrees from that
        flank.set(-ahead.z, 0, ahead.x); if (flank.dot(face) < 0) flank.negate(); const flat0 = Math.atan2(flank.x, flank.z); let off = turn - flat0; off = Math.atan2(Math.sin(off), Math.cos(off)); turn = flat0 + Math.sign(off) * Math.min(Math.abs(off), 0.5);
        m.scale.x = p.wide * (Math.cos(turn) * ahead.x - Math.sin(turn) * ahead.z < 0 ? -1 : 1);
      }
      m.rotation.y = turn; p.s.rotation.y = turn; m.visible = p.s.visible = Math.hypot(eye.x - m.position.x, eye.z - m.position.z) > 1.4;   // nobody walks through the visitor
      if (p.ball) { const f = (t * 1.55) % 1, up = still ? 0.6 : 0.12 + 0.62 * 4 * f * (1 - f); p.ball.position.set(m.position.x + Math.cos(turn) * w.ball[0] + Math.sin(turn) * 0.1, p.y + up, m.position.z - Math.sin(turn) * w.ball[0] + Math.cos(turn) * 0.1); p.ball.rotation.set(t * 2, t, 0); }
    }
  }

  // the distances round a spot, drawn once on arrival: halves of a metre in red, the rest in green
  let farRT = null, farCam = null, farFor = "", farY = 0, eyeWas = 0;
  const farMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    vertexShader: "varying vec3 vFar;\nvoid main(){\n#ifdef USE_INSTANCING\n vec4 q = instanceMatrix * vec4(position, 1.0);\n#else\n vec4 q = vec4(position, 1.0);\n#endif\n vec4 p = modelViewMatrix * q; vFar = p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying vec3 vFar;\nvoid main(){ float d = min(length(vFar) * 2.0, 254.0); gl_FragColor = vec4(floor(d) / 255.0, fract(d), 0.0, 1.0); }" });
  // the same for leaves: their gaps let what is behind them through
  const farLeaf = farMat.clone(); farLeaf.uniforms = { map: { value: null } };
  farLeaf.vertexShader = "varying vec2 vLeaf;\n" + farMat.vertexShader.replace("void main(){", "void main(){ vLeaf = uv;"); farLeaf.fragmentShader = "varying vec2 vLeaf; uniform sampler2D map;\n" + farMat.fragmentShader.replace("void main(){", "void main(){ if (texture2D(map, vLeaf).a < 0.42) discard;");
  function measure(renderer, scene, id, at, skip) {
    const calm = Math.abs(at.y - eyeWas) < 5e-4; eyeWas = at.y;   // measured again once the eye has come to rest: on arrival it is still climbing or sinking to its height
    if (farFor === id && (!calm || Math.abs(at.y - farY) < 0.004)) return; farFor = id; farY = at.y;
    if (!farRT) { farRT = new THREE.WebGLCubeRenderTarget(small ? 768 : 1024, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); farCam = new THREE.CubeCamera(0.1, 400, farRT); over.far.value = farRT.texture; }
    const hidden = [], worn = [], auto = renderer.shadowMap.autoUpdate, a = renderer.getClearAlpha(), c = renderer.getClearColor(new THREE.Color());
    scene.traverseVisible((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material, far = o.userData.far;   // far: counted here all the same: the towers' glass, and leaves
      if (far && !skip.includes(o)) { worn.push([o, o.material]); if (far === "leaf") farLeaf.uniforms.map.value = m.map; o.material = far === "leaf" ? farLeaf : farMat; return; }
      if (skip.includes(o) || o === group || o === actors || (m && (!o.isMesh || o.userData.unseen || m.transparent || m.alphaTest > 0 || m.depthWrite === false || m.colorWrite === false))) { o.visible = false; hidden.push(o); } else if (m) { worn.push([o, o.material]); o.material = farMat; } });
    renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0xffffff, 1);
    farCam.position.copy(at); farCam.updateMatrixWorld(); farCam.update(renderer, scene);
    renderer.setClearColor(c, a); renderer.shadowMap.autoUpdate = auto; for (const [o, m] of worn) o.material = m;
    for (const o of hidden) o.visible = true;
  }

  let t = 0;
  // what is drawn along its way while the shutter is open (optics.js)
  const moving = { cars: { geo: body, n, steer, uniforms: { carWay: { value: way }, carGone: gone }, rate: still ? 0 : 7.5 / road.len, on: false }, list: [] };
  const movers = (place, eye) => {
    moving.cars.on = !still && group.visible && road.at.some((q) => Math.hypot(q.x - eye.x, q.z - eye.z) < 60);
    moving.list.length = 0; if (still || !place) return moving; for (const m of seats) moving.list.push(m);
    for (const p of folk) if (p.m.visible && p.place === place) { if (p.w.path || p.w.swing !== undefined) moving.list.push(p.m); if (p.ball) moving.list.push(p.ball); } return moving; };
  return { group, actors, measure, resident, cast, movers,
    // nt: how far into the night; show: how much of the surroundings are up; over the picture of a spot: `spot` where its eye is
    tick(dt, nt, show, spot, eye, place) {
      night.value = nt; group.visible = show > 0.02; group.userData.road.opacity = show; kinds[4].material.opacity = nt * 0.9 * show; kinds[4].visible = nt > 0.05;
      if (!still) { t += dt; if (group.visible) drive(dt); }
      seats.forEach((m, i) => (m.rotation.x = still ? 0 : (0.2 + 0.05 * Math.sin(t * 0.13 + i * 2)) * Math.sin((t * 2 * Math.PI) / 2.75 + i * 2.1)));
      now.value = t % 3600; if (place && actors.visible) mill(dt, eye, place);
      seats.forEach((m, i) => (under[i].position.z = m.position.z - 1.8 * Math.sin(m.rotation.x)));
      over.on.value = spot && farFor ? 1 : 0; if (spot) over.spot.value.copy(spot);
    } };
}
