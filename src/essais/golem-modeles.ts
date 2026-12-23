// Les modèles du Golem Express : le golem de pierre moussue, sa barque à roue, le petit golem égaré,
// les minerais, les cercles de lumière et les rochers. Les géométries et les matières sont faites une
// fois par course et partagées : poser un minerai ou un cercle ne fabrique rien.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Matiere, Objet } from './golem-express.ts';

/** Les couleurs des minerais : la couleur principale, et celle des éclats. */
export const COULEURS: Record<Matiere, [string, string]> = {
  fer: ['#ddd5ca', '#a8917a'],
  or: ['#f6c945', '#c48d1d'],
  cuivre: ['#d9824e', '#7fbfa0'],
  emeraude: ['#35c47a', '#1b7f4b'],
  diamant: ['#79e6e2', '#2fa9b8'],
  charbon: ['#4a4a4a', '#1c1c1c'],
  pierreRouge: ['#e0443a', '#ff8a7a'],
};

/**
 * Le symbole de chaque matière, sur ses éclats en 3D et sur son image : on reconnaît un minerai
 * sans la couleur (émeraude, cuivre et pierre rouge se confondent pour un enfant daltonien).
 */
export type Symbole = 'carre' | 'rond' | 'triangle' | 'losange' | 'etoile' | 'croix' | 'anneau';
export const SYMBOLES: Record<Matiere, Symbole> = {
  fer: 'carre',
  or: 'rond',
  cuivre: 'triangle',
  emeraude: 'losange',
  diamant: 'etoile',
  charbon: 'croix',
  pierreRouge: 'anneau',
};

/** Ce qui est fabriqué pendant une course, à rendre à la fin. */
export interface Atelier {
  garde<X extends { dispose(): void }>(x: X): X;
  matiere(couleur: THREE.ColorRepresentation, autres?: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial;
  /** Une petite texture de pierre ou de bois, en gris clair : elle casse les aplats. */
  grain: THREE.Texture;
  liberer(): void;
}

function textureGrain(): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = t.height = 128;
  const c = t.getContext('2d')!;
  c.fillStyle = '#e9e9e9';
  c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    const v = Math.random() < 0.5 ? 255 : 170;
    c.fillStyle = `rgba(${v}, ${v}, ${v}, ${0.12 + Math.random() * 0.25})`;
    c.beginPath();
    c.ellipse(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 7, 1 + Math.random() * 4, Math.random() * 3, 0, 7);
    c.fill();
  }
  const tex = new THREE.CanvasTexture(t);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function creerAtelier(): Atelier {
  const gardes = new Set<{ dispose(): void }>();
  const garde = <X extends { dispose(): void }>(x: X): X => {
    gardes.add(x);
    return x;
  };
  const grain = garde(textureGrain());
  return {
    garde,
    grain,
    matiere: (couleur, autres = {}) => garde(new THREE.MeshStandardMaterial({ color: couleur, map: grain, roughness: 0.85, ...autres })),
    liberer() {
      for (const x of gardes) x.dispose();
      gardes.clear();
    },
  };
}

const boite = (l: number, h: number, p: number, r: number): THREE.BufferGeometry => new RoundedBoxGeometry(l, h, p, 3, r);

/** Un dégradé rond et doux (halo de lanterne, ombre sous un objet). */
export function textureHalo(couleur: string): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = t.height = 64;
  const c = t.getContext('2d')!;
  const d = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, couleur);
  d.addColorStop(0.35, `${couleur}88`);
  d.addColorStop(1, `${couleur}00`);
  c.fillStyle = d;
  c.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(t);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Le golem ---------------------------------------------------------------------------------------

export interface Golem {
  objet: THREE.Group;
  /** Bras levés, de 0 (sur les genoux) à 1 (vers le ciel). */
  bras(leve: number): void;
  /** La spirale de son dos s'allume avec l'élan (0 à 1). */
  spirale(force: number): void;
  /** Il se penche (virage, -1 à 1), secoue la tête (« non », en radians), et sa pousse se balance. */
  bouger(virage: number, non: number, temps: number): void;
}

