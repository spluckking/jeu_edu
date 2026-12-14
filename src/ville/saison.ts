// L'hiver dans la ville : du 21 décembre au 20 mars, la neige couvre le sol et tombe doucement,
// et les pas crissent. Le parent peut le forcer ou l'enlever dans l'espace parent (réglage gardé
// sur la tablette). Pur : testé dans saison.test.ts.

import type { Jour } from '../memoire/jours.ts';

export type ReglageHiver = 'auto' | 'toujours' | 'jamais';
export const REGLAGES_HIVER: readonly ReglageHiver[] = ['auto', 'toujours', 'jamais'];

/** Le premier et le dernier jour de l'hiver (mois-jour). */
export const DEBUT_HIVER = '12-21';
export const FIN_HIVER = '03-20';

export function estHiver(jour: Jour, reglage: ReglageHiver = 'auto'): boolean {
  if (reglage !== 'auto') return reglage === 'toujours';
  const md = jour.slice(5);
  return md >= DEBUT_HIVER || md <= FIN_HIVER;
}

export function lireReglageHiver(brut: unknown): ReglageHiver {
  return REGLAGES_HIVER.includes(brut as ReglageHiver) ? (brut as ReglageHiver) : 'auto';
}
