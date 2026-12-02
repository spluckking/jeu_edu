// La maîtrise de chaque exercice : une note continue, exprimée en paliers (1,0 = début du palier 1 ;
// 2,4 = un peu plus loin que le début du palier 2). Voir docs/paliers.md (validé par le parent).
//
// La méthode est un « escalier pondéré » (Kaernbach, 1991), la façon classique de tenir un taux de
// réussite voulu : une réussite fait monter d'un petit pas, une erreur fait descendre de quatre
// pas. La note se stabilise là où l'enfant réussit 4 fois sur 5 (80 %) ; elle monte quand il fait
// mieux, descend quand il peine. Pur, sans navigateur.

import type { Jour } from './jours.ts';

/** Le taux de réussite visé : l'enfant apprend le mieux en réussissant environ 4 fois sur 5. */
export const CIBLE = 0.8;
/** Une question « défi » (du palier au-dessus) de temps en temps. */
export const CHANCE_DEFI = 1 / 8;
/** Après un changement de palier, les premières questions : une erreur compte moitié moins. */
export const QUESTIONS_DE_CONFIANCE = 4;
/** On ne redescend d'un palier que bien en dessous de son début (pas d'allers-retours). */
const MARGE_DESCENTE = 0.75;

export interface Maitrise {
  /** La note, en paliers (1 à max + 0,99). */
  note: number;
  /** Le palier joué (il suit la note, avec une marge pour descendre). */
  palier: number;
  /** Le jour de la dernière réponse, et le palier le plus bas permis ce jour-là. */
  jour: Jour;
  plancher: number;
  /** Questions répondues depuis le dernier changement de palier. */
  depuis: number;
}

export function maitriseAuPalier(palier: number): Maitrise {
  return { note: palier, palier, jour: '', plancher: 1, depuis: QUESTIONS_DE_CONFIANCE };
}

/** Le pas d'une réussite : il rapetisse quand on monte (0,2 au palier 1, 0,1 au palier 5). */
export const pasDeReussite = (palier: number): number => 0.2 / (1 + 0.25 * (palier - 1));
/** Le pas d'une erreur : pour tenir 80 %, quatre fois celui d'une réussite. */
export const pasDErreur = (palier: number): number => (pasDeReussite(palier) * CIBLE) / (1 - CIBLE);

/** Le palier de la prochaine question : le sien, ou de temps en temps celui du dessus (défi). */
export function palierAJouer(m: Maitrise, max: number, hasard: () => number): { palier: number; defi: boolean } {
  const palier = Math.min(m.palier, max);
  return palier < max && hasard() < CHANCE_DEFI ? { palier: palier + 1, defi: true } : { palier, defi: false };
}

/**
 * Après une réponse. juste : du premier coup, sans aide. Un défi réussi compte double ; un défi
 * raté ne coûte rien (c'était pour essayer). Dans une journée, on ne redescend pas de plus d'un palier.
 */
export function apresReponse(m: Maitrise, max: number, r: { juste: boolean; defi: boolean }, jour: Jour): Maitrise {
  const plancher = jour === m.jour ? m.plancher : Math.max(1, m.palier - 1);
  const g = pasDeReussite(m.palier);
  let note = m.note;
  if (r.defi) note += r.juste ? 2 * g : 0;
  else if (r.juste) note += g;
  else note -= m.depuis < QUESTIONS_DE_CONFIANCE ? pasDErreur(m.palier) / 2 : pasDErreur(m.palier);
  note = Math.max(plancher, Math.min(max + 0.99, note));
  let palier = Math.min(m.palier, max);
  if (note >= palier + 1 && palier < max) palier++;
  else if (note < palier - MARGE_DESCENTE && palier > plancher) palier--;
  const depuis = palier === m.palier ? m.depuis + 1 : 0;
  return { note: Math.round(note * 1000) / 1000, palier, jour, plancher, depuis };
}
