// The finishes close to: every material has a colour picture of 4096 x 4096 points and a relief with its sheen of 2048 x 2048,
// at true size and without a seam (made by finish-tools/make.py, after the designer's own samples). They are fetched only when a
// visitor comes near: first a small one, then the large one. A worker unpacks them and packs them again in the form graphics
// cards read directly (BC7 and BC5), a quarter of the memory, so nothing stutters. Until then the drawn pictures serve.
import * as THREE from "./vendor/three.module.min.js";
import { SETS } from "./finish-data.js?v=3";

const V = 1, flat2 = (r, g, b, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const WHITE = flat2(255, 255, 255, true), LEVEL = flat2(128, 128, 255), EVEN = flat2(255, 255, 255), GREY = flat2(128, 128, 128);
// relief pictures hold two of the three parts of a direction; the third follows from them
THREE.ShaderChunk.normal_fragment_maps = THREE.ShaderChunk.normal_fragment_maps.replace("vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;\n\tmapN.xy *= normalScale;", "vec3 mapN = vec3( texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.0 ); mapN.z = sqrt( max( 0.0, 1.0 - dot( mapN.xy, mapN.xy ) ) ); mapN.xy *= normalScale;");

// ---- the worker ----
function work() {
  const W4 = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
  // BC7, mode 6: each 4 x 4 points lie on one line through the colours, in 16 steps
  function bc7(d, n) {
    const b = Math.max(1, n >> 2), out = new Uint32Array(b * b * 4), px = new Float32Array(48); let o = 0;
    for (let by = 0; by < b; by++) for (let bx = 0; bx < b; bx++) {
      let mr = 0, mg = 0, mb = 0;
      for (let j = 0, k = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = (Math.min(n - 1, by * 4 + j) * n + Math.min(n - 1, bx * 4 + i)) * 4; mr += px[k++] = d[a]; mg += px[k++] = d[a + 1]; mb += px[k++] = d[a + 2]; }
      mr /= 16; mg /= 16; mb /= 16;
      let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0;
      for (let k = 0; k < 48; k += 3) { const x = px[k] - mr, y = px[k + 1] - mg, z = px[k + 2] - mb; rr += x * x; rg += x * y; rb += x * z; gg += y * y; gb += y * z; bb += z * z; }
      let ax = 1, ay = 1, az = 1;
      for (let t = 0; t < 4; t++) { const x = rr * ax + rg * ay + rb * az, y = rg * ax + gg * ay + gb * az, z = rb * ax + gb * ay + bb * az, l = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)); if (l < 1e-6) break; ax = x / l; ay = y / l; az = z / l; }
      const l = 1 / Math.sqrt(ax * ax + ay * ay + az * az); ax *= l; ay *= l; az *= l;
      let lo = 1e9, hi = -1e9;
      for (let k = 0; k < 48; k += 3) { const t = (px[k] - mr) * ax + (px[k + 1] - mg) * ay + (px[k + 2] - mb) * az; if (t < lo) lo = t; if (t > hi) hi = t; }
      const e = (v) => { v = Math.round((v - 1) / 2); return v < 0 ? 0 : v > 127 ? 127 : v; };
      let r0 = e(mr + ax * lo), g0 = e(mg + ay * lo), b0 = e(mb + az * lo), r1 = e(mr + ax * hi), g1 = e(mg + ay * hi), b1 = e(mb + az * hi);
      const s = hi - lo > 1e-3 ? 15 / (hi - lo) : 0, at = (k) => { const t = ((px[k] - mr) * ax + (px[k + 1] - mg) * ay + (px[k + 2] - mb) * az - lo) * s + 0.5; return t < 0 ? 0 : t > 15 ? 15 : t | 0; };
      let inv = 0; if (at(0) > 7) { inv = 15; let q = r0; r0 = r1; r1 = q; q = g0; g0 = g1; g1 = q; q = b0; b0 = b1; b1 = q; }
      const I = (k) => Math.abs(inv - at(k * 3));
      out[o++] = 0x40 | (r0 << 7) | (r1 << 14) | (g0 << 21) | ((g1 & 15) << 28);
      out[o++] = (g1 >> 4) | (b0 << 3) | (b1 << 10) | (127 << 17) | (127 << 24) | (1 << 31);
      out[o++] = 1 | (I(0) << 1) | (I(1) << 4) | (I(2) << 8) | (I(3) << 12) | (I(4) << 16) | (I(5) << 20) | (I(6) << 24) | (I(7) << 28);
      out[o++] = I(8) | (I(9) << 4) | (I(10) << 8) | (I(11) << 12) | (I(12) << 16) | (I(13) << 20) | (I(14) << 24) | (I(15) << 28);
    }
    return new Uint8Array(out.buffer);
  }
  // the same for a picture one can see through: the line runs through the colours and how clear they are
  function bc7a(d, n) {
    const b = Math.max(1, n >> 2), out = new Uint32Array(b * b * 4), px = new Float32Array(64), M = new Float32Array(4), A = new Float32Array(4), T = new Float32Array(4), C = new Float32Array(16), I = new Uint8Array(16); let o = 0;
    for (let by = 0; by < b; by++) for (let bx = 0; bx < b; bx++) {
      let clear = 0; M.fill(0); for (let j = 0, k = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = (Math.min(n - 1, by * 4 + j) * n + Math.min(n - 1, bx * 4 + i)) * 4; for (let c = 0; c < 4; c++) M[c] += px[k++] = d[a + c]; clear += d[a + 3]; }
      for (let c = 0; c < 4; c++) M[c] /= 16; C.fill(0);
      if (clear) { for (let k = 0; k < 64; k += 4) for (let c = 0; c < 4; c++) for (let e = c; e < 4; e++) C[c * 4 + e] += (px[k + c] - M[c]) * (px[k + e] - M[e]); for (let c = 1; c < 4; c++) for (let e = 0; e < c; e++) C[c * 4 + e] = C[e * 4 + c]; }
      A.fill(1); if (C[3] + C[7] + C[11] < 0) A[3] = -1;
      for (let t = 0; t < 5; t++) { let l = 0; for (let c = 0; c < 4; c++) { T[c] = C[c * 4] * A[0] + C[c * 4 + 1] * A[1] + C[c * 4 + 2] * A[2] + C[c * 4 + 3] * A[3]; l = Math.max(l, Math.abs(T[c])); } if (l < 1e-6) break; for (let c = 0; c < 4; c++) A[c] = T[c] / l; }
      const l = 1 / Math.sqrt(A[0] * A[0] + A[1] * A[1] + A[2] * A[2] + A[3] * A[3]); for (let c = 0; c < 4; c++) A[c] *= l;
      let lo = 0, hi = 0; for (let k = 0; k < 64; k += 4) { let t = 0; for (let c = 0; c < 4; c++) t += (px[k + c] - M[c]) * A[c]; if (t < lo) lo = t; if (t > hi) hi = t; }
      const z = clear ? 0 : 1, e = (c, t) => { const v = Math.round((M[c] + A[c] * t - (1 - z)) / 2); return v < 0 ? 0 : v > 127 ? 127 : v; }, s = hi - lo > 1e-3 ? 15 / (hi - lo) : 0;   // clear all over: truly clear
      for (let k = 0; k < 16; k++) { let t = 0; for (let c = 0; c < 4; c++) t += (px[k * 4 + c] - M[c]) * A[c]; t = ((t - lo) * s + 0.5) | 0; I[k] = t < 0 ? 0 : t > 15 ? 15 : t; }
      let p = lo, q = hi; if (I[0] > 7) { p = hi; q = lo; for (let k = 0; k < 16; k++) I[k] = 15 - I[k]; }
      const g1 = e(1, q), P = 1 - z;
      out[o++] = 0x40 | (e(0, p) << 7) | (e(0, q) << 14) | (e(1, p) << 21) | ((g1 & 15) << 28); out[o++] = (g1 >> 4) | (e(2, p) << 3) | (e(2, q) << 10) | (e(3, p) << 17) | (e(3, q) << 24) | (P << 31);
      out[o++] = P | (I[0] << 1) | (I[1] << 4) | (I[2] << 8) | (I[3] << 12) | (I[4] << 16) | (I[5] << 20) | (I[6] << 24) | (I[7] << 28); out[o++] = I[8] | (I[9] << 4) | (I[10] << 8) | (I[11] << 12) | (I[12] << 16) | (I[13] << 20) | (I[14] << 24) | (I[15] << 28);
    }
    return new Uint8Array(out.buffer);
  }
  // BC5: two numbers a point, each in 8 steps between its least and most in the 4 x 4
  function bc5(A, B, n) {
    const b = Math.max(1, n >> 2), out = new Uint8Array(b * b * 16), v = new Uint8Array(16); let o = 0;
    for (let by = 0; by < b; by++) for (let bx = 0; bx < b; bx++) for (const S of [A, B]) {
      let lo = 255, hi = 0; for (let j = 0, k = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = v[k++] = S[Math.min(n - 1, by * 4 + j) * n + Math.min(n - 1, bx * 4 + i)]; if (x < lo) lo = x; if (x > hi) hi = x; }
      out[o++] = hi; out[o++] = lo; const s = hi > lo ? 7 / (hi - lo) : 0;
      for (let half = 0; half < 2; half++) { let w = 0; for (let k = 0; k < 8; k++) { const t = ((hi - v[half * 8 + k]) * s + 0.5) | 0; w |= (t === 0 ? 0 : t === 7 ? 1 : t + 1) << (k * 3); } out[o++] = w & 255; out[o++] = (w >> 8) & 255; out[o++] = (w >> 16) & 255; }
    }
    return out;
  }
  const half = (d, n) => { const m = n >> 1, o = new Uint8Array(m * m * 4); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const a = (y * 2 * n + x * 2) * 4, b = a + n * 4, k = (y * m + x) * 4; for (let c = 0; c < 3; c++) { const p = d[a + c], q = d[a + 4 + c], r = d[b + c], s = d[b + 4 + c]; o[k + c] = Math.sqrt((p * p + q * q + r * r + s * s) / 4) + 0.5; } o[k + 3] = (d[a + 3] + d[a + 7] + d[b + 3] + d[b + 7] + 2) >> 2; } return o; };
  const half1 = (d, n) => { const m = n >> 1, o = new Uint8Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const a = (y * 2 * n + x * 2); o[y * m + x] = (d[a] + d[a + 1] + d[a + n] + d[a + n + 1] + 2) >> 2; } return o; };
  const two = (A, B, n) => { const o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { o[i * 4] = A[i]; o[i * 4 + 1] = B[i]; o[i * 4 + 3] = 255; } return o; };
  const pixels = async (url, w, h) => { const r = await fetch(url); if (!r.ok) throw 0; const i = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none", ...(w ? { resizeWidth: w, resizeHeight: h } : {}) }), c = new OffscreenCanvas(i.width, i.height), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0); i.close(); return [g.getImageData(0, 0, c.width, c.height).data, c.width]; };
  onmessage = async ({ data: q }) => {
    try {
      const out = { id: q.id, colour: [], normal: [], sheen: [], ms: 0 }, give = [];
      const keep = (list, data, n) => { list.push({ data, width: n, height: n }); give.push(data.buffer); };
      if (q.colour) { let [d, n] = await pixels(q.colour, q.size, q.size); if (q.alpha) { const [a] = await pixels(q.alpha, q.size, q.size); for (let i = 0; i < n * n; i++) d[i * 4 + 3] = a[i * 4]; } const t0 = performance.now(); for (;;) { keep(out.colour, q.pack ? (q.alpha ? bc7a : bc7)(d, n) : new Uint8Array(d), n); if (n === 1) break; d = half(d, n); n >>= 1; } out.ms += performance.now() - t0; }
      if (q.ways) { const [d, n0] = await pixels(q.ways); let n = n0, X = new Uint8Array(n * n), Y = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) { X[i] = d[i * 4]; Y[i] = d[i * 4 + 1]; } for (;;) { keep(out.normal, q.pack ? bc5(X, Y, n) : two(X, Y, n), n); if (n === 1) break; X = half1(X, n); Y = half1(Y, n); n >>= 1; } }
      if (q.relief) {
        const [d, n0] = await pixels(q.relief), t0 = performance.now(); let n = n0, H = new Uint8Array(n * n), R = new Uint8Array(n * n), X = new Uint8Array(n * n), Y = new Uint8Array(n * n);
        for (let i = 0; i < n * n; i++) { H[i] = d[i * 4]; R[i] = d[(i + n * n) * 4]; }
        const kx = q.deep / 255 / (q.m[0] / n) / 2, ky = q.deep / 255 / (q.m[1] / n) / 2;   // metres risen over metres gone
        for (let y = 0; y < n; y++) { const u = ((y + n - 1) % n) * n, w = ((y + 1) % n) * n; for (let x = 0; x < n; x++) { const a = (H[y * n + ((x + n - 1) % n)] - H[y * n + ((x + 1) % n)]) * kx, b = (H[u + x] - H[w + x]) * ky, l = 1 / Math.sqrt(1 + a * a + b * b), i = y * n + x; X[i] = 128 + 127 * a * l; Y[i] = 128 + 127 * b * l; } }
        for (;;) { keep(out.normal, q.pack ? bc5(X, Y, n) : two(X, Y, n), n); keep(out.sheen, q.pack ? bc5(H, R, n) : two(H, R, n), n); if (n === 1) break; X = half1(X, n); Y = half1(Y, n); H = half1(H, n); R = half1(R, n); n >>= 1; }
        out.ms += performance.now() - t0;
      }
      postMessage(out, give);
    } catch (e) { postMessage({ id: q.id, bad: String(e?.stack || e) }); }
  };
}
const crew = [], jobs = new Map(); let jobId = 0;
const ask = (q, k) => new Promise((ok) => { crew[k] ||= (() => { const w = new Worker(URL.createObjectURL(new Blob([`(${work})()`], { type: "text/javascript" }))); w.onmessage = ({ data }) => { jobs.get(data.id)?.(data); jobs.delete(data.id); }; return w; })(); jobs.set(++jobId, ok); crew[k].postMessage({ ...q, id: jobId }); });

