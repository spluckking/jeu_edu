// La carte de la ville : toute la ville vue de haut et de biais, comme dans le jeu (on reconnaît
// les bâtiments), photographiée dans la scène. Les lieux sont détourés d'un contour qui brille.
// Ici, la photo et la liste des lieux ; ce que l'enfant voit et touche est dans carte-ecran.ts.

import * as THREE from 'three';
import T from '../../content/ville/carte.json';
import { LIEUX as PIEGES } from '../dictee/pieges.ts';
import { BORDS, BUISSONS_MURES, DECOR, ETANG, LIEUX } from './monde.ts';

export interface LieuCarte {
  nom: string;
  x: number;
  z: number;
  /** Ce qui est à moins de r mètres (bâtiment, décor) est détouré sur la carte ; 0 : rien. */
  r: number;
}

/** Les lieux de la carte. La boulangerie n'est un « chantier » que tant qu'elle n'est pas construite. */
export function lieuxDeLaCarte(boulangerieConstruite: boolean): LieuCarte[] {
  const n = T.lieux;
  const mures = BUISSONS_MURES.reduce((s, b) => ({ x: s.x + b.x / BUISSONS_MURES.length, z: s.z + b.z / BUISSONS_MURES.length }), { x: 0, z: 0 });
  return [
    { nom: n.maison, ...LIEUX.maison, r: 5.5 },
    { nom: n.potager, ...LIEUX.potager, r: 5 },
    { nom: n.pommier, ...LIEUX.pommier, r: 3 },
    { nom: n.verger, ...LIEUX.verger, r: 4.5 },
    { nom: n.pepiniere, ...LIEUX.pepiniere, r: 5 },
    { nom: n.place, x: 0, z: 0, r: 3 },
    { nom: n.tableau, ...LIEUX.tableau, r: 1.6 },
    { nom: n.murDesMots, ...LIEUX.murDesMots, r: 2.5 },
    { nom: n.epicerie, ...LIEUX.epicerie, r: 5 },
    { nom: n.poste, ...LIEUX.poste, r: 5 },
    { nom: boulangerieConstruite ? n.boulangerie : n.chantier, ...LIEUX.boulangerie, r: 5 },
    { nom: PIEGES.double.nom, ...LIEUX.tour, r: 3 },
    { nom: PIEGES.mbp.nom, ...LIEUX.pont, r: 6.5 },
    { nom: n.etang, x: ETANG.x, z: ETANG.z, r: 16 },
    { nom: n.ponton, ...LIEUX.ponton, r: 3 },
    { nom: n.bois, x: -64, z: -24, r: 0 },
    { nom: n.mures, ...mures, r: 6 },
    { nom: n.fete, ...LIEUX.fete, r: 31 },
    { nom: n.moulin, ...DECOR.moulin, r: 4 },
    { nom: n.maisonJaune, ...DECOR.maisonJaune, r: 3.5 },
    { nom: n.maisonBleue, ...DECOR.maisonBleue, r: 3.5 },
  ].map(({ nom, x, z, r }) => ({ nom, x, z, r }));
}

/** Le lieu le plus proche de ce point, s'il est assez près (en mètres). */
export function lieuProche(lieux: readonly LieuCarte[], x: number, z: number, portee = 12): LieuCarte | null {
  let meilleur: LieuCarte | null = null;
  let d = portee;
  for (const l of lieux) {
    const e = Math.hypot(l.x - x, l.z - z);
    if (e < d) {
      d = e;
      meilleur = l;
    }
  }
  return meilleur;
}

/** L'angle de la vue : de haut, un peu de biais vers le nord (on voit les façades, au sud). */
const ANGLE = 0.95;
const SA = Math.sin(ANGLE);
/** Au nord, de quoi voir le haut des grands bâtiments (la grande roue). */
const MARGE_NORD = 10;

/** La ville en image, et le passage des mètres aux pixels de l'image (et retour). */
export interface Plan {
  toile: HTMLCanvasElement;
  /** Le contour lumineux des lieux, à poser sur la photo (même proportions, moitié moins fin). */
  contours: HTMLCanvasElement;
  /** Pixels de l'image par mètre. */
  ppm: number;
  /** La couleur du bord de la ville : elle continue autour de la carte vue de loin. */
  bord: string;
  versCarte(x: number, z: number): { x: number; y: number };
  versMonde(px: number, py: number): { x: number; z: number };
}

/** Photographie toute la ville, morceau par morceau (chaque morceau à la taille de l'écran), dans
 *  une grande image ; pixelsParMetre fixe la finesse. À appeler sans brouillard ni personnage. */
