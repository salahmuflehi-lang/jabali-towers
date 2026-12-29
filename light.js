// Jabali Towers: the light inside a home. Two things the plain lamps of the model cannot do by themselves:
//  - daylight that is strong by the glass and fades into the depth of a room, worked out once for each floor from its plan;
//  - the soft shade that gathers in corners, under furniture and where a wall meets the ceiling, worked out every frame
//    from how far away each point of the picture is.
// Both are this site's own estimate of how the rooms would be lit. Neither is a lighting calculation by the designer.
import * as THREE from "./vendor/three.module.min.js";
import { WET, WET_GLSL } from "./water.js?v=1";

const inPoly = (poly, x, z) => {
  let k = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; }
  return k;
};

// How much daylight reaches each spot of a floor: 1 in the open air, falling to `least` in a room with no window.
// From every spot it looks round in a circle for glass it can see past the walls, and counts near glass for more than
// far glass; then light is let spread a little way round corners and through doorways, as it does off pale walls.
export const daylightField = (...a) => { const g = daylightSteps(...a); let r; while (!(r = g.next()).done); return r.value; };
export function* daylightSteps(L, w, d, pad, least = 0.5) {   // the same, in small steps
  const C = 0.1, K = 2;   // walls are drawn 10 cm fine, the light is worked out every 20 cm
  const x0 = -w / 2 - pad, z0 = -d / 2 - pad, nx = Math.ceil((w + 2 * pad) / C / K) * K, nz = Math.ceil((d + 2 * pad) / C / K) * K;
  const wall = new Uint8Array(nx * nz), room = new Uint8Array(nx * nz);
  for (const [a, b, c, e] of L.walls) {
    const i0 = Math.max(0, Math.floor((a - x0) / C)), i1 = Math.min(nx - 1, Math.ceil((c - x0) / C) - 1), j0 = Math.max(0, Math.floor((b - z0) / C)), j1 = Math.min(nz - 1, Math.ceil((e - z0) / C) - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) wall[j * nx + i] = 1;
  }
  for (let j = 0; j < nz; j++) { if (j % 60 === 59) yield; for (let i = 0; i < nx; i++) room[j * nx + i] = inPoly(L.glass, x0 + (i + 0.5) * C, z0 + (j + 0.5) * C) ? 1 : 0; }

  const mx = nx / K, mz = nz / K, n = mx * mz, kind = new Uint8Array(n), F = new Float32Array(n);   // kind: 0 open air, 1 room, 2 wall
  const N = 32, dirs = [...Array(N)].map((_, k) => [Math.cos(((k + 0.5) / N) * 2 * Math.PI), Math.sin(((k + 0.5) / N) * 2 * Math.PI)]);
  for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) {
    if (!i && j % 8 === 7) yield;
    const c = j * mx + i;
    let walls = 0, rooms = 0, ox = -1, oz = -1;
    for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) {
      const fi = i * K + a, fj = j * K + b, f = fj * nx + fi;
      if (wall[f]) walls++; else if (ox < 0) { ox = fi + 0.5; oz = fj + 0.5; }
      if (room[f]) rooms++;
    }
    if (rooms < 2) { kind[c] = 0; F[c] = 1; continue; }
    if (walls >= 3) { kind[c] = 2; continue; }
    kind[c] = 1;
    let sum = 0;
    for (const [dx, dz] of dirs) {
      let x = ox, z = oz;
      for (let s = 1; s <= 110; s++) {
        x += dx; z += dz;
        const fi = x | 0, fj = z | 0;
        if (fi < 0 || fj < 0 || fi >= nx || fj >= nz) { sum += 1 / (1 + (s * C / 2.8) ** 2); break; }
        const f = fj * nx + fi;
        if (wall[f]) break;
        if (!room[f]) { sum += 1 / (1 + (s * C / 2.8) ** 2); break; }
      }
    }
    F[c] = Math.min(1, Math.pow((sum / N) * 2.2, 0.45));
  }
  // light off the walls and floor: each spot is at least a little less bright than the spots beside it
  const B = Float32Array.from(F);
  for (let pass = 0; pass < 16; pass++) for (let jj = 1; jj < mz - 1; jj++) for (let ii = 1; ii < mx - 1; ii++) {   // swept one way, then the other
    const i = pass % 2 ? mx - 1 - ii : ii, j = pass % 2 ? mz - 1 - jj : jj, c = j * mx + i;
    if (kind[c] !== 1) continue;
    let s = 0, m = 0;
    for (const o of [c - 1, c + 1, c - mx, c + mx]) if (kind[o] !== 2) { s += B[o]; m++; }
    if (m) B[c] = Math.max(F[c], (s / m) * 0.955);
  }
  yield;
  // a wall takes the light of the room beside it, so its faces are not darkened by the wall's own thickness
  for (let pass = 0; pass < 3; pass++) {
    const prev = Float32Array.from(B), done = Uint8Array.from(kind);
    for (let j = 1; j < mz - 1; j++) for (let i = 1; i < mx - 1; i++) {
      const c = j * mx + i;
      if (kind[c] !== 2) continue;
      let best = -1;
      for (const o of [c - 1, c + 1, c - mx, c + mx]) if (done[o] !== 2) best = Math.max(best, prev[o]);
      if (best >= 0) { B[c] = best; kind[c] = 3; }
    }
  }
  const data = new Uint8Array(n);
  for (let c = 0; c < n; c++) data[c] = Math.round(255 * (kind[c] === 0 ? 1 : least + (1 - least) * B[c]));
  const map = new THREE.DataTexture(data, mx, mz, THREE.RedFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  // can one spot be seen from another, past the walls? (metres on the plan)
  const sees = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), steps = Math.ceil(len / (C * 0.9));
    for (let s = 1; s < steps; s++) {
      const fi = Math.floor((ax + ((bx - ax) * s) / steps - x0) / C), fj = Math.floor((az + ((bz - az) * s) / steps - z0) / C);
      if (fi >= 0 && fj >= 0 && fi < nx && fj < nz && wall[fj * nx + fi]) return false;
    }
    return true;
  };
  return { map, box: new THREE.Vector4(x0, z0, 1 / (nx * C), 1 / (nz * C)), sees };
}