// ---- the finishes ----
const caps = { pack: false, big: 0, room: 0, small: false }, live = new Map(), queue = [], base = new URL("./finish/", import.meta.url).href;
export const finishStats = () => ({ ...caps, sets: [...live.values()].map((s) => [s.name, s.level, Math.round(s.bytes / 1048576), s.dead ? "dead" : s.busy ? "busy" : ""]), mb: Math.round([...live.values()].reduce((a, s) => a + s.bytes, 0) / 1048576), waiting: queue.length, decals: Math.round(sheet?.mb || 0), ms: caps.ms });
// what this device can take: 4K where the card reads BC7 and has room, else 2K, and on a phone the small ones
let card = null;
export function finishInit(renderer, small) {
  card = renderer;
  const x = renderer.extensions, most = renderer.capabilities.maxTextureSize, mem = navigator.deviceMemory || 8;
  caps.pack = !!(x.has("EXT_texture_compression_bptc") && x.has("EXT_texture_compression_rgtc")); caps.small = small;
  const line = navigator.connection || {}; caps.big = small || line.saveData || /2g/.test(line.effectiveType || "") || !caps.pack || typeof OffscreenCanvas === "undefined" ? 0 : most >= 4096 && mem >= 8 ? 4096 : 2048; caps.room = (mem >= 8 ? 480 : 260) * 1048576; caps.dead = typeof OffscreenCanvas === "undefined"; caps.sharp = Math.min(4, renderer.capabilities.getMaxAnisotropy());
}
const setOf = (name) => { let s = live.get(name); if (!s) { const i = SETS[name]; live.set(name, s = { name, ...i, uses: [], level: 0, want: 0, busy: false, seen: 0, bytes: 0, tex: null }); } return s; };
const packed = (levels, format, plain, srgb) => {
  const t = caps.pack ? new THREE.CompressedTexture(levels, levels[0].width, levels[0].height, format) : new THREE.DataTexture(levels[0].data, levels[0].width, levels[0].height);
  if (!caps.pack) { t.mipmaps = levels; } t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = caps.sharp; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
};
const pull = (s, level) => { if (caps.dead || s.dead || s.busy || s.level >= level) return; s.busy = true; s.want = level; queue.push(s); next(); };
// up to three at work at once; the small pictures go first, then the large ones of what is nearest. Who has walked on is let off.
const hands = Math.max(1, Math.min(3, ((navigator.hardwareConcurrency || 4) >> 1) - 1)), idle = Array.from({ length: hands }, (_, i) => i); let laid = Promise.resolve();
const frame = (f) => (laid = laid.then(() => new Promise((ok) => requestAnimationFrame(() => { f(); ok(); }))));   // one thing a frame, so the picture never stutters
async function next() {
  if (!idle.length || !queue.length) return; const now = performance.now();
  for (let i = queue.length; i--;) if (queue[i].want > 1 && now - queue[i].seen > 5000) { queue[i].busy = false; queue.splice(i, 1); } if (!queue.length) return;
  queue.sort((a, b) => a.want - b.want || a.dist - b.dist); const s = queue.shift(), k = idle.pop(), big = s.want > 1, f = (q) => `${base}${s.name}-${q}.webp?v=${s.v || V}`;
  const r = await ask({ colour: f(big ? "c" : "s"), size: big && caps.big < 4096 ? caps.big : 0, relief: f(big ? "r" : "t"), deep: s.d / 1000, m: s.m, pack: caps.pack }, k); idle.push(k); next();
  if (!r.bad) {
    caps.ms = Math.round(r.ms); const old = s.tex, tex = { colour: packed(r.colour, THREE.RGBA_BPTC_Format, 0, true), normal: packed(r.normal, THREE.RED_GREEN_RGTC2_Format), sheen: packed(r.sheen, THREE.RED_GREEN_RGTC2_Format) };
    for (const t of Object.values(tex)) await frame(() => card.initTexture(t));
    await frame(() => { s.bytes = [...r.colour, ...r.normal, ...r.sheen].reduce((a, l) => a + l.data.byteLength, 0); s.tex = tex; s.level = s.want; for (const u of s.uses) u(s, tex); if (old) for (const t of Object.values(old)) setTimeout(() => t.dispose(), 90); }); trim();
  } else { s.dead = true; console.warn("finish", s.name, r.bad); }
  s.busy = false; next();
}
// when the room set aside is full, what was seen longest ago goes back to its small picture
function trim() { let sum = [...live.values()].reduce((a, s) => a + s.bytes, 0); const old = [...live.values()].filter((s) => s.level > 1 && performance.now() - s.seen > 4000).sort((a, b) => a.seen - b.seen); for (const s of old) { if (sum <= caps.room) return; sum -= s.bytes; s.level = 0; s.bytes = 0; pull(s, 1); } }

