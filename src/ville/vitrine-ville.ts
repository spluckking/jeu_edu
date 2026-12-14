// La vitrine des lots à la fête foraine (mercredi et samedi) et l'armoire de la maison, où
// l'enfant change de tenue. Les règles sont dans vitrine.ts ; les textes dans
// content/ville/vitrine.json. Les tenues gagnées vont dans la garde-robe de la sauvegarde de la
// fête (la même que celle du jeu d'avant : l'enfant garde ses lots) ; les meubles devant la maison.

import vitrine from '../../content/ville/vitrine.json';
import meubles from '../../content/ville/meubles.json';
import catalogue from '../../content/modeles/modeles.json';
import { aujourdhui } from '../dictee/leitner.ts';
import { choisirLot, lot, type Garderobe } from '../recompenses/recompenses.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import type { PointInteret } from './dictee-ville.ts';
import type { EtatVille } from './etat.ts';
import { bouton, carte, creer, icone, majuscule, remplir, texteALire } from './interface.ts';
import { choixPossible, lotsDeLaVitrine } from './vitrine.ts';

export interface ContexteVitrine {
  points: PointInteret[];
  etat(): EtatVille;
  changer(e: EtatVille): void;
  occupe(oui: boolean): void;
  /** La garde-robe (sauvegarde de la fête), et sa modification (enregistrée aussitôt). */
  garderobe(): Readonly<Garderobe>;
  changerGarderobe(g: Garderobe): void;
  /** La séance du jour est-elle finie ? */
  seanceFinie(): boolean;
  /** Pose un meuble gagné devant la maison. */
  poserMeuble(id: string): void;
  /** Le héros remet ce qu'il porte (la garde-robe a changé). */
  rhabiller(): void;
  /** Où regarder la vitrine, et où ouvrir l'armoire ; dansLaMaison : l'armoire n'est que dedans. */
  vitrine: { x: number; z: number };
  armoire: { x: number; z: number };
  dansLaMaison(): boolean;
}

const T = vitrine.textes;
type ModeleHeros = { id: string; tenue?: Record<string, string> };
/** Les modèles du héros : « enfant » (sans rien), puis ceux d'une tenue. */
const HEROS = (catalogue.modeles as ModeleHeros[]).filter((m) => m.id === 'enfant' || m.tenue);

/** Le modèle du héros qui montre un lot de tenue (pour son image), s'il existe. */
const modeleDuLot = (id: string): ModeleHeros | undefined => HEROS.find((m) => Object.values(m.tenue ?? {}).includes(id));
/** Le catalogue de la vitrine : les lots de tenue qu'un modèle du héros porte, et les meubles. */
const LOTS = vitrine.lots.filter((id) => (id.startsWith('meuble-') ? meubles.meubles.some((m) => m.id === id) : !!modeleDuLot(id) && !!lot(id)));
const nomDuLot = (id: string): string => (vitrine.noms as Record<string, string>)[id] ?? meubles.meubles.find((m) => m.id === id)?.nom ?? id;
const imageDuLot = (id: string): HTMLImageElement => icone(id.startsWith('meuble-') ? id : (modeleDuLot(id)?.id ?? id), '');

