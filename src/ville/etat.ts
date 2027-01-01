// L'état de la ville, gardé sur la tablette (IndexedDB), à part de la sauvegarde du jeu actuel
// tant que la ville est en construction : rien de ce que l'enfant a gagné n'est touché.

import { nettoyerPrenom } from '../histoire/lecture.ts';
import { memoire } from '../app/essai.ts';
import { dicteeNeuve, type EtatDictee } from '../dictee/etat.ts';
import type { PorteMonnaie } from './argent.ts';
import { POMMES_PAR_ARBRE, type Panier, type Pommier, type Ventes } from './commerce.ts';
import { demandesNeuves, type EtatDemandes } from './demandes.ts';
import { parcelleLibre, type Parcelle } from './jardin.ts';
import { posteNeuve, type EtatPoste } from './poste.ts';
import { projetsNeufs, type EtatProjets } from './projets.ts';

/** Le premier grand projet de la ville. */
export const PREMIER_PROJET = 'boulangerie';
import { riviereNeuve, type EtatRiviere } from './riviere.ts';
import { attractionNeuve, lireAttraction, type EtatAttraction } from './attraction.ts';
import attractions from '../../content/ville/attractions.json';
import { gazetteNeuve, lireGazette, type EtatGazette } from './gazette.ts';
import type { ObjetAuSol } from './sac.ts';
import { grandeQueteNeuve, lireEtatGrandeQuete, type EtatGrandeQuete } from './grande-quete.ts';
import { lireVerger, vergerNeuf, type Emplacement } from './verger.ts';
import { lireOurson, oursonNeuf, type EtatOurson } from './ourson.ts';
import { lireTortue, tortueNeuve, type EtatTortue } from './tortue.ts';
import { lireSapin, sapinNeuf, type EtatSapin } from './noel.ts';
import verger from '../../content/ville/verger.json';

/** La première attraction construite à la fête foraine. */
export const PREMIERE_ATTRACTION = attractions.attractions[0]?.id ?? null;

/** Le potager compte toujours ce nombre de parcelles. */
export const PARCELLES = 4;

export interface EtatVille {
  version: 17;
  /** Le prénom que l'enfant a donné à son personnage (vide : pas encore choisi). */
  prenom: string;
  /** Où se trouve le personnage, et vers où il regarde. */
  position: { x: number; z: number; cap: number };
  /** Les dialogues déjà lus. */
  lus: string[];
  /** Les mots de dictée : liste de la semaine, boîtes, mémoire longue, mur des mots. */
  dictee: EtatDictee;
  /** Pièces et billets de l'enfant (valeur en centimes : nombre). */
  porteMonnaie: PorteMonnaie;
  /** Ce qu'il a acheté ou cueilli (produit : nombre). */
  panier: Panier;
  pommier: Pommier;
  /** Récoltes revendues à l'épicière ce jour-là (elle en prend un nombre limité). */
  ventes: Ventes;
  /** Les demandes du jour des habitants. */
  demandes: EtatDemandes;
  /** Le jour où le lot de fin de séance a été choisi. */
  lotChoisi: string;
  /** Les meubles gagnés, posés devant la maison. */
  meubles: string[];
  /** Le dernier jour où un lot a été choisi dans la vitrine de la fête (mercredi, samedi). */
  vitrine: string;
  /** L'ourson perdu : où en est la piste. */
  ourson: EtatOurson;
  /** Le potager : ce qui pousse dans chaque parcelle. */
  parcelles: Parcelle[];
  /** La pêche du jour et les buissons de mûres cueillis. */
  riviere: EtatRiviere;
  /** Le tri du courrier et les lettres à livrer. */
  poste: EtatPoste;
  /** Le grand projet en cours et les lieux déjà construits. */
  projets: EtatProjets;
  /** L'attraction en construction à la fête foraine, et celles déjà construites. */
  attraction: EtatAttraction;
  /** La Gazette : le dernier jour lu, les histoires lues, la chronique. */
  gazette: EtatGazette;
  /** Les objets posés par terre (jetés, ou qui ne rentraient pas dans le sac). */
  sol: ObjetAuSol[];
  /** Le dernier jour où le sac a été rangé (objets de quête du jour, sol vidé). */
  sacJour: string;
  /** La grande aventure en cours (un chapitre par jour). */
  grandeQuete: EtatGrandeQuete;
  /** Les grandes quêtes et les demandes écrites par le rêve, validées par le parent (relues à
   *  chaque usage, comme des données venues du réseau). */
  quetesRecues: unknown[];
  demandesRecues: unknown[];
  /** Les nouvelles de la Gazette écrites par le rêve, validées par le parent. */
  nouvellesRecues: unknown[];
  /** Le sujet que le parent propose pour la prochaine grande quête (envoyé au rêve). */
  sujet: { texte: string; date: string };
  /** Le verger : l'arbre de chaque emplacement. */
  verger: Emplacement[];
  /** Le sapin de la place, pendant les fêtes : les boules accrochées. */
  sapin: EtatSapin;
  /** Le trésor de Rose, puis la petite tortue dont l'enfant s'occupe. */
  tortue: EtatTortue;
}

