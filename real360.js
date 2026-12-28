// The realistic rooms of the walk inside: AI renders of the 3D model, made as 360 degree pictures from spots in each
// type of home. The walk shows a glowing ring on the floor at each spot; a visitor who stops on one sees the 3D room
// turn into the rendered one, lined up with it, and walks out of it back into the model.
// The pictures are made in render360/ (see HOW-TO.md there) and copied to media/real/: <id>.jpg 6144 x 3072 and
// <id>-4k.jpg 4096 x 2048 for phones. They are indicative: layout, furniture and finishes come from the 3D model.
import * as THREE from "./vendor/three.module.min.js";

// by "<tower index>:<type of home>", the spots of the home the walk opens for that type.
// pos: where the picture was taken (world metres, x and z); yaw: the bearing at the middle of the picture,
// measured as atan2(dx, -dz); name: the room, as a text key; pic: whose picture it uses, if not its own; flip: mirrored
export const REAL = {
  "1:studio": [
    // Off until rendered again: these three pictures show the studio before it was furnished to sheet A-806.
    // { id: "studio", name: "rStudio", pos: [-11.84, -14.97], yaw: -2.518 },
    { id: "studio-bath", name: "rBath", pos: [-10.52, -16.83], yaw: 1.612 },
    // { id: "studio-balcony", name: "rBalcony", pos: [-14.26, -9.69], yaw: -2.712 },
    // { id: "studio-kitchen", name: "rKitchen", pos: [-11.91, -16.98], yaw: 0.471, look: -1.85 },
  ],
  "1:1br": [
    { id: "living", name: "rLiving", pos: [5.6, -26.5], yaw: 2.271 },
    { id: "bedroom", name: "rBedroom", pos: [4.82, -22.29], yaw: 2.095 },
    { id: "balcony", name: "rBalcony", pos: [10.02, -23.54], yaw: 2.001 },
    { id: "1br-bath", name: "rBath", pos: [2.11, -22.6], yaw: 3.271 },
    { id: "1br-kitchen", name: "rKitchen", pos: [3.35, -24.83], yaw: -0.822, look: -0.812 },
  ],
  // The other three one-bedroom homes of the floor are this one mirrored (the plans agree to a few centimetres), so
  // they use its pictures, flipped where the home is. Their windows are left open: the view through them is the live one.
  "1:1br-b": [
    { id: "living-b", pic: "living", name: "rLiving", pos: [-10.69, -33.96], yaw: -1.412, flip: true, open: true },
    { id: "bedroom-b", pic: "bedroom", name: "rBedroom", pos: [-13.37, -30.62], yaw: -1.236, flip: true, open: true },
    { id: "1br-bath-b", pic: "1br-bath", name: "rBath", pos: [-11.37, -28.77], yaw: -2.412, flip: true },
    { id: "1br-kitchen-b", pic: "1br-kitchen", name: "rKitchen", pos: [-10.48, -31.17], yaw: 1.681, look: 1.671, flip: true, open: true },
  ],
  "1:1br-c": [
    { id: "living-c", pic: "living", name: "rLiving", pos: [-15.98, -22.42], yaw: -0.871, open: true },
    { id: "bedroom-c", pic: "bedroom", name: "rBedroom", pos: [-15.2, -26.62], yaw: -1.047, open: true },
    { id: "1br-bath-c", pic: "1br-bath", name: "rBath", pos: [-12.49, -26.32], yaw: 0.13 },
    { id: "1br-kitchen-c", pic: "1br-kitchen", name: "rKitchen", pos: [-13.73, -24.08], yaw: 2.32, look: 2.329, open: true },
  ],
  "1:1br-d": [
    { id: "living-d", pic: "living", name: "rLiving", pos: [0.31, -14.95], yaw: 1.73, flip: true, open: true },
    { id: "bedroom-d", pic: "bedroom", name: "rBedroom", pos: [2.98, -18.29], yaw: 1.906, flip: true, open: true },
    { id: "1br-bath-d", pic: "1br-bath", name: "rBath", pos: [0.98, -20.14], yaw: 0.73, flip: true },
    { id: "1br-kitchen-d", pic: "1br-kitchen", name: "rKitchen", pos: [0.1, -17.74], yaw: -1.46, look: -1.47, flip: true, open: true },
  ],
  "0:2br": [
    { id: "2br-living", name: "rLiving", pos: [-26.61, 29.66], yaw: -1.568 },
    { id: "2br-bedroom", name: "rBedroom", pos: [-29.21, 26.26], yaw: 1.572 },
    { id: "2br-bed2", name: "rBed2", pos: [-26.71, 22.66], yaw: -1.568 },
    { id: "2br-bath", name: "rBath", pos: [-24.64, 21.86], yaw: 0.842 },
    { id: "2br-bath2", name: "rBath", pos: [-25.39, 27.26], yaw: -0.742 },
    { id: "2br-kitchen", name: "rKitchen", pos: [-26.41, 31.66], yaw: -3.142, look: -3.142 },
    { id: "2br-balcony", name: "rBalcony", pos: [-31.91, 29.66], yaw: -1.572 },
  ],
  "0:3br": [
    { id: "3br-living", name: "rLiving", pos: [-27.21, 18.06], yaw: -1.568 },
    { id: "3br-bedroom", name: "rBedroom", pos: [-27.91, 9.46], yaw: -0.258 },
    { id: "3br-bed2", name: "rBed2", pos: [-24.71, 9.36], yaw: 2.342 },
    { id: "3br-bed3", name: "rBed3", pos: [-20.71, 12.66], yaw: 0.002 },
    { id: "3br-bath", name: "rBath", pos: [-28.91, 13.21], yaw: -2.442 },
    { id: "3br-bath2", name: "rBath", pos: [-20.01, 15.88], yaw: 2.342 },
    { id: "3br-kitchen", name: "rKitchen", pos: [-22.91, 17.36], yaw: 1.242, look: 1.242 },
    { id: "3br-balcony", name: "rBalcony", pos: [-31.91, 16.86], yaw: -1.572 },
  ],
};