async function regarder(c: ContexteVitrine): Promise<void> {
  const jour = aujourdhui();
  c.occupe(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  const e = c.etat();
  const possible = choixPossible(jour, e.vitrine, c.seanceFinie());
  const choix = lotsDeLaVitrine(LOTS, [...c.garderobe().possedes, ...e.meubles], jour);
  if (possible === 'ferme') await carte(f, T.nom, T.ferme, ['D’accord']);
  else if (possible === 'deja') await carte(f, T.nom, T.deja, ['D’accord']);
  else if (!choix.length) await carte(f, T.nom, T.toutGagne, ['D’accord']);
  else if (possible === 'seance') {
    // On montre quand même les lots du jour : l'envie de finir sa séance.
    const grille = creer('div', 'grille-produits');
    for (const id of choix) {
      const b = creer('div', 'produit lot');
      b.append(imageDuLot(id), creer('span', 'produit-nom', majuscule(nomDuLot(id))));
      grille.append(b);
    }
    await carte(f, T.nom, T.seance, ['D’accord'], [grille]);
  } else {
    const id = await new Promise<string | null>((ok) => {
      const s = creer('section', 'exercice');
      const grille = creer('div', 'grille-produits');
      for (const x of choix) {
        const b = bouton('produit lot', '');
        b.append(imageDuLot(x), creer('span', 'produit-nom', majuscule(nomDuLot(x))));
        b.addEventListener('click', () => {
          bruitage.touche();
          ok(x);
        });
        grille.append(b);
      }
      const actions = creer('div', 'exercice-actions');
      const plusTard = bouton('bouton-secondaire', T.plusTard);
      plusTard.addEventListener('click', () => ok(null));
      actions.append(plusTard);
      s.append(creer('p', 'exercice-titre', T.nom), texteALire(T.accueil), grille, actions);
      f.replaceChildren(s);
    });
    if (id) {
      bruitage.finDeManche();
      confettis(90);
      if (id.startsWith('meuble-')) {
        c.changer({ ...c.etat(), vitrine: jour, meubles: [...c.etat().meubles, id] });
        c.poserMeuble(id);
        await carte(f, T.nom, remplir(T.meubleChoisi, { lot: nomDuLot(id) }), ['Super !'], [imageDuLot(id)]);
      } else {
        c.changer({ ...c.etat(), vitrine: jour });
        // La tenue entière du modèle : le chapeau gagné, et ce qui va avec (le sac à dos).
        let g: Garderobe = choisirLot(c.garderobe(), id);
        for (const autre of Object.values(modeleDuLot(id)?.tenue ?? {})) if (autre !== id && g.possedes.includes(autre)) g = choisirLot(g, autre);
        c.changerGarderobe(g);
        c.rhabiller();
        bruitage.son('habiller');
        await carte(f, T.nom, remplir(T.tenueChoisie, { lot: nomDuLot(id) }), ['Super !'], [imageDuLot(id)]);
      }
    }
  }
  f.remove();
  c.occupe(false);
}

/** Les tenues qu'on peut mettre : un modèle du héros dont on a tous les lots. */
function tenuesPossibles(g: Readonly<Garderobe>): ModeleHeros[] {
  return HEROS.filter((m) => Object.values(m.tenue ?? {}).every((id) => g.possedes.includes(id)));
}

async function ouvrirArmoire(c: ContexteVitrine): Promise<void> {
  c.occupe(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  const choisi = await new Promise<ModeleHeros | null>((ok) => {
    const s = creer('section', 'exercice');
    const grille = creer('div', 'grille-produits');
    for (const m of tenuesPossibles(c.garderobe())) {
      const b = bouton('produit lot', '');
      b.append(icone(m.id, ''), creer('span', 'produit-nom', (vitrine.tenues as Record<string, string>)[m.id] ?? m.id));
      b.addEventListener('click', () => {
        bruitage.touche();
        ok(m);
      });
      grille.append(b);
    }
    const actions = creer('div', 'exercice-actions');
    const fermer = bouton('bouton-secondaire', T.fermer);
    fermer.addEventListener('click', () => ok(null));
    actions.append(fermer);
    s.append(creer('p', 'exercice-titre', T.armoire), texteALire(T.armoireTexte), grille, actions);
    f.replaceChildren(s);
  });
  if (choisi) {
    // Ce que la tenue ne précise pas (chapeau, objet) est enlevé ; le haut et les chaussures restent.
    const g = c.garderobe();
    const porte = { ...g.porte, chapeau: 'rien', objet: 'rien', ...(choisi.tenue ?? {}) };
    c.changerGarderobe({ possedes: [...g.possedes], porte });
    c.rhabiller();
    bruitage.son('habiller');
  }
  f.remove();
  c.occupe(false);
}

export function installerVitrine(c: ContexteVitrine): void {
  c.points.push(
    { verbe: T.regarder, nom: T.nom, x: c.vitrine.x, z: c.vitrine.z, visible: () => !c.dansLaMaison(), action: () => void regarder(c) },
    { verbe: T.ouvrir, nom: T.armoire, x: c.armoire.x, z: c.armoire.z, rayon: 1.6, visible: () => c.dansLaMaison(), action: () => void ouvrirArmoire(c) },
  );
}
