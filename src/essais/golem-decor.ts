// Les cinq lieux du Golem Express : le ciel, l'eau (ou la lave), les berges, et ce qui pousse dessus.
// Tout suit la rivière et se recycle devant la barque : rien n'est créé pendant la course. Rien au
// bord de l'eau ne ressemble à ce qu'on vise : des arbres, des rochers et des reliefs, posés sur la
// berge, jamais en l'air ni colorés comme un minerai.

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { IdLieu, Riviere } from './golem-express.ts';
import type { Atelier } from './golem-modeles.ts';
import type { Particules } from './golem-particules.ts';

/** Jusqu'où on voit devant (tout apparaît dans la brume). */
export const PORTEE_VUE = 140;

// --- Le hasard doux ----------------------------------------------------------------------------------
// Toujours le même au même endroit : une berge recalculée ne bouge pas.

function hache(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Un relief doux entre 0 et 1. */
export function relief(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = x - xi;
  const v = y - yi;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const a = hache(xi, yi);
  const b = hache(xi + 1, yi);
  const c = hache(xi, yi + 1);
  const e = hache(xi + 1, yi + 1);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + e) * su * sv;
}

/** Une texture de vagues qui se répète : deux reliefs (rouge, vert) et la pente du premier (bleu, alpha). */
function textureVagues(): THREE.DataTexture {
  const T = 256;
  const lisse = (x: number, y: number, p: number, graine: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = x - xi;
    const v = y - yi;
    const su = u * u * (3 - 2 * u);
    const sv = v * v * (3 - 2 * v);
    const g = (i: number, j: number): number => hache((((xi + i) % p) + p) % p + graine, (((yi + j) % p) + p) % p + graine * 3);
    return (g(0, 0) * (1 - su) + g(1, 0) * su) * (1 - sv) + (g(0, 1) * (1 - su) + g(1, 1) * su) * sv;
  };
  const somme = (x: number, y: number, graine: number): number => 0.55 * lisse((x / T) * 8, (y / T) * 8, 8, graine) + 0.3 * lisse((x / T) * 18, (y / T) * 18, 18, graine + 7) + 0.15 * lisse((x / T) * 40, (y / T) * 40, 40, graine + 13);
  const r = new Float32Array(T * T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) r[y * T + x] = somme(x, y, 11);
  const donnees = new Uint8Array(T * T * 4);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const i = y * T + x;
      const px = r[y * T + ((x + 1) % T)]! - r[y * T + ((x + T - 1) % T)]!;
      const py = r[((y + 1) % T) * T + x]! - r[((y + T - 1) % T) * T + x]!;
      donnees[i * 4] = r[i]! * 255;
      donnees[i * 4 + 1] = somme(x, y, 101) * 255;
      donnees[i * 4 + 2] = Math.max(0, Math.min(255, 128 + px * 1400));
      donnees[i * 4 + 3] = Math.max(0, Math.min(255, 128 + py * 1400));
    }
  const t = new THREE.DataTexture(donnees, T, T);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// --- Les lieux ----------------------------------------------------------------------------------------

interface Lieu {
  /** Le ciel, de haut en bas ; la brume a la couleur du bas. */
  ciel: { haut: string; bas: string; soleil?: string; nuages?: number; loin?: { sorte: 'colline' | 'pic'; couleurs: [string, string]; hauteur: number } };
  brume: [number, number];
  eau: { fonce: string; clair: string; ecume: string; lave?: boolean };
  berge: { falaise: [string, string]; sol: [string, string]; profil: ReadonlyArray<readonly [number, number]> };
  lumiere: { ciel: string; sol: string; force: number; soleil: string; forceSoleil: number };
  /** Sous terre : la hauteur de la voûte. */
  voute?: number;
  rocher: string;
  /** La lumière des cercles, de l'élan et de la spirale. */
  cercle: string;
  semis: Semis[];
  /** Ce qui flotte dans l'air : combien par seconde, et comment. */
  air?: { parSeconde: number; couleur: string; taille: number; chute: number; brille: number };
}

interface Semis {
  modele: 'arbre-chene' | 'arbre-sapin' | 'buisson' | 'rocher' | 'souche' | 'pic' | 'stalactite';
  nombre: number;
  /** À quelle distance du bord de l'eau (m), et la taille (m). */
  ecart: [number, number];
  taille: [number, number];
  teinte?: string;
  neige?: boolean;
}

