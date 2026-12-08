// Jabali Towers: the section model. A live 3D model of the podium and both towers that is cut by a
// horizontal plane, the way a section box cuts a building in Revit: below the cut the building is
// solid, and at the cut the floor is open so the homes on that level can be seen from above.
// The page drives it by calling section.set(state) every frame; see app.js.
//
// The floor layout is indicative. It follows the small key plans in the sales presentation (a central
// lift core, a three-bedroom home on one corner, a two-bedroom home beside it, one-bedroom homes and
// studios on the other sides). Replace layout() when the architect's typical floor plan is available.
import * as THREE from "./vendor/three.module.min.js";
import { TOWERS, POD, FH, outline, shell, canvasTex, facadeMaps, latticeTex, podiumTex } from "./scene.js";

const SLAB = 0.45;                 // thickness of a floor slab
const WH = FH - SLAB;              // clear wall height
const WT = 0.3;                    // wall thickness
const CUT_AT = 1.35;               // a plan is cut this far above the floor
const PX = 26, PAD = 1;            // plan textures: pixels per metre, margin in metres
const HTOP = TOWERS[0].floors * FH + 12;   // the cut ends above the taller crown
const POCHE = "#4a2a16";
const TINT = { "3br": "#eedfc9", "2br": "#e7d5bc", "1br": "#efe2cf", studio: "#e3d2bb" };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// One typical floor of a tower, in metres from the centre of the plate (x across, z down the page).
function layout(t) {
  const hw = t.w / 2, hd = t.d / 2, kx = 5.5, kz = 5, m = t.id === "B" ? -1 : 1;   // the second tower is mirrored
  const units = [
    { type: "3br", at: [-8.5, -7.8], poly: [[-hw, -hd], [0.5, -hd], [0.5, -kz], [-kx, -kz], [-kx, 0], [-hw, 0]] },
    { type: "1br", at: [9, -8.6], poly: [[0.5, -hd], [hw, -hd], [hw, -kz], [0.5, -kz]] },
    { type: "1br", at: [9.3, -1.8], poly: [[kx, -kz], [hw, -kz], [hw, kz], [kx, kz]] },
    { type: "studio", at: [8.8, 8.3], poly: [[4.5, kz], [hw, kz], [hw, hd], [4.5, hd]] },
    { type: "studio", at: [1, 8.6], poly: [[-2.5, kz], [4.5, kz], [4.5, hd], [-2.5, hd]] },
    { type: "2br", at: [-9.6, 5.2], poly: [[-hw, 0], [-kx, 0], [-kx, kz], [-2.5, kz], [-2.5, hd], [-hw, hd]] },
  ];
  const walls = [
    // corridor round the core, with a gap at each front door
    [-kx, -kz, -3.6, -kz], [-2.6, -kz, 1.8, -kz], [2.8, -kz, kx, -kz],
    [kx, -kz, kx, -2.6], [kx, -1.6, kx, kz],
    [-kx, kz, -4.6, kz], [-3.6, kz, 0.4, kz], [1.4, kz, 4.5, kz],
    [-kx, -kz, -kx, kz],
    // lift and stair core
    [-4, -3.5, 1, -3.5], [2.4, -3.5, 4, -3.5], [4, -3.5, 4, 3.5], [4, 3.5, -1, 3.5], [-2.4, 3.5, -4, 3.5], [-4, 3.5, -4, -3.5], [0, -3.5, 0, 3.5], [-4, 0, 4, 0],
    // walls between homes
    [0.5, -hd, 0.5, -kz], [-hw, 0, -kx, 0], [-2.5, kz, -2.5, hd], [4.5, kz, 4.5, hd], [kx, -kz, hw, -kz], [kx, kz, hw, kz],
    // rooms inside the homes
    [-7.5, -hd, -7.5, -7], [-3, -hd, -3, -7], [-hw, -4.6, -8.8, -4.6], [-9.6, -4.6, -9.6, -1.6],
    [6.8, -hd, 6.8, -7.6], [6.8, -7.6, 9.2, -7.6],
    [kx, 0.8, 10.2, 0.8], [10.2, 0.8, 10.2, 2.8],
    [9.5, kz, 9.5, 7.4], [2, kz, 2, 7.4],
    [-9, 0, -9, 3.2], [-7.2, 7.2, -7.2, hd], [-7.2, 7.2, -4.8, 7.2],
  ];
  return {
    kx, kz, m,
    units: units.map((u) => ({ type: u.type, at: [u.at[0], u.at[1] * m], poly: u.poly.map(([x, z]) => [x, z * m]) })),
    walls: walls.map(([a, b, c, d]) => [a, b * m, c, d * m]),
  };
}

