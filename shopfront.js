// The glazed fronts at street level and the windows of the podium storeys: glass that mirrors what stands before it, and behind it
// a room in true perspective. The bays, heights, doors and slats are the facade sheets' own (podium.js); what stands in the rooms is
// indicative. `yard` is the court and the plaza as seen from their middle, drawn once from the model itself (section.js): the glass
// round them shows the trees, the court and the shops across.
import * as THREE from "./vendor/three.module.min.js";
import { mirrored } from "./facade.js?v=4";

export const yard = { map: { value: null }, on: { value: 0 }, at: { value: new THREE.Vector4(20, 2.4, 27, 24) } };   // x, y, z of the middle, and how far off its walls are

// one mesh of many panes. x runs along the front so that x, up and outward are right-handed, as the shader expects
export function panes() {
  const pos = [], nor = [], at = [], room = [], idx = [];
  return {
    // a, b: ends on the plan; n: outward; y0..y1; floor, ceil: of the room behind; bay: width of a pane; wide: panes to a room; kind: 0 a shop, 1 a home or an office
    add(a, b, n, y0, y1, { floor = y0, ceil = y1, bay = 2, wide = 2, kind = 0, seed = 0 } = {}) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), up = (b[0] - a[0]) * n[1] - (b[1] - a[1]) * n[0] > 0, [p, q] = up ? [a, b] : [b, a], k = pos.length / 3;
      pos.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1], p[0], y1, p[1]);
      for (const [x, y] of [[0, y0], [len, y0], [len, y1], [0, y1]]) { nor.push(n[0], 0, n[1]); at.push(x, y - floor); room.push(bay, ceil - floor, seed + kind * 0.5, bay * wide); }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    },
    geometry() {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute("paneAt", new THREE.Float32BufferAttribute(at, 2)); g.setAttribute("paneRoom", new THREE.Float32BufferAttribute(room, 4)); g.setIndex(idx); return g;
    },
  };
}

// what the glass mirrors: the yard where the pane faces it, else the sky of the photograph, softened towards the ground
const HEAD = `varying vec3 gW; uniform samplerCube gYard; uniform float gYardOn, gSkyOn; uniform vec4 gYardAt; uniform sampler2D gSky; float gDown, gHere;
      float gHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }`;
const MIRROR = `#include <lights_fragment_maps>
      {
        vec3 w = inverseTransformDirection( reflect( - geometryViewDir, normal ), viewMatrix ), o = gW - gYardAt.xyz; float r = length( o.xz );
        o *= min( 1.0, gYardAt.w * 0.92 / max( r, 0.01 ) ); float b = dot( o, w ), far = - b + sqrt( max( 0.0, b * b - dot( o, o ) + gYardAt.w * gYardAt.w ) );   // to where the sight line meets the yard's far side
        if ( gSkyOn > 0.0 ) radiance = mix( radiance, mix( texture2D( gSky, vec2( atan( w.z, w.x ) * 0.15915494 + 0.5, asin( clamp( w.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5 ) ).rgb, vec3( 0.30, 0.26, 0.22 ), gDown ) * envMapIntensity, gSkyOn );
        radiance = mix( radiance, textureCube( gYard, o + w * far ).rgb, gYardOn * gHere );
      }`;
const uniforms = (sh) => Object.assign(sh.uniforms, { gYard: yard.map, gYardOn: yard.on, gYardAt: yard.at, gSky: mirrored.sky, gSkyOn: mirrored.on });
const FACING = "gDown = smoothstep( 0.06, -0.10, reflect( normalize( gW - cameraPosition ), gN ).y ); gHere = smoothstep( 0.0, 3.0, dot( gYardAt.xyz - gW, gN ) ) * ( 1.0 - smoothstep( gYardAt.w * 1.02, gYardAt.w * 1.24, length( gYardAt.xz - gW.xz ) ) );";