// A material that takes its share of daylight from the floor's field. `place` is where the tower stands
// (x, z, cos and sin of its turn) and `amount` how far the field counts: 0 in the open model, 1 inside by day.
export function daylit(m, field, place, amount) {
  const basic = !!m.isMeshBasicMaterial;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { jDay: { value: field.map }, jBox: { value: field.box }, jPlace: { value: place }, jK: amount });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 jW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 jw = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\njw = instanceMatrix * jw;\n#endif\njW = ( modelMatrix * jw ).xyz; }");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 jW; uniform sampler2D jDay; uniform vec4 jBox; uniform vec4 jPlace; uniform float jK;\nfloat jDaylight( vec2 at ) { vec2 q = at - jPlace.xy; q = vec2( q.x * jPlace.z - q.y * jPlace.w, q.x * jPlace.w + q.y * jPlace.z ); return mix( 1.0, texture2D( jDay, ( q - jBox.xy ) * jBox.zw ).r, jK ); }");
    sh.fragmentShader = basic
      ? sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= jDaylight( jW.xz );")
      : sh.fragmentShader.replace("#include <lights_fragment_begin>", "#include <lights_fragment_begin>\nirradiance *= jDaylight( jW.xz + inverseTransformDirection( normal, viewMatrix ).xz * 0.14 );");
  };
  m.customProgramCacheKey = () => "jday" + (basic ? 1 : 0);
  return m;
}