// A flat plate with the given outline, lying at y = 0 and facing up. uv(x, z) gives its texture coordinates.
function plate(pts, uv, holes = []) {
  const s = new THREE.Shape();
  pts.forEach((p, i) => (i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])));
  s.closePath();
  for (const h of holes) {
    const hp = new THREE.Path();
    h.forEach((p, i) => (i ? hp.lineTo(p[0], -p[1]) : hp.moveTo(p[0], -p[1])));
    hp.closePath();
    s.holes.push(hp);
  }
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  if (uv) {
    const pos = g.attributes.position, a = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const [u, v] = uv(pos.getX(i), pos.getZ(i)); a.setXY(i, u, v); }
  }
  return g;
}

// The three drawings of a floor: what is on the floor, what the cut goes through, and one highlight per home type.
function planTextures(t, L) {
  const hw = t.w / 2, hd = t.d / 2, W = Math.round((t.w + 2 * PAD) * PX), H = Math.round((t.d + 2 * PAD) * PX);
  const ring = outline(t.w, t.d, t.r, 10), skin = outline(t.w, t.d, t.r, 10, 0.35);
  const frame = (g) => g.setTransform(PX, 0, 0, PX, (hw + PAD) * PX, (hd + PAD) * PX);
  const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
  const line = (g, a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };

  const floor = canvasTex(W, H, (g) => {
    frame(g); path(g, skin); g.clip();
    g.fillStyle = "#e9dcc8"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);
    for (const u of L.units) { path(g, u.poly); g.fillStyle = TINT[u.type]; g.fill(); }
    path(g, ring); g.strokeStyle = "rgba(128,84,52,.26)"; g.lineWidth = 3.4; g.stroke();                 // balcony band round the edge
    path(g, outline(t.w - 3.4, t.d - 3.4, Math.max(0.6, t.r - 1.7), 10)); g.strokeStyle = "rgba(74,42,22,.5)"; g.lineWidth = 0.08; g.stroke();
    g.fillStyle = "#cdbda8"; g.fillRect(-L.kx, -L.kz, 2 * L.kx, 2 * L.kz);                                // corridor
    g.fillStyle = "#a39483"; g.fillRect(-4, -3.5, 8, 7);                                                  // core
    g.strokeStyle = "rgba(50,32,22,.6)"; g.lineWidth = 0.07;
    for (const z0 of [-3.1, 0.4]) { g.strokeRect(0.5, z0, 3.1, 2.7); line(g, 0.5, z0, 3.6, z0 + 2.7); line(g, 3.6, z0, 0.5, z0 + 2.7); }   // two lifts
    for (let x = -3.6; x <= -0.5; x += 0.34) line(g, x, L.m > 0 ? -3.1 : 0.4, x, L.m > 0 ? -0.4 : 3.1);                                   // the stair
    g.strokeStyle = "rgba(74,42,22,.3)"; g.lineWidth = 0.06;
    for (const u of L.units) { path(g, u.poly); g.stroke(); }
  });

  const wall = canvasTex(W, H, (g) => {
    frame(g); g.lineCap = "square"; g.strokeStyle = POCHE; g.lineWidth = WT;
    for (const w of L.walls) line(g, ...w);
    g.save(); path(g, skin); g.clip(); g.lineWidth = 0.9; path(g, skin); g.stroke(); g.restore();          // the outside wall
  });

  const pick = {};
  for (const type of Object.keys(TINT)) pick[type] = canvasTex(W, H, (g) => {
    frame(g); path(g, skin); g.clip();
    for (const u of L.units) if (u.type === type) {
      path(g, u.poly); g.fillStyle = "rgba(240,150,70,.6)"; g.fill();
      g.strokeStyle = "#ffe0b4"; g.lineWidth = 0.2; g.stroke();
    }
  });
  const uv = (x, z) => [(x + hw + PAD) / (t.w + 2 * PAD), 1 - (z + hd + PAD) / (t.d + 2 * PAD)];
  return { floor, wall, pick, uv };
}

