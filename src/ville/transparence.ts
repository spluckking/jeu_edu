// Voir le personnage derrière les maisons et les arbres : ce qui le cache devient transparent, et
// redevient plein dès qu'il en sort (le calcul est dans cache-vue.ts).
//
// Un objet transparent est dessiné en deux fois : d'abord sa seule profondeur, puis ses couleurs.
// Sans ça, on verrait aussi ses murs du fond et l'intérieur du toit, dans le désordre. Il garde son
// ombre au sol. Les arbres sont dessinés en instances : celui qui cache est retiré du lot, et un
// arbre seul, transparent, prend sa place le temps qu'il faut.

import * as THREE from 'three';
import { profil, silhouette, silhouetteDArbre, voirATravers, type Point3, type Profil, type Silhouette } from './cache-vue.ts';

/** Ce qui reste visible de l'objet, de 0 à 1. */
const OPACITE = 0.3;
/** Plus petit que ça (en mètres), un objet ne cache pas le personnage : il reste plein. */
const HAUT_MIN = 1.9;
const LARGE_MIN = 1.2;

interface Cacheur {
  s: Silhouette;
  /** L'opacité du moment : 1, l'objet est plein (et dessiné comme d'habitude). */
  opacite: number;
  voulu: boolean;
  /** Plus dans la ville (un arbre du verger qui a grandi, un chantier fini) : on l'oublie. */
  parti(): boolean;
  /** Passe en transparent : rend les maillages à dessiner. */
  ouvrir(): THREE.Mesh[];
  /** Remet l'objet plein. */
  fermer(): void;
  maillages: THREE.Mesh[];
}

/** Le même matériau, prêt pour la transparence. (Material.clone oublie la neige, posée dans le
 *  shader, et copie le plan de coupe de la grande roue au lieu de le partager.) */
function versionTransparente(m: THREE.Material): THREE.Material {
  const t = m.clone();
  t.onBeforeCompile = m.onBeforeCompile;
  t.customProgramCacheKey = m.customProgramCacheKey;
  t.clippingPlanes = m.clippingPlanes;
  t.transparent = true;
  return t;
}
const enListe = (m: THREE.Material | THREE.Material[]): THREE.Material[] => (Array.isArray(m) ? m : [m]);

/** Ces matériaux sont gardés une fois faits : jetés, leur shader serait à refaire (une saccade). */
const profondeurs = new Map<THREE.Material, THREE.Material>();
/** La profondeur seule. Un peu en retrait, pour que les couleurs, juste après, passent devant. */
function profondeur(source: THREE.Material): THREE.Material {
  let p = profondeurs.get(source);
  if (!p) {
    p = new THREE.MeshBasicMaterial({
      colorWrite: false,
      // Rangé avec les objets transparents : après l'eau et les lumières, visibles au travers.
      transparent: true,
      side: source.side,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 2,
    });
    p.clippingPlanes = source.clippingPlanes;
    profondeurs.set(source, p);
  }
  return p;
}
const ORDRE = 10;

export interface Transparence {
  /** Un bâtiment, un manège, un arbre seul, déjà à sa place. avec : ce qui devient transparent en
   *  même temps sans compter dans sa forme (les ailes du moulin, qui tournent). */
  ajouter(o: THREE.Object3D, avec?: readonly THREE.Object3D[]): void;
  /** Des arbres en instances (planterArbres). */
  ajouterArbres(groupe: THREE.Object3D): void;
  /** Prépare tout ce qui attend, d'un coup, pendant le chargement ; dessiner : dessine toute la
   *  ville une fois, avec un exemplaire transparent de chaque sorte d'objet. */
  toutPreparer(dessiner: () => void): void;
  /** À chaque image. heros : null quand on ne le suit pas (dans la maison, sur la grande roue). */
  suivre(heros: Point3 | null, camera: Point3, dt: number): void;
  /** Tout redevient plein, d'un coup (la photo de la carte). */
  toutRemettre(): void;
}