const VALLEE: ReadonlyArray<readonly [number, number]> = [
  [0, -0.5],
  [0.12, 0.35],
  [0.4, 1.05],
  [0.95, 1.45],
  [2.6, 1.6],
  [6, 2],
  [13, 3.2],
  [26, 6],
  [48, 11],
];
const GORGE: ReadonlyArray<readonly [number, number]> = [
  [0, -0.5],
  [0.12, 0.5],
  [0.45, 1.5],
  [1.1, 2.1],
  [2.8, 2.5],
  [6, 3.6],
  [13, 6.5],
  [26, 12],
  [48, 19],
];
const GALERIE: ReadonlyArray<readonly [number, number]> = [
  [0, -0.5],
  [0.15, 0.3],
  [0.7, 0.75],
  [1.7, 1.05],
  [2.5, 2.4],
  [3, 4.4],
  [2.9, 6.6],
];

const LIEUX: Record<IdLieu, Lieu> = {
  mine: {
    ciel: { haut: '#1c1420', bas: '#33241f' },
    brume: [26, PORTEE_VUE],
    eau: { fonce: '#0f3f5c', clair: '#1f7f9c', ecume: '#a9e2ea' },
    berge: { falaise: ['#6b5f63', '#8b7a74'], sol: ['#645a62', '#877872'], profil: GALERIE },
    lumiere: { ciel: '#ffe9d2', sol: '#6f8fb4', force: 1.7, soleil: '#ffd9ac', forceSoleil: 1.3 },
    voute: 6.6,
    rocher: '#a08b78',
    cercle: '#b06bff',
    semis: [
      { modele: 'rocher', nombre: 34, ecart: [0.9, 2], taille: [0.6, 1.5], teinte: '#a39a9c' },
      { modele: 'stalactite', nombre: 60, ecart: [-1.2, 2.2], taille: [0.6, 1.9], teinte: '#75686a' },
    ],
    air: { parSeconde: 7, couleur: '#ffe2b0', taille: 0.05, chute: 0.05, brille: 0.6 },
  },
  riviere: {
    ciel: { haut: '#3d9be8', bas: '#d3efff', soleil: '#fffbe0', nuages: 7, loin: { sorte: 'colline', couleurs: ['#a9d8cf', '#8cc99a'], hauteur: 46 } },
    brume: [48, PORTEE_VUE + 14],
    eau: { fonce: '#1272ad', clair: '#36b3d8', ecume: '#f2fcff' },
    berge: { falaise: ['#8a7052', '#a88d68'], sol: ['#6cb845', '#93cf57'], profil: VALLEE },
    lumiere: { ciel: '#e8f6ff', sol: '#7fae5a', force: 1.9, soleil: '#fff0cf', forceSoleil: 2.5 },
    rocher: '#c9c6bb',
    cercle: '#8f35f2',
    semis: [
      { modele: 'arbre-chene', nombre: 44, ecart: [5, 42], taille: [4, 7.5] },
      { modele: 'arbre-sapin', nombre: 14, ecart: [12, 46], taille: [6, 10] },
      { modele: 'buisson', nombre: 34, ecart: [1.3, 14], taille: [0.9, 1.9] },
      { modele: 'rocher', nombre: 18, ecart: [1, 9], taille: [0.8, 2.4] },
    ],
    air: { parSeconde: 5, couleur: '#ffffff', taille: 0.09, chute: 0.35, brille: 0 },
  },
  foret: {
    ciel: { haut: '#7fc4a4', bas: '#dcefc6', soleil: '#fffbd0', loin: { sorte: 'colline', couleurs: ['#a4cfa4', '#7db582'], hauteur: 70 } },
    brume: [26, PORTEE_VUE],
    eau: { fonce: '#0f5b57', clair: '#2f9c86', ecume: '#e2fbe9' },
    berge: { falaise: ['#5f4b36', '#7a6245'], sol: ['#3f7f33', '#66a344'], profil: VALLEE },
    lumiere: { ciel: '#efffd8', sol: '#3f6b3a', force: 1.7, soleil: '#ffeeb0', forceSoleil: 2.2 },
    rocher: '#b5b6a4',
    cercle: '#a63cf5',
    semis: [
      { modele: 'arbre-sapin', nombre: 84, ecart: [3.6, 30], taille: [6, 12] },
      { modele: 'arbre-chene', nombre: 14, ecart: [5, 16], taille: [4.5, 6.5] },
      { modele: 'souche', nombre: 16, ecart: [1.2, 6], taille: [0.8, 1.5] },
      { modele: 'buisson', nombre: 24, ecart: [1.2, 8], taille: [0.8, 1.6], teinte: '#c4dca8' },
      { modele: 'rocher', nombre: 12, ecart: [1, 7], taille: [0.8, 2], teinte: '#b9c4a6' },
    ],
    air: { parSeconde: 12, couleur: '#fff7b8', taille: 0.07, chute: 0.12, brille: 0.8 },
  },
  montagne: {
    ciel: { haut: '#4a92d8', bas: '#e9f4ff', soleil: '#ffffff', nuages: 4, loin: { sorte: 'pic', couleurs: ['#c3d8ee', '#a3bfdd'], hauteur: 120 } },
    brume: [40, PORTEE_VUE + 6],
    eau: { fonce: '#1f7fb8', clair: '#6cc8e6', ecume: '#ffffff' },
    berge: { falaise: ['#7f8b99', '#a3b0be'], sol: ['#e6eef8', '#ffffff'], profil: GORGE },
    lumiere: { ciel: '#eaf4ff', sol: '#9fb6cf', force: 1.8, soleil: '#fff3df', forceSoleil: 2.1 },
    rocher: '#a9b4c0',
    cercle: '#8a2ff0',
    semis: [
      { modele: 'arbre-sapin', nombre: 46, ecart: [3.8, 36], taille: [4.5, 9], neige: true },
      { modele: 'pic', nombre: 24, ecart: [15, 50], taille: [10, 24], teinte: '#8b99a8', neige: true },
      { modele: 'rocher', nombre: 26, ecart: [1, 12], taille: [1, 3.2], neige: true },
    ],
    air: { parSeconde: 60, couleur: '#ffffff', taille: 0.1, chute: 1.6, brille: 0 },
  },
  volcan: {
    ciel: { haut: '#33183a', bas: '#a8432e', loin: { sorte: 'pic', couleurs: ['#5f2730', '#3f1c26'], hauteur: 130 } },
    brume: [30, PORTEE_VUE + 4],
    eau: { fonce: '#3a0f0a', clair: '#ff7a1e', ecume: '#ffe27a', lave: true },
    berge: { falaise: ['#a0523a', '#6e4450'], sol: ['#5d4a62', '#7d6480'], profil: GORGE },
    lumiere: { ciel: '#f3cfe6', sol: '#ff8a4a', force: 2.3, soleil: '#ffd8b8', forceSoleil: 1.8 },
    rocher: '#6f5f68',
    cercle: '#7ce9ff',
    semis: [
      { modele: 'pic', nombre: 34, ecart: [7, 46], taille: [7, 20], teinte: '#77607a' },
      { modele: 'rocher', nombre: 40, ecart: [1, 16], taille: [0.9, 3], teinte: '#a08e9c' },
      { modele: 'souche', nombre: 12, ecart: [1.4, 7], taille: [0.9, 1.6], teinte: '#8a7478' },
    ],
    air: { parSeconde: 26, couleur: '#ff9a3c', taille: 0.09, chute: -1.4, brille: 1 },
  },
};

