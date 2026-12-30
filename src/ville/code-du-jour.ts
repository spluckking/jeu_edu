// Quand l'enfant reçoit-il son code du jour (gardien.ts) ? Quand tout est fait (les mots, les
// demandes, tous les ateliers de la fête, l'étape du jour de la quête de Rose) et que le jeu est
// resté ouvert 30 minutes dans la journée. Demandé par le parent le
// 30 décembre 2026 : le code vient après les quêtes, pas avant.
// Pur : testé dans code-du-jour.test.ts.

/** Le délai minimal, en secondes de jeu dans la journée (écran allumé, jeu affiché). */
export const DELAI_CODE = 30 * 60;

export interface EtapeDuCode {
  faits: number;
  total: number;
}
export const tempsRestant = (secondes: number): number => Math.max(0, DELAI_CODE - secondes);
export const codePret = (etapes: readonly EtapeDuCode[], secondes: number): boolean => tempsRestant(secondes) === 0 && etapes.every((e) => e.faits >= e.total);
/** « 12 » : les minutes qui restent ; la dernière compte jusqu'au bout. */
export const minutesRestantes = (secondes: number): number => Math.ceil(tempsRestant(secondes) / 60);

/** Le secteur rouge du disque : ce qui reste, depuis le haut ; il se vide dans le sens des aiguilles.
 *  Un tracé SVG dans un cercle de rayon r autour de 0 ('' quand le temps est passé). */
export function secteurRestant(secondes: number, r: number): string {
  const part = tempsRestant(secondes) / DELAI_CODE;
  if (part <= 0) return '';
  if (part >= 1) return `M0 ${-r} A${r} ${r} 0 1 0 0 ${r} A${r} ${r} 0 1 0 0 ${-r} Z`;
  const a = -part * 2 * Math.PI;
  return `M0 0 L0 ${-r} A${r} ${r} 0 ${part > 0.5 ? 1 : 0} 0 ${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)} Z`;
}
