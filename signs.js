// The signage family of the towers, drawn here in code after the client's signage sheets: brushed copper, dark walnut cut through with
// the branch pattern of the tower crowns, and steel letters. Each sign is a stack of thin layers of its own picture, so that what is cut
// out of it is really open. The numbers are the architect's own (A-803 on floor 8 is A-1203 on floor 12).
//   floorSigns: a number beside every front door, and boards that say which way the numbers run
//   outdoorSigns: the standing sign on the plaza, the boards of level 1, the restroom and restaurant signs
import * as THREE from "./vendor/three.module.min.js";

const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const SANS = 'Jost, "Segoe UI", sans-serif', ROMAN = 'Marcellus, Georgia, serif', DARK = "#2a1a10", STEEL = "#ece8e0";

// ---- pictures: every painter works in centimetres, on a sign whose top left corner is 0,0 ----
function copper(g, w, h, path, tone = 0) {
  g.save(); path(); g.clip();
  const f = g.createLinearGradient(0, 0, w * 0.7, h); f.addColorStop(0, "#c97f4a"); f.addColorStop(0.45, "#b9703d"); f.addColorStop(1, "#9c5a30");
  g.fillStyle = f; g.fillRect(0, 0, w, h);
  if (tone) { g.fillStyle = `rgba(48,22,8,${tone})`; g.fillRect(0, 0, w, h); }
  const r = rnd(17); for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,206,160,.07)" : "rgba(80,34,12,.07)"; g.fillRect(-w * 0.1 + r() * w * 0.6, r() * h, w * (0.3 + r() * 0.6), h * 0.004); }
  g.restore();
}
const rim = (g, path, t) => { g.save(); path(); g.clip(); g.lineWidth = t * 2; path(); g.strokeStyle = "rgba(255,214,168,.55)"; g.stroke(); g.restore(); };
// branches growing up a panel, forking as they go
function twigs(g, w, h, { colour, seed = 5, gap = 2.6, thick = 0.62, from = 0 }) {
  const r = rnd(seed), n = Math.ceil(w / gap) + 2;
  g.save(); g.strokeStyle = colour; g.lineCap = "round"; g.lineJoin = "round";
  const grow = (x, y, a, t, depth) => {
    for (let k = 0; k < 60 && y > -1 && t > thick * 0.16; k++) {
      const l = gap * 0.62, part = l / h, X = x + Math.sin(a) * l, Y = y - Math.cos(a) * l;
      g.lineWidth = t; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke();
      x = X; y = Y; a += (r() - 0.5) * 0.34 - a * 0.16; t *= 1 - part * 0.95;
      if (r() < part * [3.4, 1.3][depth]) grow(x, y, a + (r() < 0.5 ? -1 : 1) * (0.42 + r() * 0.3), t * 0.78, depth + 1);
    }
  };
  for (let i = 0; i < n; i++) grow((i - 0.5) * gap + (r() - 0.5) * gap * 0.5, h + 1 - from, (r() - 0.5) * 0.3, thick * (0.8 + r() * 0.5), 0);
  g.restore();
}
function lay(g, s, x, y, size, { font = SANS, weight = 500, align = "left", colour = STEEL, gap = 0, cut = false } = {}) {
  g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = "alphabetic"; if ("letterSpacing" in g) g.letterSpacing = gap + "px";
  const d = size * 0.035;
  g.fillStyle = cut ? "rgba(255,206,160,.5)" : "rgba(40,18,6,.75)"; g.fillText(s, x + d, y + d * 1.4);
  g.fillStyle = colour; g.fillText(s, x, y); if ("letterSpacing" in g) g.letterSpacing = "0px";
}
function mark(g, kind, x, y, s, colour = STEEL, t = 0.16) {   // < > ^ and the long arrows <- ->, s wide, centred on x,y
  const k = { "<": [[0.3, -0.5], [-0.3, 0], [0.3, 0.5]], ">": [[-0.3, -0.5], [0.3, 0], [-0.3, 0.5]], "^": [[-0.5, 0.3], [0, -0.3], [0.5, 0.3]], "<-": [[-0.05, -0.42], [-0.5, 0], [-0.05, 0.42]], "->": [[0.05, -0.42], [0.5, 0], [0.05, 0.42]] }[kind];
  const draw = (o) => { g.beginPath(); k.forEach(([a, b], i) => g[i ? "lineTo" : "moveTo"](x + a * s + o, y + b * s + o)); if (kind.length > 1) { g.moveTo(x - s / 2 + o, y + o); g.lineTo(x + s / 2 + o, y + o); } g.stroke(); };
  g.lineWidth = s * t; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "rgba(40,18,6,.7)"; draw(s * 0.04); g.strokeStyle = colour; draw(0);
}
const box = (g, x, y, w, h, r) => () => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// number sign, first design (22 x 12): walnut branches in a frame, and a copper plate before them with the light behind its edge
const paintWood = (g) => {
  box(g, 0, 0, 22, 12, 0.25)(); g.save(); g.clip(); twigs(g, 22, 12, { colour: "#4a3322", seed: 11, gap: 1.35, thick: 0.62 }); g.restore();
  g.lineWidth = 0.7; g.strokeStyle = "#543a27"; g.strokeRect(0.35, 0.35, 21.3, 11.3); g.lineWidth = 0.12; g.strokeStyle = "rgba(190,140,96,.5)"; g.strokeRect(0.1, 0.1, 21.8, 11.8);
  g.save(); g.shadowColor = "#fff3da"; g.shadowBlur = g.getTransform().a * 0.85; g.fillStyle = "#fffaf0"; for (let i = 0; i < 2; i++) g.fillRect(2.75, 0.3, 12.1, 8.95); g.restore();
};
const paintPlate = (g, no) => { const p = box(g, 0, 0, 12, 9, 0.12); copper(g, 12, 9, p); rim(g, p, 0.09); lay(g, no, 6, 5.95, 4.15, { align: "center", colour: "#fffdf6", weight: 500, gap: 0.12 }); };
// number sign, second design (14 x 24): a copper leaf pointed like the towers, its foot opened into leaves
const leafPath = (g) => () => { g.beginPath(); g.moveTo(0.5, 7); g.quadraticCurveTo(0.7, 4.6, 2.4, 3.5); g.lineTo(7, 0.6); g.quadraticCurveTo(8.2, 0, 9.2, 0.9); g.quadraticCurveTo(13.2, 4, 13.5, 8.5); g.lineTo(13.7, 20.6); g.quadraticCurveTo(13.7, 23.8, 10.6, 23.8); g.lineTo(3.4, 23.8); g.quadraticCurveTo(0.3, 23.8, 0.3, 20.6); g.closePath(); };
const paintLeaf = (g, no) => {
  const p = leafPath(g); copper(g, 14, 24, p); rim(g, p, 0.12);
  g.save(); g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
  g.beginPath(); g.moveTo(8.6, 12.6); g.bezierCurveTo(5, 13.2, 1.5, 15.4, 1.5, 19.2); g.lineTo(1.5, 21); g.quadraticCurveTo(1.7, 22.7, 3.4, 22.7); g.bezierCurveTo(4.4, 19, 8, 17, 8.6, 12.6); g.fill();
  for (const [x, y, X, Y, b] of [[9.3, 15.2, 12.5, 11.2, 0.75], [9, 18.3, 12.6, 14, 0.8], [7.2, 19.4, 8.8, 15.8, 0.55], [5.3, 22.4, 7.6, 19.4, 0.6], [7.8, 22.6, 9.6, 18.9, 0.62], [10, 21, 12.7, 16.9, 0.66], [10.2, 22.7, 12.6, 20, 0.6]]) {
    const dx = X - x, dy = Y - y, l = Math.hypot(dx, dy), nx = (-dy / l) * b * 1.35, ny = (dx / l) * b * 1.35, mx = (x + X) / 2, my = (y + Y) / 2;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx + nx, my + ny, X, Y); g.quadraticCurveTo(mx - nx, my - ny, x, y); g.fill();
  }
  g.restore(); lay(g, no, 7, 9.2, 4.1, { align: "center", colour: "#fff6e2", weight: 600 });
};
// which way the numbers run (40 x 60): each side is [arrow, the lines of numbers]
const paintWay = (g, [a, b]) => {
  const p = box(g, 0, 0, 40, 60, 0.4); copper(g, 40, 60, p, 0.16); rim(g, p, 0.16);
  const text = (lines, y) => lines.forEach((s, i) => lay(g, s, 20, y + i * 6.2, s.length > 12 ? 4 : lines.length > 1 ? 5.4 : 6.6, { align: "center", colour: "#fff1dc", gap: 0.15 }));
  mark(g, a[0], 20, 6, 5.4, "#fff1dc", 0.1); text(a[1], a[1].length > 1 ? 14.6 : 17.4);
  g.fillStyle = "rgba(40,18,6,.7)"; g.fillRect(6, 24.35, 28, 0.35); g.fillStyle = "#fff1dc"; g.fillRect(6, 24, 28, 0.35);
  text(b[1], b[1].length > 1 ? 30.4 : 32.6); mark(g, b[0], 20, 41.6, 5.4, "#fff1dc", 0.1);
  g.save(); g.beginPath(); g.rect(1, 46, 38, 13); g.clip(); g.fillStyle = "#23150c"; g.fillRect(0, 46, 40, 14); g.translate(0, 46); twigs(g, 40, 13.4, { colour: "#8a512c", seed: 23, gap: 1.9, thick: 0.6 }); g.restore();
};
// the towers' name as on the boards
const name = (g, x, y, s, align, colour = STEEL) => { lay(g, "JABALI", x, y, s, { font: ROMAN, weight: 400, align, colour }); lay(g, "TOWERS", x, y + s * 0.46, s * 0.36, { align, colour, gap: s * 0.07 }); };
// the outline of the first board, w x h: a wavy top, higher on the left; its branch strip runs down the left edge
const wavy = (g, w, h, foot) => () => { const X = w / 45, Y = h / 70; g.beginPath(); g.moveTo(1 * X, 66 * Y); g.lineTo(1.4 * X, 40 * Y); g.bezierCurveTo(1.8 * X, 26 * Y, 5 * X, 14 * Y, 8 * X, 6.4 * Y); g.quadraticCurveTo(10 * X, 1.6 * Y, 14 * X, 1.4 * Y); g.bezierCurveTo(20 * X, 1.2 * Y, 21 * X, 4 * Y, 27 * X, 2.6 * Y); g.bezierCurveTo(32 * X, 1.2 * Y, 38 * X, -1 * Y, 40.6 * X, 5 * Y); g.quadraticCurveTo(44.4 * X, 12 * Y, 44.4 * X, 20 * Y); g.lineTo(44 * X, 66 * Y); if (foot) { g.lineTo(44 * X, h); g.lineTo(X, h); } else { g.quadraticCurveTo(44 * X, 69.6 * Y, 40 * X, 69.6 * Y); g.lineTo(5 * X, 69.6 * Y); g.quadraticCurveTo(X, 69.6 * Y, X, 66 * Y); } g.closePath(); };
const strip = (g, w, h, colour, seed, gap) => { const X = w / 45, Y = h / 70; const edge = () => { g.beginPath(); g.moveTo(20.5 * X, 1.5 * Y); g.bezierCurveTo(16 * X, 14 * Y, 10 * X, 18 * Y, 7.4 * X, 28 * Y); g.bezierCurveTo(5.4 * X, 38 * Y, 4.6 * X, 48 * Y, 4 * X, 70 * Y); g.lineTo(-2, 70 * Y); g.lineTo(-2, -2); g.lineTo(20.5 * X, -2); g.closePath(); };
  g.save(); g.globalCompositeOperation = "source-atop"; edge(); g.fillStyle = "#140c07"; g.fill(); edge(); g.clip(); g.translate(0, 0); g.transform(1, 0, -0.32, 1, h * 0.3, 0); twigs(g, w, h, { colour, seed, gap, thick: gap * 0.42 }); g.restore();
  g.save(); g.globalCompositeOperation = "source-atop"; edge(); g.lineWidth = 0.5 * X; g.strokeStyle = DARK; g.stroke(); g.restore(); };
