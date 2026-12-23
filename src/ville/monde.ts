// Le plan de la ville, en un seul endroit : où sont les lieux, par où passent les chemins, la
// rivière (qu'on traverse par le pont), l'étang et sa plage, le bois. Rien n'est aligné au
// cordeau : les chemins serpentent, les bâtiments sont un peu tournés, les arbres en bosquets.
// Ce fichier ne dessine rien : il calcule (voir monde-scene.ts pour le dessin).

export interface Point {
  x: number;
  z: number;
}
export interface Lieu extends Point {
  /** 0 : face à la caméra (+z). */
  cap: number;
}

/** Les limites de la promenade. */
export const BORDS = { xMin: -95, xMax: 118, zMin: -90, zMax: 85 };

export const RAYON_PLACE = 9;

/** Tous les lieux. La place est au centre ; la fête foraine loin au nord-est, après la rivière :
 *  on y entre par le sud, et on voit les stands de face en avançant. */
export const LIEUX = {
  maison: { x: 5, z: -30, cap: -0.15 },
  potager: { x: 19, z: -27, cap: 0 },
  pommier: { x: 13, z: -14, cap: 0.4 },
  verger: { x: -8, z: -31, cap: 0 },
  pepiniere: { x: 33, z: -17, cap: 0.23 },
  pepinieriste: { x: 30.2, z: -13.4, cap: 1.0 },
  epicerie: { x: 23, z: 5, cap: -1.15 },
  epiciere: { x: 17.6, z: 7.6, cap: -1.9 },
  poste: { x: -21, z: 9, cap: 1.25 },
  postiere: { x: -15.6, z: 10.4, cap: 1.9 },
  boulangerie: { x: -17, z: -22, cap: 0.35 },
  tableau: { x: 6.2, z: 4.6, cap: -0.5 },
  murDesMots: { x: -6.8, z: -6.2, cap: 0.5 },
  tour: { x: -31, z: -12, cap: 0.3 },
  pont: { x: 46.5, z: 1.5, cap: Math.PI / 2 },
  ponton: { x: -27.5, z: 33, cap: 2.3 },
  /** Maman ourse, à l'orée du bois, près des buissons de mûres (l'ourson perdu). */
  ourse: { x: -39.5, z: -9, cap: 0.9 },
  portailFete: { x: 84, z: -7, cap: Math.PI / 2 },
  fete: { x: 85, z: -32, cap: 0 },
} satisfies Record<string, Lieu>;

/** La fontaine, au milieu de la place. */
export const FONTAINE = { diametre: 4.8 };

/** Le décor (decor-ville.ts), le sapin des fêtes et le chat : on ne joue pas avec tout, mais la ville
 *  a l'air vivante. cap d'une clôture : 0, elle suit l'axe z ; un quart de tour, l'axe x. */
