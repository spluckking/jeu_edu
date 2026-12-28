// La page du parent pour son téléphone (parent.html) : les écritures de la dictée, jour par jour,
// corrigées à distance, le soir ou le matin. Elle lit ce que la tablette a déposé dans le dépôt
// privé du rêve, et écrit les corrections dans dictee/corrections.json ; la tablette les applique
// à son prochain échange, le rêve les respecte. Les images ne quittent jamais le dépôt privé.

import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import './distance.css';
import { CHEMIN_CORRECTIONS, corriger, fusionner, lireCorrections, sansLesAnciennes, type Corrections } from '../dictee/corrections.ts';
import { aVerifier, avecLeReve, avis, dernierEnvoi, joursAMontrer, lireEcrituresDuJour, lecturesDuReve, verdictAffiche, type EcritureDepot } from './ecritures.ts';
import { CHEMIN_DECISIONS, lireDecisions } from '../reve/decisions-telephone.ts';
import { aDecider, sectionPropositions } from './propositions.ts';
import { Conflit, DEPOT_VALIDE, depotPrive, ecrireAccesParent, lireAccesParent, type DepotPrive } from './depot.ts';

const racine = document.getElementById('distance')!;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texte = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
}
const bouton = (classe: string, texte: string): HTMLButtonElement => Object.assign(el('button', classe, texte), { type: 'button' as const });

