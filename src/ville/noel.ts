// Le sapin de la place, pendant les fêtes (du 1er décembre au 6 janvier). Après sa séance du jour,
// l'enfant choisit une boule et l'accroche : une par jour où il a travaillé, jamais perdue, jamais
// tirée au sort. Un jour manqué n'enlève rien. Chaque année, un sapin neuf. Sans affichage (voir
// noel-ville.ts).

export interface EtatSapin {
  /** L'année de ce sapin (celle de son mois de décembre), ou '' avant la première boule. */
  annee: string;
  /** Les boules accrochées, dans l'ordre : l'identifiant de chaque couleur. */
  boules: string[];
  /** Le dernier jour où une boule a été accrochée. */
  dernier: string;
}

export const sapinNeuf = (): EtatSapin => ({ annee: '', boules: [], dernier: '' });

/** Le sapin est-il sur la place ce jour-là (AAAA-MM-JJ) ? */
export function periodeDesFetes(jour: string): boolean {
  const j = jour.slice(5);
  return j >= '12-01' || j <= '01-06';
}

/** L'année du sapin : en janvier, c'est encore celui de décembre. */
export function anneeDuSapin(jour: string): string {
  const an = Number(jour.slice(0, 4));
  return String(jour.slice(5) <= '01-06' ? an - 1 : an);
}

/** Les boules du sapin de cette année (celles d'un sapin passé ne comptent plus). */
export const boulesDuSapin = (s: EtatSapin, jour: string): string[] => (s.annee === anneeDuSapin(jour) ? s.boules : []);

export type Accrochage = 'oui' | 'seance' | 'deja';
export const peutAccrocher = (s: EtatSapin, jour: string, seanceFinie: boolean): Accrochage => (s.dernier === jour ? 'deja' : seanceFinie ? 'oui' : 'seance');

/** Accroche une boule de cette couleur ; null si celle du jour est déjà accrochée. */
export function accrocher(s: EtatSapin, jour: string, couleur: string): EtatSapin | null {
  if (s.dernier === jour) return null;
  return { annee: anneeDuSapin(jour), boules: [...boulesDuSapin(s, jour), couleur], dernier: jour };
}

/** Relit un sapin sauvegardé (absent avant la version 15 de l'état). */
export function lireSapin(v: unknown): EtatSapin {
  const s = v as Partial<EtatSapin> | null | undefined;
  if (typeof s !== 'object' || s === null || !Array.isArray(s.boules)) return sapinNeuf();
  return {
    annee: typeof s.annee === 'string' ? s.annee : '',
    boules: s.boules.filter((x): x is string => typeof x === 'string').slice(0, 60),
    dernier: typeof s.dernier === 'string' ? s.dernier : '',
  };
}

/** Où va la boule n° i sur le sapin : une spirale qui descend, bien répartie. h : 0 en bas du
 *  feuillage, 1 à la pointe ; a : l'angle autour du tronc (0 : devant). */
export function placeDeLaBoule(i: number): { h: number; a: number } {
  // Les premières boules sont devant, à hauteur des yeux ; les suivantes font le tour.
  const h = 0.16 + ((i * 0.618034 + 0.34) % 1) * 0.6;
  const cote = i % 3 === 2 ? Math.PI : 0;
  return { h, a: cote + (((i * 0.754878 + 0.5) % 1) - 0.5) * 2.3 };
}
