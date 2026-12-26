// Le verger dans la ville : quatre emplacements à côté de la maison. On y plante un jeune arbre
// acheté à la pépinière (l'enfant lit son étiquette), on l'arrose une fois par jour tant qu'il
// grandit, puis on cueille ses fruits et on les range dans des paniers, autant dans chaque
// panier (le partage). Le bouton d'action dit ce qu'on peut faire : Planter, Arroser, Cueillir,
// ou Regarder.

import verger from '../../content/ville/verger.json';
import { aujourdhui } from '../dictee/leitner.ts';
import { bruitage } from '../son/bruitages.ts';
import { chrono, noter } from '../stats/noter.ts';
import { confettis } from '../ui/confettis.ts';
import { brouillonDisponible } from './brouillon.ts';
import { enlever, mettre } from './commerce.ts';
import { nomDe } from './demandes-ville.ts';
import type { PointInteret } from './dictee-ville.ts';
import type { EtatVille } from './etat.ts';
import { bouton, carte, creer, icone, iconesDeSecours, majuscule, remplir, consigneAEcouter, texteALire } from './interface.ts';
import { arroser, cueillir, estGrand, etapeArbre, joursAvantFruits, partageJuste, planter, type EtapeArbre, type Espece } from './verger.ts';

export interface ContexteVerger {
  points: PointInteret[];
  etat(): EtatVille;
  changer(e: EtatVille): void;
  occupe(oui: boolean): void;
  apresUnChangement(): void;
  /** Où est chaque emplacement. */
  places: Array<{ x: number; z: number }>;
  /** Montre l'arbre de l'emplacement i à cette étape (et ses fruits s'il en porte). */
  dessiner(i: number, e: EtapeArbre, arbre: ArbreVendu | null): void;
}

export type ArbreVendu = (typeof verger.arbres)[number];
const T = verger.verger;

// Tant que les icônes des jeunes arbres ne sont pas faites, ils montrent leur fruit.
for (const a of verger.arbres) iconesDeSecours.set(a.id, a.icone);

export const arbreVendu = (id: string | undefined): ArbreVendu | undefined => verger.arbres.find((a) => a.id === id);
const espece = (a: ArbreVendu | undefined): Espece | undefined => a && { id: a.id, fruit: a.fruit, jours: a.jours, repousse: a.repousse };

