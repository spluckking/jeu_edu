// Lire avant de répondre, à l'écran (les règles sont dans src/memoire/attention.ts) : on note la
// première réponse à chaque question ; après deux réponses au hasard, les réponses se cachent le
// temps de relire ; après une série de réponses justes du premier coup, le bonus du lecteur attentif.
// L'état vit le temps de la partie (pas dans la sauvegarde).

import { apresReponse, attentionNeuve, tempsDeRelecture } from '../memoire/attention.ts';
import { dire } from '../son/voix.ts';

export const TEXTES_ATTENTION = {
  relis: 'Lis bien la question avant de répondre.',
  lireDabord: 'Lis d’abord le journal…',
  plusUne: 'Tu as répondu trop vite : une question de plus.',
  bonus: 'Bravo, lecteur attentif ! 5 bonnes réponses du premier coup : tu gagnes 50 centimes.',
};
/** Le bonus du lecteur attentif, en centimes. */
export const BONUS_CENTIMES = 50;

let etat = attentionNeuve();
let recompenser: (() => void) | null = null;

/** Ce que fait le jeu quand le bonus est gagné (la ville ajoute les pièces au porte-monnaie). */
export function quandLecteurAttentif(f: () => void): void {
  recompenser = f;
}

function annoncerBonus(): void {
  recompenser?.();
  const b = document.createElement('p');
  b.className = 'attention-bonus';
  b.setAttribute('role', 'status');
  b.textContent = TEXTES_ATTENTION.bonus;
  document.body.append(b);
  window.setTimeout(() => b.remove(), 3500);
}

/** Cache les réponses le temps de relire la question, avec le message « Lis bien… » ; se résout
 *  quand elles reviennent. */
export function cacherLeTempsDeRelire(reponses: HTMLElement, message: HTMLElement, question: string, parler = true): Promise<void> {
  reponses.classList.add('attention-cachee');
  message.replaceChildren(TEXTES_ATTENTION.relis);
  message.hidden = false;
  message.classList.add('attention-relis');
  if (parler) dire(`${TEXTES_ATTENTION.relis} ${question}`);
  return new Promise((fin) =>
    window.setTimeout(() => {
      reponses.classList.remove('attention-cachee');
      message.classList.remove('attention-relis');
      message.replaceChildren();
      fin();
    }, 1500 + tempsDeRelecture(question)),
  );
}

/** La première réponse à une question : renvoie si elle était au hasard, et s'il faut cacher les
 *  réponses (à faire par l'appelant, avec cacherLeTempsDeRelire). */
export function noterAttention(juste: boolean, duree: number, question: string): { auHasard: boolean; verrou: boolean } {
  const s = apresReponse(etat, { juste, duree, texte: question });
  etat = s.etat;
  if (s.bonus) annoncerBonus();
  return { auHasard: s.auHasard, verrou: s.verrou };
}
