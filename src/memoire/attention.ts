// Lire avant de répondre : une réponse fausse donnée trop vite pour avoir lu la question compte
// « au hasard ». Deux d'affilée, et les réponses se cachent le temps de relire la question. À
// l'inverse, une série de réponses justes du premier coup donne le bonus du lecteur attentif.
// Une réponse juste, même très rapide, n'est jamais freinée : un bon lecteur va aussi vite qu'il veut.
// Règles pures (testées) ; l'écran est dans src/ville/attention-vue.ts.

/** Le temps minimal pour lire une question : 1 s, plus 0,25 s par mot (environ 240 mots par
 *  minute, plus vite qu'un très bon lecteur de CE2). */
export const BASE_MS = 1000;
export const PAR_MOT_MS = 250;
/** Réponses au hasard d'affilée avant de cacher les réponses. */
export const HASARDS_AVANT_VERROU = 2;
/** Réponses justes du premier coup d'affilée pour le bonus. */
export const SERIE_POUR_BONUS = 5;
/** Le temps de relecture, quand les réponses sont cachées : 0,4 s par mot, au moins 3 s. */
export const RELIRE_MIN_MS = 3000;
export const RELIRE_PAR_MOT_MS = 400;

export const compterMots = (texte: string): number => texte.split(/\s+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;

/** Trop vite pour avoir lu ce texte. */
export const tropVite = (texte: string, dureeMs: number): boolean => dureeMs < ecouteMinimale(texte);

/** Le temps de relecture d'une question, quand les réponses sont cachées. */
export const tempsDeRelecture = (texte: string): number => Math.max(RELIRE_MIN_MS, RELIRE_PAR_MOT_MS * compterMots(texte));

/** Le temps minimal d'écoute d'une phrase avant de pouvoir répondre (même son coupé), et le temps
 *  maximal, si la voix de la tablette ne dit jamais qu'elle a fini. */
export const ecouteMinimale = (texte: string): number => BASE_MS + PAR_MOT_MS * compterMots(texte);
export const ecouteMaximale = (texte: string): number => 4000 + 900 * compterMots(texte);

export interface Attention {
  /** Réponses au hasard d'affilée. */
  hasards: number;
  /** Réponses justes du premier coup d'affilée. */
  serie: number;
}

export const attentionNeuve = (): Attention => ({ hasards: 0, serie: 0 });

export interface Reponse {
  /** Juste du premier coup. */
  juste: boolean;
  /** Le temps jusqu'à cette réponse, en millisecondes. */
  duree: number;
  /** Le texte de la question (pour le temps de lecture). */
  texte: string;
}

export interface Suite {
  etat: Attention;
  /** Cette réponse était au hasard (fausse, et trop rapide pour avoir lu). */
  auHasard: boolean;
  /** Cacher les réponses le temps de relire. */
  verrou: boolean;
  /** Le bonus du lecteur attentif est gagné. */
  bonus: boolean;
}

/** Après une première réponse à une question. */
export function apresReponse(a: Attention, r: Reponse): Suite {
  if (r.juste) {
    const serie = a.serie + 1;
    const bonus = serie >= SERIE_POUR_BONUS;
    return { etat: { hasards: 0, serie: bonus ? 0 : serie }, auHasard: false, verrou: false, bonus };
  }
  if (!tropVite(r.texte, r.duree)) return { etat: { hasards: 0, serie: 0 }, auHasard: false, verrou: false, bonus: false };
  const hasards = a.hasards + 1;
  const verrou = hasards >= HASARDS_AVANT_VERROU;
  return { etat: { hasards: verrou ? 0 : hasards, serie: 0 }, auHasard: true, verrou, bonus: false };
}

/** Le temps minimal de lecture de la Gazette avant le questionnaire : 3 mots par seconde (un
 *  lecteur rapide n'attend pas), au plus 2 minutes. */
export const LECTURE_MOTS_PAR_S = 3;
export const lectureMinimale = (texte: string): number => Math.min(120_000, Math.round((1000 * compterMots(texte)) / LECTURE_MOTS_PAR_S));
