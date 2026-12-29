// The picture on every TV of the model: the project's own view of the two towers at sunset (media/tv.webp, made from
// media/r-tower.jpg). It is fetched once and shared by the homes and the games room. To change it, replace that one file.
import * as THREE from "./vendor/three.module.min.js";

let pic = null;
export const tvPicture = () => {
  if (pic) return pic;
  pic = new THREE.TextureLoader().load("media/tv.webp?v=1"); pic.colorSpace = THREE.SRGBColorSpace; pic.anisotropy = 8;
  return pic;
};
export const pane = new THREE.PlaneGeometry(1, 1);   // faces +z, the picture filling it once
// lit from within, like a screen that is on: the light of the room only adds a faint shine
export const tvLook = () => ({ color: "#0c0c0d", emissive: "#ffffff", emissiveMap: tvPicture(), emissiveIntensity: 0.9, roughness: 0.3, envMapIntensity: 0.25, own: true });
