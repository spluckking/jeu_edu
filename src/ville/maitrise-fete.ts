// Les paliers de la fête : combien chaque exercice en a dans la classe de l'enfant, et sa maîtrise
// (voir src/memoire/maitrise.ts et docs/paliers.md). Pur, sans navigateur.

import { NIVEAU_ATELIER_DEPART } from '../essais/stands-essai.ts';
import { maitriseAuPalier, type Maitrise } from '../memoire/maitrise.ts';
import { ATELIERS } from '../reve/preparation.ts';
import type { Sauvegarde } from '../sauvegarde/format.ts';

/** Les exercices à paliers des stands d'origine (les tables, les mots et la dictée n'en ont pas :
 *  leur mémoire espacée suffit). */
export const EXERCICES_A_PALIERS = ['defis', 'horloge', 'peche'] as const;

/** Le nombre de paliers de chaque exercice en CE2. En CM1, on en ajoutera au-dessus : la maîtrise
 *  continue sans repartir de zéro. */
export const PALIERS_CE2: Readonly<Record<string, number>> = {
  defis: 5,
  horloge: 5,
  peche: 3,
  ...Object.fromEntries(ATELIERS.map((a) => [a, 3])),
};

export const paliersDe = (id: string): number => PALIERS_CE2[id] ?? 3;

/**
 * La maîtrise d'un exercice. Une sauvegarde d'avant les paliers n'en a pas : elle part du niveau
 * qu'il avait atteint (personne ne redescend), ramené au nombre de paliers de l'exercice.
 */
export function maitriseDe(s: Readonly<Sauvegarde>, id: string): Maitrise {
  const connue = s.maitrise?.[id];
  if (connue) return connue;
  const ancien =
    id === 'defis' ? s.niveauDefis?.niveau : id === 'horloge' ? s.niveauHorloge?.niveau : id === 'peche' ? s.niveauPeche?.niveau : (s.niveauxAteliers?.[id] ?? NIVEAU_ATELIER_DEPART);
  return maitriseAuPalier(Math.max(1, Math.min(paliersDe(id), Math.round(ancien ?? 1))));
}