function textureSpirale(): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = t.height = 128;
  const c = t.getContext('2d')!;
  c.strokeStyle = '#ffffff';
  c.lineCap = 'round';
  c.lineWidth = 11;
  c.beginPath();
  for (let a = 0; a < Math.PI * 4.4; a += 0.1) {
    const r = 5 + a * 3.1;
    c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  c.stroke();
  const tex = new THREE.CanvasTexture(t);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function modeleGolem(a: Atelier, options: { mousse?: number; lumiere: THREE.Color }): Golem {
  const objet = new THREE.Group();
  const pierre = a.matiere(0xa7a79b);
  const pierreSombre = a.matiere(0x85867d);
  const mousse = a.matiere(options.mousse ?? 0x6fae4f, { roughness: 1 });
  const maille = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const o = new THREE.Mesh(a.garde(g), m);
    o.position.set(x, y, z);
    return o;
  };
  // Le corps, un peu plus large en haut, et une plaque de pierre sur le dos (vers nous).
  const corps = new THREE.Group();
  corps.add(maille(boite(0.72, 0.66, 0.56, 0.16), pierre, 0, 0.33, 0), maille(boite(0.5, 0.42, 0.1, 0.05), pierreSombre, 0, 0.36, 0.27));
  const spirale = a.garde(new THREE.MeshBasicMaterial({ map: a.garde(textureSpirale()), color: options.lumiere, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  corps.add(maille(new THREE.PlaneGeometry(0.4, 0.4), spirale, 0, 0.36, 0.326));
  corps.add(maille(boite(0.78, 0.13, 0.6, 0.06), mousse, 0, 0.63, 0));
  // La tête : les yeux devant, un chapeau de mousse, une pousse à deux feuilles.
  const tete = new THREE.Group();
  tete.position.set(0, 0.7, 0);
  tete.add(maille(boite(0.56, 0.44, 0.48, 0.13), pierre, 0, 0.22, 0), maille(boite(0.6, 0.15, 0.52, 0.07), mousse, 0, 0.43, 0));
  const oeil = a.garde(new THREE.MeshBasicMaterial({ color: 0xfff4c2 }));
  for (const s of [-1, 1]) tete.add(maille(new THREE.SphereGeometry(0.055, 10, 8), oeil, s * 0.13, 0.22, -0.235));
  const pousse = new THREE.Group();
  pousse.position.y = 0.48;
  pousse.add(maille(new THREE.CylinderGeometry(0.018, 0.024, 0.2, 6), mousse, 0, 0.1, 0));
  const feuille = a.garde(new THREE.SphereGeometry(0.11, 10, 8).scale(1, 0.22, 0.55));
  const vert = a.matiere(0x8fd35c, { roughness: 0.7 });
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(feuille, vert);
    f.position.set(s * 0.1, 0.21, 0);
    f.rotation.z = s * 0.45;
    pousse.add(f);
  }
  tete.add(pousse);
  // Les bras tournent à l'épaule.
  const bras: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Group();
    b.position.set(s * 0.45, 0.56, 0);
    b.add(maille(boite(0.2, 0.44, 0.22, 0.08), pierre, 0, -0.18, 0), maille(boite(0.27, 0.25, 0.28, 0.1), pierreSombre, 0, -0.44, 0));
    bras.push(b);
    corps.add(b);
  }
  corps.add(tete);
  objet.add(corps);
  return {
    objet,
    bras(leve) {
      bras.forEach((b, i) => {
        const s = i === 0 ? -1 : 1;
        b.rotation.x = -0.75 * (1 - leve) - 0.2 * leve;
        b.rotation.z = s * (0.12 + leve * 2.6);
      });
    },
    spirale(force) {
      spirale.opacity = 0.18 + 0.82 * force;
    },
    bouger(virage, non, temps) {
      corps.rotation.z = -virage * 0.28;
      corps.rotation.y = -virage * 0.12;
      tete.rotation.z = virage * 0.14;
      tete.rotation.y = non;
      pousse.rotation.z = Math.sin(temps * 5.2) * 0.12 - virage * 0.5;
      pousse.rotation.x = 0.25 + Math.sin(temps * 7) * 0.08;
    },
  };
}

// --- La barque à roue --------------------------------------------------------------------------------

export interface Barque {
  objet: THREE.Group;
  /** Fait tourner la roue à aubes (radians). */
  roue(angle: number): void;
}

/** La barque (le modèle de la ville s'il est là, sinon une coque simple) et sa roue à aubes. */
export function modeleBarque(a: Atelier, coqueVille: THREE.Object3D | null): Barque {
  const objet = new THREE.Group();
  const bleu = a.matiere(0x4fae9f);
  const creme = a.matiere(0xeedfc0);
  if (coqueVille) {
    // Le modèle est couché le long de x, la proue d'un côté : on le tourne vers -z.
    coqueVille.scale.setScalar(2.5);
    coqueVille.rotation.y = Math.PI / 2;
    coqueVille.position.y = 0.32;
    objet.add(coqueVille);
  } else {
    const coque = new THREE.Mesh(a.garde(boite(1.15, 0.5, 2.1, 0.2)), creme);
    coque.position.y = 0.28;
    const bord = new THREE.Mesh(a.garde(boite(1.25, 0.12, 2.2, 0.05)), bleu);
    bord.position.y = 0.55;
    objet.add(coque, bord);
  }
  // La roue, à l'arrière : deux cercles, un axe, huit pales.
  const roue = new THREE.Group();
  roue.position.set(0, 0.42, 1.5);
  const pieces: THREE.BufferGeometry[] = [];
  const pales: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) pieces.push(new THREE.TorusGeometry(0.42, 0.035, 6, 20).rotateY(Math.PI / 2).translate(s * 0.4, 0, 0));
  pieces.push(new THREE.CylinderGeometry(0.05, 0.05, 1, 8).rotateZ(Math.PI / 2));
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4;
    pales.push(new THREE.BoxGeometry(0.84, 0.2, 0.04).translate(0, 0.4, 0).rotateX(t));
    for (const s of [-1, 1]) pieces.push(new THREE.BoxGeometry(0.03, 0.4, 0.04).translate(s * 0.4, 0.2, 0).rotateX(t));
  }
  roue.add(new THREE.Mesh(a.garde(mergeGeometries(pieces)), a.matiere(0x9a6a3c)), new THREE.Mesh(a.garde(mergeGeometries(pales)), bleu));
  for (const g of [...pieces, ...pales]) g.dispose();
  // Les deux bras qui la portent.
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(a.garde(boite(0.09, 0.12, 0.75, 0.04)), bleu);
    b.position.set(s * 0.5, 0.44, 1.22);
    objet.add(b);
  }
  objet.add(roue);
  return { objet, roue: (angle) => void (roue.rotation.x = angle) };
}

