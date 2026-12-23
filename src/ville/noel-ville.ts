// Le sapin de la place dans la ville : le modèle, ses boules et ses petites lumières, l'étoile, les
// cadeaux à son pied, le bonhomme de neige (l'hiver) ; et la carte où l'enfant choisit sa boule.
// Les règles sont dans noel.ts, les textes dans content/ville/noel.json.

import * as THREE from 'three';
import noel from '../../content/ville/noel.json';
import { aujourdhui } from '../dictee/leitner.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import type { PointInteret } from './dictee-ville.ts';
import type { EtatVille } from './etat.ts';
import { bouton, carte, creer, majuscule, remplir, texteALire } from './interface.ts';
import { modele } from './modeles.ts';
import type { Lieu } from './monde.ts';
import { ECHELLE_POINTS } from './particules.ts';
import { accrocher, boulesDuSapin, peutAccrocher, placeDeLaBoule } from './noel.ts';
import type { Transparence } from './transparence.ts';

const T = noel.textes;
export const MODELES_NOEL = ['sapin-noel', 'cadeaux', 'bonhomme-de-neige'] as const;
/** Hauteur du sapin ; son feuillage commence à cette part de la hauteur, et a ce rayon en bas. */
const HAUTEUR = 4.7;
const BAS = 0.27;
const RAYON = 1.42;

export interface ContexteNoel {
  points: PointInteret[];
  obstacles: Array<{ x: number; z: number; r: number }>;
  etat(): EtatVille;
  changer(e: EtatVille): void;
  occupe(oui: boolean): void;
  seanceFinie(): boolean;
  poser(o: THREE.Object3D, axe: 'x' | 'y', voulu: number, x: number, z: number, cap: number): void;
  ombres(o: THREE.Object3D): void;
  /** Le sapin devient transparent quand il cache le personnage. */
  transparence: Transparence;
  sapin: Lieu;
  cadeaux: Lieu;
  bonhomme: Lieu | null;
}

function etoile(): THREE.Mesh {
  const f = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.17 : 0.4;
    const a = (i * Math.PI) / 5;
    if (i) f.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    else f.moveTo(0, r);
  }
  const g = new THREE.ExtrudeGeometry(f, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 }).translate(0, 0, -0.04);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffb020, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.2 }));
}

