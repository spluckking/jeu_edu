// Les nouvelles de MiniVille dans la Gazette : de petits articles écrits par le rêve, validés par le
// parent, un par jour. Une nouvelle pas encore lue attend son tour : un jour sans jeu ne fait rien perdre.
// Pur : testé dans nouvelles.test.ts.

import type { Jour } from '../memoire/jours.ts';
import { lirePhrases, lireQuestion, type QuestionBrute } from './grande-quete.ts';

export interface Nouvelle {
  id: string;
  titre: string;
  phrases: string[];
  questions: QuestionBrute[];
}

/** Une nouvelle bien formée, ou la raison du refus (elle vient du réseau : tout est vérifié). */
export function lireNouvelle(brut: unknown): Nouvelle | string {
  if (typeof brut !== 'object' || brut === null) return 'nouvelle illisible';
  const o = brut as Record<string, unknown>;
  if (typeof o.id !== 'string' || !/^[a-z0-9-]{3,60}$/.test(o.id)) return 'identifiant invalide';
  if (typeof o.titre !== 'string' || !o.titre.trim() || o.titre.length > 80) return 'titre manquant';
  const phrases = lirePhrases(o.phrases);
  if (!phrases) return 'il faut de 2 à 7 phrases courtes';
  const questions = Array.isArray(o.questions) ? o.questions.map((q) => lireQuestion(q, phrases.length)) : [];
  // Sans la phrase qui donne la réponse, l'enfant ne pourrait pas la chercher après une erreur.
  if (!questions.length || questions.some((q) => !q?.indice)) return 'il faut au moins une question à 3 choix, avec son indice';
  return { id: o.id, titre: o.titre.trim(), phrases, questions: questions as QuestionBrute[] };
}

/** La nouvelle du jour : celle déjà lue aujourd'hui, sinon la plus ancienne jamais lue. */
export function nouvelleDuJour(recues: readonly unknown[], lues: Readonly<Record<string, Jour>>, jour: Jour): Nouvelle | null {
  const toutes = recues.map(lireNouvelle).filter((n): n is Nouvelle => typeof n !== 'string');
  return toutes.find((n) => lues[n.id] === jour) ?? toutes.find((n) => !lues[n.id]) ?? null;
}
