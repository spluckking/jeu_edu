// L'épicerie de la ville (tranche 1B) : acheter en payant soi-même avec ses pièces, dire combien
// l'épicière doit rendre, revendre ses pommes (un nombre limité par jour), cueillir au pommier.
// Le porte-monnaie et le panier sont toujours visibles en haut de l'écran. Les textes sont dans
// content/ville/epicerie.json ; l'enfant les lit seul ; seules les consignes (payer, rendre) s'écoutent.

import epicerie from '../../content/ville/epicerie.json';
import { aujourdhui } from '../dictee/leitner.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import { ajouter, decomposer, euros, juger, pieces, PIECES_RONDES, retirer, somme, total } from './argent.ts';
import { acheter, cueillir, pommierDuJour, vendre } from './commerce.ts';
import type { PointInteret } from './dictee-ville.ts';
import { aUneQuete, nomDe, parlerA } from './demandes-ville.ts';
import { enMots, type Ligne } from './demandes.ts';
import type { EtatVille } from './etat.ts';
import { bouton, carte, creer, icone, majuscule, ouvrirMenu, piece, remplir, consigneAEcouter, texteALire } from './interface.ts';
import { brouillonDisponible } from './brouillon.ts';
import { CASES, casesPrises } from './sac.ts';
import { voirSac } from './sac-vue.ts';
import { chrono, noter } from '../stats/noter.ts';

export interface ContexteEpicerie {
  points: PointInteret[];
  etat(): EtatVille;
  changer(e: EtatVille): void;
  occupe(oui: boolean): void;
  /** Où sont l'épicière et le pommier. */
  epiciere: { x: number; z: number };
  pommier: { x: number; z: number };
  /** Montre ce nombre de pommes sur l'arbre. */
  pommesSurLArbre(n: number): void;
  /** Jette des objets du sac : ils sont posés par terre, aux pieds de l'enfant. */
  jeter(produit: string, n: number): void;
}

type Produit = (typeof epicerie.produits)[number];
const T = epicerie.textes;

// --- Le porte-monnaie et le panier, en haut de l'écran --------------------------------------------

let hud: { argent: HTMLButtonElement; panier: HTMLButtonElement } | null = null;

/** Le porte-monnaie ou le panier ont changé ailleurs (demande, lot…). */
export function rafraichirHud(): void {
  if (ctxHud) majHud(ctxHud);
}
let ctxHud: ContexteEpicerie | null = null;

function majHud(c: ContexteEpicerie): void {
  if (!hud) return;
  const e = c.etat();
  hud.argent.textContent = euros(total(e.porteMonnaie));
  // Les cases prises dans le sac (sur 8).
  hud.panier.textContent = `${casesPrises(e.panier)}/${CASES}`;
}

function installerHud(c: ContexteEpicerie): void {
  const barre = creer('div', 'hud-ville');
  const argent = bouton('hud-argent', '');
  argent.setAttribute('aria-label', T.porteMonnaie);
  const panier = bouton('hud-panier', '');
  panier.setAttribute('aria-label', T.panier);
  barre.append(argent, panier);
  document.body.append(barre);
  hud = { argent, panier };
  argent.addEventListener('click', () => void voirPorteMonnaie(c));
  panier.addEventListener('click', () => void voirPanier(c));
  majHud(c);
}

