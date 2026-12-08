// Jabali Towers: the 3D scene. Everything here is drawn in code (no model files).
// The page drives it by calling scene.set(state) every frame; see app.js.
import * as THREE from "./vendor/three.module.min.js";

export const FH = 3.3; // floor-to-floor height, in scene units (about a metre)
export const TOWERS = [
  { id: "A", floors: 31, w: 27, d: 23, r: 5.5, x: -20, z: -2, rot: 0.05, bays: 46, seed: 7, crown: [7, 4.5, 0.6] },
  { id: "B", floors: 20, w: 25, d: 23, r: 5.5, x: 21, z: 3, rot: -0.09, bays: 44, seed: 3, crown: [6, 4, 3.4] },
];
export const POD = { w: 96, d: 46, h: 15, x: 0, z: 0 };
const HMAX = TOWERS[0].floors * FH;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s + 0x6d2b79f5) >>> 0), (((s ^ (s >>> 15)) * (1 | s)) >>> 0) / 4294967296);
}

// A rounded rectangle as a ring of [x, z] points.
export function outline(w, d, r, seg = 7, grow = 0) {
  const hw = w / 2 + grow, hd = d / 2 + grow, rr = r + grow, pts = [];
  const cs = [[hw - rr, hd - rr, 0], [-(hw - rr), hd - rr, 0.5], [-(hw - rr), -(hd - rr), 1], [hw - rr, -(hd - rr), 1.5]];
  for (const [cx, cz, a0] of cs)
    for (let i = 0; i <= seg; i++) {
      const a = (a0 + (i / seg) * 0.5) * Math.PI;
      pts.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
    }
  return pts;
}

// A vertical wall that follows a ring of points; top can vary along the ring.
export function shell(pts, y0, top, uRepeat = 1) {
  const n = pts.length, pos = [], uv = [], idx = [], cum = [0];
  let L = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(L);
  }
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n], u = cum[i] / L;
    const y1 = typeof top === "function" ? top(u) : top;
    pos.push(p[0], y0, p[1], p[0], y1, p[1]);
    uv.push(u * uRepeat, 0, u * uRepeat, 1);
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function slabGeo(w, d, r, thick = 0.45, grow = 0) {
  const pts = outline(w, d, r, 7, grow), s = new THREE.Shape();
  pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Tower skin: terracotta fins, balcony bands, dark glass, and a second map of lit windows.
export function facadeMaps(t) {
  const bw = 22, fh = 40, W = t.bays * bw, H = t.floors * fh, r = rng(t.seed), lit = [];
  const map = canvasTex(W, H, (g) => {
    for (let f = 0; f < t.floors; f++) {
      const y = H - (f + 1) * fh;
      for (let b = 0; b < t.bays; b++) {
        const on = r() < 0.4;
        if (on) lit.push([b, f, r()]);
        g.fillStyle = on ? "#c9945a" : r() < 0.5 ? "#27313a" : "#1e262d";
        g.fillRect(b * bw, y, bw, fh);
      }
      g.fillStyle = "#7c452c"; g.fillRect(0, y + fh - 9, W, 9);   // balcony band
      g.fillStyle = "#b9764e"; g.fillRect(0, y + fh - 10, W, 2);  // its top edge
    }
    for (let b = 0; b < t.bays; b++) {                            // vertical fins
      g.fillStyle = b % 2 ? "#a25c3a" : "#8c4c2e"; g.fillRect(b * bw, 0, 4, H);
      if (b % 4 === 0) { g.fillStyle = "#bf8158"; g.fillRect(b * bw - 1, 0, 6, H); }
    }
  });
  const glow = canvasTex(W, H, (g) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    for (const [b, f, k] of lit) {
      g.fillStyle = `rgb(255,${(170 + k * 60) | 0},${(95 + k * 70) | 0})`;
      g.fillRect(b * bw + 5, H - (f + 1) * fh + 4, bw - 7, fh - 15);
    }
  });
  return { map, glow };
}