/** Installe le sapin ; rend de quoi faire scintiller ses lumières (force : 0 le jour, 1 le soir). */
export async function installerNoel(ville: THREE.Object3D, c: ContexteNoel): Promise<{ animer(t: number, force: number): void }> {
  const [arbre, paquets, bonhomme] = await Promise.all(MODELES_NOEL.map((id) => modele(id)));
  const poserLa = (g: Awaited<ReturnType<typeof modele>> | undefined, l: Lieu | null, hauteur: number, r: number): void => {
    if (!g || !l) return;
    c.poser(g.scene, 'y', hauteur, l.x, l.z, l.cap);
    c.ombres(g.scene);
    ville.add(g.scene);
    c.obstacles.push({ x: l.x, z: l.z, r });
  };
  poserLa(arbre, c.sapin, HAUTEUR, 1.15);
  poserLa(paquets, c.cadeaux, 0.95, 0.6);
  poserLa(bonhomme, c.bonhomme, 1.9, 0.7);
  if (!arbre) return { animer() {} };

  const decor = new THREE.Group();
  decor.position.set(c.sapin.x, 0, c.sapin.z);
  decor.rotation.y = c.sapin.cap;
  ville.add(decor);
  c.transparence.ajouter(arbre.scene, [decor]);
  const surLeCone = (h: number, a: number, sorti = 1): THREE.Vector3 => {
    const r = RAYON * (1 - h) * sorti + 0.05;
    return new THREE.Vector3(Math.sin(a) * r, HAUTEUR * (BAS + h * (0.98 - BAS)), Math.cos(a) * r);
  };
  const pointe = etoile();
  pointe.position.y = HAUTEUR + 0.22;
  decor.add(pointe);

  // Les petites lumières : une guirlande en spirale, chacune clignote à son rythme.
  const N = 90;
  const lueurs = new THREE.BufferGeometry();
  lueurs.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: N }, (_, i) => surLeCone((i / N) * 0.96, i * 0.72, 1.14).toArray()).flat(), 3));
  const teintes = [0xffc43a, 0xff4a3a, 0x3fa8ff, 0xffe9b0].map((x) => new THREE.Color(x));
  lueurs.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: N }, (_, i) => teintes[i % teintes.length]!.toArray()).flat(), 3));
  lueurs.setAttribute('aPhase', new THREE.Float32BufferAttribute(Array.from({ length: N }, (_, i) => (i * 2.399) % 6.283), 1));
  const uTemps = { value: 0 };
  const uForce = { value: 0 };
  const mat = new THREE.PointsMaterial({ size: 0.29 * ECHELLE_POINTS, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTemps = uTemps;
    s.uniforms.uForce = uForce;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPhase;\nuniform float uTemps;\nvarying float vLueur;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLueur = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTemps * 2.2 + aPhase));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uForce;\nvarying float vLueur;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat dBille = length(gl_PointCoord - 0.5) * 2.0;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), smoothstep(0.34, 0.0, dBille) * 0.75);\nfloat coeur = smoothstep(0.5, 0.36, dBille);\nfloat halo = pow(max(0.0, 1.0 - dBille), 2.0) * (0.25 + 0.75 * uForce);\ndiffuseColor.a = max(coeur, halo) * mix(1.0, vLueur, 0.4 + 0.6 * uForce);',
      );
  };
  decor.add(new THREE.Points(lueurs, mat));

  const bille = new THREE.SphereGeometry(0.15, 18, 14);
  const attache = new THREE.CylinderGeometry(0.035, 0.045, 0.06, 8).translate(0, 0.165, 0);
  const matAttache = new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.4, roughness: 0.4 });
  const mats = new Map(noel.couleurs.map((k) => [k.id, new THREE.MeshStandardMaterial({ color: k.couleur, roughness: 0.18, metalness: 0.25, emissive: k.couleur, emissiveIntensity: 0.12 })]));
  const boules = new THREE.Group();
  decor.add(boules);
  let nouvelle = -1;
  let accrocheeA = 0;
  const dessinerLesBoules = (): void => {
    boules.clear();
    boulesDuSapin(c.etat().sapin, aujourdhui()).forEach((id, i) => {
      const { h, a } = placeDeLaBoule(i);
      const b = new THREE.Group();
      b.add(new THREE.Mesh(bille, mats.get(id) ?? mats.get('rouge')), new THREE.Mesh(attache, matAttache));
      b.position.copy(surLeCone(h, a, 1.04));
      c.ombres(b);
      boules.add(b);
    });
  };
  dessinerLesBoules();

  const point: PointInteret = {
    verbe: T.regarder,
    nom: T.nom,
    x: c.sapin.x,
    z: c.sapin.z,
    action: () => void decorer(),
  };
  const majPoint = (): void => {
    point.verbe = peutAccrocher(c.etat().sapin, aujourdhui(), c.seanceFinie()) === 'oui' ? T.decorer : T.regarder;
  };
  c.points.push(point);

  async function decorer(): Promise<void> {
    c.occupe(true);
    const f = creer('div', 'exercice-fond');
    document.body.append(f);
    const jour = aujourdhui();
    const possible = peutAccrocher(c.etat().sapin, jour, c.seanceFinie());
    if (possible !== 'oui') await carte(f, T.nom, possible === 'deja' ? T.deja : T.seance, ['D’accord']);
    else {
      const couleur = await new Promise<string>((ok) => {
        const s = creer('section', 'exercice');
        const grille = creer('div', 'grille-produits grille-boules');
        for (const k of noel.couleurs) {
          const b = bouton('produit', '');
          const image = creer('span', 'boule-noel');
          image.style.setProperty('--boule', k.couleur);
          b.append(image, creer('span', 'produit-nom', majuscule(k.nom)));
          b.addEventListener('click', () => ok(k.id));
          grille.append(b);
        }
        s.append(creer('p', 'exercice-titre', T.nom), texteALire(T.choisir), grille);
        f.replaceChildren(s);
      });
      const sapin = accrocher(c.etat().sapin, jour, couleur);
      if (sapin) {
        c.changer({ ...c.etat(), sapin });
        dessinerLesBoules();
        nouvelle = sapin.boules.length - 1;
        if (!bruitage.son('boule')) bruitage.ticket();
        confettis();
        const n = sapin.boules.length;
        const texte = n === 1 ? T.premiere : remplir(T.accrochee, { nombre: n });
        await carte(f, T.nom, texte, ['Super !']);
        accrocheeA = performance.now();
      }
    }
    f.remove();
    c.occupe(false);
  }

  let prochain = 0;
  return {
    animer(t, force) {
      uTemps.value = t;
      uForce.value = force;
      pointe.rotation.y = Math.sin(t * 0.6) * 0.5;
      const m = performance.now();
      if (m > prochain) {
        prochain = m + 1000;
        majPoint();
      }
      // La boule qu'on vient d'accrocher se balance un moment.
      const b = nouvelle >= 0 ? boules.children[nouvelle] : undefined;
      if (!b) return;
      const s = accrocheeA ? (m - accrocheeA) / 1000 : 0;
      const reste = Math.max(0, 1 - s / 4);
      b.rotation.z = Math.sin(s * 7) * 0.7 * reste;
      b.scale.setScalar(1 + reste * 0.35);
      if (accrocheeA && !reste) nouvelle = -1;
    },
  };
}