// glass over a room that is only drawn, not built
export function roomGlass(m) {
  m.customProgramCacheKey = () => "roomGlass";
  m.onBeforeCompile = (sh) => {
    uniforms(sh);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 paneAt; attribute vec4 paneRoom; varying vec3 gW; varying vec2 gP; varying vec4 gR;").replace("#include <project_vertex>", "#include <project_vertex>\ngW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; gP = paneAt; gR = paneRoom;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      ${HEAD} varying vec2 gP; varying vec4 gR; vec3 gRoom; vec2 gTilt;
      float gBox( vec2 p, vec2 a, vec2 b, vec2 w ) { vec2 q = smoothstep( a - w, a + w, p ) * ( 1.0 - smoothstep( b - w, b + w, p ) ); return q.x * q.y; }`)
      .replace("#include <map_fragment>", `
      {
        diffuseColor.rgb = vec3( 0.0 ); vec3 gN = normalize( cross( dFdx( gW ), dFdy( gW ) ) ), r = normalize( gW - cameraPosition ); if ( dot( gN, r ) > 0.0 ) gN = - gN;
        ${FACING}
        float kind = step( 0.45, fract( gR.z ) ), W = gR.w, H = gR.y, cell = floor( gP.x / W ), bay = floor( gP.x / gR.x ), px = clamp( length( fwidth( gP ) ), 1e-4, 0.5 );
        float a = gHash( vec2( cell, gR.z * 7.0 ) ), b = gHash( vec2( cell + 31.0, gR.z * 7.0 ) ), c = gHash( vec2( cell + 77.0, gR.z * 7.0 ) );
        gTilt = vec2( gHash( vec2( bay, gR.z + 3.0 ) ), gHash( vec2( bay, gR.z + 41.0 ) ) ) - 0.5;
        // the sight line, in the room's own measures: along, up, in. It is followed to the wall, floor or ceiling it meets
        vec3 v = vec3( r.x * gN.z - r.z * gN.x, r.y, max( - dot( r, gN ), 0.03 ) ), P = vec3( gP.x - cell * W, gP.y, 0.0 );
        P.xy += v.xy * 0.028 * ( 1.0 / v.z - 1.0 / sqrt( 1.3104 + v.z * v.z ) );
        float D = mix( 6.5 + 2.5 * b, 4.6 + 1.2 * b, kind ); vec3 s = vec3( v.x > 0.0 ? 1.0 : -1.0, v.y > 0.0 ? 1.0 : -1.0, 1.0 ), q = max( abs( v ), vec3( 1e-4 ) );
        vec3 t = max( vec3( 0.0 ), vec3( v.x > 0.0 ? W - P.x : P.x, v.y > 0.0 ? H - P.y : P.y, D ) / q ); float T = min( t.x, min( t.y, t.z ) ); vec3 h = P + v * T;
        float back = step( t.z, T ), flat_ = step( t.y, T ) * ( 1.0 - back ), side = 1.0 - max( back, flat_ ), pz = px * ( 1.0 + T * 0.5 );
        // walls: shelves with goods in a shop, a panel or a picture elsewhere
        vec3 wood = vec3( 0.40, 0.25, 0.15 ), pale = vec3( 0.80, 0.76, 0.69 ), wall = mix( pale, mix( wood, vec3( 0.36, 0.40, 0.34 ), step( 0.72, a ) ), back * step( 0.38, a ) );
        float u = mix( h.z, h.x, back ), shelf = h.y / 0.42, row = floor( shelf ), slot = floor( u / 0.31 ), g = gHash( vec2( slot + cell * 17.0, row + gR.z ) ), up = fract( shelf ) * 0.42;
        float rack = ( 1.0 - kind ) * step( 0.42, h.y ) * step( h.y, 2.1 ) * step( 0.03, fract( u / 1.2 ) );
        vec3 goods = mix( mix( vec3( 0.72, 0.66, 0.56 ), vec3( 0.46, 0.21, 0.12 ), step( 0.55, g ) ), mix( vec3( 0.16, 0.24, 0.28 ), vec3( 0.62, 0.48, 0.25 ), step( 0.88, g ) ), step( 0.75, g ) );
        float good = gBox( vec2( fract( u / 0.31 ) * 0.31, up ), vec2( 0.03, 0.02 ), vec2( 0.28 - 0.08 * g, 0.10 + 0.22 * g ), vec2( pz ) ) * step( 0.18, fract( g * 7.3 ) );
        vec3 kept = mix( wall * 0.62, goods, good ); kept = mix( kept, pale, smoothstep( 0.395 - pz, 0.395 + pz, up ) );
        wall = mix( wall, kept, rack * ( 1.0 - smoothstep( 0.06, 0.2, pz ) ) );
        wall = mix( wall, mix( vec3( 0.18, 0.15, 0.13 ), vec3( 0.55, 0.30, 0.16 ), c ), kind * back * gBox( h.xy, vec2( W * 0.3, 1.1 ), vec2( W * 0.3 + 0.9 + 0.5 * c, 1.9 ), vec2( pz ) ) );
        // ceiling with two lines of light, a floor that takes a little of them back
        float line = max( 1.0 - smoothstep( 0.05, 0.06 + pz, abs( h.x - W * 0.27 ) ), 1.0 - smoothstep( 0.05, 0.06 + pz, abs( h.x - W * 0.73 ) ) ) * step( 0.5, h.z ) * ( 1.0 - kind );
        vec3 floor_ = mix( vec3( 0.58, 0.54, 0.48 ), vec3( 0.34, 0.21, 0.13 ), max( kind, step( 0.6, b ) ) ), top = vec3( 0.80, 0.78, 0.74 );
        vec3 paint = mix( mix( wall, vec3( 0.68, 0.64, 0.58 ), side * ( 1.0 - kind ) * 0.5 ), v.y > 0.0 ? top : floor_, flat_ );
        paint *= 0.72 + 0.28 * smoothstep( 0.0, 0.5, min( min( h.x, W - h.x ), min( h.y, H - h.y ) ) + flat_ * 0.25 );   // shade in the corners
        float day = 0.050 + 0.30 * exp( - h.z / 1.5 ) + 0.085 * ( 1.0 - kind ), lamp = ( 0.30 + 0.34 * c ) * mix( 1.0, step( 0.36, a ) + 0.06, kind );
        vec3 inDay = paint * day * vec3( 1.0, 0.97, 0.92 ), inEve = paint * lamp; float shine = line * step( 0.0, v.y ) * flat_; inDay += shine * 0.85; inEve += shine * 1.5;
        float glow = ( 1.0 - smoothstep( 0.0, 0.5, abs( h.x - W * 0.27 ) ) + 1.0 - smoothstep( 0.0, 0.5, abs( h.x - W * 0.73 ) ) ) * flat_ * ( 1.0 - step( 0.0, v.y ) ) * ( 1.0 - kind ); inDay += glow * 0.05; inEve += glow * 0.10;
        // nearer than the wall: plinths with goods 1.1 m in, lamps hanging 2.2 m in; in a home its curtains behind the glass
        vec2 K = P.xy + v.xy / v.z * 1.1, L = P.xy + v.xy / v.z * 2.2; float inK = step( 1.1 / v.z, T ) * ( 1.0 - kind ), inL = step( 2.2 / v.z, T ) * ( 1.0 - kind ), m0 = W * ( 0.25 + 0.4 * c ), hi = 0.5 + 0.35 * a;
        float block = gBox( K, vec2( m0 - 0.62, 0.0 ), vec2( m0 + 0.62, hi ), vec2( px * 1.5 ) ) * inK, on = ( gBox( K, vec2( m0 - 0.42, hi ), vec2( m0 - 0.16, hi + 0.18 + 0.2 * b ), vec2( px * 1.5 ) ) + gBox( K, vec2( m0 + 0.02, hi ), vec2( m0 + 0.40, hi + 0.12 + 0.1 * a ), vec2( px * 1.5 ) ) ) * inK;
        inDay = mix( inDay, vec3( 0.74, 0.70, 0.63 ) * 0.21, block ); inEve = mix( inEve, vec3( 0.74, 0.70, 0.63 ) * lamp, block );
        vec3 ware = mix( vec3( 0.42, 0.17, 0.09 ), vec3( 0.15, 0.22, 0.24 ), step( 0.5, b ) ); inDay = mix( inDay, ware * 0.26, on ); inEve = mix( inEve, ware * lamp, on );
        vec2 l0 = L - vec2( W * 0.5, H - 0.95 ); float cord = gBox( l0, vec2( -0.008, 0.0 ), vec2( 0.008, 1.0 ), vec2( px * 1.5 ) ) * inL, bulb = ( 1.0 - smoothstep( 0.14 - px, 0.14 + px * 2.0, length( l0 ) ) ) * inL;
        inDay = mix( inDay * ( 1.0 - 0.7 * cord ), vec3( 0.95, 0.72, 0.42 ) * 0.8, bulb ); inEve = mix( inEve * ( 1.0 - 0.7 * cord ), vec3( 1.7, 1.3, 0.8 ), bulb );
        vec2 C = P.xy + v.xy / v.z * 0.12; float end = min( C.x, W - C.x ), pleat = 0.86 + 0.14 * sin( C.x * 62.0 ) * ( 1.0 - smoothstep( 0.02, 0.06, px ) ), drape = kind * ( 1.0 - smoothstep( 0.34, 0.35 + px, end ) ), sheer = kind * step( 0.55, b ) * 0.45 * ( 1.0 - smoothstep( W * 0.3, W * 0.3 + 0.01 + px, C.x ) );
        inDay = mix( mix( inDay, vec3( 0.26, 0.255, 0.245 ) * pleat, sheer ), vec3( 0.16, 0.135, 0.105 ) * pleat, drape ); inEve = mix( mix( inEve, vec3( 0.6 ) * lamp * pleat, sheer ), vec3( 0.40, 0.33, 0.25 ) * lamp * pleat, drape );
        float night = clamp( emissive.r, 0.0, 1.0 ), F = 0.09 + 0.91 * pow( 1.0 - clamp( v.z, 0.0, 1.0 ), 5.0 );
        gRoom = ( inDay * vec3( 0.88, 0.96, 0.96 ) * ( 1.0 - night ) + inEve * vec3( 1.0, 0.70, 0.42 ) * night * 1.05 ) * ( 1.0 - F );
      }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = 0.04;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.0;")
      // no two panes hang perfectly true, so what they mirror breaks from one to the next
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize( normal + ( viewMatrix * vec4( gTilt.x, gTilt.y, gTilt.x, 0.0 ) ).xyz * 0.012 );")
      .replace("#include <lights_fragment_maps>", MIRROR)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = gRoom;")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColor = vec3( 0.09 );");
  };
  return m;
}