const aujourdhui = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const veille = (j: string): string => new Date(Date.parse(`${j}T12:00:00`) - 86400000).toISOString().slice(0, 10);
const nomDuJour = (j: string): string =>
  j === aujourdhui() ? 'Aujourd’hui' : j === veille(aujourdhui()) ? 'Hier' : new Date(`${j}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

// --- La clé ---------------------------------------------------------------------------------------

function demanderLaCle(message = ''): void {
  racine.replaceChildren();
  const depot = Object.assign(el('input', 'distance-champ'), { placeholder: 'propriétaire/nom', autocapitalize: 'off', spellcheck: false });
  const cle = Object.assign(el('input', 'distance-champ'), { type: 'password', placeholder: 'Clé d’accès', autocomplete: 'off' });
  const etat = el('p', 'distance-etat', message);
  const enregistrer = bouton('distance-bouton principal', 'Enregistrer sur ce téléphone');
  enregistrer.addEventListener('click', () => {
    const a = { depot: depot.value.trim(), cle: cle.value.trim() };
    if (!DEPOT_VALIDE.test(a.depot) || !a.cle) return void (etat.textContent = 'Il faut le nom du dépôt (propriétaire/nom) et la clé.');
    if (!ecrireAccesParent(a)) return void (etat.textContent = 'Le téléphone n’a pas pu garder la clé (mémoire du navigateur pleine ou bloquée).');
    void ouvrir();
  });
  racine.append(
    el('h1', '', 'Les écritures de la dictée'),
    el('p', 'distance-texte', 'La première fois, indique ici le dépôt privé du rêve (le même nom que dans l’espace parent de la tablette) et une clé GitHub qui y donne accès : la même clé que sur la tablette, ou une nouvelle, créée sur GitHub et limitée à ce dépôt (droit « Contents : Read and write »).'),
    el('label', 'distance-etiquette', 'Dépôt privé'),
    depot,
    el('label', 'distance-etiquette', 'Clé d’accès'),
    cle,
    enregistrer,
    etat,
    el('p', 'distance-texte petit', 'La clé reste sur ce téléphone. Elle ne doit donner accès qu’au dépôt privé du rêve.'),
    el('p', 'distance-texte petit', 'Créer une clé : GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token ; choisis seulement ce dépôt, et « Contents : Read and write ».'),
  );
}

// --- Les corrections ------------------------------------------------------------------------------

let corrections: Corrections = {};
let shaCorrections: string | null = null;
let aEnregistrer = false;
let minuterie = 0;
let etatEnregistrement: HTMLElement | null = null;

/** Enregistre les corrections dans le dépôt ; si le fichier a changé entre-temps, on le relit et
 *  on garde, pour chaque écriture, la correction la plus récente. */
async function enregistrer(depot: DepotPrive): Promise<void> {
  if (!aEnregistrer) return;
  const dire = (t: string): void => void (etatEnregistrement && (etatEnregistrement.textContent = t));
  dire('Enregistrement…');
  for (let essai = 0; essai < 3; essai++) {
    try {
      aEnregistrer = false;
      shaCorrections = await depot.ecrire(CHEMIN_CORRECTIONS, sansLesAnciennes(corrections, aujourdhui()), shaCorrections, 'Téléphone : corrections de la dictée');
      dire('Enregistré. La tablette les prendra à sa prochaine ouverture.');
      return;
    } catch (e) {
      aEnregistrer = true;
      if (e instanceof Conflit) {
        const f = await depot.lire(CHEMIN_CORRECTIONS).catch(() => null);
        corrections = fusionner(lireCorrections(f?.contenu), corrections);
        shaCorrections = f?.sha ?? null;
        continue;
      }
      dire(navigator.onLine ? (e instanceof Error ? e.message : 'Enregistrement impossible.') : 'Pas de réseau : la correction sera réessayée.');
      return;
    }
  }
  dire('Enregistrement impossible pour l’instant : réessaie dans un moment.');
}

// --- La page --------------------------------------------------------------------------------------

async function ouvrir(): Promise<void> {
  const acces = lireAccesParent();
  if (!acces) return demanderLaCle();
  const depot = depotPrive(acces);
  racine.replaceChildren(el('h1', '', 'Les écritures de la dictée'), el('p', 'distance-etat', 'Chargement…'));

  let jours: string[];
  let envoi: string | null = null;
  let lectures: Map<string, { juste: boolean; lu?: string }>;
  const parJour = new Map<string, EcritureDepot[]>();
  let propositions: HTMLElement;
  try {
    // Le journal : seule la tablette l'écrit (le téléphone écrit dans dictee/, le rêve ailleurs).
    const [noms, fichier, prep, dernier] = await Promise.all([depot.lister('dictee/ecritures'), depot.lire(CHEMIN_CORRECTIONS), depot.lire('preparation.json'), depot.dernierChangement('journal').catch(() => null)]);
    envoi = dernier;
    const [validations, decisions] = await Promise.all([depot.lire('validations.json'), depot.lire(CHEMIN_DECISIONS)]);
    propositions = sectionPropositions(depot, aDecider(prep?.contenu, validations?.contenu), lireDecisions(decisions?.contenu));
    corrections = fusionner(lireCorrections(fichier?.contenu), aEnregistrer ? corrections : {});
    shaCorrections = fichier?.sha ?? null;
    lectures = lecturesDuReve(prep?.contenu);
    jours = joursAMontrer(noms, aujourdhui());
    const contenus = await Promise.all(jours.map((j) => depot.lire(`dictee/ecritures/${j}.json`)));
    jours.forEach((j, i) => parJour.set(j, lireEcrituresDuJour(j, contenus[i]?.contenu).map((x) => avecLeReve(x, lectures))));
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Lecture impossible.';
    if (/clé est refusée/.test(message)) return demanderLaCle(message);
    racine.replaceChildren(el('h1', '', 'Les écritures de la dictée'), el('p', 'distance-etat', navigator.onLine ? message : 'Pas de réseau.'), actions(depot));
    return;
  }

  const toutes = [...parJour.values()].flat();
  const resteAVerifier = el('p', 'distance-a-verifier');
  const majReste = (): void => {
    const n = toutes.filter((x) => aVerifier(x, corrections[x.id])).length;
    resteAVerifier.textContent = n ? `${n} écriture${n > 1 ? 's' : ''} à vérifier (ni par toi, ni par le rêve).` : 'Tout est vérifié.';
  };
  majReste();
  etatEnregistrement = el('p', 'distance-etat', '');
  racine.replaceChildren(
    propositions,
    el('h1', '', 'Les écritures de la dictée'),
    el('p', 'distance-texte', 'Chaque mot écrit au stylet, jour par jour (les 14 derniers jours), avec ce que l’enfant a dit en comparant. Touche « Juste » ou « Faux » pour corriger : ta correction passe avant celle du rêve, et la tablette la prend à sa prochaine ouverture.'),
    el('p', 'distance-envoi', dernierEnvoi(envoi)),
    resteAVerifier,
    etatEnregistrement,
  );
  if (!toutes.length) racine.append(el('p', 'distance-texte', 'Aucune écriture pour l’instant.'));

  jours.forEach((jour, rang) => {
    const liste = parJour.get(jour) ?? [];
    if (!liste.length) return;
    const section = el('details', 'distance-jour');
    const titre = el('summary', '');
    const majTitre = (): void => {
      const n = liste.filter((x) => aVerifier(x, corrections[x.id])).length;
      titre.textContent = `${nomDuJour(jour)} — ${liste.length} mot${liste.length > 1 ? 's' : ''}${n ? `, ${n} à vérifier` : ''}`;
    };
    majTitre();
    section.append(titre);
    // Les images d'un jour ne se chargent qu'à son ouverture (les deux jours les plus récents sont ouverts).
    let charge = false;
    const charger = (): void => {
      if (charge) return;
      charge = true;
      for (const x of liste) section.append(rangee(depot, x, () => (majTitre(), majReste())));
    };
    section.addEventListener('toggle', () => section.open && charger());
    if (rang < 2) section.open = true;
    racine.append(section);
    if (section.open) charger();
  });
  racine.append(actions(depot));
}

function rangee(depot: DepotPrive, x: EcritureDepot, apres: () => void): HTMLElement {
  const r = el('div', 'distance-ecriture');
  const img = Object.assign(el('img', 'distance-image'), { alt: '' });
  void depot
    .image(`dictee/ecritures/${x.image}`)
    .then((b) => (b ? (img.src = URL.createObjectURL(b)) : img.replaceWith(el('span', 'distance-texte petit', 'Image pas encore arrivée.'))))
    .catch(() => img.replaceWith(el('span', 'distance-texte petit', 'Image indisponible.')));
  const mot = el('span', 'distance-mot', x.mot);
  const ligne = el('span', 'distance-avis');
  const faux = bouton('distance-choix', 'Faux');
  const juste = bouton('distance-choix', 'Juste');
  const marquer = (): void => {
    const v = verdictAffiche(x, corrections);
    juste.classList.toggle('choisi', v === true);
    faux.classList.toggle('choisi', v === false);
    ligne.textContent = avis(x, corrections[x.id]);
  };
  for (const [b, oui] of [
    [juste, true],
    [faux, false],
  ] as const) {
    b.addEventListener('click', () => {
      corrections = corriger(corrections, x, oui, new Date().toISOString());
      aEnregistrer = true;
      marquer();
      apres();
      // Plusieurs corrections d'affilée partent ensemble.
      clearTimeout(minuterie);
      minuterie = window.setTimeout(() => void enregistrer(depot), 1200);
    });
  }
  marquer();
  const boutons = el('span', 'distance-boutons');
  boutons.append(faux, juste);
  r.append(img, mot, ligne, boutons);
  return r;
}

function actions(depot: DepotPrive): HTMLElement {
  const a = el('div', 'distance-actions');
  const actualiser = bouton('distance-bouton principal', 'Actualiser');
  actualiser.addEventListener('click', () => void enregistrer(depot).then(ouvrir));
  const oublier = bouton('distance-bouton', 'Oublier la clé');
  oublier.addEventListener('click', () => {
    if (!window.confirm('Oublier la clé sur ce téléphone ?')) return;
    ecrireAccesParent(null);
    demanderLaCle('Clé oubliée sur ce téléphone.');
  });
  a.append(actualiser, oublier);
  return a;
}

// Une correction pas encore partie part quand on quitte la page.
document.addEventListener('visibilitychange', () => {
  const acces = lireAccesParent();
  if (document.visibilityState === 'hidden' && aEnregistrer && acces) {
    clearTimeout(minuterie);
    void enregistrer(depotPrive(acces));
  }
});

void ouvrir();
