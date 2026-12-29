// Jabali Towers: what makes the picture richer. The sun's shadows grow softer with distance from what throws them, still water
// mirrors what stands over it, sunlight shows in the air, bright things glow, surfaces have relief, the lawns have blades of
// grass, and what shines reflects the real sky of the drone photograph. All of it is this site's own imitation of light, not a
// calculation by the designer. Each costly part switches itself off on a device that cannot keep up (see `keepUp`).
import * as THREE from "./vendor/three.module.min.js";

const flat = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }" };
const GRAIN = "float grain( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }";
const UNPACK = "float far4( vec4 v ) { return dot( v, vec4( 255.0 / 256.0 ) / vec4( 256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0 ) ); }";   // as three.js packs a shadow's distance

// ---- Soft shadows ----
// Must be called before any material is prepared. First it is found how far off the thing is that throws the shadow, then the
// edge is spread by that much: crisp under a chair, a metre and more wide where a tower's top falls on the ground.
// `sun.shadow.radius` carries the spread (see spreadOf).
export const SPREAD = 0.0125;   // about 0.7 degrees; the real sun is 0.27, a hazy sky more
export const spreadOf = (sc) => sc.right - sc.left > 150 ? -1 : ((sc.far - sc.near) / (sc.right - sc.left)) * SPREAD;
export function softSun() {
  const key = "shadowmap_pars_fragment", s = THREE.ShaderChunk[key], a = s.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )"), b = s.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )", a);
  if (a < 0 || b < 0) return false;
  const at = s.indexOf("float getShadow("), POINTS = `const vec2 SEEK[ 8 ] = vec2[ 8 ]( vec2( 0.2500, 0.0000 ), vec2( -0.3193, 0.2925 ), vec2( 0.0489, -0.5569 ), vec2( 0.4024, 0.5249 ), vec2( -0.7385, -0.1306 ), vec2( 0.6996, -0.4450 ), vec2( -0.2340, 0.8705 ), vec2( -0.4463, -0.8593 ) ); const vec2 EDGE[ 12 ] = vec2[ 12 ]( vec2( 0.1561, 0.1315 ), vec2( -0.3532, 0.0147 ), vec2( 0.3234, -0.3221 ), vec2( -0.0248, 0.5395 ), vec2( -0.3925, -0.4701 ), vec2( 0.6710, 0.0901 ), vec2( -0.6040, 0.4205 ), vec2( 0.1733, -0.7713 ), vec2( 0.4187, 0.7301 ), vec2( -0.8477, -0.2702 ), vec2( 0.8490, -0.3926 ), vec2( -0.3777, 0.9032 ) );\n`;
  if (at < 0 || at > a) return false;
  // from far off a soft edge is finer than the picture can show: there (radius below nothing) three.js' own, quicker way is kept
  const plain = s.slice(a + 42, b).replaceAll("texture2DCompare(", "shadeAt("), READ = "float shadeAt( sampler2D t, vec2 u, float z ) { return step( z, unpackRGBAToDepth( textureLod( t, u, 0.0 ) ) ); }\n";
  THREE.ShaderChunk[key] = s.slice(0, at) + POINTS + READ + s.slice(at, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      if ( shadowRadius < 0.0 ) {
        ${plain}
      } else {
      float px = 1.0 / shadowMapSize.x, look = clamp( shadowRadius * 0.22, 2.0 * px, 7.0 * px ), lean = ${(SPREAD * 1.35).toFixed(5)} / max( shadowRadius, 0.0001 );   // lean: a slanting surface must not shade itself
      float turn = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), tc = cos( turn ), ts = sin( turn ), near = 0.0, many = 0.0; mat2 spin = mat2( tc, ts, - ts, tc );   // one pattern, turned once for each point
      for ( int i = 0; i < 8; i ++ ) {
        vec2 o = spin * SEEK[ i ] * look; float d = unpackRGBAToDepth( textureLod( shadowMap, shadowCoord.xy + o, 0.0 ) );
        if ( d < shadowCoord.z - length( o ) * lean ) { near += d; many += 1.0; }
      }
      if ( many > 7.5 ) shadow = 0.0;   // wholly in the shade: nothing more to look up
      else if ( many > 0.5 ) {
        float wide = clamp( shadowRadius * ( shadowCoord.z - near / many ), 1.3 * px, look ), sum = 0.0;
        for ( int i = 0; i < 12; i ++ ) { vec2 o = spin * EDGE[ i ] * wide; sum += step( shadowCoord.z - length( o ) * lean, unpackRGBAToDepth( textureLod( shadowMap, shadowCoord.xy + o, 0.0 ) ) ); }
        shadow = mix( 1.0, sum / 12.0, min( 1.0, many * 0.4 ) );
      }
      }
    ` + s.slice(b);
  // a surface turned away from the sun is dark already: no need to ask what stands before it. (Reads are by textureLod, else Windows works out both sides of every condition.)
  const L = "lights_fragment_begin", was = "( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap"; THREE.ShaderChunk[L] = THREE.ShaderChunk[L].replace(was, "( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap");
  return true;
}

// ---- Surfaces ----
// a height picture made from a surface's own colour picture: joints are dark, so they lie deep
export function heightOf(tex, lo, hi, size = 512) {
  const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(tex.image, 0, 0, size, size); const d = g.getImageData(0, 0, size, size), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255, t = Math.min(1, Math.max(0, (l - lo) / (hi - lo))), v = t * t * (3 - 2 * t) * 255; p[i] = p[i + 1] = p[i + 2] = v; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = tex.anisotropy; return t;
}
// relief: the picture is shifted along the line of sight by how deep each point lies, so a joint is seen to have a bottom, and
// its slopes catch the light. deep: metres, per: metres one repeat of the picture covers.
export function relief(m, height, deep, per, bump) {
  m.bumpMap = height; m.bumpScale = bump; const at = m.userData.deep = { value: deep / per };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rDeep = at;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float rDeep; vec2 rShift = vec2( 0.0 ); float rLit = 1.0;\n#define RSIZE " + (height.image.width || 1024).toFixed(1))
      .replace("#include <map_fragment>", `
      {
        vec3 rP = - vViewPosition, rX = dFdx( rP ), rY = dFdy( rP ), rN = normalize( cross( rX, rY ) ); vec2 rU = dFdx( vMapUv ), rV = dFdy( vMapUv );
        vec3 rA = cross( rY, rN ), rB = cross( rN, rX ), rT = rA * rU.x + rB * rV.x, rS = rA * rU.y + rB * rV.y; float rL = inversesqrt( max( dot( rT, rT ), dot( rS, rS ) ) );
        vec3 rE = normalize( vViewPosition ); float rUp = max( dot( rE, rN ), 0.16 ), rFar = 1.0 - smoothstep( 6.0, 12.0, length( vViewPosition ) );
        if ( rFar > 0.0 ) {
          float rMip = max( 0.0, log2( max( length( rU ), length( rV ) ) * RSIZE ) ), rD = rDeep * rFar, rH = 1.0, rWas = 1.0, rNow = textureLod( bumpMap, vMapUv, rMip ).x, rGo = 1.0; vec2 rW = - vec2( dot( rE, rT * rL ), dot( rE, rS * rL ) ) / rUp * rD / 14.0;
          for ( int i = 0; i < 14; i ++ ) { rGo *= step( rNow, rH - 0.0001 ); rWas = mix( rWas, rNow, rGo ); rShift += rW * rGo; rH -= rGo / 14.0; rNow = mix( rNow, textureLod( bumpMap, vMapUv + rShift, rMip ).x, rGo ); }
          float rOver = rNow - rH, rUnder = rH + 1.0 / 14.0 - rWas; rShift -= rW * clamp( rOver / max( rOver + rUnder, 0.001 ), 0.0, 1.0 ) * step( rH, 0.9999 );   // where the line of sight meets the surface, between the last two looks
          #if NUM_DIR_LIGHTS > 0
          vec3 rG = directionalLights[ 0 ].direction; float rZ = dot( rG, rN ), rAt = textureLod( bumpMap, vMapUv + rShift, rMip ).x, rShut = 0.0;
          if ( rZ > 0.05 ) { vec2 rQ = vec2( dot( rG, rT * rL ), dot( rG, rS * rL ) ) / rZ * rD; for ( int i = 1; i <= 6; i ++ ) { float f = ( 1.0 - rAt ) * float( i ) / 6.5; rShut = max( rShut, textureLod( bumpMap, vMapUv + rShift + rQ * f, rMip ).x - rAt - f ); } rLit = 1.0 - 0.75 * smoothstep( 0.02, 0.35, rShut ); }
          #endif
        }
      }
      diffuseColor *= texture2D( map, vMapUv + rShift );`)
      .replace("#include <normal_fragment_maps>", `