export function creerTransparence(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, ville: THREE.Object3D): Transparence {
  let cacheurs: Cacheur[] = [];
  /** Ce qui reste à préparer (forme et shaders). Au départ, tout est fait derrière l'écran d'attente
   *  (toutPreparer) : un objet par image, une fois le jeu ouvert, faisait saccader les premiers pas.
   *  Ensuite, un par image, pour ce qui arrive en cours de partie (un chantier fini). */
  const attente: Array<{ ou: THREE.Vector3 | null; faire(): Cacheur | null }> = [];
  const v = new THREE.Vector3();
  const mat4 = new THREE.Matrix4();

  function maillagesDe(o: THREE.Object3D): THREE.Mesh[] {
    const r: THREE.Mesh[] = [];
    o.traverse((m) => {
      if (m instanceof THREE.Mesh) r.push(m);
    });
    return r;
  }

  function fermer(c: Cacheur): void {
    if (!c.maillages.length) return;
    c.fermer();
    c.maillages = [];
    c.opacite = 1;
  }

  /** Demande les shaders de cet objet transparent, sans le montrer : pas de saccade la première fois. */
  function chauffer(c: Cacheur): void {
    const lot = new THREE.Group();
    // Sans « add », qui sortirait les maillages de la ville.
    lot.children = c.ouvrir();
    renderer.compile(lot, camera, scene);
    c.fermer();
  }
  function preparerLePlusProche(pres: Point3): Cacheur | null {
    if (!attente.length) return null;
    // Les arbres (sans endroit : il y en a partout) passent en premier.
    const loin = ({ ou }: { ou: THREE.Vector3 | null }): number => (ou ? (ou.x - pres.x) ** 2 + (ou.z - pres.z) ** 2 : -1);
    let i = 0;
    for (let k = 1; k < attente.length; k++) if (loin(attente[k]!) < loin(attente[i]!)) i = k;
    return attente.splice(i, 1)[0]!.faire();
  }

  function regler(c: Cacheur): void {
    for (const m of c.maillages) for (const mat of enListe(m.material)) mat.opacity = c.opacite;
  }

  /** La forme d'un bâtiment, et comment le rendre transparent ; null s'il est trop petit pour cacher. */
  function preparerObjet(o: THREE.Object3D, avec: readonly THREE.Object3D[]): Cacheur | null {
    if (o.parent === null) return null;
    o.updateWorldMatrix(true, true);
    const formes = maillagesDe(o).map((m) => ({ pos: m.geometry.getAttribute('position'), suite: m.geometry.getIndex(), place: m.matrixWorld }));
    const sommets = new Float32Array(formes.reduce((n, f) => n + f.pos.count * 3, 0));
    const index = new Uint32Array(formes.reduce((n, f) => n + (f.suite ?? f.pos).count, 0));
    let ns = 0;
    let ni = 0;
    for (const { pos, suite, place } of formes) {
      const debut = ns / 3;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(place);
        sommets[ns++] = v.x;
        sommets[ns++] = v.y;
        sommets[ns++] = v.z;
      }
      const n = (suite ?? pos).count;
      for (let i = 0; i < n; i++) index[ni++] = debut + (suite ? suite.array[i]! : i);
    }
    const s = silhouette(sommets, index);
    if (s.haut < HAUT_MIN || Math.max(s.xMax - s.xMin, s.zMax - s.zMin) < LARGE_MIN) return null;
    let pleins: Array<[THREE.Mesh, THREE.Material | THREE.Material[]]> = [];
    let fonds: THREE.Mesh[] = [];
    const transparents = new Map<THREE.Material, THREE.Material>();
    const versTransparent = (m: THREE.Material): THREE.Material => {
      let t = transparents.get(m);
      if (!t) transparents.set(m, (t = versionTransparente(m)));
      return t;
    };
    const c: Cacheur = {
      s,
      opacite: 1,
      voulu: false,
      maillages: [],
      parti: () => o.parent === null,
      ouvrir() {
        const tous = [o, ...avec].flatMap(maillagesDe);
        pleins = tous.map((m) => [m, m.material]);
        fonds = tous.map((m) => {
          const fond = new THREE.Mesh(m.geometry, profondeur(enListe(m.material)[0]!));
          fond.renderOrder = ORDRE - 1;
          m.add(fond);
          m.material = Array.isArray(m.material) ? m.material.map(versTransparent) : versTransparent(m.material);
          m.renderOrder = ORDRE;
          return fond;
        });
        return tous;
      },
      fermer() {
        for (const [m, plein] of pleins) {
          m.material = plein;
          m.renderOrder = 0;
        }
        for (const f of fonds) f.removeFromParent();
        pleins = [];
        fonds = [];
      },
    };
    cacheurs.push(c);
    return c;
  }

  /** Les arbres d'une sorte : un seul profil, une silhouette par arbre. */
  function preparerArbres(groupe: THREE.Object3D): Cacheur | null {
    const centre = new THREE.Vector3();
    const premier = cacheurs.length;
    const taille = (m: THREE.Matrix4): number => v.setFromMatrixColumn(m, 0).length();
    /** Les matériaux transparents qui ne servent pas en ce moment, par matériau d'origine. */
    const libres = new Map<THREE.Material, THREE.Material[]>();
    /** Les parcelles d'une sorte d'arbre partagent leur géométrie, donc leur profil. */
    const profils = new Map<THREE.BufferGeometry, { p: Profil; echelle: number; centre: THREE.Vector3 }>();
    groupe.traverse((lot) => {
      if (!(lot instanceof THREE.InstancedMesh)) return;
      const pos = lot.geometry.getAttribute('position');
      const plein = lot.material as THREE.Material;
      const reserve = libres.get(plein) ?? [];
      libres.set(plein, reserve);
      let sorte = profils.get(lot.geometry);
      if (!sorte) {
        lot.geometry.computeBoundingBox();
        const milieu = lot.geometry.boundingBox!.getCenter(new THREE.Vector3());
        lot.getMatrixAt(0, mat4);
        centre.copy(milieu).applyMatrix4(mat4);
        const sommets = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(mat4);
          sommets.set([v.x - centre.x, v.y, v.z - centre.z], i * 3);
        }
        sorte = { p: profil(sommets), echelle: taille(mat4), centre: milieu };
        profils.set(lot.geometry, sorte);
      }
      for (let i = 0; i < lot.count; i++) {
        const place = new THREE.Matrix4();
        lot.getMatrixAt(i, place);
        centre.copy(sorte.centre).applyMatrix4(place);
        let seul: THREE.Mesh | null = null;
        let fond: THREE.Mesh | null = null;
        cacheurs.push({
          s: silhouetteDArbre(sorte.p, centre.x, centre.z, taille(place) / sorte.echelle),
          opacite: 1,
          voulu: false,
          maillages: [],
          parti: () => false,
          ouvrir() {
            seul = new THREE.Mesh(lot.geometry, reserve.pop() ?? versionTransparente(plein));
            fond = new THREE.Mesh(lot.geometry, profondeur(plein));
            for (const m of [seul, fond]) {
              m.matrixAutoUpdate = false;
              m.matrix.copy(place);
              ville.add(m);
            }
            seul.castShadow = lot.castShadow;
            seul.receiveShadow = lot.receiveShadow;
            seul.renderOrder = ORDRE;
            fond.renderOrder = ORDRE - 1;
            // Réduit à rien dans son lot, sans toucher aux autres arbres.
            lot.setMatrixAt(i, mat4.makeScale(0, 0, 0));
            lot.instanceMatrix.needsUpdate = true;
            return [seul];
          },
          fermer() {
            lot.setMatrixAt(i, place);
            lot.instanceMatrix.needsUpdate = true;
            if (seul) reserve.push(seul.material as THREE.Material);
            seul?.removeFromParent();
            fond?.removeFromParent();
            seul = fond = null;
          },
        });
      }
    });
    return cacheurs[premier] ?? null;
  }

  return {
    ajouter(o, avec = []) {
      attente.push({ ou: o.getWorldPosition(new THREE.Vector3()), faire: () => preparerObjet(o, avec) });
    },
    ajouterArbres(groupe) {
      attente.push({ ou: null, faire: () => preparerArbres(groupe) });
    },

    toutPreparer(dessiner) {
      const lot: Cacheur[] = [];
      while (attente.length) {
        const c = preparerLePlusProche({ x: 0, y: 0, z: 0 });
        if (c) lot.push(c);
      }
      for (const c of lot) c.ouvrir();
      dessiner();
      for (const c of lot) c.fermer();
    },

    suivre(heros, camera, dt) {
      const nouveau = preparerLePlusProche(heros ?? camera);
      if (nouveau) chauffer(nouveau);
      let partis = false;
      for (const c of cacheurs) {
        if (c.parti()) {
          partis = true;
          fermer(c);
          continue;
        }
        c.voulu = heros !== null && voirATravers(c.s, heros, camera, c.voulu);
        if (!c.voulu && !c.maillages.length) continue;
        if (c.voulu && !c.maillages.length) c.maillages = c.ouvrir();
        const but = c.voulu ? OPACITE : 1;
        c.opacite += (but - c.opacite) * (1 - Math.exp(-dt * 9));
        if (!c.voulu && c.opacite > 0.98) fermer(c);
        else regler(c);
      }
      if (partis) cacheurs = cacheurs.filter((c) => !c.parti());
    },

    toutRemettre() {
      for (const c of cacheurs) {
        c.voulu = false;
        fermer(c);
      }
    },
  };
}
