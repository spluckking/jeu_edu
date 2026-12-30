// Les petits outils d'interface de la ville : cartes, textes à lire seul, consignes à écouter, pièces et billets, images de produits.

import menus from '../../content/ville/menus.json';
import { avecPrenom } from './prenom-ecrit.ts';
import { bruitage } from '../son/bruitages.ts';
import { dire } from '../son/voix.ts';
import { picto } from '../ui/pictos.ts';
import { euros } from './argent.ts';
import { aEntendre, decouper, ponctuationCollee } from './mots.ts';

export const creer = <K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texte = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
};
export const bouton = (classe: string, texte: string): HTMLButtonElement => {
  const b = creer('button', classe, texte);
  b.type = 'button';
  return b;
};

export { remplir } from '../ui/texte.ts';
export const majuscule = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** À partir de ce nombre de mots, une consigne a son bouton pour l'écouter en entier. */
const MOTS_POUR_ECOUTER = 5;

/** Un texte que l'enfant lit seul, sans aucune voix : histoires, énigmes, demandes, messages, aides
 *  (choisi par le parent le 26 décembre 2026, pour qu'il lise le plus possible). */
export function texteALire(texte: string, classe = 'exercice-texte texte-a-lire'): HTMLElement {
  return creer('p', classe, ponctuationCollee(avecPrenom(texte)));
}

/** Ce que dit la voix pour une consigne écrite. */
export const voixDeLaConsigne = (texte: string): string => aEntendre(avecPrenom(texte));

/** La consigne d'un exercice qui revient souvent (la question d'un atelier, payer, trier le courrier) :
 *  la seule qui s'écoute. Un bouton 🔊 la lit en entier, et chaque mot se touche pour l'entendre.
 *  voix : ce que dit 🔊, si ce n'est pas le texte écrit ; toujours : le bouton est là même pour une
 *  phrase très courte. */
export function consigneAEcouter(texte: string, classe = 'exercice-texte texte-a-lire', voix = texte, toujours = false): HTMLElement {
  const p = creer('p', classe);
  const morceaux = decouper(avecPrenom(texte));
  if (toujours || morceaux.filter((m) => m.mot).length >= MOTS_POUR_ECOUTER) {
    const b = bouton('ecouter-tout', '');
    b.append(picto('ecouter'));
    b.setAttribute('aria-label', 'Écouter toute la phrase');
    b.addEventListener('click', () => {
      bruitage.touche();
      dire(voixDeLaConsigne(voix));
    });
    p.append(b);
  }
  for (const m of morceaux) {
    if (!m.mot) {
      p.append(m.texte);
      continue;
    }
    const s = creer('span', 'mot', m.texte);
    s.addEventListener('click', () => {
      dire(aEntendre(m.texte));
      s.classList.add('entendu');
    });
    p.append(s);
  }
  return p;
}

/** Une pièce ou un billet, dessiné en HTML. */
export function piece(valeur: number): HTMLButtonElement {
  const b = bouton(`${valeur >= 500 ? 'billet' : 'piece'} argent-${valeur}`, euros(valeur));
  b.setAttribute('aria-label', euros(valeur));
  return b;
}

/** Les images de secours : tant que l'icône d'un produit n'est pas faite, on montre celle-ci
 *  (le jeune pommier montre une pomme). Rempli par les lieux qui vendent ces produits. */
export const iconesDeSecours = new Map<string, string>();

/** L'image d'un produit (icones/icone-<id>.webp) ; prefixe '' pour un meuble (icones/<id>.webp). */
export const icone = (id: string, prefixe = 'icone-'): HTMLImageElement => {
  const img = creer('img', 'produit-icone');
  img.src = `${import.meta.env.BASE_URL}icones/${prefixe}${id}.webp`;
  img.alt = '';
  const secours = iconesDeSecours.get(id);
  if (secours)
    img.addEventListener('error', () => (img.src = `${import.meta.env.BASE_URL}icones/icone-${secours}.webp`), { once: true });
  return img;
};

/** L'en-tête d'un menu : son titre dans le bandeau, et la croix qui le ferme. */
export function teteDeMenu(titre: string, fermer: () => void): HTMLElement {
  const tete = creer('div', 'menu-tete');
  const x = bouton('fermer-croix', '');
  x.append(picto('fermer'));
  x.setAttribute('aria-label', 'Fermer');
  x.addEventListener('click', () => {
    bruitage.touche();
    fermer();
  });
  tete.append(creer('p', 'exercice-titre', titre), x);
  return tete;
}

/** Ouvre un menu par-dessus la ville. La croix, un toucher à côté ou le geste « retour » de la
 *  tablette le ferment. contenu reçoit de quoi le fermer lui-même. */
export function ouvrirMenu(titre: string, classe: string, ferme: () => void, contenu: (fermer: () => void) => HTMLElement[]): void {
  const f = creer('div', 'exercice-fond menu-fond');
  const fermer = (): void => {
    if (!f.isConnected) return;
    f.remove();
    ferme();
  };
  const s = creer('section', `exercice menu ${classe}`);
  s.append(teteDeMenu(titre, fermer), ...contenu(fermer));
  f.append(s);
  f.addEventListener('click', (e) => {
    if (e.target === f) fermer();
  });
  document.body.append(f);
}

/** Le geste « retour » de la tablette : il ferme le menu du dessus, s'il a une croix. */
export function fermerLeMenuDuDessus(): boolean {
  const x = [...document.querySelectorAll<HTMLButtonElement>('.fermer-croix')].filter((b) => b.offsetParent !== null).at(-1);
  x?.click();
  return Boolean(x);
}

/** Une carte avec un titre, un texte à lire et des boutons ; renvoie le bouton touché. */
export function carte(f: HTMLElement, titre: string, texte: string, boutons: string[], contenu: HTMLElement[] = []): Promise<number> {
  return new Promise((ok) => {
    const s = creer('section', 'exercice');
    s.append(creer('p', 'exercice-titre', titre), ...(texte ? [texteALire(texte)] : []), ...contenu);
    const actions = creer('div', 'exercice-actions');
    boutons.forEach((libelle, i) => {
      const b = bouton(i === 0 ? 'bouton-principal' : 'bouton-secondaire', libelle);
      b.addEventListener('click', () => {
        bruitage.touche();
        ok(i);
      });
      actions.append(b);
    });
    s.append(actions);
    f.replaceChildren(s);
  });
}

/** « Sortir » au milieu d'un exercice : on demande d'abord, pour qu'un doigt posé au mauvais endroit
 *  n'arrête rien. Vrai si l'enfant veut vraiment sortir. */
let sortieDemandee = false;
export async function confirmerLaSortie(): Promise<boolean> {
  if (sortieDemandee) return false;
  sortieDemandee = true;
  const f = creer('div', 'exercice-fond sortie-fond');
  document.body.append(f);
  const choix = await carte(f, menus.sortie.titre, menus.sortie.texte, [menus.sortie.continuer, menus.sortie.sortir]);
  f.remove();
  sortieDemandee = false;
  return choix === 1;
}
