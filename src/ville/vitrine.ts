// La vitrine des lots, à la fête foraine : ouverte le mercredi et le samedi. L'enfant y choisit un
// lot (une tenue pour son personnage ou un meuble pour devant sa maison), une fois par jour
// d'ouverture, quand sa séance du jour est finie. Jamais de tirage au sort : la vitrine montre les
// lots que l'enfant n'a pas encore, dans l'ordre du catalogue, en avançant d'un cran à chaque
// ouverture (la surprise du jour, mais c'est l'enfant qui choisit). Pur : testé dans vitrine.test.ts.

import { ecartEnJours, jourDeSemaine, type Jour } from '../memoire/jours.ts';

/** Mercredi et samedi (0 = dimanche). */
export const JOURS_VITRINE = [3, 6];
/** Combien de lots la vitrine montre à la fois. */
export const LOTS_EN_VITRINE = 3;

export function vitrineOuverte(jour: Jour): boolean {
  return JOURS_VITRINE.includes(jourDeSemaine(jour));
}

/** Le rang d'une ouverture : +1 à chaque mercredi et à chaque samedi. */
export function rangDOuverture(jour: Jour): number {
  // Un lundi de référence : le mercredi qui suit a le rang 0, le samedi le rang 1, etc.
  const semaines = Math.floor(ecartEnJours('2026-01-05', jour) / 7);
  return semaines * 2 + (jourDeSemaine(jour) === 6 || jourDeSemaine(jour) === 0 ? 1 : 0);
}

/** Les lots en vitrine ce jour-là : ceux du catalogue que l'enfant n'a pas encore, à partir d'un
 *  rang qui avance à chaque ouverture ; rien les jours de fermeture. */
export function lotsDeLaVitrine(catalogue: readonly string[], possedes: readonly string[], jour: Jour, n = LOTS_EN_VITRINE): string[] {
  if (!vitrineOuverte(jour)) return [];
  const restants = catalogue.filter((id, i) => !possedes.includes(id) && catalogue.indexOf(id) === i);
  if (restants.length <= n) return restants;
  const depart = ((rangDOuverture(jour) % restants.length) + restants.length) % restants.length;
  return Array.from({ length: n }, (_, i) => restants[(depart + i) % restants.length] as string);
}

/** Peut-on choisir un lot aujourd'hui ? */
export function choixPossible(jour: Jour, dejaChoisi: string, seanceFinie: boolean): 'ferme' | 'deja' | 'seance' | 'oui' {
  if (!vitrineOuverte(jour)) return 'ferme';
  if (dejaChoisi === jour) return 'deja';
  return seanceFinie ? 'oui' : 'seance';
}