export function etatNeuf(): EtatVille {
  return {
    version: 17,
    prenom: '',
    position: { x: 0, z: 6, cap: Math.PI },
    lus: [],
    dictee: dicteeNeuve(),
    porteMonnaie: {},
    panier: {},
    pommier: { restantes: POMMES_PAR_ARBRE, repousse: null },
    ventes: { jour: '', nombre: 0 },
    demandes: demandesNeuves(),
    lotChoisi: '',
    meubles: [],
    vitrine: '',
    ourson: oursonNeuf(),
    parcelles: Array.from({ length: PARCELLES }, parcelleLibre),
    riviere: riviereNeuve(),
    poste: posteNeuve(),
    projets: projetsNeufs(PREMIER_PROJET),
    attraction: attractionNeuve(PREMIERE_ATTRACTION),
    gazette: gazetteNeuve(),
    sol: [],
    sacJour: '',
    grandeQuete: grandeQueteNeuve(),
    quetesRecues: [],
    demandesRecues: [],
    nouvellesRecues: [],
    sujet: { texte: '', date: '' },
    verger: vergerNeuf(verger.emplacements),
    sapin: sapinNeuf(),
    tortue: tortueNeuve(),
  };
}

/** Un compteur { clé: entier positif } : les entrées abîmées sont ignorées. */
function compteur(v: unknown): Record<string, number> {
  if (typeof v !== 'object' || v === null) return {};
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, number] => Number.isInteger(e[1]) && e[1] > 0));
}

/** La dernière version de l'état de la ville que ce code sait lire. */
export const VERSION_ETAT = 17;

/** Peut-on enregistrer par-dessus ce qui est en base ? « vide » : rien d'enregistré (première
 *  partie) ; « connu » : un état que ce code sait relire sans rien perdre ; « inconnu » : une
 *  version plus récente, ou une dictée d'une forme inattendue. Dans ce dernier cas, le jeu tourne
 *  mais n'enregistre rien, pour ne jamais écraser une vraie partie. */
export function natureDeLEtat(brut: unknown): 'vide' | 'connu' | 'inconnu' {
  if (brut === undefined || brut === null) return 'vide';
  if (typeof brut !== 'object') return 'inconnu';
  const o = brut as { version?: unknown; dictee?: unknown };
  if (o.version !== undefined && !(Number.isInteger(o.version) && (o.version as number) >= 1 && (o.version as number) <= VERSION_ETAT)) return 'inconnu';
  if (o.dictee !== undefined) {
    const d = o.dictee as { version?: unknown; mots?: unknown } | null;
    if (typeof d !== 'object' || d === null || d.version !== 1 || !Array.isArray(d.mots)) return 'inconnu';
  }
  return 'connu';
}

