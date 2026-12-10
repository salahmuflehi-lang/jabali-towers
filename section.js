// Jabali Towers: the section model. A live 3D model of the podium and both towers that is cut by a
// horizontal plane, the way a section box cuts a building in Revit: below the cut the building is
// solid, and at the cut the floor is open so the homes on that level can be seen from above.
// The page drives it by calling section.set(state) every frame; see app.js.
//
// The floor of each tower is the architect's own typical floor (plans.js): its slab edge, glass line, walls, columns,
// homes, furniture, doors and lifts, from the general arrangement plans (the 3D pieces themselves are modelled in fitout.js). One typical floor stands for every level of its tower;
// the other levels of the real towers differ, and the page says so.
import * as THREE from "./vendor/three.module.min.js";
import { TOWERS as FILM, POD, FH, shell, canvasTex, latticeTex, podiumTex } from "./scene.js";
import { PLANS } from "./plans.js";
import { fitOut } from "./fitout.js?v=5";

// The towers here take the size of the real floors, which are larger than the ones in the opening film, so they stand
// further apart: about as far as on the architect's site plan.
const TOWERS = FILM.map((t, i) => ({ ...t, plan: PLANS[i], w: PLANS[i].w, d: PLANS[i].d, x: i ? 28.5 : -28, z: 0 }));
const SMALL = Math.min(window.innerWidth, window.innerHeight) < 820;

const SLAB = 0.45;                 // thickness of a floor slab
const WH = FH - SLAB;              // clear wall height
const WT = 0.3;                    // wall thickness
const CUT_AT = 1.35;               // a plan is cut this far above the floor
const PX = 40, PAD = 1;            // plan textures: pixels per metre, margin in metres
const HTOP = TOWERS[0].floors * FH + 12;   // the cut ends above the taller crown
const POCHE = "#4a2a16";
export const TINT = { studio: "#cfe2dc", "1br": "#f6dfc2", "2br": "#ebe0a9", "3br": "#eec6b1" };   // one soft colour per home type
const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));   // the short way round from angle a to angle b
// how far a point on a floor is from the edge of its slab: negative inside
const edgeDist = (t, x, z) => {
  const e = t.plan.edge;
  let best = Infinity;
  for (let i = 0, j = e.length - 1; i < e.length; j = i++) {
    const ax = e[j][0], az = e[j][1], dx = e[i][0] - ax, dz = e[i][1] - az, l2 = dx * dx + dz * dz, u = l2 ? clamp(((x - ax) * dx + (z - az) * dz) / l2) : 0;
    best = Math.min(best, Math.hypot(x - ax - dx * u, z - az - dz * u));
  }
  return inPoly(e, x, z) ? -best : best;
};
// a ring of points moved outwards by d metres (inwards if d is negative)
const grow = (pts, d) => {
  const n = pts.length;
  let a = 0;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  const s = a > 0 ? d : -d;
  return pts.map((p, i) => {
    const o = pts[(i + n - 1) % n], q = pts[(i + 1) % n];
    let ax = p[1] - o[1], az = o[0] - p[0], bx = q[1] - p[1], bz = p[0] - q[0];
    const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
    ax /= la; az /= la; bx /= lb; bz /= lb;
    let nx = ax + bx, nz = az + bz;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l; nz /= l;
    const k = Math.min(2, 1 / Math.max(0.2, nx * ax + nz * az));
    return [p[0] + nx * s * k, p[1] + nz * s * k];
  });
};
// the point on a floor that lies in direction th from its centre, `inset` metres in from the edge
const ringAt = (t, th, inset) => {
  const sx = Math.sin(th), sz = Math.cos(th);
  let lo = 0, hi = Math.hypot(t.w, t.d);
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (edgeDist(t, sx * m, sz * m) < -inset) lo = m; else hi = m; }
  return [sx * lo, sz * lo];
};
const inPoly = (poly, x, z) => {
  let k = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; }
  return k;
};