#ifdef USE_NORMALMAP_TANGENTSPACE
{ vec3 rM = vec3( ( texture2D( normalMap, vNormalMapUv + rShift ).xy * 2.0 - 1.0 ) * normalScale, 0.0 ); rM.z = sqrt( max( 0.0, 1.0 - dot( rM.xy, rM.xy ) ) ); normal = normalize( tbn * rM ); }
#else
normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd() * ( 1.0 - smoothstep( 14.0, 40.0, length( vViewPosition ) ) ), faceDirection );
#endif`)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directDiffuse *= rLit;");
  };
  m.customProgramCacheKey = () => "relief" + height.image.width; return m;
}
// cuts a flat piece into small triangles, so its surface can really rise and fall; neighbours split a shared edge at the same place
export function finely(geo, most) {
  const g = geo.index ? geo.toNonIndexed() : geo, names = ["position", "normal", "uv", "color"].filter((n) => g.attributes[n]), size = names.map((n) => g.attributes[n].itemSize), out = names.map(() => []);
  const at = (i) => names.map((n, k) => Array.from(g.attributes[n].array.slice(i * size[k], (i + 1) * size[k]))), half = (a, b) => a.map((v, k) => v.map((q, j) => (q + b[k][j]) / 2)), len = (a, b) => Math.hypot(a[0][0] - b[0][0], a[0][2] - b[0][2]), todo = [];
  for (let i = 0; i < g.attributes.position.count; i += 3) todo.push([at(i), at(i + 1), at(i + 2)]);
  while (todo.length) {
    const [a, b, c] = todo.pop(), l = [len(a, b), len(b, c), len(c, a)], m = Math.max(...l);
    if (m <= most) { for (const v of [a, b, c]) v.forEach((q, k) => out[k].push(...q)); continue; }
    if (m === l[0]) { const h = half(a, b); todo.push([a, h, c], [h, b, c]); } else if (m === l[1]) { const h = half(b, c); todo.push([a, b, h], [a, h, c]); } else { const h = half(c, a); todo.push([a, b, h], [h, b, c]); }
  }
  const r = new THREE.BufferGeometry(); names.forEach((n, k) => r.setAttribute(n, new THREE.Float32BufferAttribute(out[k], size[k]))); return r;
}
// soft hummocks, repeating without a seam: height for a lawn, 0 to 1
export function hummocks(size = 128, seed = 3) {
  const d = new Uint8Array(size * size * 4), w = Array.from({ length: 14 }, (_, i) => { const r = (k) => { const x = Math.sin((i + 1) * k + seed) * 43758.5; return x - Math.floor(x); }; return [Math.round(r(12.9) * 8 - 4), Math.round(r(78.2) * 8 - 4), r(37.7) * 6.28, 0.4 + r(9.1)]; });
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let s = 0, t = 0; for (const [a, b, p, k] of w) { s += k * Math.sin((a * x + b * y) / size * 6.2831853 + p); t += k; } const v = Math.round(255 * Math.min(1, Math.max(0, 0.5 + 1.3 * s / t))), i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// fine noise in four sizes, one to a channel, repeating without a seam: one look-up where four sums would be needed
export function grit(size = 256) {
  const d = new Uint8Array(size * size * 4); let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  [32, 64, 128, 256].forEach((n, c) => { const v = Float32Array.from({ length: n * n }, rnd), at = (x, y) => v[(y % n) * n + (x % n)]; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const X = x / size * n, Y = y / size * n, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); d[(y * size + x) * 4 + c] = 255 * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w); } });
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// ---- Grass ----
// Tufts stand in a square that goes along with the visitor: each is drawn at the nearest of its places, so the blades never move
// as one walks. Where a lawn is comes from a plan (`mask`); anywhere else a tuft has no height.
export function lawnBlades({ clipped, small, lawns, plot, time, rise }) {
  const N = small ? 3000 : 9000, R = small ? 5.5 : 8, xs = plot.map((p) => p[0]), zs = plot.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, d = Math.max(...zs) - z0;
  const mask = (polys, bare = []) => { const S = 1024, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, S, S); const draw = (p) => { g.beginPath(); p.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](((x - x0) / w) * S, ((z - z0) / d) * S)); g.fill(); }; g.fillStyle = "#fff"; polys.forEach(draw); g.fillStyle = "#000"; bare.forEach(draw);   // a path over the grass has none
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
  const masks = lawns.map((l) => mask(l.polys, l.bare)), pos = [], col = [], nor = [], blades = small ? 5 : 7;
  for (let b = 0; b < blades; b++) {
    const a = b * 2.4, r = 0.012 + 0.05 * Math.sqrt(b / blades), cx = Math.cos(a) * r, cz = Math.sin(a) * r, h = 0.045 + 0.035 * ((b * 0.37) % 1), t = a + 1.2, ux = Math.cos(t) * 0.0046, uz = Math.sin(t) * 0.0046, lx = Math.cos(a) * h * 0.35, lz = Math.sin(a) * h * 0.35;
    const P = (s, y, k) => [cx + ux * s + lx * y * y, h * y, cz + uz * s + lz * y * y, k], q = [P(-1, 0, 0.5), P(1, 0, 0.5), P(0.8, 0.55, 0.85), P(-0.8, 0.55, 0.85), P(0, 1, 1.25)];
    for (const i of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { pos.push(...q[i].slice(0, 3)); const k = q[i][3]; col.push(0.36 * k, 0.55 * k, 0.18 * k); nor.push(0, 1, 0); }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  const own = new Float32Array(N * 4); let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < N * 4; i++) own[i] = rnd(); g.setAttribute("own", new THREE.InstancedBufferAttribute(own, 4)); g.instanceCount = N;
  const m = clipped({ vertexColors: true, roughness: 1, envMapIntensity: 0.2, side: THREE.DoubleSide }), u = { bEye: { value: new THREE.Vector3() }, bMask: { value: masks[0] }, bBox: { value: new THREE.Vector4(x0, z0, 1 / w, 1 / d) }, bR: { value: R }, bT: time, bY: { value: 0 }, bHum: { value: rise.map }, bRise: { value: new THREE.Vector2(rise.scale, 1 / rise.per) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 own; uniform vec3 bEye; uniform sampler2D bMask, bHum; uniform vec4 bBox; uniform float bR, bT, bY; uniform vec2 bRise;")
      .replace("#include <begin_vertex>", `
      vec2 bAt = bEye.xz + ( fract( own.xy - bEye.xz / ( 2.0 * bR ) ) - 0.5 ) * 2.0 * bR;
      float bUp = texture2D( bMask, ( bAt - bBox.xy ) * bBox.zw ).r * ( 1.0 - smoothstep( 0.55, 0.98, length( bAt - bEye.xz ) / bR ) ), bA = own.z * 6.2831853; bUp = bUp < 0.7 ? 0.0 : bUp * ( 0.7 + 0.7 * own.w );
      vec3 transformed = vec3( position.x * cos( bA ) - position.z * sin( bA ), position.y * bUp, position.x * sin( bA ) + position.z * cos( bA ) );
      transformed.xz *= bUp > 0.0 ? 1.4 : 0.0;
      float bWind = sin( bAt.x * 0.55 + bAt.y * 0.35 + bT * 1.5 ) * 0.6 + sin( bAt.x * 1.9 - bAt.y * 1.3 + bT * 2.9 ) * 0.4;
      transformed.xz += vec2( 0.9, 0.4 ) * bWind * 0.16 * transformed.y;
      transformed += vec3( bAt.x, bY + texture2D( bHum, bAt * bRise.y ).r * bRise.x, bAt.y );`);
  };
  m.customProgramCacheKey = () => "blades";
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; mesh.userData.unseen = true;
  // is any lawn near enough to have blades to show? Elsewhere on the deck none are drawn
  const by = (polys, x, z) => polys.some((p) => { let inside = false, best = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[i], [bx, bz] = p[j], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); best = Math.min(best, Math.hypot(ax + ex * t - x, az + ez * t - z)); if ((az > z) !== (bz > z) && x < (ex * (z - az)) / ez + ax) inside = !inside; } return inside || best < R; });
  return { mesh, count: N, tick(at, camera, glow) { mesh.visible = at >= 0 && by(lawns[at].polys, camera.position.x, camera.position.z); if (!mesh.visible) return; u.bMask.value = masks[at]; u.bY.value = lawns[at].y; u.bEye.value.copy(camera.position); m.emissive.setRGB(0.16, 0.17, 0.05); m.emissiveIntensity = glow; } };
}