/** Le petit golem égaré dans son demi-tonneau, avec une grande feuille pour voile. */
export function modelePetitGolem(a: Atelier, lumiere: THREE.Color, i = 0): { objet: THREE.Group; golem: Golem } {
  const objet = new THREE.Group();
  const bois = a.matiere([0xc98a4b, 0x7fb2e6, 0xe6a3c4, 0xf0c75a][i % 4]!);
  const tonneau = new THREE.Mesh(a.garde(new THREE.CylinderGeometry(0.62, 0.46, 0.5, 14, 1)), bois);
  tonneau.position.y = 0.2;
  const cercle = new THREE.Mesh(a.garde(new THREE.TorusGeometry(0.6, 0.045, 6, 20).rotateX(Math.PI / 2)), a.matiere(0x6b5a4a));
  cercle.position.y = 0.38;
  const golem = modeleGolem(a, { mousse: [0x9ad46a, 0x6fc7b0, 0xc9b45a, 0x86b7ea][i % 4]!, lumiere });
  golem.objet.scale.setScalar(0.72);
  golem.objet.position.y = 0.32;
  golem.bras(0);
  const mat = new THREE.Mesh(a.garde(new THREE.CylinderGeometry(0.03, 0.04, 1.7, 6)), a.matiere(0x8a5a33));
  mat.position.set(0, 1.1, 0.42);
  const voile = new THREE.Mesh(a.garde(new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 0.55, 1.35)), a.garde(new THREE.MeshStandardMaterial({ color: 0x8fd35c, roughness: 0.8, side: THREE.DoubleSide, map: a.grain })));
  voile.position.set(0, 1.62, 0.36);
  objet.add(tonneau, cercle, golem.objet, mat, voile);
  return { objet, golem };
}

// --- Les minerais ------------------------------------------------------------------------------------

/** Un éclat en forme de symbole, tourné vers +z. */
function eclatSymbole(s: Symbole): THREE.BufferGeometry {
  const t = 0.26;
  const barre = (l: number, angle: number): THREE.BufferGeometry => new THREE.BoxGeometry(l, 0.075, 0.08).rotateZ(angle);
  switch (s) {
    case 'carre':
      return new THREE.BoxGeometry(t, t, 0.08);
    case 'rond':
      return new THREE.CylinderGeometry(t / 2, t / 2, 0.08, 18).rotateX(Math.PI / 2);
    case 'triangle':
      return new THREE.CylinderGeometry(t * 0.62, t * 0.62, 0.08, 3).rotateX(Math.PI / 2);
    case 'losange':
      return new THREE.BoxGeometry(t * 0.75, t * 0.75, 0.08).rotateZ(Math.PI / 4);
    case 'anneau':
      return new THREE.TorusGeometry(t * 0.42, 0.045, 6, 18);
    case 'croix':
      return mergeGeometries([barre(t * 1.2, Math.PI / 4), barre(t * 1.2, -Math.PI / 4)]);
    case 'etoile':
      return mergeGeometries([0, 1, 2].map((i) => barre(t * 1.25, (i * Math.PI) / 3 + Math.PI / 2)));
  }
}

