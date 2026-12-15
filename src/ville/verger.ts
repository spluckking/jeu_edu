// Le verger, sans affichage. On plante un jeune arbre acheté à la pépinière, on l'arrose une fois
// par jour tant qu'il grandit (jeune arbre, puis arbuste, puis fleurs), et quand il a eu assez de
// jours d'eau il porte ses fruits. Un grand arbre n'a plus besoin d'eau (ses racines vont la
// chercher loin) et ne s'arrache jamais : après chaque cueillette il refleurit, puis redonne des
// fruits quelques jours plus tard. Un arbre oublié ne meurt pas : il attend.
//
// La cueillette se range dans des paniers, autant de fruits dans chaque panier : c'est le partage
// (« 12 cerises dans 3 paniers, c'est 4 par panier »). La rivière fait l'inverse (des groupes
// qu'on réunit) ; le nombre de paniers et de fruits change chaque jour.

import { ecart } from '../dictee/leitner.ts';

export interface Arbre {
  /** L'espèce plantée (l'identifiant du jeune arbre vendu à la pépinière). */
  espece: string;
  /** Les jours où il a été arrosé (tant qu'il grandit). */
  arrosages: string[];
  /** Le dernier jour de cueillette, ou null s'il n'a jamais donné de fruits. */
  cueilli: string | null;
}

/** Un emplacement du verger : un arbre, ou rien. */
export type Emplacement = Arbre | null;

export interface Espece {
  id: string;
  fruit: string;
  /** Jours d'arrosage avant les premiers fruits. */
  jours: number;
  /** Jours entre une cueillette et les fruits suivants. */
  repousse: number;
}

export type EtapeArbre = 'libre' | 'jeune' | 'arbuste' | 'fleurs' | 'fruits';

export const vergerNeuf = (emplacements: number): Emplacement[] => Array.from({ length: emplacements }, () => null);

export const estGrand = (a: Arbre, e: Espece): boolean => a.arrosages.length >= e.jours;

export function etapeArbre(a: Emplacement, e: Espece | undefined, jour: string): EtapeArbre {
  if (!a || !e) return 'libre';
  const n = a.arrosages.length;
  if (n < e.jours) return n >= e.jours - 1 ? 'fleurs' : n >= Math.floor(e.jours / 2) ? 'arbuste' : 'jeune';
  if (a.cueilli === null) return 'fruits';
  return ecart(a.cueilli, jour) >= e.repousse ? 'fruits' : 'fleurs';
}

/** Dans combien de jours les fruits (0 : ils sont là). Pour un arbre qui grandit : les arrosages qui manquent. */
export function joursAvantFruits(a: Arbre, e: Espece, jour: string): number {
  if (!estGrand(a, e)) return e.jours - a.arrosages.length;
  if (a.cueilli === null) return 0;
  return Math.max(0, e.repousse - ecart(a.cueilli, jour));
}

export const planter = (place: Emplacement, espece: string): Arbre | null => (place ? null : { espece, arrosages: [], cueilli: null });

/** Arroser : une fois par jour, seulement tant que l'arbre grandit. */
export function arroser(a: Arbre, e: Espece | undefined, jour: string): Arbre | null {
  if (!e || estGrand(a, e) || a.arrosages.includes(jour)) return null;
  return { ...a, arrosages: [...a.arrosages, jour] };
}

/** A-t-il besoin d'eau aujourd'hui ? */
export const aSoif = (a: Emplacement, e: Espece | undefined, jour: string): boolean => !!a && !!e && !estGrand(a, e) && !a.arrosages.includes(jour);

const TAILLES = [2, 3, 4, 5];

/** La cueillette de ce jour-là pour cet emplacement : combien de paniers, combien par panier. */
export function cueilletteDuJour(jour: string, emplacement: number): { paniers: number; parPanier: number } {
  const r = Math.max(0, ecart('2026-01-01', jour)) + emplacement;
  return { paniers: 2 + (r % 3), parPanier: TAILLES[(r * 3 + 1) % TAILLES.length] ?? 3 };
}

/** Cueillir un arbre qui porte ses fruits : il refleurit aussitôt. */
export function cueillir(
  a: Emplacement,
  e: Espece | undefined,
  jour: string,
  emplacement: number,
): { arbre: Arbre; fruit: string; nombre: number; paniers: number; parPanier: number } | null {
  if (!a || !e || etapeArbre(a, e, jour) !== 'fruits') return null;
  const { paniers, parPanier } = cueilletteDuJour(jour, emplacement);
  return { arbre: { ...a, cueilli: jour }, fruit: e.fruit, nombre: paniers * parPanier, paniers, parPanier };
}

/** Le partage est-il juste : tous les fruits rangés, autant dans chaque panier ? */
export const partageJuste = (paniers: readonly number[], total: number): boolean =>
  paniers.length > 0 && paniers.reduce((s, n) => s + n, 0) === total && paniers.every((n) => n === paniers[0]);

/** Relit un verger sauvegardé : les arbres abîmés deviennent des emplacements libres. */
export function lireVerger(v: unknown, emplacements: number): Emplacement[] {
  const brut = Array.isArray(v) ? v : [];
  return Array.from({ length: emplacements }, (_, i) => {
    const x = brut[i] as Partial<Arbre> | null | undefined;
    if (!x || typeof x.espece !== 'string' || !Array.isArray(x.arrosages)) return null;
    return {
      espece: x.espece,
      arrosages: x.arrosages.filter((j): j is string => typeof j === 'string'),
      cueilli: typeof x.cueilli === 'string' ? x.cueilli : null,
    };
  });
}
