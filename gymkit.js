// The machines of the gym as real models: made by horrd (horrd.com), given to the public domain (CC0 1.0), lightened and
// repacked by jabali-test/gym-tools. The cross trainers, the bars, the plate stands and the small shelf are this project's own,
// built from the same parts. Two files: gym-a for a computer, gym-b, lighter, for a phone; fetched when a visitor comes near.
import * as THREE from "./vendor/three.module.min.js";
const V = 2, at = (f) => new URL(`./media/${f}?v=${V}`, import.meta.url).href;

// a file of models: per model a list of parts, one for each material
export async function readModels(url) {
  const r = await fetch(url); if (!r.ok) throw new Error("gym " + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), h = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), o = 4 + h;
  for (const L of Object.values(H.models)) for (const g of L) { g.P = new Uint16Array(b, o + g.p, g.n * 3); g.N = new Int8Array(b, o + g.N, g.n * 3); g.T = new Uint8Array(b, o + g.t, g.n); if (g.u >= 0) g.U = new Uint16Array(b, o + g.u, g.n * 2); g.I = g.n < 65536 ? new Uint16Array(b, o + g.i, g.k) : new Uint32Array(b, o + g.i, g.k); }
  return H;
}

// one mesh for each material, with every machine where it stands: list = [name, x, y, z, turn, [sx, sy, sz], tilt]
// map: where a point of the plan lies in the picture of the room's light. All in the room's own metres, as its light asks.
export function gather(H, list, map) {
  const need = {}, M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3();
  for (const [name] of list) for (const g of H.models[name]) { const s = need[g.m] ||= { n: 0, k: 0 }; s.n += g.n; s.k += g.k; }
  for (const [m, s] of Object.entries(need)) Object.assign(s, { p: new Float32Array(s.n * 3), q: new Int8Array(s.n * 3), c: new Float32Array(s.n * 3), u: new Float32Array(s.n * 2), l: map && new Float32Array(s.n * 2), i: new Uint32Array(s.k), a: 0, b: 0 });
  for (const [name, x, y, z, rot = 0, sc = [1, 1, 1], tilt = 0] of list) {
    M.compose(A.set(x, y, z), Q.setFromEuler(E.set(tilt, rot, 0, "YXZ")), B.set(...sc)); N.getNormalMatrix(M); const e = M.elements, f = N.elements;
    for (const g of H.models[name]) {
      const s = need[g.m], { lo, hi } = g, d = lo.map((v, k) => (hi[k] - v) / 65535);
      for (let v = 0; v < g.n; v++) {
        const w = s.a + v, X = lo[0] + g.P[v * 3] * d[0], Y = lo[1] + g.P[v * 3 + 1] * d[1], Z = lo[2] + g.P[v * 3 + 2] * d[2], a = g.N[v * 3], b = g.N[v * 3 + 1], c = g.N[v * 3 + 2], t = H.pal[g.T[v]];
        const px = e[0] * X + e[4] * Y + e[8] * Z + e[12], pz = e[2] * X + e[6] * Y + e[10] * Z + e[14]; s.p[w * 3] = px; s.p[w * 3 + 1] = e[1] * X + e[5] * Y + e[9] * Z + e[13]; s.p[w * 3 + 2] = pz;
        const nx = f[0] * a + f[3] * b + f[6] * c, ny = f[1] * a + f[4] * b + f[7] * c, nz = f[2] * a + f[5] * b + f[8] * c, l = 127 / (Math.hypot(nx, ny, nz) || 1); s.q[w * 3] = nx * l; s.q[w * 3 + 1] = ny * l; s.q[w * 3 + 2] = nz * l;
        s.c[w * 3] = t[0]; s.c[w * 3 + 1] = t[1]; s.c[w * 3 + 2] = t[2];
        if (g.U) { s.u[w * 2] = lo[3] + g.U[v * 2] * d[3]; s.u[w * 2 + 1] = lo[4] + g.U[v * 2 + 1] * d[4]; } else { s.u[w * 2] = (g.T[v] + 0.5) / 64; s.u[w * 2 + 1] = 0.5; }   // a plain part finds its shine in the small table below
        if (map) { const m = map(px, pz); s.l[w * 2] = m[0]; s.l[w * 2 + 1] = m[1]; }
      }
      for (let v = 0; v < g.k; v++) s.i[s.b + v] = g.I[v] + s.a; s.a += g.n; s.b += g.k;
    }
  }
  return Object.entries(need).map(([m, s]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(s.p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(s.q, 3, true)); g.setAttribute("color", new THREE.BufferAttribute(s.c, 3)); g.setAttribute("uv", new THREE.BufferAttribute(s.u, 2)); if (map) g.setAttribute("uv1", new THREE.BufferAttribute(s.l, 2)); g.setIndex(new THREE.BufferAttribute(s.i, 1)); return [m, g]; });
}

// (metal is held to a little over half, as in the site's other rooms: a full mirror would go black after dark, when only the lamps light it)
// how each material is lit: [has a colour picture, roughness picture, relief], roughness, metalness, how much of the sky it shows
const KINDS = { walnut: [1, 1, 1, 1, 0, 0.5], saddle: [1, 1, 1, 1, 0, 0.4], belt: [1, 0, 0, 0.81, 0, 0.2], cable: [1, 1, 1, 1, 0.55, 0.9], cage: [1, 1, 0, 1, 0.55, 0.9], iron: [1, 0, 1, 0.42, 0.55, 0.9], mat: [1, 0, 1, 0.85, 0, 0.15], terry: [1, 0, 1, 0.95, 0, 0.12],
  weave: [1, 0, 1, 0.78, 0, 0.25, "amen"], canvas: [1, 0, 1, 0.88, 0, 0.2, "amen"], boucle: [1, 0, 1, 1, 0, 0.15, "amen"], oak: [1, 1, 1, 1, 0, 0.35, "amen"], screen: [1, 0, 0, 0.3, 0, 0.4] };   // the outdoor pieces (outkit.js), and a laptop's picture
// the materials, by std(), the maker of a surface lit by the room's own light
export async function dressModels(H, std, small, names) {
  const L = new THREE.TextureLoader(), get = async (f, colour) => { const t = await L.loadAsync(at(`${KINDS[f.split("-")[0]][6] || "gym"}-${f}${small ? "-s" : ""}.webp`)); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = small ? 2 : 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const T = new Uint8Array(64 * 4); H.pal.forEach(([, , , M, R], i) => T.set([0, R * 255, M * 150, 255], i * 4)); const shine = new THREE.DataTexture(T, 64, 1); shine.needsUpdate = true;
  const out = { plain: std({ vertexColors: true, roughnessMap: shine, metalnessMap: shine, roughness: 1, metalness: 1, envMapIntensity: 0.9 }) };
  await Promise.all(names.filter((n) => KINDS[n]).map(async (n) => { const [c, r, b, R, M, e] = KINDS[n], [map, mr, nm] = await Promise.all([c && get(n + "-col", true), r && get(n + "-mr"), b && !small && get(n + "-n")]); out[n] = std({ vertexColors: true, map, roughness: R, metalness: M, envMapIntensity: e, ...(mr ? { roughnessMap: mr, metalnessMap: mr } : {}), ...(nm ? { normalMap: nm } : {}), ...(n === "screen" ? { emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.55 } : {}) }); }));
  return out;
}
export const outFile = (light) => at(light ? "amen-b.bin" : "amen-a.bin");
export const gymFile = (small) => at(small ? "gym-b.bin" : "gym-a.bin");