// The shade in corners. The model is drawn once more, plainly, to find how far away each point is; from that the
// picture is darkened where surfaces close in on each other. If a device cannot keep up, it switches itself off.
export function cornerShade(renderer, small) {
  const scale = small ? 0.5 : 0.62, N = small ? 10 : 16;
  const depth = new THREE.DepthTexture(4, 4);
  const seen = new THREE.WebGLRenderTarget(4, 4, { depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const soft = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const a = new THREE.WebGLRenderTarget(4, 4, soft), b = new THREE.WebGLRenderTarget(4, 4, soft);
  const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  sheet.frustumCulled = false; stage.add(sheet);
  const px = new THREE.Vector2(), flat = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }" };
  const shadeM = new THREE.ShaderMaterial({ ...flat,
    uniforms: { tDepth: { value: depth }, proj: { value: new THREE.Matrix4() }, projInv: { value: new THREE.Matrix4() }, px: { value: px }, radius: { value: 0.3 }, strength: { value: 0.3 }, fade: { value: new THREE.Vector2(14, 30) }, wide: { value: new THREE.Vector2(0, 0.003) }, most: { value: 1 } }   /* wide: how much further it reaches with each metre away, and how much is forgiven */,
    fragmentShader: `
      #define N ${N}
      uniform sampler2D tDepth; uniform mat4 proj, projInv; uniform vec2 px; uniform float radius, strength, most; uniform vec2 fade, wide;
      varying vec2 vUv;
      vec3 at( vec2 uv ) { vec4 c = projInv * vec4( uv * 2.0 - 1.0, texture2D( tDepth, uv ).x * 2.0 - 1.0, 1.0 ); return c.xyz / c.w; }
      void main() {
        if ( texture2D( tDepth, vUv ).x > 0.99995 ) { gl_FragColor = vec4( 1.0 ); return; }
        vec3 p = at( vUv ), l = at( vUv - vec2( px.x, 0.0 ) ), r = at( vUv + vec2( px.x, 0.0 ) ), dn = at( vUv - vec2( 0.0, px.y ) ), up = at( vUv + vec2( 0.0, px.y ) );
        vec3 dx = abs( l.z - p.z ) < abs( r.z - p.z ) ? p - l : r - p, dy = abs( dn.z - p.z ) < abs( up.z - p.z ) ? p - dn : up - p;
        vec3 n = normalize( cross( dx, dy ) );
        float far = - p.z, R = radius * ( 1.0 + far * wide.x );
        vec2 reach = min( vec2( proj[ 0 ][ 0 ], proj[ 1 ][ 1 ] ) * 0.5 * R / far, vec2( 0.16 ) );
        float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853, r2 = R * R, sum = 0.0, bias = 0.012 + wide.y * far;
        for ( int i = 0; i < N; i ++ ) {
          float k = ( float( i ) + 0.5 ) / float( N ), ang = turn + k * 17.6;
          vec3 v = at( vUv + vec2( cos( ang ), sin( ang ) ) * reach * k ) - p;
          float vv = dot( v, v ), f = max( r2 - vv, 0.0 );
          sum += f * f * f * max( ( dot( v, n ) - bias ) / ( vv + 0.0006 ), 0.0 );
        }
        float shut = sum * strength * 5.0 * R / ( r2 * r2 * r2 * float( N ) ), ao = most < 1.0 ? 1.0 - most * ( 1.0 - exp( - shut / most ) ) : max( 0.0, 1.0 - shut );   // most: the darkest a corner may get
        gl_FragColor = vec4( mix( 1.0, mix( ao, 1.0, smoothstep( fade.x, fade.y, far ) ), smoothstep( 0.3, 0.9, far ) ), 0.0, 0.0, 1.0 );   // nothing right in front of the eye, where a wall fills the view
      }` });
  const blurM = new THREE.ShaderMaterial({ ...flat,
    uniforms: { tAo: { value: null }, tDepth: { value: depth }, dir: { value: new THREE.Vector2() }, zk: { value: new THREE.Vector2() } },
    fragmentShader: `
      uniform sampler2D tAo, tDepth; uniform vec2 dir, zk;
      varying vec2 vUv;
      float lin( vec2 uv ) { return zk.x / ( texture2D( tDepth, uv ).x * 2.0 - 1.0 + zk.y ); }
      void main() {
        float z = lin( vUv ), sum = texture2D( tAo, vUv ).r * 0.3, all = 0.3;
        for ( int i = 1; i <= 3; i ++ ) {
          float g = i == 1 ? 0.24 : i == 2 ? 0.13 : 0.05;
          for ( int s = -1; s <= 1; s += 2 ) {
            vec2 uv = vUv + dir * float( i * s ) * 1.3;
            float w = g * max( 0.0, 1.0 - abs( lin( uv ) - z ) / ( 0.05 * z + 0.03 ) );
            sum += texture2D( tAo, uv ).r * w; all += w;
          }
        }
        gl_FragColor = vec4( sum / all, 0.0, 0.0, 1.0 );
      }` });
  // laid over the finished picture: it multiplies what is there, towards a warm dark and never to black
  const mixM = new THREE.ShaderMaterial({ ...flat, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { tAo: { value: a.texture }, k: { value: 1 } },
    fragmentShader: "uniform sampler2D tAo; uniform float k; varying vec2 vUv; void main() { float s = mix( 1.0, texture2D( tAo, vUv ).r, k ); gl_FragColor = vec4( mix( vec3( 0.3, 0.23, 0.19 ), vec3( 1.0 ), s ), 1.0 ); }" });

  let off = false, slow = 0, fresh = false, ready = false;   // fresh: the view is known; ready: its shade is worked out
  const hidden = [];
  function resize(w, h, ratio) {
    const rw = Math.max(4, Math.round(w * ratio * scale)), rh = Math.max(4, Math.round(h * ratio * scale));
    seen.setSize(rw, rh); a.setSize(rw, rh); b.setSize(rw, rh);
    px.set(1 / rw, 1 / rh); fresh = ready = false;
  }
  // from the found distances: the shade, softened both ways, laid over the picture
  function work(camera, radius, strength, f0, f1, wide, slack, most = 1) {
    const u = shadeM.uniforms; u.radius.value = radius; u.strength.value = strength; u.fade.value.set(f0, f1); u.wide.value.set(wide, slack); u.most.value = most;
    u.proj.value.copy(camera.projectionMatrix); u.projInv.value.copy(camera.projectionMatrixInverse);
    blurM.uniforms.zk.value.set(camera.projectionMatrix.elements[14], camera.projectionMatrix.elements[10]);
    sheet.material = shadeM; renderer.setRenderTarget(a); renderer.render(stage, cam);
    sheet.material = blurM;
    blurM.uniforms.tAo.value = a.texture; blurM.uniforms.dir.value.set(px.x, 0); renderer.setRenderTarget(b); renderer.render(stage, cam);
    blurM.uniforms.tAo.value = b.texture; blurM.uniforms.dir.value.set(0, px.y); renderer.setRenderTarget(a); renderer.render(stage, cam);
    renderer.setRenderTarget(null);
  }
  function lay(k) { const clear = renderer.autoClear; sheet.material = mixM; mixM.uniforms.k.value = k; renderer.autoClear = false; renderer.render(stage, cam); renderer.autoClear = clear; }

  // The towers seen from outside: shade round the podium's windows, under seats and
  // steps and where walls meet the ground. It reaches further than in a room and fades out with distance, where the towers' own shade
  // (underSlabs) carries on. A patterned panel counts as whole: its thousand holes would speckle what is behind it. It is worked out again only when the view or
  // `stamp` (what is cut, and where) has changed; a phone waits until the view rests, so that turning the towers stays smooth.
  const OUT = { reach: 1.3, strength: 0.4, wide: 0.004, most: 0.55 }, plainOf = new WeakMap(), worn = [], last = new Float64Array(33);
  const thin = (m) => { let q = plainOf.get(m); if (!q) plainOf.set(m, q = new THREE.MeshBasicMaterial({ side: m.side === THREE.BackSide ? THREE.BackSide : THREE.DoubleSide, colorWrite: false, map: m.alphaTest && !m.alphaMap ? m.map : null, alphaTest: m.alphaMap ? 0 : m.alphaTest || 0, clippingPlanes: m.clippingPlanes, clipIntersection: m.clipIntersection })); return q; };
  let offOut = false, slowOut = 0, rest = 0;
  let has = false;   // whether the found distances are those of the picture now on the screen
  function drawOut(scene, camera, k, stamp, dt) {
    has = false; if (offOut || k < 0.02) { fresh = false; rest = 0; return; }
    if (document.visibilityState === "visible" && dt < 0.2) { slowOut = dt > 1 / 18 ? slowOut + dt : Math.max(0, slowOut - dt * 2); if (slowOut > 4) { offOut = true; return; } }
    let same = fresh; const A = camera.matrixWorld.elements, B = camera.projectionMatrix.elements;
    for (let i = 0; i < 33; i++) { const v = i < 16 ? A[i] : i < 32 ? B[i - 16] : stamp; if (Math.abs(v - last[i]) > 1e-4) same = false; last[i] = v; }
    if (small && !same) { rest = 0; fresh = true; ready = false; return; }
    if (!same || !ready) {
      scene.traverseVisible((o) => {
        const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m) return;
        if (!o.userData.sheet && (!o.isMesh || o.userData.unseen || m.depthWrite === false || m.colorWrite === false || (m.transparent && m.opacity < 0.6))) {   // `sheet`: water, whose surface takes the shade, not its floor
          o.visible = false; hidden.push(o); }
        else { worn.push(o, o.material); o.material = Array.isArray(o.material) ? o.material.map(thin) : thin(m); }
      });
      const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(seen); renderer.render(scene, camera); renderer.shadowMap.autoUpdate = auto;
      for (let i = 0; i < worn.length; i += 2) worn[i].material = worn[i + 1];
      for (const o of hidden) o.visible = true;
      worn.length = hidden.length = 0;
      work(camera, OUT.reach, OUT.strength, 60, 130, OUT.wide, 0.0012, OUT.most); fresh = ready = true;
    }
    rest = small ? Math.min(1, rest + dt / 0.5) : 1;
    lay(k * rest); has = true;
  }
  // k: how strongly, 0 to 1. plane: the cut of the tower the visitor is in. dt: the time since the last picture.
  function draw(scene, camera, k, plane, dt) {
    has = false; if (off || k < 0.02) return;
    fresh = ready = false;
    if (document.visibilityState === "visible" && dt < 0.2) { slow = dt > 1 / 21 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 3) { off = true; return; } }
    // only what would hide a thing behind it is drawn: no glass, no gauze, no labels
    scene.traverseVisible((o) => {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && (!o.isMesh || o.userData.unseen || m.depthWrite === false || m.colorWrite === false)) { o.visible = false; hidden.push(o); }
    });
    const auto = renderer.shadowMap.autoUpdate, was = scene.overrideMaterial;
    plain.clippingPlanes = plane ? [plane] : null;
    renderer.shadowMap.autoUpdate = false; scene.overrideMaterial = plain;
    renderer.setRenderTarget(seen); renderer.render(scene, camera);
    scene.overrideMaterial = was; renderer.shadowMap.autoUpdate = auto;
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
    work(camera, 0.3, 0.3, 14, 30, 0, 0.003); lay(k); has = true;
  }
  return { resize, draw, drawOut, OUT, get depth() { return has ? depth : null; }, tune: shadeM.uniforms, get off() { return off; }, get offOut() { return offOut; } };
}