function labelTex(text) {
  return canvasTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '500 50px Jost, "IBM Plex Sans Arabic", sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    const tw = Math.min(w - 40, g.measureText(text).width + 56), x0 = (w - tw) / 2, r = 44;
    g.fillStyle = "rgba(20,11,8,.82)";
    g.beginPath(); g.moveTo(x0 + r, 20); g.arcTo(x0 + tw, 20, x0 + tw, 108, r); g.arcTo(x0 + tw, 108, x0, 108, r); g.arcTo(x0, 108, x0, 20, r); g.arcTo(x0, 20, x0 + tw, 20, r); g.closePath(); g.fill();
    g.fillStyle = "#ffe2bd"; g.fillText(text, w / 2, 66, w - 70);
  });
}

export function createSection(canvas, shade) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 3000);
  scene.add(new THREE.HemisphereLight("#fff3e2", "#6b4a3a", 1.35));
  const sun = new THREE.DirectionalLight("#fff1dc", 1.9); sun.position.set(-140, 240, 170); scene.add(sun);
  const fill = new THREE.DirectionalLight("#9fb0e0", 0.45); fill.position.set(180, 120, -140); scene.add(fill);

  const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);     // keeps what is below the cut
  const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);    // keeps what is above it (the ghost of the rest)
  const dummy = new THREE.Object3D();

  // drafting table: a faint grid, the plot, and the plane that does the cutting
  const grid = new THREE.GridHelper(640, 64, "#e9b27a", "#e9b27a");
  grid.material.transparent = true; grid.material.opacity = 0.1; grid.material.depthWrite = false;
  scene.add(grid);
  const rectLoop = (w, d, y, opacity) => {
    const p = [-w / 2, y, -d / 2, w / 2, y, -d / 2, w / 2, y, d / 2, -w / 2, y, d / 2];
    return new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity }));
  };
  scene.add(rectLoop(POD.w + 16, POD.d + 16, 0.1, 0.55));
  const sheet = new THREE.Group();
  const sheetFill = new THREE.Mesh(new THREE.PlaneGeometry(POD.w + 44, POD.d + 44), new THREE.MeshBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false }));
  sheetFill.rotation.x = -Math.PI / 2;
  sheet.add(sheetFill, rectLoop(POD.w + 44, POD.d + 44, 0, 0.6));
  scene.add(sheet);

  // ---- Podium ---------------------------------------------------------------
  const pt = podiumTex();
  const podSide = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.85, clippingPlanes: [cut] });
  const podTop = new THREE.MeshStandardMaterial({ color: "#44603a", roughness: 1, clippingPlanes: [cut] });
  const pod = new THREE.Mesh(new THREE.BoxGeometry(POD.w, POD.h, POD.d), [podSide, podSide, podTop, podTop, podSide, podSide]);
  pod.position.set(POD.x, POD.h / 2, POD.z);
  scene.add(pod);
  const holes = TOWERS.map((t) => {
    const c = Math.cos(t.rot), s = Math.sin(t.rot);
    return outline(t.w, t.d, t.r, 8, 0.4).map(([x, z]) => [t.x + x * c + z * s, t.z - x * s + z * c]);
  });
  const podRect = (g) => [[-POD.w / 2 + g, -POD.d / 2 + g], [POD.w / 2 - g, -POD.d / 2 + g], [POD.w / 2 - g, POD.d / 2 - g], [-POD.w / 2 + g, POD.d / 2 - g]];
  const hatch = canvasTex(64, 64, (g) => {
    g.fillStyle = "#dccbb4"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "rgba(74,42,22,.34)"; g.lineWidth = 2;
    for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); }
  });
  hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping;
  const podCap = new THREE.Group();
  podCap.add(
    new THREE.Mesh(plate(podRect(0), (x, z) => [x / 5, z / 5], holes), new THREE.MeshBasicMaterial({ map: hatch, toneMapped: false })),
    new THREE.Mesh(plate(podRect(0), null, [podRect(0.7)]), new THREE.MeshBasicMaterial({ color: POCHE, toneMapped: false }))
  );
  podCap.children[1].position.y = 0.01;
  scene.add(podCap);
  // the roof garden on the podium
  const pool = new THREE.Mesh(new THREE.BoxGeometry(17, 0.4, 7.5), new THREE.MeshStandardMaterial({ color: "#3fb9b3", roughness: 0.2, emissive: "#1c6f6c", emissiveIntensity: 0.5, clippingPlanes: [cut] }));
  pool.position.set(1, POD.h + 0.2, 10);
  scene.add(pool);
  const spots = [];
  for (let i = 0; i < 90 && spots.length < 30; i++) {
    const x = (((i * 37) % 91) / 91 - 0.5) * (POD.w - 8), z = (((i * 53) % 43) / 43 - 0.5) * (POD.d - 6);
    if (TOWERS.some((t) => Math.abs(x - t.x) < t.w / 2 + 2.5 && Math.abs(z - t.z) < t.d / 2 + 2.5)) continue;
    if (Math.abs(x - 1) < 10.5 && Math.abs(z - 10) < 5.5) continue;
    spots.push([x, z, 1.2 + ((i * 7) % 5) * 0.25]);
  }
  const garden = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: "#4f7a40", roughness: 1, flatShading: true, clippingPlanes: [cut] }), spots.length);
  spots.forEach(([x, z, s], i) => { dummy.position.set(x, POD.h + s * 0.8, z); dummy.scale.setScalar(s); dummy.rotation.set(0, i, 0); dummy.updateMatrix(); garden.setMatrixAt(i, dummy.matrix); });
  scene.add(garden);

  // ---- Towers ---------------------------------------------------------------
  const lattice = latticeTex();
  const wallMat = new THREE.MeshStandardMaterial({ color: "#f3e8d8", roughness: 0.95, clippingPlanes: [cut] });
  const linerMat = new THREE.MeshStandardMaterial({ color: "#efe3d2", roughness: 0.95, side: THREE.DoubleSide, clippingPlanes: [cut] });
  const slabMat = new THREE.MeshStandardMaterial({ color: "#b5a898", roughness: 1 });
  const ghostMat = new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.16, clippingPlanes: [above] });
  const box = new THREE.BoxGeometry(1, 1, 1);

  const towers = TOWERS.map((t) => {
    const L = layout(t), H = t.floors * FH, tex = planTextures(t, L), maps = facadeMaps(t);
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z); g.rotation.y = t.rot;
    scene.add(g);
    const ring = outline(t.w, t.d, t.r, 8), skinRing = outline(t.w, t.d, t.r, 8, 0.35);

    // the finished outside, the roof and the crown: all simply appear as the cut passes them
    g.add(new THREE.Mesh(shell(skinRing, 0, H), new THREE.MeshStandardMaterial({ map: maps.map, emissiveMap: maps.glow, emissive: "#ffffff", emissiveIntensity: 0.3, roughness: 0.74, metalness: 0.06, side: THREE.DoubleSide, clippingPlanes: [cut] })));
    const roof = new THREE.Mesh(plate(skinRing), new THREE.MeshStandardMaterial({ color: "#3a2a22", roughness: 1, clippingPlanes: [cut] }));
    roof.position.y = H; g.add(roof);
    const [c0, c1, ph] = t.crown;
    g.add(new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.5), H, (u) => H + c0 + c1 * Math.sin(u * Math.PI * 2 + ph), 9),
      new THREE.MeshStandardMaterial({ map: lattice, emissiveMap: lattice, emissive: "#ffb574", emissiveIntensity: 0.5, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5, clippingPlanes: [cut] })));

    // the floor the cut is passing through: its walls, its floor finish, the picked home and the labels
    const level = new THREE.Group();
    g.add(level);
    const walls = new THREE.InstancedMesh(box, wallMat, L.walls.length);
    L.walls.forEach(([x1, z1, x2, z2], i) => {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      dummy.position.set((x1 + x2) / 2, WH / 2, (z1 + z2) / 2); dummy.rotation.set(0, Math.atan2(-dz, dx), 0); dummy.scale.set(len + WT, WH, WT);
      dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix);
    });
    level.add(walls, new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.2), 0, WH), linerMat));
    const floor = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshStandardMaterial({ map: tex.floor, roughness: 0.9 }));
    floor.position.y = 0.02;
    const hl = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: tex.pick["1br"], transparent: true, depthWrite: false, toneMapped: false }));
    hl.position.y = 0.06; hl.visible = false;
    level.add(floor, hl);
    const labels = L.units.map((u) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      sp.position.set(u.at[0], CUT_AT + 1.4, u.at[1]); sp.scale.set(8.4, 2.1, 1); sp.renderOrder = 5; sp.visible = false; sp.userData.type = u.type;
      level.add(sp);
      return sp;
    });

    // what the cutting plane leaves behind: dark wall tops inside a floor, a solid plate inside a slab
    const wallCap = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: tex.wall, transparent: true, alphaTest: 0.4, toneMapped: false }));
    const slabCap = new THREE.Mesh(plate(skinRing), slabMat);
    const edge = new THREE.Mesh(shell(outline(t.w, t.d, t.r, 8, 0.75), -0.12, 0.12), new THREE.MeshBasicMaterial({ color: "#ffe6c2", side: THREE.DoubleSide, toneMapped: false }));
    g.add(wallCap, slabCap, edge);

    // the rest of the tower, still to come: one faint loop per floor
    const gp = [], pts = outline(t.w, t.d, t.r, 5);
    for (let f = 1; f <= t.floors; f++) pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; gp.push(p[0], f * FH, p[1], q[0], f * FH, q[1]); });
    pts.forEach((p, i) => { if (i % 3 === 0) gp.push(p[0], 0, p[1], p[0], H, p[1]); });
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)), ghostMat));

    return { t, H, tex, level, hl, hlType: "", labels, wallCap, slabCap, edge };
  });

  function setText(names) {
    const made = {};
    for (const T of towers) for (const sp of T.labels) {
      const type = sp.userData.type;
      made[type] ||= labelTex(names[type] || type);
      sp.material.map?.dispose?.();
      sp.material.map = made[type]; sp.material.needsUpdate = true;
    }
  }

  // ---- Free rotation: drag anywhere on the picture ---------------------------
  let yaw = 0, pitch = 0, drag = null, active = false;
  addEventListener("pointerdown", (e) => {
    if (!active || !(e.target instanceof Element) || e.target.closest("button,a,input,label,.panel,.modal,#top,footer")) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, mouse: e.pointerType === "mouse" };
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    yaw -= (e.clientX - drag.x) * 0.0065;
    if (drag.mouse) pitch = clamp(pitch + (e.clientY - drag.y) * 0.004, -0.32, 0.42);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, () => (drag = null));

  let W = 1, Hh = 1;
  function resize() {
    W = window.innerWidth; Hh = window.innerHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    camera.fov = W < Hh ? 50 : 38;
    camera.updateProjectionMatrix();
  }
  resize();

  const floorAt = (struct) => Math.min(TOWERS[0].floors, Math.floor((struct * HTOP) / FH));

  // s: { vis, struct, pick: { tower, floor, type } | null, shift, lift, dir, mx }
  let live = false, h = 0, homeK = 0, focus = TOWERS[0];
  const look = new THREE.Vector3();
  function set(s) {
    if (s.vis < 0.004) {
      if (live) { live = false; active = false; drag = null; yaw = pitch = 0; canvas.style.opacity = shade.style.opacity = 0; canvas.style.visibility = "hidden"; document.body.classList.remove("cutting"); }
      return;
    }
    if (!live) { live = true; canvas.style.visibility = "visible"; h = s.pick ? HTOP : s.struct * HTOP; homeK = s.pick ? 1 : 0; }
    canvas.style.opacity = shade.style.opacity = s.vis;
    if (active !== s.vis > 0.5) { active = s.vis > 0.5; document.body.classList.toggle("cutting", active); }

    // where the cut is: it follows the scroll while the towers rise, and glides to the chosen floor in the home finder
    const want = s.pick ? (s.pick.floor - 1) * FH + CUT_AT : s.struct * HTOP;
    h = lerp(h, want, s.pick ? 0.085 : 0.35);
    if (Math.abs(h - want) < 0.01) h = want;
    cut.constant = h; above.constant = -h;
    sheet.position.y = h - 0.06;
    podCap.visible = h < POD.h; podCap.position.y = h - 0.03;

    towers.forEach((T, i) => {
      const done = h >= T.H, f = Math.min(T.t.floors - 1, Math.floor(h / FH)), y0 = f * FH, inWall = h - y0 < WH;
      T.level.visible = !done; T.level.position.y = y0;
      T.wallCap.visible = !done; T.slabCap.visible = false; T.edge.visible = !done;   // the plan stays drawn at the cut the whole way up, so it never blinks between floors
      T.wallCap.position.y = T.slabCap.position.y = h - 0.01; T.edge.position.y = h;
      const sel = !!s.pick && s.pick.tower === i && !done;
      T.hl.visible = sel;
      if (sel && T.hlType !== s.pick.type) { T.hlType = s.pick.type; T.hl.material.map = T.tex.pick[s.pick.type]; T.hl.material.needsUpdate = true; }
      for (const sp of T.labels) sp.visible = sel && inWall;
    });

    // camera: a wide orbit while the towers rise, a close look down onto the chosen floor in the home finder
    homeK = lerp(homeK, s.pick ? 1 : 0, 0.07);
    if (s.pick) focus = TOWERS[s.pick.tower];
    const tall = W < Hh;
    look.set(lerp(0, focus.x, homeK), lerp(clamp(h - 9, 5, HTOP), h, homeK), lerp(0, focus.z, homeK));   // the camera climbs with the cut, so the plan at the cut stays in view
    const dist = lerp(132 * (tall ? 1.6 : 1), tall ? 98 : 76, homeK);
    const el = clamp(lerp(0.74, 0.95, homeK) + pitch, 0.2, 1.4);
    const az = lerp(-0.7 + s.struct * 1.0, -0.45 * (s.dir || 1), homeK) + yaw + (s.mx || 0) * 0.12;
    camera.position.set(look.x + dist * Math.sin(az) * Math.cos(el), look.y + dist * Math.sin(el), look.z + dist * Math.cos(az) * Math.cos(el));
    camera.lookAt(look);
    if (s.shift || s.lift) camera.setViewOffset(W, Hh, -s.shift * W, (s.lift || 0) * Hh, W, Hh); else camera.clearViewOffset();
    renderer.render(scene, camera);
  }

  return { set, resize, setText, floorAt };
}