export const DECOR = {
  maisonBleue: { x: 17, z: 21.5, cap: -0.18 },
  maisonJaune: { x: 3.4, z: 19.6, cap: 0.2 },
  moulin: { x: -36.5, z: 17, cap: 0.3 },
  barque: { x: -32.2, z: 37.4, cap: 2.0 },
  panneau: { x: 10.8, z: -3.6, cap: -0.2 },
  chat: { x: 11.2, z: -25.4 },
  sapin: { x: -6.1, z: 5.4, cap: 0.35 },
  cadeaux: { x: -4.6, z: 6.7, cap: 0.4 },
  bonhomme: { x: 6.6, z: -6.6, cap: -0.35 },
  rochers: [
    { x: -21.6, z: 38.5, cap: 0.4, taille: 1.1 },
    { x: -45, z: 30.6, cap: 2.1, taille: 0.8 },
    { x: -54.5, z: 41, cap: 1.2, taille: 1.3 },
    { x: 41.8, z: 8.5, cap: 0.9, taille: 1 },
    { x: 52.4, z: -6, cap: 2.6, taille: 1.2 },
    { x: 41.4, z: -14, cap: 4.1, taille: 0.8 },
    { x: 54, z: 15, cap: 5.2, taille: 0.9 },
    { x: 52.5, z: -45, cap: 3.3, taille: 1.4 },
    { x: -34, z: -6.4, cap: 1.7, taille: 0.7 },
    { x: -52, z: 3.4, cap: 0.2, taille: 1.1 },
    { x: 12.6, z: -40, cap: 2.9, taille: 1 },
    { x: 24.6, z: 31.4, cap: 0.8, taille: 0.8 },
    { x: 60.5, z: 5.4, cap: 4.8, taille: 0.7 },
  ],
  souches: [
    { x: -37.5, z: 1.6, cap: 0.6, taille: 1 },
    { x: -47.5, z: -8.4, cap: 2.4, taille: 0.8 },
    { x: -12.8, z: -28.5, cap: 4.4, taille: 0.8 },
    { x: 7.2, z: 31, cap: 1.1, taille: 0.9 },
    { x: 22, z: -9.5, cap: 3, taille: 0.8 },
  ],
  clotures: [
    { x: -0.6, z: 22.6, cap: 1.75, taille: 1 },
    { x: 11, z: 24.9, cap: 1.38, taille: 1 },
    { x: 12.9, z: 24.8, cap: 1.72, taille: 1 },
    { x: 21.8, z: 24, cap: 1.9, taille: 1 },
    { x: 15.10, z: -30.7, cap: 1.571, taille: 1 },
    { x: 16.88, z: -30.7, cap: 1.571, taille: 1 },
    { x: 18.66, z: -30.7, cap: 1.571, taille: 1 },
    { x: 20.44, z: -30.7, cap: 1.571, taille: 1 },
    { x: 22.22, z: -30.7, cap: 1.571, taille: 1 },
    { x: 23.15, z: -29.8, cap: 0, taille: 1 },
    { x: 23.15, z: -28.02, cap: 0, taille: 1 },
  ],
  lanternes: [
    { x: -9.8, z: -3.6, cap: 0, taille: 1 },
    { x: 7.6, z: 7, cap: 0, taille: 1 },
    { x: 5.2, z: -8.2, cap: 0, taille: 1 },
    { x: 2.6, z: 23.6, cap: 0, taille: 1 },
    { x: 24.6, z: 24.2, cap: 0, taille: 1 },
    { x: -20.4, z: 22, cap: 0, taille: 1 },
    { x: 8.2, z: -20.6, cap: 0, taille: 1 },
    { x: 37, z: 0.2, cap: 0, taille: 1 },
    { x: 57, z: -1.6, cap: 0, taille: 1 },
    { x: -13.4, z: 5.4, cap: 0, taille: 1 },
  ],
} as const;

/** La fête foraine, après le portail (au sud) : une allée monte vers la grande roue, tout au fond ;
 *  stands et manèges sont semés de part et d'autre, pas alignés, tous tournés vers le sud (on les
 *  voit de face en avançant) et un peu vers l'allée. Chaque forain se tient devant son stand. */
export const FETE = {
  stands: {
    chamboule: { x: 72, z: -17, cap: 0.3 },
    confiserie: { x: 64.5, z: -29, cap: 0.45 },
    horloge: { x: 94, z: -28.5, cap: -0.2 },
    peche: { x: 105, z: -33, cap: -0.45 },
    chantier: { x: 67, z: -45, cap: 0.35 },
  },
  maneges: {
    glaces: { x: 99, z: -16, cap: -0.35 },
    autos: { x: 76, z: -36, cap: 0.2 },
    trampoline: { x: 103.5, z: -46.5, cap: -0.4 },
    chaises: { x: 70.5, z: -56, cap: 0.25 },
  },
  roue: { x: 86, z: -54, cap: 0 },
  /** Le guichet de l'entrée sert de vitrine des lots, le mercredi et le samedi. */
  vitrine: { x: 90.5, z: -10.5, cap: -0.45 },
  /** Le forain de la roue, à gauche devant elle ; les forains qui ont fini viennent aider à droite. */
  forainRoue: { x: 79.5, z: -47.5, cap: 0.3 },
  aidesRoue: [0, 1, 2, 3, 4].map((i) => ({ x: 91 + i * 1.5, z: -46.5 - Math.sin((i / 4) * Math.PI) * 1.2, cap: Math.PI - 0.3 + i * 0.12 })),
  /** Le quai du Golem Express, à l'ouest, là où la rivière longe la fête : où l'on embarque, le
   *  ponton, la barque (son avant vers le quai) et son enseigne. */
  quai: {
    embarquer: { x: 57.4, z: -31 },
    ponton: { x: 55.3, z: -31.6, cap: Math.PI / 2 },
    barque: { x: 51.4, z: -31.4, cap: -2.2 },
    enseigne: { x: 57.6, z: -35, cap: 0.35 },
  },
  /** Le sol de la fête : une grande place de terre battue, un peu ovale. */
  rx: 30,
  rz: 29,
  /** Les lampadaires de l'allée, deux par deux ; des guirlandes de fanions passent de l'un à l'autre. */
  lampadaires: [
    { x: 80.5, z: -12.5 },
    { x: 87.5, z: -12 },
    { x: 80.8, z: -24 },
    { x: 87.3, z: -24.5 },
    { x: 81.6, z: -42.5 },
    { x: 87.2, z: -42 },
  ],
  /** Le décor : on ne joue pas avec, mais la fête a l'air vivante. longueur : au sol, en mètres. */
  deco: [
    { modele: 'guichet', x: 90.5, z: -10.5, cap: -0.45, longueur: 3.2, r: 1.5 },
    { modele: 'camion-gaufres', x: 61, z: -17.5, cap: 0.65, longueur: 5.5, r: 2.4 },
    { modele: 'chariot-popcorn', x: 77.5, z: -25, cap: 0.5, longueur: 2.4, r: 1.1 },
    { modele: 'chariot-ballons', x: 91.5, z: -20.5, cap: -0.35, longueur: 2.4, r: 1.1 },
    { modele: 'force-metre', x: 107, z: -21, cap: -0.6, longueur: 2.8, r: 1.2 },
    { modele: 'table-parasol', x: 92.5, z: -39.5, cap: 0.2, longueur: 3.2, r: 1.6 },
    { modele: 'table-parasol', x: 59.5, z: -38, cap: -0.3, longueur: 3.2, r: 1.6 },
    { modele: 'table-parasol', x: 98.5, z: -25, cap: 0.6, longueur: 3, r: 1.5 },
  ],
} as const;

