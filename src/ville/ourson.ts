// L'ourson perdu : une demande sur plusieurs jours, en jeu de piste. Maman ourse, au bois des
// mûres, a perdu son petit. Chaque trace se lit : elle décrit un lieu sans le nommer (« la maison
// où l'on envoie des lettres »), et l'enfant doit comprendre où aller. Sur place, il trouve un
// indice et la trace suivante. Deux traces par jour au plus : la piste dure quelques jours. À la
// fin, l'ourson dort au bord de l'étang ; l'enfant le ramène à sa maman.
// Pur : testé dans ourson.test.ts. Les textes sont dans content/ville/ourson.json.

import type { Jour } from '../memoire/jours.ts';

/** Combien de traces on peut suivre le même jour. */
export const TRACES_PAR_JOUR = 2;

export interface EtatOurson {
  /** -1 : pas encore commencé ; 0…n-1 : la trace à trouver ; n : l'ourson est retrouvé ; n+1 : rendu à sa maman. */
  etape: number;
  /** Le dernier jour où une trace a été trouvée, et combien ce jour-là. */
  jour: Jour;
  ceJour: number;
}

export const oursonNeuf = (): EtatOurson => ({ etape: -1, jour: '', ceJour: 0 });

export function lireOurson(brut: unknown): EtatOurson {
  const o = brut as Partial<EtatOurson> | null;
  if (!o || typeof o !== 'object' || !Number.isInteger(o.etape) || typeof o.jour !== 'string' || !Number.isInteger(o.ceJour)) return oursonNeuf();
  return { etape: Math.max(-1, o.etape as number), jour: o.jour, ceJour: Math.max(0, o.ceJour as number) };
}

export function commencer(e: EtatOurson): EtatOurson {
  return e.etape < 0 ? { ...e, etape: 0 } : e;
}

/** Peut-on suivre une trace aujourd'hui ? */
export function peutChercher(e: EtatOurson, jour: Jour): boolean {
  return e.jour !== jour || e.ceJour < TRACES_PAR_JOUR;
}

/** La trace de l'étape en cours est trouvée (rien si ce n'est pas le moment). */
export function trouver(e: EtatOurson, jour: Jour, traces: number): EtatOurson | null {
  if (e.etape < 0 || e.etape >= traces || !peutChercher(e, jour)) return null;
  return { etape: e.etape + 1, jour, ceJour: e.jour === jour ? e.ceJour + 1 : 1 };
}

/** L'ourson retrouvé est rendu à sa maman. */
export function rendre(e: EtatOurson, traces: number): EtatOurson | null {
  return e.etape === traces ? { ...e, etape: traces + 1 } : null;
}