const FACES_BLOC: ReadonlyArray<readonly [number, number, number]> = [
  [0.37, 0, 0],
  [-0.37, 0, 0],
  [0, 0.37, 0],
  [0, -0.37, 0],
  [0, 0, 0.37],
  [0, 0, -0.37],
];
const FACES_PEPITE: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 0.42],
  [0, 0, -0.42],
  [0.47, 0, 0],
  [-0.47, 0, 0],
  [0, 0.37, 0],
  [0, -0.37, 0],
];

function textureTnt(): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = t.height = 128;
  const c = t.getContext('2d')!;
  c.fillStyle = '#d63a2f';
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let x = 21; x < 128; x += 21) c.fillRect(x - 1, 0, 3, 128);
  c.fillStyle = '#fff8ee';
  c.fillRect(0, 40, 128, 48);
  c.fillStyle = '#4a3833';
  c.font = '700 42px Andika, system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('TNT', 64, 67);
  const tex = new THREE.CanvasTexture(t);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** La réserve de minerais : chaque sorte est fabriquée une fois, puis reprise. */
export interface Minerais {
  prendre(o: Objet): THREE.Object3D;
  rendre(objet: THREE.Object3D): void;
}

export function creerMinerais(a: Atelier): Minerais {
  const libres = new Map<string, THREE.Object3D[]>();
  const modeles = new Map<string, THREE.Object3D>();
  const cle = (o: Objet): string => (o.sorte === 'tnt' ? 'tnt' : `${o.matiere}-${o.forme}`);
  const fabriquer = (o: Objet): THREE.Object3D => {
    const g = new THREE.Group();
    // Hors de la brume : on doit reconnaître un minerai dès qu'il apparaît au loin.
    if (o.sorte === 'tnt') {
      g.add(new THREE.Mesh(a.garde(boite(0.74, 0.74, 0.74, 0.06)), a.garde(new THREE.MeshStandardMaterial({ map: a.garde(textureTnt()), roughness: 0.7, fog: false }))));
      const meche = new THREE.Mesh(a.garde(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8)), a.matiere(0x4a3833));
      meche.position.y = 0.5;
      g.add(meche);
      return g;
    }
    const [c1, c2] = COULEURS[o.matiere];
    const brillant = o.matiere === 'diamant' || o.matiere === 'emeraude' || o.matiere === 'or' || o.matiere === 'pierreRouge';
    const matiere = a.matiere(c1, { emissive: new THREE.Color(c1), emissiveIntensity: brillant ? 0.4 : 0.18, roughness: brillant ? 0.25 : 0.8, metalness: o.matiere === 'or' || o.matiere === 'cuivre' ? 0.25 : 0, flatShading: o.forme === 'pepite', fog: false });
    const eclat = a.garde(new THREE.MeshStandardMaterial({ color: c2, emissive: new THREE.Color(c2), emissiveIntensity: 0.25, roughness: 0.5, fog: false }));
    const bloc = o.forme === 'bloc';
    const corps = new THREE.Mesh(a.garde(bloc ? boite(0.74, 0.74, 0.74, 0.07) : new THREE.IcosahedronGeometry(0.44, 0).scale(1.15, 0.85, 1)), matiere);
    const symbole = eclatSymbole(SYMBOLES[o.matiere]);
    const place = new THREE.Object3D();
    const eclats = (bloc ? FACES_BLOC : FACES_PEPITE).map(([x, y, z]) => {
      place.position.set(x, y, z);
      place.lookAt(x * 2, y * 2, z * 2);
      place.scale.setScalar(bloc ? 1.3 : 0.95);
      place.updateMatrix();
      return symbole.clone().applyMatrix4(place.matrix);
    });
    g.add(corps, new THREE.Mesh(a.garde(mergeGeometries(eclats)), eclat));
    for (const x of [symbole, ...eclats]) x.dispose();
    return g;
  };
  return {
    prendre(o) {
      const k = cle(o);
      const l = libres.get(k)?.pop();
      if (l) {
        l.visible = true;
        return l;
      }
      let m = modeles.get(k);
      if (!m) modeles.set(k, (m = fabriquer(o)));
      const copie = m.clone();
      copie.userData.cle = k;
      return copie;
    },
    rendre(objet) {
      const k = objet.userData.cle as string;
      objet.visible = false;
      const l = libres.get(k);
      if (l) l.push(objet);
      else libres.set(k, [objet]);
    },
  };
}

