// Le sac à dos à l'écran : 8 cases, chacune avec son objet et son nombre. Toucher une case
// propose de jeter 1 objet ou toute la case ; ce qui est jeté reste par terre jusqu'au lendemain.

import T from '../../content/ville/sac.json';
import { bruitage } from '../son/bruitages.ts';
import type { Panier } from './commerce.ts';
import { nomDe } from './demandes-ville.ts';
import { bouton, creer, icone, remplir, teteDeMenu } from './interface.ts';
import { CASES, casesDuSac, casesPrises } from './sac.ts';

/** Ouvre le sac dans ce fond ; jeter(produit, n) retire et pose par terre. Se résout à la fermeture. */
export function voirSac(f: HTMLElement, sac: () => Panier, jeter: (produit: string, n: number) => void): Promise<void> {
  return new Promise((fini) => {
    const carte = creer('section', 'exercice menu sac');
    f.classList.add('menu-fond');
    f.addEventListener('click', (e) => {
      if (e.target === f) fini();
    });
    const dessiner = (): void => {
      const s = sac();
      const grille = creer('div', 'sac-grille');
      const cases = casesDuSac(s);
      for (let i = 0; i < CASES; i++) {
        const c = cases[i];
        const b = bouton(c ? 'sac-case pleine' : 'sac-case', '');
        if (c) {
          const [produit, n] = c;
          const nom = n > 1 ? nomDe(produit).pluriel : nomDe(produit).nom;
          b.append(icone(produit), creer('span', 'sac-nom', nom), creer('span', 'sac-nombre', String(n)));
          b.setAttribute('aria-label', `${n} ${nom}`);
          b.addEventListener('click', () => choisir(produit, n));
        } else b.disabled = true;
        grille.append(b);
      }
      carte.replaceChildren(
        teteDeMenu(T.titre, fini),
        creer('p', 'exercice-texte', cases.length ? T.aide : T.vide),
        grille,
        creer('p', 'sac-compte', remplir(T.cases, { n: casesPrises(s) })),
      );
    };
    // Une case touchée : jeter 1, jeter toute la case, ou garder.
    const choisir = (produit: string, n: number): void => {
      bruitage.touche();
      const nom = n > 1 ? nomDe(produit).pluriel : nomDe(produit).nom;
      const actions = creer('div', 'exercice-actions');
      // Garder d'abord, et bien visible : jeter ne se fait pas par mégarde.
      const garder = bouton('bouton-principal', T.garder);
      garder.addEventListener('click', () => {
        bruitage.touche();
        dessiner();
      });
      const un = bouton('bouton-secondaire', T.jeterUn);
      un.addEventListener('click', () => {
        jeter(produit, 1);
        dessiner();
      });
      actions.append(garder, un);
      if (n > 1) {
        const tout = bouton('bouton-secondaire', T.jeterTout);
        tout.addEventListener('click', () => {
          jeter(produit, n);
          dessiner();
        });
        actions.append(tout);
      }
      const apercu = creer('div', 'sac-apercu');
      apercu.append(icone(produit), creer('span', 'produit-nom', `${n} ${nom}`));
      carte.replaceChildren(teteDeMenu(T.titre, dessiner), apercu, actions);
    };
    dessiner();
    f.replaceChildren(carte);
  });
}