// --- Les modèles de la ville ---------------------------------------------------------------------------
// Chargés ici, à part de la ville : elle ferme ses images après usage, et chaque course a sa propre
// carte graphique à remplir.

const chargeur = new GLTFLoader();
const charges = new Map<string, Promise<GLTF | null>>();
const charger = (id: string): Promise<GLTF | null> => {
  let p = charges.get(id);
  if (!p) {
    p = chargeur.loadAsync(`${import.meta.env.BASE_URL}modeles/${id}.glb`).catch(() => {
      charges.delete(id);
      return null;
    });
    charges.set(id, p);
  }
  return p;
};

export type Modeles = ReadonlyMap<string, THREE.Object3D>;
/** Les modèles d'un lieu (et la barque). Ceux qui manquent sont remplacés par des formes simples. */
export async function chargerModeles(lieu: IdLieu): Promise<Modeles> {
  const ids = ['barque', 'rocher', ...new Set(LIEUX[lieu].semis.map((s) => s.modele).filter((m) => m !== 'pic' && m !== 'stalactite'))];
  const m = new Map<string, THREE.Object3D>();
  await Promise.all([...new Set(ids)].map(async (id) => {
    const g = await charger(id);
    if (g) m.set(id, g.scene);
  }));
  return m;
}

/** La géométrie (posée au sol, haute de 1 m) et la matière d'un modèle. */
export function pieceDe(m: Modeles, id: string, a: Atelier): { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial } | null {
  const racine = m.get(id);
  if (!racine) return null;
  racine.updateMatrixWorld(true);
  let trouve: THREE.Mesh | null = null;
  racine.traverse((o) => {
    if (!trouve && o instanceof THREE.Mesh) trouve = o;
  });
  const maille = trouve as THREE.Mesh | null;
  if (!maille) return null;
  const geo = a.garde(maille.geometry.clone().applyMatrix4(maille.matrixWorld)) as THREE.BufferGeometry;
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const k = 1 / (b.max.y - b.min.y);
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(k, k, k);
  const mat = a.garde((maille.material as THREE.MeshStandardMaterial).clone());
  mat.roughness = 0.9;
  mat.metalness = 0;
  // La texture se partage d'une course à l'autre : on rend seulement sa copie dans la carte graphique.
  if (mat.map) a.garde(mat.map);
  return { geo, mat };
}