export function latticeTex() {
  const t = canvasTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#e3a56c"; g.lineWidth = 3;
    for (let x = -h; x < w + h; x += 22) {
      g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * 0.9, 0); g.stroke();
      g.beginPath(); g.moveTo(x + 8, 0); g.lineTo(x + h * 0.6 + 8, h); g.stroke();
    }
    g.lineWidth = 5; g.beginPath(); g.moveTo(0, 3); g.lineTo(w, 3); g.stroke();
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function podiumTex() {
  return canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = "#3a2218"; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 9) { g.fillStyle = x % 27 ? "#7a4a2f" : "#5c3522"; g.fillRect(x, 0, 5, h * 0.62); } // timber slats
    g.fillStyle = "#2a1810"; g.fillRect(0, h * 0.62, w, 6);
    for (let x = 6; x < w; x += 64) {                                   // lit shopfronts
      const gr = g.createLinearGradient(0, h * 0.66, 0, h);
      gr.addColorStop(0, "#ffd9a0"); gr.addColorStop(1, "#e08a4a");
      g.fillStyle = gr; g.fillRect(x, h * 0.66, 52, h * 0.34);
    }
  });
}

function windowTex(cols, rows, seed) {
  const r = rng(seed), cw = 16, rh = 20;
  const draw = (lit) => (g, w, h) => {
    g.fillStyle = lit ? "#000" : "#4a3a36"; g.fillRect(0, 0, w, h);
    const rr = rng(seed);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const on = rr() < 0.34;
      if (lit) { if (on) { g.fillStyle = rr() < 0.5 ? "#ffd49a" : "#f6b77a"; g.fillRect(x * cw + 4, y * rh + 5, cw - 7, rh - 10); } else rr(); }
      else { g.fillStyle = on ? "#8a6a4a" : "#1a1d22"; g.fillRect(x * cw + 4, y * rh + 5, cw - 7, rh - 10); rr(); }
    }
  };
  void r;
  return { map: canvasTex(cols * cw, rows * rh, draw(false)), glow: canvasTex(cols * cw, rows * rh, draw(true)) };
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const HOR = new THREE.Color("#b0623a"), MID = new THREE.Color("#3a2440"), TOP = new THREE.Color("#0a0b1c");
  const FOG = new THREE.Color("#3d2426");
  scene.fog = new THREE.FogExp2(FOG, 0.00115);
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 4000);

  // Sky
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(2600, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { hor: { value: HOR }, mid: { value: MID }, top: { value: TOP }, fogc: { value: FOG } },
      vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: "uniform vec3 hor,mid,top,fogc; varying vec3 p; void main(){ float h = normalize(p).y; vec3 c = mix(fogc, hor, smoothstep(-.01,.035,h)); c = mix(c, mid, smoothstep(.03,.2,h)); c = mix(c, top, smoothstep(.14,.6,h)); gl_FragColor = vec4(c,1.); }",
    })
  ));

  scene.add(new THREE.HemisphereLight("#8a86c8", "#5a3020", 1.5));
  const sun = new THREE.DirectionalLight("#ff9a5c", 1.9);
  sun.position.set(-260, 90, 140);
  scene.add(sun);
  const fill = new THREE.DirectionalLight("#7d8bd0", 0.5);
  fill.position.set(200, 160, -120);
  scene.add(fill);

  // ---- Ground, roads, lake -------------------------------------------------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: "#4a2616", roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(132, 78), new THREE.MeshStandardMaterial({ color: "#8a4526", roughness: 1 }));
  pad.rotation.x = -Math.PI / 2; pad.position.y = 0.06;
  scene.add(pad);
  const roadMat = new THREE.MeshStandardMaterial({ color: "#17151a", roughness: 0.9 });
  const ROADS = [[0, 62, 1400, 13, 0], [0, -62, 1400, 9, 0], [-92, 0, 9, 1400, 0], [92, 0, 13, 1400, 0], [0, 250, 1400, 9, 0], [-330, 0, 9, 1400, 0], [330, 0, 9, 1400, 0], [0, -280, 1400, 9, 0]];
  for (const [x, z, w, d] of ROADS) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.04, z);
    scene.add(m);
  }
  const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: "#3a4a66", roughness: 0.18, metalness: 0.7 }));
  lake.rotation.x = -Math.PI / 2; lake.scale.set(120, 62, 1); lake.position.set(-470, 0.08, -150); lake.rotation.z = 0.5;
  scene.add(lake);

  // ---- The surrounding city: low blocks, trees, coffee rows, street lights --
  const r = rng(11), dummy = new THREE.Object3D();
  const free = (x, z, m = 0) => !(Math.abs(x) < 84 + m && Math.abs(z) < 54 + m) && !ROADS.some(([rx, rz, w, d]) => Math.abs(x - rx) < w / 2 + 8 && Math.abs(z - rz) < d / 2 + 8);
  const classes = [{ h: 9, n: 230, cols: 7, rows: 3 }, { h: 19, n: 120, cols: 7, rows: 6 }, { h: 36, n: 30, cols: 8, rows: 11 }];
  const blockMats = [];
  classes.forEach((c, ci) => {
    const tex = windowTex(c.cols, c.rows, 20 + ci);
    const mat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.glow, emissive: "#ffffff", emissiveIntensity: 1.25, roughness: 0.85 });
    blockMats.push(mat);
    const roof = new THREE.MeshStandardMaterial({ color: "#2a2422", roughness: 1 });
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [mat, mat, roof, roof, mat, mat], c.n);
    let k = 0, guard = 0;
    while (k < c.n && guard++ < 9000) {
      const x = (r() - 0.5) * 1500, z = (r() - 0.5) * 1300 - 40;
      if (z < -330 && x > -200 && x < 420) continue;             // coffee fields stay open
      if (!free(x, z, 10)) continue;
      if (Math.hypot(x + 470, z + 150) < 150) continue;          // the lake
      const near = Math.hypot(x, z);
      if (ci === 2 && near > 520) continue;
      const w = 16 + r() * 22, d = 14 + r() * 20, h = c.h * (0.7 + r() * 0.6);
      dummy.position.set(x, h / 2, z); dummy.scale.set(w, h, d); dummy.rotation.set(0, r() < 0.5 ? 0 : Math.PI / 2, 0);
      dummy.updateMatrix(); im.setMatrixAt(k++, dummy.matrix);
    }
    im.count = k;
    scene.add(im);
  });

  const treeGeo = new THREE.IcosahedronGeometry(1, 0);
  const treeMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, flatShading: true });
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, 1700);
  const tc = new THREE.Color();
  let tk = 0;
  const addTree = (x, z, s, y = 0) => {
    if (tk >= 1700) return;
    dummy.position.set(x, y + s * 0.8, z); dummy.scale.set(s * (0.9 + r() * 0.4), s, s * (0.9 + r() * 0.4)); dummy.rotation.set(0, r() * 6, 0);
    dummy.updateMatrix(); trees.setMatrixAt(tk, dummy.matrix);
    trees.setColorAt(tk++, tc.setHSL(0.27 + r() * 0.08, 0.35 + r() * 0.2, 0.1 + r() * 0.08));
  };
  for (let i = 0; i < 950; i++) {
    const x = (r() - 0.5) * 1700, z = (r() - 0.5) * 1500;
    if (free(x, z, 2) && Math.hypot(x + 470, z + 150) > 125) addTree(x, z, 3 + r() * 5);
  }
  for (let i = 0; i < 46; i++) addTree(-70 + i * 3.1 + r(), 48 + r() * 4, 2.2 + r() * 1.5);                 // street trees by the plot
  for (let i = 0; i < 60; i++) addTree(-470 + Math.cos(i) * (118 + r() * 30), -150 + Math.sin(i) * (70 + r() * 30), 4 + r() * 4);
  const roofTrees = [];
  for (let i = 0; i < 34; i++) roofTrees.push([POD.x + (r() - 0.5) * (POD.w - 8), POD.z + (r() - 0.5) * (POD.d - 6), 1.2 + r() * 1.3]);
  // Coffee rows: Tatu City was coffee land, and the estates still surround it.
  for (let row = 0; row < 26; row++) for (let i = 0; i < 26; i++) addTree(-150 + i * 20 + (row % 2) * 10, -360 - row * 11, 2.1 + r() * 0.8);
  trees.count = tk;
  scene.add(trees);

  const lp = [];
  for (const [x, z, w, d] of ROADS) {
    const along = w > d, len = Math.max(w, d);
    for (let s = -len / 2; s < len / 2; s += 26) for (const side of [-1, 1]) {
      const px = along ? x + s : x + side * (w / 2 + 1.5), pz = along ? z + side * (d / 2 + 1.5) : z + s;
      if (Math.abs(px) < 900 && Math.abs(pz) < 800) lp.push(px, 5.5, pz);
    }
  }
  const lamps = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lp, 3)),
    new THREE.PointsMaterial({ color: "#ffbf7a", size: 5, sizeAttenuation: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  scene.add(lamps);

  // ---- Survey grid and plot outline (chapter 1) -----------------------------
  const gl = [];
  for (let x = -66; x <= 66; x += 6) gl.push(x, 0.2, -39, x, 0.2, 39);
  for (let z = -39; z <= 39; z += 6) gl.push(-66, 0.2, z, 66, 0.2, z);
  const grid = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(gl, 3)),
    new THREE.LineBasicMaterial({ color: "#f1d2a6", transparent: true, opacity: 0.32 })
  );
  scene.add(grid);
  const po = [];
  const ring = [[-POD.w / 2, -POD.d / 2], [POD.w / 2, -POD.d / 2], [POD.w / 2, POD.d / 2], [-POD.w / 2, POD.d / 2]];
  ring.forEach((p, i) => { const q = ring[(i + 1) % 4]; for (let k = 0; k < 24; k++) po.push(lerp(p[0], q[0], k / 24), 0.3, lerp(p[1], q[1], k / 24), lerp(p[0], q[0], (k + 1) / 24), 0.3, lerp(p[1], q[1], (k + 1) / 24)); });
  const plotLine = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(po, 3)),
    new THREE.LineBasicMaterial({ color: "#f0a763" })
  );
  scene.add(plotLine);

  // ---- The building ---------------------------------------------------------
  const cutB = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); // blueprint lines
  const cutS = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); // concrete structure
  const cutF = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); // finished facade
  const building = new THREE.Group();
  scene.add(building);

  const concrete = new THREE.MeshStandardMaterial({ color: "#a39a8f", roughness: 0.95, clippingPlanes: [cutS] });
  const coreMat = new THREE.MeshStandardMaterial({ color: "#7d766e", roughness: 1, clippingPlanes: [cutS] });
  const blueMat = new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.9, clippingPlanes: [cutB] });
  const lattice = latticeTex();
  const skins = [], crowns = [], rings = [], towerGroups = [];

  // Podium
  const podConcrete = new THREE.Mesh(new THREE.BoxGeometry(POD.w, POD.h, POD.d), concrete);
  podConcrete.position.set(POD.x, POD.h / 2, POD.z);
  building.add(podConcrete);
  const pt = podiumTex(); pt.wrapS = THREE.RepeatWrapping;
  const podSide = new THREE.MeshStandardMaterial({ map: pt, emissiveMap: pt, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.8, clippingPlanes: [cutF] });
  const podRoof = new THREE.MeshStandardMaterial({ color: "#2f3a26", roughness: 1, clippingPlanes: [cutF] });
  const podSkin = new THREE.Mesh(new THREE.BoxGeometry(POD.w + 0.8, POD.h + 0.3, POD.d + 0.8), [podSide, podSide, podRoof, podRoof, podSide, podSide]);
  podSkin.position.set(POD.x, POD.h / 2 + 0.15, POD.z);
  building.add(podSkin);
  const roofGarden = new THREE.InstancedMesh(treeGeo, new THREE.MeshStandardMaterial({ color: "#3f6a34", roughness: 1, flatShading: true, clippingPlanes: [cutF] }), roofTrees.length);
  roofTrees.forEach(([x, z, s], i) => { dummy.position.set(x, POD.h + 0.4 + s * 0.8, z); dummy.scale.setScalar(s); dummy.rotation.set(0, i, 0); dummy.updateMatrix(); roofGarden.setMatrixAt(i, dummy.matrix); });
  building.add(roofGarden);
  const pe = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(POD.w, POD.h, POD.d)), blueMat);
  pe.position.copy(podConcrete.position);
  building.add(pe);

  for (const t of TOWERS) {
    const H = t.floors * FH, g = new THREE.Group();
    g.position.set(t.x, 0, t.z); g.rotation.y = t.rot;
    building.add(g); towerGroups.push(g);

    // concrete: one slab per floor plus the lift core
    const slabs = new THREE.InstancedMesh(slabGeo(t.w, t.d, t.r), concrete, t.floors + 1);
    for (let f = 0; f <= t.floors; f++) { dummy.position.set(0, f * FH - 0.45, 0); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); slabs.setMatrixAt(f, dummy.matrix); }
    g.add(slabs);
    const core = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.3, H, t.d * 0.34), coreMat);
    core.position.y = H / 2; g.add(core);
    const colGeo = new THREE.BoxGeometry(0.7, H, 0.7), cols = new THREE.InstancedMesh(colGeo, coreMat, 10);
    outline(t.w, t.d, t.r, 1, -1.6).forEach((p, i) => { if (i < 10) { dummy.position.set(p[0], H / 2, p[1]); dummy.updateMatrix(); cols.setMatrixAt(i, dummy.matrix); } });
    g.add(cols);

    // blueprint: a loop at every floor and uprights round the edge
    const pts = outline(t.w, t.d, t.r, 5), bl = [];
    for (let f = 0; f <= t.floors; f++) pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; bl.push(p[0], f * FH, p[1], q[0], f * FH, q[1]); });
    pts.forEach((p, i) => { if (i % 3 === 0) bl.push(p[0], 0, p[1], p[0], H, p[1]); });
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(bl, 3)), blueMat));

    // finished skin
    const maps = facadeMaps(t);
    const skinMat = new THREE.MeshStandardMaterial({ map: maps.map, emissiveMap: maps.glow, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.72, metalness: 0.08, side: THREE.DoubleSide, clippingPlanes: [cutF] });
    const skin = new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.35), 0, H), skinMat);
    g.add(skin); skins.push(skinMat);
    const cap = new THREE.Mesh(slabGeo(t.w, t.d, t.r, 0.5, 0.35), new THREE.MeshStandardMaterial({ color: "#3a2a22", roughness: 1, clippingPlanes: [cutF] }));
    cap.position.y = H - 0.5; g.add(cap);

    // the lattice crown, taller on one side
    const [c0, c1, ph] = t.crown;
    const crownMat = new THREE.MeshStandardMaterial({ map: lattice, emissiveMap: lattice, emissive: "#ffb574", emissiveIntensity: 0.55, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5, opacity: 0 });
    const crown = new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.5), H, (u) => H + c0 + c1 * Math.sin(u * Math.PI * 2 + ph), 9), crownMat);
    g.add(crown); crowns.push(crown);

    // glowing ring that marks the working level
    const ringMesh = new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.9), -0.35, 0.35), new THREE.MeshBasicMaterial({ color: "#ffe2b4", side: THREE.DoubleSide, transparent: true, opacity: 0.95, fog: false }));
    g.add(ringMesh); rings.push({ mesh: ringMesh, H });
  }

  // Selected floor in the home finder: a copper plate that slides out of the tower.
  const pick = new THREE.Group();
  const pickPlate = new THREE.Mesh(slabGeo(1, 1, 0.2, 0.5), new THREE.MeshBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.92, fog: false }));
  const pickRing = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#ffd9a8", transparent: true, opacity: 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pick.add(pickPlate, pickRing); pick.visible = false;
  scene.add(pick);
  let pickKey = "", pickSlide = 0;

  // ---- Location arcs (last chapter) -----------------------------------------
  const arcGroup = new THREE.Group();
  scene.add(arcGroup);
  const arcs = [];
  function setPlaces(list) {
    arcGroup.clear(); arcs.length = 0;
    for (const p of list) {
      const a = (p.bearing * Math.PI) / 180, end = new THREE.Vector3(Math.sin(a) * p.dist, 1, -Math.cos(a) * p.dist);
      const start = new THREE.Vector3(0, 40, 0), mid = start.clone().lerp(end, 0.5); mid.y = 60 + p.dist * 0.28;
      const pts = new THREE.QuadraticBezierCurve3(start, mid, end).getPoints(60);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#ffc98f", transparent: true, opacity: 0.95, fog: false }));
      const dot = new THREE.Mesh(new THREE.CircleGeometry(5, 24), new THREE.MeshBasicMaterial({ color: "#f0a763", fog: false, transparent: true }));
      dot.rotation.x = -Math.PI / 2; dot.position.copy(end);
      arcGroup.add(line, dot);
      arcs.push({ line, dot, end, id: p.id });
    }
  }

  // ---- Camera path: one key per chapter boundary -----------------------------
  const A = TOWERS[0], winY = 18 * FH + 1.5;
  const KEYS = [
    [[215, 120, 250], [0, 6, 0]],
    [[118, 54, 150], [0, 6, 0]],
    [[-112, 52, 150], [0, 34, 0]],
    [[-150, 92, 62], [0, 52, 0]],
    [[96, 44, 178], [0, 57, 0]],
    [[58, 62, 205], [0, 50, 0]],
    [[A.x + 3, winY + 0.4, A.z + A.d / 2 + 2.2], [A.x + 3, winY, A.z]],
    [[1.5, 640, -5], [-27, 0, 101]],   // from above, tilted towards Nairobi (south-south-west is up)
  ];
  const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[0])), false, "catmullrom", 0.35);
  const lookCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[1])), false, "catmullrom", 0.35);
  const NK = KEYS.length - 1, camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v = new THREE.Vector3();

  let W = 1, Hh = 1;
  function resize() {
    W = canvas.clientWidth || window.innerWidth; Hh = canvas.clientHeight || window.innerHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    camera.fov = W < Hh ? 52 : 38;
    camera.updateProjectionMatrix();
  }
  resize();

  // s: { u, grid, blue, struct, facade, lit, crown, shift, pick:{tower,floor}|null, arcs, time, mx, my }
  function set(s) {
    // camera
    const t = clamp(s.u / NK, 0, 1);
    posCurve.getPoint(t, camPos); lookCurve.getPoint(t, camLook);
    const calm = 1 - clamp((s.u - 5.2) / 0.6) + clamp((s.u - 6.3) / 0.5);     // no sway while flying to the window
    const sway = Math.sin(s.time * 0.12) * 0.05 * calm + (s.mx || 0) * 0.04 * calm;
    v.copy(camPos).sub(camLook).applyAxisAngle(THREE.Object3D.DEFAULT_UP, sway);
    if (camera.aspect < 1) v.multiplyScalar(1 + 0.5 * clamp(s.u - 6));       // tall screens: pull back so every arc fits
    camera.position.copy(camLook).add(v);
    camera.position.y += (s.my || 0) * -3 * calm;
    camera.lookAt(camLook);
    if (s.shift || s.lift) camera.setViewOffset(W, Hh, -s.shift * W, (s.lift || 0) * Hh, W, Hh); else camera.clearViewOffset();

    // chapter 1: survey grid and plot outline draw in
    grid.geometry.setDrawRange(0, Math.floor((gl.length / 3) * s.grid / 2) * 2);
    plotLine.geometry.setDrawRange(0, Math.floor((po.length / 3) * clamp(s.grid * 1.6) / 2) * 2);
    grid.material.opacity = 0.32 * (1 - clamp(s.struct * 3));
    pad.material.color.set("#8a4526").lerp(v.set(0.12, 0.09, 0.08), clamp(s.facade));

    // chapters 2 to 4: three cut heights
    const top = HMAX + 14;
    cutB.constant = s.blue * top;
    cutS.constant = s.struct * top - 0.01;
    cutF.constant = s.facade * top - 0.01;
    blueMat.opacity = 0.9 * (1 - clamp(s.struct * 1.15)) + 0.0;
    blueMat.visible = s.blue > 0.001 && blueMat.opacity > 0.01;
    const stage = s.facade > 0 && s.facade < 1 ? [s.facade, "#ffc27a"] : s.struct > 0 && s.struct < 1 ? [s.struct, "#fff0d2"] : s.blue > 0 && s.blue < 1 ? [s.blue, "#f0a763"] : null;
    for (const rg of rings) {
      const y = stage ? stage[0] * top : 0;
      rg.mesh.visible = !!stage && y < rg.H + 1;
      if (rg.mesh.visible) { rg.mesh.position.y = y; rg.mesh.material.color.set(stage[1]); }
    }
    const dim = s.pick ? 0.35 : 1;
    for (const m of skins) m.emissiveIntensity = lerp(m.emissiveIntensity, s.lit * 2.4 * dim, 0.12);
    podSide.emissiveIntensity = s.lit * 1.3;
    crowns.forEach((c) => { c.material.opacity = s.crown; c.visible = s.crown > 0.01; c.scale.y = 1; });
    lamps.material.opacity = 0.55 + 0.4 * s.lit;

    // home finder: selected floor
    if (s.pick) {
      const tw = TOWERS[s.pick.tower], key = s.pick.tower + ":" + s.pick.floor;
      if (key !== pickKey) {
        pickKey = key; pickSlide = 0;
        pickPlate.geometry.dispose(); pickPlate.geometry = slabGeo(tw.w, tw.d, tw.r, 0.6, 0.6);
        pickRing.geometry.dispose(); pickRing.geometry = shell(outline(tw.w, tw.d, tw.r, 8, 0.7), 0, FH);
      }
      pickSlide = lerp(pickSlide, 1, 0.07);
      pick.visible = true;
      pick.rotation.y = tw.rot;
      pick.position.set(tw.x, (s.pick.floor - 1) * FH, tw.z + pickSlide * 17);
      pickRing.position.z = -pickSlide * 17;
    } else { pick.visible = false; pickKey = ""; }

    // last chapter: arcs
    arcs.forEach((a, i) => {
      const k = clamp(s.arcs * (arcs.length + 1) - i * 0.7);
      a.line.geometry.setDrawRange(0, Math.floor(61 * k));
      a.line.visible = k > 0; a.dot.visible = k > 0.98;
    });
    scene.fog.density = lerp(0.00115, 0.00022, clamp((s.u - 6.1) / 0.6));
    renderer.toneMappingExposure = lerp(1.05, 1.75, clamp((s.u - 6.1) / 0.6));   // the map shot is seen from far away, lift it
    renderer.render(scene, camera);
  }

  // Screen position of each arc's end, for the HTML labels.
  function arcScreen(out) {
    arcs.forEach((a) => {
      v.copy(a.end).project(camera);
      out[a.id] = { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * Hh, on: a.dot.visible && v.z < 1 };
    });
    return out;
  }

  return { set, resize, setPlaces, arcScreen, floorsOf: (i) => TOWERS[i].floors, HMAX, FH };
}