/** Dans l'enceinte de la fête (marge : un peu autour). */
export function dansLaFete(x: number, z: number, marge = 0): boolean {
  const u = (x - LIEUX.fete.x) / (FETE.rx + marge);
  const v = (z - LIEUX.fete.z) / (FETE.rz + marge);
  return u * u + v * v < 1;
}

/** Où se tient un forain : un peu devant son stand. */
export function devantLeStand(s: Lieu, d = 2.8): Lieu {
  return { x: s.x + Math.sin(s.cap) * d, z: s.z + Math.cos(s.cap) * d, cap: s.cap };
}

/** Les buissons de mûres, dans une clairière du bois. */
export const BUISSONS_MURES: Point[] = [
  { x: -44, z: -6 },
  { x: -48.5, z: -1.5 },
  { x: -42, z: 2.5 },
];

/** Les chemins, comme des suites de points (la courbe passe par chacun). */
export const CHEMINS: Point[][] = [
  // Vers la maison et le potager, au nord.
  [{ x: 1.5, z: -8.6 }, { x: 0, z: -16 }, { x: 4, z: -23 }, { x: 5, z: -26 }],
  [{ x: 4, z: -23 }, { x: 11, z: -24 }, { x: 16, z: -25.5 }],
  // Vers le verger, à gauche de la maison.
  [{ x: 0, z: -16 }, { x: -3.5, z: -21 }, { x: -7, z: -25 }],
  // Vers l'épicerie, à l'est de la place.
  [{ x: 8.6, z: 2.5 }, { x: 13, z: 5.5 }, { x: 18, z: 6 }],
  // Vers la pépinière, depuis la grande route.
  [{ x: 28, z: -1 }, { x: 30, z: -6.5 }, { x: 29.8, z: -11 }],
  // Vers la poste, à l'ouest.
  [{ x: -8.6, z: 3 }, { x: -12, z: 7.5 }, { x: -16.5, z: 9 }],
  // Vers le chantier, au nord-ouest.
  [{ x: -6.5, z: -6.2 }, { x: -10, z: -12 }, { x: -15.5, z: -18.5 }],
  // La grande route de la fête : elle serpente, passe le pont, puis monte vers le portail, au sud
  // de la fête.
  [{ x: 9, z: -1 }, { x: 18, z: -4.5 }, { x: 28, z: -1 }, { x: 37, z: 3 }, { x: 46.5, z: 1.5 }, { x: 56, z: 1 }, { x: 68, z: 3 }, { x: 79, z: 0.5 }, { x: 84, z: -3 }, { x: 84, z: -7 }],
  // Vers l'étang, au sud-ouest.
  [{ x: -4, z: 8.4 }, { x: -9, z: 17 }, { x: -18, z: 24 }, { x: -25, z: 30.5 }],
  // Vers le bois, à l'ouest.
  [{ x: -9, z: -1.5 }, { x: -20, z: -3.5 }, { x: -31, z: -1 }, { x: -39, z: -2 }],
  // Le hameau, au sud de la place : il part du chemin de l'étang et rejoint la grande route.
  [{ x: -9, z: 17 }, { x: -4, z: 22.5 }, { x: 4, z: 26.4 }, { x: 13, z: 28.4 }, { x: 22, z: 27.2 }, { x: 29, z: 22 }, { x: 30.6, z: 13 }, { x: 30, z: 5 }, { x: 28, z: -1 }],
  // Vers le moulin, au-dessus de l'étang.
  [{ x: -18, z: 24 }, { x: -26, z: 23.6 }, { x: -34, z: 21.4 }],
  // Vers la tour des lettres doubles.
  [{ x: -20, z: -3.5 }, { x: -25, z: -8 }, { x: -29.5, z: -10.5 }],
];
export const LARGEUR_CHEMIN = 2.4;

