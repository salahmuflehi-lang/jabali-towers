// The furniture and the play pieces of the open air as real models. The basketball hoop, sunbed, umbrella, armchair and bar stool were
// made by horrd (horrd.com) and given to the public domain (CC0 1.0); the three play pieces are this project's own, built from the
// points of the ground floor sheet by jabali-test/amen-tools (seen from above they are the sheet's; heights and colours are
// indicative). Every kind is held twice, in full and light: whatever stands near the visitor is drawn in full, the rest light.
// Until the models have come, and from far off, the simple shapes of podium.js stand in their place.
import * as THREE from "./vendor/three.module.min.js";
import { readModels, gather, dressModels, outFile } from "./gymkit.js?v=2";

// where the play pieces stand, in the site's metres, and their logs (from, to, radius) for the view from far off and for walking round
export const PLAY = { floor: [[18.09,19.36],[16.53,19.36],[16.4,19.35],[16.27,19.34],[16.15,19.31],[16.02,19.27],[15.9,19.22],[15.79,19.16],[15.68,19.09],[15.58,19.02],[15.48,18.93],[15.39,18.84],[15.31,18.73],[15.24,18.62],[12.48,13.95],[12.42,13.84],[12.37,13.73],[12.33,13.61],[12.3,13.48],[12.28,13.36],[12.27,13.23],[12.27,13.1],[12.28,12.98],[12.31,12.85],[12.34,12.73],[12.38,12.61],[12.44,12.5],[14.69,8.19],[14.75,8.07],[14.83,7.96],[14.92,7.85],[15.02,7.76],[15.12,7.67],[15.24,7.6],[15.36,7.53],[15.48,7.48],[15.61,7.44],[15.74,7.41],[15.88,7.39],[16.02,7.38],[20.81,7.38],[21.02,7.4],[21.19,7.43],[21.31,7.47],[21.43,7.52],[21.55,7.58],[21.66,7.65],[21.76,7.72],[21.86,7.81],[21.95,7.91],[22.03,8.01],[22.1,8.12],[23.31,10.16],[23.37,10.28],[23.42,10.4],[23.46,10.53],[23.49,10.66],[23.51,10.79],[23.51,10.93],[23.51,11.06],[23.49,11.19],[23.46,11.32],[23.42,11.45],[23.37,11.57],[20.03,18.51],[19.97,18.62],[19.9,18.73],[19.82,18.84],[19.73,18.93],[19.64,19.02],[19.53,19.09],[19.42,19.16],[19.31,19.22],[19.19,19.27],[19.06,19.31],[18.94,19.34],[18.81,19.35],[18.68,19.36]],
  climb: [16.291,10.357], teepee: [15.908,16.27], plane: [18.69,12.879,0.5883],
  logs: [[-0.441,2.42,-1.746,0.952,0.92,0.37,0.06],[-1.808,1.1,-0.044,0.282,1.98,-1.279,0.06],[-1.923,0.4,-0.326,0.67,0.74,0.335,0.06],[-1.129,1.95,-1.014,0.706,0.95,0.556,0.06],[0.088,1.88,-0.776,1.817,0.86,-2.399,0.06],[-0.609,0.06,-0.335,0.811,1.696,-0.503,0.06],[0.265,0.52,0.291,-1.005,0.44,2.487,0.06],[-1.041,0.36,1.834,-0.141,0.28,3.052,0.06],[1.764,0.0,-1.958,1.564,1.02,-2.188,0.056],[0.026,0.0,-1.261,0.026,2.3,-1.261,0.056],[-1.499,0.0,-0.106,-1.499,1.42,-0.106,0.056],[0.758,0.0,-0.106,0.758,1.36,-0.106,0.056],[0.335,0.0,0.379,0.335,1.42,0.379,0.056],[-0.961,0.0,2.143,-0.961,0.62,2.143,0.056],[-0.379,0.0,2.91,-0.379,0.46,2.91,0.056],[0.366,-0.02,-1.433,0.025,2.85,-0.097,0.075],[-1.424,-0.02,-0.392,-0.096,2.85,-0.027,0.075],[-0.375,-0.02,1.433,-0.025,2.85,0.097,0.075],[1.433,-0.02,0.392,0.096,2.85,0.026,0.075]] };   // the first fifteen are the climbing frame's, measured from where it stands, the last four the other's

// list: [name, x, y, z, turn]; make: the maker of an outdoor surface; simple: what is hidden once the models are there
export function buildOutdoor({ group, make, small, list, simple }) {
  const all = new THREE.Group(), by = {}, sets = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), last = new THREE.Vector3(1e9, 0, 0);
  for (const [name, x, y, z, rot = 0] of list) (by[name] ||= []).push({ p: [x, y, z], m: new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromAxisAngle(UP, rot), ONE), near: false });
  let asked = false, ready = false; all.visible = false; all.name = "outdoor";
  async function load(prepare) {
    if (asked) return; asked = true;
    try {
      const files = await Promise.all((small ? [true] : [false, true]).map((light) => readModels(outFile(light)))), H = files[0], names = [...new Set(Object.values(H.models).flatMap((L) => L.map((g) => g.m)))], mats = await dressModels(H, make, small, names);
      for (const name of Object.keys(by)) files.forEach((F, i) => { const light = small || i === 1;
        for (const [m, g] of gather(F, [[name, 0, 0, 0]], null)) { const o = new THREE.InstancedMesh(g, mats[m], by[name].length); o.name = "out:" + name + (light ? ":light" : ""); o.count = 0; o.castShadow = o.receiveShadow = true; o.userData = { name, light }; all.add(o); sets.push(o); } });
      sort(new THREE.Vector3(0, 60, 0)); group.add(all); prepare?.(all); setTimeout(() => (ready = true), small ? 900 : 500);
    } catch { /* nothing lost: the simple ones stay */ }
  }
  const reach = (name) => (name === "climb" || name === "teepee" || name === "plane" || name === "hoop" ? 34 : 17);   // how near a piece is drawn in full
  function sort(at) {
    last.copy(at); if (!small) for (const [name, L] of Object.entries(by)) for (const e of L) e.near = Math.hypot(at.x - e.p[0], at.y - e.p[1], at.z - e.p[2]) < reach(name) + (e.near ? 2 : 0);
    for (const o of sets) { let n = 0; for (const e of by[o.userData.name]) if (small || e.near !== o.userData.light) o.setMatrixAt(n++, e.m); o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; if (n) o.computeBoundingSphere(); }
  }
  // at: the visitor's eye; on: the open air is looked at from here
  function tick(at, on) {
    if (!ready) return; const show = on && Math.abs(at.y) < 170; if (all.visible !== show) { all.visible = show; for (const o of simple) o.visible = !show; }
    if (show && last.distanceToSquared(at) > 2.2) sort(at);
  }
  return { load, tick, group: all, get ready() { return ready; } };
}
