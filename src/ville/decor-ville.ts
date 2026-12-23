// Le décor de la ville qui n'a pas de jeu à lui, mais qui la rend vivante : la fontaine et son eau,
// le hameau au sud (deux maisons), le moulin près de l'étang, la barque, les rochers, les souches,
// les clôtures, les lanternes de la place, la fumée des cheminées l'hiver.

import * as THREE from 'three';
import { materiauEau } from './eau.ts';
import { modele } from './modeles.ts';
import { DECOR, FONTAINE, type Lieu, type Point } from './monde.ts';
import { planterArbres } from './monde-scene.ts';
import { eauQuiJaillit, fumee } from './particules.ts';
import type { Lampes } from './lampes.ts';
import type { Transparence } from './transparence.ts';

export const MODELES_DU_DECOR = ['fontaine', 'maison-bleue', 'maison-jaune', 'moulin', 'barque', 'rocher', 'souche', 'cloture', 'panneau-directions', 'meuble-lanterne'] as const;

export interface ContexteDecor {
  ville: THREE.Object3D;
  obstacles: Array<Point & { r: number }>;
  hiver: boolean;
  temps: { value: number };
  lampes: Lampes;
  /** Ce qui devient transparent quand il cache le personnage. */
  transparence: Transparence;
  poser(o: THREE.Object3D, axe: 'x' | 'y', voulu: number, x: number, z: number, cap: number): void;
}

/** Le point le plus haut d'un modèle posé : sa cheminée. */
function sommet(o: THREE.Object3D): THREE.Vector3 {
  const p = new THREE.Vector3();
  const haut = new THREE.Vector3(0, -Infinity, 0);
  o.updateMatrixWorld(true);
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    const pos = m.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (p.y > haut.y) haut.copy(p);
    }
  });
  return haut;
}

/** Les ailes du moulin : quatre cadres de bois et leur toile (le modèle n'en a pas : elles tournent). */
function ailes(longueur: number): THREE.Group {
  const bois = new THREE.MeshStandardMaterial({ color: 0x8a5b38, roughness: 0.85 });
  const toile = new THREE.MeshStandardMaterial({ color: 0xfff3dc, roughness: 0.9, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const barre = (l: number, h: number, x: number, y: number, z = 0): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.08), bois);
    m.position.set(x, y, z);
    aile.add(m);
  };
  let aile = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    aile = new THREE.Group();
    barre(0.14, longueur, 0, longueur / 2, 0.05);
    barre(0.06, longueur * 0.74, 0.74, longueur * 0.61);
    for (let k = 0; k < 5; k++) barre(0.76, 0.05, 0.37, longueur * (0.25 + k * 0.18));
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.7, longueur * 0.72), toile);
    t.position.set(0.37, longueur * 0.61, -0.03);
    aile.add(t);
    aile.rotation.z = (i * Math.PI) / 2;
    g.add(aile);
  }
  const moyeu = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.4, 14).rotateX(Math.PI / 2), bois);
  g.add(moyeu);
  return g;
}

export async function poserDecor(c: ContexteDecor): Promise<{ animer(t: number, dt: number): void }> {
  const m = Object.fromEntries(await Promise.all(MODELES_DU_DECOR.map(async (id) => [id, await modele(id)] as const)));
  const bouge: Array<(t: number, dt: number) => void> = [];
  const poser = (id: string, axe: 'x' | 'y', voulu: number, l: Lieu, r: number): THREE.Object3D | null => {
    const o = m[id]?.scene;
    if (!o) return null;
    c.poser(o, axe, voulu, l.x, l.z, l.cap);
    c.ville.add(o);
    c.obstacles.push({ x: l.x, z: l.z, r });
    return o;
  };

  // La fontaine : le bassin et la vasque pleins d'eau, et ce qui jaillit. (Son obstacle est déjà posé.)
  if (m.fontaine) {
    const d = FONTAINE.diametre;
    c.poser(m.fontaine.scene, 'x', d, 0, 0, 0);
    c.ville.add(m.fontaine.scene);
    const eau = materiauEau(c.temps, 'bassin', c.hiver);
    const nappe = (r: number, y: number): void => {
      const n = new THREE.Mesh(new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), eau);
      n.position.y = y;
      n.receiveShadow = true;
      c.ville.add(n);
    };
    nappe(d * 0.395, d * 0.18);
    nappe(d * 0.15, d * 0.605);
    c.ville.add(eauQuiJaillit(d, c.temps));
  }

  // Le hameau et le moulin. La maison bleue a sa porte sur le côté : un quart de tour la remet devant.
  const bleue = poser('maison-bleue', 'y', 6.6, { ...DECOR.maisonBleue, cap: DECOR.maisonBleue.cap - Math.PI / 2 }, 3);
  const jaune = poser('maison-jaune', 'y', 5.2, DECOR.maisonJaune, 2.9);
  for (const o of [bleue, jaune]) {
    if (!o) continue;
    c.transparence.ajouter(o);
    if (!c.hiver) continue;
    const f = fumee(c.temps);
    f.position.copy(sommet(o));
    c.ville.add(f);
  }
  const moulin = poser('moulin', 'y', 7.6, DECOR.moulin, 2.7);
  if (moulin) {
    const a = ailes(3.1);
    // Le moyeu sort juste sous le toit, devant.
    const { x, z, cap } = DECOR.moulin;
    const devant = 2.75;
    a.position.set(x + Math.sin(cap) * devant, 5.25, z + Math.cos(cap) * devant);
    a.rotation.order = 'YXZ';
    a.rotation.y = cap;
    c.ville.add(a);
    c.transparence.ajouter(moulin, [a]);
    bouge.push((_, dt) => (a.rotation.z -= dt * 0.55));
  }

  // La barque, amarrée près du ponton, qui se balance.
  const barque = m.barque?.scene;
  if (barque) {
    c.poser(barque, 'x', 3.4, DECOR.barque.x, DECOR.barque.z, DECOR.barque.cap);
    c.ville.add(barque);
    const y = barque.position.y - 0.12;
    const cap = barque.rotation.y;
    bouge.push((t) => {
      barque.position.y = y + Math.sin(t * 1.1) * 0.035;
      barque.rotation.set(Math.sin(t * 0.9) * 0.025, cap + Math.sin(t * 0.35) * 0.05, Math.sin(t * 1.3) * 0.035);
    });
  }
  poser('panneau-directions', 'y', 2.5, DECOR.panneau, 0.4);

  // Ce qui se répète : un seul dessin par modèle, quel que soit le nombre.
  const semer = (id: string, hauteur: number, places: ReadonlyArray<Point & { cap: number; taille: number }>, r: number): void => {
    const g = m[id];
    if (!g) return;
    c.ville.add(planterArbres(g, hauteur, places));
    if (r) for (const p of places) c.obstacles.push({ x: p.x, z: p.z, r: r * p.taille });
  };
  semer('rocher', 1.1, DECOR.rochers, 0.75);
  semer('souche', 0.75, DECOR.souches, 0.7);
  semer('cloture', 1, DECOR.clotures, 0);
  for (const p of DECOR.clotures)
    for (const k of [-0.55, 0, 0.55]) c.obstacles.push({ x: p.x + Math.sin(p.cap) * k, z: p.z + Math.cos(p.cap) * k, r: 0.25 });
  semer('meuble-lanterne', 3, DECOR.lanternes, 0.25);
  for (const l of DECOR.lanternes) c.lampes.ajouter({ x: l.x, y: 2.5, z: l.z, sol: 3.4 });

  return {
    animer(t, dt) {
      for (const b of bouge) b(t, dt);
    },
  };
}
