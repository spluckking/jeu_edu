// Les traces de pas dans la neige, derrière l'enfant : les dernières seulement, qui se comblent
// peu à peu. Un seul appel de dessin.

import * as THREE from 'three';

const NOMBRE = 70;

export interface Traces {
  racine: THREE.Object3D;
  /** Un pas ici, dans cette direction. */
  marquer(x: number, y: number, z: number, cap: number): void;
}

export function creerTraces(): Traces {
  // Une semelle : un ovale, un peu plus large devant.
  const forme = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x8fa6c4, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const racine = new THREE.InstancedMesh(forme, mat, NOMBRE);
  racine.frustumCulled = false;
  const vide = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < NOMBRE; i++) racine.setMatrixAt(i, vide);
  const poses: Array<{ x: number; y: number; z: number; cap: number }> = [];
  let cote = 1;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const haut = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  return {
    racine,
    marquer(x, y, z, cap) {
      cote = -cote;
      poses.push({ x: x + Math.cos(cap) * 0.13 * cote, y, z: z - Math.sin(cap) * 0.13 * cote, cap });
      if (poses.length > NOMBRE) poses.shift();
      poses.forEach((t, i) => {
        // Les plus anciennes rétrécissent : la neige les recouvre.
        const age = (poses.length - i) / NOMBRE;
        const k = age < 0.55 ? 1 : Math.max(0, (1 - age) / 0.45);
        racine.setMatrixAt(i, m.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(haut, t.cap), s.set(0.085 * k, 1, 0.15 * k)));
      });
      racine.instanceMatrix.needsUpdate = true;
    },
  };
}
