// Le brouillon : une feuille à petits carreaux, au stylet, pour poser ses calculs pendant un
// exercice de calcul (stands de la fête, épicerie, demandes, chantier, pêche). Pour une question
// de mesures, la feuille montre le tableau de conversion qui va avec la phrase (longueurs ou
// masses), les unités de la question en couleur. Un onglet « Brouillon » l'ouvre, à côté de
// l'exercice : la carte se pousse (body.avec-brouillon, dans ville.css), la question et les réponses
// restent visibles. Ce que l'enfant y écrit reste tant que l'exercice est ouvert, et s'efface
// ensuite. Rien n'est gardé ni envoyé : c'est son brouillon.

import { bruitage } from '../son/bruitages.ts';
import { picto } from '../ui/pictos.ts';
import { COLONNES, type Tableau } from '../essais/stands-essai.ts';
import { zoneEcriture, type ZoneEcriture } from './ecriture.ts';

let onglet: HTMLButtonElement | null = null;
let panneau: HTMLElement | null = null;
let zone: ZoneEcriture | null = null;
let tableau: HTMLElement | null = null;

function construire(): void {
  if (onglet) return;
  onglet = Object.assign(document.createElement('button'), { type: 'button', className: 'brouillon-onglet' });
  onglet.append(picto('crayon'), 'Brouillon');
  onglet.hidden = true;
  panneau = Object.assign(document.createElement('aside'), { className: 'brouillon' });
  panneau.hidden = true;
  zone = zoneEcriture();
  zone.element.classList.add('brouillon-zone');
  const outils = Object.assign(document.createElement('div'), { className: 'brouillon-outils' });
  const bouton = (texte: string): HTMLButtonElement => Object.assign(document.createElement('button'), { type: 'button', className: 'bouton-secondaire', textContent: texte });
  const gomme = bouton('Gomme');
  const effacer = bouton('Tout effacer');
  const fermer = bouton('Fermer');
  let enGomme = false;
  gomme.addEventListener('click', () => {
    enGomme = !enGomme;
    zone?.gomme(enGomme);
    gomme.textContent = enGomme ? 'Crayon' : 'Gomme';
  });
  effacer.addEventListener('click', () => {
    bruitage.touche();
    zone?.effacer();
  });
  fermer.addEventListener('click', () => basculer(false));
  outils.append(Object.assign(document.createElement('p'), { className: 'brouillon-titre', textContent: 'Brouillon' }), gomme, effacer, fermer);
  tableau = Object.assign(document.createElement('div'), { className: 'brouillon-tableau' });
  tableau.hidden = true;
  zone.element.append(tableau);
  panneau.append(outils, zone.element);
  onglet.addEventListener('click', () => basculer(Boolean(panneau?.hidden)));
  document.body.append(onglet, panneau);
}

function basculer(ouvert: boolean): void {
  if (!panneau || !onglet) return;
  bruitage.touche();
  montrer(ouvert);
}
function montrer(ouvert: boolean): void {
  if (!panneau || !onglet) return;
  panneau.hidden = !ouvert;
  onglet.classList.toggle('ouvert', ouvert);
  document.body.classList.toggle('avec-brouillon', ouvert);
}

/** Pendant un exercice de calcul : l'onglet apparaît. À la fin : il disparaît, la feuille s'efface. */
export function brouillonDisponible(oui: boolean): void {
  construire();
  if (!onglet || !panneau) return;
  onglet.hidden = !oui;
  if (!oui) {
    montrer(false);
    zone?.effacer();
    tableauBrouillon(null);
  }
}

/** Le tableau de conversion de la question (null : la feuille à carreaux seule). */
export function tableauBrouillon(t: Tableau | null): void {
  construire();
  if (!tableau) return;
  tableau.hidden = !t;
  if (!t) return;
  const colonnes = COLONNES[t.grandeur];
  tableau.style.gridTemplateColumns = `repeat(${colonnes.length}, 1fr)`;
  tableau.replaceChildren(
    ...colonnes.map((u) => {
      const c = Object.assign(document.createElement('div'), { className: `brouillon-colonne${t.unites.includes(u) ? ' choisie' : ''}` });
      c.append(Object.assign(document.createElement('span'), { className: 'brouillon-unite', textContent: u }));
      return c;
    }),
  );
}