const lines = (g, rows, l, r, y, step, s) => rows.forEach(([t, a, skip], i) => { const Y = y + i * step + (skip || 0); if (a === "<") { mark(g, a, l + s * 0.3, Y - s * 0.34, s * 0.72); lay(g, t, r, Y, s, { align: "right", gap: s * 0.03 }); } else { lay(g, t, l, Y, s, { gap: s * 0.03 }); mark(g, a, r - s * 0.3, Y - s * 0.34, s * 0.72); } });
const PLACES = [["SWIMMING POOL", ">"], ["RESTAURANT", ">"], ["OFFICE", "<", 2.6], ["GYM", "<", 2.6]];
const paintBoard1 = (g) => { const p = wavy(g, 45, 70); copper(g, 45, 70, p); strip(g, 45, 70, "#6a4a33", 31, 1.7); g.lineWidth = 0.9; p(); g.strokeStyle = DARK; g.save(); p(); g.clip(); g.stroke(); g.restore(); name(g, 40.4, 17.4, 7.2, "right"); lines(g, PLACES, 9.6, 40.2, 34, 6.3, 2.95); };
const paintBoard2 = (g) => {
  const p = () => { g.beginPath(); g.moveTo(4.6, 76); g.bezierCurveTo(1, 60, 4.4, 50, 2.6, 38); g.bezierCurveTo(1.4, 22, 8, 12, 21, 1.4); g.quadraticCurveTo(23, 0, 25, 2); g.bezierCurveTo(37, 14, 41, 26, 42.6, 40); g.bezierCurveTo(44, 54, 41, 64, 42, 78.4); g.lineTo(9, 79.4); g.quadraticCurveTo(5.4, 79.4, 4.6, 76); g.closePath(); };
  copper(g, 45, 80, p); const edge = () => { g.beginPath(); g.moveTo(21, 0); g.bezierCurveTo(25, 14, 35, 20, 38, 34); g.bezierCurveTo(39.4, 46, 40, 52, 41.4, 58); g.lineTo(48, 58); g.lineTo(48, -2); g.closePath(); };
  g.save(); g.globalCompositeOperation = "source-atop"; edge(); g.fillStyle = "#140c07"; g.fill(); g.save(); edge(); g.clip(); g.transform(1, 0, 0.36, 1, -14, 0); twigs(g, 60, 62, { colour: "#6a4a33", seed: 37, gap: 1.7, thick: 0.72 }); g.restore(); edge(); g.lineWidth = 0.5; g.strokeStyle = DARK; g.stroke(); p(); g.lineWidth = 1.8; g.stroke(); g.restore();
  name(g, 20.4, 27, 7.2, "center"); lines(g, PLACES, 6.6, 36.8, 42, 6.3, 2.95);
};
const paintOut = (g, back) => {   // the standing sign, 70 x 150: the board over a foot of branches
  g.save(); g.beginPath(); g.rect(1.6, 88, 66.8, 62); g.clip(); g.fillStyle = "#120b07"; g.fillRect(0, 88, 70, 62); g.translate(0, 90); twigs(g, 70, 60, { colour: "#5e432e", seed: 41, gap: 3.4, thick: 1.15 }); g.restore();
  g.save(); g.beginPath(); g.rect(0, 0, 70, 92); g.clip(); const p = wavy(g, 70, 91.6); copper(g, 70, 92, p); strip(g, 70, 91.6, "#5e432e", 43, 2.6); g.save(); p(); g.clip(); p(); g.lineWidth = 1.2; g.strokeStyle = DARK; g.stroke(); g.restore(); g.restore();
  if (back) return name(g, 40, 44, 12, "center");
  name(g, 62.6, 25, 11.6, "right"); lines(g, [["MAIN ENTRANCE", "^"], ["PARK", "^"], ["B BLOCK", "<", 3], ["A BLOCK", ">", 3]], 15, 62.6, 46, 8.6, 5);   // from the plaza side the 31-storey tower (B on the drawings) is on the left
};
const paintWC = (g, who) => {
  const p = () => { g.beginPath(); g.moveTo(0.3, 5); g.quadraticCurveTo(0.3, 3.4, 1.6, 2.4); g.lineTo(3.4, 0.6); g.quadraticCurveTo(4.1, 0, 4.9, 0.6); g.lineTo(6.6, 2.2); g.quadraticCurveTo(7.7, 3.2, 7.7, 5); g.lineTo(7.7, 16.2); g.quadraticCurveTo(7.7, 17.8, 6, 17.8); g.lineTo(2, 17.8); g.quadraticCurveTo(0.3, 17.8, 0.3, 16.2); g.closePath(); };
  copper(g, 8, 18, p); rim(g, p, 0.08);
  const body = () => { g.beginPath(); if (who) { g.moveTo(3.1, 4.9); g.quadraticCurveTo(4, 5.4, 5, 4.9); g.bezierCurveTo(4.6, 6.4, 5.2, 7.6, 5.2, 9); g.bezierCurveTo(5.1, 10.6, 4.4, 11.8, 4, 13); g.bezierCurveTo(3.6, 11.8, 2.9, 10.6, 2.8, 9); g.bezierCurveTo(2.8, 7.6, 3.5, 6.4, 3.1, 4.9); } else { g.moveTo(2.8, 5); g.quadraticCurveTo(4, 5.3, 5.2, 4.6); g.lineTo(4.15, 13); g.lineTo(3.85, 13); g.closePath(); } };
  const head = () => { g.beginPath(); g.arc(4, 3.6, 0.72, 0, 7); };
  for (const f of [head, body]) { g.save(); f(); g.fillStyle = "#1c120b"; g.fill(); f(); g.clip(); if (f === body) { g.fillStyle = "#8d4e29"; g.beginPath(); g.moveTo(5.4, 4); g.lineTo(3.2, 9); g.lineTo(4, 13.4); g.lineTo(6, 13); g.fill(); } g.save(); g.beginPath(); g.rect(2, 2, 2.7, 7); g.clip(); g.translate(1, 2); twigs(g, 6, 8, { colour: "#e7ded2", seed: 7, gap: 0.55, thick: 0.13 }); g.restore(); f(); g.lineWidth = 0.24; g.strokeStyle = "#fff3dc"; g.stroke(); g.restore(); }
  lay(g, "WC", 4, 16.6, 2.6, { align: "center", colour: "#fff3dc", weight: 700 });
};
const paintFood = (g) => {
  const p = box(g, 0, 0, 34, 20, 0.2); g.fillStyle = "#4a2c1a"; p(); g.fill();
  g.save(); p(); g.clip(); twigs(g, 34, 12, { colour: "#a9683c", seed: 53, gap: 1.9, thick: 0.66 }); g.restore();
  const wave = () => { g.beginPath(); g.moveTo(0, 5.6); g.bezierCurveTo(8, 4, 13, 8, 18, 10.4); g.bezierCurveTo(24, 13, 30, 11, 34, 7.6); g.lineTo(34, 20); g.lineTo(0, 20); g.closePath(); };
  copper(g, 34, 20, wave); g.lineWidth = 0.18; wave(); g.strokeStyle = "rgba(255,214,168,.6)"; g.stroke(); g.lineWidth = 1; p(); g.strokeStyle = "#a5633a"; g.stroke();
  lay(g, "G", 2, 11.6, 6, { weight: 700, colour: "#33190b", cut: true }); lay(g, "RESTAURANT", 2, 17.8, 4.1, { weight: 500, colour: "#33190b", cut: true, gap: 0.1 });
};

