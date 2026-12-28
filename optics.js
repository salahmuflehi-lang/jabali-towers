// Jabali Towers: the second set of effects. Rings run over the pools where something touches the water, polished floors mirror the
// room, leaves glow with the sun behind them, car paint has metal flakes under a clear coat, joints throw shade into themselves,
// and the picture is taken as a camera would take it: what lies far before or behind the point looked at is a little soft (a
// six-bladed diaphragm), and what moves is drawn along its way for as long as the shutter is open.
// Everything here is this site's own imitation, not a calculation by the designer. What costs much is off on phones.
import * as THREE from "./vendor/three.module.min.js";

const flat = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }" };
const painter = (renderer) => { const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); sheet.frustumCulled = false; stage.add(sheet);
  return (m, to) => { const c = renderer.autoClear; sheet.material = m; if (!to) renderer.autoClear = false; renderer.setRenderTarget(to); renderer.render(stage, cam); renderer.autoClear = c; }; };

// ---- Rings on the water ----
// The height of the water is kept in a picture that covers both pools, about 12 cm to a point, and every sixtieth of a second each
// point is drawn towards its neighbours: the wave equation. At the basin's walls a ring is thrown back.
// box: [x0, z0, 1 / width, 1 / depth] of the picture; basins: the outlines of the water.
export const RINGS = { rTex: { value: null }, rBox: { value: new THREE.Vector4() }, rK: { value: 0 } };
export function buildRings(renderer, { box, basins, still }) {
  const N = 384, W = 1 / box.z, D = 1 / box.w, o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, N, N); g.fillStyle = "#fff";
  for (const p of basins) { g.beginPath(); p.forEach(([x, z]) => g.lineTo(((x - box.x) / W) * N, ((z - box.y) / D) * N)); g.fill(); }
  const mask = new THREE.CanvasTexture(c); mask.flipY = false; mask.generateMipmaps = false; mask.minFilter = mask.magFilter = THREE.NearestFilter;
  const draw = painter(renderer), M = 6, drops = Array.from({ length: M }, () => new THREE.Vector4(0, 0, 1, 0));
  const step = new THREE.ShaderMaterial({ ...flat, uniforms: { t: { value: null }, mask: { value: mask }, size: { value: new THREE.Vector2(W, D) }, drop: { value: drops } },
    fragmentShader: `uniform sampler2D t, mask; uniform vec2 size; uniform vec4 drop[ ${M} ]; varying vec2 vUv;
      float near( vec2 u, float h ) { return mix( h, texture2D( t, u ).r, step( 0.5, texture2D( mask, u ).r ) ); }
      void main() {
        vec2 q = texture2D( t, vUv ).rg; float in1 = step( 0.5, texture2D( mask, vUv ).r ), e = 1.0 / ${N}.0; vec2 k = size / max( size.x, size.y ); k = 1.0 / ( k * k ); k /= max( k.x, k.y );
        float pull = k.x * ( near( vUv + vec2( e, 0.0 ), q.r ) + near( vUv - vec2( e, 0.0 ), q.r ) - 2.0 * q.r ) + k.y * ( near( vUv + vec2( 0.0, e ), q.r ) + near( vUv - vec2( 0.0, e ), q.r ) - 2.0 * q.r );
        q.g = ( q.g + 0.21 * pull ) * 0.988; q.r = ( q.r + q.g ) * 0.9985;
        for ( int i = 0; i < ${M}; i ++ ) { float l = length( ( vUv - drop[ i ].xy ) * size ) / drop[ i ].z; q.r += drop[ i ].w * ( 1.0 - 1.6 * l * l ) * exp( - 2.0 * l * l ); }
        gl_FragColor = vec4( clamp( q * in1, -0.3, 0.3 ), 0.0, 1.0 );
      }` });
  let a = null, b = null, at = 0, own = 0, on = false; const wait = [];
  RINGS.rBox.value.copy(box);
  const wet = (x, z) => 1 + basins.findIndex((p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; });
  const drop = (x, z, r = 0.22, k = 0.05) => { if (wait.length < 24) wait.push([(x - box.x) / W, (z - box.y) / D, r, k]); };
  let lx = 0, lz = 0;
  return { wet, drop, get texture() { return a?.texture; },
    // k: how near the visitor is, 0 to 1. foot: where they stand, if it is in the water
    tick(dt, k, foot) {
      RINGS.rK.value = still ? 0 : k; if (still || k <= 0) { on = false; return; }
      if (!a) { a = new THREE.WebGLRenderTarget(N, N, o); b = new THREE.WebGLRenderTarget(N, N, o); for (const t of [a, b]) { renderer.setRenderTarget(t); renderer.clear(); } renderer.setRenderTarget(null); }
      if (!on) { on = true; at = 0; }
      if ((own -= dt) < 0) { own = 0.35 + Math.random() * 0.9; for (let i = 0; i < 8; i++) { const x = box.x + Math.random() * W, z = box.y + Math.random() * D; if (wet(x, z)) { drop(x, z, 0.16 + Math.random() * 0.12, 0.012 + Math.random() * 0.02); break; } } }   // a leaf, an insect, a breath of wind
      if (foot) { const go = Math.hypot(foot[0] - lx, foot[1] - lz); if (go > 0.16) { drop(foot[0], foot[1], 0.3, Math.min(0.07, go * 0.16)); lx = foot[0]; lz = foot[1]; } }
      at = Math.min(at + dt, 3 / 60);
      while (at >= 1 / 60) { at -= 1 / 60; for (let i = 0; i < M; i++) { const d = wait.shift(); d ? drops[i].set(...d) : drops[i].set(0, 0, 1, 0); } step.uniforms.t.value = a.texture; draw(step, b); [a, b] = [b, a]; }
      renderer.setRenderTarget(null); RINGS.rTex.value = a.texture;
    } };
}
// for the water's own shaders (light.js): how the surface leans, and how the rings gather light on the floor below
export const RING_GLSL = `
  uniform sampler2D rTex; uniform vec4 rBox; uniform float rK;
  vec3 rLean( vec2 p ) {
    if ( rK <= 0.0 ) return vec3( 0.0 ); vec2 u = ( p - rBox.xy ) * rBox.zw, e = vec2( 1.0 / 384.0, 0.0 );
    float a = textureLod( rTex, u + e.xy, 0.0 ).r, b = textureLod( rTex, u - e.xy, 0.0 ).r, c = textureLod( rTex, u + e.yx, 0.0 ).r, d = textureLod( rTex, u - e.yx, 0.0 ).r, h = textureLod( rTex, u, 0.0 ).r;
    return rK * vec3( ( a - b ) * rBox.z * 192.0, ( c - d ) * rBox.w * 192.0, ( 4.0 * h - a - b - c - d ) );
  }`;