// --- Les cercles de lumière ---------------------------------------------------------------------------

/** Le dessin d'un cercle, vu de dessus : deux anneaux, des perles, et des vagues qui vont devant. */
function textureCercle(): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = t.height = 256;
  const c = t.getContext('2d')!;
  const fond = c.createRadialGradient(128, 128, 30, 128, 128, 122);
  fond.addColorStop(0, 'rgba(255,255,255,0.5)');
  fond.addColorStop(0.75, 'rgba(255,255,255,0.4)');
  fond.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = fond;
  c.beginPath();
  c.arc(128, 128, 122, 0, 7);
  c.fill();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 15;
  c.beginPath();
  c.arc(128, 128, 114, 0, 7);
  c.stroke();
  c.lineWidth = 4;
  c.beginPath();
  c.arc(128, 128, 96, 0, 7);
  c.stroke();
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    c.beginPath();
    c.arc(128 + Math.cos((i * Math.PI) / 6) * 105, 128 + Math.sin((i * Math.PI) / 6) * 105, 5, 0, 7);
    c.fill();
  }
  // Trois vagues qui montent : elles disent « par là ».
  c.lineCap = c.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const y = 170 - i * 38;
    const l = 56 - i * 12;
    c.lineWidth = 15 - i * 2;
    c.beginPath();
    c.moveTo(128 - l, y + 15);
    c.quadraticCurveTo(128 - l * 0.4, y - 2, 128, y - 15);
    c.quadraticCurveTo(128 + l * 0.4, y - 2, 128 + l, y + 15);
    c.stroke();
  }
  const tex = new THREE.CanvasTexture(t);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Le voile de lumière qui monte du cercle : plein en bas, transparent en haut. */
function textureVoile(): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = 128;
  t.height = 64;
  const c = t.getContext('2d')!;
  for (let x = 0; x < 128; x += 4) {
    const h = 0.55 + 0.45 * Math.abs(Math.sin(x * 0.37) * Math.cos(x * 0.13));
    const d = c.createLinearGradient(0, 64, 0, 64 - 64 * h);
    d.addColorStop(0, 'rgba(255,255,255,0.85)');
    d.addColorStop(0.3, 'rgba(255,255,255,0.35)');
    d.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = d;
    c.fillRect(x, 0, 4, 64);
  }
  const tex = new THREE.CanvasTexture(t);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface Cercle {
  objet: THREE.Group;
  disque: THREE.MeshBasicMaterial;
  voile: THREE.MeshBasicMaterial;
  /** Le repère qui flotte au-dessus pendant l'apprentissage. */
  repere: THREE.Mesh;
  colonne: THREE.Mesh;
}

/** La réserve de cercles : on en voit une dizaine à la fois au plus. */
export function creerCercles(a: Atelier, couleur: THREE.Color): { prendre(rayon: number, repere: boolean): Cercle; rendre(c: Cercle): void } {
  const texDisque = a.garde(textureCercle());
  const texVoile = a.garde(textureVoile());
  const plan = a.garde(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
  const tube = a.garde(new THREE.CylinderGeometry(0.9, 0.9, 1, 28, 1, true).translate(0, 0.5, 0));
  const fleche = a.garde(new THREE.ConeGeometry(0.34, 0.5, 4).rotateX(Math.PI));
  const matFleche = a.garde(new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false }));
  const libres: Cercle[] = [];
  return {
    prendre(rayon, repere) {
      let c = libres.pop();
      if (!c) {
        const disque = a.garde(new THREE.MeshBasicMaterial({ map: texDisque, transparent: true, depthWrite: false, toneMapped: false }));
        const voile = a.garde(new THREE.MeshBasicMaterial({ map: texVoile, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
        const objet = new THREE.Group();
        const d = new THREE.Mesh(plan, disque);
        d.position.y = 0.09;
        const colonne = new THREE.Mesh(tube, voile);
        const r = new THREE.Mesh(fleche, matFleche);
        objet.add(d, colonne, r);
        c = { objet, disque, voile, repere: r, colonne };
      }
      c.disque.color.copy(couleur);
      c.disque.opacity = 1;
      c.voile.color.copy(couleur);
      c.voile.opacity = 0.8;
      c.objet.scale.set(rayon, 1, rayon);
      c.colonne.scale.y = 1.5;
      c.repere.visible = repere;
      // Le repère garde sa forme, quelle que soit la largeur du cercle.
      c.repere.scale.set(1 / rayon, 1, 1 / rayon);
      c.objet.visible = true;
      return c;
    },
    rendre(c) {
      c.objet.visible = false;
      libres.push(c);
    },
  };
}