/** De la neige sur tout ce qui regarde vers le haut. */
function enneiger(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHaut;').replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      #ifdef USE_INSTANCING
        vHaut = normalize(mat3(instanceMatrix) * objectNormal).y;
      #else
        vHaut = objectNormal.y;
      #endif`,
    );
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHaut;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 1.0), smoothstep(0.12, 0.5, vHaut) * 0.94);');
  };
  m.customProgramCacheKey = () => 'neige';
}

/** Un pic de roche, tout en facettes (haut de 1 m). */
function geoPic(a: Atelier): THREE.BufferGeometry {
  const g = a.garde(new THREE.ConeGeometry(0.55, 1, 9, 5)) as THREE.BufferGeometry;
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.5;
    const angle = Math.atan2(p.getZ(i), p.getX(i));
    const k = 0.7 + relief(Math.cos(angle) * 2 + 5, Math.sin(angle) * 2 + y * 4 + 5) * 0.75;
    p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

// --- Le ciel --------------------------------------------------------------------------------------------

function peindreCiel(l: Lieu): THREE.CanvasTexture {
  const L = 1024;
  const H = 512;
  const horizon = H * 0.85;
  const t = document.createElement('canvas');
  t.width = L;
  t.height = H;
  const c = t.getContext('2d')!;
  const fond = c.createLinearGradient(0, 0, 0, horizon);
  fond.addColorStop(0, l.ciel.haut);
  fond.addColorStop(0.55, l.ciel.haut);
  fond.addColorStop(1, l.ciel.bas);
  c.fillStyle = fond;
  c.fillRect(0, 0, L, H);
  if (l.ciel.soleil) {
    const s = c.createRadialGradient(L * 0.62, H * 0.42, 6, L * 0.62, H * 0.42, 210);
    s.addColorStop(0, l.ciel.soleil);
    s.addColorStop(0.09, l.ciel.soleil);
    s.addColorStop(0.16, `${l.ciel.soleil}77`);
    s.addColorStop(1, `${l.ciel.soleil}00`);
    c.fillStyle = s;
    c.fillRect(0, 0, L, H);
  }
  for (let i = 0; i < (l.ciel.nuages ?? 0); i++) {
    const x = ((i + 0.5) / l.ciel.nuages!) * L + (hache(i, 3) - 0.5) * 90;
    const y = H * (0.36 + hache(i, 5) * 0.28);
    const k = 0.7 + hache(i, 7) * 0.8;
    for (let j = 0; j < 12; j++) {
      const px = x + (hache(i * 20 + j, 1) - 0.5) * 150 * k;
      const py = y + (hache(i * 20 + j, 2) - 0.5) * 22 * k;
      const r = (16 + hache(i * 20 + j, 4) * 26) * k;
      const g = c.createRadialGradient(px, py - r * 0.2, r * 0.2, px, py, r);
      g.addColorStop(0, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(px - r, py - r, 2 * r, 2 * r);
    }
  }
  if (l.ciel.loin) {
    const { sorte, couleurs, hauteur } = l.ciel.loin;
    couleurs.forEach((couleur, k) => {
      const h = hauteur * (k === 0 ? 1 : 0.55);
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= L; x += 4) {
        const u = (x / L) * (sorte === 'pic' ? 9 : 5) + k * 40;
        const y = sorte === 'colline' ? relief(u, 2) * 0.7 + relief(u * 2.7, 8) * 0.3 : 0.15 + 0.85 * (1 - Math.abs((relief(u, 4) * 2.4) % 2 - 1)) * (0.6 + 0.4 * relief(u * 3, 6)) + relief(u * 9, 1) * 0.08;
        c.lineTo(x, horizon - h * y);
      }
      c.lineTo(L, H);
      c.closePath();
      const g = c.createLinearGradient(0, horizon - h, 0, horizon);
      g.addColorStop(0, couleur);
      g.addColorStop(1, l.ciel.bas);
      c.fillStyle = g;
      c.fill();
    });
  }
  c.fillStyle = l.ciel.bas;
  c.fillRect(0, horizon - 1, L, H);
  const tex = new THREE.CanvasTexture(t);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Quatre fois le tour, une fois sur deux en miroir : pas de couture.
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.repeat.x = 4;
  tex.offset.x = 0.5;
  return tex;
}

// --- Les bandes qui suivent la rivière -------------------------------------------------------------------

const PAS = 2.5;
const RANGEES = Math.ceil((PORTEE_VUE + 42) / PAS);

interface Colonne {
  /** L'écart (m) au milieu de la rivière, et la hauteur, à cette distance. */
  x(demi: number, dist: number): number;
  y(dist: number): number;
  couleur?(dist: number, c: THREE.Color): void;
}

/** Une bande : une rangée de points tous les PAS mètres, refaite seulement quand la barque a passé
 *  une rangée. « bords » : à la place des coordonnées de texture, la distance à chaque rive (m). */
function ruban(a: Atelier, colonnes: Colonne[], matiere: THREE.Material, bords?: (dist: number, demi: number, x: number) => [number, number]): { maillage: THREE.Mesh; suivre(d: number, r: Riviere): void } {
  const n = colonnes.length;
  const positions = new Float32Array(RANGEES * n * 3);
  const uvs = new Float32Array(RANGEES * n * 2);
  const couleurs = new Float32Array(RANGEES * n * 3).fill(1);
  const indices: number[] = [];
  for (let j = 0; j < RANGEES - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const p = j * n + i;
      indices.push(p, p + 1, p + n, p + 1, p + n + 1, p + n);
    }
  const geo = a.garde(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(couleurs, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(indices);
  const maillage = new THREE.Mesh(geo, matiere);
  maillage.frustumCulled = false;
  const teinte = new THREE.Color();
  let debutAvant = NaN;
  return {
    maillage,
    suivre(d, r) {
      const debut = Math.floor((d - 25) / PAS) * PAS;
      if (debut === debutAvant) return;
      debutAvant = debut;
      for (let j = 0; j < RANGEES; j++) {
        const dist = debut + j * PAS;
        const c = r.centre(dist);
        const w = r.demi(dist);
        for (let i = 0; i < n; i++) {
          const col = colonnes[i]!;
          const k = j * n + i;
          const x = col.x(w, dist);
          positions[k * 3] = c + x;
          positions[k * 3 + 1] = col.y(dist);
          positions[k * 3 + 2] = -dist;
          if (bords) {
            const [g, dr] = bords(dist, w, x);
            uvs[k * 2] = g;
            uvs[k * 2 + 1] = dr;
          } else {
            uvs[k * 2] = (Math.abs(x) - w + positions[k * 3 + 1]!) * 0.22;
            uvs[k * 2 + 1] = dist * 0.22;
          }
          if (col.couleur) {
            col.couleur(dist, teinte);
            couleurs[k * 3] = teinte.r;
            couleurs[k * 3 + 1] = teinte.g;
            couleurs[k * 3 + 2] = teinte.b;
          }
        }
      }
      geo.attributes.position!.needsUpdate = true;
      geo.attributes.uv!.needsUpdate = true;
      geo.attributes.color!.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

/** L'eau : des reflets qui glissent, le ciel au loin, de l'écume le long des rives (ou de la lave). */
function matiereEau(a: Atelier, l: Lieu, vagues: THREE.Texture): THREE.ShaderMaterial {
  return a.garde(
    new THREE.ShaderMaterial({
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uVagues: { value: vagues },
        uTemps: { value: 0 },
        uFonce: { value: new THREE.Color(l.eau.fonce) },
        uClair: { value: new THREE.Color(l.eau.clair) },
        uEcume: { value: new THREE.Color(l.eau.ecume) },
        uCiel: { value: new THREE.Color(l.ciel.bas).lerp(new THREE.Color(l.ciel.haut), 0.35) },
        uSoleil: { value: new THREE.Vector3(0.25, 0.42, -0.87).normalize() },
        uEclat: { value: l.ciel.soleil ? 1 : 0.35 },
      },
      defines: l.eau.lave ? { LAVE: 1 } : {},
      vertexShader: `
        varying vec3 vMonde;
        varying vec2 vRive;
        #include <fog_pars_vertex>
        void main() {
          vMonde = (modelMatrix * vec4(position, 1.0)).xyz;
          vRive = uv;
          vec4 mvPosition = viewMatrix * vec4(vMonde, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D uVagues;
        uniform float uTemps;
        uniform float uEclat;
        uniform vec3 uFonce;
        uniform vec3 uClair;
        uniform vec3 uEcume;
        uniform vec3 uCiel;
        uniform vec3 uSoleil;
        varying vec3 vMonde;
        varying vec2 vRive;
        #include <common>
        #include <fog_pars_fragment>
        void main() {
          vec2 p = vMonde.xz;
          vec4 na = texture2D(uVagues, p * vec2(0.075, 0.042) + vec2(0.006, 0.035) * uTemps);
          vec4 nb = texture2D(uVagues, p * vec2(0.19, 0.12) + vec2(-0.02, 0.085) * uTemps);
          float h = na.r * 0.6 + nb.g * 0.4;
          float rive = min(vRive.x, vRive.y);
          #ifdef LAVE
            float croute = smoothstep(0.47, 0.56, h + 0.12 * (nb.r - 0.5));
            vec3 c = mix(uClair, uFonce, croute * 0.92);
            float veine = 1.0 - smoothstep(0.0, 0.055, abs(h - 0.47));
            c = mix(c, uEcume, veine * 0.8);
            c = mix(c, uEcume, (1.0 - smoothstep(0.0, 0.4, rive - 0.6 * max(0.0, nb.r - 0.3))) * 0.7);
          #else
            vec2 pente = (na.ba - 0.5) + (nb.ba - 0.5) * 0.8;
            vec3 vue = normalize(cameraPosition - vMonde);
            vec3 n = normalize(vec3(pente.x * 0.55, 1.0, pente.y * 0.55));
            vec3 c = mix(uFonce, uClair, smoothstep(0.34, 0.66, h));
            float rasant = pow(1.0 - max(dot(n, vue), 0.0), 3.0);
            c = mix(c, uCiel, clamp(rasant * 0.85, 0.0, 0.8));
            float eclat = pow(max(dot(n, normalize(vue + uSoleil)), 0.0), 140.0);
            c += vec3(1.0, 0.97, 0.88) * eclat * uEclat * 0.9;
            float filet = (1.0 - smoothstep(0.0, 0.03, abs(na.g - 0.5))) * smoothstep(0.45, 0.62, nb.r);
            c = mix(c, uEcume, filet * 0.3);
            float bord = rive - 0.75 * max(0.0, nb.r - 0.3) - 0.07 * sin(uTemps * 2.2 + vMonde.z * 0.7);
            c = mix(c, uEcume, (1.0 - smoothstep(0.02, 0.24, bord)) * 0.85);
          #endif
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    }),
  );
}

// --- Le décor entier ---------------------------------------------------------------------------------------

/** La longueur (m) sur laquelle les arbres et les rochers se recyclent. */
const LONGUEUR = 186;

export interface Decor {
  cercle: THREE.Color;
  ecume: THREE.Color;
  rocher: THREE.Color;
  lave: boolean;
  vagues: THREE.Texture;
  /** Le plus haut qu'un minerai peut voler (sous la voûte). */
  plafond: number;
  image(dt: number, temps: number, d: number, X: number, camera: THREE.PerspectiveCamera, grains: Particules): void;
}

export function creerDecor(scene: THREE.Scene, lieu: IdLieu, riviere: Riviere, modeles: Modeles, a: Atelier): Decor {
  const l = LIEUX[lieu];
  const bas = new THREE.Color(l.ciel.bas);
  scene.background = bas;
  scene.fog = new THREE.Fog(bas, l.brume[0], l.brume[1]);
  scene.add(new THREE.HemisphereLight(l.lumiere.ciel, l.lumiere.sol, l.lumiere.force));
  const soleil = new THREE.DirectionalLight(l.lumiere.soleil, l.lumiere.forceSoleil);
  scene.add(soleil, soleil.target);
  const lampe = l.voute === undefined ? null : new THREE.PointLight(0xffb469, 130, 48, 1.6);
  if (lampe) scene.add(lampe);

  const ciel = new THREE.Mesh(a.garde(new THREE.CylinderGeometry(220, 220, 200, 48, 1, true)), a.garde(new THREE.MeshBasicMaterial({ map: a.garde(peindreCiel(l)), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })));
  ciel.renderOrder = -10;
  ciel.frustumCulled = false;
  scene.add(ciel);

  // Les rives : le bord de l'eau n'est jamais tout droit, mais la berge n'avance jamais sur la rivière.
  const recul = (dist: number, s: number): number => relief(dist * 0.16 + 500, s * 31 + 60) * 0.55;
  const { profil } = l.berge;
  const hauteur = (ecart: number, dist: number, s: number): number => {
    let i = 0;
    while (i < profil.length - 2 && profil[i + 1]![0] < ecart) i++;
    const [e0, y0] = profil[i]!;
    const [e1, y1] = profil[i + 1]!;
    const y = y0 + (y1 - y0) * Math.max(0, Math.min(1, (ecart - e0) / (e1 - e0 || 1)));
    const ample = l.voute === undefined ? Math.min(3.2, ecart * 0.17) : 0;
    return y + (relief(dist * 0.05 + 300 + s * 50, ecart * 0.07 + 20 + s * 9) * 2 - 1) * ample + (relief(dist * 0.4 + 700, ecart * 1.1 + 40 + s * 7) - 0.4) * 0.5 * Math.min(1, ecart * 1.6);
  };
  const f1 = new THREE.Color(l.berge.falaise[0]);
  const f2 = new THREE.Color(l.berge.falaise[1]);
  const s1 = new THREE.Color(l.berge.sol[0]);
  const s2 = new THREE.Color(l.berge.sol[1]);
  const vagues = a.garde(textureVagues());
  const eau = matiereEau(a, l, vagues);
  const bandes = [
    ruban(
      a,
      [-1, -0.5, 0, 0.5, 1].map((k) => ({ x: (w: number) => k * (w + 1.1), y: () => 0 })),
      eau,
      (dist, w, x) => [x + w + recul(dist, -1), w + recul(dist, 1) - x],
    ),
  ];
  const matBerge = a.garde(new THREE.MeshLambertMaterial({ map: a.grain, vertexColors: true, side: THREE.DoubleSide }));
  for (const s of [-1, 1])
    bandes.push(
      ruban(
        a,
        profil.map(([ecart, y]) => ({
          x: (w: number, dist: number) => s * (w + ecart + recul(dist, s)),
          // Sous terre, la paroi remonte par-dessus : sa hauteur vient droit du profil.
          y: l.voute === undefined ? (dist: number) => hauteur(ecart, dist, s) : (dist: number) => y + (relief(dist * 0.3 + 90, y * 1.3 + s * 11 + 40) - 0.5) * 0.5 * Math.min(1, ecart * 2),
          couleur: (dist: number, c: THREE.Color) => {
            const k = relief(dist * 0.23 + 900, ecart * 0.8 + s * 13 + 50);
            if (ecart < 0.7) c.copy(f1).lerp(f2, k);
            else c.copy(s1).lerp(s2, k);
            // Le pied de la berge est mouillé.
            if (ecart < 0.2) c.multiplyScalar(0.62);
          },
        })),
        matBerge,
      ),
    );
  if (l.voute !== undefined) {
    const v = l.voute;
    bandes.push(
      ruban(
        a,
        [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => ({
          x: (w: number) => k * (w + 3.4),
          y: (dist: number) => v + (1 - k * k) * 1.5 + (relief(dist * 0.25 + 40, k * 3 + 30) - 0.5) * 0.9,
          couleur: (dist: number, c: THREE.Color) => void c.copy(f1).lerp(s1, relief(dist * 0.3, k * 4 + 9)).multiplyScalar(0.75),
        })),
        matBerge,
      ),
    );
  }
  for (const b of bandes) scene.add(b.maillage);

  // Ce qui pousse : une seule maille par sorte, répétée. Chaque plant passé derrière repart devant.
  const place = new THREE.Object3D();
  const teinte = new THREE.Color();
  const semis = l.semis.map((r) => {
    const piece = r.modele === 'pic' || r.modele === 'stalactite' ? null : pieceDe(modeles, r.modele, a);
    const geo = piece?.geo ?? geoPic(a);
    const mat = piece?.mat ?? a.matiere(0xffffff, { flatShading: true });
    if (r.teinte) mat.color.set(r.teinte);
    if (r.neige) enneiger(mat);
    geo.computeBoundingBox();
    const demi = Math.hypot(geo.boundingBox!.max.x, geo.boundingBox!.max.z) * 0.85;
    const m = new THREE.InstancedMesh(geo, mat, r.nombre);
    m.frustumCulled = false;
    a.garde(m);
    const distances = new Float32Array(r.nombre);
    const poser = (i: number): void => {
      const s = Math.random() < 0.5 ? -1 : 1;
      const dist = distances[i]!;
      const t = r.taille[0] + (r.taille[1] - r.taille[0]) * Math.random();
      const voulu = r.ecart[0] + (r.ecart[1] - r.ecart[0]) * Math.random() ** 1.6;
      // Un pic ou un gros rocher ne déborde jamais sur la rivière, même dans un virage.
      const ecart = r.modele === 'pic' ? Math.max(voulu, t * 0.85 + 3) : r.modele === 'rocher' || r.modele === 'souche' ? Math.max(voulu, t * demi + 0.4) : voulu;
      place.position.x = riviere.centre(dist) + s * (riviere.demi(dist) + recul(dist, s) + ecart);
      place.position.z = -dist;
      place.scale.set(t, t, t);
      place.rotation.set((Math.random() - 0.5) * 0.08, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.08);
      if (r.modele === 'stalactite') {
        place.position.y = l.voute! + 1.7;
        place.scale.set(t * 0.5, -t - 0.8, t * 0.5);
      } else place.position.y = hauteur(ecart, dist, s) - (r.modele === 'pic' ? t * 0.32 : Math.min(0.9, t * 0.07));
      place.updateMatrix();
      m.setMatrixAt(i, place.matrix);
    };
    for (let i = 0; i < r.nombre; i++) {
      distances[i] = -24 + ((i + Math.random()) / r.nombre) * LONGUEUR;
      poser(i);
      m.setColorAt(i, teinte.setHSL(0.1, 0.15, 0.82 + Math.random() * 0.18));
    }
    scene.add(m);
    return {
      suivre(d: number): void {
        let change = false;
        for (let i = 0; i < r.nombre; i++)
          if (distances[i]! < d - 26) {
            distances[i]! += LONGUEUR;
            poser(i);
            change = true;
          }
        if (change) m.instanceMatrix.needsUpdate = true;
      },
    };
  });

  // La mine : des étais de bois, avec une longue barre de lumière sur chaque poteau.
  const etais: Array<{ objet: THREE.Group; poteaux: THREE.Mesh[]; dist: number }> = [];
  if (l.voute !== undefined) {
    const bois = a.matiere(0x9b6f45);
    const poteau = a.garde(new THREE.BoxGeometry(0.42, 6.4, 0.42).translate(0, 3, 0));
    const poutre = a.garde(new THREE.BoxGeometry(1, 0.5, 0.5));
    const barre = a.garde(new THREE.BoxGeometry(0.1, 1.9, 0.1).translate(0, 3, 0.24));
    const lueur = a.garde(new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
    for (let i = 0; i < 7; i++) {
      const objet = new THREE.Group();
      const poteaux = [-1, 1].map(() => {
        const p = new THREE.Mesh(poteau, bois);
        p.add(new THREE.Mesh(barre, lueur));
        objet.add(p);
        return p;
      });
      const haut = new THREE.Mesh(poutre, bois);
      haut.position.y = 6.1;
      haut.name = 'poutre';
      objet.add(haut);
      scene.add(objet);
      etais.push({ objet, poteaux, dist: 18 + i * 24 });
    }
  }
  const poserEtai = (e: (typeof etais)[number]): void => {
    const w = riviere.demi(e.dist) + 0.95;
    e.objet.position.set(riviere.centre(e.dist), 0, -e.dist);
    e.objet.rotation.y = -Math.atan((riviere.centre(e.dist + 1) - riviere.centre(e.dist - 1)) / 2);
    e.poteaux[0]!.position.x = -w;
    e.poteaux[1]!.position.x = w;
    e.objet.getObjectByName('poutre')!.scale.x = 2 * w + 1;
  };
  etais.forEach(poserEtai);

  const couleurAir = new THREE.Color(l.air?.couleur ?? '#ffffff');
  let reserveAir = 0;
  return {
    cercle: new THREE.Color(l.cercle),
    ecume: new THREE.Color(l.eau.ecume),
    rocher: new THREE.Color(l.rocher),
    lave: Boolean(l.eau.lave),
    vagues,
    plafond: l.voute === undefined ? 7 : 4.7,
    image(dt, temps, d, X, camera, grains) {
      eau.uniforms.uTemps!.value = temps;
      for (const b of bandes) b.suivre(d, riviere);
      for (const s of semis) s.suivre(d);
      for (const e of etais)
        if (e.dist < d - 12) {
          e.dist += 24 * etais.length;
          poserEtai(e);
        }
      ciel.position.set(camera.position.x, 70, camera.position.z);
      soleil.position.set(X + 9, 16, -d + 7);
      soleil.target.position.set(X, 0, -d - 8);
      lampe?.position.set(X, 3.4, -d - 2);
      if (l.air) {
        reserveAir += l.air.parSeconde * dt;
        while (reserveAir > 1) {
          reserveAir--;
          const devant = 4 + Math.random() * 34;
          grains.naitre(
            X + (Math.random() - 0.5) * 26,
            l.air.chute < 0 ? Math.random() * 3 : 0.5 + Math.random() * (l.voute === undefined ? 9 : 4),
            -d - devant,
            (Math.random() - 0.5) * 0.9,
            -l.air.chute * (0.6 + Math.random() * 0.8),
            // Portés un peu par le vent de la course : ils ne filent pas comme des traits.
            -8,
            2.2,
            l.air.taille * (0.7 + Math.random() * 0.8),
            couleurAir,
            l.air.brille,
            0,
            false,
          );
        }
      }
    },
  };
}