// ---- A polished floor ----
// Mirrors the room by the same picture the pools use (fx.js), laid on softly: the more so, the flatter one looks along it.
// key: a floor of its own kind; k: {value}, how strongly at this moment
export function polished(m, wet, k, most = 0.5) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() || "";
  m.onBeforeCompile = (sh, gl) => {
    was?.call(m, sh, gl); Object.assign(sh.uniforms, { pTex: wet.mTex, pMat: wet.mMat, pK: k });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFloor;").replace("#include <project_vertex>", "#include <project_vertex>\nvFloor = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFloor; uniform sampler2D pTex; uniform mat4 pMat; uniform float pK;")
      .replace("#include <colorspace_fragment>", `#include <colorspace_fragment>
      if ( pK > 0.0 ) {
        vec4 pP = pMat * vec4( vFloor, 1.0 ); vec2 pU = pP.xy / pP.w + normal.xz * 0.0, pD = vec2( 0.0022, 0.0062 ); vec3 pS = vec3( 0.0 );
        for ( int j = -2; j <= 2; j ++ ) { float f = float( j ); pS += textureLod( pTex, clamp( pU + pD * vec2( 1.0, f ), 0.002, 0.998 ), 0.0 ).rgb + textureLod( pTex, clamp( pU + pD * vec2( -1.0, f + 0.5 ), 0.002, 0.998 ), 0.0 ).rgb; }
        pS *= 0.1; float pF = pK * ( 0.05 + 0.95 * pow( 1.0 - clamp( normalize( cameraPosition - vFloor ).y, 0.0, 1.0 ), 3.4 ) ) * ${most.toFixed(2)};
        gl_FragColor.rgb = mix( gl_FragColor.rgb, max( gl_FragColor.rgb, pS ), clamp( pF, 0.0, 1.0 ) );
      }`);
  };
  m.customProgramCacheKey = () => "polished" + key; return m;
}

