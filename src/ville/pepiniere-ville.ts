// La pépinière : le pépiniériste vend des jeunes arbres fruitiers, qu'on plante dans son verger.
// On paie et on rend la monnaie comme à l'épicerie (même écran). À la première visite, il offre
// un jeune pommier pour commencer. Les textes sont dans content/ville/verger.json.

import verger from '../../content/ville/verger.json';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import { brouillonDisponible } from './brouillon.ts';
import { mettre } from './commerce.ts';
import type { PointInteret } from './dictee-ville.ts';
import { acheterUnProduit, rafraichirHud, type Vendeur } from './epicerie-ville.ts';
import type { EtatVille } from './etat.ts';
import { euros } from './argent.ts';
import { bouton, carte, creer, icone, majuscule, texteALire } from './interface.ts';
import { arbreVendu, type ArbreVendu } from './verger-ville.ts';

export interface ContextePepiniere {
  points: PointInteret[];
  etat(): EtatVille;
  changer(e: EtatVille): void;
  occupe(oui: boolean): void;
  /** Où se tient le pépiniériste. */
  pepinieriste: { x: number; z: number };
}

const T = verger.pepiniere;
const BIENVENUE = 'pepinieriste-bienvenue';

async function entrer(c: ContextePepiniere): Promise<void> {
  c.occupe(true);
  brouillonDisponible(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  const vendeur: Vendeur = { stand: 'pepiniere', textes: T, etat: () => c.etat(), changer: (e) => c.changer(e) };
  // Première visite : un jeune pommier offert.
  const cadeau = arbreVendu(verger.cadeau);
  if (!c.etat().lus.includes(BIENVENUE) && cadeau) {
    const e = c.etat();
    c.changer({ ...e, lus: [...e.lus, BIENVENUE], panier: mettre(e.panier, cadeau.id) });
    rafraichirHud();
    confettis();
    await carte(f, T.nom, T.bienvenue, ['Merci !'], [icone(cadeau.id)]);
  }
  for (;;) {
    const choix = await new Promise<ArbreVendu | null>((ok) => {
      const s = creer('section', 'exercice');
      const grille = creer('div', 'grille-produits');
      for (const a of verger.arbres) {
        const b = bouton('produit', '');
        b.append(icone(a.id), creer('span', 'produit-nom', majuscule(a.nom)), creer('span', 'produit-prix', euros(a.prix)));
        b.addEventListener('click', () => {
          bruitage.touche();
          ok(a);
        });
        grille.append(b);
      }
      const actions = creer('div', 'exercice-actions');
      const partir = bouton('bouton-secondaire', T.auRevoir);
      partir.addEventListener('click', () => ok(null));
      actions.append(partir);
      s.append(creer('p', 'exercice-titre', T.nom), texteALire(T.accueil), grille, actions);
      f.replaceChildren(s);
    });
    if (!choix) break;
    await acheterUnProduit(vendeur, f, choix);
  }
  brouillonDisponible(false);
  f.remove();
  c.occupe(false);
  rafraichirHud();
}

export function installerPepiniere(c: ContextePepiniere): void {
  c.points.push({ verbe: 'Parler', nom: T.nom, x: c.pepinieriste.x, z: c.pepinieriste.z, action: () => void entrer(c) });
}
