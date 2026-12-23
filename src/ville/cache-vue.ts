// Qu'est-ce qui cache le personnage ? La caméra, haute, le regarde toujours du sud : dès qu'il passe
// derrière une maison ou un arbre, il disparaît. Ici, le calcul seulement (le dessin est dans
// transparence.ts) : chaque bâtiment est réduit à une grille au sol, avec dans chaque case du plus
// bas au plus haut de ce qui s'y trouve ; on suit la ligne du personnage à la caméra, et on regarde si
// elle traverse. C'est assez léger pour être refait à chaque image, même sur la tablette.

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** La forme simplifiée d'un objet de la ville. */
export interface Silhouette {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  haut: number;
  /** Y a-t-il quelque chose à cet endroit ? */
  plein(x: number, y: number, z: number): boolean;
}

/** Le côté d'une case, en mètres. */
const CASE = 0.4;

/** La silhouette d'un maillage posé. sommets : x, y, z à la suite, déjà à leur place dans la ville ;
 *  index : trois sommets par triangle. */
export function silhouette(sommets: ArrayLike<number>, index: ArrayLike<number>, cote = CASE): Silhouette {
  let xMin = Infinity;
  let xMax = -Infinity;
  let zMin = Infinity;
  let zMax = -Infinity;
  let haut = -Infinity;
  for (let i = 0; i < sommets.length; i += 3) {
    const x = sommets[i]!;
    const y = sommets[i + 1]!;
    const z = sommets[i + 2]!;
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
    if (y > haut) haut = y;
    if (z < zMin) zMin = z;
    if (z > zMax) zMax = z;
  }
  if (haut === -Infinity) return { xMin: 0, xMax: 0, zMin: 0, zMax: 0, haut, plein: () => false };
  const nx = Math.floor((xMax - xMin) / cote) + 1;
  const nz = Math.floor((zMax - zMin) / cote) + 1;
  const bas = new Float32Array(nx * nz).fill(Infinity);
  const hauts = new Float32Array(nx * nz).fill(-Infinity);
  const noter = (x: number, y: number, z: number): void => {
    const c = Math.floor((x - xMin) / cote) + Math.floor((z - zMin) / cote) * nx;
    if (y < bas[c]!) bas[c] = y;
    if (y > hauts[c]!) hauts[c] = y;
  };
  for (let i = 0; i < sommets.length; i += 3) noter(sommets[i]!, sommets[i + 1]!, sommets[i + 2]!);
  // Un grand triangle (un mur, un pan de toit) passe par des cases où il n'a aucun sommet : on y sème
  // des points, deux par case. Les autres (presque tous) n'ont rien de plus à noter.
  const petit = (cote / 2) ** 2;
  for (let i = 0; i + 2 < index.length; i += 3) {
    const a = index[i]! * 3;
    const b = index[i + 1]! * 3;
    const c = index[i + 2]! * 3;
    const ux = sommets[b]! - sommets[a]!;
    const uy = sommets[b + 1]! - sommets[a + 1]!;
    const uz = sommets[b + 2]! - sommets[a + 2]!;
    const vx = sommets[c]! - sommets[a]!;
    const vy = sommets[c + 1]! - sommets[a + 1]!;
    const vz = sommets[c + 2]! - sommets[a + 2]!;
    const long2 = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (vx - ux) ** 2 + (vy - uy) ** 2 + (vz - uz) ** 2);
    if (long2 <= petit) continue;
    const n = Math.ceil((Math.sqrt(long2) * 2) / cote);
    for (let j = 0; j <= n; j++)
      for (let k = 0; k <= n - j; k++) noter(sommets[a]! + (ux * j + vx * k) / n, sommets[a + 1]! + (uy * j + vy * k) / n, sommets[a + 2]! + (uz * j + vz * k) / n);
  }
  return {
    xMin,
    xMax,
    zMin,
    zMax,
    haut,
    plein(x, y, z) {
      const i = Math.floor((x - xMin) / cote);
      const k = Math.floor((z - zMin) / cote);
      if (i < 0 || k < 0 || i >= nx || k >= nz) return false;
      const c = i + k * nx;
      return y >= bas[c]! && y <= hauts[c]!;
    },
  };
}