// ---- The real sky as a source of light ----
// The drone photograph, turned the way it is laid over the site, with its bright clouds given back the strength a photograph
// cuts off. `like` is the drawn sky it takes over from: it is made as bright as that on average, so the model keeps its exposure.
export function realSky(renderer, photo, yaw, like, size) {
  const mean = (img, boost) => { const c = document.createElement("canvas"); c.width = 64; c.height = 32; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, 64, 32); const p = g.getImageData(0, 0, 64, 32).data; let s = 0, n = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4, k = Math.cos(((y + 0.5) / 32 - 0.5) * Math.PI), l = Math.pow((p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255, 2.2); s += k * (boost ? l * (1 + 1.6 * Math.max(0, Math.min(1, (l - 0.45) / 0.45)) ** 2) : l); n += k; } return s / n; };
  const rt = new THREE.WebGLRenderTarget(size, size / 2, { type: THREE.HalfFloatType, depthBuffer: false }); rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  const stage = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m = new THREE.ShaderMaterial({ ...flat, uniforms: { map: { value: photo }, yaw: { value: yaw }, k: { value: mean(like.image) / Math.max(0.01, mean(photo.image, true)) } },
    fragmentShader: `uniform sampler2D map; uniform float yaw, k; varying vec2 vUv;
      void main() {
        float a = ( vUv.x - 0.5 ) * 6.2831853, e = ( vUv.y - 0.5 ) * 3.14159265; vec3 d = vec3( cos( a ) * cos( e ), sin( e ), sin( a ) * cos( e ) );
        vec3 c = texture2D( map, vec2( fract( atan( d.x, - d.z ) / 6.2831853 - yaw + 0.5 ), vUv.y ) ).rgb; float l = dot( c, vec3( 0.3, 0.59, 0.11 ) ), h = clamp( ( l - 0.45 ) / 0.45, 0.0, 1.0 );
        gl_FragColor = vec4( c * ( 1.0 + 1.6 * h * h ) * k, 1.0 );
      }` }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; stage.add(q);
  renderer.setRenderTarget(rt); renderer.render(stage, cam); renderer.setRenderTarget(null); m.dispose(); return rt.texture;
}