// ---- Glass behind a balcony ----
// Shade gathers under the slab above and, less, where the glass meets the floor; and what the glass mirrors is the balcony's own
// ceiling or floor wherever one of them is in the way of the sky. `floors` are the tower's own floor heights, `slab` the slabs'
// thickness, `out` how far a balcony stands out on average. How dark it gets is this site's own estimate.
export function underSlabs(m, floors, slab, top, out = 1.6) {
  const N = 2048, d = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const y = ((i + 0.5) / N) * top; let up = 99, down = 99;
    for (const f of floors) { if (f - slab >= y) up = Math.min(up, f - slab - y); if (f <= y) down = Math.min(down, y - f); }
    d[i * 2] = up; d[i * 2 + 1] = down;
  }
  const map = new THREE.DataTexture(d, N, 1, THREE.RGFormat, THREE.FloatType); map.needsUpdate = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { bMap: { value: map }, bTop: { value: top }, bOut: { value: out } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vHigh;").replace("#include <project_vertex>", "#include <project_vertex>\nvHigh = ( modelMatrix * vec4( transformed, 1.0 ) ).y;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vHigh; uniform sampler2D bMap; uniform float bTop, bOut;")
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
      {
        vec2 b = texture2D( bMap, vec2( vHigh / bTop, 0.5 ) ).rg;
        float shut = 1.0 - 0.58 * exp( - b.x / 0.85 ) - 0.26 * exp( - b.y / 0.45 );
        vec3 way = inverseTransformDirection( reflect( - normalize( vViewPosition ), normal ), viewMatrix );
        float climb = bOut * way.y / max( length( way.xz ), 0.05 );
        reflectedLight.indirectDiffuse *= shut;
        reflectedLight.directDiffuse *= 0.25 + 0.75 * shut;
        reflectedLight.indirectSpecular *= mix( 0.75 + 0.25 * shut, 0.42, smoothstep( -0.25, 0.25, climb - b.x ) ) * mix( 1.0, 0.62, smoothstep( -0.25, 0.25, - climb - b.y ) );
      }`);
  };
  m.customProgramCacheKey = () => "underSlabs"; return m;
}

// ---- The pool ----
// The surface: small waves crossing one another, clear when looked down through and like a mirror when looked along. The basin: seen
// through those waves, so its tiles waver, deeper water is greener, and where the sun falls lines of light move over the floor.
// `time` is in seconds; it stands still for visitors who asked for less motion. The movement is an artist's impression.
const WAVES = `
  uniform float wT; varying vec3 vWet;
  vec2 wSlope( vec2 p ) {
    vec2 s = vec2( 0.0 ); float a = 1.0;
    for ( int i = 0; i < 5; i ++ ) { float t = float( i ) * 2.4 + 0.6, f = 2.1 * pow( 1.62, float( i ) ); vec2 d = vec2( cos( t ), sin( t ) ); s += d * a * cos( dot( p, d ) * f + wT * ( 0.9 + 0.42 * float( i ) ) + sin( dot( p, d.yx ) * f * 0.37 + wT * 0.4 ) * 1.3 ); a *= 0.8; }
    return s;
  }
  vec2 wDot( vec2 c ) { vec2 h = fract( sin( vec2( dot( c, vec2( 127.1, 311.7 ) ), dot( c, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 ); return 0.5 + 0.38 * sin( wT * ( 0.5 + 0.5 * h.x ) + 6.2831853 * h ); }
  float wCell( vec2 p ) {
    vec2 c = floor( p ), f = fract( p ); float a = 9.0, b = 9.0;
    for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 g = vec2( float( x ), float( y ) ), v = g + wDot( c + g ) - f; float d = dot( v, v ); if ( d < a ) { b = a; a = d; } else if ( d < b ) b = d; }
    return 1.0 - smoothstep( 0.0, 0.17, sqrt( b ) - sqrt( a ) );
  }
  float wNet( vec2 p ) { vec2 q = p + 0.16 * sin( p.yx * 2.3 + wT * 0.7 ); return pow( wCell( q * 1.9 ), 2.0 ) * 0.75 + pow( wCell( q * 3.1 + 7.0 ), 2.0 ) * 0.4; }`;
const wetPlace = (sh, time) => {
  sh.uniforms.wT = time; Object.assign(sh.uniforms, WET);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWet;").replace("#include <project_vertex>", "#include <project_vertex>\nvWet = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + WAVES + WET_GLSL);
};
// flow: {map, box}: which way the water runs at each place, and how fast (red, green; 0.5 stands still), and how near the edge it
// spills over (blue). wet: the mirror picture of what stands over the water (fx.js), if there is one.
export function waterTop(m, time, flow, wet) {
  m.onBeforeCompile = (sh) => {
    wetPlace(sh, time); Object.assign(sh.uniforms, wet, { wFlow: { value: flow.map }, wBox: { value: flow.box } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float wT;" + WET_GLSL).replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += rWave( ( modelMatrix * vec4( position, 1.0 ) ).xz ).x + 0.005 * sin( position.x * 2.3 + wT * 1.1 ) + 0.005 * sin( position.z * 1.9 - wT * 0.9 ) + 0.003 * sin( ( position.x + position.z ) * 3.7 + wT * 1.9 );");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D wFlow, mTex; uniform vec4 wBox; uniform mat4 mMat; uniform float mK;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      float wFar = distance( cameraPosition, vWet );
      vec4 wF = texture2D( wFlow, ( vWet.xz - wBox.xy ) * wBox.zw ); vec2 wV = ( wF.rg - 0.5 ) * 2.4;
      float wA = fract( wT * 0.4 ), wB = fract( wT * 0.4 + 0.5 );   // the ripples are carried along by the flow; two sets take turns, so none is ever seen to jump back
      vec2 wP = vWet.xz * 1.35, wS = mix( wSlope( wP - wV * wA * 1.6 ), wSlope( wP + 3.7 - wV * wB * 1.6 ), abs( wA * 2.0 - 1.0 ) ) * mix( 0.055, 0.014, smoothstep( 6.0, 90.0, wFar ) ) * ( 1.0 - 0.45 * wF.b );
      vec4 wRing = rWave( vWet.xz ); wS += clamp( wRing.yz, -0.9, 0.9 );   // the waves that run over it
      vec3 wBy = vWet - wBall.xyz; float wGap = length( wBy ) - wBall.w, wWide = 0.012 + 0.6 * fwidth( wGap ), wSkin = ( 0.012 / wWide ) * exp( - abs( wGap ) / wWide ); wS -= 0.5 * wSkin * wBy.xz / wBall.w;   // the water climbs a little where it meets the ball
      normal = normalize( ( viewMatrix * vec4( normalize( vec3( - wS.x, 1.0, - wS.y ) ), 0.0 ) ).xyz );
      float wGlance = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 4.0 );`)
      .replace("#include <opaque_fragment>", "diffuseColor.a = mix( diffuseColor.a, 0.86, wGlance );\n#include <opaque_fragment>")
      .replace("#include <colorspace_fragment>", `#include <colorspace_fragment>
      if ( mK > 0.0 ) {
        vec4 mP = mMat * vec4( vWet, 1.0 ); vec2 mU = mP.xy / mP.w + wS * vec2( 0.34, 0.6 ) / ( 1.0 + wFar * 0.12 );
        float mF = mK * clamp( 0.05 + 0.95 * pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 3.2 ), 0.0, 0.92 );
        gl_FragColor = vec4( mix( gl_FragColor.rgb, texture2D( mTex, clamp( mU, 0.002, 0.998 ) ).rgb, clamp( mF / max( gl_FragColor.a, mF ), 0.0, 1.0 ) ), max( gl_FragColor.a, mF ) );
      }
      gl_FragColor.rgb += 0.10 * wF.b * smoothstep( 0.35, 1.0, wS.x * 12.0 + 0.5 );
      gl_FragColor.rgb *= 1.0 - 0.35 * wSkin - 0.22 * ( 1.0 - smoothstep( 0.0, 0.22, wGap ) );
      if ( length( wRing.yz ) > 0.24 ) { float wSteep = smoothstep( 0.24, 0.75, length( wRing.yz ) ) * smoothstep( 0.35, 0.8, wDot( floor( vWet.xz * 70.0 ) ).x * 0.6 + wDot( floor( vWet.xz * 31.0 ) ).y * 0.5 ); gl_FragColor = mix( gl_FragColor, vec4( gl_FragColor.rgb * 1.25 + 0.12, 1.0 ), 0.5 * wSteep ); }   // a steep wave breaks white`);
  };
  m.customProgramCacheKey = () => "wetTop"; return m;
}
export function waterBed(m, time, level) {
  m.onBeforeCompile = (sh) => {
    wetPlace(sh, time); sh.uniforms.wY = { value: level };
    // Water bends light: seen from the side a basin looks far shallower than it is. Each point under water is drawn where the eye sees it,
    // straight above its real place, at a depth of cos / sqrt( 1.333^2 - sin^2 ) of the real one for the angle looked along.
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float wY;").replace("#include <project_vertex>", `
      vec3 wReal = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; float wSink = max( 0.0, wY - wReal.y ), wUp = cameraPosition.y - wY;
      if ( wSink > 0.0 && wUp > 0.0 && ! isOrthographic ) { float wC = ( wUp + wSink * 0.35 ) / length( vec2( distance( cameraPosition.xz, wReal.xz ), wUp + wSink * 0.35 ) ); transformed.y += wSink * ( 1.0 - wC / sqrt( 0.777 + wC * wC ) ); }
      #include <project_vertex>`).replace("vWet = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;", "vWet = wReal;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float wY;")
      .replace("#include <map_fragment>", `
      float wDeep = max( 0.0, wY - vWet.y ), wIn = step( 0.001, wDeep );
      vec4 wRing = rWave( vWet.xz ); vec2 wOff = ( wSlope( vWet.xz * 1.35 ) * 0.011 - clamp( wRing.yz, -0.9, 0.9 ) * 0.14 ) * min( 1.0, wDeep * 2.0 ); float wGather = mix( 1.0, wRing.w, min( 1.0, wDeep ) ) - 1.0;   // the light the waves gather here, over or under that of still water
      diffuseColor *= texture2D( map, vMapUv + wOff );
      diffuseColor.rgb *= exp( - vec3( 0.95, 0.16, 0.13 ) * wDeep );`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float wLace = wNet( vWet.xz + wOff * 6.0 ) * ( 1.0 - 0.8 * smoothstep( 12.0, 70.0, distance( cameraPosition, vWet ) ) );
      float wLies = abs( normalize( cross( dFdx( vWet ), dFdy( vWet ) ) ).y );   // the pool's own lamps after dark: brighter on what lies flat and shallow
      totalEmissiveRadiance *= vColor.rgb * mix( 0.45, ( 0.5 + 0.55 * exp( - 1.3 * wDeep ) ) * mix( 0.62, 1.0, wLies ) * ( 0.88 + 0.5 * wLace + 0.3 * clamp( wGather, -0.8, 2.0 ) ), wIn );`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      reflectedLight.directDiffuse *= 1.0 + wIn * ( 1.15 * wLace - 0.12 + clamp( wGather * 1.15, -0.72, 2.6 ) ) * smoothstep( 0.0, 0.25, wDeep );
      { vec3 wTo = wBall.xyz - vWet; float wAlong = dot( wTo, wSun ); reflectedLight.directDiffuse *= 1.0 - 0.72 * wIn * step( 0.0, wAlong ) * ( 1.0 - smoothstep( wBall.w * 0.72, wBall.w * 1.3, length( wTo - wSun * wAlong ) ) ); }   // the ball's shadow`);
  };
  m.customProgramCacheKey = () => "wetBed"; return m;
}