/** La rivière, du nord au sud, à l'est du bourg. */
export const RIVIERE: Point[] = [
  { x: 49, z: -95 },
  { x: 40, z: -62 },
  { x: 51, z: -30 },
  { x: 45, z: -8 },
  { x: 46.5, z: 1.5 },
  { x: 49, z: 18 },
  { x: 41, z: 50 },
  { x: 47, z: 95 },
];
export const LARGEUR_RIVIERE = 8;
/** Le pont : on peut passer l'eau sur cette longueur, dans cette largeur. */
export const PONT = { longueur: 12, largeur: 3.4 };

/** L'étang et sa plage, au sud-ouest. */
export const ETANG = { x: -38, z: 41, rx: 15, rz: 9.5 };

/** Une courbe douce qui passe par tous les points (Catmull-Rom), échantillonnée. */
export function courbe(points: readonly Point[], pas = 0.8): Point[] {
  const r: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const n = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / pas));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      r.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) });
    }
  }
  const dernier = points[points.length - 1];
  if (dernier) r.push(dernier);
  return r;
}

/** Distance d'un point à une ligne brisée. */
export function distanceA(ligne: readonly Point[], x: number, z: number): number {
  let min = Infinity;
  for (let i = 0; i < ligne.length - 1; i++) {
    const a = ligne[i]!;
    const b = ligne[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    min = Math.min(min, Math.hypot(x - (a.x + t * dx), z - (a.z + t * dz)));
  }
  return min;
}

const lignesChemins = CHEMINS.map((c) => courbe(c));
const ligneRiviere = courbe(RIVIERE, 2);

export const surUnChemin = (x: number, z: number, marge = 0): boolean => lignesChemins.some((l) => distanceA(l, x, z) < LARGEUR_CHEMIN / 2 + marge);
/** À quelle distance du milieu de la rivière (pour entendre l'eau couler). */
export const distanceALaRiviere = (x: number, z: number): number => distanceA(ligneRiviere, x, z);
export const dansLaRiviere = (x: number, z: number, marge = 0): boolean => distanceA(ligneRiviere, x, z) < LARGEUR_RIVIERE / 2 + marge;
export function dansLEtang(x: number, z: number, marge = 0): boolean {
  const u = (x - ETANG.x) / (ETANG.rx + marge);
  const v = (z - ETANG.z) / (ETANG.rz + marge);
  return u * u + v * v < 1;
}
/** Sur le pont (qui enjambe la rivière d'ouest en est). */
export const surLePont = (x: number, z: number): boolean => Math.abs(x - LIEUX.pont.x) < PONT.longueur / 2 && Math.abs(z - LIEUX.pont.z) < PONT.largeur / 2;

/** Là où l'enfant ne peut pas marcher : l'eau, sauf sur le pont. */
export const dansLEau = (x: number, z: number): boolean => !surLePont(x, z) && (dansLaRiviere(x, z) || dansLEtang(x, z));

export const lignes = { chemins: lignesChemins, riviere: ligneRiviere };

/** Là où rien ne doit pousser : place, chemins, eau, plage, abords des lieux. */
export function occupe(x: number, z: number, lieux: readonly (Point & { r: number })[]): boolean {
  if (Math.hypot(x, z) < RAYON_PLACE + 0.6) return true;
  if (surUnChemin(x, z, 0.4) || dansLaRiviere(x, z, 1.2) || dansLEtang(x, z, 4)) return true;
  return lieux.some((l) => Math.hypot(x - l.x, z - l.z) < l.r);
}

/** Un tirage stable : les arbres sont toujours au même endroit. */
export function hasardStable(graine: number): () => number {
  let g = graine;
  return () => (g = (g * 16807) % 2147483647) / 2147483647;
}
