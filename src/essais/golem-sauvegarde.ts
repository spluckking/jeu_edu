// La mémoire du Golem Express, sur la tablette seulement : les niveaux, les petits golems ramenés,
// les manches du jour, les réglages du parent, et le jour où l'attraction s'est ouverte en ville.
// La page des essais a la sienne : quand le parent essaie, les manches de l'enfant ne bougent pas.

import { memoire } from '../app/essai.ts';
import { DUREE_MANCHE, manchesDuJour, MINUTES_PAR_JOUR, type Niveaux, type Resultat } from './golem-express.ts';

export type Orientation = 'paysage' | 'portrait';
export type Pilotage = 'inclinaison' | 'doigt';

export interface Sauvegarde {
  niveaux: Niveaux;
  wagons: number;
  /** Le temps de jeu par jour choisi par le parent (minutes), et la durée d'une manche (s). */
  minutes: number;
  duree: number;
  difficiles: number;
  echauffement: string;
  resultats: Resultat[];
  /** Le jour en cours et ses manches jouées. */
  jour: string;
  manchesJour: number;
  pilotage: Pilotage;
  /** Le sens de l'inclinaison, appris au réglage, pour chaque orientation de l'écran. */
  sens: Partial<Record<Orientation, 1 | -1>>;
  /** Le jour où la barque est arrivée en ville ('' : pas encore, c'est une surprise). */
  ouvertLe: string;
}

export const neuve = (): Sauvegarde => ({
  niveaux: { pilotage: 1, caisses: 1 },
  wagons: 0,
  minutes: MINUTES_PAR_JOUR,
  duree: DUREE_MANCHE,
  difficiles: 0,
  echauffement: '',
  resultats: [],
  jour: '',
  manchesJour: 0,
  pilotage: 'inclinaison',
  sens: {},
  ouvertLe: '',
});

/** Relit une sauvegarde : ce qui manque (une version plus ancienne) prend sa valeur de départ ; un
 *  texte illisible repart de zéro. */
export function relire(texte: string | null): Sauvegarde {
  try {
    const s: unknown = texte ? JSON.parse(texte) : null;
    return typeof s === 'object' && s !== null ? { ...neuve(), ...(s as Partial<Sauvegarde>) } : neuve();
  } catch {
    return neuve();
  }
}

const CLE = memoire('golem-express');
const CLE_ESSAI = 'golem-express-essai';
let cle = CLE;
/** La mémoire de l'enfant, ou celle de la page des essais. */
export function choisirMemoire(essai: boolean): void {
  cle = essai ? CLE_ESSAI : CLE;
}

export function lire(): Sauvegarde {
  try {
    return relire(localStorage.getItem(cle));
  } catch {
    return neuve();
  }
}
export function ecrire(s: Sauvegarde): void {
  try {
    localStorage.setItem(cle, JSON.stringify(s));
  } catch {
    // Pas de stockage (navigation privée) : le jeu marche quand même, sans mémoire.
  }
}

/** Les manches qu'il reste à jouer ce jour-là. */
export const manchesRestantes = (s: Sauvegarde, jour: string): number => Math.max(0, manchesDuJour(s.minutes, s.duree) - (s.jour === jour ? s.manchesJour : 0));
