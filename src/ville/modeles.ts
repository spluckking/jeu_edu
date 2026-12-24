// Le chargement des modèles Tripo de la ville (public/modeles/*.glb). Chaque fichier n'est lu et
// décodé qu'une fois ; chaque demande rend une copie neuve, à l'échelle 1 (la géométrie, les
// textures et les matériaux sont partagés entre les copies). Au lancement, tout ce qui sera posé
// est demandé d'un coup, au lieu d'attendre chaque modèle avant de demander le suivant.

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloner } from 'three/addons/utils/SkeletonUtils.js';

const chargeur = new GLTFLoader();
const charges = new Map<string, Promise<GLTF | null>>();
/** Ce qu'on fait à chaque modèle, une seule fois, à son arrivée (la neige sur ses matériaux…). */
let aLArrivee: (id: string, g: GLTF) => void = () => {};

export function preparerLesModeles(f: (id: string, g: GLTF) => void): void {
  aLArrivee = f;
}

/** Une fois la texture dans la carte graphique, son image d'origine ne sert plus : on rend la
 *  mémoire (3 Mo par image de 1024 pixels). Si la carte graphique perd tout (tablette longtemps en
 *  veille), la ville se relance : voir « webglcontextrestored » dans main.ts. */
function libererLesImages(racine: THREE.Object3D): void {
  racine.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material])
      for (const t of Object.values(m as THREE.Material))
        if (t instanceof THREE.Texture && t.image instanceof ImageBitmap)
          t.onUpdate = () => {
            t.onUpdate = null;
            (t.image as ImageBitmap).close();
          };
  });
}

/** Ces modèles ont été exportés tournés d'un quart de tour : sans ceci, le personnage marche de côté.
 *  Tous les autres regardent vers +x. */
const DE_COTE = new Set(['enfant-bonnet']);
function redresser(g: GLTF): void {
  const pivot = new THREE.Group();
  pivot.rotation.y = Math.PI / 2;
  pivot.add(...g.scene.children);
  g.scene.add(pivot);
}

function charger(id: string): Promise<GLTF | null> {
  let p = charges.get(id);
  if (!p) {
    p = chargeur
      .loadAsync(`${import.meta.env.BASE_URL}modeles/${id}.glb`)
      .then((g) => {
        if (DE_COTE.has(id)) redresser(g);
        aLArrivee(id, g);
        libererLesImages(g.scene);
        return g;
      })
      .catch(() => {
        // Raté (réseau, fichier absent) : on pourra réessayer plus tard.
        charges.delete(id);
        return null;
      });
    charges.set(id, p);
  }
  return p;
}

/** Une copie neuve de ce modèle, avec ses animations ; null s'il n'existe pas. */
export async function modele(id: string): Promise<GLTF | null> {
  const g = await charger(id);
  return g && { ...g, scene: cloner(g.scene) as GLTF['scene'] };
}

/** Demande tous ces modèles d'un coup. avance(fait, total) : pour la barre de l'écran d'attente. */
export function precharger(ids: readonly string[], avance: (fait: number, total: number) => void = () => {}): Promise<void> {
  const uniques = [...new Set(ids)];
  let fait = 0;
  return Promise.all(
    uniques.map((id) =>
      charger(id).then(() => {
        fait++;
        avance(fait, uniques.length);
      }),
    ),
  ).then(() => undefined);
}
