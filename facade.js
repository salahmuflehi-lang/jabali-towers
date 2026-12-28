// What the towers' outside is made of: plaster, cladding, powder-coated metal and glass as real surfaces, in metres.
// Nothing here moves or adds a wall: the shapes stay exactly as the drawings give them, only the way they take the light changes.
import * as THREE from "./vendor/three.module.min.js";
import { grit } from "./fx.js?v=4";

// the sky the tower glass mirrors, sharp, once the real one is there and it is day
export const mirrored = { sky: { value: null }, on: { value: 0 } };
let grain = null;
const wrap = (m, key, patch) => {
  const was = m.onBeforeCompile, wasKey = Object.hasOwn(m, "customProgramCacheKey") ? m.customProgramCacheKey : () => was.toString().length + was.toString().slice(0, 60);
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); patch(sh); };
  m.customProgramCacheKey = () => key + "|" + wasKey.call(m);
  return m;
};

// skin: a surface close to. bump: how high its grain stands (metres); size: metres one repeat of the grain covers; deep: how far
// the grain is shifted along the line of sight, so it has depth; rough and tone: how much sheen and colour wander, as they do
// from one batch and one trowel to the next; bevel: metres of softened edge; cut: the metal is cut to a pattern (alphaMap),
// its cut edges are softened and every sheet differs by a hair.
export function skin(m, { bump = 0.001, size = 0.9, deep = 0, rough = 0.08, tone = 0.03, bevel = 0, cut = false, small = false } = {}) {
  grain ||= grit(256);
  return wrap(m, `skin${+cut}${+small}`   /* as few kinds as can be: each is one more for the page to prepare */, (sh) => {
    Object.assign(sh.uniforms, { sGrain: { value: grain }, sA: { value: new THREE.Vector4(bump, 1 / size, deep, bevel) }, sB: { value: new THREE.Vector2(rough, tone) } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 sW; varying vec2 sUv;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 sw = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nsw = instanceMatrix * sw;\n#endif\nsW = ( modelMatrix * sw ).xyz; }\nsUv = uv;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 sW; varying vec2 sUv; uniform sampler2D sGrain; uniform vec4 sA; uniform vec2 sB; vec4 sFine, sWide; float sNear;
      float sHash( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1137 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
      vec3 sTilt( vec3 n, float h, float face ) { vec3 X = dFdx( vViewPosition ) * -1.0, Y = dFdy( vViewPosition ) * -1.0, a = cross( Y, n ), b = cross( n, X ); float d = dot( X, a ) * face; return normalize( abs( d ) * n - sign( d ) * ( dFdx( h ) * a + dFdy( h ) * b ) ); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      {
        vec3 sN = abs( cross( dFdx( sW ), dFdy( sW ) ) ), sE = cameraPosition - sW; float sFar = length( sE ); sE /= sFar; sNear = 1.0 - smoothstep( 14.0, 46.0, sFar );
        bool top = sN.y > sN.x && sN.y > sN.z, side = sN.x > sN.z;   // the grain lies flat on whichever way the surface faces, at its true size
        vec2 q = top ? sW.xz : side ? sW.zy : sW.xy; vec3 e = top ? sE.xzy : side ? sE.zyx : sE.xyz;
        sWide = texture2D( sGrain, q / 13.0 );
        ${small ? "sFine = vec4( 0.5 );" : `sFine = texture2D( sGrain, q * sA.y );
        sFine = texture2D( sGrain, ( q + e.xy / max( abs( e.z ), 0.25 ) * ( sFine.b * 0.6 + sFine.g * 0.4 - 0.5 ) * sA.z * sNear ) * sA.y );`}
        ${small || cut ? "" : "if ( ! top ) diffuseColor.rgb *= 1.0 - 0.07 * smoothstep( 0.5, 0.8, texture2D( sGrain, q / vec2( 1.9, 31.0 ) ).g );   // where the rain runs down, year after year (indicative)"}
        float sheet = ${cut ? "sHash( floor( vAlphaMapUv.x ) + floor( sW.yy / 3.3 ) * vec2( 7.0, 13.0 ) ) - 0.5" : "0.0"};
        diffuseColor.rgb *= 1.0 + sB.y * ( ( sWide.g - 0.5 ) * 1.7 + ( sFine.g - 0.5 ) * 0.8 * sNear + sheet * 1.6 );
      }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + sB.x * ( ( sWide.r - 0.5 ) * 2.0 + ( sFine.b - 0.5 ) * 1.2 * sNear ), 0.08, 1.0 );")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      ${small ? "" : `{
        float h = ( sFine.g * 0.45 + sFine.b * 0.35 + sFine.a * 0.2 ) * sA.x;
        ${cut ? "h += smoothstep( 0.45, 0.95, texture2D( alphaMap, vAlphaMapUv ).g ) * 0.004;" : ""}
        normal = normalize( mix( normal, sTilt( normal, h, faceDirection ), sNear ) );
      }`}
      {   // the last millimetres before an edge turn towards the next face, and catch the light as a real edge does. No loop and no branch: Windows takes many seconds to prepare those
        vec3 X = - dFdx( vViewPosition ), Y = - dFdy( vViewPosition ), g = cross( X, Y ), A = cross( Y, g ), B = cross( g, X ); float d = 1.0 / max( dot( g, g ), 1e-20 ); vec2 ux = dFdx( sUv ), uy = dFdy( sUv );
        vec3 G = ( A * ux.x + B * uy.x ) * d, K = ( A * ux.y + B * uy.y ) * d; vec2 l = max( vec2( length( G ), length( K ) ), 1e-4 );   // per metre, and the way there
        vec2 px = ( abs( ux ) + abs( uy ) ) / l, w = max( vec2( sA.w ), px * 0.8 ), on = step( 2e-4, l ) * step( l, vec2( 60.0 ) ) * min( vec2( 1.0 ), sA.w / w ) * 0.8;
        vec2 e = ( max( vec2( 0.0 ), 1.0 - ( 1.0 - sUv ) / l / w ) - max( vec2( 0.0 ), 1.0 - sUv / l / w ) ) * on;
        normal += G / l.x * e.x + K / l.y * e.y;
        normal = normalize( normal );
      }`);
  });
}

// windows: the glass wall of a tower. Each pane mirrors the sky by Fresnel's law, stronger the flatter it is looked at, and lets
// the rest through: behind it stands a room in true perspective, with its curtains, lit from the window by day and by its own
// lamps at night. The bays and floors are the building's own. What stands in the rooms is indicative.
export function windows(m, { ring, floors, slab, top, bays, seed }) {
  const N = 4096, d = new Float32Array(N * 2); let long = 0, area = 0;
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; long += Math.hypot(q[0] - p[0], q[1] - p[1]); area += p[0] * q[1] - q[0] * p[1]; });
  for (let i = 0; i < N; i++) { const y = ((i + 0.5) / N) * top; let lo = floors[0], hi = floors[0] + 3; for (let k = 0; k < floors.length; k++) if (floors[k] <= y) { lo = floors[k]; hi = (floors[k + 1] ?? floors[k] + 3.4) - slab; } d[i * 2] = lo; d[i * 2 + 1] = hi; }
  const map = new THREE.DataTexture(d, N, 1, THREE.RGFormat, THREE.FloatType); map.needsUpdate = true;
  return wrap(m, "windows", (sh) => {
    Object.assign(sh.uniforms, { wMap: { value: map }, wA: { value: new THREE.Vector4(top, bays, long / bays, seed) }, wWay: { value: Math.sign(area) }, wSky: mirrored.sky, wSkyOn: mirrored.on });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 wW; varying float wU;").replace("#include <project_vertex>", "#include <project_vertex>\nwW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; wU = uv.x;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 wW; varying float wU; uniform sampler2D wMap; uniform vec4 wA; uniform float wWay, wSkyOn; uniform sampler2D wSky; float wGlass, wDown; vec3 wRoom; vec2 wPane;
      float wHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 + wA.w * 0.017 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
      float wBar( float at, float half_, float px ) { return 1.0 - smoothstep( half_ - px * 0.5, half_ + px * 0.5, at ); }`)
      .replace("#include <map_fragment>", `
      {
        vec2 fl = texture2D( wMap, vec2( wW.y / wA.x, 0.5 ) ).rg; float s = wU * wA.y, bay = floor( s ), x = fract( s ) * wA.z, y = wW.y - fl.x, hi = fl.y - fl.x;
        vec2 px = max( vec2( fwidth( wU ) * wA.y * wA.z, fwidth( wW.y ) ), 1e-4 ); if ( px.x > 3.0 ) px.x = 0.02;   // where the ring closes on itself
        float frame = max( max( wBar( min( x, wA.z - x ), 0.045, px.x ), wBar( y, 0.09, px.y ) ), wBar( hi - y, 0.08, px.y ) );
        float slabEdge = smoothstep( -px.y, px.y, max( y - hi, - y ) );
        wGlass = ( 1.0 - frame ) * ( 1.0 - slabEdge ); wPane = vec2( bay, floor( fl.x * 4.0 ) );
        diffuseColor.rgb = mix( vec3( 0.060, 0.034, 0.022 ), vec3( 0.105, 0.052, 0.034 ), slabEdge ) * ( 1.0 - wGlass );
        // the room behind: two bays wide. The sight line is followed to the wall, floor or ceiling it meets
        vec3 n = normalize( cross( dFdx( wW ), dFdy( wW ) ) ), r = normalize( wW - cameraPosition ); if ( dot( n, r ) > 0.0 ) n = - n;
        wDown = smoothstep( 0.02, -0.22, reflect( r, n ).y );
        vec3 along = vec3( n.z, 0.0, - n.x ) * wWay; vec2 room = vec2( floor( bay * 0.5 ), wPane.y ); float a = wHash( room ), b = wHash( room + 71.0 ), c = wHash( wPane + 19.0 );
        vec3 v = vec3( dot( r, along ), r.y, max( - dot( r, n ), 0.03 ) ), P = vec3( x + mod( bay, 2.0 ) * wA.z, y, 0.0 );
        P.xy += v.xy * 0.028 * ( 1.0 / v.z - 1.0 / sqrt( 1.52 * 1.52 - 1.0 + v.z * v.z ) );   // 28 mm of double glazing sets the sight line aside a little (Snell)
        float W = wA.z * 2.0, D = 4.2 + 2.4 * b; vec3 t = vec3( ( v.x > 0.0 ? W - P.x : - P.x ) / ( abs( v.x ) < 1e-4 ? 1e-4 : v.x ), ( v.y > 0.0 ? hi - P.y : - P.y ) / ( abs( v.y ) < 1e-4 ? 1e-4 : v.y ), D / v.z ); t = max( t, 0.0 );
        float T = min( t.x, min( t.y, t.z ) ); vec3 h = P + v * T;
        vec3 paint = mix( vec3( 0.80, 0.75, 0.68 ), vec3( 0.62, 0.53, 0.44 ), step( 0.6, a ) * step( t.z, T ) );
        if ( T == t.y ) paint = v.y > 0.0 ? vec3( 0.86, 0.84, 0.80 ) : vec3( 0.42, 0.29, 0.19 );
        else { paint *= mix( 0.72, 1.0, smoothstep( 0.0, 0.5, h.y ) ); if ( T == t.z ) { float o = abs( h.x - W * ( 0.3 + 0.4 * b ) ); if ( o < 1.0 && h.y < 0.78 ) paint = mix( vec3( 0.36, 0.30, 0.25 ), vec3( 0.50, 0.24, 0.14 ), step( 0.7, c ) ); else if ( o < 0.55 && h.y > 1.25 && h.y < 1.95 ) paint *= 0.45; } }
        float day = 0.028 + 0.21 * exp( - h.z / 1.7 ), lamp = ( step( 0.34, wHash( room + 5.0 ) ) * ( 0.16 + 0.46 * b * b ) + 0.03 ) * ( 0.55 + 0.45 * smoothstep( 0.0, hi, h.y ) );
        // curtains hang 0.12 m behind the glass: a beige drape drawn back at each end of the room, a white sheer beside it, here and there one drawn
        vec2 K = P.xy + v.xy / v.z * 0.12; float end = min( K.x + step( 0.55, b ) * 9.0, W - K.x + step( 0.62, wHash( room + 27.0 ) ) * 9.0 ), pleat = 0.86 + 0.14 * sin( K.x * 62.0 ) * ( 1.0 - smoothstep( 0.02, 0.06, px.x ) );
        float drape = 1.0 - smoothstep( 0.30, 0.31 + px.x, end - step( 0.90, a ) * 9.0 ), sheer = ( 1.0 - smoothstep( 0.62, 0.63 + px.x, end - step( a, 0.12 ) * 9.0 ) ) * 0.45;
        vec3 dayRoom = paint * day, eveRoom = paint * lamp; 
        dayRoom = mix( mix( dayRoom, vec3( 0.25, 0.245, 0.235 ) * pleat, sheer ), vec3( 0.150, 0.122, 0.092 ) * pleat, drape );
        eveRoom = mix( mix( eveRoom, vec3( 0.62 ) * lamp * pleat, sheer ), vec3( 0.40, 0.32, 0.24 ) * lamp * pleat, drape );
        float night = clamp( emissive.r / 0.55, 0.0, 1.0 ), F = 0.10 + 0.90 * pow( 1.0 - clamp( v.z, 0.0, 1.0 ), 5.0 );
        wRoom = ( dayRoom * ( 1.0 - night ) * 0.9 + eveRoom * mix( vec3( 1.0, 0.48, 0.17 ), vec3( 1.0, 0.66, 0.34 ), wHash( room + 9.0 ) ) * emissive.r * 1.7 ) * vec3( 0.86, 0.95, 0.96 ) * ( 1.0 - F );
      }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix( 0.42, mix( 0.04, 0.42, wDown ), wGlass );   // the ground mirrored below the horizon is soft: the picture of the sky has no true ground")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.0;")
      // no two panes hang perfectly true: each is a tenth of a degree or two out, and bows a little, so the sky breaks from one to the next
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ vec2 o = vec2( wHash( wPane + 3.0 ), wHash( wPane + 41.0 ) ) - 0.5, f = vec2( fract( wU * wA.y ) - 0.5, 0.0 ); normal = normalize( normal + ( viewMatrix * vec4( o.x + f.x * 0.5, o.y, o.x + f.x * 0.5, 0.0 ) ).xyz * 0.011 * wGlass ); }")
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
      if ( wSkyOn > 0.0 && wGlass > 0.0 ) { vec3 w = inverseTransformDirection( reflect( - geometryViewDir, normal ), viewMatrix ); radiance = mix( radiance, texture2D( wSky, vec2( atan( w.z, w.x ) * 0.15915494 + 0.5, asin( clamp( w.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5 ) ).rgb * envMapIntensity, wSkyOn * wGlass * ( 1.0 - wDown ) ); }`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = wRoom * wGlass;")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColor = mix( vec3( 0.04 ), vec3( 0.10 ), wGlass );   // four faces of glass: a tenth of the light straight on, all of it at a glance");
  });
}