export function photographierLaVille(renderer: THREE.WebGLRenderer, scene: THREE.Scene, lieux: readonly LieuCarte[], pixelsParMetre = 16): Plan {
  const L = BORDS.xMax - BORDS.xMin;
  const haut = -BORDS.zMin * SA + MARGE_NORD;
  const bas = -BORDS.zMax * SA;
  const ppm = Math.min(pixelsParMetre, 4096 / L, 4096 / (haut - bas));
  const toile = document.createElement('canvas');
  toile.width = Math.round(L * ppm);
  toile.height = Math.round((haut - bas) * ppm);
  const g = toile.getContext('2d')!;
  const ecran = renderer.domElement;
  const tw = ecran.width;
  const th = ecran.height;
  const cam = new THREE.OrthographicCamera(-tw / 2 / ppm, tw / 2 / ppm, th / 2 / ppm, -th / 2 / ppm, 1, 500);
  cam.rotation.set(-ANGLE, 0, 0);
  const regard = new THREE.Vector3(0, -SA, -Math.cos(ANGLE));
  // Vu de biais, le décalage de profondeur des sols (berges, chemins) les ferait passer devant
  // l'eau : on l'enlève le temps de la photo (la caméra orthographique n'en a pas besoin).
  const decales: THREE.Material[] = [];
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    for (const x of Array.isArray(m) ? m : m ? [m] : []) {
      if (x.polygonOffset) {
        x.polygonOffset = false;
        decales.push(x);
      }
    }
  });
  const photographier = (dessin: CanvasRenderingContext2D, k: number): void => {
    for (let iy = 0; iy * th < toile.height; iy++) {
      for (let ix = 0; ix * tw < toile.width; ix++) {
        // Le point du sol au centre de ce morceau.
        const x = BORDS.xMin + (ix + 0.5) * (tw / ppm);
        const sCentre = haut - (iy + 0.5) * (th / ppm);
        cam.position.set(x, 0, -sCentre / SA).addScaledVector(regard, -200);
        cam.updateMatrixWorld();
        renderer.render(scene, cam);
        dessin.drawImage(ecran, ix * tw * k, iy * th * k, tw * k, th * k);
      }
    }
  };
  photographier(g, 1);
  for (const m of decales) m.polygonOffset = true;
  const [r = 207, v = 227, b = 176] = g.getImageData(4, toile.height - 5, 1, 1).data;
  const contours = detourer(scene, lieux, toile, (d, k) => photographier(d, k));
  return {
    toile,
    contours,
    ppm,
    bord: `rgb(${r}, ${v}, ${b})`,
    versCarte: (x, z) => ({ x: (x - BORDS.xMin) * ppm, y: (haut + z * SA) * ppm }),
    versMonde: (px, py) => ({ x: BORDS.xMin + px / ppm, z: (py / ppm - haut) / SA }),
  };
}

/** Le contour lumineux des lieux : on photographie une seconde fois la ville, avec seulement ce qui
 *  est près d'un lieu (bâtiments, décor, étang), tout en blanc sur fond noir, à moitié de la
 *  finesse ; puis on ne garde que le bord de ces formes, élargi, qui brille. */
function detourer(
  scene: THREE.Scene,
  lieux: readonly LieuCarte[],
  toile: HTMLCanvasElement,
  photographier: (d: CanvasRenderingContext2D, k: number) => void,
): HTMLCanvasElement {
  const K = 0.5;
  const w = Math.round(toile.width * K);
  const h = Math.round(toile.height * K);
  const masque = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const caches: THREE.Object3D[] = [];
  const sphere = new THREE.Sphere();
  scene.traverse((o) => {
    if (!o.visible) return;
    const mesh = o as THREE.Mesh;
    const dessine = mesh.isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints;
    if (!dessine) return;
    let garde = false;
    if (mesh.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      sphere.copy(mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld);
      garde = sphere.radius < 16 && lieux.some((l) => l.r > 0 && Math.hypot(sphere.center.x - l.x, sphere.center.z - l.z) < l.r);
    }
    if (!garde) {
      o.visible = false;
      caches.push(o);
    }
  });
  const fond = scene.background;
  const blanc = new THREE.MeshBasicMaterial({ color: 0xffffff });
  scene.background = new THREE.Color(0x000000);
  scene.overrideMaterial = blanc;
  photographier(masque.getContext('2d')!, K);
  scene.overrideMaterial = null;
  scene.background = fond;
  blanc.dispose();
  for (const o of caches) o.visible = true;

  // Le blanc devient une forme pleine (opaque), couleur crème.
  const m = masque.getContext('2d')!;
  const image = m.getImageData(0, 0, w, h);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    const plein = (px[i] ?? 0) > 60;
    px[i] = 255;
    px[i + 1] = 252;
    px[i + 2] = 230;
    px[i + 3] = plein ? 255 : 0;
  }
  m.putImageData(image, 0, 0);
  // Le bord : la forme élargie dans toutes les directions, moins la forme elle-même.
  const bord = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const b = bord.getContext('2d')!;
  for (let a = 0; a < 16; a++) {
    const t = (a / 16) * Math.PI * 2;
    b.drawImage(masque, Math.cos(t) * 3.5, Math.sin(t) * 3.5);
  }
  b.globalCompositeOperation = 'destination-out';
  b.drawImage(masque, 0, 0);
  // Il brille un peu.
  const contours = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = contours.getContext('2d')!;
  c.shadowColor = 'rgba(255, 196, 64, 1)';
  c.shadowBlur = 9;
  for (let i = 0; i < 3; i++) c.drawImage(bord, 0, 0);
  return contours;
}