// One typical floor of a tower, as the architect drew it: metres from the middle of the plate (x across, z down the sheet).
function layout(t) {
  const P = t.plan;
  if (!P.open) P.open = openDoors(P);
  return { edge: P.edge, glass: P.glass, core: P.core, units: P.units, walls: P.open.walls, pieces: P.pieces, doors: P.open.doors, lifts: P.lifts, fins: P.fins };
}
// Corrections read off the sheets by hand, where the plan reading closed a way through that the architect drew open.
// tb: the front door of home B-1301, at the west end of the corridor north of the lifts. The reading took the open leaf
// and the notes beside it for walls and found no door there: `clear` is the patch of floor they stood on, `doors` the door.
const FIXES = { tb: { clear: [[-2.05, -6.65, -1.45, -5.45]], doors: [[-1, -6.45, -0.7, -5.65, -0.85, -5.65, -1, 0]] } };
// what is left of the rectangle w once the rectangle c is taken out of it
const minus = (w, c) => {
  if (w[0] >= c[2] || w[2] <= c[0] || w[1] >= c[3] || w[3] <= c[1]) return [w];
  const out = [], z0 = Math.max(w[1], c[1]), z1 = Math.min(w[3], c[3]);
  if (w[1] < c[1]) out.push([w[0], w[1], w[2], c[1]]);
  if (w[3] > c[3]) out.push([w[0], c[3], w[2], w[3]]);
  if (w[0] < c[0]) out.push([w[0], z0, c[0], z1]);
  if (w[2] > c[2]) out.push([c[2], z0, w[2], z1]);
  return out.filter((r) => r[2] - r[0] > 0.02 && r[3] - r[1] > 0.02);
};
// The walls and doors of a floor with every doorway open. On the sheets a door shut, or its threshold, is a thin line
// across the opening; read as a wall it stopped a visitor between the corridor and the lifts. Only a line no thicker
// than a door leaf's drawing, lying across a door the architect drew, is taken out, and only over the width of that door.
function openDoors(P) {
  const fix = FIXES[P.id] || {};
  let walls = P.walls;
  for (const c of fix.clear || []) walls = walls.flatMap((w) => minus(w, c));
  // a lift's own sliding doors were read as a hinged door too: the lift is modelled with its doors, so that one goes
  const atLift = ([a, b, c, d]) => P.lifts.some(([x0, z0, x1, z1, side, from, to]) => {
    const cx = (a + c) / 2, cz = (b + d) / 2, along = side % 2 ? cz : cx, out = side === 1 ? cx - x1 : side === 3 ? x0 - cx : side === 2 ? cz - z1 : z0 - cz;
    return along > from - 0.1 && along < to + 0.1 && out > -0.3 && out < 0.6;
  });
  const doors = P.doors.filter((d) => !atLift(d));
  for (const [a, b, c, d, , , , dz] of doors) {
    const x0 = Math.min(a, c), x1 = Math.max(a, c), z0 = Math.min(b, d), z1 = Math.max(b, d);
    const gap = dz !== 0 ? [x0, z0 - 0.12, x1, z1 + 0.12] : [x0 - 0.12, z0, x1 + 0.12, z1];   // the opening, and a little to each side of the wall it is in
    walls = walls.flatMap((w) => {
      const thick = dz !== 0 ? w[3] - w[1] : w[2] - w[0], across = dz !== 0 ? Math.min(x1, w[2]) - Math.max(x0, w[0]) : Math.min(z1, w[3]) - Math.max(z0, w[1]);
      return thick <= 0.12 && across >= 0.5 ? minus(w, gap) : [w];
    });
  }
  return { walls, doors: doors.concat(fix.doors || []) };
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
  const hw = t.w / 2, hd = t.d / 2;
  const sheet = (k, draw) => canvasTex(Math.round((t.w + 2 * PAD) * PX * k), Math.round((t.d + 2 * PAD) * PX * k), (g) => { frame(g, k); draw(g); });
  const frame = (g, k) => g.setTransform(PX * k, 0, 0, PX * k, (hw + PAD) * PX * k, (hd + PAD) * PX * k);
  const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
  const line = (g, a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  const fk = SMALL ? 0.75 : 1;
  // the soft shade that gathers where a wall or a piece of furniture meets a surface. Only the shade is drawn, not the shape.
  const shade = (g, k, reach, strength, rects) => {
    g.save();
    g.shadowColor = `rgba(44,26,14,${strength})`; g.shadowBlur = reach * PX * k; g.shadowOffsetX = 30000;
    g.translate(-30000 / (PX * k), 0);
    g.beginPath(); for (const [x0, z0, x1, z1] of rects) g.rect(x0, z0, x1 - x0, z1 - z0);
    g.fillStyle = "#000"; g.fill();
    g.restore();
  };
  const footprints = L.pieces.map(([, x, z, w, d]) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]);

  // The finishes are this site's own and indicative: oak boards in the homes, stone tiles in the lobbies, a timber deck outside.
  const floor = sheet(fk, (g) => {
    const r = rnd(t.seed * 31 + 5);
    path(g, L.edge); g.clip();
    g.fillStyle = "#e9dcc8"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);
    g.save(); path(g, L.glass); g.clip();
    g.fillStyle = "#cfc3b1"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);                                  // lift lobbies and corridors: stone tiles
    for (let x = -hw - 1; x < hw + 1; x += 0.8) for (let z = -hd - 1; z < hd + 1; z += 0.8) {
      const v = r(); g.fillStyle = v < 0.5 ? `rgba(255,250,240,${0.35 + v * 0.5})` : `rgba(226,214,198,${v})`; g.fillRect(x + 0.012, z + 0.012, 0.776, 0.776);
    }
    g.beginPath(); for (const u of L.units) { u.poly.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
    g.clip();
    g.fillStyle = "#8f6f4f"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);                                  // the homes: oak boards
    for (let z = -hd - 1; z < hd + 1; z += 0.125) for (let x = -hw - 1 - r() * 1.6; x < hw + 1;) {
      const len = 1.2 + r() * 1.2;
      g.fillStyle = `hsl(${29 + r() * 3},${30 + r() * 5}%,${56 + r() * 3.5}%)`; g.fillRect(x, z + 0.006, len - 0.01, 0.116);
      x += len;
    }
    for (let i = 0; i < 2600; i++) {   // a little grain along the boards
      const x = -hw - 1 + r() * (t.w + 2), z = -hd - 1 + r() * (t.d + 2);
      g.fillStyle = `rgba(${r() < 0.5 ? "70,42,22" : "255,236,208"},${0.03 + r() * 0.05})`; g.fillRect(x, z, 0.5 + r() * 1.4, 0.03);
    }
    g.restore();
    shade(g, fk, 0.55, 0.5, L.walls); shade(g, fk, 0.16, 0.55, L.walls); shade(g, fk, 0.3, 0.45, footprints);
    g.fillStyle = "#b3a594"; g.fillRect(L.core[0], L.core[1], L.core[2] - L.core[0], L.core[3] - L.core[1]);   // lift and stair core
    // the balconies: a timber deck between the glass wall and the edge of the slab
    g.save(); g.beginPath();
    for (const pts of [L.edge, L.glass]) { pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
    g.clip("evenodd");
    g.fillStyle = "#c9a27e"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);
    g.strokeStyle = "rgba(90,52,30,.28)"; g.lineWidth = 0.04;
    for (let x = -hw - 1; x < hw + 1; x += 0.42) line(g, x, -hd - 1, x, hd + 1);
    g.restore();
    path(g, L.edge); g.strokeStyle = "#8a4b2c"; g.lineWidth = 0.16; g.stroke();
  });
  // the architect's own drawing of the furniture and fittings lies over the floor as a sheet of its own, so it can be
  // taken away when a visitor walks the floor among the furniture itself
  const lines = sheet(fk, (g) => {
    path(g, L.glass); g.clip();
    g.globalAlpha = 0.6; for (const u of L.units) { path(g, u.poly); g.fillStyle = TINT[u.type]; g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = "rgba(74,42,22,.3)"; g.lineWidth = 0.06;
    for (const u of L.units) { path(g, u.poly); g.stroke(); }
  });
  const img = new Image();
  img.onload = () => { const g = lines.image.getContext("2d"); frame(g, fk); g.drawImage(img, -hw, -hd, t.w, t.d); lines.needsUpdate = true; };
  img.src = t.plan.furn;

  const wall = sheet(0.75, (g) => {
    g.fillStyle = POCHE;
    for (const [x0, z0, x1, z1] of L.walls) g.fillRect(x0, z0, x1 - x0, z1 - z0);
    g.strokeStyle = "#31454f"; g.lineWidth = 0.2; path(g, L.glass); g.stroke();                              // the glass wall behind the balconies
  });

  // the ceiling, seen when walking: plaster, shade along the walls, and small lights set into it (indicative)
  const ceil = sheet(0.6, (g) => {
    path(g, L.edge); g.clip();
    g.fillStyle = "#e6ddcf"; g.fillRect(-hw - 1, -hd - 1, t.w + 2, t.d + 2);
    shade(g, 0.6, 0.7, 0.4, L.walls);
    const free = (x, z) => inPoly(L.glass, x, z) && !L.walls.some(([x0, z0, x1, z1]) => x > x0 - 0.45 && x < x1 + 0.45 && z > z0 - 0.45 && z < z1 + 0.45);
    for (let x = -hw + 0.9; x < hw; x += 1.7) for (let z = -hd + 0.9; z < hd; z += 1.7) {
      if (!free(x, z)) continue;
      const gl = g.createRadialGradient(x, z, 0, x, z, 0.55);
      gl.addColorStop(0, "rgba(255,246,228,.95)"); gl.addColorStop(0.3, "rgba(255,240,214,.4)"); gl.addColorStop(1, "rgba(255,240,214,0)");
      g.fillStyle = gl; g.fillRect(x - 0.55, z - 0.55, 1.1, 1.1);
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, z, 0.055, 0, 6.3); g.fill();
      g.strokeStyle = "rgba(120,100,80,.55)"; g.lineWidth = 0.014; g.beginPath(); g.arc(x, z, 0.068, 0, 6.3); g.stroke();
    }
  });

  const pick = {};
  for (const type of Object.keys(TINT)) pick[type] = sheet(0.4, (g) => {
    path(g, L.edge); g.clip();
    for (const u of L.units) if (u.type === type) {
      path(g, u.poly); g.fillStyle = "rgba(240,150,70,.6)"; g.fill();
      g.strokeStyle = "#ffe0b4"; g.lineWidth = 0.2; g.stroke();
    }
  });
  const uv = (x, z) => [(x + hw + PAD) / (t.w + 2 * PAD), 1 - (z + hd + PAD) / (t.d + 2 * PAD)];
  return { floor, lines, wall, pick, ceil, uv };
}

// Daylight glass for the tower walls: panes, a few drawn curtains, a dark band at each floor.
function glassTex(t) {
  const bw = 24, fh = 48, W = t.bays * bw, H = t.floors * fh, r = rnd(t.seed);
  return canvasTex(W, H, (g) => {
    for (let f = 0; f < t.floors; f++) {
      const y = H - (f + 1) * fh;
      for (let b = 0; b < t.bays; b++) {
        const k = r();
        g.fillStyle = k < 0.14 ? "#e2d3b9" : k < 0.3 ? "#9db2bd" : k < 0.68 ? "#7c95a3" : "#657f8e";
        g.fillRect(b * bw, y, bw, fh);
      }
      g.fillStyle = "#5a3524"; g.fillRect(0, y + fh - 7, W, 7);
    }
    g.fillStyle = "#4a2d20";
    for (let b = 0; b < t.bays; b++) g.fillRect(b * bw, 0, 2, H);
  });
}

