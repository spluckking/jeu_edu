// Quand l'atelier d'un stand est-il fini pour aujourd'hui ? Quand toutes ses questions ont été
// faites, pas avant : sortir en route garde les réponses données, et l'enfant reprend là où il en
// était. Une erreur ne compte pas : elle ajoute une question de la même notion. On n'enferme pas
// l'enfant pour autant : au plus autant de questions ajoutées que de questions prévues, par jour.
// Pur : testé dans atelier-du-jour.test.ts.

export interface TravailDuJour {
  /** Les questions qui comptent, déjà faites. */
  comptees: number;
  /** Les questions ajoutées après une erreur. */
  ajoutees: number;
}

/** Après une question. juste : du premier coup, sans aide. plusUne : une question s'ajoute. */
export function apresQuestion(t: TravailDuJour, juste: boolean, prevues: number): { travail: TravailDuJour; plusUne: boolean } {
  const plusUne = !juste && t.ajoutees < prevues;
  return { travail: plusUne ? { ...t, ajoutees: t.ajoutees + 1 } : { ...t, comptees: t.comptees + 1 }, plusUne };
}

/** restantes : les notions des devoirs encore à voir (ou à réussir, en révision). */
export const atelierFini = (t: TravailDuJour, prevues: number, restantes = 0): boolean => t.comptees >= prevues && (restantes === 0 || t.ajoutees >= prevues);

/** Combien de questions il reste à poser (au moins une par notion encore à voir). */
export const questionsRestantes = (t: TravailDuJour, prevues: number, restantes = 0): number => (atelierFini(t, prevues, restantes) ? 0 : Math.max(prevues - t.comptees, restantes));
