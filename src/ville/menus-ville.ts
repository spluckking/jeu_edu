// Les menus que l'enfant ouvre depuis la barre du haut : « Séance du jour » (ce qui est fait, ce
// qu'il peut encore faire, et où) et « Les sons » (couper la musique ou les bruits).

import C from '../../content/ville/carte.json';
import D from '../../content/ville/demandes.json';
import T from '../../content/ville/menus.json';
import { bruitage, couperSon, sonCoupe, type SorteDeSon } from '../son/bruitages.ts';
import { musique } from '../son/musique.ts';
import { picto, type Picto } from '../ui/pictos.ts';
import { signeDeQuete, type QueteCarte } from './carte-ecran.ts';
import { bouton, creer, ouvrirMenu, texteALire } from './interface.ts';

/** Une étape de la séance : les devoirs, les mots, les demandes. */
export interface EtapeSeance {
  nom: string;
  picto: Picto;
  fait: boolean;
  /** « 1/3 », ou rien quand l'étape n'a qu'une chose à faire. */
  compte: string;
}

/** Une étape, avec son pictogramme (une coche verte quand elle est faite). */
export function pastilleEtape(e: EtapeSeance): HTMLElement {
  const s = creer('span', `seance-etape${e.fait ? ' faite' : ''}`);
  s.append(picto(e.fait ? 'fait' : e.picto), creer('span', '', e.compte ? `${e.nom} ${e.compte}` : e.nom));
  return s;
}

/** Ce qui est fait et ce qui reste ; code : le panneau du code du jour, s'il y en a un. Renvoie la quête à montrer sur la carte, ou null. */
export function menuSeance(etapes: readonly EtapeSeance[], quetes: readonly QueteCarte[], code: HTMLElement[] = []): Promise<QueteCarte | null> {
  return new Promise((ok) => {
    let choisie: QueteCarte | null = null;
    ouvrirMenu(D.textes.seance, 'menu-seance', () => ok(choisie), (fermer) => {
      const rangee = creer('div', 'seance-etapes');
      rangee.append(...etapes.map(pastilleEtape));
      if (!quetes.length) return [...code, rangee, texteALire(T.journee.fini)];
      const liste = creer('div', 'seance-liste');
      for (const q of quetes) {
        const ligne = creer('div', `seance-quete${q.longue ? ' longue' : ''}`);
        const mots = creer('div', 'seance-quete-mots');
        mots.append(creer('p', 'seance-quete-sorte', q.longue ? C.longue : C.duJour), creer('p', 'seance-quete-titre', q.titre), texteALire(q.texte, 'seance-quete-texte texte-a-lire'));
        const voir = bouton('bouton-secondaire bouton-voir', '');
        voir.append(picto('lieu'), T.journee.voir);
        voir.setAttribute('aria-label', `${T.journee.voir} : ${q.titre}`);
        voir.addEventListener('click', () => {
          choisie = q;
          fermer();
        });
        ligne.append(signeDeQuete(q), mots, voir);
        liste.append(ligne);
      }
      return [...(code.length ? code : [rangee]), texteALire(T.journee.aide), liste];
    });
  });
}

/** La musique et les bruits, chacun avec son interrupteur. Les voix ne se coupent pas ici. */
export function menuSons(): Promise<void> {
  return new Promise((ok) => {
    ouvrirMenu(T.sons.titre, 'menu-sons', ok, () => {
      const ligne = (sorte: SorteDeSon, nom: string, p: Picto): HTMLElement => {
        const b = bouton('interrupteur', '');
        const etat = creer('span', 'interrupteur-etat');
        const montrer = (): void => {
          const oui = !sonCoupe(sorte);
          b.setAttribute('aria-checked', String(oui));
          etat.textContent = oui ? T.sons.oui : T.sons.non;
        };
        b.setAttribute('role', 'switch');
        b.append(picto(p, 'picto interrupteur-picto'), creer('span', 'interrupteur-nom', nom), etat, creer('span', 'interrupteur-piste'));
        b.addEventListener('click', () => {
          const couper = !sonCoupe(sorte);
          couperSon(sorte, couper);
          // La musique repart toute seule, celle de l'endroit, dès que le menu est fermé.
          if (sorte === 'musique' && couper) musique.arreter();
          bruitage.touche();
          montrer();
        });
        montrer();
        return b;
      };
      return [ligne('musique', T.sons.musique, 'musique'), ligne('bruitages', T.sons.bruits, 'cloche'), texteALire(T.sons.aide)];
    });
  });
}
