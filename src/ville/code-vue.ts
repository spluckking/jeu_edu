// Le code du jour à l'écran : le disque rouge des 30 minutes, qui se vide (un petit en haut de
// l'écran, un grand dans la séance du jour), et ce qu'il reste à finir. Les règles sont dans
// code-du-jour.ts. Rien ne s'affiche si le parent n'a pas réglé l'appli gardienne (gardien.ts).

import T from '../../content/ville/code.json';
import { DELAI_CODE, minutesRestantes, secteurRestant } from './code-du-jour.ts';
import { creer, remplir, texteALire } from './interface.ts';
import { pastilleEtape, type EtapeSeance } from './menus-ville.ts';

const SVG = 'http://www.w3.org/2000/svg';
const RAYON = 40;
/** Les repères, tous les 5 minutes ; comme le temps qui reste, ils se lisent depuis le haut. */
function cadran(grand: boolean): string {
  const minutes = DELAI_CODE / 60;
  let traits = '';
  for (let m = 0; m < minutes; m += 5) {
    const a = (-m / minutes) * 2 * Math.PI;
    const [s, c] = [Math.sin(a), -Math.cos(a)];
    traits += `<line x1="${s * RAYON}" y1="${c * RAYON}" x2="${s * (RAYON + 4)}" y2="${c * (RAYON + 4)}"/>`;
    if (grand) traits += `<text x="${s * (RAYON + 12)}" y="${c * (RAYON + 12) + 3.5}">${m}</text>`;
  }
  const bord = grand ? 62 : 46;
  return `<svg viewBox="${-bord} ${-bord} ${bord * 2} ${bord * 2}" xmlns="${SVG}" aria-hidden="true"><circle class="disque-fond" r="${bord - 1}"/><circle class="disque-face" r="${RAYON}"/><path class="disque-reste"/><g class="disque-reperes">${traits}</g><circle class="disque-axe" r="4"/></svg>`;
}

/** Le disque : il se met à jour tout seul tant qu'il est à l'écran. secondes : le temps déjà joué. */
export function disqueDuTemps(secondes: () => number, grand: boolean): HTMLElement {
  const d = creer('span', `disque-temps${grand ? ' grand' : ''}`);
  d.innerHTML = cadran(grand);
  d.setAttribute('role', 'img');
  const reste = d.querySelector('.disque-reste')!;
  const minutes = creer('span', 'disque-minutes');
  d.append(minutes);
  let vu = false;
  const maj = (): void => {
    if (d.isConnected) vu = true;
    else if (vu) return clearInterval(horloge);
    const n = minutesRestantes(secondes());
    reste.setAttribute('d', secteurRestant(secondes(), RAYON));
    minutes.textContent = remplir(T.minutes, { n });
    d.setAttribute('aria-label', remplir(T.minutesRestantes, { n }));
  };
  const horloge = window.setInterval(maj, 1000);
  maj();
  return d;
}

/** « Ton code du jour » : le disque et ce qu'il reste à finir ; ou le code, quand tout est fait. */
export function panneauDuCode(etapes: readonly EtapeSeance[], secondes: () => number, code: HTMLElement[]): HTMLElement {
  const p = creer('div', 'panneau-code');
  const mots = creer('div', 'panneau-code-mots');
  if (code.length) {
    mots.append(texteALire(T.pret), ...code);
    p.append(mots);
    return p;
  }
  const liste = creer('div', 'seance-etapes');
  liste.append(...etapes.map(pastilleEtape));
  mots.append(creer('p', 'panneau-code-titre', T.titre), liste, texteALire(T.attente));
  p.append(disqueDuTemps(secondes, true), mots);
  return p;
}