/** Le profil d'un arbre, à la taille 1 : par anneau autour du tronc, du plus bas au plus haut. Tous
 *  les arbres d'une sorte le partagent. sommets : autour du tronc (x = z = 0), le pied à y = 0. */
export interface Profil {
  rayon: number;
  haut: number;
  bas: Float32Array;
  hauts: Float32Array;
}
export function profil(sommets: ArrayLike<number>, anneau = CASE / 2): Profil {
  let rayon = 0;
  let haut = 0;
  for (let i = 0; i < sommets.length; i += 3) {
    rayon = Math.max(rayon, Math.hypot(sommets[i]!, sommets[i + 2]!));
    haut = Math.max(haut, sommets[i + 1]!);
  }
  const n = Math.floor(rayon / anneau) + 1;
  const bas = new Float32Array(n).fill(Infinity);
  const hauts = new Float32Array(n).fill(-Infinity);
  for (let i = 0; i < sommets.length; i += 3) {
    const a = Math.floor(Math.hypot(sommets[i]!, sommets[i + 2]!) / anneau);
    bas[a] = Math.min(bas[a]!, sommets[i + 1]!);
    hauts[a] = Math.max(hauts[a]!, sommets[i + 1]!);
  }
  return { rayon, haut, bas, hauts };
}

/** Un arbre planté là, à cette taille. */
export function silhouetteDArbre(p: Profil, x: number, z: number, taille: number): Silhouette {
  const r = p.rayon * taille;
  const n = p.bas.length;
  return {
    xMin: x - r,
    xMax: x + r,
    zMin: z - r,
    zMax: z + r,
    haut: p.haut * taille,
    plein(px, y, pz) {
      const a = Math.floor((Math.hypot(px - x, pz - z) / r) * n);
      return a < n && y >= p.bas[a]! * taille && y <= p.hauts[a]! * taille;
    },
  };
}

/** La silhouette coupe-t-elle la ligne qui va de ce point à la caméra ? */
export function coupe(s: Silhouette, de: Point3, camera: Point3): boolean {
  const dx = camera.x - de.x;
  const dy = camera.y - de.y;
  const dz = camera.z - de.z;
  // La partie de la ligne au-dessus de l'objet (0 : le personnage ; 1 : la caméra).
  let debut = 0;
  let fin = 1;
  for (const [o, d, min, max] of [
    [de.x, dx, s.xMin, s.xMax],
    [de.z, dz, s.zMin, s.zMax],
    [de.y, dy, -Infinity, s.haut],
  ] as const) {
    if (Math.abs(d) < 1e-9) {
      if (o < min || o > max) return false;
      continue;
    }
    const a = (min - o) / d;
    const b = (max - o) / d;
    debut = Math.max(debut, Math.min(a, b));
    fin = Math.min(fin, Math.max(a, b));
  }
  if (debut >= fin) return false;
  const pas = CASE / 2 / Math.max(1e-6, Math.hypot(dx, dy, dz));
  for (let t = debut; t <= fin; t += pas) if (s.plein(de.x + dx * t, de.y + dy * t, de.z + dz * t)) return true;
  return false;
}

/** Les points du personnage qu'on regarde : la tête et le ventre, au milieu et de chaque côté. */
const TETE = 1.45;
const VENTRE = 0.8;
const COTE = 0.45;

/** Faut-il voir à travers cet objet ? On commence quand il cache la tête et le ventre ; on ne
 *  s'arrête que quand plus rien n'est caché, sinon l'objet clignoterait au bord. */
export function voirATravers(s: Silhouette, heros: Point3, camera: Point3, deja: boolean): boolean {
  // Loin de la ligne du regard : rien à calculer (presque tous les objets de la ville).
  if (Math.min(heros.x, camera.x) - COTE > s.xMax || Math.max(heros.x, camera.x) + COTE < s.xMin) return false;
  if (Math.min(heros.z, camera.z) > s.zMax || Math.max(heros.z, camera.z) < s.zMin) return false;
  const cache = (cote: number, hauteur: number): boolean => coupe(s, { x: heros.x + cote, y: heros.y + hauteur, z: heros.z }, camera);
  if (!deja) return cache(0, TETE) && cache(0, VENTRE);
  for (const cote of [0, -COTE, COTE]) if (cache(cote, TETE) || cache(cote, VENTRE)) return true;
  return false;
}