function ouvrir(c: ContexteEpicerie, calculs = true): HTMLElement {
  c.occupe(true);
  // Des calculs (payer, rendre, compter) : le brouillon est là. Pas pour regarder son sac.
  if (calculs) brouillonDisponible(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  return f;
}
function fermer(c: ContexteEpicerie, f: HTMLElement): void {
  brouillonDisponible(false);
  f.remove();
  c.occupe(false);
  majHud(c);
}

async function voirPorteMonnaie(c: ContexteEpicerie): Promise<void> {
  const e = c.etat();
  c.occupe(true);
  await new Promise<void>((ok) =>
    ouvrirMenu(T.porteMonnaie, 'menu-argent', ok, () => {
      const rangee = creer('div', 'rangee-argent');
      for (const v of pieces(e.porteMonnaie)) rangee.append(piece(v));
      return [creer('p', 'total-argent', euros(total(e.porteMonnaie))), ...(rangee.childElementCount ? [rangee] : [])];
    }),
  );
  c.occupe(false);
  majHud(c);
}

/** Le sac à dos (sac-vue.ts) : 8 cases ; on peut y jeter des objets. */
async function voirPanier(c: ContexteEpicerie): Promise<void> {
  const f = ouvrir(c, false);
  await voirSac(
    f,
    () => c.etat().panier,
    (produit, n) => {
      c.jeter(produit, n);
      majHud(c);
    },
  );
  fermer(c, f);
}

// --- L'épicerie -------------------------------------------------------------------------------

/** Les phrases d'un marchand pendant un achat (l'épicière, le pépiniériste…). */
export interface TextesAchat {
  nom: string;
  payer: string;
  pasAssez: string;
  pasAssezDuTout: string;
  trop: string;
  juste: string;
  rendre: string;
  rendreFaux: string;
  rendreAide: string;
  merci: string;
}
/** Qui vend : ses phrases, son nom dans les statistiques, et l'état de la ville. */
export interface Vendeur {
  stand: string;
  textes: TextesAchat;
  etat(): EtatVille;
  changer(e: EtatVille): void;
}
/** Ce qu'on achète. */
export interface Article {
  id: string;
  nom: string;
  article: string;
  prix: number;
}

const vendeurEpicerie = (c: ContexteEpicerie): Vendeur => ({ stand: 'epicerie', textes: T, etat: () => c.etat(), changer: (e) => c.changer(e) });

/** Payer : l'enfant pose ses pièces sur le comptoir. Renvoie les pièces données, ou null s'il renonce. */
function poserLesPieces(f: HTMLElement, v: Vendeur, p: Article): Promise<number[] | null> {
  const T = v.textes;
  return new Promise((ok) => {
    const donne: number[] = [];
    const s = creer('section', 'exercice');
    const etiquette = creer('div', 'etiquette');
    etiquette.append(icone(p.id), creer('span', 'etiquette-nom', majuscule(p.nom)), creer('span', 'etiquette-prix', euros(p.prix)));
    const consigne = consigneAEcouter(T.payer);
    const comptoir = creer('div', 'rangee-argent comptoir');
    const bourse = creer('div', 'rangee-argent bourse');
    const remarque = creer('p', 'exercice-texte remarque');
    const actions = creer('div', 'exercice-actions');
    const payer = bouton('bouton-principal', 'Payer');
    const renoncer = bouton('bouton-secondaire', 'Retour');
    actions.append(payer, renoncer);
    s.append(creer('p', 'exercice-titre', T.nom), etiquette, consigne, creer('p', 'legende', 'Le comptoir'), comptoir, creer('p', 'legende', 'Mon porte-monnaie'), bourse, remarque, actions);
    f.replaceChildren(s);
    const dessiner = (): void => {
      comptoir.replaceChildren();
      donne.forEach((v, i) => {
        const b = piece(v);
        b.addEventListener('click', () => {
          bruitage.touche();
          donne.splice(i, 1);
          dessiner();
        });
        comptoir.append(b);
      });
      bourse.replaceChildren();
      for (const x of pieces(retirer(v.etat().porteMonnaie, donne) ?? {})) {
        const b = piece(x);
        b.addEventListener('click', () => {
          if (!bruitage.son('pieces', 0.5)) bruitage.touche();
          donne.push(x);
          remarque.textContent = '';
          dessiner();
        });
        bourse.append(b);
      }
      payer.disabled = donne.length === 0;
    };
    dessiner();
    let note = false;
    const temps = chrono();
    payer.addEventListener('click', () => {
      const j = juger(donne, p.prix);
      // Le premier paiement compte : assez (juste, ou trop avec de la monnaie à rendre), sans pièce en trop.
      if (!note) {
        note = true;
        noter({ stand: v.stand, competence: 'monnaie.payer', element: p.id, reponse: String(somme(donne)), reussi: j.etat !== 'pas-assez' && j.etat !== 'trop', aide: false, duree: temps() });
      }
      if (j.etat === 'pas-assez') {
        bruitage.erreur();
        remarque.replaceChildren(texteALire(T.pasAssez, 'texte-a-lire'));
        return;
      }
      if (j.etat === 'trop') {
        bruitage.erreur();
        remarque.replaceChildren(texteALire(remplir(T.trop, { piece: euros(j.inutile) }), 'texte-a-lire'));
        return;
      }
      ok([...donne]);
    });
    renoncer.addEventListener('click', () => ok(null));
  });
}

/** Rendre la monnaie : l'enfant prend dans la caisse ce que l'épicière doit lui rendre. */
function rendreLaMonnaie(f: HTMLElement, v: Vendeur, p: Article, donne: number[]): Promise<number[]> {
  const T = v.textes;
  const rendu = somme(donne) - p.prix;
  return new Promise((ok) => {
    const pris: number[] = [];
    let essais = 0;
    const s = creer('section', 'exercice');
    const valeurs = { Produit: majuscule(p.article), prix: euros(p.prix), donne: euros(somme(donne)), rendu: euros(rendu) };
    const caisse = creer('div', 'rangee-argent caisse');
    const main = creer('div', 'rangee-argent comptoir');
    const remarque = creer('p', 'exercice-texte remarque');
    const actions = creer('div', 'exercice-actions');
    const valider = bouton('bouton-principal', 'C’est ça !');
    actions.append(valider);
    s.append(creer('p', 'exercice-titre', T.nom), consigneAEcouter(remplir(T.rendre, valeurs)), creer('p', 'legende', 'La caisse'), caisse, creer('p', 'legende', 'Ma monnaie'), main, remarque, actions);
    f.replaceChildren(s);
    for (const v of PIECES_RONDES.filter((x) => x < somme(donne))) {
      const b = piece(v);
      b.addEventListener('click', () => {
        if (!bruitage.son('pieces', 0.5)) bruitage.touche();
        pris.push(v);
        dessiner();
      });
      caisse.append(b);
    }
    const dessiner = (): void => {
      main.replaceChildren();
      pris.forEach((v, i) => {
        const b = piece(v);
        b.addEventListener('click', () => {
          pris.splice(i, 1);
          dessiner();
        });
        main.append(b);
      });
      valider.disabled = pris.length === 0;
    };
    dessiner();
    let aide = false;
    const temps = chrono();
    valider.addEventListener('click', () => {
      if (aide) {
        ok(decomposer(rendu));
        return;
      }
      if (essais === 0) noter({ stand: v.stand, competence: 'monnaie.rendre', element: p.id, reponse: String(somme(pris)), reussi: somme(pris) === rendu, aide: false, duree: temps() });
      if (somme(pris) === rendu) {
        bruitage.reussite();
        ok([...pris]);
        return;
      }
      essais++;
      bruitage.erreur();
      if (essais < 2) {
        remarque.replaceChildren(texteALire(remplir(T.rendreFaux, valeurs), 'texte-a-lire'));
        return;
      }
      // Deuxième erreur : l'épicière compte avec lui, et rend la bonne monnaie.
      aide = true;
      pris.splice(0, pris.length, ...decomposer(rendu));
      dessiner();
      caisse.hidden = true;
      remarque.replaceChildren(texteALire(remplir(T.rendreAide, valeurs), 'texte-a-lire'));
      valider.textContent = 'Merci !';
    });
  });
}

/** Acheter un article : payer avec ses pièces, puis dire la monnaie à rendre. Vrai si c'est acheté. */
export async function acheterUnProduit(v: Vendeur, f: HTMLElement, p: Article): Promise<boolean> {
  const T = v.textes;
  const e = v.etat();
  if (total(e.porteMonnaie) < p.prix) {
    await carte(f, T.nom, T.pasAssezDuTout, ['D’accord']);
    return false;
  }
  const donne = await poserLesPieces(f, v, p);
  if (!donne) return false;
  const j = juger(donne, p.prix);
  let rendu: number[] = [];
  if (j.etat === 'juste') await carte(f, T.nom, T.juste, ['Merci !']);
  else rendu = await rendreLaMonnaie(f, v, p, donne);
  const r = acheter(v.etat().panier, v.etat().porteMonnaie, p.id, donne, rendu);
  if (!r) return false;
  v.changer({ ...v.etat(), ...r });
  rafraichirHud();
  bruitage.son('caisse');
  confettis();
  await carte(f, T.nom, T.merci, ['D’accord !'], [icone(p.id)]);
  return true;
}

async function vendreSesRecoltes(c: ContexteEpicerie, f: HTMLElement): Promise<void> {
  let e = c.etat();
  const rachetes = epicerie.produits.filter((p): p is Produit & { rachat: number } => p.rachat !== null && (e.panier[p.id] ?? 0) > 0);
  if (!rachetes.length) {
    await carte(f, T.nom, T.vendreRien, ['D’accord']);
    return;
  }
  const vendus: Ligne[] = [];
  const paye: number[] = [];
  for (const p of rachetes) {
    const v = vendre(e.panier, e.porteMonnaie, e.ventes, p.id, p.rachat, aujourdhui(), epicerie.achatsParJour);
    if (!v) break;
    e = { ...e, panier: v.panier, porteMonnaie: v.porteMonnaie, ventes: v.ventes };
    vendus.push({ produit: p.id, nombre: v.nombre });
    paye.push(...v.paye);
  }
  if (!vendus.length) {
    await carte(f, T.nom, T.vendreFini, ['D’accord']);
    return;
  }
  c.changer(e);
  majHud(c);
  if (!bruitage.son('caisse')) bruitage.reussite();
  const rangee = creer('div', 'rangee-argent');
  for (const x of decomposer(somme(paye))) rangee.append(piece(x));
  // Toutes les récoltes sont rachetées au même prix (1 €) pour l'instant.
  const prix = rachetes[0]?.rachat ?? 0;
  await carte(f, T.nom, remplir(T.vendreOk, { liste: enMots(vendus, nomDe), prix: euros(prix), total: euros(somme(paye)) }), ['Merci !'], [rangee]);
}

async function entrer(c: ContexteEpicerie): Promise<void> {
  const f = ouvrir(c);
  const e = c.etat();
  // Première visite : quelques pièces pour commencer.
  if (!e.lus.includes('epiciere-bienvenue')) {
    c.changer({ ...e, lus: [...e.lus, 'epiciere-bienvenue'], porteMonnaie: ajouter(e.porteMonnaie, epicerie.bienvenue) });
    majHud(c);
    const rangee = creer('div', 'rangee-argent');
    for (const v of epicerie.bienvenue) rangee.append(piece(v));
    await carte(f, T.nom, T.bienvenue, ['Merci !'], [rangee]);
  }
  for (;;) {
    const choix = await new Promise<Produit | 'vendre' | null>((ok) => {
      const s = creer('section', 'exercice');
      const grille = creer('div', 'grille-produits');
      for (const p of epicerie.produits.filter((x) => x.enVente)) {
        const b = bouton('produit', '');
        b.append(icone(p.id), creer('span', 'produit-nom', majuscule(p.nom)), creer('span', 'produit-prix', euros(p.prix)));
        b.addEventListener('click', () => {
          bruitage.touche();
          ok(p);
        });
        grille.append(b);
      }
      const actions = creer('div', 'exercice-actions');
      const vendreB = bouton('bouton-secondaire', T.vendre);
      const partir = bouton('bouton-secondaire', T.auRevoir);
      vendreB.addEventListener('click', () => ok('vendre'));
      partir.addEventListener('click', () => ok(null));
      actions.append(vendreB, partir);
      s.append(creer('p', 'exercice-titre', T.nom), texteALire(T.accueil), grille, actions);
      f.replaceChildren(s);
    });
    if (choix === null) break;
    if (choix === 'vendre') await vendreSesRecoltes(c, f);
    else await acheterUnProduit(vendeurEpicerie(c), f, choix);
  }
  fermer(c, f);
}

// --- Le pommier --------------------------------------------------------------------------------

let bulle: HTMLElement | null = null;
function annoncer(texte: string): void {
  bulle?.remove();
  bulle = creer('p', 'bulle-ville', texte);
  document.body.append(bulle);
  const b = bulle;
  setTimeout(() => b.remove(), 2600);
}

function cueillirUnePomme(c: ContexteEpicerie): void {
  const e = c.etat();
  const jour = aujourdhui();
  const arbre = cueillir(e.pommier, jour);
  if (!arbre) {
    annoncer(T.pommierVide);
    return;
  }
  bruitage.touche();
  c.changer({ ...e, pommier: arbre, panier: { ...e.panier, pomme: (e.panier.pomme ?? 0) + 1 } });
  c.pommesSurLArbre(arbre.restantes);
  majHud(c);
  annoncer(T.cueilli);
}

export function installerEpicerie(c: ContexteEpicerie): void {
  ctxHud = c;
  installerHud(c);
  c.pommesSurLArbre(pommierDuJour(c.etat().pommier, aujourdhui()).restantes);
  c.points.push(
    {
      verbe: 'Parler',
      nom: T.nom,
      x: c.epiciere.x,
      z: c.epiciere.z,
      // Parler : la boutique ; sa demande du jour (ou une livraison) a son propre bouton.
      action: () => entrer(c),
      quete: { visible: () => aUneQuete('epiciere'), action: () => void parlerA('epiciere', true) },
    },
    { verbe: T.cueillir, nom: T.pommier, x: c.pommier.x, z: c.pommier.z, action: () => cueillirUnePomme(c) },
  );
}
