// La tortue en 3D (modèle « tortue ») : ses gestes, sa marche, sa taille, ce qu'elle porte ; et ses
// affaires (modèle « tortue-objets » : l'enclos, la cabane, la bassine, le coffre de Rose…), un objet
// par nœud. Les deux sont faits par scripts/blender/tortue.py. Ici, l'avant est vers +z.

import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { Gestes } from './gestes.ts';
import { modele } from './modeles.ts';

/** Du museau à la queue, sur le modèle. */
const LONGUEUR_MODELE = 1.415;
/** Le bout du museau quand elle mange, devant son milieu (pour une tortue d'un mètre). */
export const MUSEAU = 0.52;

export type GesteTortue = 'attente' | 'marche' | 'manger' | 'contente' | 'rentree' | 'dormir' | 'bain' | 'pousser' | 'bailler';

/** L'angle le plus court d'un cap à l'autre. */
export const tournant = (de: number, vers: number): number => Math.atan2(Math.sin(vers - de), Math.cos(vers - de));

export class Tortue3D {
  readonly racine = new THREE.Group();
  private readonly gestes: Gestes;
  private readonly corps: THREE.Object3D;
  private readonly tete: THREE.Object3D | null;
  /** De la place d'un accessoire sur le modèle à sa place sur l'os de la tête. */
  private readonly versLaTete = new THREE.Matrix4();
  private porte: THREE.Object3D | null = null;
  private fond: GesteTortue = 'attente';
  private but: { x: number; z: number; cap: number | null; vitesse: number; fini: () => void } | null = null;
  private taille = 0.5;
  private voulue = 0.5;

  constructor(g: GLTF, longueur: number, ombres: (o: THREE.Object3D) => void) {
    this.corps = g.scene;
    this.corps.rotation.y = -Math.PI / 2;
    this.racine.add(this.corps);
    this.corps.updateMatrixWorld(true);
    this.tete = this.corps.getObjectByName('tete') ?? null;
    if (this.tete) this.versLaTete.copy(this.tete.matrixWorld).invert().multiply(this.corps.matrixWorld);
    this.corps.traverse((o) => {
      // Les pattes et la tête sortent de la boîte calculée au repos.
      if (o instanceof THREE.SkinnedMesh) o.frustumCulled = false;
    });
    ombres(this.corps);
    this.gestes = new Gestes(this.corps, g.animations);
    this.gestes.boucle('attente', 0);
    this.longueur = longueur;
  }

  get longueur(): number {
    return this.taille;
  }
  set longueur(l: number) {
    this.taille = this.voulue = l;
    this.racine.scale.setScalar(l / LONGUEUR_MODELE);
  }
  /** Elle grandit sous nos yeux, en une seconde. */
  grandir(l: number): void {
    this.voulue = l;
  }

  /** Ce qu'elle porte (un objet de ses affaires), ou rien. */
  porter(o: THREE.Object3D | null): void {
    this.porte?.removeFromParent();
    this.porte = o;
    if (!o || !this.tete) return;
    o.updateMatrix();
    o.matrix.premultiply(this.versLaTete).decompose(o.position, o.quaternion, o.scale);
    this.tete.add(o);
  }

  /** Ce qu'elle fait en attendant, en boucle. */
  enBoucle(nom: GesteTortue, allure = 1, fondu = 0.3): void {
    this.fond = nom;
    if (!this.but) this.gestes.boucle(nom, fondu, allure);
  }
  /** Un geste, une fois. */
  geste(nom: GesteTortue, duree = 0): void {
    this.gestes.unefois(nom, duree, 0.2);
  }
  get enMarche(): boolean {
    return this.but !== null;
  }

  /** Marche jusque-là, puis se tourne (cap) ; se résout à l'arrivée. */
  aller(x: number, z: number, cap: number | null = null, presse = 1): Promise<void> {
    this.but?.fini();
    return new Promise((fini) => {
      const vitesse = (0.16 + this.taille * 0.75) * presse;
      this.but = { x, z, cap, vitesse, fini };
      this.gestes.boucle('marche', 0.2, this.allureDeMarche(vitesse));
    });
  }
  private allureDeMarche(vitesse: number): number {
    return Math.min(3.4, Math.max(0.8, vitesse / (this.taille * 0.36)));
  }
  /** Elle s'arrête où elle est. */
  arreter(): void {
    const b = this.but;
    this.but = null;
    this.gestes.boucle(this.fond, 0.25);
    b?.fini();
  }