function ouvrir(c: ContexteVerger): HTMLElement {
  c.occupe(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  return f;
}
function fermer(c: ContexteVerger, f: HTMLElement): void {
  brouillonDisponible(false);
  f.remove();
  c.occupe(false);
  c.apresUnChangement();
}

const pluriel = (n: number, un: string, plusieurs: string): string => (n > 1 ? plusieurs : un);

/** Ce que dit un arbre qui grandit : combien d'arrosages faits, combien il en reste. */
function etatEnMots(a: ArbreVendu, fait: number): string {
  const valeurs = { arbre: a.arbre, fait, total: a.jours, reste: a.jours - fait };
  return `${remplir(pluriel(fait, T.arrose, T.arroseN), valeurs)} ${remplir(pluriel(a.jours - fait, T.encore, T.encoreN), valeurs)}`;
}

/** Ranger la cueillette dans les paniers, autant dans chaque. Renvoie vrai si c'est juste du premier coup. */
function partager(f: HTMLElement, a: ArbreVendu, nombre: number, paniers: number, parPanier: number): Promise<boolean> {
  const fruits = nomDe(a.fruit).pluriel;
  const valeurs = { nombre, fruits, paniers, parPanier };
  return new Promise((ok) => {
    const dedans = Array.from({ length: paniers }, () => 0);
    let tas = nombre;
    let essais = 0;
    const temps = chrono();
    const s = creer('section', 'exercice');
    const leTas = creer('div', 'tas-fruits');
    const rangee = creer('div', 'rangee-paniers');
    const remarque = creer('div', 'exercice-texte remarque');
    const actions = creer('div', 'exercice-actions');
    const valider = bouton('bouton-principal', T.range);
    actions.append(valider);
    s.append(
      creer('p', 'exercice-titre', T.nom),
      consigneAEcouter(remplir(T.cueilli, valeurs)),
      creer('p', 'legende', T.tas),
      leTas,
      creer('p', 'legende', T.lesPaniers),
      rangee,
      consigneAEcouter(T.aide, 'exercice-texte texte-a-lire consigne-douce'),
      remarque,
      actions,
    );
    f.replaceChildren(s);
    const dessiner = (): void => {
      leTas.replaceChildren(...Array.from({ length: tas }, () => icone(a.fruit)));
      rangee.replaceChildren(
        ...dedans.map((n, i) => {
          // Toucher le panier y met un fruit ; le petit bouton « − » en reprend un.
          const place = creer('div', 'panier-place');
          const panier = bouton('panier-fruits', '');
          panier.setAttribute('aria-label', `Panier ${i + 1} : ${n}`);
          const contenu = creer('div', 'panier-contenu');
          for (let k = 0; k < n; k++) contenu.append(icone(a.fruit));
          panier.append(contenu, creer('span', 'panier-compte', String(n)));
          panier.addEventListener('click', () => {
            if (tas <= 0) return;
            bruitage.touche();
            dedans[i] = n + 1;
            tas--;
            remarque.replaceChildren();
            dessiner();
          });
          const moins = bouton('panier-moins', '−');
          moins.setAttribute('aria-label', `Reprendre un fruit du panier ${i + 1}`);
          moins.disabled = n === 0;
          moins.addEventListener('click', () => {
            if (n <= 0) return;
            bruitage.touche();
            dedans[i] = n - 1;
            tas++;
            dessiner();
          });
          place.append(panier, moins);
          return place;
        }),
      );
    };
    dessiner();
    valider.addEventListener('click', () => {
      if (tas > 0) {
        bruitage.erreur();
        remarque.replaceChildren(texteALire(remplir(T.reste, valeurs), 'texte-a-lire'));
        return;
      }
      const juste = partageJuste(dedans, nombre);
      if (essais === 0)
        noter({ stand: 'verger', competence: 'calcul.partage', element: `${nombre}/${paniers}`, reponse: dedans.join('-'), reussi: juste, aide: false, duree: temps() });
      if (juste) {
        bruitage.reussite();
        ok(essais === 0);
        return;
      }
      essais++;
      bruitage.erreur();
      if (essais < 2) {
        remarque.replaceChildren(texteALire(`${remplir(T.inegal, valeurs)} ${T.astuce}`, 'texte-a-lire'));
        return;
      }
      // Deuxième erreur : on range ensemble, un fruit dans chaque panier à son tour.
      dedans.fill(parPanier);
      dessiner();
      remarque.replaceChildren(texteALire(remplir(T.corrige, valeurs), 'texte-a-lire'));
      valider.textContent = 'D’accord !';
    });
  });
}

function mettreAJour(c: ContexteVerger, i: number, point: PointInteret): void {
  const jour = aujourdhui();
  const place = c.etat().verger[i] ?? null;
  const a = arbreVendu(place?.espece);
  const e = etapeArbre(place, espece(a), jour);
  c.dessiner(i, e, a ?? null);
  point.verbe =
    e === 'libre' ? T.planter : e === 'fruits' ? T.cueillir : place && a && !estGrand(place, espece(a)!) && !place.arrosages.includes(jour) ? T.arroser : T.regarder;
}

async function agir(c: ContexteVerger, i: number, point: PointInteret): Promise<void> {
  const jour = aujourdhui();
  const e = c.etat();
  const place = e.verger[i] ?? null;
  const a = arbreVendu(place?.espece);
  const esp = espece(a);
  const f = ouvrir(c);
  const avecArbre = (arbre: typeof place): EtatVille['verger'] => e.verger.map((x, k) => (k === i ? arbre : x));
  switch (etapeArbre(place, esp, jour)) {
    case 'libre': {
      const enSac = verger.arbres.filter((x) => (e.panier[x.id] ?? 0) > 0);
      if (!enSac.length) {
        await carte(f, T.nom, T.pasDArbre, ['D’accord']);
        break;
      }
      // Choisir un jeune arbre dans le sac, puis lire son étiquette avant de le planter.
      const choix = await new Promise<ArbreVendu | null>((ok) => {
        const s = creer('section', 'exercice');
        const grille = creer('div', 'grille-produits');
        for (const x of enSac) {
          const b = bouton('produit', '');
          b.append(icone(x.id), creer('span', 'produit-nom', majuscule(x.nom)));
          b.addEventListener('click', () => {
            bruitage.touche();
            ok(x);
          });
          grille.append(b);
        }
        const actions = creer('div', 'exercice-actions');
        const non = bouton('bouton-secondaire', 'Plus tard');
        non.addEventListener('click', () => ok(null));
        actions.append(non);
        s.append(creer('p', 'exercice-titre', T.nom), texteALire(T.choisirArbre), grille, actions);
        f.replaceChildren(s);
      });
      if (!choix) break;
      if ((await carte(f, majuscule(choix.nom), choix.fiche, [T.planter, 'Plus tard'], [icone(choix.id)])) !== 0) break;
      const plante = planter(place, choix.id);
      const panier = enlever(e.panier, choix.id);
      if (!plante || !panier) break;
      c.changer({ ...e, panier, verger: avecArbre(plante) });
      if (!bruitage.son('plantation')) bruitage.reussite();
      await carte(f, T.nom, T.plante, ['D’accord !']);
      break;
    }
    case 'jeune':
    case 'arbuste':
    case 'fleurs': {
      if (!place || !a || !esp) break;
      if (estGrand(place, esp)) {
        // Un grand arbre qui refleurit après la cueillette.
        const reste = joursAvantFruits(place, esp, jour);
        await carte(f, T.nom, remplir(pluriel(reste, T.refleurit, T.refleuritN), { arbre: a.arbre, reste }), ['D’accord']);
        break;
      }
      const arrose = arroser(place, esp, jour);
      if (!arrose) {
        await carte(f, T.nom, `${T.dejaArrose} ${etatEnMots(a, place.arrosages.length)}`, ['D’accord']);
        break;
      }
      c.changer({ ...e, verger: avecArbre(arrose) });
      if (!bruitage.son('arrosoir')) bruitage.reussite();
      const n = arrose.arrosages.length;
      // Les grands moments : les premières fleurs (les abeilles), puis l'arbre devenu grand.
      const texte = n >= a.jours ? T.grand : etapeArbre(arrose, esp, jour) === 'fleurs' ? T.fleurs : etatEnMots(a, n);
      if (n >= a.jours) confettis();
      await carte(f, T.nom, remplir(texte, { arbre: a.arbre }), ['D’accord !']);
      break;
    }
    case 'fruits': {
      const r = cueillir(place, esp, jour, i);
      if (!r || !a) break;
      bruitage.son('cueillette');
      brouillonDisponible(true);
      const juste = await partager(f, a, r.nombre, r.paniers, r.parPanier);
      // L'arbre cueilli et les fruits s'enregistrent ensemble, à la fin du partage : si le jeu se
      // ferme au milieu, l'arbre porte encore ses fruits et rien n'est perdu.
      const e2 = c.etat();
      c.changer({ ...e2, verger: e2.verger.map((x, k) => (k === i ? r.arbre : x)), panier: mettre(e2.panier, r.fruit, r.nombre) });
      bruitage.finDeManche();
      confettis();
      const valeurs = { nombre: r.nombre, fruits: nomDe(r.fruit).pluriel, paniers: r.paniers, parPanier: r.parPanier };
      await carte(f, T.nom, `${juste ? `${remplir(T.juste, valeurs)} ` : ''}${remplir(T.dansLeSac, valeurs)}`, ['Super !'], [icone(r.fruit)]);
      break;
    }
  }
  fermer(c, f);
  mettreAJour(c, i, point);
}

/** Le verger attend l'enfant aujourd'hui : un jeune arbre a soif, ou des fruits sont à cueillir. */
export const vergerAttend = (e: EtatVille, jour: string): boolean =>
  e.verger.some((x) => {
    const esp = espece(arbreVendu(x?.espece));
    if (!x || !esp) return false;
    return etapeArbre(x, esp, jour) === 'fruits' || (!estGrand(x, esp) && !x.arrosages.includes(jour));
  });

export function installerVerger(c: ContexteVerger): void {
  c.places.forEach((place, i) => {
    const point: PointInteret = { verbe: T.planter, nom: T.nom, x: place.x, z: place.z, action: () => void agir(c, i, point) };
    c.points.push(point);
    mettreAJour(c, i, point);
  });
}