// ---- the sheet of pictures, and the layers cut from it ----
// cells: name -> [w cm, h cm, px per cm]; packed left to right in rows
function pack(cells, W) {
  let x = 0, y = 0, row = 0; const at = {};
  for (const [k, [w, h, s, under, dx]] of Object.entries(cells)) { const pw = Math.ceil(w * s), ph = Math.ceil(h * s); if (under) { const o = at[under]; at[k] = { x: o.x + dx, y: o.y + o.h + 4, w: pw, h: ph, s, cw: w, ch: h }; continue; } if (x + pw + 4 > W) { x = 0; y += row + 4; row = 0; } at[k] = { x: x + 2, y: y + 2, w: pw, h: ph, s, cw: w, ch: h }; x += pw + 4; row = Math.max(row, ph); }
  return { at, W, H: 2 ** Math.ceil(Math.log2(y + row + 4)) };
}
class Stack {
  constructor(sheet) { Object.assign(this, { sheet, p: [], n: [], c: [], u: [], i: [] }); }
  // a sign w x h metres on a wall: o the middle of its back, n the way it looks. Layers go from z0 to z0 + thick, the front one in full light
  hang(cell, o, n, { z0 = 0.003, thick = 0.01, layers = 6, sx = 0, sy = 0, back } = {}) {
    const { at, W, H } = this.sheet, q = at[cell], w = q.cw / 200, h = q.ch / 200, r = [n[1], -n[0]];
    const quad = (z, shade, flip, q2 = q) => {
      const k = this.p.length / 3, s = flip ? -1 : 1;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const X = sx + a * w * s, Y = sy + b * h; this.p.push(o[0] + r[0] * X + n[0] * z, o[1] + Y, o[2] + r[1] * X + n[1] * z); this.n.push(n[0] * s, 0, n[1] * s); this.c.push(shade, shade, shade);
        this.u.push((q2.x + ((a + 1) / 2) * q2.w) / W, 1 - (q2.y + ((1 - b) / 2) * q2.h) / H);
      }
      this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    for (let j = 0; j < layers; j++) quad(z0 + (thick * j) / Math.max(1, layers - 1), j === layers - 1 ? 1 : 0.42);
    if (back) quad(z0 - 0.002, 1, true, at[back]);
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [["position", this.p, 3], ["normal", this.n, 3], ["color", this.c, 3], ["uv", this.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g; }
}
function canvasOf({ W, H }, q) { const c = document.createElement("canvas"); c.width = W * q; c.height = H * q; return c; }
function draw(g, sheet, q, cell, paint) { const c = sheet.at[cell]; g.save(); g.setTransform(q, 0, 0, q, 0, 0); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip(); g.translate(c.x, c.y); g.scale(c.s, c.s); paint(g); g.restore(); }
const textured = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const fonts = () => Promise.all([`500 20px Jost`, `400 20px Marcellus`].map((f) => document.fonts?.load(f, "JABALI 0123").catch(() => 0)));

// ---- inside a tower ----
// the front door of each home, read on the plans (plan metres); the nearest door of the floor is meant
const FRONT = { "B-1301": [-0.9, -6.1], "B-1302": [-2.6, 7.4], "B-1303": [3.2, -7.27], "B-1304": [2.07, 8.55], "B-1306": [3.05, 7.5], "A-801": [-5.4, -9.1], "A-802": [-5.4, 4.8], "A-803": [-3.45, -10], "A-804": [-4.7, 5.8], "A-805": [4.9, -10], "A-806": [-2.7, 5.8], "A-807": [6.1, -9.1], "A-808": [4.66, 5.8], "A-810": [6.1, 4.8] };
// where the signs of a floor hang, in plan metres: { doors: [{ no, x, z, n }], ways: [{ x, z, n, sides }] }
export function signPlaces(L) {
  let solid = L.walls; const hit = (x, z) => solid.some(([a, b, c, d]) => x > a && x < c && z > b && z < d), leaves = L.doors;
  const front = (u) => leaves.reduce((m, d) => { const [a, b] = FRONT[u.no] || u.door, k = Math.abs((d[0] + d[2]) / 2 - a) + Math.abs((d[1] + d[3]) / 2 - b); return k < m[0] ? [k, d] : m; }, [1e9])[1];
  // the face of the wall seen when looking along f from a point
  const face = (x, z, f, far = 3) => { solid = L.walls.filter(([a, b, c, d]) => (f[0] ? b < z && d > z && a < x + far && c > x - far : a < x && c > x && b < z + far && d > z - far)); for (let s = 0; s < far; s += 0.01) if (hit(x + f[0] * s, z + f[1] * s)) return s; return null; };
  const doors = L.units.map((u) => {
    const d = front(u), f = [d[6], d[7]], r = [-f[1], f[0]], c = [(d[0] + d[2]) / 2, (d[1] + d[3]) / 2], half = (Math.abs(r[0]) * (d[2] - d[0]) + Math.abs(r[1]) * (d[3] - d[1])) / 2, out = (Math.abs(f[0]) * (d[2] - d[0]) + Math.abs(f[1]) * (d[3] - d[1])) / 2;
    for (const [side, gap] of [[1, 0.3], [1, 0.24], [-1, 0.3], [-1, 0.24], [1, 0.45], [-1, 0.45], [1, 0.6], [-1, 0.6]]) {   // on the right of the door where the wall allows it, as on the sheet
      const at = (k, o) => [c[0] + r[0] * side * (half + k) - f[0] * o, c[1] + r[1] * side * (half + k) - f[1] * o];
      const s = [gap - 0.12, gap, gap + 0.12].map((k) => face(...at(k, out + 0.6), f, 1.2)); if (s.some((v) => v === null || v === 0) || Math.max(...s) - Math.min(...s) > 0.03) continue;
      const p = at(gap, out + 0.6 - Math.min(...s)); return { no: u.no, x: p[0], z: p[1], n: [-f[0], -f[1]], side, gap, u };
    }
    return { no: u.no, u, none: true };
  });
  return { doors, face };
}
const two = (no) => no.slice(-2);
export function floorSigns({ L, clipped, small, first }) {
  const { doors, face } = signPlaces(L), set = doors.filter((d) => !d.none), wide = L.units[0].no.startsWith("A"), ways = [];
  // boards: opposite the lifts, and where each passage from the lobby meets the corridor; what is on the left is worked out from the doors
  const board = (x, z, f) => {
    const s = face(x, z, f); if (s === null) return; const X = x + f[0] * s, Z = z + f[1] * s, r = [-f[1], f[0]], side = [[], []];
    const lobby = f[0] !== 0;
    for (const d of set) { const k = (d.x - X) * r[0] + (d.z - Z) * r[1]; if (!lobby && Math.sign(d.z - 0) !== Math.sign(f[1])) continue; side[k < 0 ? 0 : 1].push(d); }
    if (side[0].length && side[1].length) ways.push({ x: X, z: Z, n: [-f[0], -f[1]], side: side.map((q) => q.map((d) => two(d.no)).sort()) });
  };
  first.forEach(([x, z, fx, fz]) => board(x, z, [fx, fz]));
  const cells = {}; ways.forEach((w, i) => (cells["way" + i] = [40, 60, 7.6]));
  if (wide) cells.wood = [22, 12, 21]; set.forEach((d) => (cells[d.no] = wide ? [12, 9, 16.4] : [14, 24, 14.2]));
  const sheet = pack(cells, 1024), q = small ? 0.6 : 1, stack = new Stack(sheet);
  for (const d of set) if (wide) { stack.hang("wood", [d.x, 1.5, d.z], d.n, { thick: 0.008 }); stack.hang(d.no, [d.x, 1.5, d.z], d.n, { z0: 0.016, thick: 0.004, layers: 3, sx: -0.022, sy: 0.012 }); } else stack.hang(d.no, [d.x, 1.5, d.z], d.n, { z0: 0.006, thick: 0.01 });
  ways.forEach((w, i) => stack.hang("way" + i, [w.x, 1.55, w.z], w.n, { thick: 0.014 }));
  const canvas = canvasOf(sheet, q), g = canvas.getContext("2d"), map = textured(canvas);
  const mat = clipped({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.2, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.2 });
  const mesh = new THREE.Mesh(stack.geometry(), mat); mesh.visible = false; mesh.receiveShadow = false;
  let shown = 0;
  const paint = (n) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    if (wide) draw(g, sheet, q, "wood", paintWood);
    for (const d of set) draw(g, sheet, q, d.no, (g) => (wide ? paintPlate : paintLeaf)(g, n + two(d.no)));
    ways.forEach((w, i) => draw(g, sheet, q, "way" + i, (g) => paintWay(g, w.side.map((s, k) => { const l = s.map((e) => n + e), run = []; const by = l.length > 4 ? 3 : 2; for (let j = 0; j < l.length; j += by) run.push(l.slice(j, j + by).join("  ")); return [k ? "->" : "<-", run]; }))));
    map.needsUpdate = true;
  };
  return { mesh, doors, ways,
    floor(n) { if (n === shown) return; const was = shown; shown = n; paint(n); mesh.visible = true; if (!was) fonts().then(() => paint(shown)); } };
}

// ---- outdoors ----
// where they stand, in site metres; podium.js keeps a visitor out of the two that stand on the ground
export const OUT = { stand: { x: 25.7, z: 4.35, n: [1, 0] }, board: { x: 3.4, z: -3.6, n: [0, 1] } };
// cast: gives a plain material the hour, and hides it behind what stands before it in a realistic picture (life.js).
// ground / level: the height of the plaza and of level 1; wall, food, wc: { x, z, y, n } places on walls
export function outdoorSigns({ cast, small, ground, level, wall, food, wc }) {
  const cells = { out: [70, 150, 6], back: [70, 150, 6], board1: [45, 70, 9], board2: [45, 80, 9], food: [34, 20, 9.6], man: [8, 18, 18, "food", 0], woman: [8, 18, 18, "food", 150] }, sheet = pack(cells, 2048), q = small ? 0.5 : 1, stack = new Stack(sheet), group = new THREE.Group();
  const s = OUT.stand, b = OUT.board;
  stack.hang("out", [s.x, ground + 0.78, s.z], s.n, { z0: -0.02, thick: 0.04, layers: 11, back: "back" });
  stack.hang("board1", [b.x, level + 1.32, b.z], b.n, { z0: 0.012, thick: 0.02, layers: 7 });
  if (wall) stack.hang("board2", [wall.x, wall.y, wall.z], wall.n, { thick: 0.02, layers: 7 });
  if (food) stack.hang("food", [food.x, food.y, food.z], food.n, { thick: 0.016 });
  (wc || []).forEach((w, i) => stack.hang(i ? "woman" : "man", [w.x, w.y, w.z], w.n, { thick: 0.012 }));
  const canvas = canvasOf(sheet, q), map = textured(canvas);
  const mat = (o, e) => cast(new THREE.MeshBasicMaterial(o), e), mesh = new THREE.Mesh(stack.geometry(), mat({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }, { slack: 0.3, dark: [0.62, 0.5, 0.42] }));
  mesh.renderOrder = 30.6; mesh.userData.unseen = true; mesh.visible = false; group.add(mesh);
  // the plate the standing sign is fixed to, and the two steel posts of the board
  const metal = mat({ color: "#2a211b" }, { slack: 0.3, dark: [0.3, 0.26, 0.26] }), bar = (x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metal); m.position.set(x, y + h / 2, z); m.renderOrder = 30.55; m.userData.unseen = true; group.add(m); };
  bar(s.x, ground, s.z, 0.34, 0.035, 0.86);
  for (const e of [-0.14, 0.14]) bar(b.x + e, level, b.z, 0.035, 1.6, 0.02); bar(b.x, level, b.z, 0.5, 0.02, 0.3);
  const paint = () => {
    const g = canvas.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    for (const [k, f] of [["out", (g) => paintOut(g)], ["back", (g) => paintOut(g, true)], ["board1", paintBoard1], ["board2", paintBoard2], ["food", paintFood], ["man", (g) => paintWC(g, 0)], ["woman", (g) => paintWC(g, 1)]]) draw(g, sheet, q, k, f);
    map.needsUpdate = true; mesh.visible = true;
  };
  return { group, open: (() => { let done = false; return () => { if (done) return; done = true; paint(); fonts().then(paint); }; })() };
}