/** Relit un état brut (versions 1 à 17) ; un état illisible repart de zéro plutôt que de bloquer le jeu. */
export function lireEtat(brut: unknown): EtatVille {
  const neuf = etatNeuf();
  if (typeof brut !== 'object' || brut === null) return neuf;
  const o = brut as Partial<EtatVille>;
  const p = o.position;
  const nombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const pom = o.pommier;
  const v = o.ventes;
  const d = o.demandes;
  const textes = (x: unknown): string[] => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
  const parcelles = Array.isArray(o.parcelles) ? o.parcelles : [];
  const riv = o.riviere;
  const po = o.poste;
  const pj = o.projets;
  const entier = (x: unknown): number => (Number.isInteger(x) && (x as number) >= 0 ? (x as number) : 0);
  return {
    version: 17,
    // Avant la version 9, pas de prénom : il est demandé à l'arrivée.
    prenom: typeof o.prenom === 'string' ? nettoyerPrenom(o.prenom) : '',
    position: p && nombre(p.x) && nombre(p.z) && nombre(p.cap) ? { x: p.x, z: p.z, cap: p.cap } : neuf.position,
    lus: Array.isArray(o.lus) ? o.lus.filter((x): x is string => typeof x === 'string') : [],
    // L'état de la dictée n'est écrit que par le jeu lui-même : on le reprend s'il a la bonne forme.
    dictee:
      typeof o.dictee === 'object' && o.dictee !== null && (o.dictee as Partial<EtatDictee>).version === 1 && Array.isArray((o.dictee as Partial<EtatDictee>).mots)
        ? { ...dicteeNeuve(), ...o.dictee }
        : dicteeNeuve(),
    // La version 1 n'avait ni argent, ni panier, ni pommier : ils partent de zéro.
    porteMonnaie: compteur(o.porteMonnaie),
    panier: compteur(o.panier),
    pommier:
      pom && Number.isInteger(pom.restantes) && pom.restantes >= 0 && (pom.repousse === null || typeof pom.repousse === 'string')
        ? { restantes: Math.min(pom.restantes, POMMES_PAR_ARBRE), repousse: pom.repousse }
        : neuf.pommier,
    ventes: v && typeof v.jour === 'string' && Number.isInteger(v.nombre) ? { jour: v.jour, nombre: v.nombre } : neuf.ventes,
    // Les versions 1 et 2 n'avaient ni demandes, ni lot, ni meubles.
    demandes:
      d && typeof d.jour === 'string'
        ? {
            jour: d.jour,
            ids: textes(d.ids),
            acceptees: textes(d.acceptees),
            faites: textes(d.faites),
            historique: Object.fromEntries(Object.entries(typeof d.historique === 'object' && d.historique ? d.historique : {}).filter((x): x is [string, string] => typeof x[1] === 'string')),
            etapes: compteur(d.etapes),
          }
        : demandesNeuves(),
    lotChoisi: typeof o.lotChoisi === 'string' ? o.lotChoisi : '',
    meubles: textes(o.meubles),
    // Avant la version 14, pas de vitrine des lots.
    vitrine: typeof o.vitrine === 'string' ? o.vitrine : '',
    ourson: lireOurson(o.ourson),
    // Avant la version 4, pas de potager : toutes les parcelles sont libres.
    parcelles: Array.from({ length: PARCELLES }, (_, i) => {
      const x = parcelles[i] as Partial<Parcelle> | undefined;
      return x && (typeof x.graine === 'string' || x.graine === null) ? { graine: x.graine, arrosages: textes(x.arrosages) } : parcelleLibre();
    }),
    // Avant la version 5, ni pêche ni cueillette.
    riviere:
      riv && typeof riv.peche === 'string' && riv.cueillis && typeof riv.cueillis.jour === 'string'
        ? { peche: riv.peche, cueillis: { jour: riv.cueillis.jour, buissons: Array.isArray(riv.cueillis.buissons) ? riv.cueillis.buissons.filter((x): x is number => Number.isInteger(x)) : [] } }
        : riviereNeuve(),
    // Avant la version 6, pas de poste.
    poste: po && typeof po.tri === 'string' ? { tri: po.tri, aLivrer: textes(po.aLivrer), paye: typeof po.paye === 'string' ? po.paye : '' } : posteNeuve(),
    // Avant la version 7, pas de grand projet : la boulangerie commence.
    projets:
      pj && (typeof pj.enCours === 'string' || pj.enCours === null)
        ? { enCours: pj.enCours, donnes: compteur(pj.donnes), euros: entier(pj.euros), aides: entier(pj.aides), termine: typeof pj.termine === 'string' ? pj.termine : '', construits: textes(pj.construits) }
        : projetsNeufs(PREMIER_PROJET),
    // Avant la version 8, pas d'attraction en construction : la première commence.
    attraction: lireAttraction(o.attraction, PREMIERE_ATTRACTION),
    // Avant la version 10, pas de Gazette : la première se lit au prochain lancement.
    gazette: lireGazette(o.gazette),
    // Avant la version 11, rien par terre.
    sol: Array.isArray(o.sol)
      ? o.sol.filter((x): x is ObjetAuSol => typeof x?.id === 'string' && typeof x.produit === 'string' && Number.isInteger(x.nombre) && x.nombre > 0 && typeof x.x === 'number' && typeof x.z === 'number' && typeof x.jour === 'string')
      : [],
    sacJour: typeof o.sacJour === 'string' ? o.sacJour : '',
    // Avant la version 12, pas de grande aventure ni de propositions du rêve.
    grandeQuete: lireEtatGrandeQuete(o.grandeQuete),
    quetesRecues: Array.isArray(o.quetesRecues) ? o.quetesRecues.slice(0, 60) : [],
    demandesRecues: Array.isArray(o.demandesRecues) ? o.demandesRecues.slice(0, 200) : [],
    // Avant la version 17, pas de nouvelles du rêve. Les plus récentes restent.
    nouvellesRecues: Array.isArray(o.nouvellesRecues) ? o.nouvellesRecues.slice(-200) : [],
    sujet: typeof o.sujet?.texte === 'string' && typeof o.sujet.date === 'string' ? { texte: o.sujet.texte.slice(0, 300), date: o.sujet.date } : { texte: '', date: '' },
    // Avant la version 13, pas de verger : tous les emplacements sont libres.
    verger: lireVerger(o.verger, verger.emplacements),
    // Avant la version 15, pas de sapin sur la place.
    sapin: lireSapin(o.sapin),
    // Avant la version 16, pas de lettre de Rose ni de tortue.
    tortue: lireTortue(o.tortue),
  };
}