// ---- Leaves with the sun behind them ----
// A leaf lets part of the light through, yellower than it throws back. Shade falls on them from both sides, so a crown is bright
// only where the sun gets in.
export function translucent(m, how = 1) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() || "";
  m.onBeforeCompile = (sh, gl) => {
    was?.call(m, sh, gl);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("&& dot( geometryNormal, directLight.direction ) > 0.0", "")).replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>
      void RE_Direct_Leaf( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
        RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        float lBack = clamp( 0.25 - dot( geometryNormal, directLight.direction ), 0.0, 1.0 ), lThrough = pow( clamp( dot( geometryViewDir, - directLight.direction ), 0.0, 1.0 ), 3.0 );
        reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3( 1.25, 1.35, 0.45 ) * ${(0.318 * how).toFixed(4)} * ( 0.55 * lBack + 1.5 * lThrough );
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Leaf`);
  };
  m.customProgramCacheKey = () => "leaf" + how + key; return m;
}

// ---- Car paint ----
// Metal flakes about a millimetre and a half across, each lying a little differently, under a smooth clear coat. From farther off
// than they can be told apart only their average is drawn, or the paint would crawl.
export function flakes(from) {
  const m = new THREE.MeshPhysicalMaterial({ clippingPlanes: from.clippingPlanes, clipShadows: true, color: from.color, roughness: 0.42, metalness: 0.5, envMapIntensity: 0.85, clearcoat: 1, clearcoatRoughness: 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFlake;").replace("#include <begin_vertex>", "vFlake = position;\n#include <begin_vertex>");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vFlake; vec3 fHash( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }`)
      .replace("#include <clearcoat_normal_fragment_maps>", `#include <clearcoat_normal_fragment_maps>
      { float fWide = length( fwidth( vFlake ) ), fNear = 1.0 - smoothstep( 0.0012, 0.006, fWide ); vec3 fH = fHash( floor( vFlake * 660.0 ) + 71.0 ); normal = normalize( normal + ( fH - 0.5 ) * 0.62 * fNear ); }`);
  };
  m.customProgramCacheKey = () => "flakes"; return m;
}