// ---- Depth for the realistic rooms ----
// One side of a room's measured distances, with every near thing made a little wider: a rendered picture's outlines are not
// drawn to the pixel where the model has them, and what sticks out must move along with its thing, not stay on the wall behind.
export function buildWiden(renderer, size, reach) {
  const o = { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, first = new THREE.WebGLRenderTarget(size, size, o), half = new THREE.WebGLRenderTarget(size, size, { ...o, depthBuffer: false });
  const m = new THREE.ShaderMaterial({ ...flat, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main() { float n = 1.0; for ( int i = -${reach}; i <= ${reach}; i ++ ) n = min( n, texture2D( t, vUv + d * float( i ) ).r ); gl_FragColor = vec4( vec3( n ), 1.0 ); }` });
  const stage = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; stage.add(q);
  return { first, to(cube, side) { m.uniforms.t.value = first.texture; m.uniforms.d.value.set(1 / size, 0); renderer.setRenderTarget(half); renderer.render(stage, cam); m.uniforms.t.value = half.texture; m.uniforms.d.value.set(0, 1 / size); renderer.setRenderTarget(cube, side); renderer.render(stage, cam); renderer.setRenderTarget(null); } };
}

// ---- What is worked out for every picture: the mirror of the pool, light in the air, dust in it, and the glow ----
export function buildFx({ renderer, scene, sun, corner, small, still }) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); sheet.frustumCulled = false; stage.add(sheet);
  const soft = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, RT = () => new THREE.WebGLRenderTarget(4, 4, soft), on = { mirror: !small, lens: !small, beams: true, bloom: true, dust: true };
  const draw = (m, to) => { sheet.material = m; renderer.setRenderTarget(to); renderer.render(stage, cam); }, over = (m) => { const c = renderer.autoClear; renderer.autoClear = false; draw(m, null); renderer.autoClear = c; };
  const KEEP = { blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, blending: THREE.CustomBlending };
  const SCREEN = { ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor };   // adds light without ever passing white
  const px = new THREE.Vector2(); let gw = 0, gh = 0;
  const size = () => { renderer.getDrawingBufferSize(px); if (px.x === gw && px.y === gh) return; gw = px.x; gh = px.y; shot?.dispose(); shot = null; mir?.dispose(); mir = null; };

  // -- the mirror: the scene drawn small from under the water, straight on to the canvas before the real picture, and copied from there,
  // so no material has to be prepared a second time
  let mir = null; const wet = { mTex: { value: null }, mMat: { value: new THREE.Matrix4() }, mK: { value: 0 } }, vc = new THREE.PerspectiveCamera(), V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), n = new THREE.Vector3(0, 1, 0), plane = new THREE.Plane(), cp = new THREE.Vector4(), q4 = new THREE.Vector4(), rot = new THREE.Matrix4(), zero = new THREE.Vector2(), last = new Float64Array(32); let age = 0;
  function mirror(camera, level, k, hide) {
    wet.mK.value = on.mirror && mir ? Math.min(k, 1) : 0; busy.mirror = k > 0;
    if (!on.mirror || k <= 0 || camera.position.y <= level + 0.05) { wet.mK.value = 0; return; }
    size(); let same = !!mir; const A = camera.matrixWorld.elements, B = camera.projectionMatrix.elements; for (let i = 0; i < 32; i++) { const v = i < 16 ? A[i] : B[i - 16]; if (Math.abs(v - last[i]) > 1e-4) same = false; last[i] = v; }
    if (mir && ++age < (same ? (busy.ball ? 5 : 20) : 4)) return; age = 0;   // still water, still view: the same mirror picture will do for a while; on the move every fourth is enough, as each is laid where it was seen from
    const w = Math.round(gw * 0.34), h = Math.round(gh * 0.34); if (!mir) { mir = new THREE.FramebufferTexture(w, h); mir.minFilter = mir.magFilter = THREE.LinearFilter; mir.generateMipmaps = false; wet.mTex.value = mir; }
    const at = a.setFromMatrixPosition(camera.matrixWorld), surface = b.set(0, level, 0); rot.extractRotation(camera.matrixWorld);
    vc.position.set(at.x, 2 * level - at.y, at.z); c.set(0, 0, -1).applyMatrix4(rot).add(at); c.y = 2 * level - c.y; vc.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); vc.lookAt(c); vc.far = camera.far; vc.near = camera.near; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix);
    wet.mMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(n, surface).applyMatrix4(vc.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const P = vc.projectionMatrix.elements;   // only what is above the water is seen in it
    q4.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q4)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
    const away = []; for (const o of hide) if (o && o.visible) { o.visible = false; away.push(o); }
    const auto = renderer.shadowMap.autoUpdate, r = renderer.getPixelRatio(); renderer.shadowMap.autoUpdate = false; renderer.setViewport(0, 0, w / r, h / r); renderer.render(scene, vc);
    renderer.copyFramebufferToTexture(zero, mir); renderer.setViewport(0, 0, gw / r, gh / r); renderer.shadowMap.autoUpdate = auto; for (const o of away) o.visible = true;
    wet.mK.value = Math.min(k, 1);
  }

  // -- light in the air: along each line of sight it is asked at several places whether the sun gets there (from its own shadow picture)
  // hMap: the plan of the home's tower within its glass line, white inside; hBox: where on the site it lies. Indoors only the air within it shines, never the open air before a balcony or a window, or it would lie over the view as a fog
  const shine = { hMap: { value: null }, hBox: { value: new THREE.Vector4(0, 0, 1, 1) }, sMap: { value: null }, sMat: { value: new THREE.Matrix4() }, toSun: { value: V() }, tone: { value: new THREE.Color() } };
  const beamRT = RT(), beamM = new THREE.ShaderMaterial({ ...flat, uniforms: { ...shine, tDepth: { value: null }, inv: { value: new THREE.Matrix4() }, eye: { value: V() }, thick: { value: 0 }, reach: { value: 40 }, open: { value: 1 } },
    fragmentShader: `
      uniform sampler2D tDepth, sMap, hMap; uniform vec4 hBox; uniform mat4 inv, sMat; uniform vec3 eye, toSun, tone; uniform float thick, reach, open; varying vec2 vUv;
      ${GRAIN} ${UNPACK}
      void main() {
        vec4 e = inv * vec4( vUv * 2.0 - 1.0, texture2D( tDepth, vUv ).x * 2.0 - 1.0, 1.0 ); vec3 way = e.xyz / e.w - eye; float l = length( way ); way /= l; l = min( l, reach );
        float sum = 0.0, j = grain( gl_FragCoord.xy );
        for ( int i = 0; i < ${small ? 12 : 26}; i ++ ) {
          vec3 at = eye + way * l * ( float( i ) + j ) / ${small ? "12.0" : "26.0"}; vec4 s = sMat * vec4( at, 1.0 ); s.xyz /= s.w; vec2 o = abs( s.xy - 0.5 );
          sum += ( max( o.x, o.y ) > 0.497 || s.z > 1.0 ? open : step( s.z - 0.0015, far4( texture2D( sMap, s.xy ) ) ) ) * max( open, texture2D( hMap, ( at.xz - hBox.xy ) / hBox.zw ).r );
        }
        float ph = 0.45 + 1.5 * pow( max( dot( way, toSun ), 0.0 ), 5.0 );
        gl_FragColor = vec4( tone * ( 1.0 - exp( - sum / ${small ? "12.0" : "26.0"} * l * thick * ph ) ), 1.0 );
      }` });
  const beamMix = new THREE.ShaderMaterial({ ...flat, ...SCREEN, uniforms: { t: { value: beamRT.texture }, px: { value: new THREE.Vector2() } },
    fragmentShader: "uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main() { vec3 s = vec3( 0.0 ); for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) s += texture2D( t, vUv + vec2( float( x ), float( y ) ) * px * 1.35 ).rgb; gl_FragColor = vec4( s / 9.0, 1.0 ); }" });
  // k: how strong. inside: 0 outdoors, 1 in a home, where only what comes through the glass may shine
  function beams(camera, k, inside) {
    const depth = corner.depth, map = sun.shadow.map?.texture; busy.beams = k >= 0.004; if (!on.beams || k < 0.004 || !depth || !map) return;
    const w = Math.max(4, gw >> (small ? 2 : 1)), h = Math.max(4, gh >> (small ? 2 : 1)); beamRT.setSize(w, h); beamMix.uniforms.px.value.set(1 / w, 1 / h); const u = beamM.uniforms;
    u.tDepth.value = depth; u.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.eye.value.setFromMatrixPosition(camera.matrixWorld); u.thick.value = k; u.reach.value = inside ? 14 : 420; u.open.value = inside ? 0 : 1; draw(beamM, beamRT); over(beamMix);
  }

  // -- dust in the sunlight, seen only where the sun falls; it drifts, unless the visitor asked for less motion
  const motes = small ? 260 : 900, mg = new THREE.BufferGeometry(); { const p = new Float32Array(motes * 3); let s = 5; for (let i = 0; i < p.length; i++) p[i] = (s = (s * 16807) % 2147483647) / 2147483647; mg.setAttribute("position", new THREE.BufferAttribute(p, 3)); }
  const mu = { ...shine, mEye: { value: V() }, mT: { value: 0 }, mK2: { value: 0 }, mPx: { value: 1 } }, dust = new THREE.Points(mg, new THREE.ShaderMaterial({ uniforms: mu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `uniform vec3 mEye; uniform float mT, mK2, mPx; uniform mat4 sMat; uniform sampler2D sMap, hMap; uniform vec4 hBox; varying float vOn; ${UNPACK}
      void main() {
        vec3 box = vec3( 9.0, 3.4, 9.0 ), p = position * box + vec3( sin( mT * 0.11 + position.y * 40.0 ), - 0.4 * mod( mT, 1000.0 ) * 0.05 + 0.3 * sin( mT * 0.17 + position.x * 50.0 ), cos( mT * 0.09 + position.z * 45.0 ) ) * 0.35;
        p = mEye + ( fract( ( p - mEye ) / box ) - 0.5 ) * box; vec4 s = sMat * vec4( p, 1.0 ); s.xyz /= s.w; float l = distance( p, mEye );
        vOn = step( s.z - 0.0015, far4( texture2D( sMap, s.xy ) ) ) * texture2D( hMap, ( p.xz - hBox.xy ) / hBox.zw ).r * smoothstep( 0.35, 1.0, l ) * ( 1.0 - smoothstep( 3.0, 4.5, l ) ) * mK2 * ( 0.35 + 0.65 * fract( position.x * 77.0 ) );
        gl_Position = vOn > 0.01 ? projectionMatrix * viewMatrix * vec4( p, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 ); gl_PointSize = mPx * clamp( 5.0 / max( l, 0.4 ), 1.2, 5.0 );
      }`, fragmentShader: "uniform vec3 tone; varying float vOn; void main() { float d = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( tone * vOn * smoothstep( 0.5, 0.1, d ), 1.0 ); }" }));
  dust.frustumCulled = false; dust.visible = false; dust.userData.unseen = true; scene.add(dust);

  // -- glow: what is bright in the finished picture is taken out, spread wide and laid back over it
  let shot = null; const lv = (small ? [3, 5] : [2, 3, 4, 5]).map((s) => ({ s, a: RT(), b: RT() }));
  const pickM = new THREE.ShaderMaterial({ ...flat, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, from: { value: 0.6 } }, fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform float from; varying vec2 vUv;
      vec3 one( vec2 o ) { vec3 c = texture2D( t, vUv + o * px ).rgb; float m = max( c.r, max( c.g, c.b ) ); return c * c * smoothstep( from, from + 0.28, m ); }
      void main() { gl_FragColor = vec4( 0.25 * ( one( vec2( -1.0 ) ) + one( vec2( 1.0 ) ) + one( vec2( -1.0, 1.0 ) ) + one( vec2( 1.0, -1.0 ) ) ), 1.0 ); }` });
  const blurM = new THREE.ShaderMaterial({ ...flat, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, fragmentShader: "uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main() { vec3 s = texture2D( t, vUv ).rgb * 0.227; s += ( texture2D( t, vUv + d * 1.385 ).rgb + texture2D( t, vUv - d * 1.385 ).rgb ) * 0.316; s += ( texture2D( t, vUv + d * 3.231 ).rgb + texture2D( t, vUv - d * 3.231 ).rgb ) * 0.0705; gl_FragColor = vec4( s, 1.0 ); }" });
  const glowM = new THREE.ShaderMaterial({ ...flat, ...SCREEN, uniforms: { k: { value: 0 }, ...Object.fromEntries(lv.map((l, i) => ["t" + i, { value: l.a.texture }])) }, fragmentShader: `uniform float k; varying vec2 vUv; ${lv.map((_, i) => `uniform sampler2D t${i};`).join(" ")} void main() { gl_FragColor = vec4( k * ( ${lv.map((_, i) => `${(small ? [0.9, 0.7] : [0.55, 0.5, 0.45, 0.45])[i].toFixed(2)} * texture2D( t${i}, vUv ).rgb`).join(" + ")} ), 1.0 ); }` });
  function bloom(k, from) {
    busy.bloom = k >= 0.01; if (!on.bloom || k < 0.01) return;
    if (!shot) { shot = new THREE.FramebufferTexture(gw, gh); shot.minFilter = shot.magFilter = THREE.LinearFilter; shot.generateMipmaps = false; for (const l of lv) for (const t of [l.a, l.b]) t.setSize(Math.max(2, gw >> l.s), Math.max(2, gh >> l.s)); }
    renderer.copyFramebufferToTexture(zero, shot); pickM.uniforms.t.value = shot; pickM.uniforms.px.value.set((1 << lv[0].s) / 4 / gw, (1 << lv[0].s) / 4 / gh); pickM.uniforms.from.value = from; draw(pickM, lv[0].a);
    lv.forEach((l, i) => { const w = l.a.width, h = l.a.height; blurM.uniforms.t.value = i ? lv[i - 1].a.texture : l.a.texture; blurM.uniforms.d.value.set(1 / w, 0); draw(blurM, l.b); blurM.uniforms.t.value = l.b.texture; blurM.uniforms.d.value.set(0, 1 / h); draw(blurM, l.a); });
    glowM.uniforms.k.value = k; over(glowM);
  }

  // pictures that keep coming late although they are already drawn as coarse as they may be: the costliest part in use goes first, then the next, and stays off
  let slow = 0; const busy = { lens: false, mirror: false, beams: false, bloom: false }, order = ["lens", "mirror", "beams", "bloom"];
  function keepUp(dt, calm, coarse) { if (!calm || !coarse || document.visibilityState !== "visible" || dt > 0.25) return; slow = dt > 1 / 21 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 3.5) { const k = order.find((o) => on[o] && busy[o]); if (k) on[k] = false; slow = 0; } }
  const mix3 = (x, y, z, i, j) => shine.tone.value.setRGB(x[0], x[1], x[2]).lerp(new THREE.Color().setRGB(...y), i).lerp(new THREE.Color().setRGB(...z), j);
  return { on, busy, wet, mirror, keepUp, dust,
    // before the picture: where the sun stands, and the dust
    air(camera, inside, nt, dusk, plan) {
      if (plan) { shine.hMap.value = plan.map; shine.hBox.value.copy(plan.box); }
      const map = sun.shadow.map?.texture; if (!map) { dust.visible = false; return; }
      shine.sMap.value = map; shine.sMat.value.copy(sun.shadow.matrix); shine.toSun.value.copy(sun.position).sub(sun.target.position).normalize(); mix3([1, 0.94, 0.82], [0.45, 0.55, 0.85], [1, 0.62, 0.32], nt, dusk);
      dust.visible = on.dust && inside > 0.5 && nt < 0.6; mu.mK2.value = 0.55 * inside * (1 - nt); mu.mEye.value.setFromMatrixPosition(camera.matrixWorld); if (!still) mu.mT.value = (performance.now() / 1000) % 1000; mu.mPx.value = renderer.getPixelRatio();
    },
    // after it: the light in the air, then the glow
    after(camera, { inside, nt, dusk, near = 1, k = 1 }) {
      size(); const day = 1 - nt;
      beams(camera, k * (inside > 0.5 ? (0.085 * day + 0.09 * dusk) * (inside * 2 - 1) : (0.00022 * day + 0.0011 * dusk) * (1 - inside * 2)), inside > 0.5);
      bloom(k * (0.16 * near * day + 0.95 * nt + 0.25 * dusk), 0.9 - 0.42 * nt); renderer.setRenderTarget(null);
    } };
}