  /** Suit quelqu'un : appelé à chaque image, avec l'endroit où elle devrait être. */
  suivre(x: number, z: number, dt: number): void {
    const p = this.racine.position;
    const [vx, vz] = [x - p.x, z - p.z];
    const loin = Math.hypot(vx, vz);
    // Trop loin (la carte, la maison) : elle le rejoint d'un coup.
    if (loin > 11) p.set(x, p.y, z);
    const avance = loin > 11 ? 0 : Math.min(loin, Math.max(0, loin - 0.12) * 2.6 * dt);
    if (avance > 0) {
      p.x += (vx / loin) * avance;
      p.z += (vz / loin) * avance;
      this.racine.rotation.y += tournant(this.racine.rotation.y, Math.atan2(vx, vz)) * Math.min(1, dt * 8);
    }
    const vitesse = avance / Math.max(1e-3, dt);
    if (vitesse > 0.12) {
      this.gestes.boucle('marche', 0.2);
      this.gestes.allure('marche', this.allureDeMarche(vitesse));
    } else this.gestes.boucle(this.fond, 0.25);
  }

  /** Le milieu de sa tête, dans le monde. */
  ouEstLaTete(v = new THREE.Vector3()): THREE.Vector3 {
    if (!this.tete) return v.copy(this.racine.position);
    this.tete.updateWorldMatrix(true, false);
    return v.setFromMatrixPosition(this.tete.matrixWorld).addScaledVector(new THREE.Vector3(0, 1, 0), this.taille * 0.06);
  }

  animer(dt: number): void {
    if (this.taille !== this.voulue) {
      const d = this.voulue - this.taille;
      this.taille = Math.abs(d) < 0.002 ? this.voulue : this.taille + d * Math.min(1, dt * 2.5);
      this.racine.scale.setScalar(this.taille / LONGUEUR_MODELE);
    }
    const b = this.but;
    if (b) {
      const r = this.racine;
      const [vx, vz] = [b.x - r.position.x, b.z - r.position.z];
      const loin = Math.hypot(vx, vz);
      const pas = b.vitesse * dt;
      if (loin > pas) {
        const ecart = tournant(r.rotation.y, Math.atan2(vx, vz));
        r.rotation.y += ecart * Math.min(1, dt * 7);
        // De dos, elle tourne d'abord ; elle n'avance que vers l'avant.
        const k = Math.max(0, Math.cos(ecart));
        r.position.x += (vx / loin) * pas * k;
        r.position.z += (vz / loin) * pas * k;
      } else {
        const ecart = b.cap === null ? 0 : tournant(r.rotation.y, b.cap);
        if (Math.abs(ecart) > 0.06) r.rotation.y += Math.sign(ecart) * Math.min(Math.abs(ecart), dt * 3.6);
        else {
          r.position.x = b.x;
          r.position.z = b.z;
          this.arreter();
        }
      }
    }
    this.gestes.avancer(dt);
  }
}

/** Une tortue de cette longueur ; null si le modèle manque. */
export async function creerTortue(longueur: number, ombres: (o: THREE.Object3D) => void): Promise<Tortue3D | null> {
  const g = await modele('tortue');
  return g && new Tortue3D(g, longueur, ombres);
}

/** Ses affaires. objet(nom) : l'avant vers +z, prêt à poser ; accessoire(nom) : pour porter(). */
export interface Affaires {
  objet(nom: string): THREE.Group;
  accessoire(nom: string): THREE.Object3D | null;
}

export async function chargerAffaires(ombres: (o: THREE.Object3D) => void): Promise<Affaires> {
  const g = await modele('tortue-objets');
  g?.scene.updateMatrixWorld(true);
  const copie = (nom: string): THREE.Object3D | null => {
    const o = g?.scene.getObjectByName(nom)?.clone() ?? null;
    if (o) ombres(o);
    return o;
  };
  return {
    objet(nom) {
      const r = new THREE.Group();
      const tourne = new THREE.Group();
      tourne.rotation.y = -Math.PI / 2;
      const o = copie(nom);
      if (o) tourne.add(o);
      r.add(tourne);
      return r;
    },
    accessoire: copie,
  };
}