// glass one really looks through, with the shop built behind it: it lets the light pass and lays its mirror picture over it
export function clearGlass(m) {
  m.customProgramCacheKey = () => "clearGlass"; m.premultipliedAlpha = true;
  m.onBeforeCompile = (sh) => {
    uniforms(sh);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 gW;").replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 gw = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\ngw = instanceMatrix * gw;\n#endif\ngW = ( modelMatrix * gw ).xyz; }");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\n${HEAD}`)
      .replace("#include <map_fragment>", `{ vec3 gN = normalize( cross( dFdx( gW ), dFdy( gW ) ) ), r = normalize( gW - cameraPosition ); if ( dot( gN, r ) > 0.0 ) gN = - gN; ${FACING}
        float z = - dot( r, gN ), F = 0.055 + 0.945 * pow( 1.0 - clamp( z, 0.0, 1.0 ), 5.0 ); diffuseColor = vec4( 0.0, 0.0, 0.0, clamp( F + 0.05, 0.0, 0.96 ) ); }`)
      .replace("#include <lights_fragment_maps>", MIRROR + "\nif ( ! gl_FrontFacing ) radiance *= 0.12;")   // seen from indoors it has only the dim room to mirror
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColor = vec3( 0.055 );")
      .replace("#include <premultiplied_alpha_fragment>", "");   // the mirror picture is light laid on top, not a share of the pane's colour
  };
  return m;
}
