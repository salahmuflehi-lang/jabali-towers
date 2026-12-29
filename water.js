// The water of both pools: waves that run, meet and come back off the walls, the light they gather on the floor, a ball that floats on
// them, and the drops of a splash. The way the waves are pushed and carried (push, impact, moveBody and the nine-point step) is adapted from
// "Realistic water" in wobble-fx by dxu, MIT licence: vendor/WOBBLE-FX-LICENSE.txt. The rest is made for these pools.
// The heights are worked out here and not on the graphics card, so the ball and a visitor in the water feel the very waves that are seen.
// How the water moves, and the ball, are an artist's impression: neither is on the drawings.
import * as THREE from "./vendor/three.module.min.js";

const STEP = 1 / 120, SPEED = 1.48;                      // two steps to a sixtieth of a second; how fast a wave runs, m/s
const blank = () => { const t = new THREE.DataTexture(new Float32Array([0, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
// wTexA, wTexB: one picture for each pool: height, slope along x and along z, and the light that falls on the floor below (1: as under still water)
export const WET = { wTexA: { value: blank() }, wTexB: { value: blank() }, wBoxA: { value: new THREE.Vector4(1e6, 1e6, 1, 1) }, wBoxB: { value: new THREE.Vector4(1e6, 1e6, 1, 1) }, wBall: { value: new THREE.Vector4(0, -99, 0, 0.24) }, wSun: { value: new THREE.Vector3(0, 1, 0) } };
export const WET_GLSL = `
  uniform sampler2D wTexA, wTexB; uniform vec4 wBoxA, wBoxB, wBall; uniform vec3 wSun;
  vec4 rWave( vec2 p ) {
    vec2 u = ( p - wBoxA.xy ) * wBoxA.zw; if ( u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 ) return textureLod( wTexA, u, 0.0 );
    u = ( p - wBoxB.xy ) * wBoxB.zw; if ( u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 ) return textureLod( wTexB, u, 0.0 );
    return vec4( 0.0, 0.0, 0.0, 1.0 );
  }`;
const has = (p, x, z) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
const bound = (v, a, b) => Math.max(a, Math.min(b, v));

// One pool. poly: its water; level; deep: how far down the floor is; h: the size of a cell; spill: the edge it runs over, where waves are lost
class Pool {
  constructor({ poly, level, deep, spill }, h, float) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); this.poly = poly; this.level = level; this.deep = deep; this.h = h;
    this.x0 = Math.min(...xs) - h; this.z0 = Math.min(...zs) - h; const w = this.w = Math.ceil((Math.max(...xs) - this.x0) / h) + 1, d = this.d = Math.ceil((Math.max(...zs) - this.z0) / h) + 1, n = w * d;
    this.now = new Float32Array(n); this.last = new Float32Array(n); this.keep = new Float32Array(n); this.light = new Float32Array(n); this.soft = new Float32Array(n); this.k = (SPEED * STEP / h) ** 2; this.awake = 0;
    const off = (x, z) => { let b = 1e9; for (let i = 0; spill && i < spill.length - 1; i++) { const [ax, az] = spill[i], [bx, bz] = spill[i + 1], ux = bx - ax, uz = bz - az, t = bound(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1); b = Math.min(b, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return b; };
    const wet = this.wet = new Uint8Array(n), core = [], rim = [];
    for (let j = 1; j < d - 1; j++) for (let i = 1; i < w - 1; i++) { const x = this.x0 + (i + 0.5) * h, z = this.z0 + (j + 0.5) * h; if (has(poly, x, z)) { wet[j * w + i] = 1; this.keep[j * w + i] = 0.9965 - 0.05 * Math.max(0, 1 - off(x, z) / 0.7); } }
    for (let q = 0; q < n; q++) if (wet[q]) (wet[q - 1] && wet[q + 1] && wet[q - w] && wet[q + w] && wet[q - w - 1] && wet[q - w + 1] && wet[q + w - 1] && wet[q + w + 1] ? core : rim).push(q);
    this.core = Int32Array.from(core); this.rim = Int32Array.from(rim);
    this.float = float; this.shape = float ? new Float32Array(n * 4) : new Uint16Array(n * 4); const one = float ? 1 : THREE.DataUtils.toHalfFloat(1); for (let q = 3; q < n * 4; q += 4) this.shape[q] = one;
    const t = this.map = new THREE.DataTexture(this.shape, w, d, THREE.RGBAFormat, float ? THREE.FloatType : THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.box = new THREE.Vector4(this.x0, this.z0, 1 / (w * h), 1 / (d * h));
  }
  // a short push on a round patch: a negative speed presses the water down
  push(x, z, r, speed) {
    const { h, w, d, last, wet } = this, cx = (x - this.x0) / h - 0.5, cz = (z - this.z0) / h - 0.5, R = Math.max(1.75, r / h), f = (r / h / R) ** 2; this.awake = 4;   // a patch smaller than the cells can show is made wider and weaker, so it moves as much water
    for (let j = Math.max(1, Math.ceil(cz - R)); j <= Math.min(d - 2, cz + R); j++) for (let i = Math.max(1, Math.ceil(cx - R)); i <= Math.min(w - 2, cx + R); i++) {
      const u = 1 - ((i - cx) ** 2 + (j - cz) ** 2) / (R * R), q = j * w + i; if (u > 0 && wet[q]) last[q] -= u * u * STEP * speed * f;
    }
  }
  // something falls in: the water is pressed down where it lands, and what gives way rises in an uneven ring round it. p: 0.16 to 1.6
  impact(x, z, p) {
    p = bound(p, 0.16, 1.6); this.push(x, z, 0.196 * p, -1.95 * p); const turn = Math.random() * 6.283;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283185, o = a + turn, l = 0.127 * p + 0.013 * Math.sin(5 * o); this.push(x + Math.cos(a) * l, z + Math.sin(a) * l, 0.083 * p, 0.775 * p * (1 + 0.21 * Math.cos(3 * o) + 0.19 * Math.sin(7 * o))); }
    const T = 0.24 * Math.sqrt(p), r = 0.146 * p, s = 1.95 * p; this.back.push({ x, z, r, s, at: 0.49 * T }, { x, z, r, s: -s, at: T });      // the hollow closes again and throws the water up, and that falls back
  }
  back = []; wait = 9;
  // a body moving through the water: pressed up before it, drawn down behind it
  moveBody(x, z, r, vx, vz, vy = 0) {
    const v = Math.hypot(vx, vz), way = Math.atan2(vz, vx), pressure = bound(-vy * 0.045, -0.075, 0.075); if (r < 0.015 || (v < 0.005 && Math.abs(pressure) < 0.001)) return;
    const s = Math.min(v, 2.52); for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10; this.push(x + r * Math.cos(way + a), z + r * Math.sin(way + a), 0.091, pressure + (0.154 - 0.044 * Math.min(1, s / 1.5)) * s * Math.cos(a)); }
  }
  step() {
    const { now, last, keep, w, k, wet, core, rim } = this;
    for (let n = 0; n < core.length; n++) { const i = core[n], h = now[i]; last[i] = h + keep[i] * (h - last[i] + (k * (4 * (now[i - 1] + now[i + 1] + now[i - w] + now[i + w]) + now[i - w - 1] + now[i - w + 1] + now[i + w - 1] + now[i + w + 1] - 20 * h)) / 6); }
    for (let n = 0; n < rim.length; n++) { const i = rim[n], h = now[i], a = (q) => (wet[q] ? now[q] : h); last[i] = h + keep[i] * (h - last[i] + (k * (4 * (a(i - 1) + a(i + 1) + a(i - w) + a(i + w)) + a(i - w - 1) + a(i - w + 1) + a(i + w - 1) + a(i + w + 1) - 20 * h)) / 6); }   // at a wall the wave turns back
    this.now = last; this.last = now;
  }
  tick(dt) {
    for (const b of this.back) if ((b.at -= dt) < 0) this.push(b.x, b.z, b.r, b.s);
    if (this.back.length) { this.back = this.back.filter((b) => b.at >= 0); this.awake = Math.max(this.awake, 2); }
    if (this.awake > 0) { this.awake--; this.step(); this.step(); this.stirred = true; }   // still water costs nothing
  }
  // for the picture: heights, slopes, and the floor's light: each cell's share of it is carried to where the tilted water bends it, so it
  // gathers in lines and rings and leaves the floor darker between them
  pack() {
    const { now, wet, w, h, light, shape, float, core, rim, soft } = this, half = THREE.DataUtils.toHalfFloat, bend = (this.deep * 0.32) / h, two = 1 / (2 * h), last = light.length - w - 2; let top = 0; light.fill(0);
    for (const list of [core, rim]) for (let n = 0; n < list.length; n++) { const i = list[n], v = now[i]; soft[i] = v / (1 + (v < 0 ? -v : v) * 2.8); }
    for (const list of [core, rim]) for (let n = 0, edge = list === rim; n < list.length; n++) {
      const i = list[n], q = i * 4, v = soft[i], sx = ((edge && !wet[i + 1] ? v : soft[i + 1]) - (edge && !wet[i - 1] ? v : soft[i - 1])) * two, sz = ((edge && !wet[i + w] ? v : soft[i + w]) - (edge && !wet[i - w] ? v : soft[i - w])) * two;
      if (float) { shape[q] = v; shape[q + 1] = sx; shape[q + 2] = sz; } else { shape[q] = half(v); shape[q + 1] = half(sx); shape[q + 2] = half(sz); }
      const a = (v < 0 ? -v : v) + (sx < 0 ? -sx : sx) * 0.1; if (a > top) top = a;
      let dx = -sx * bend, dz = -sz * bend; dx = dx < -3 ? -3 : dx > 3 ? 3 : dx; dz = dz < -3 ? -3 : dz > 3 ? 3 : dz;
      const fx = Math.floor(dx), fz = Math.floor(dz), gx = dx - fx, gz = dz - fz, t = i + fz * w + fx;
      if (t > 0 && t < last && wet[t] && wet[t + 1] && wet[t + w] && wet[t + w + 1]) { light[t] += (1 - gx) * (1 - gz); light[t + 1] += gx * (1 - gz); light[t + w] += (1 - gx) * gz; light[t + w + 1] += gx * gz; } else light[i] += 1;
    }
    for (const list of [core, rim]) for (let n = 0; n < list.length; n++) { const i = list[n], v = light[i] > 4 ? 4 : light[i]; shape[i * 4 + 3] = float ? v : half(v); }
    if (top > 0.0006) this.awake = Math.max(this.awake, 4); this.map.needsUpdate = true; this.stirred = false;
  }
  rise(x, z) {
    const { h, w, d, now, wet } = this, u = bound((x - this.x0) / h - 0.5, 0, w - 1.001), v = bound((z - this.z0) / h - 0.5, 0, d - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * w + i, at = (k) => (wet[k] ? now[k] / (1 + Math.abs(now[k]) * 2.8) : 0);
    return (1 - b) * ((1 - a) * at(q) + a * at(q + 1)) + b * ((1 - a) * at(q + w) + a * at(q + w + 1));
  }
}
// the small waves that never stop (the same sum as in light.js, waterTop)
const swell = (x, z, t) => 0.005 * Math.sin(x * 2.3 + t * 1.1) + 0.005 * Math.sin(z * 1.9 - t * 0.9) + 0.003 * Math.sin((x + z) * 3.7 + t * 1.9);

// ---- the beach ball ----
export const BALL = 0.24;   // its radius: a common 48 cm one
export function beachBall(material) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"), tone = ["#f6f3ec", "#e8641f", "#f6f3ec", "#1c8f98", "#f6f3ec", "#f2b632"];
  tone.forEach((s, i) => { g.fillStyle = s; g.fillRect((i * 1024) / 6, 0, 1024 / 6 + 1, 512); }); for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(60,50,40,.28)"; g.fillRect((i * 1024) / 6 - 1, 0, 2, 512); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect((i * 1024) / 6 + 1, 0, 2, 512); }
  g.fillStyle = "#f6f3ec"; g.fillRect(0, 0, 1024, 30); g.fillRect(0, 482, 1024, 30);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.SphereGeometry(BALL, 48, 32), material(map)); m.castShadow = false; m.receiveShadow = true; m.rotation.set(0.5, 0.4, -0.5); return m;
}

// ---- both pools together ----
// ball: { mesh, pool }; clip: the planes that cut the buildings; noise: told how hard something hit the water (0 to 1.6)
export function buildWater(renderer, { pools: plans, ball, clip, still, small, noise }) {
  const float = renderer.extensions.has("OES_texture_float_linear"), pools = plans.map((p, i) => new Pool(p, (i ? 0.1 : 0.055) * (small ? 1.6 : 1), float)), [A, B] = pools;
  WET.wTexA.value = A.map; WET.wBoxA.value.copy(A.box); WET.wTexB.value = B.map; WET.wBoxB.value.copy(B.box);
  const poolAt = (x, z) => pools.find((p) => has(p.poly, x, z)) || null;
  // the drops of a splash
  const MOST = small ? 90 : 260, drops = [], pos = new Float32Array(MOST * 3), own = new Float32Array(MOST), dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); dg.setAttribute("own", new THREE.BufferAttribute(own, 1).setUsage(THREE.DynamicDrawUsage)); dg.setDrawRange(0, 0);
  const nightK = { value: 0 }, spray = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, clipping: true, clippingPlanes: clip, uniforms: { dN: nightK, dH: { value: 900 } },
    vertexShader: "#include <clipping_planes_pars_vertex>\nattribute float own; uniform float dH; varying float vA; void main() { vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition; float s = own * dH * projectionMatrix[ 1 ][ 1 ] / gl_Position.w; vA = min( 1.0, s / 1.6 ) * smoothstep( 0.35, 1.1, gl_Position.w ); gl_PointSize = clamp( s, 1.6, 16.0 );\n#include <clipping_planes_vertex>\n}",
    fragmentShader: "#include <clipping_planes_pars_fragment>\nuniform float dN; varying float vA; void main() {\n#include <clipping_planes_fragment>\n vec2 q = gl_PointCoord - 0.5; float l = length( q ); if ( l > 0.5 ) discard; float lit = 0.72 + 0.4 * smoothstep( 0.35, 0.05, length( q + vec2( 0.13, 0.15 ) ) ); vec3 c = mix( vec3( 0.86, 0.95, 0.97 ), vec3( 0.38, 0.58, 0.62 ), dN ) * lit; gl_FragColor = vec4( c, vA * ( 0.3 + 0.45 * lit ) * smoothstep( 0.5, 0.38, l ) ); }" }));
  spray.frustumCulled = false; spray.userData.unseen = true;
  const R = () => Math.random(), throwUp = (P, x, z, p, vx = 0, vz = 0) => {
    for (let i = Math.round(64 * p * (small ? 0.4 : 1)); i > 0 && drops.length < MOST; i--) { const a = R() * 6.283, mid = R() < 0.2, r = mid ? 0.03 : 0.1 + 0.12 * p * R(), out = mid ? 0.25 * R() : (0.5 + 0.9 * R()) * Math.sqrt(p); drops.push({ P, x: x + Math.cos(a) * r, y: P.level + 0.02, z: z + Math.sin(a) * r, vx: Math.cos(a) * out + vx * 0.4, vy: (mid ? 1.6 + 1.4 * R() : 1 + 1.7 * R()) * Math.sqrt(p), vz: Math.sin(a) * out + vz * 0.4, r: (0.005 + 0.009 * R() * R()) * (mid ? 1.3 : 1) }); }
  };
  const splash = (x, z, p = 0.8, vx = 0, vz = 0) => { const P = poolAt(x, z); if (!P) return; P.impact(x, z, p); throwUp(P, x, z, p, vx, vz); noise?.(p); };

  // the ball: it floats, drifts with the slow turn of the water, runs down the waves, comes back off the walls and is pushed by whoever wades into it
  const b = { x: ball.at[0], z: ball.at[1], y: A.level + BALL - 0.055, vx: 0, vy: 0, vz: 0, wet: true }, FLOAT = BALL - 0.055, xs = A.poly.map((p) => p[0]), zs = A.poly.map((p) => p[1]), side = BALL - 0.02, lo = [Math.min(...xs) + side, Math.min(...zs) + side], hi = [Math.max(...xs) - side, Math.max(...zs) - side], turn = new THREE.Quaternion(), axis = new THREE.Vector3();
  const show = () => { ball.mesh.position.set(b.x, b.y, b.z); WET.wBall.value.set(b.x, b.y, b.z, BALL); }; show();
  const roll = (dt, t, body) => {
    const e = 0.12, wave = A.level + A.rise(b.x, b.z) + swell(b.x, b.z, t), sx = (A.rise(b.x + e, b.z) - A.rise(b.x - e, b.z)) / (2 * e), sz = (A.rise(b.x, b.z + e) - A.rise(b.x, b.z - e)) / (2 * e), want = wave + FLOAT, inIt = b.y < want + 0.05;
    if (inIt) {
      b.vy += ((want - b.y) * 95 - b.vy * 7) * dt;
      const u = (b.x - (lo[0] + hi[0]) / 2) / (hi[0] - lo[0]), v = (b.z - (lo[1] + hi[1]) / 2) / (hi[1] - lo[1]), fx = -v * 0.24 + 0.05 * Math.sin(t * 0.23), fz = u * 0.34 + 0.05 * Math.cos(t * 0.19), drag = 0.5 + 0.7 * Math.hypot(b.vx, b.vz);
      b.vx += (-sx * 7 + (fx - b.vx) * drag) * dt; b.vz += (-sz * 7 + (fz - b.vz) * drag) * dt;
      if (!b.wet && b.vy < -0.9) { const p = bound(-b.vy * 0.26, 0.2, 1.1); splash(b.x, b.z, p, b.vx, b.vz); b.vy *= 0.45; }
    } else { b.vy -= 9.81 * dt; b.vy *= 1 - 0.25 * dt; }
    b.wet = inIt;
    if (body && body.deep > 0.05) { const dx = b.x - body.x, dz = b.z - body.z, l = Math.hypot(dx, dz) || 0.01, near = BALL + 0.2; if (l < near && b.y < body.eye) { const nx = dx / l, nz = dz / l, to = nx * (body.vx - b.vx) + nz * (body.vz - b.vz); b.x += nx * (near - l); b.z += nz * (near - l); if (to > -0.05) { const k = 1.35 * to + 0.12; b.vx += nx * k; b.vz += nz * k; } } }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    for (const [q, v, i] of [["x", "vx", 0], ["z", "vz", 1]]) { if (b[q] < lo[i]) { b[q] = lo[i]; b[v] = Math.abs(b[v]) * 0.55; } else if (b[q] > hi[i]) { b[q] = hi[i]; b[v] = -Math.abs(b[v]) * 0.55; } }
    if (inIt) { const y = b.y - wave; A.moveBody(b.x, b.z, Math.sqrt(Math.max(0, BALL * BALL - y * y)), b.vx, b.vz, b.vy); }
    const s = Math.hypot(b.vx, b.vz); if (s > 0.002) { axis.set(b.vz / s, 0, -b.vx / s); ball.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis, ((s * dt) / BALL) * (inIt ? 0.35 : 0.8))); }   // on the water it slips more than it rolls
    axis.set(sz, 0, -sx); const lean = axis.length(); if (inIt && lean > 0.02) ball.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.divideScalar(lean), lean * dt * 0.8));
  };

  let at = 0, t = 0, gust = 1, bx = null, bz = null, wasDeep = 0, stride = 0; const body = { x: 0, z: 0, vx: 0, vz: 0, deep: 0, eye: 0 };
  return {
    spray, pools, ball: ball.mesh, ballGoes: (c) => Math.hypot(b.vx, b.vy, b.vz) > 0.25 && Math.hypot(c.x - b.x, c.z - b.z) < 14, night(k) { nightK.value = k; },
    wet: (x, z) => 1 + pools.findIndex((p) => has(p.poly, x, z)), splash, rise: (x, z) => poolAt(x, z)?.rise(x, z) ?? 0,
    sun(d) { const s = WET.wSun.value.copy(d).normalize(); s.x /= 1.333; s.z /= 1.333; s.y = Math.sqrt(Math.max(0.05, 1 - s.x * s.x - s.z * s.z)); },   // bent as it enters the water
    // whether a line of sight meets the ball, and how far along
    meets(ray) { const ox = b.x - ray.origin.x, oy = b.y - ray.origin.y, oz = b.z - ray.origin.z, d = ray.direction, k = ox * d.x + oy * d.y + oz * d.z; return k > 0 && ox * ox + oy * oy + oz * oz - k * k < (BALL * 1.15) ** 2 ? k : 0; },
    // a tap on the ball sends it off, away from whoever taps it
    hit(dx, dz, k = 1) { const l = Math.hypot(dx, dz) || 1; b.vx += (dx / l) * 1.7 * k; b.vz += (dz / l) * 1.7 * k; b.vy = 2.5 * k; b.y += 0.06; b.wet = false; A.push(b.x, b.z, 0.2, -0.7); throwUp(A, b.x, b.z, 0.35 * k); },
    // k: how near the visitor is, 0 to 1. foot: [x, z, depth of the water where they stand, height of the eye], if they are on the deck. time: that of the swell
    tick(dt, k, foot, time, near = null) {
      if (still || k <= 0) { at = 0; bx = null; wasDeep = foot ? foot[2] : 0; return; }
      if (foot) {
        const [x, z, deep, eye] = foot, jump = bx === null || Math.hypot(x - bx, z - bz) > 1.2, f = jump ? 0 : Math.min(1, 12 * dt);
        body.vx = jump ? 0 : body.vx + ((x - bx) / Math.max(dt, 0.004) - body.vx) * f; body.vz = jump ? 0 : body.vz + ((z - bz) / Math.max(dt, 0.004) - body.vz) * f; Object.assign(body, { x, z, deep, eye });
        const v = Math.hypot(body.vx, body.vz);
        if (!jump) { if (deep - wasDeep > 0.5) splash(x, z, 1.5, body.vx, body.vz); else if (wasDeep - deep > 0.5) splash(bx, bz, 0.6); else if (deep > 0.05 && (stride += v * dt) > 0.62) { stride = 0; const P = poolAt(x, z), s = Math.random() < 0.5 ? 0.17 : -0.17; if (P && v > 0.4) { throwUp(P, x + body.vx / v * 0.3 - body.vz / v * s, z + body.vz / v * 0.3 + body.vx / v * s, 0.13, body.vx, body.vz); noise?.(0.16); } } }
        bx = x; bz = z; wasDeep = deep;
      } else { bx = null; body.deep = 0; }
      if ((gust -= dt) < 0) { gust = 0.5 + Math.random() * 1.2; for (let i = 0; i < 8; i++) { const P = near || A, x = P.x0 + Math.random() * P.w * P.h, z = P.z0 + Math.random() * P.d * P.h; if (has(P.poly, x, z)) { P.push(x, z, 0.14, -0.35 - 0.4 * Math.random()); break; } } }   // a leaf, an insect, a breath of wind: in the nearer pool, the other one may lie still
      at = Math.min(at + dt, 3 / 60); let went = false; t = time;
      while (at >= 1 / 60) {
        at -= 1 / 60; went = true; if (body.deep > 0.05) poolAt(body.x, body.z)?.moveBody(body.x, body.z, 0.19, body.vx * 0.8, body.vz * 0.8);
        roll(1 / 60, time, foot ? body : null);
        for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.vy -= 9.81 / 60; d.x += d.vx / 60; d.y += d.vy / 60; d.z += d.vz / 60; if (d.vy < 0 && d.y < d.P.level + 0.005) { if (d.r > 0.009) d.P.push(d.x, d.z, 0.05, -0.5); drops[i] = drops[drops.length - 1]; drops.pop(); } }
        for (const P of pools) P.tick(1 / 60);
      }
      if (!went) return;
      show(); for (const P of pools) if (P.stirred && (P === near || ++P.wait > 2)) { P.pack(); P.wait = 0; }   // the pool further off is drawn anew every third time
      drops.forEach((d, i) => { pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z; own[i] = d.r; }); dg.setDrawRange(0, drops.length); if (drops.length) { dg.attributes.position.needsUpdate = true; dg.attributes.own.needsUpdate = true; spray.material.uniforms.dH.value = renderer.domElement.height; }
    } };
}