// ---- The camera: diaphragm and shutter ----
// A 24 mm lens at f/2 on a full-frame camera, set to whatever is in the middle of the picture, and a shutter open for 1/48 s.
// Only for a visitor on foot: seen from far off the towers would look like a toy.
export function buildLens(renderer, small) {
  const draw = painter(renderer), px = new THREE.Vector2(), hf = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  let shot = null, vel = null, f0 = new THREE.WebGLRenderTarget(1, 1, { ...hf, depthBuffer: false }), f1 = f0.clone(), fresh = true; const zero = new THREE.Vector2(), OPEN = 1 / 48;
  const Z = "uniform vec2 nf; float far1( float d ) { return nf.x * nf.y / ( nf.y - d * ( nf.y - nf.x ) ); }";
  const focusM = new THREE.ShaderMaterial({ ...flat, uniforms: { tDepth: { value: null }, was: { value: null }, nf: { value: new THREE.Vector2() }, rate: { value: 1 } }, fragmentShader: `uniform sampler2D tDepth, was; uniform float rate; ${Z}
      void main() { float s = 0.0; for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) s += 1.0 / far1( texture2D( tDepth, vec2( 0.5 ) + vec2( float( x ), float( y ) ) * vec2( 0.045, 0.06 ) ).x ); s = clamp( 9.0 / s, 1.0, 60.0 ); gl_FragColor = vec4( 1.0 / mix( 1.0 / max( texture2D( was, vec2( 0.5 ) ).r, 0.5 ), 1.0 / s, rate ), 0.0, 0.0, 1.0 ); }` });
  const lensM = new THREE.ShaderMaterial({ ...flat, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { t: { value: null }, tDepth: { value: null }, tVel: { value: null }, tFocus: { value: null }, nf: { value: new THREE.Vector2() }, px: { value: px.clone() }, K: { value: 0 }, move: { value: 0 } }, fragmentShader: `
      uniform sampler2D t, tDepth, tVel, tFocus; uniform vec2 px; uniform float K, move; varying vec2 vUv; ${Z}
      float blur( float z, float s ) { return clamp( K * ( 1.0 - smoothstep( 2.6, 4.6, s ) ) * ( z - s ) / ( z * s ), -9.0, mix( 5.0, 0.0, smoothstep( 14.0, 34.0, z ) ) ); }   // in points of the screen; before the point of focus: below nothing. The view far off always stays sharp
      void main() {
        vec3 c = textureLod( t, vUv, 0.0 ).rgb; vec2 v = vec2( 0.0 );
        if ( move > 0.5 ) for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 q = textureLod( tVel, vUv + vec2( float( x ), float( y ) ) * px * 7.0, 0.0 ).rg; if ( dot( q, q ) > dot( v, v ) ) v = q; }
        float l = length( v / px );
        if ( l > 0.7 ) {   // something moves here, or close by
          v *= min( 1.0, 48.0 / l ); float own = step( 0.5, length( textureLod( tVel, vUv, 0.0 ).rg / px ) ); vec3 s = c; float w = 1.0;
          for ( int i = 0; i < 12; i ++ ) { vec2 u = vUv + v * ( ( float( i ) + 0.5 ) / 12.0 - 0.5 ); float k = max( own, step( 0.5, length( textureLod( tVel, u, 0.0 ).rg / px ) ) ); s += mix( c, textureLod( t, u, 0.0 ).rgb, k ); w += 1.0; }
          gl_FragColor = vec4( s / w, 1.0 ); return;
        }
        float s = texture2D( tFocus, vec2( 0.5 ) ).r, z = far1( textureLod( tDepth, vUv, 0.0 ).x ), b = abs( blur( z, s ) ), most = max( b, 0.0 );
        for ( int i = 0; i < 6; i ++ ) { float a = float( i ) * 1.0472; most = max( most, - blur( far1( textureLod( tDepth, vUv + vec2( cos( a ), sin( a ) ) * px * 5.0, 0.0 ).x ), s ) ); }   // something near and soft spreads over its neighbours
        if ( most < 0.8 ) { gl_FragColor = vec4( c, 1.0 ); return; }
        vec3 sum = c * c; float w = 1.0;
        for ( int i = 0; i < ${small ? 12 : 26}; i ++ ) {   // a spiral, pressed into the shape of six blades
          float a = float( i ) * 2.39996, r = sqrt( ( float( i ) + 0.5 ) / ${small ? "12.0" : "26.0"} ), m = mod( a, 1.0472 ) - 0.5236; r *= 0.866 / cos( m ) * 1.07;
          vec2 u = vUv + vec2( cos( a ), sin( a ) ) * r * most * px; float zz = far1( textureLod( tDepth, u, 0.0 ).x ), bb = abs( blur( zz, s ) ); if ( zz > z ) bb = min( bb, b );
          float k = smoothstep( r * most - 0.8, r * most + 0.6, bb ); vec3 q = textureLod( t, u, 0.0 ).rgb; q *= q; k *= 1.0 + 2.0 * smoothstep( 0.72, 0.98, max( q.r, max( q.g, q.b ) ) ); sum += q * k; w += k;   // bright lamps keep their shape
        }
        gl_FragColor = vec4( sqrt( sum / w ), 1.0 );
      }` });
  // what moves, drawn once more: at each point how far it goes while the shutter is open
  const world = new THREE.Scene(), pairs = new Map(); world.matrixWorldAutoUpdate = false; let cars = null;
  const VEL = { uniforms: () => ({ tDepth: { value: null }, scr: { value: px.clone() }, nf: { value: new THREE.Vector2() }, was: { value: new THREE.Matrix4() }, vp: { value: new THREE.Matrix4() }, map: { value: null }, uvT: { value: new THREE.Vector4(1, 1, 0, 0) }, cut: { value: 0 } }),
    tail: "vNow = vp * vec4( now, 1.0 ); vWas = vp * vec4( old, 1.0 ); gl_Position = vNow; }", head: "uniform mat4 was, vp; uniform vec4 uvT; varying vec4 vNow, vWas; varying vec2 vMap;\n",
    frag: Z + "uniform sampler2D tDepth, map; uniform vec2 scr; uniform float cut; varying vec4 vNow, vWas; varying vec2 vMap; void main() { if ( far1( gl_FragCoord.z ) > far1( texture2D( tDepth, gl_FragCoord.xy * scr ).x ) * 1.02 + 0.12 || ( cut > 0.0 && texture2D( map, vMap ).a < cut ) ) discard; gl_FragColor = vec4( ( vNow.xy / vNow.w - vWas.xy / max( vWas.w, 0.05 ) ) * 0.5, 0.0, 1.0 ); }" };
  const plain = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: VEL.uniforms(), vertexShader: VEL.head + "void main() { vMap = uv * uvT.xy + uvT.zw; vec3 now = ( modelMatrix * vec4( position, 1.0 ) ).xyz, old = ( was * vec4( position, 1.0 ) ).xyz; " + VEL.tail, fragmentShader: VEL.frag });
  const vp = new THREE.Matrix4(), M = new THREE.Matrix4();
  function velocity(camera, depth, moving, dt, w, h) {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); let any = false; const set = (m) => { const u = m.uniforms; u.tDepth.value = depth; u.scr.value.set(1 / w, 1 / h); u.nf.value.set(camera.near, camera.far); u.vp.value.copy(vp); };
    if (moving.cars && !cars) { const q = moving.cars, m = new THREE.ShaderMaterial({ toneMapped: false, uniforms: { ...VEL.uniforms(), ...q.uniforms, shut: { value: 0 } }, vertexShader: VEL.head + "uniform float shut;\n" + q.steer + "void main() { vMap = vec2( 0.0 ); vec3 now = carPut( carAt( carGone ), position ), old = carPut( carAt( carGone - shut ), position ); " + VEL.tail, fragmentShader: VEL.frag }); cars = new THREE.InstancedMesh(q.geo, m, q.n); cars.frustumCulled = false; world.add(cars); }
    if (cars) { cars.visible = moving.cars.on; if (cars.visible) { any = true; set(cars.material); cars.material.uniforms.shut.value = moving.cars.rate * OPEN; } }
    for (const o of moving.list) {
      let q = pairs.get(o); if (!q) { q = new THREE.Mesh(o.geometry, plain()); q.frustumCulled = false; q.matrixAutoUpdate = false; q.was = o.matrixWorld.clone(); pairs.set(o, q); world.add(q); }
      let seen = true; for (let p = o; p; p = p.parent) if (!p.visible) seen = false; const jump = Math.hypot(q.was.elements[12] - o.matrixWorld.elements[12], q.was.elements[14] - o.matrixWorld.elements[14]) > 0.5;
      q.visible = seen && !jump && dt > 0; q.matrixWorld.copy(o.matrixWorld);
      if (q.visible) { any = true; set(q.material); const u = q.material.uniforms, e = u.was.value.elements, k = Math.min(1.5, OPEN / dt); for (let i = 0; i < 16; i++) e[i] = o.matrixWorld.elements[i] + (q.was.elements[i] - o.matrixWorld.elements[i]) * k; const t = o.material.map; u.map.value = t; u.cut.value = t ? 0.3 : 0; if (t) u.uvT.value.set(t.repeat.x, t.repeat.y, t.offset.x, t.offset.y); }
      q.was.copy(o.matrixWorld);
    }
    if (!any) return false;
    if (!vel) vel = new THREE.WebGLRenderTarget(w, h, hf); if (vel.width !== w || vel.height !== h) vel.setSize(w, h);
    const a = renderer.getClearAlpha(), c = renderer.getClearColor(new THREE.Color()), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(vel); renderer.render(world, camera); renderer.setRenderTarget(null); renderer.setClearColor(c, a); renderer.shadowMap.autoUpdate = auto; return true;
  }
  let on = true, slow = 0;
  return { get on() { return on; }, set on(v) { on = v; }, M,
    // k: how strongly, 0 to 1; depth: the distances of this very picture; moving: {cars, list}
    draw(camera, depth, k, moving, dt) {
      if (!on || k < 0.02 || !depth) { fresh = true; return; }
      renderer.getDrawingBufferSize(px); const w = px.x, h = px.y; if (!shot || shot.image.width !== w || shot.image.height !== h) { shot?.dispose(); shot = new THREE.FramebufferTexture(w, h); shot.minFilter = shot.magFilter = THREE.LinearFilter; shot.generateMipmaps = false; }
      const go = moving && velocity(camera, depth, moving, dt, Math.max(4, w >> 1), Math.max(4, h >> 1));
      renderer.copyFramebufferToTexture(zero, shot); const u = focusM.uniforms, q = lensM.uniforms;
      u.tDepth.value = depth; u.was.value = f0.texture; u.nf.value.set(camera.near, camera.far); u.rate.value = fresh ? 1 : 1 - Math.exp(-dt / 0.22); fresh = false; draw(focusM, f1); [f0, f1] = [f1, f0];
      q.t.value = shot; q.tDepth.value = depth; q.tFocus.value = f0.texture; q.nf.value.copy(u.nf.value); q.px.value.set(1 / w, 1 / h); q.K.value = k * 0.008 * w; q.move.value = go ? 1 : 0; q.tVel.value = vel?.texture || null; draw(lensM, null); renderer.setRenderTarget(null);
    } };
}