// where the points of a shape are, in blocks of 2 m: one shape may hold every piece of oak on a floor
const cells = new WeakMap();
const cellsOf = (g) => { let c = cells.get(g); if (c === undefined) { const p = g.attributes.position; c = null; if (p.count > 400 && !g.isInstancedBufferGeometry) { const m = new Set(), step = Math.max(1, Math.floor(p.count / 24000)); for (let i = 0; i < p.count; i += step) m.add(((Math.floor(p.getX(i) / 2) + 512) * 1024 + Math.floor(p.getY(i) / 2) + 512) * 1024 + Math.floor(p.getZ(i) / 2) + 512); c = new Float32Array(m.size * 3); let k = 0; for (const v of m) { c[k++] = (Math.floor(v / 1048576) - 512) * 2 + 1; c[k++] = ((Math.floor(v / 1024) % 1024) - 512) * 2 + 1; c[k++] = ((v % 1024) - 512) * 2 + 1; } } cells.set(g, c); } return c; };
// near: calls `go` once when the visitor comes within `far` metres of what is made of m
export function near(m, go, far) { watch(m, [{ go }], { far }); }
// looks, now and then, how near the visitor is to what is made of a finish, and sends for it in time
const box = new THREE.Box3(), at = new THREE.Vector3(), inv = new THREE.Matrix4();
function watch(m, sets, { near = 7, far = 34 } = {}) {
  const was = m.onBeforeRender, ticks = new WeakMap();
  m.onBeforeRender = function (r, scene, camera, geometry, object, group) {
    was.call(this, r, scene, camera, geometry, object, group); const t = (ticks.get(object) ?? Math.floor(Math.random() * 20)) + 1; ticks.set(object, t); if (t % 20 || !camera.isPerspectiveCamera) return;
    if (object.isInstancedMesh) { if (!object.boundingBox) object.computeBoundingBox(); box.copy(object.boundingBox); } else { if (!geometry.boundingBox) geometry.computeBoundingBox(); box.copy(geometry.boundingBox); }
    at.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv.copy(object.matrixWorld).invert()); let d = box.distanceToPoint(at); if (d > far) return;
    const c = object.isInstancedMesh ? null : cellsOf(geometry); if (c) { let q = 1e9; for (let i = 0; i < c.length; i += 3) q = Math.min(q, (c[i] - at.x) ** 2 + (c[i + 1] - at.y) ** 2 + (c[i + 2] - at.z) ** 2); d = Math.max(0, Math.sqrt(q) - 1.4); if (d > far) return; }
    for (const s of sets) { if (s.go) { s.go(); continue; } if (s.dead) continue; pull(s, 1); s.dist = d; if (d < near) { s.seen = performance.now(); if (caps.big && s.level === 1) pull(s, 2); } }
  };
}
const ONE = [1, 1, 1], means = new Map();
const meanOf = (t) => { if (!t?.image) return ONE; if (!means.has(t)) { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(t.image, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data, o = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const v = d[i + k] / 255; o[k] += (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) / 1024; } means.set(t, o); } return means.get(t); };
const same = (t, repeat) => { const c = t.clone(); c.repeat.set(...repeat); c.version = 1; return c; };   // the same picture on the card, laid at another size

