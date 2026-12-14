// Jabali Towers: the light inside a home. Two things the plain lamps of the model cannot do by themselves:
//  - daylight that is strong by the glass and fades into the depth of a room, worked out once for each floor from its plan;
//  - the soft shade that gathers in corners, under furniture and where a wall meets the ceiling, worked out every frame
//    from how far away each point of the picture is.
// Both are this site's own estimate of how the rooms would be lit. Neither is a lighting calculation by the designer.
import * as THREE from "./vendor/three.module.min.js";

const inPoly = (poly, x, z) => {
  let k = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; }
  return k;
};

// How much daylight reaches each spot of a floor: 1 in the open air, falling to `least` in a room with no window.
// From every spot it looks round in a circle for glass it can see past the walls, and counts near glass for more than
// far glass; then light is let spread a little way round corners and through doorways, as it does off pale walls.
export function daylightField(L, w, d, pad, least = 0.5) {
  const C = 0.1, K = 2;   // walls are drawn 10 cm fine, the light is worked out every 20 cm
  const x0 = -w / 2 - pad, z0 = -d / 2 - pad, nx = Math.ceil((w + 2 * pad) / C / K) * K, nz = Math.ceil((d + 2 * pad) / C / K) * K;
  const wall = new Uint8Array(nx * nz), room = new Uint8Array(nx * nz);
  for (const [a, b, c, e] of L.walls) {
    const i0 = Math.max(0, Math.floor((a - x0) / C)), i1 = Math.min(nx - 1, Math.ceil((c - x0) / C) - 1), j0 = Math.max(0, Math.floor((b - z0) / C)), j1 = Math.min(nz - 1, Math.ceil((e - z0) / C) - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) wall[j * nx + i] = 1;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) room[j * nx + i] = inPoly(L.glass, x0 + (i + 0.5) * C, z0 + (j + 0.5) * C) ? 1 : 0;

  const mx = nx / K, mz = nz / K, n = mx * mz, kind = new Uint8Array(n), F = new Float32Array(n);   // kind: 0 open air, 1 room, 2 wall
  const N = 32, dirs = [...Array(N)].map((_, k) => [Math.cos(((k + 0.5) / N) * 2 * Math.PI), Math.sin(((k + 0.5) / N) * 2 * Math.PI)]);
  for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) {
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
    uniforms: { tDepth: { value: depth }, proj: { value: new THREE.Matrix4() }, projInv: { value: new THREE.Matrix4() }, px: { value: px }, radius: { value: 0.3 }, strength: { value: 0.3 } },
    fragmentShader: `
      #define N ${N}
      uniform sampler2D tDepth; uniform mat4 proj, projInv; uniform vec2 px; uniform float radius, strength;
      varying vec2 vUv;
      vec3 at( vec2 uv ) { vec4 c = projInv * vec4( uv * 2.0 - 1.0, texture2D( tDepth, uv ).x * 2.0 - 1.0, 1.0 ); return c.xyz / c.w; }
      void main() {
        if ( texture2D( tDepth, vUv ).x > 0.99995 ) { gl_FragColor = vec4( 1.0 ); return; }
        vec3 p = at( vUv ), l = at( vUv - vec2( px.x, 0.0 ) ), r = at( vUv + vec2( px.x, 0.0 ) ), dn = at( vUv - vec2( 0.0, px.y ) ), up = at( vUv + vec2( 0.0, px.y ) );
        vec3 dx = abs( l.z - p.z ) < abs( r.z - p.z ) ? p - l : r - p, dy = abs( dn.z - p.z ) < abs( up.z - p.z ) ? p - dn : up - p;
        vec3 n = normalize( cross( dx, dy ) );
        float far = - p.z;
        vec2 reach = min( vec2( proj[ 0 ][ 0 ], proj[ 1 ][ 1 ] ) * 0.5 * radius / far, vec2( 0.16 ) );
        float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853, r2 = radius * radius, sum = 0.0, bias = 0.012 + 0.003 * far;
        for ( int i = 0; i < N; i ++ ) {
          float k = ( float( i ) + 0.5 ) / float( N ), ang = turn + k * 17.6;
          vec3 v = at( vUv + vec2( cos( ang ), sin( ang ) ) * reach * k ) - p;
          float vv = dot( v, v ), f = max( r2 - vv, 0.0 );
          sum += f * f * f * max( ( dot( v, n ) - bias ) / ( vv + 0.0006 ), 0.0 );
        }
        float ao = max( 0.0, 1.0 - sum * strength * 5.0 * radius / ( r2 * r2 * r2 * float( N ) ) );
        gl_FragColor = vec4( mix( 1.0, mix( ao, 1.0, smoothstep( 14.0, 30.0, far ) ), smoothstep( 0.3, 0.9, far ) ), 0.0, 0.0, 1.0 );   // nothing right in front of the eye, where a wall fills the view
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

  let off = false, slow = 0;
  const hidden = [];
  function resize(w, h, ratio) {
    const rw = Math.max(4, Math.round(w * ratio * scale)), rh = Math.max(4, Math.round(h * ratio * scale));
    seen.setSize(rw, rh); a.setSize(rw, rh); b.setSize(rw, rh);
    px.set(1 / rw, 1 / rh);
  }
  // k: how strongly, 0 to 1. plane: the cut of the tower the visitor is in. dt: the time since the last picture.
  function draw(scene, camera, k, plane, dt) {
    if (off || k < 0.02) return;
    if (document.visibilityState === "visible" && dt < 0.2) { slow = dt > 1 / 21 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 3) { off = true; return; } }
    // only what would hide a thing behind it is drawn: no glass, no gauze, no labels
    scene.traverseVisible((o) => {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && (!o.isMesh || o.userData.unseen || m.depthWrite === false || m.colorWrite === false)) { o.visible = false; hidden.push(o); }
    });
    const auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear, was = scene.overrideMaterial;
    plain.clippingPlanes = plane ? [plane] : null;
    renderer.shadowMap.autoUpdate = false; scene.overrideMaterial = plain;
    renderer.setRenderTarget(seen); renderer.render(scene, camera);
    scene.overrideMaterial = was; renderer.shadowMap.autoUpdate = auto;
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
    shadeM.uniforms.proj.value.copy(camera.projectionMatrix); shadeM.uniforms.projInv.value.copy(camera.projectionMatrixInverse);
    blurM.uniforms.zk.value.set(camera.projectionMatrix.elements[14], camera.projectionMatrix.elements[10]);
    sheet.material = shadeM; renderer.setRenderTarget(a); renderer.render(stage, cam);
    sheet.material = blurM;
    blurM.uniforms.tAo.value = a.texture; blurM.uniforms.dir.value.set(px.x, 0); renderer.setRenderTarget(b); renderer.render(stage, cam);
    blurM.uniforms.tAo.value = b.texture; blurM.uniforms.dir.value.set(0, px.y); renderer.setRenderTarget(a); renderer.render(stage, cam);
    sheet.material = mixM; mixM.uniforms.k.value = k;
    renderer.setRenderTarget(null); renderer.autoClear = false; renderer.render(stage, cam); renderer.autoClear = clear;
  }
  return { resize, draw, tune: shadeM.uniforms, get off() { return off; } };
}