// The balustrade: terracotta slats under a bronze handrail, see-through between the slats.
function railTex() {
  const t = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#c27648"; for (let x = 4; x < w; x += 16) g.fillRect(x, 0, 8, h);
    g.fillStyle = "#6e4a30"; g.fillRect(0, 0, w, 9);
    g.fillStyle = "#b46a40"; g.fillRect(0, h - 6, w, 6);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// The roof garden on the podium, seen from above: lawn, paths, planting beds and the pool deck.
function gardenTex() {
  const S = 10;
  return canvasTex(POD.w * S, POD.d * S, (g, w, h) => {
    g.setTransform(S, 0, 0, S, w / 2, h / 2);
    g.fillStyle = "#6f9552"; g.fillRect(-POD.w / 2, -POD.d / 2, POD.w, POD.d);
    const r = rnd(11);
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? "rgba(88,128,64,.5)" : "rgba(128,160,86,.4)"; g.beginPath(); g.arc((r() - 0.5) * POD.w, (r() - 0.5) * POD.d, 0.6 + r() * 1.6, 0, 7); g.fill(); }
    g.strokeStyle = "#d9c8a8"; g.lineWidth = 1.5; g.lineCap = "round";
    g.beginPath(); g.moveTo(-46, 14); g.bezierCurveTo(-30, 22, -12, 8, 0, 16); g.bezierCurveTo(14, 24, 34, 20, 46, 12); g.stroke();
    g.beginPath(); g.moveTo(-44, -16); g.bezierCurveTo(-34, -22, -8, -20, 0, -10); g.bezierCurveTo(8, -2, 0, 8, 1, 14); g.stroke();
    g.beginPath(); g.moveTo(2, -8); g.bezierCurveTo(10, -18, 30, -20, 46, -14); g.stroke();
    for (const [x, z, rad] of [[-40, 4, 3], [-2, -16, 2.6], [40, -6, 3], [-34, 18, 2.2], [20, 19, 2.4], [42, 17, 2]]) {
      g.fillStyle = "#4f7a3d"; g.beginPath(); g.arc(x, z, rad, 0, 7); g.fill();
      g.strokeStyle = "#cdb890"; g.lineWidth = 0.3; g.stroke();
    }
    g.fillStyle = "#b98f66"; g.fillRect(-11.5, 4.4, 21.5, 11.4);               // timber deck round the pool
    g.strokeStyle = "rgba(90,58,34,.35)"; g.lineWidth = 0.08;
    for (let x = -11.5; x < 10; x += 0.6) { g.beginPath(); g.moveTo(x, 4.4); g.lineTo(x, 15.8); g.stroke(); }
    g.fillStyle = "#f4ead8"; for (let x = -10; x < 8.5; x += 2.4) g.fillRect(x, 5, 1.7, 0.7);   // sun loungers
  });
}