// fine: gives a material a finish by the uv it has. per: metres one step of its uv covers; own: the finish's colour is the true
// one (else the material keeps its average colour, as read off the designer's schedule); relief: how strongly it stands out;
// height: the material looks into the relief along the line of sight (relief() in fx.js) and wants its height too
export function fine(m, name, { per = 1, own = false, relief = 1, height = false, near, far } = {}) {
  const s = setOf(name), rep = [per / s.m[0], per / s.m[1]], mean = meanOf(m.map), rough = m.roughness, tone = m.color.clone(); let mine = [];
  const shone = m.emissiveMap && m.emissiveMap === m.map; m.map ||= WHITE; if (!height) m.bumpMap = null; m.normalMap = LEVEL; m.normalScale = new THREE.Vector2(relief, relief); m.roughnessMap = EVEN;
  s.uses.push((_, t) => {
    const old = mine; m.map = same(t.colour, rep); m.normalMap = same(t.normal, rep); m.roughnessMap = same(t.sheen, rep); m.roughness = rough / s.r; mine = [m.map, m.normalMap, m.roughnessMap]; if (shone) m.emissiveMap = m.map;
    if (height) { m.bumpMap = m.roughnessMap; if (m.userData.deep) m.userData.deep.value = s.d / 1000 / s.m[0]; }
    if (own) m.color.set("#ffffff"); else { const c = tone.toArray(); m.color.setRGB(...[0, 1, 2].map((k) => (c[k] * mean[k]) / s.mean[k])); }
    setTimeout(() => old.forEach((q) => q.dispose()), 80);
  });
  watch(m, [s], { near, far }); if (s.tex) s.uses.at(-1)(s, s.tex); return m;
}
// the sheet the decals stand on (decal.js): clear until it is here
let sheet = null;
export function decalSheet() {
  if (sheet) return sheet; const clear = new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1); clear.colorSpace = THREE.SRGBColorSpace; clear.needsUpdate = true; const all = []; let asked = false;
  return (sheet = { colour: clear, relief: LEVEL, wear: (m) => all.push(m), async load() {
    if (asked || caps.dead) return; asked = true; const f = (k) => `${base}decals-${k}.webp?v=${V}f`, big = !!caps.big, r = await ask({ colour: f(big ? "c" : "cs"), alpha: f(big ? "a" : "as"), size: big ? caps.big : 1024, ways: f("n"), pack: caps.pack }, 0); if (r.bad) return console.warn("decals", r.bad);
    const c = packed(r.colour, THREE.RGBA_BPTC_Format, 0, true), n = packed(r.normal, THREE.RED_GREEN_RGTC2_Format); sheet.mb = [...r.colour, ...r.normal].reduce((a, l) => a + l.data.byteLength, 0) / 1048576; await frame(() => card.initTexture(c)); await frame(() => card.initTexture(n)); await frame(() => { sheet.colour = c; sheet.relief = n; for (const m of all) { if (m.emissiveMap) m.emissiveMap = c; m.map = c; m.normalMap = n; } });
  } });
}
// boxed: a finish on something that has no picture and no uv of its own: it is laid on from whichever way a face looks, at true size
// long: for boxes of timber: the grain runs along each one, and no two show the same piece of it
export function boxed(m, name, { relief = 1, tint = 1, near, far, long = false } = {}) {
  const s = setOf(name), u = { bMap: { value: WHITE }, bNor: { value: LEVEL }, bSize: { value: new THREE.Vector4(1 / s.m[0], 1 / s.m[1], relief, 0) }, bMean: { value: new THREE.Vector3(1, 1, 1) } };
  const was = m.onBeforeCompile, key = Object.hasOwn(m, "customProgramCacheKey") ? m.customProgramCacheKey : () => was.toString().length + was.toString().slice(0, 60);
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r); Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBx, vBn; varying vec3 vBl;").replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 b = vec4( transformed, 1.0 ); vec3 n = objectNormal;\n#ifdef USE_INSTANCING\nb = instanceMatrix * b; n = mat3( instanceMatrix ) * n;\n#endif\nvBx = b.xyz; vBn = n; vBl = vec3( 0.0 );\n#if defined( USE_INSTANCING ) && defined( BLONG )\nfloat hy = length( instanceMatrix[ 1 ].xyz ); vBl = vec3( step( hy, max( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 2 ].xyz ) ) ), fract( instanceMatrix[ 3 ].xz * 7.13 + instanceMatrix[ 3 ].y * 3.7 ) );\n#endif\n}");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vBx, vBn; varying vec3 vBl; uniform sampler2D bMap, bNor; uniform vec4 bSize; uniform vec3 bMean; vec2 bQ, bDx, bDy; float bNear; vec3 bA; uniform mat4 modelViewMatrix;")
      .replace("#include <map_fragment>", `#include <map_fragment>
bA = abs( vBn ); bA = bA.y >= max( bA.x, bA.z ) ? vec3( 0.0, 1.0, 0.0 ) : bA.x > bA.z ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 0.0, 1.0 ); bQ = ( bA.y * vBx.xz + bA.x * vBx.zy + bA.z * vBx.xy ); bQ = mix( bQ, bQ.yx, step( 0.5, vBl.x ) ) * bSize.xy + vBl.yz;
bNear = 1.0 - smoothstep( 22.0, 30.0, length( vViewPosition ) ); bDx = dFdx( bQ ); bDy = dFdy( bQ );   // past 30 m the grain is finer than a dot: nothing is read
if ( bNear > 0.0 ) diffuseColor.rgb *= mix( vec3( 1.0 ), textureGrad( bMap, bQ, bDx, bDy ).rgb * bMean, ${tint.toFixed(2)} * bNear );${long ? "\ndiffuseColor.rgb *= 0.74 + 0.42 * fract( dot( vBl.yz, vec2( 17.3, 9.1 ) ) );" : ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
if ( bNear > 0.0 ) { vec2 b = ( textureGrad( bNor, bQ, bDx, bDy ).xy * 2.0 - 1.0 ) * bSize.z * bNear; mat3 M = mat3( modelViewMatrix ); normal = normalize( normal + M * ( b.x * vec3( bA.y + bA.z, 0.0, bA.x ) + b.y * vec3( 0.0, bA.x + bA.z, bA.y ) ) ); }`);
  };
  if (long) (m.defines ||= {}).BLONG = ""; m.customProgramCacheKey = () => key.call(m) + "boxed" + tint; watch(m, [s], { near, far });
  s.uses.push((_, t) => { u.bMap.value = t.colour; u.bNor.value = t.normal; u.bMean.value.set(1 / s.mean[0], 1 / s.mean[1], 1 / s.mean[2]); }); if (s.tex) s.uses.at(-1)(s, s.tex);
  return m;
}
// floors: several finishes on one plate. maps: a { value: picture } for each, sizes: its metres; gives { value: all their reliefs in one stack }
const stacks = new Map();
export function stack(m, names, maps, sizes, { near = 5, far = 30 } = {}) {
  const sets = names.map(setOf), id = names.join(); watch(m, sets, { near, far });
  sets.forEach((s, i) => { s.uses.push((_, t) => { maps[i].value = t.colour; sizes[i].value.set(...s.m); }); if (s.tex) s.uses.at(-1)(s, s.tex); });
  if (stacks.has(id)) return stacks.get(id);
  const nor = { value: null }; stacks.set(id, nor); { const t = new THREE.DataArrayTexture(new Uint8Array(names.length * 4).fill(128), 1, 1, names.length); t.needsUpdate = true; nor.value = t; }
  const build = () => {
    const all = sets.map((s) => s.tex?.normal), w = all[0]?.image.width; if (!all.every((q) => q && q.image.width === w) || nor.value.image.width === w) return;
    const lay = (levels) => { const each = levels[0].byteLength, d = new Uint8Array(each * levels.length); levels.forEach((q, j) => d.set(q, j * each)); return d; };
    const a = caps.pack ? new THREE.CompressedArrayTexture(all[0].mipmaps.map((l, k) => ({ data: lay(all.map((q) => q.mipmaps[k].data)), width: l.width, height: l.height })), w, w, all.length, THREE.RED_GREEN_RGTC2_Format) : new THREE.DataArrayTexture(lay(all.map((q) => q.mipmaps[0].data)), w, w, all.length);
    a.generateMipmaps = !caps.pack; a.minFilter = THREE.LinearMipmapLinearFilter; a.magFilter = THREE.LinearFilter; a.wrapS = a.wrapT = THREE.RepeatWrapping; a.anisotropy = caps.sharp; a.needsUpdate = true; const old = nor.value; nor.value = a; setTimeout(() => old.dispose(), 80);
  };
  for (const s of sets) s.uses.push(build); build(); return nor;
}