const BASE = memoire('jeu-edu-ville');

// Une seule connexion à la base, gardée ouverte ; oubliée si elle se ferme ou si l'ouverture
// échoue, pour réessayer au prochain appel.
let connexion: Promise<IDBDatabase> | null = null;
function ouvrir(): Promise<IDBDatabase> {
  connexion ??= new Promise<IDBDatabase>((ok, ko) => {
    const d = indexedDB.open(BASE, 1);
    d.onupgradeneeded = () => d.result.createObjectStore('donnees');
    d.onsuccess = () => {
      const db = d.result;
      db.onclose = () => (connexion = null);
      db.onversionchange = () => {
        db.close();
        connexion = null;
      };
      ok(db);
    };
    d.onerror = () => ko(d.error);
    d.onblocked = () => ko(new Error('Base de la ville bloquée'));
  }).catch((e: unknown) => {
    connexion = null;
    throw e;
  });
  return connexion;
}

/** Vrai si la sauvegarde n'a pas pu être lue (ou vient d'une version plus récente) : le jeu tourne
 *  sur une ville neuve, mais n'enregistre plus rien jusqu'au prochain lancement. */
let lectureSeule = false;
export const sauvegardeEnLectureSeule = (): boolean => lectureSeule;

export async function chargerEtat(): Promise<EtatVille> {
  try {
    const db = await ouvrir();
    const brut = await new Promise<unknown>((ok, ko) => {
      const t = db.transaction('donnees');
      const r = t.objectStore('donnees').get('etat');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
      t.onabort = () => ko(t.error ?? new Error('Lecture annulée'));
    });
    if (natureDeLEtat(brut) === 'inconnu') lectureSeule = true;
    return lireEtat(brut);
  } catch (e) {
    // Une erreur de lecture n'est pas « pas de partie » : on ne doit surtout pas écrire par-dessus.
    console.error('Lecture de la ville impossible', e);
    lectureSeule = true;
    return etatNeuf();
  }
}

/** Remplace l'état de la ville par celui d'une copie de secours (le jeu redémarre ensuite). Refuse
 *  un état que ce code ne sait pas relire. Après l'écriture, plus rien n'est enregistré jusqu'au
 *  redémarrage : la ville encore ouverte ne doit pas écraser ce qui vient d'être importé. */
export async function remplacerEtat(brut: unknown): Promise<void> {
  if (natureDeLEtat(brut) !== 'connu') throw new Error('La ville de ce fichier vient d’une version plus récente du jeu : mets d’abord le jeu à jour.');
  const db = await ouvrir();
  await new Promise<void>((ok, ko) => {
    const t = db.transaction('donnees', 'readwrite');
    t.objectStore('donnees').put(lireEtat(brut), 'etat');
    t.oncomplete = () => ok();
    t.onerror = () => ko(t.error);
    t.onabort = () => ko(t.error ?? new Error('Remplacement annulé'));
  });
  lectureSeule = true;
}

export async function sauverEtat(e: EtatVille): Promise<void> {
  if (lectureSeule) return;
  const db = await ouvrir();
  await new Promise<void>((ok, ko) => {
    const t = db.transaction('donnees', 'readwrite');
    t.objectStore('donnees').put(structuredClone(e), 'etat');
    t.oncomplete = () => ok();
    t.onerror = () => ko(t.error);
    t.onabort = () => ko(t.error ?? new Error('Sauvegarde annulée'));
  });
}