// out on the podium (out: true): each has a small second picture, <id>-light.jpg, that says how the light of the 3D model
// changes there from midday to dusk and to night; made by render360/light.mjs
REAL.deck = [
  { id: "pod-pool", name: "rPool", pos: [37.15, -0.82], yaw: -0.107, out: true },
  { id: "pod-bar", name: "rBar", pos: [28.31, -19.04], yaw: 2.4, out: true },
  { id: "pod-garden", name: "rGarden", pos: [0.09, 3.05], yaw: 0.896, out: true, link: "deck:club" },
  { id: "pod-west", name: "rWest", pos: [-22.61, -4.01], yaw: 2.08, out: true },
  { id: "pod-se", name: "rSE", pos: [-0.65, 36.91], yaw: 0.423, out: true },
  { id: "pod-nw", name: "rNW", pos: [-12.18, -45.91], yaw: 2.026, out: true },
  { id: "pod-sw", name: "rSW", pos: [-32.76, 41.15], yaw: 0, out: true },
  { id: "pod-lounge", name: "rLounge", pos: [22.08, -21.62], yaw: 1.523, out: true },
  { id: "pod-loungers", name: "rLoungers", pos: [33.54, -14.11], yaw: 2.812, out: true },
  { id: "pod-pergola", name: "rPergola", pos: [-26.3, 2], yaw: 1.571, out: true },
];

// down on the plaza, between the shops
REAL.plaza = [
  { id: "gf-court", name: "rCourt", pos: [20, 31.2], yaw: -1.292, out: true },
  { id: "gf-play", name: "rPlay", pos: [26.5, 11], yaw: -2.007, out: true },
  { id: "gf-swing", name: "rSwing", pos: [12.2, 16.4], yaw: 0.821, out: true, link: "plaza:lobby" },
  { id: "gf-benches", name: "rBench", pos: [30.5, 8.5], yaw: -1.961, out: true },
];

// every spot of a tower's floor, whichever home it is in
export const realOf = (tower) => Object.keys(REAL).filter((k) => k === tower || k.startsWith(tower + ":")).flatMap((k) => REAL[k].map((s) => ({ ...s, home: k })));

const cache = new Map();
const picUrl = (spot, maxSize) => `media/real/${spot.pic || spot.id}${maxSize >= 8192 && Math.min(innerWidth, innerHeight) > 600 ? "" : "-4k"}.jpg?v=14`;
// lets go of a picture that is no longer near the visitor
export function realDrop(spot, maxSize) { const url = picUrl(spot, maxSize); cache.get(url)?.then((t) => t.dispose()); cache.delete(url); }
// the picture of a spot, as a texture; phones and small screens get the lighter one
export function realPic(spot, maxSize) {
  const url = picUrl(spot, maxSize);
  if (!cache.has(url)) cache.set(url, new Promise((ok, no) => new THREE.TextureLoader().load(url, (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; (t.image.decode?.() ?? Promise.resolve()).catch(() => {}).then(() => ok(t));   // unpacked before it is shown, so the fade does not stutter
  }, undefined, (e) => { cache.delete(url); no(e); })));
  return cache.get(url);
}
// how the light changes on an outdoor spot's picture through the day
export const realGlow = (spot) => new Promise((ok, no) => new THREE.TextureLoader().load(`media/real/${spot.id}-light.jpg?v=6`, (t) => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; ok(t); }, undefined, no));

// From above: the same kind of render, seen from straight overhead (made by render360/overhead.mjs). t0 and t1 are one floor of a
// tower, w by h metres round its middle; site is the podium and the ground floor together, round x and z.
export const TOP = { t0: { w: 35.4, h: 40.8 }, t1: { w: 35.4, h: 40.8 }, site: { w: 131, h: 105, x: 25.4, z: -3 } };
const pic = (url, setup) => new Promise((ok, no) => new THREE.TextureLoader().load(url, (t) => { setup(t); (t.image.decode?.() ?? Promise.resolve()).catch(() => {}).then(() => ok(t)); }, undefined, no));
export const topPic = (name) => Promise.all([
  pic(`media/real/top-${name}.jpg?v=1`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }),
  pic(`media/real/top-${name}-light.jpg?v=1`, (t) => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }),
]);