// A soft sky for the glass to reflect.
function skyTex(night) {
  const t = canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    (night ? [[0, "#070c1c"], [0.46, "#18213c"], [0.5, "#2b2f47"], [0.56, "#15100d"], [1, "#0a0706"]] : [[0, "#9fc0e4"], [0.46, "#e8eef2"], [0.5, "#f6e7d2"], [0.56, "#8a6b55"], [1, "#4a3428"]]).forEach(([k, c]) => gr.addColorStop(k, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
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
  const small = Math.min(window.innerWidth, window.innerHeight) < 820;        // phones: a lighter picture
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 3000);
  const sky = skyTex(), skyNight = skyTex(true);
  scene.environment = sky;
  // Day and night. After dark the sun becomes a low moon, the homes are lit from inside, whatever gives off light is
  // turned up, and the photograph of the surroundings is darkened with a scatter of lights. An imitation, not a record.
  const C = (hex) => new THREE.Color(hex);
  const sunDay = C("#fff1dc"), sunNight = C("#9db6ea"), skyDay = C("#fff3e2"), skyNightOut = C("#33436f"), skyNightIn = C("#ffcf9c"), lampDay = C("#ffe9cf"), lampNight = C("#ffc78a"), ceilDay = C("#ffffff"), ceilNight = C("#a98a68"), mixC = C("#000");
  const glows = [];   // [material, strength by day, strength by night]
  const glowing = (m, k = 2.6) => { if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0) glows.push([m, m.emissiveIntensity, m.emissiveIntensity * k]); return m; };
  let nightK = 0, roomNight = 0;
  // inside a home, what shines reflects the room itself and the city beyond its glass: a picture of the surroundings
  // taken from where the visitor stands, and taken again when they pause somewhere new. It is drawn one side a frame,
  // so walking never stutters.
  const roomRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), room = new THREE.CubeCamera(0.1, 2600, roomRT), roomAt = new THREE.Vector3(1e9, 0, 0), lastEye = new THREE.Vector3();
  let roomSide = -1, roomReady = false;
  const hemi = new THREE.HemisphereLight("#fff3e2", "#6b4a3a", 0.3);   // kept low, so the sun and its shadows shape the model
  scene.add(hemi);
  const groundOut = new THREE.Color("#6b4a3a"), groundIn = new THREE.Color("#c9b299");
  const sun = new THREE.DirectionalLight("#fff1dc", 3.0); sun.position.set(-210, 235, 85); sun.target.position.set(0, 40, 0);   // from the left, so the taller tower throws its shadow across the garden
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 125, bottom: -115, near: 20, far: 640 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
  scene.add(sun, sun.target);
  // Over the whole site the sun stands high. For a visitor inside a floor it is lower, so it reaches in through the
  // glass, and its shadows are drawn finely for that one floor.
  const sunLow = new THREE.Vector3(-210, 128, 85).normalize();
  let sunFor = "";
  function aimSun(key, x, y, z) {
    if (sunFor === key) return;
    sunFor = key;
    const sc = sun.shadow.camera;
    if (!key) {
      sun.position.set(-210, 235, 85); sun.target.position.set(0, 40, 0);
      Object.assign(sc, { left: -95, right: 95, top: 125, bottom: -115, near: 20, far: 640 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
    } else {
      sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(sunLow, 58);
      Object.assign(sc, { left: -28, right: 28, top: 28, bottom: -28, near: 18, far: 98 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = small ? 0.05 : 0.025;
    }
    sc.updateProjectionMatrix();
  }
  const fill = new THREE.DirectionalLight("#9fb0e0", 0.22); fill.position.set(180, 120, -140); scene.add(fill);
  const lit = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const clipped = (o) => glowing(new THREE.MeshStandardMaterial({ clippingPlanes: [cut], clipShadows: true, envMapIntensity: 0.2, ...o }));

  const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);     // keeps what is below the cut
  const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);    // keeps what is above it (the ghost of the rest)
  const dummy = new THREE.Object3D();

  // drafting table: a faint grid, the plot, and the plane that does the cutting
  const grid = new THREE.GridHelper(640, 64, "#dda283", "#dda283");
  grid.material.transparent = true; grid.material.opacity = 0.1; grid.material.depthWrite = false;
  scene.add(grid);
  const rectLoop = (w, d, y, opacity) => {
    const p = [-w / 2, y, -d / 2, w / 2, y, -d / 2, w / 2, y, d / 2, -w / 2, y, d / 2];
    return new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity }));
  };
  const plotLoop = rectLoop(POD.w + 16, POD.d + 16, 0.1, 0.55);
  scene.add(plotLoop);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.04; ground.receiveShadow = true; ground.renderOrder = -18;
  scene.add(ground);
  const sheet = new THREE.Group();
  const sheetFill = new THREE.Mesh(new THREE.PlaneGeometry(POD.w + 44, POD.d + 44), new THREE.MeshBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false }));
  sheetFill.rotation.x = -Math.PI / 2;
  sheet.add(sheetFill, rectLoop(POD.w + 44, POD.d + 44, 0, 0.6));
  scene.add(sheet);

  // ---- The real surroundings ------------------------------------------------
  // A 360-degree drone photograph taken at the plot, 81 m above the ground. Below the horizon it is laid
  // onto the ground as seen from where the drone was, so the view changes correctly with the height of the
  // floor; above the horizon it is a dome. Used in the home finder only. See PANO for where the drone was.
  const PANO = { origin: new THREE.Vector3(-58, 81, 13), yaw: 65.5, far: 2600 };
  const cityU = { map: { value: null }, origin: { value: PANO.origin }, yaw: { value: PANO.yaw / 360 }, reach: { value: PANO.far }, k: { value: 0 }, night: { value: 0 } };
  const cityVert = "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  const cityLook = `
    uniform sampler2D map; uniform float yaw, k, reach, night; uniform vec3 origin; varying vec3 vW;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 pano(vec3 d) {
      float u = fract(atan(d.x, -d.z) / 6.2831853 - yaw + 0.5), v = 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265;
      vec3 c = texture2D(map, vec2(u, v)).rgb;
      vec3 g = pow(c, vec3(0.4545));                                     // graded as the eye sees it: a little contrast and warmth, to sit with the model
      g = mix(g, g * g * (3.0 - 2.0 * g), 0.22) * vec3(1.04, 1.0, 0.95);
      if (night > 0.0) {
        // after dark: the same photograph, darkened and cooled, with a paler band at the horizon, a scatter of
        // lamps on the land (more of them far off) and a few stars. The lamps and stars are invented.
        float l = dot(g, vec3(0.3, 0.59, 0.11));
        vec3 n = vec3(0.085, 0.12, 0.23) * (0.22 + 1.1 * l) + vec3(0.05, 0.045, 0.06) * exp(-abs(v - 0.5) * 26.0);
        vec2 cell = vec2(u * 2600.0, v * 1300.0), id = floor(cell);
        float r = length(fract(cell) - 0.5 - (vec2(hash(id + 3.0), hash(id + 5.0)) - 0.5) * 0.6);   // each lamp sits anywhere in its patch, so they never line up
        float away = smoothstep(0.2, 0.49, v) * (1.0 - smoothstep(0.494, 0.499, v));
        n += vec3(1.0, 0.7, 0.36) * smoothstep(0.2, 0.04, r) * step(1.0 - 0.016 * away * away, hash(id)) * (0.35 + 0.65 * hash(id + 9.0));
        n += vec3(0.8, 0.86, 1.0) * smoothstep(0.18, 0.03, r) * step(0.9985, hash(id * 1.3 + 4.0)) * smoothstep(0.54, 0.66, v) * 0.75;
        g = mix(g, n, night);
      }
      return pow(g, vec3(2.2));
    }`;
  const cityMat = (main) => new THREE.ShaderMaterial({ uniforms: cityU, vertexShader: cityVert, fragmentShader: cityLook + main, transparent: true, depthWrite: false, toneMapped: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), cityMat("void main(){ gl_FragColor = vec4(pano(normalize(vW - cameraPosition)), k);\n#include <colorspace_fragment>\n}"));
  dome.material.side = THREE.BackSide; dome.renderOrder = -20; dome.frustumCulled = false; dome.visible = false;
  const land = new THREE.Mesh(new THREE.CircleGeometry(PANO.far, 72), cityMat(`void main(){
    vec3 c = pano(normalize(vW - origin));
    c = mix(c, pano(normalize(vW - cameraPosition)), smoothstep(reach * 0.4, reach, distance(vW.xz, origin.xz)));   // melts into the dome towards the horizon
    gl_FragColor = vec4(c, k);
    #include <colorspace_fragment>
  }`));
  land.rotation.x = -Math.PI / 2; land.position.set(PANO.origin.x, 0.01, PANO.origin.z); land.renderOrder = -19; land.visible = false;
  scene.add(dome, land);
  let panoState = 0;   // 0 not asked for, 1 loading, 2 ready, 3 failed (the drafting table stays)
  function prepare() {
    if (panoState) return;
    panoState = 1;
    const big = !small && renderer.capabilities.maxTextureSize >= 8192;
    new THREE.TextureLoader().load(big ? "media/pano-81m.jpg" : "media/pano-81m-small.jpg", (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.wrapS = THREE.RepeatWrapping;
      cityU.map.value = tx; renderer.initTexture(tx); panoState = 2;
    }, undefined, () => { panoState = 3; });
  }

  // ---- Podium ---------------------------------------------------------------
  const pt = podiumTex();
  const podSide = clipped({ map: pt, roughness: 0.85 });
  const podTop = clipped({ map: gardenTex(), roughness: 1 });
  const pod = lit(new THREE.Mesh(new THREE.BoxGeometry(POD.w, POD.h, POD.d), [podSide, podSide, podTop, podTop, podSide, podSide]));
  pod.position.set(POD.x, POD.h / 2, POD.z);
  scene.add(pod);
  const parapet = lit(new THREE.Mesh(shell([[-POD.w / 2, -POD.d / 2], [POD.w / 2, -POD.d / 2], [POD.w / 2, POD.d / 2], [-POD.w / 2, POD.d / 2]], POD.h, POD.h + 1.1), clipped({ color: "#8a5a3c", roughness: 0.9, side: THREE.DoubleSide })));
  scene.add(parapet);
  const holes = TOWERS.map((t) => {
    const c = Math.cos(t.rot), s = Math.sin(t.rot);
    return grow(t.plan.edge, 0.4).map(([x, z]) => [t.x + x * c + z * s, t.z - x * s + z * c]);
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
  const pool = new THREE.Mesh(new THREE.BoxGeometry(17, 0.4, 7.5), clipped({ color: "#49c3c0", roughness: 0.08, metalness: 0.1, envMapIntensity: 1.2, emissive: "#1c6f6c", emissiveIntensity: 0.35 }));
  pool.position.set(-0.5, POD.h + 0.05, 10); pool.receiveShadow = true;
  scene.add(pool);
  const spots = [];
  for (let i = 0; i < 90 && spots.length < 30; i++) {
    const x = (((i * 37) % 91) / 91 - 0.5) * (POD.w - 8), z = (((i * 53) % 43) / 43 - 0.5) * (POD.d - 6);
    if (TOWERS.some((t) => Math.abs(x - t.x) < t.w / 2 + 2.5 && Math.abs(z - t.z) < t.d / 2 + 2.5)) continue;
    if (Math.abs(x + 0.8) < 11.5 && Math.abs(z - 10) < 6.2) continue;
    spots.push([x, z, 1.2 + ((i * 7) % 5) * 0.25]);
  }
  const garden = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), clipped({ color: "#55863f", roughness: 1, flatShading: true }), spots.length);
  lit(garden);
  spots.forEach(([x, z, s], i) => { dummy.position.set(x, POD.h + s * 0.8, z); dummy.scale.setScalar(s); dummy.rotation.set(0, i, 0); dummy.updateMatrix(); garden.setMatrixAt(i, dummy.matrix); });
  scene.add(garden);
  // the model stands on a base board, as an architect's model does, with street trees along the pavement
  const base = new THREE.Mesh(new THREE.BoxGeometry(POD.w + 16, 0.6, POD.d + 16), new THREE.MeshStandardMaterial({ color: "#4b3526", roughness: 0.95, envMapIntensity: 0.15, transparent: true }));
  base.position.set(0, -0.28, 0);
  scene.add(base);
  const street = [], sx = POD.w / 2 + 4.2, sz = POD.d / 2 + 4.2;
  const nx = Math.round((2 * sx) / 9), nz = Math.round((2 * sz) / 9);
  for (let i = 0; i <= nx; i++) street.push([-sx + (2 * sx * i) / nx, -sz], [-sx + (2 * sx * i) / nx, sz]);
  for (let i = 1; i < nz; i++) street.push([-sx, -sz + (2 * sz * i) / nz], [sx, -sz + (2 * sz * i) / nz]);
  const crowns = lit(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), clipped({ color: "#4f7d3c", roughness: 1, flatShading: true }), street.length));
  const trunks = lit(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 1, 6), clipped({ color: "#5b4232", roughness: 1 }), street.length));
  street.forEach(([x, z], i) => {
    const k = 1.45 + ((i * 7) % 5) * 0.11;
    dummy.rotation.set(0, i * 1.7, 0);
    dummy.position.set(x, 2.5 + k, z); dummy.scale.set(k, k * 1.12, k); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 1.5, z); dummy.scale.set(1, 3, 1); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
  });
  scene.add(crowns, trunks);

  // ---- Towers ---------------------------------------------------------------
  const lattice = latticeTex();
  // walls: a skirting board at the foot and a little shade towards the floor, so rooms read from inside
  const wallTex = canvasTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#e9dfd1"); gr.addColorStop(0.07, "#ffffff"); gr.addColorStop(0.7, "#f8f1e6"); gr.addColorStop(1, "#dccfbd");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#a88f76"; g.fillRect(0, h - 9, w, 9);
  });
  const wallAll = clipped({ color: "#fbf6ee", map: wallTex, roughness: 0.95 });
  const linerAll = new THREE.MeshStandardMaterial({ color: "#a9c9d6", roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [cut] });
  const stoneAll = clipped({ color: "#dccdb8", roughness: 0.9 });
  const terracottaAll = clipped({ color: "#b9673f", roughness: 0.8, side: THREE.DoubleSide });
  const railAll = clipped({ map: railTex(), alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide });
  const slabMat = new THREE.MeshStandardMaterial({ color: "#b5a898", roughness: 1 });
  const plantAll = clipped({ color: "#8d8d88", roughness: 0.6, metalness: 0.3 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  // the walk-through: a ceiling, and a soft lamp that goes with the visitor
  const lamp = new THREE.PointLight("#ffe9cf", 0, 20, 1.5);
  scene.add(lamp);

  const towers = TOWERS.map((t) => {
    const L = layout(t), H = t.floors * FH, tex = planTextures(t, L), hw = t.w / 2, hd = t.d / 2;
    // each tower has its own cutting plane, so one can be opened at a floor while the other stands whole beside it
    const tcut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), tabove = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const own = (m) => { const c = m.clone(); c.clippingPlanes = [tcut]; return c; };
    const clipped = (o) => glowing(new THREE.MeshStandardMaterial({ clippingPlanes: [tcut], clipShadows: true, envMapIntensity: 0.2, ...o }));
    const stone = own(stoneAll), terracotta = own(terracottaAll), railMat = own(railAll), wallMat = own(wallAll), linerMat = own(linerAll), plantMat = own(plantAll);
    const g = new THREE.Group();
    g.position.set(t.x, 0, t.z); g.rotation.y = t.rot;
    scene.add(g);
    const skinRing = L.edge, glassRing = L.glass;

    // the finished outside: a glass wall set back behind a balcony on every floor, with terracotta fins
    // between the homes. Each piece simply appears as the cut passes it.
    // the glass wall has a cutting plane of its own: when the visitor is inside a floor it stops at that floor, so they look out through clear glass
    const tglass = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const glassMap = glassTex(t), glassMat = new THREE.MeshStandardMaterial({ map: glassMap, emissiveMap: glassMap, emissive: "#ffb46a", emissiveIntensity: 0, roughness: 0.16, metalness: 0.55, envMapIntensity: 1.25, side: THREE.DoubleSide, clippingPlanes: [tglass], clipShadows: true });
    glows.push([glassMat, 0, 0.55]);   // after dark the homes behind the glass are lit
    g.add(lit(new THREE.Mesh(shell(glassRing, 0, H), glassMat)));
    const f0 = Math.ceil(POD.h / FH), n = t.floors - f0 + 1;
    const perFloor = (geo, mat, count = n) => {
      const m = lit(new THREE.InstancedMesh(geo, mat, count));
      for (let i = 0; i < count; i++) { dummy.position.set(0, (f0 + i) * FH, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
      g.add(m);
      return m;
    };
    perFloor(plate(skinRing, null, [glassRing]), stone);                                          // balcony floors
    perFloor(shell(skinRing, -SLAB, 0), terracotta);                                              // their terracotta edge
    perFloor(shell(grow(skinRing, -0.07), 0, 1.05, 46), railMat, n - 1);                // balustrades
    const fins = lit(new THREE.InstancedMesh(box, terracotta, L.fins.length));   // the walls between homes run out across the balconies
    L.fins.forEach(([x1, z1, x2, z2], i) => {
      dummy.position.set((x1 + x2) / 2, H / 2, (z1 + z2) / 2); dummy.rotation.set(0, Math.atan2(z1 - z2, x2 - x1), 0); dummy.scale.set(Math.hypot(x2 - x1, z2 - z1), H, 0.3);
      dummy.updateMatrix(); fins.setMatrixAt(i, dummy.matrix);
    });
    g.add(fins);
    // the roof: pavers inside a parapet, with the lift and stair core rising through it and plant beside it
    const roof = lit(new THREE.Mesh(plate(glassRing), clipped({ color: "#a39484", roughness: 1 })));
    roof.position.y = H + 0.02; g.add(roof);
    g.add(lit(new THREE.Mesh(shell(skinRing, H, H + 1.15), terracotta)));
    const roofBox = (x, z, w, hh, d, mat) => { const m = lit(new THREE.Mesh(box, mat)); m.position.set(x, H + hh / 2, z); m.scale.set(w, hh, d); g.add(m); };
    roofBox((L.core[0] + L.core[2]) / 2, (L.core[1] + L.core[3]) / 2, L.core[2] - L.core[0], 3.3, L.core[3] - L.core[1], stone);
    roofBox(-t.w * 0.26, t.d * 0.2, t.w * 0.13, 1.5, t.d * 0.14, plantMat);
    roofBox(t.w * 0.25, -t.d * 0.21, t.w * 0.16, 1.7, t.d * 0.12, plantMat);
    const [c0, c1, ph] = t.crown;
    g.add(new THREE.Mesh(shell(grow(skinRing, 0.15), H, (u) => H + c0 + c1 * Math.sin(u * Math.PI * 2 + ph), 9),
      glowing(new THREE.MeshStandardMaterial({ map: lattice, emissiveMap: lattice, emissive: "#ffb574", emissiveIntensity: 0.5, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5, clippingPlanes: [tcut], clipShadows: true }), 3.6)));

    // the floor the cut is passing through: its walls, its floor finish, the picked home and the labels
    const level = new THREE.Group();
    g.add(level);
    const walls = new THREE.InstancedMesh(box, wallMat, L.walls.length);
    L.walls.forEach(([x0, z0, x1, z1], i) => {
      dummy.position.set((x0 + x1) / 2, WH / 2, (z0 + z1) / 2); dummy.rotation.set(0, 0, 0); dummy.scale.set(x1 - x0, WH, z1 - z0);
      dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix);
    });
    lit(walls);
    level.add(walls, new THREE.Mesh(shell(glassRing, 0, WH), linerMat));
    const floor = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshStandardMaterial({ map: tex.floor, roughness: 0.58, envMapIntensity: 0.3 }));
    floor.position.y = 0.03; floor.receiveShadow = true;
    const hl = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: tex.pick["1br"], transparent: true, depthWrite: false, toneMapped: false }));
    hl.position.y = 0.06; hl.visible = false;
    const lines = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshStandardMaterial({ map: tex.lines, transparent: true, depthWrite: false, roughness: 0.9, envMapIntensity: 0.2 }));
    lines.position.y = 0.045; lines.receiveShadow = true;
    level.add(floor, lines, hl);
    const labels = L.units.map((u) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      sp.position.set(u.at[0], CUT_AT + 1.4, u.at[1]); sp.scale.set(7.2, 1.8, 1); sp.renderOrder = 5; sp.visible = false; sp.userData.unit = u;
      level.add(sp);
      return sp;
    });

    // what the cutting plane leaves behind: dark wall tops inside a floor, a solid plate inside a slab
    const wallCap = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: tex.wall, transparent: true, alphaTest: 0.4, toneMapped: false }));
    const slabCap = new THREE.Mesh(plate(skinRing), slabMat);
    const edge = new THREE.Mesh(shell(grow(skinRing, 0.2), -0.08, 0.08), new THREE.MeshBasicMaterial({ color: "#ffe6c2", side: THREE.DoubleSide, toneMapped: false }));
    g.add(wallCap, slabCap, edge);

    // the rest of the tower, still to come: one faint loop per floor
    const gp = [], pts = skinRing.filter((_, i) => i % 3 === 0);
    for (let f = 1; f <= t.floors; f++) pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; gp.push(p[0], f * FH, p[1], q[0], f * FH, q[1]); });
    pts.forEach((p, i) => { if (i % 3 === 0) gp.push(p[0], 0, p[1], p[0], H, p[1]); });
    const ghost = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)), new THREE.LineBasicMaterial({ color: "#f0a763", transparent: true, opacity: 0.16, clippingPlanes: [tabove] }));
    g.add(ghost);

    // the light that marks a level while the visitor scrolls up and down the tower
    const glow = (out, y0, y1, opacity) => {
      const m = new THREE.Mesh(shell(grow(skinRing, out - 0.35), y0, y1), new THREE.MeshBasicMaterial({ color: "#ffd9a3", transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.userData.o = opacity; m.renderOrder = 4;
      return m;
    };
    const band = new THREE.Group();
    band.add(glow(0.5, 0, FH, 0.42), glow(1.4, -0.6, FH + 0.6, 0.14), glow(0.58, -0.12, 0.12, 0.95), glow(0.58, FH - 0.12, FH + 0.12, 0.95));
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    tag.position.set((t.x < 0 ? -1 : 1) * (hw + 15), FH / 2, hd); tag.scale.set(24, 6, 1); tag.renderOrder = 6;
    band.add(tag);
    band.visible = false;
    g.add(band);

    // where a visitor stands to look out from each home: on its balcony, facing away from the tower. Kept as an angle
    // round the floor (th) and the way they face (fa), in order round the tower, so the view can step on to the next home's side.
    const stand = {}, ring = [];
    for (const u of L.units) {
      const [ux, uz] = u.at, side = Math.abs(ux) / hw > Math.abs(uz) / hd;
      const ex = side ? Math.sign(ux) * (hw - 0.6) : ux, ez = side ? uz : Math.sign(uz) * (hd - 0.6), th = Math.atan2(ex, ez);
      const spot = { th, fa: th + turnTo(th, side ? Math.sign(ux) * Math.PI / 2 : uz > 0 ? 0 : Math.PI) };
      ring.push(spot);
      // of the homes of one type, the visitor is shown the one that looks away from the other tower
      const open = Math.sin(spot.fa + t.rot) * Math.sign(t.x);
      if (!stand[u.type] || open > stand[u.type].open + 0.01) { stand[u.type] = spot; spot.open = open; spot.unit = u; }
    }
    ring.sort((a, b) => a.th - b.th);

    // the walk-through starts just inside the front door of the chosen type of home, looking into it
    const start = {};
    for (const type in stand) { const u = stand[type].unit; start[type] = { x: u.door[0], z: u.door[1], a: u.face }; }
    const ceil = new THREE.Mesh(plate(skinRing, tex.uv), new THREE.MeshBasicMaterial({ map: tex.ceil, side: THREE.BackSide, transparent: true, opacity: 0, toneMapped: false }));
    ceil.position.y = WH - 0.04; ceil.visible = false;
    // the slab overhead is not drawn, but it keeps the sun off the floor, so daylight comes in through the glass alone
    const lid = new THREE.Mesh(plate(skinRing), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    lid.position.y = WH + 0.02; lid.castShadow = true; lid.visible = false;
    // furniture, doors, lifts, skirting and window frames, standing where the architect drew them
    const fit = fitOut({ L, clipped, WH, CUT_AT }), furn = fit.group;
    level.add(ceil, lid, furn);

    return { t, L, H, tex, level, hl, hlType: "", labels, wallCap, slabCap, edge, cut: tcut, above: tabove, ghost, band, tag, tagText: "", stand, ring, start, ceil, lid, furn, fit, lines, liner: linerMat, glass: tglass, hh: 0 };
  });

  function setText(names) {
    const made = {};
    for (const T of towers) for (const sp of T.labels) {
      const u = sp.userData.unit, text = `${names[u.type] || u.type} · ${u.area} ${names.m2 || "m²"}`;
      made[text] ||= labelTex(text);
      sp.material.map?.dispose?.();
      sp.material.map = made[text]; sp.material.needsUpdate = true;
    }
  }

  // ---- Free rotation: drag anywhere on the picture ---------------------------
  let yaw = 0, pitch = 0, lookYaw = 0, lookPitch = 0, looking = false, drag = null, active = false;
  // walking a floor: where the visitor stands (metres from the centre of the plate), which way they face, and where they were asked to go
  let walking = false, wx = 0, wz = 0, wa = 0, wp = 0, goal = null, walkKey = "", steerF = 0, steerT = 0, lastTap = null;
  const keys = {}, KEYS = { ArrowUp: "f", KeyW: "f", ArrowDown: "b", KeyS: "b", ArrowLeft: "tl", ArrowRight: "tr", KeyA: "sl", KeyD: "sr" };
  const api = { onDouble: null };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const aimRay = (x, y) => { ndc.set((x / W) * 2 - 1, 1 - (y / Hh) * 2); ray.setFromCamera(ndc, camera); return ray.ray; };
  // which tower and floor is under a point on the screen
  function hit(x, y) {
    const r = aimRay(x, y);
    let best = null;
    TOWERS.forEach((t, i) => {
      const c = Math.cos(t.rot), sn = Math.sin(t.rot), H = t.floors * FH;
      const ox = (r.origin.x - t.x) * c - (r.origin.z - t.z) * sn, oz = (r.origin.x - t.x) * sn + (r.origin.z - t.z) * c;
      const dx = r.direction.x * c - r.direction.z * sn, dz = r.direction.x * sn + r.direction.z * c;
      let t0 = 0, t1 = Infinity;
      for (const [o, d, lo, hi] of [[ox, dx, -t.w / 2, t.w / 2], [r.origin.y, r.direction.y, 0, H], [oz, dz, -t.d / 2, t.d / 2]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return; continue; }
        const a = (lo - o) / d, b = (hi - o) / d;
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1 && (!best || t0 < best.at)) best = { tower: i, at: t0, floor: clamp(Math.floor((r.origin.y + r.direction.y * t0) / FH) + 1, 1, t.floors) };
    });
    return best;
  }
  addEventListener("pointerdown", (e) => {
    if (!active || !(e.target instanceof Element) || e.target.closest("button,a,input,label,.panel,.dock,#planCard,#modes,#sides,#pad,.modal,#top,footer")) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, mouse: e.pointerType === "mouse", moved: 0 };
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (walking) {   // inside the floor: turn the head
      wa += dx * 0.004;
      wp = clamp(wp + dy * 0.003, -0.75, 0.6);
    } else if (looking) {   // on the balcony: turn the head
      lookYaw = clamp(lookYaw + dx * 0.003, -1.5, 1.5);
      lookPitch = clamp(lookPitch + dy * 0.0024, -0.5, 0.35);
    } else {
      yaw -= dx * 0.0065;
      if (drag.mouse) pitch = clamp(pitch + dy * 0.004, -0.32, 1.32);   // all the way up to looking straight down
    }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  addEventListener("pointerup", (e) => {
    const d = drag;
    drag = null;
    if (!d || e.pointerId !== d.id || d.moved > 8) return;
    const now = performance.now(), twice = lastTap && now - lastTap.at < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 34;
    lastTap = twice ? null : { at: now, x: e.clientX, y: e.clientY };
    if (walking) {   // a press on the floor: walk to that spot
      const r = aimRay(e.clientX, e.clientY), y0 = camera.position.y - 1.57;
      if (r.direction.y > -0.04) return;
      const k = (y0 - r.origin.y) / r.direction.y, c = Math.cos(focus.rot), sn = Math.sin(focus.rot);
      const X = r.origin.x + r.direction.x * k - focus.x, Z = r.origin.z + r.direction.z * k - focus.z, lx = X * c - Z * sn, lz = X * sn + Z * c;
      if (k < 45 && edgeDist(focus, lx, lz) < -0.3) goal = { x: lx, z: lz, stuck: 0 };
    } else if (twice) api.onDouble?.(hit(e.clientX, e.clientY));   // a double press on a level goes straight inside it
  });
  addEventListener("pointercancel", () => (drag = null));
  addEventListener("keydown", (e) => {
    const k = KEYS[e.code];
    if (!walking || !k || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof Element && e.target.closest("input,textarea,select"))) return;
    keys[k] = true; goal = null; e.preventDefault();
  });
  addEventListener("keyup", (e) => { const k = KEYS[e.code]; if (k) keys[k] = false; });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
  // keeps the visitor clear of the walls and inside the balustrade
  function keepClear(T, x, z) {
    const d0 = 0.05, gates = T.fit.gates();
    const clear = (rects, R) => {
      for (const [x0, z0, x1, z1] of rects) {
        const cx = clamp(x, x0, x1), cz = clamp(z, z0, z1), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
        if (d >= R) continue;
        if (d > 1e-4) { x = cx + (dx / d) * R; z = cz + (dz / d) * R; }
        else {   // inside it: out by its nearest face
          const m = Math.min(x - x0, x1 - x, z - z0, z1 - z);
          if (m === x - x0) x = x0 - R; else if (m === x1 - x) x = x1 + R; else if (m === z - z0) z = z0 - R; else z = z1 + R;
        }
      }
    };
    for (let n = 0; n < 3; n++) {
      clear(T.fit.solids, 0.16);   // furniture, with a little less room kept than from a wall
      clear(gates, 0.27);          // lift doors that are shut
      clear(T.L.walls, 0.27);
      const over = edgeDist(T.t, x, z) + 0.55;
      if (over > 0) {
        const nx = edgeDist(T.t, x + d0, z) - edgeDist(T.t, x - d0, z), nz = edgeDist(T.t, x, z + d0) - edgeDist(T.t, x, z - d0), l = Math.hypot(nx, nz) || 1;
        x -= (nx / l) * over; z -= (nz / l) * over;
      }
    }
    return [x, z];
  }

  let W = 1, Hh = 1;
  function resize() {
    W = window.innerWidth; Hh = window.innerHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    fov0 = camera.fov = W < Hh ? 50 : 38;
    camera.updateProjectionMatrix();
  }
  let fov0 = 38;
  resize();

  const floorAt = (struct) => Math.min(TOWERS[0].floors, Math.floor((struct * HTOP) / FH));

  // s: { vis, model, struct, pick, shift, lift, dir, mx }   vis fades the dark backdrop, model the model on it.
  // pick: null while the towers rise, or { tower, floor, type, open, top, walk, view, side, label } in the home finder:
  //   neither open nor view: the towers stand whole and a band of light marks the floor
  //   open: the chosen tower is cut at that floor, showing its plan      top: that plan seen from straight above
  //   walk: the visitor is inside the floor, at eye height               view: the visitor stands on that home's balcony;
  //                                                                       side steps round to the other faces of the tower
  let live = false, h = 0, homeK = 0, openK = 0, viewK = 0, walkK = 0, topK = 0, cityK = 0, bandK = 0, bandY = 0, eyeY = 0, focus = TOWERS[0];
  let wasTop = false, vTh = 0, vHead = 0, lastT = 0;
  const look = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), tags = new Map();
  const smooth = (k) => k * k * (3 - 2 * k);
  function set(s) {
    if (s.vis < 0.004) {
      if (live) { live = false; active = false; looking = walking = false; walkKey = ""; goal = null; drag = null; yaw = pitch = lookYaw = lookPitch = 0; canvas.style.opacity = shade.style.opacity = 0; canvas.style.visibility = "hidden"; document.body.classList.remove("cutting"); }
      return;
    }
    const p = s.pick, walk = !!p && !!p.walk, view = !!p && !!p.view && !walk, open = !!p && (!!p.open || walk) && !view, top = open && !walk && !!p.top;
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (p) prepare();
    if (!live) {
      live = true; canvas.style.visibility = "visible";
      h = p ? HTOP : s.struct * HTOP; homeK = p ? 1 : 0; openK = viewK = walkK = topK = bandK = 0; cityK = p && panoState === 2 ? 1 : 0;
      for (const T of towers) T.hh = h;
      if (p) bandY = eyeY = (p.floor - 1) * FH;
    }
    shade.style.opacity = s.vis; canvas.style.opacity = s.model ?? s.vis;
    if (active !== s.vis > 0.5) { active = s.vis > 0.5; document.body.classList.toggle("cutting", active); }
    if (looking !== view) {
      looking = view; lookYaw = lookPitch = 0;
      if (view) { const st = towers[p.tower].stand[p.type] || towers[p.tower].ring[0]; vTh = st.th; vHead = st.fa; }
    }
    if (wasTop !== top) { wasTop = top; pitch = 0; if (top) yaw = 0; }
    if (walking !== walk) { walking = walk; steerF = steerT = 0; for (const k in keys) keys[k] = false; if (!walk) { walkKey = ""; goal = null; } }

    // where the cut is: it follows the scroll while the towers rise, and glides to the chosen floor when a home is opened
    const yFloor = p ? (p.floor - 1) * FH : 0;
    const want = p ? (open ? yFloor + (walk ? WH - 0.02 : CUT_AT) : HTOP) : s.struct * HTOP;   // a plan is cut at table height; to walk the floor its walls stand to the ceiling
    h = lerp(h, want, p ? 0.085 : 0.35);
    if (Math.abs(h - want) < 0.01) h = want;
    cut.constant = h; above.constant = -h;
    sheet.position.y = h - 0.06; sheet.visible = h < HTOP - 0.5 && walkK < 0.3;
    podCap.visible = h < POD.h; podCap.position.y = h - 0.03;

    const nWant = s.night ? 1 : 0;
    nightK = lerp(nightK, nWant, 0.07);
    if (Math.abs(nightK - nWant) < 0.004) nightK = nWant;
    const nt = smooth(nightK);
    cityU.night.value = nt;
    for (const [m, d, n] of glows) m.emissiveIntensity = lerp(d, n, nt);
    sun.color.lerpColors(sunDay, sunNight, nt); sun.intensity = lerp(3.0, 0.75, nt); fill.intensity = lerp(0.22, 0.07, nt);
    renderer.toneMappingExposure = lerp(1.12, 1.0, nt);

    // the real surroundings come in for the home finder
    cityK = lerp(cityK, p && panoState === 2 ? 1 : 0, 0.06);
    if (cityK < 0.003) cityK = 0;
    dome.visible = land.visible = cityK > 0;
    cityU.k.value = cityK;
    grid.material.opacity = 0.1 * (1 - cityK); plotLoop.material.opacity = 0.55 * (1 - cityK);
    base.material.opacity = 1 - cityK; base.visible = cityK < 0.98;

    homeK = lerp(homeK, p ? 1 : 0, 0.07); openK = lerp(openK, open ? 1 : 0, 0.07); viewK = lerp(viewK, view ? 1 : 0, 0.05);
    walkK = lerp(walkK, walk ? 1 : 0, 0.06); topK = lerp(topK, top ? 1 : 0, 0.07);
    if (walkK < 0.002) walkK = 0;
    bandK = lerp(bandK, p && !open && !view ? 1 : 0, 0.14);
    if (p) { bandY = lerp(bandY, yFloor, 0.22); eyeY = lerp(eyeY, yFloor, 0.1); }
    const pulse = 0.86 + 0.14 * Math.sin(performance.now() / 420);

    towers.forEach((T, i) => {
      const mine = !p || p.tower === i;
      if (p) { const w = mine ? want : HTOP; T.hh = lerp(T.hh, w, walk && walkK > 0.9 ? 0.3 : 0.085); if (Math.abs(T.hh - w) < 0.01) T.hh = w; } else T.hh = h;   // inside a floor the lift is quick
      const hh = T.hh;
      T.cut.constant = hh; T.above.constant = -hh;
      const done = hh >= T.H, f = Math.min(T.t.floors - 1, Math.floor(hh / FH)), y0 = f * FH, inWall = hh - y0 < WH;
      T.level.visible = !done; T.level.position.y = y0;
      T.wallCap.visible = !done; T.slabCap.visible = false; T.edge.visible = !done && walkK < 0.4;   // the plan stays drawn at the cut the whole way up, so it never blinks between floors
      T.wallCap.position.y = T.slabCap.position.y = hh - 0.01; T.edge.position.y = hh;
      T.ghost.visible = (cityK < 0.5 || (mine && open)) && walkK < 0.3;
      const sel = !!p && mine && !done, inside = mine && !done ? walkK : 0;
      T.hl.visible = sel && inside < 0.98; T.hl.material.opacity = 1 - inside;
      T.ceil.visible = inside > 0.02; T.ceil.material.opacity = inside; T.ceil.material.color.lerpColors(ceilDay, ceilNight, nt); T.lid.visible = inside > 0.5;
      T.lines.visible = inside < 0.98; T.lines.material.opacity = 1 - inside;
      T.fit.update(dt, wx, wz, walk && mine && !done);
      T.liner.opacity = lerp(0.4, 0.12, inside); T.liner.roughness = lerp(0.08, 0.7, inside);
      T.glass.constant = inside > 0.5 ? Math.min(hh, y0) : hh;
      if (sel && T.hlType !== p.type) { T.hlType = p.type; T.hl.material.map = T.tex.pick[p.type]; T.hl.material.needsUpdate = true; }
      for (const sp of T.labels) sp.visible = sel && inWall && walkK < 0.3;
      // the band of light on the chosen floor
      const glowOn = !!p && mine && bandK > 0.01;
      T.band.visible = glowOn;
      if (glowOn) {
        T.band.position.y = bandY;
        for (const m of T.band.children) m.material.opacity = (m.userData.o ?? 1) * bandK * (m === T.tag ? 1 : pulse);
        if (p.label && T.tagText !== p.label) {
          T.tagText = p.label;
          if (!tags.has(p.label)) tags.set(p.label, labelTex(p.label));
          T.tag.material.map = tags.get(p.label); T.tag.material.needsUpdate = true;
        }
      }
    });

    // camera: a wide orbit while the towers rise; the whole tower while a floor is being chosen; a close look
    // down onto the floor once a home is opened; and the visitor's own eyes on the balcony for the view
    if (p) focus = TOWERS[p.tower];
    const tall = W < Hh, T = towers[p ? p.tower : 0];
    const wholeY = lerp(T.H * 0.5, yFloor, 0.12), pickY = lerp(wholeY, h, openK), pickX = lerp(focus.x * 0.55, focus.x, openK), pickZ = lerp(focus.z * 0.55, focus.z, openK);
    look.set(lerp(0, pickX, homeK), lerp(clamp(h - 9, 5, HTOP), pickY, homeK), lerp(0, pickZ, homeK));   // the camera climbs with the cut, so the plan at the cut stays in view
    const tk = smooth(clamp(topK));
    const dist = lerp(lerp(tall ? 168 : 128, lerp(tall ? 285 : 232, tall ? 108 : 86, openK), homeK), tall ? 108 : 74, tk);
    const el = clamp(lerp(lerp(0.74, lerp(0.2, 0.95, openK), homeK), 1.5, tk) + pitch, 0.06, 1.52);
    const azFree = lerp(tall ? -1.2 + s.struct * 0.7 : -0.7 + s.struct * 1.0, -0.45 * (s.dir || 1), homeK) + (s.mx || 0) * 0.12;   // on a phone it looks along the podium, so the towers can be larger
    const azPlan = focus.rot + Math.round((azFree - focus.rot) / (Math.PI / 2)) * (Math.PI / 2);                                // from above, the plan sits square on the screen
    const az = lerp(azFree, azPlan, tk) + yaw;
    camera.position.set(look.x + dist * Math.sin(az) * Math.cos(el), look.y + dist * Math.sin(el), look.z + dist * Math.cos(az) * Math.cos(el));
    const e = smooth(clamp(viewK)), c = Math.cos(focus.rot), sn = Math.sin(focus.rot);
    const onFloor = (x, z, y) => eye.set(focus.x + x * c + z * sn, y, focus.z - x * sn + z * c);
    const facing = (a, pt, far) => aim.set(eye.x + Math.sin(a) * Math.cos(pt) * far, eye.y + Math.sin(pt) * far, eye.z + Math.cos(a) * Math.cos(pt) * far);
    if (e > 0.001 && p) {
      // the balcony of the chosen home; `side` steps on round the tower, one home's balcony at a time
      const n = T.ring.length, i = T.ring.indexOf(T.stand[p.type] || T.ring[0]) + (p.side | 0), spot = T.ring[((i % n) + n) % n], turns = Math.floor(i / n) * 2 * Math.PI;
      vTh = lerp(vTh, spot.th + turns, 0.07); vHead = lerp(vHead, spot.fa + turns, 0.07);
      const [x, z] = ringAt(T.t, vTh, 0.95);
      onFloor(x, z, eyeY + 1.62); facing(vHead + focus.rot + lookYaw, -0.1 + lookPitch, 80);
      camera.position.lerp(eye, e); look.lerp(aim, e);
    }
    const w = smooth(clamp(walkK));
    if (walk && p) {
      const key = p.tower + p.type;
      if (walkKey !== key) { walkKey = key; const st = T.start[p.type] || Object.values(T.start)[0]; wx = st.x; wz = st.z; wa = st.a; wp = -0.06; goal = null; }
      const f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0) + steerF, side = (keys.sr ? 1 : 0) - (keys.sl ? 1 : 0), turn = (keys.tl ? 1 : 0) - (keys.tr ? 1 : 0) + steerT;
      wa += turn * 1.9 * dt;
      if (f || side) goal = null;
      let mx = 0, mz = 0;
      if (goal) {
        const dx = goal.x - wx, dz = goal.z - wz, d = Math.hypot(dx, dz), step = Math.min(d, 3 * dt);
        if (d < 0.12 || goal.stuck > 18) goal = null;
        else { mx = (dx / d) * step; mz = (dz / d) * step; wa += turnTo(wa, Math.atan2(dx, dz)) * Math.min(1, 3.5 * dt); }
      } else { mx = (Math.sin(wa) * f - Math.cos(wa) * side) * 2.7 * dt; mz = (Math.cos(wa) * f + Math.sin(wa) * side) * 2.7 * dt; }
      if (mx || mz) {
        const [x, z] = keepClear(T, wx + mx, wz + mz);
        if (goal) goal.stuck = Math.hypot(x - wx, z - wz) < Math.hypot(mx, mz) * 0.25 ? goal.stuck + 1 : 0;
        wx = x; wz = z;
      }
    }
    if (w > 0.001 && p) {
      onFloor(wx, wz, T.level.position.y + 1.6); facing(wa + focus.rot, wp, 20);   // on the floor that is drawn, so going up or down a level is a clean step
      camera.position.lerp(eye, w); look.lerp(aim, w);
      lamp.position.copy(eye); lamp.position.y += 0.9;   // from up by the ceiling, as the room's own lights would be
    }
    // indoors the light that comes back off the floor and walls is pale, not the dark of the ground outside
    // after dark the room is lit by its own lamps: warm, and stronger than the daytime fill
    lamp.intensity = lerp(0.9, 3.4, nt) * w; lamp.color.lerpColors(lampDay, lampNight, nt);
    const litK = Math.max(w, openK * 0.9);   // an open floor is lit from within too, so its plan still reads after dark
    hemi.intensity = lerp(0.3 + 1.4 * w, 0.28 + 0.62 * litK, nt); hemi.groundColor.lerpColors(groundOut, groundIn, Math.max(w, litK * nt));
    hemi.color.lerpColors(skyDay, mixC.lerpColors(skyNightOut, skyNightIn, litK), nt);
    if (walk && p && walkK > 0.5) aimSun(p.tower + ":" + T.level.position.y, focus.x, T.level.position.y + 1.4, focus.z); else aimSun("");
    const ew = Math.max(e, w);
    const fov = lerp(lerp(fov0, tall ? 80 : 66, e), tall ? 84 : 72, w), near = w > 0.4 ? 0.12 : e > 0.4 ? 0.3 : 1;
    if (Math.abs(camera.fov - fov) > 0.01 || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    camera.lookAt(look);
    dome.position.copy(camera.position);
    const sh = s.shift * (1 - ew), lf = lerp(s.lift || 0, tall ? 0.2 : 0.13, ew);   // on the balcony and inside the view is raised, so it shows above the bar
    if (sh || lf) camera.setViewOffset(W, Hh, -sh * W, lf * Hh, W, Hh); else camera.clearViewOffset();
    const inRoom = !!p && w > 0.95, paused = lastEye.distanceToSquared(eye) < 1e-6, moved = roomAt.distanceToSquared(eye);
    lastEye.copy(eye);
    if (!inRoom) { roomSide = -1; roomReady = false; roomAt.set(1e9, 0, 0); }
    else if (roomSide < 0 && (moved > 49 || (paused && moved > 1.4) || Math.abs(nightK - roomNight) > 0.05)) {   // and again as day turns to night
      roomSide = 0; roomAt.copy(eye); room.position.copy(eye); roomNight = nightK;
      if (room.coordinateSystem !== renderer.coordinateSystem) { room.coordinateSystem = renderer.coordinateSystem; room.updateCoordinateSystem(); }
      room.updateMatrixWorld();
    }
    if (roomSide >= 0) {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(roomRT, roomSide); renderer.render(scene, room.children[roomSide]); renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = true;
      if (++roomSide === 6) { roomSide = -1; roomReady = true; roomRT.texture.needsPMREMUpdate = true; }
    }
    const env = inRoom && roomReady ? roomRT.texture : nightK > 0.5 ? skyNight : sky;
    if (scene.environment !== env) scene.environment = env;
    renderer.render(scene, camera);
  }

  return Object.assign(api, { set, resize, setText, floorAt, prepare, has: (i, type) => towers[i].L.units.some((u) => u.type === type), city: () => panoState === 2, steer: (f, turn) => { steerF = f; steerT = turn; } });
}
