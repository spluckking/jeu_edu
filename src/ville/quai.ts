// Le quai du Golem Express, au bord de la rivière, à la fête foraine : quand la barque est là, et
// quand elle part. La première fois, c'est une surprise : rien ne se voit avant la fin d'une séance
// du jour. Ensuite, la barque reste au quai, et on embarque chaque jour après sa séance. Un jour
// manqué n'enlève rien. Sans affichage (voir quai-ville.ts).

/** surprise : pas encore arrivée ; ferme : la séance d'abord ; ouvert : on embarque ; repos : les
 *  manches du jour sont jouées. */
export type EtatDuQuai = 'surprise' | 'ferme' | 'ouvert' | 'repos';

export function etatDuQuai(ouvertLe: string, seanceFinie: boolean, manchesRestantes: number): EtatDuQuai {
  if (!ouvertLe) return seanceFinie ? 'ouvert' : 'surprise';
  if (manchesRestantes <= 0) return 'repos';
  return seanceFinie ? 'ouvert' : 'ferme';
}

/** La barque vient-elle d'arriver (la surprise à annoncer) ? */
export const surpriseAAnnoncer = (ouvertLe: string, seanceFinie: boolean): boolean => !ouvertLe && seanceFinie;
