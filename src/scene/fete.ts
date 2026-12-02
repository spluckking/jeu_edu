// Ce que les stands demandent au décor de la fête quand l'enfant réussit. La ville n'anime pas
// encore ces gestes (elle passe un décor muet, voir src/ville/fete-ville.ts) ; la place 3D de
// l'ancienne fête, qui les animait, a été retirée (elle reste dans l'historique git).

import type { IdStand } from './stands.ts';
export type { IdStand };
/** Les stands de détente : jeu libre seulement, sans forain à nommer. */
export type IdDetente = 'autos' | 'trampoline' | 'glaces' | 'chaises';

export interface Fete {
  /** Bonne réponse à la pêche : un canard sort de l'eau. */
  pecher(): void;
  /** Le forain de ce stand salue un instant. */
  saluerForain(id: IdStand): void;
  /** Bonne réponse : la balle part et la pyramide tombe. */
  lancer(): void;
  /** Bonne réponse à la confiserie : une sucette géante sort du comptoir. */
  sucette(): void;
}
