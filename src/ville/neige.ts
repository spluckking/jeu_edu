// Les flocons qui tombent l'hiver : un nuage de points dans une boîte autour de l'enfant (ceux qui
// sortent de la boîte reviennent de l'autre côté), qui descendent doucement en se balançant.
// Un seul appel de dessin ; quelques milliers de nombres à bouger par image.

import * as THREE from 'three';

const LARGEUR = 56;
const HAUTEUR = 22;

/** Un flocon rond et flou, dessiné une fois. */
function flocon(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  d.addColorStop(0, 'rgba(255,255,255,1)');
  d.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Neige {
  racine: THREE.Points;
  animer(dt: number, temps: number, centre: { x: number; z: number }): void;
}

export function creerNeige(nombre = 1600): Neige {
  const pos = new Float32Array(nombre * 3);
  const phase = new Float32Array(nombre);
  const vitesse = new Float32Array(nombre);
  for (let i = 0; i < nombre; i++) {
    pos[i * 3] = (Math.random() - 0.5) * LARGEUR;
    pos[i * 3 + 1] = Math.random() * HAUTEUR;
    pos[i * 3 + 2] = (Math.random() - 0.5) * LARGEUR;
    phase[i] = Math.random() * Math.PI * 2;
    vitesse[i] = 0.7 + Math.random() * 0.6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 0.42, map: flocon(), transparent: true, depthWrite: false, color: 0xffffff });
  const racine = new THREE.Points(geo, mat);
  racine.frustumCulled = false;
  const ramener = (v: number, c: number): number => c + ((((v - c + LARGEUR / 2) % LARGEUR) + LARGEUR) % LARGEUR) - LARGEUR / 2;
  return {
    racine,
    animer(dt, temps, centre) {
      for (let i = 0; i < nombre; i++) {
        const k = i * 3;
        const p = phase[i]!;
        pos[k] = ramener(pos[k]! + Math.sin(temps * 0.8 + p) * 0.35 * dt, centre.x);
        pos[k + 2] = ramener(pos[k + 2]! + Math.cos(temps * 0.6 + p) * 0.25 * dt, centre.z);
        let y = pos[k + 1]! - vitesse[i]! * dt;
        if (y < 0) y += HAUTEUR;
        pos[k + 1] = y;
      }
      geo.attributes.position!.needsUpdate = true;
    },
  };
}
