// Les ateliers des stands (monnaie, mesures, fractions, nombres, formes, phrases) : les
// questions, sans affichage (testées dans stands-essai.test.ts). Une question est un nombre à
// taper, un choix à toucher, une somme à donner en pièces, ou une figure à colorier. Chaque
// atelier a plusieurs sortes de questions ; chaque question dit quelle compétence elle travaille
// (« mesures.convertir.m-cm »), pour les statistiques et pour le rêve, qui peut demander
// d'insister sur une compétence le lendemain.

import T from '../../content/fete/essais.json';
import { melanger as melangerListe } from '../memoire/moteur.ts';
import { remplir } from '../ui/texte.ts';

export type Hasard = () => number;

/** Ce qu'on dessine à côté de la question. */
export type Visuel =
  | { sorte: 'parts'; forme: 'disque' | 'barre'; n: number; colorees: number; theme?: 'pizza' | 'chocolat' }
  | { sorte: 'deux'; forme: 'disque' | 'barre'; a: { n: number; k: number }; b: { n: number; k: number } }
  | { sorte: 'collection'; n: number }
  | { sorte: 'figure'; figure: Figure | AutreFigure; tourne: number }
  | { sorte: 'segment'; droite: boolean; points: string[] }
  | { sorte: 'silhouette'; marque?: string }
  | { sorte: 'carte'; marque?: string; zone?: number }
  | { sorte: 'bras'; flexion: boolean }
  | { sorte: 'regle'; mm: number }
  /** Une soustraction posée en colonnes (centaines, dizaines, unités). */
  | { sorte: 'pose'; a: number; b: number }
  /** Un angle (en degrés), un peu tourné parfois ; sommet : son sommet marqué d'un point. */
  | { sorte: 'angle'; degres: number; tourne: number; sommet?: boolean };
/** Des figures qui ne sont pas des polygones (lignes courbes). */
export type AutreFigure = 'coeur' | 'arche';

/** Le tableau de conversion à montrer dans le brouillon : la grandeur (ses colonnes), et les
 *  unités de la question, mises en couleur. */
export interface Tableau {
  grandeur: 'longueur' | 'masse';
  unites: string[];
}
/** Les colonnes du tableau de conversion, de la plus grande unité à la plus petite. */
export const COLONNES: Record<Tableau['grandeur'], readonly string[]> = {
  longueur: ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'],
  masse: ['kg', 'hg', 'dag', 'g'],
};

/** Ce que fabrique chaque sorte de question (sans la compétence). */
export type QuestionBrute =
  | { type: 'nombre'; enonce: string; reponse: number; unite?: string; aide: string; visuel?: Visuel; tableau?: Tableau }
  /** dit : ce que lit la voix, si ce n'est pas l'énoncé (« la mai…on » : le mot entier, pour l'entendre). */
  | { type: 'choix'; enonce: string; dit?: string; choix: string[]; reponse: string; aide: string; visuel?: Visuel; tableau?: Tableau }
  | { type: 'argent'; enonce: string; montant: number; pieces: number[]; aide: string }
  | { type: 'colorier'; enonce: string; forme: 'disque' | 'barre'; n: number; k: number; aide: string }
  | { type: 'toucher'; enonce: string; cibles: string[]; aide: string; visuel: Visuel };

/** Une question, la compétence qu'elle travaille (« mesures.convertir.m-cm »), et son palier. */
export type Question = QuestionBrute & { competence: string; palier: number };
/** Le niveau d'une partie : le même pour toutes les questions, ou un par question (rang à partir de 0). */
export type NiveauPartie = number | ((rang: number) => number);

/** Ce que l'enfant a répondu, selon la sorte de question. */
export type ReponseDonnee =
  | { type: 'nombre'; saisie: string }
  | { type: 'choix'; choix: string }
  | { type: 'argent'; pieces: readonly number[] }
  | { type: 'colorier'; colorees: number }
  | { type: 'toucher'; id: string };

/** La correction d'une réponse : la règle de chaque sorte de question, à un seul endroit. */
export function estJuste(q: QuestionBrute, r: ReponseDonnee): boolean {
  if (q.type === 'nombre' && r.type === 'nombre') return r.saisie.trim() !== '' && Number(r.saisie) === q.reponse;
  if (q.type === 'choix' && r.type === 'choix') return r.choix === q.reponse;
  if (q.type === 'argent' && r.type === 'argent') return r.pieces.reduce((a, b) => a + b, 0) === q.montant;
  if (q.type === 'colorier' && r.type === 'colorier') return r.colorees === q.k;
  if (q.type === 'toucher' && r.type === 'toucher') return q.cibles.includes(r.id);
  return false;
}

/** Une sorte de question. rang : sa place dans la partie (à partir de 0), pour monter doucement ;
 *  niveau : celui de l'atelier (1 à NIVEAU_ATELIER_MAX, tout dans le programme de CE2) ;
 *  detail : la précision de la compétence (« m-cm »). */
type Sorte = (hasard: Hasard, rang: number, niveau: number) => QuestionBrute & { detail?: string };

/** Les niveaux d'un atelier : 1 (début de CE2), 2 (le milieu, le niveau de départ), 3 (fin de CE2).
 *  Jamais au-delà : on reste dans le programme de CE2. */
export const NIVEAU_ATELIER_MAX = 3;
export const NIVEAU_ATELIER_DEPART = 2;
// Le palier se règle question par question : voir src/memoire/maitrise.ts.

export interface StandEssai {
  id: string;
  titre: string;
  consigne: string;
  /** Le brouillon est ouvert (stands de calcul). */
  brouillon: boolean;
  /** Les sortes de questions de l'atelier. */
  sortes: Record<string, Sorte>;
  /** Le mélange habituel d'une partie (répété si la partie est plus longue). */
  melange: readonly string[];
  /** n questions (6 par défaut) ; focus : les compétences sur lesquelles insister ; niveau : de 1
   *  à NIVEAU_ATELIER_MAX (2 par défaut). */
  questions(hasard: Hasard, n?: number, focus?: readonly string[], niveau?: NiveauPartie): Question[];
}

export const QUESTIONS = 6;

export { remplir };
export const entier = (hasard: Hasard, min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
export const parmi = <X>(hasard: Hasard, l: readonly X[]): X => l[Math.floor(hasard() * l.length)]!;
/** Le mélange du moteur, avec le hasard en premier comme les autres outils des ateliers. */
export const melanger = <X>(hasard: Hasard, l: readonly X[]): X[] => melangerListe(l, hasard);
/** Un nombre écrit avec l'espace des milliers : 3 205. */
export const ecrire = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Une compétence et un focus se rejoignent-ils ? « mesures » vise « mesures.convertir.m-cm »,
 *  et « mesures.convertir.m-cm » vise la sorte « mesures.convertir ». */
export function seRejoignent(a: string, b: string): boolean {
  return a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);
}

/** Le plan d'une partie : le mélange habituel ; s'il y a un focus sur cet atelier, une question
 *  sur deux porte sur les sortes visées. */
export function planDePartie(id: string, sortes: readonly string[], melange: readonly string[], hasard: Hasard, n: number, focus: readonly string[]): string[] {
  // Un mélange plus long que la partie : on part d'un endroit au hasard, pour que toutes les sortes
  // reviennent un jour ou l'autre (avant, les dernières ne revenaient que si on les visait).
  const debut = melange.length > n ? Math.floor(hasard() * melange.length) : 0;
  const plan = Array.from({ length: n }, (_, i) => melange[(debut + i) % melange.length]!);
  const visees = sortes.filter((s) => focus.some((f) => seRejoignent(`${id}.${s}`, f)));
  if (visees.length) for (let i = 1, k = 0; i < n; i += 2, k++) plan[i] = visees[k % visees.length]!;
  return melanger(hasard, plan);
}

/** Une question d'une sorte donnée (une notion des devoirs : « angle » pour « formes.angle »). */
export function questionDeSorte(a: StandEssai, sorte: string, hasard: Hasard, rang: number, palier: number): Question {
  const { detail, ...q } = a.sortes[sorte]!(hasard, rang, palier);
  return { ...q, competence: [a.id, sorte, ...(detail ? [detail] : [])].join('.'), palier } as Question;
}

/** Deux questions pareilles ont la même clé. */
const cle = (q: Question): string => JSON.stringify([q.enonce, 'visuel' in q ? q.visuel : null]);

/** Après une erreur : une autre question de la même notion, au même palier, pas encore posée dans la
 *  partie (tant qu'il en reste). */
export function autreQuestion(a: StandEssai, ratee: Question, hasard: Hasard, posees: readonly Question[]): Question {
  const vues = new Set(posees.map(cle));
  const sorte = ratee.competence.split('.')[1]!;
  let q = questionDeSorte(a, sorte, hasard, 1, ratee.palier);
  for (let i = 0; i < 40 && vues.has(cle(q)); i++) q = questionDeSorte(a, sorte, hasard, 1, ratee.palier);
  return q;
}

/** Les questions d'un plan (une sorte par question), sans poser deux fois la même tant qu'il en
 *  reste d'autres. */
export function questionsDuPlan(a: StandEssai, plan: readonly string[], hasard: Hasard, palier: (rang: number) => number): Question[] {
  const vues = new Set<string>();
  return plan.map((sorte, rang) => {
    let q = questionDeSorte(a, sorte, hasard, rang, palier(rang));
    for (let i = 0; i < 20 && vues.has(cle(q)); i++) q = questionDeSorte(a, sorte, hasard, rang, palier(rang));
    vues.add(cle(q));
    return q;
  });
}

function atelier(a: Omit<StandEssai, 'questions'>): StandEssai {
  return {
    ...a,
    questions(hasard, n = QUESTIONS, focus = [], niveau = NIVEAU_ATELIER_DEPART) {
      return planDePartie(a.id, Object.keys(a.sortes), a.melange, hasard, n, focus).map((s, rang) => {
        const palier = typeof niveau === 'function' ? niveau(rang) : niveau;
        const { detail, ...q } = a.sortes[s]!(hasard, rang, palier);
        return { ...q, competence: [a.id, s, ...(detail ? [detail] : [])].join('.'), palier } as Question;
      });
    },
  };
}

// --- La monnaie --------------------------------------------------------------------------------

/** Pièces et billets du stand (en centimes) : les centimes ronds arrivent ici. */
export const PIECES_STAND = [1000, 500, 200, 100, 50, 20, 10] as const;

export function euros(c: number): string {
  const e = Math.floor(c / 100);
  const r = c % 100;
  if (!r) return `${e} €`;
  if (!e) return `${r} c`;
  return `${e},${String(r).padStart(2, '0')} €`;
}

/** Le montant en pièces, le moins de pièces possible. */
export function enPieces(montant: number, valeurs: readonly number[] = PIECES_STAND): number[] {
  const r: number[] = [];
  let reste = montant;
  for (const v of valeurs) while (reste >= v) (r.push(v), (reste -= v));
  return r;
}

export const monnaie: StandEssai = atelier({
  id: 'monnaie',
  titre: T.monnaie.titre,
  consigne: T.monnaie.consigne,
  brouillon: true,
  melange: ['rendre', 'payer'],
  sortes: {
    // Rendre la monnaie sur un billet de 10 €, puis de 20 € plus loin dans la partie (niveau 1 :
    // toujours 10 € ; niveau 3 : 20 € ou 50 €).
    rendre(hasard, rang, niveau) {
      const objet = parmi(hasard, T.monnaie.objets);
      const billet = niveau <= 1 ? 10 : niveau >= 3 ? parmi(hasard, [20, 50]) : rang < 3 ? 10 : 20;
      const prix = entier(hasard, billet === 10 ? 2 : billet === 20 ? 11 : 21, billet - 1);
      const v = { objet, prix, billet, rendu: billet - prix };
      return { type: 'nombre', enonce: remplir(T.monnaie.rendre, v), reponse: billet - prix, unite: '€', aide: remplir(T.monnaie.aideRendre, v), detail: `billet-${billet}` };
    },
    // Des euros et des dizaines de centimes : 3,50 €, 6,20 €… (niveau 1 : des euros ronds ;
    // niveau 3 : jusqu'à 19,90 €).
    payer(hasard, _rang, niveau) {
      const objet = parmi(hasard, T.monnaie.objets);
      const montant = niveau <= 1 ? entier(hasard, 2, 9) * 100 : entier(hasard, 1, niveau >= 3 ? 19 : 9) * 100 + entier(hasard, 1, 9) * 10;
      return {
        type: 'argent',
        enonce: remplir(T.monnaie.donner, { objet, prix: euros(montant) }),
        montant,
        pieces: [...PIECES_STAND],
        aide: remplir(T.monnaie.aideDonner, { pieces: enPieces(montant).map(euros).join(' + ') }),
      };
    },
  },
});

// --- Les mesures -------------------------------------------------------------------------------

interface Conversion {
  de: string;
  vers: string;
  grandeur: Tableau['grandeur'];
  reponse: number;
  /** Ce qui est converti, pour les statistiques : « m-cm », « km-m »… */
  sorte: string;
}

/** Les conversions des leçons (mm, cm, dm, m, km), et les kilos en grammes. Niveau 1 : une seule
 *  unité, les plus simples ; niveau 2 : toutes ; niveau 3 : les mesures mixtes, et les conversions
 *  dans l'autre sens ou entre unités éloignées (g → kg, m → mm). */
export function conversion(hasard: Hasard, niveau = NIVEAU_ATELIER_DEPART): Conversion {
  const cas = niveau <= 1 ? parmi(hasard, [0, 2, 5, 6, 8]) : niveau >= 3 ? parmi(hasard, [1, 3, 4, 7, 9, 10, 11]) : entier(hasard, 0, 8);
  switch (cas) {
    case 9: {
      const kg = entier(hasard, 2, 9);
      return { de: `${kg * 1000} g`, vers: 'kg', grandeur: 'masse', reponse: kg, sorte: 'g-kg' };
    }
    case 10: {
      const m = entier(hasard, 1, 5);
      return { de: `${m} m`, vers: 'mm', grandeur: 'longueur', reponse: m * 1000, sorte: 'm-mm' };
    }
    case 11: {
      // 2 kg 300 g = 2 300 g.
      const kg = entier(hasard, 1, 4);
      const g = entier(hasard, 1, 9) * 100;
      return { de: `${kg} kg ${g} g`, vers: 'g', grandeur: 'masse', reponse: kg * 1000 + g, sorte: 'kgg-g' };
    }
    case 0: {
      const m = entier(hasard, 1, 9);
      return { de: `${m} m`, vers: 'cm', grandeur: 'longueur', reponse: m * 100, sorte: 'm-cm' };
    }
    case 1: {
      // 136 cm = 1 m 36 cm : la mesure mixte, en centimètres.
      const m = entier(hasard, 1, 5);
      const cm = entier(hasard, 1, 99);
      return { de: `${m} m ${cm} cm`, vers: 'cm', grandeur: 'longueur', reponse: m * 100 + cm, sorte: 'mcm-cm' };
    }
    case 2: {
      const m = entier(hasard, 2, 9);
      return { de: `${m * 100} cm`, vers: 'm', grandeur: 'longueur', reponse: m, sorte: 'cm-m' };
    }
    case 3: {
      const km = entier(hasard, 1, 5);
      return { de: `${km} km`, vers: 'm', grandeur: 'longueur', reponse: km * 1000, sorte: 'km-m' };
    }
    case 4: {
      // 1 km 500 m = 1 500 m.
      const km = entier(hasard, 1, 4);
      const m = entier(hasard, 1, 9) * 50;
      return { de: `${km} km ${m} m`, vers: 'm', grandeur: 'longueur', reponse: km * 1000 + m, sorte: 'kmm-m' };
    }
    case 5: {
      const dm = entier(hasard, 1, 9);
      return { de: `${dm} dm`, vers: 'cm', grandeur: 'longueur', reponse: dm * 10, sorte: 'dm-cm' };
    }
    case 6: {
      const cm = entier(hasard, 1, 9);
      return { de: `${cm} cm`, vers: 'mm', grandeur: 'longueur', reponse: cm * 10, sorte: 'cm-mm' };
    }
    case 7: {
      const cm = entier(hasard, 2, 9);
      return { de: `${cm * 10} mm`, vers: 'cm', grandeur: 'longueur', reponse: cm, sorte: 'mm-cm' };
    }
    default: {
      const kg = entier(hasard, 1, 5);
      return { de: `${kg} kg`, vers: 'g', grandeur: 'masse', reponse: kg * 1000, sorte: 'kg-g' };
    }
  }
}

/** Les pas pour parcourir 1 m (la leçon : 20 cm). */
export const PAS = [20, 25, 50] as const;

export const mesures: StandEssai = atelier({
  id: 'mesures',
  titre: T.mesures.titre,
  consigne: T.mesures.consigne,
  brouillon: true,
  // Une fois par partie, le problème des pas.
  melange: ['convertir', 'unite', 'regle', 'convertir', 'pas', 'regle'],
  sortes: {
    convertir(hasard, _rang, niveau) {
      const c = conversion(hasard, niveau);
      return {
        type: 'nombre',
        enonce: remplir(T.mesures.convertir, { ...c, de: c.de.replace(/\d+/g, (x) => ecrire(Number(x))) }),
        reponse: c.reponse,
        unite: c.vers,
        aide: remplir(T.mesures.aideConvertir, { ...c, reponse: ecrire(c.reponse) }),
        tableau: { grandeur: c.grandeur, unites: [...new Set([...(c.de.match(/[a-z]+/g) ?? []), c.vers])] },
        detail: c.sorte,
      };
    },
    unite(hasard) {
      const p = parmi(hasard, T.mesures.phrases);
      const choix = p.sorte === 'longueur' ? ['mm', 'cm', 'dm', 'm', 'km'] : ['g', 'kg'];
      const grandeur = p.sorte === 'longueur' ? 'longueur' : 'masse';
      return { type: 'choix', enonce: remplir(T.mesures.unite, p), choix, reponse: p.reponse, aide: remplir(T.mesures.aideUnite, p), tableau: { grandeur, unites: [] }, detail: p.sorte };
    },
    // Leçon M61 : lire la longueur d'un segment sur la règle (le zéro sous A). Palier 1 : des
    // centimètres entiers, jusqu'à 8 ; palier 2 : jusqu'à 13 ; palier 3 : des centimètres et des
    // millimètres (« 8 cm 7 mm »), à choisir parmi trois.
    regle(hasard, _rang, niveau) {
      if (niveau >= 3) {
        const cm = entier(hasard, 2, 12);
        const mm = entier(hasard, 1, 9);
        const lire = (c: number, m: number): string => (m ? `${c} cm ${m} mm` : `${c} cm`);
        const reponse = lire(cm, mm);
        const choix = melanger(hasard, [reponse, lire(cm, 0), lire(cm + 1, mm)]);
        return { type: 'choix', enonce: T.mesures.regleMm, choix, reponse, aide: remplir(T.mesures.aideRegle, { reponse }), visuel: { sorte: 'regle', mm: cm * 10 + mm }, detail: 'cm-mm' };
      }
      const cm = entier(hasard, 2, niveau <= 1 ? 8 : 13);
      return { type: 'nombre', enonce: T.mesures.regle, reponse: cm, unite: 'cm', aide: remplir(T.mesures.aideRegle, { reponse: `${cm} cm` }), visuel: { sorte: 'regle', mm: cm * 10 }, detail: 'cm' };
    },
    pas(hasard) {
      const pas = parmi(hasard, PAS);
      const reponse = 100 / pas;
      const v = { pas, reponse, addition: Array.from({ length: reponse }, () => pas).join(' + ') };
      return { type: 'nombre', enonce: remplir(T.mesures.pas, v), reponse, aide: remplir(T.mesures.aidePas, v), tableau: { grandeur: 'longueur', unites: ['m', 'cm'] } };
    },
  },
});

// --- Les fractions -----------------------------------------------------------------------------

const NOMS = T.fractions.noms as Record<string, string[]>;
export const PARTS = [2, 3, 4, 5, 6, 8, 10];

/** « un quart », « trois quarts » ; « 1/2 » : « un demi ». */
export function nomFraction(k: number, n: number): string {
  const [un, pluriel] = NOMS[String(n)] ?? ['', ''];
  return k === 1 ? un : `${lettres(k)} ${pluriel}`;
}
export const fraction = (k: number, n: number): string => `${k}/${n}`;

/** Une fraction de la partie : simple au début (demis, tiers, quarts) ; niveau 1 : toujours ;
 *  niveau 3 : toutes les parts dès le début. */
function tirerFraction(hasard: Hasard, rang: number, niveau = NIVEAU_ATELIER_DEPART): { k: number; n: number; forme: 'disque' | 'barre'; v: { k: number; n: number; nom: string; fraction: string } } {
  const simple = niveau <= 1 || (niveau === 2 && rang < 2);
  const n = simple ? parmi(hasard, [2, 3, 4]) : parmi(hasard, PARTS);
  const k = entier(hasard, 1, n - 1);
  const forme = hasard() < 0.5 ? 'disque' : 'barre';
  return { k, n, forme, v: { k, n, nom: nomFraction(k, n), fraction: fraction(k, n) } };
}

export const fractions: StandEssai = atelier({
  id: 'fractions',
  titre: T.fractions.titre,
  consigne: T.fractions.consigne,
  brouillon: false,
  melange: ['nommer', 'manger', 'colorier', 'collection', 'comparer', 'manger'],
  sortes: {
    // Le numérateur et le dénominateur (leçon M11).
    vocabulaire(hasard, rang, niveau) {
      const { k, n, forme, v } = tirerFraction(hasard, rang, niveau);
      const numerateur = hasard() < 0.5;
      return {
        type: 'nombre',
        enonce: remplir(numerateur ? T.fractions.numerateur : T.fractions.denominateur, v),
        reponse: numerateur ? k : n,
        aide: remplir(T.fractions.aideVocabulaire, v),
        visuel: { sorte: 'parts', forme, n, colorees: k },
        detail: numerateur ? 'numerateur' : 'denominateur',
      };
    },
    // 3/5 se lit « trois cinquièmes ».
    lire(hasard, rang, niveau) {
      const { k, n, v } = tirerFraction(hasard, rang, niveau);
      const autre = n === 2 ? 3 : 2;
      const choix = new Set([nomFraction(k, n), nomFraction(Math.min(k, autre - 1) || 1, autre), `${lettres(k)} ${lettres(n)}`]);
      for (let d = 1; choix.size < 3; d++) choix.add(nomFraction(1, PARTS[(PARTS.indexOf(n) + d) % PARTS.length]!));
      return { type: 'choix', enonce: remplir(T.fractions.lire, v), choix: melanger(hasard, [...choix]), reponse: nomFraction(k, n), aide: remplir(T.fractions.aideLire, v) };
    },
    // Les fractions égales (leçon M12) : 1/3 = ?/6. Niveau 1 : × 2 ; niveau 3 : jusqu'à × 5, et
    // dans l'autre sens (3/6 = ?/2).
    egales(hasard, _rang, niveau) {
      const n = parmi(hasard, [2, 3, 4, 5]);
      const k = entier(hasard, 1, n - 1);
      const fois = niveau <= 1 ? 2 : parmi(hasard, niveau >= 3 ? [2, 3, 4, 5] : [2, 3]);
      const reduire = niveau >= 3 && hasard() < 0.4;
      const [a, b, c, reponse] = reduire ? [k * fois, n * fois, n, k] : [k, n, n * fois, k * fois];
      const v = { a, b, c, reponse, fois };
      return {
        type: 'nombre',
        enonce: remplir(T.fractions.egales, v),
        reponse,
        aide: remplir(reduire ? T.fractions.aideEgalesReduire : T.fractions.aideEgales, v),
        visuel: { sorte: 'parts', forme: 'barre', n: b, colorees: a },
        detail: reduire ? 'simplifier' : `fois-${fois}`,
      };
    },
    colorier(hasard, rang, niveau) {
      const { k, n, forme, v } = tirerFraction(hasard, rang, niveau);
      return { type: 'colorier', enonce: remplir(T.fractions.colorier, v), forme, n, k, aide: remplir(T.fractions.aideColorier, v) };
    },
    nommer(hasard, rang, niveau) {
      const { k, n, forme, v } = tirerFraction(hasard, rang, niveau);
      return {
        type: 'choix',
        enonce: T.fractions.nommer,
        choix: choixDeFractions(hasard, k, n),
        reponse: fraction(k, n),
        aide: remplir(T.fractions.aideNommer, v),
        visuel: { sorte: 'parts', forme, n, colorees: k },
      };
    },
    // Une pizza ou une tablette de chocolat partagée : la part mangée, en image.
    manger(hasard, rang, niveau) {
      const { k, n, v } = tirerFraction(hasard, rang, niveau);
      const theme = hasard() < 0.5 ? 'pizza' : 'chocolat';
      const t = T.fractions[theme];
      const w = { ...v, parts: k > 1 ? t.parts : t.part };
      return {
        type: 'choix',
        enonce: remplir(t.enonce, w),
        choix: choixDeFractions(hasard, k, n),
        reponse: fraction(k, n),
        aide: remplir(T.fractions.aideManger, w),
        visuel: { sorte: 'parts', forme: theme === 'pizza' ? 'disque' : 'barre', n, colorees: k, theme },
        detail: theme,
      };
    },
    // Laquelle est la plus grande ? Deux parts de la même tarte, en image. Niveaux 1 et 2 : un
    // demi, un tiers, un quart… (plus on coupe, plus la part est petite) ; niveau 3 : aussi deux
    // fractions qui ont les mêmes parts (3/8 et 5/8).
    comparer(hasard, _rang, niveau) {
      // Deux tartes rondes : l'énoncé parle de tartes.
      const forme = 'disque';
      const memesParts = niveau >= 3 && hasard() < 0.5;
      let a: { n: number; k: number };
      let b: { n: number; k: number };
      if (memesParts) {
        const n = parmi(hasard, [4, 5, 6, 8, 10]);
        const [k1, k2] = melanger(hasard, Array.from({ length: n - 1 }, (_, i) => i + 1));
        a = { n, k: k1! };
        b = { n, k: k2! };
      } else {
        const [n1, n2] = melanger(hasard, niveau <= 1 ? [2, 3, 4] : PARTS);
        a = { n: n1!, k: 1 };
        b = { n: n2!, k: 1 };
      }
      const grand = a.k / a.n > b.k / b.n ? a : b;
      const petit = grand === a ? b : a;
      const v = { grande: fraction(grand.k, grand.n), petite: fraction(petit.k, petit.n), nomGrande: nomFraction(grand.k, grand.n), nomPetite: nomFraction(petit.k, petit.n) };
      return {
        type: 'choix',
        enonce: T.fractions.comparer,
        choix: [fraction(a.k, a.n), fraction(b.k, b.n)],
        reponse: v.grande,
        aide: remplir(memesParts ? T.fractions.aideComparerMemes : T.fractions.aideComparer, v),
        visuel: { sorte: 'deux', forme, a, b },
        detail: memesParts ? 'memes-parts' : 'unite',
      };
    },
    // La moitié, le tiers, le quart d'un paquet de bonbons, dessinés.
    collection(hasard, _rang, niveau) {
      const n = parmi(hasard, niveau <= 1 ? [2] : niveau === 2 ? [2, 3, 4] : [2, 3, 4, 5, 10]);
      const reponse = entier(hasard, 2, niveau <= 1 ? 6 : niveau === 2 ? 5 : 4);
      const total = n * reponse;
      const v = { total, n, reponse, fraction: fraction(1, n), nom: (T.fractions.partDe as Record<string, string>)[String(n)] ?? fraction(1, n), Nom: '' };
      v.Nom = v.nom.charAt(0).toUpperCase() + v.nom.slice(1);
      return {
        type: 'nombre',
        enonce: remplir(T.fractions.collection, v),
        reponse,
        aide: remplir(T.fractions.aideCollection, v),
        visuel: { sorte: 'collection', n: total },
        detail: `1-${n}`,
      };
    },
  },
});

/** Quatre fractions à choisir, dont la bonne : les pièges sont l'inverse, les parts qui restent,
 *  une part de plus. */
function choixDeFractions(hasard: Hasard, k: number, n: number): string[] {
  const pieges = new Set([fraction(k, n)]);
  for (const f of [fraction(n - k, n), k + 1 < n ? fraction(k + 1, n) : fraction(k, n + 1), fraction(k, n === 10 ? 8 : n + 1), fraction(1, k + 1)]) {
    if (pieges.size < 4) pieges.add(f);
  }
  // Toujours 4 choix : des fractions voisines si les pièges se ressemblent.
  for (let d = 1; pieges.size < 4; d++) pieges.add(fraction(Math.max(1, (k + d) % n || 1), n + d));
  return melanger(hasard, [...pieges]);
}

// --- Les grands nombres ------------------------------------------------------------------------

const UNITES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const DIZAINES = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];

/** De 0 à 99, en lettres (orthographe traditionnelle : traits d'union sous cent). */
function moinsDeCent(n: number): string {
  if (n <= 16) return UNITES[n]!;
  const d = Math.floor(n / 10);
  const u = n % 10;
  if (d === 7 || d === 9) return `${DIZAINES[d]}${d === 7 && u === 1 ? ' et ' : '-'}${moinsDeCent(10 + u)}`;
  if (u === 0) return d === 8 ? 'quatre-vingts' : DIZAINES[d]!;
  if (u === 1 && d !== 8) return `${DIZAINES[d]} et un`;
  return `${DIZAINES[d]}-${UNITES[u]}`;
}

/** Un nombre de 0 à 10 000 en lettres : « trois mille deux cent cinq ». */
export function lettres(n: number): string {
  if (n < 100) return moinsDeCent(n);
  if (n < 1000) {
    const c = Math.floor(n / 100);
    const r = n % 100;
    const cent = c === 1 ? 'cent' : `${UNITES[c]} cent${r === 0 ? 's' : ''}`;
    return r ? `${cent} ${moinsDeCent(r)}` : cent;
  }
  const m = Math.floor(n / 1000);
  const r = n % 1000;
  const mille = m === 1 ? 'mille' : `${moinsDeCent(m)} mille`;
  return r ? `${mille} ${lettres(r)}` : mille;
}

/** Un nombre à 4 chiffres, parfois avec des zéros (3 045, 7 600) : les pièges de CE2. Niveau 1 :
 *  3 chiffres ; niveau 3 : des zéros plus souvent. */
export function grandNombre(hasard: Hasard, niveau = NIVEAU_ATELIER_DEPART): number {
  if (niveau <= 1) return entier(hasard, 100, 999);
  const chiffres = [entier(hasard, 1, 9), entier(hasard, 0, 9), entier(hasard, 0, 9), entier(hasard, 0, 9)];
  if (hasard() < (niveau >= 3 ? 0.75 : 0.4)) chiffres[entier(hasard, 1, 3)] = 0;
  return Number(chiffres.join(''));
}

// La soustraction posée (fiches 26 et 28) : sans retenue, puis avec la méthode 2 de la classe
// (« j'ajoute 10 en haut et 1 en bas pour garder la même différence »), et la vérification par une
// addition.
const chiffres3 = (n: number): number[] => [n % 10, Math.floor(n / 10) % 10, Math.floor(n / 100) % 10];
const majuscule = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Les colonnes (0 : unités, 1 : dizaines) où a − b demande une retenue, avec la méthode 2. */
export function retenuesSoustraction(a: number, b: number): number[] {
  const haut = chiffres3(a);
  const bas = chiffres3(b);
  const r: number[] = [];
  for (let c = 0, ret = 0; c < 3; c++) {
    ret = haut[c]! < bas[c]! + ret ? 1 : 0;
    if (ret) r.push(c);
  }
  return r;
}

/** Palier 1 : sans retenue ; 2 : une retenue (parfois aucune) ; 3 : une ou deux retenues.
 *  Le premier nombre a 3 chiffres, le deuxième 2 ou 3. */
export function soustractionPosee(hasard: Hasard, niveau: number): [number, number] {
  const voulues = niveau <= 1 ? 0 : niveau === 2 ? (hasard() < 0.3 ? 0 : 1) : hasard() < 0.5 ? 1 : 2;
  for (;;) {
    const a = entier(hasard, 200, 999);
    const b = hasard() < 0.35 ? entier(hasard, 11, 99) : entier(hasard, 101, a - 10);
    if (a - b >= 10 && retenuesSoustraction(a, b).length === voulues) return [a, b];
  }
}

/** L'aide : colonne par colonne, des unités aux centaines, puis la vérification. */
export function aideSoustraction(a: number, b: number): string {
  const N = T.nombres;
  const haut = chiffres3(a);
  const bas = chiffres3(b);
  const etapes: string[] = [];
  for (let c = 0, ret = 0; c < 3; c++) {
    const enBas = bas[c]! + ret;
    const v = { Rang: majuscule(N.rangsPluriel[c]!), rang: N.rangsPluriel[c]!, haut: haut[c]!, bas: ret ? `(${bas[c]} + 1)` : enBas };
    if (haut[c]! < enBas) {
      etapes.push(remplir(N.etapeRetenue, { ...v, enBas, haut10: haut[c]! + 10, resultat: haut[c]! + 10 - enBas, suivant: N.rangsSingulier[c + 1]! }));
      ret = 1;
    } else {
      // Plus rien en bas ni en haut (le résultat a 2 chiffres) : pas d'étape des centaines.
      if (c === 2 && haut[c] === 0) break;
      etapes.push(remplir(N.etape, { ...v, resultat: haut[c]! - enBas }));
      ret = 0;
    }
  }
  etapes.push(remplir(N.finSoustraction, { a, b, reponse: a - b }));
  return etapes.join(' ');
}

export const nombres: StandEssai = atelier({
  id: 'nombres',
  titre: T.nombres.titre,
  consigne: T.nombres.consigne,
  brouillon: true,
  melange: ['enChiffres', 'enChiffres', 'decomposer', 'chiffreDes', 'chiffreDes', 'plusGrand', 'soustraction'],
  sortes: {
    soustraction(hasard, _rang, niveau) {
      const [a, b] = soustractionPosee(hasard, niveau);
      return { type: 'nombre', enonce: remplir(T.nombres.soustraction, { a, b }), reponse: a - b, aide: aideSoustraction(a, b), visuel: { sorte: 'pose', a, b }, detail: retenuesSoustraction(a, b).length ? 'avec' : 'sans' };
    },
    // Vérifier une soustraction : le résultat plus le nombre enlevé redonne le premier nombre.
    verifier(hasard, _rang, niveau) {
      // Pas de 642 − 321 = 321 : « 642 + 321 » serait deux fois parmi les choix.
      let [a, b] = soustractionPosee(hasard, niveau);
      while (a - b === b) [a, b] = soustractionPosee(hasard, niveau);
      const r = a - b;
      const bonne = `${r} + ${b}`;
      return { type: 'choix', enonce: remplir(T.nombres.verifier, { a, b, reponse: r }), choix: melanger(hasard, [bonne, `${a} + ${b}`, `${a} + ${r}`]), reponse: bonne, aide: remplir(T.nombres.aideVerifier, { bonne, a }) };
    },
    enChiffres(hasard, _rang, niveau) {
      const n = grandNombre(hasard, niveau);
      const v = { lettres: lettres(n), chiffres: ecrire(n) };
      return { type: 'nombre', enonce: remplir(T.nombres.enChiffres, v), reponse: n, aide: remplir(T.nombres.aideEnChiffres, v) };
    },
    decomposer(hasard, _rang, niveau) {
      const n = grandNombre(hasard, niveau);
      const parts = [1000, 100, 10, 1].map((p) => (Math.floor(n / p) % 10) * p).filter((p) => p > 0);
      const somme = melanger(hasard, parts).map(ecrire).join(' + ');
      return { type: 'nombre', enonce: remplir(T.nombres.decomposer, { somme }), reponse: n, aide: remplir(T.nombres.aideDecomposer, { somme, reponse: ecrire(n) }) };
    },
    chiffreDes(hasard, _rang, niveau) {
      const n = grandNombre(hasard, niveau);
      const r = entier(hasard, 0, n >= 1000 ? 3 : 2);
      const reponse = Math.floor(n / 10 ** r) % 10;
      const detail = [3, 2, 1, 0].map((p) => `${Math.floor(n / 10 ** p) % 10} ${T.nombres.rangs[p]}`).join(', ');
      const v = { nombre: ecrire(n), rang: T.nombres.rangs[r]!, reponse, detail };
      return { type: 'nombre', enonce: remplir(T.nombres.chiffreDes, v), reponse, aide: remplir(T.nombres.aideChiffreDes, v), detail: ['unites', 'dizaines', 'centaines', 'milliers'][r] };
    },
    // Le plus grand : les mêmes chiffres, dans un autre ordre.
    plusGrand(hasard, _rang, niveau) {
      const n = grandNombre(hasard, Math.max(2, niveau));
      const c = String(n).split('');
      const autres = new Set([n]);
      for (let essai = 0; autres.size < 4 && essai < 40; essai++) {
        const m = Number(melanger(hasard, c).join(''));
        if (m >= 1000) autres.add(m);
      }
      for (let d = 1; autres.size < 4; d++) autres.add(n - d * 10 >= 1000 ? n - d * 10 : n + d * 100);
      const plusGrand = Math.max(...autres);
      return { type: 'choix', enonce: T.nombres.plusGrand, choix: melanger(hasard, [...autres].map(ecrire)), reponse: ecrire(plusGrand), aide: remplir(T.nombres.aidePlusGrand, { reponse: ecrire(plusGrand) }) };
    },
  },
});

// --- Les formes --------------------------------------------------------------------------------

export type Figure = keyof typeof T.formes.figures;
export const FIGURES = Object.keys(T.formes.figures) as Figure[];
export const COTES: Record<Figure, number> = { carre: 4, rectangle: 4, losange: 4, triangle: 3, triangleRectangle: 3, cercle: 0, pentagone: 5, hexagone: 6 };
export const ANGLES_DROITS: Record<Figure, number> = { carre: 4, rectangle: 4, losange: 0, triangle: 0, triangleRectangle: 1, cercle: 0, pentagone: 0, hexagone: 0 };

const FIGURES_DE_BASE: Figure[] = ['carre', 'rectangle', 'triangle', 'cercle'];

function questionForme(hasard: Hasard, sorte: 'nom' | 'cotes' | 'anglesDroits', niveau = NIVEAU_ATELIER_DEPART): QuestionBrute & { detail: string } {
  const toutes = niveau <= 1 ? FIGURES_DE_BASE : FIGURES;
  const avecCotes = toutes.filter((f) => f !== 'cercle');
  const figure = parmi(hasard, sorte === 'nom' ? toutes : sorte === 'cotes' ? avecCotes : (['carre', 'rectangle', 'losange', 'triangle', 'triangleRectangle'] as Figure[]).filter((f) => toutes.includes(f)));
  const d = T.formes.figures[figure];
  // Un peu tournée, parfois : un carré reste un carré.
  const tournee = niveau <= 1 ? 0 : niveau >= 3 ? 0.7 : 0.3;
  const visuel: Visuel = { sorte: 'figure', figure, tourne: hasard() < tournee ? parmi(hasard, [15, 30, -20]) : 0 };
  const v = { nom: d.nom, article: d.article.charAt(0).toUpperCase() + d.article.slice(1), pourquoi: d.pourquoi };
  if (sorte === 'nom') {
    const choix = new Set([d.nom]);
    for (const f of melanger(hasard, toutes.length >= 4 ? toutes : FIGURES)) if (choix.size < 4) choix.add(T.formes.figures[f].nom);
    return { type: 'choix', enonce: T.formes.nom, choix: melanger(hasard, [...choix]), reponse: d.nom, aide: remplir(T.formes.aideNom, { ...v, article: d.article }), visuel, detail: figure };
  }
  const n = sorte === 'cotes' ? COTES[figure] : ANGLES_DROITS[figure];
  return { type: 'nombre', enonce: sorte === 'cotes' ? T.formes.cotes : T.formes.anglesDroits, reponse: n, aide: remplir(sorte === 'cotes' ? T.formes.aideCotes : T.formes.aideAnglesDroits, { ...v, n }), visuel, detail: figure };
}

/** Les figures qui ont des côtés de même longueur (le rectangle : les côtés d'en face). */
const COTES_EGAUX: Record<Figure, boolean> = { carre: true, rectangle: true, losange: true, triangle: false, triangleRectangle: false, cercle: false, pentagone: true, hexagone: true };
const OUI_NON = (): string[] => [T.formes.oui, T.formes.non];

export const formes: StandEssai = atelier({
  id: 'formes',
  titre: T.formes.titre,
  consigne: T.formes.consigne,
  brouillon: false,
  // Les leçons M38 à M41 : décrire une figure (polygone, côtés, angles droits, côtés égaux), et
  // la droite, le segment, le milieu. Le nom des figures revient quand on insiste dessus.
  melange: ['polygone', 'cotes', 'angle', 'anglesDroits', 'cotesEgaux', 'milieu', 'droiteSegment', 'angle'],
  sortes: {
    // Est-ce un polygone ? (une figure fermée formée de plusieurs segments)
    polygone(hasard, _rang, niveau) {
      const oui = hasard() < 0.5;
      const figure: Figure | AutreFigure = oui ? parmi(hasard, FIGURES.filter((f) => f !== 'cercle')) : parmi(hasard, ['cercle', 'coeur', 'arche'] as const);
      const tournee = niveau <= 1 ? 0 : niveau >= 3 ? 0.7 : 0.3;
      return {
        type: 'choix',
        enonce: T.formes.polygone,
        choix: OUI_NON(),
        reponse: oui ? T.formes.oui : T.formes.non,
        aide: oui ? T.formes.aidePolygoneOui : T.formes.aidePolygoneNon,
        visuel: { sorte: 'figure', figure, tourne: hasard() < tournee ? parmi(hasard, [15, 30, -20]) : 0 },
        detail: oui ? 'oui' : 'non',
      };
    },
    // Possède-t-elle des côtés égaux ?
    cotesEgaux(hasard, _rang, niveau) {
      const figure = parmi(hasard, niveau <= 1 ? (['carre', 'rectangle', 'triangle', 'triangleRectangle'] as Figure[]) : FIGURES.filter((f) => f !== 'cercle'));
      const oui = COTES_EGAUX[figure];
      const d = T.formes.figures[figure];
      return {
        type: 'choix',
        enonce: T.formes.cotesEgaux,
        choix: OUI_NON(),
        reponse: oui ? T.formes.oui : T.formes.non,
        aide: remplir(oui ? T.formes.aideCotesEgauxOui : T.formes.aideCotesEgauxNon, { nom: d.nom, article: d.article }),
        visuel: { sorte: 'figure', figure, tourne: 0 },
        detail: figure,
      };
    },
    // Le milieu d'un segment : AM = MB. Niveau 3 : aussi dans l'autre sens (AM donné, AB ?).
    milieu(hasard, _rang, niveau) {
      const moitie = entier(hasard, 1, niveau <= 1 ? 5 : 9);
      const total = moitie * 2;
      const inverse = niveau >= 3 && hasard() < 0.5;
      const v = { total, moitie };
      return {
        type: 'nombre',
        enonce: remplir(inverse ? T.formes.milieuInverse : T.formes.milieu, v),
        reponse: inverse ? total : moitie,
        unite: 'cm',
        aide: remplir(T.formes.aideMilieu, v),
        visuel: { sorte: 'segment', droite: false, points: ['A', 'M', 'B'] },
        detail: inverse ? 'segment' : 'moitie',
      };
    },
    // Une droite (sans fin) ou un segment (entre deux points) ?
    droiteSegment(hasard) {
      const droite = hasard() < 0.5;
      return {
        type: 'choix',
        enonce: T.formes.droiteSegment,
        choix: [T.formes.uneDroite, T.formes.unSegment],
        reponse: droite ? T.formes.uneDroite : T.formes.unSegment,
        aide: droite ? T.formes.aideDroite : T.formes.aideSegment,
        visuel: { sorte: 'segment', droite, points: droite ? [] : ['A', 'B'] },
        detail: droite ? 'droite' : 'segment',
      };
    },
    // Les angles (leçons M42 et M43) : aigu, droit ou obtus ? Plus le palier monte, plus l'angle
    // est proche de l'angle droit et tourné ; au palier 3, aussi l'équerre et le sommet.
    angle(hasard, _rang, niveau) {
      if (niveau >= 3 && hasard() < 0.4) {
        if (hasard() < 0.5)
          return { type: 'choix', enonce: T.formes.outil, choix: melanger(hasard, [T.formes.equerre, T.formes.regle, T.formes.crayon]), reponse: T.formes.equerre, aide: T.formes.aideOutil, detail: 'outil' };
        return {
          type: 'choix',
          enonce: T.formes.sommet,
          choix: melanger(hasard, [T.formes.leSommet, T.formes.leMilieu, T.formes.leSegment]),
          reponse: T.formes.leSommet,
          aide: T.formes.aideSommet,
          visuel: { sorte: 'angle', degres: entier(hasard, 40, 130), tourne: 0, sommet: true },
          detail: 'sommet',
        };
      }
      const sorte = parmi(hasard, ['aigu', 'droit', 'obtus'] as const);
      const [aigu, obtus] = niveau <= 1 ? [[25, 45], [135, 155]] : niveau === 2 ? [[40, 65], [115, 140]] : [[55, 72], [108, 125]];
      const degres = sorte === 'droit' ? 90 : sorte === 'aigu' ? entier(hasard, aigu![0]!, aigu![1]!) : entier(hasard, obtus![0]!, obtus![1]!);
      const tourne = niveau <= 1 || hasard() < 0.4 ? 0 : entier(hasard, -40, 40);
      const aide = { aigu: T.formes.aideAigu, droit: T.formes.aideDroit, obtus: T.formes.aideObtus }[sorte];
      return { type: 'choix', enonce: T.formes.angle, choix: [T.formes.aigu, T.formes.droit, T.formes.obtus], reponse: T.formes[sorte], aide, visuel: { sorte: 'angle', degres, tourne }, detail: sorte };
    },
    nom: (hasard, _rang, niveau) => questionForme(hasard, 'nom', niveau),
    cotes: (hasard, _rang, niveau) => questionForme(hasard, 'cotes', niveau),
    anglesDroits: (hasard, _rang, niveau) => questionForme(hasard, 'anglesDroits', niveau),
  },
});

// --- Les phrases : le pluriel, les groupes de mots ---------------------------------------------

type Role = keyof typeof T.phrases.questions;

// Les paliers des phrases (docs/paliers.md, validés par le parent) : 1, pluriel en s, pronoms du
// singulier, le sujet et « Où ? » ; 2, + pluriel en x, pronoms du pluriel, « Quand ? » et l'action ;
// 3, + mots qui ne changent pas, groupes avec un adjectif, « Quel groupe peut-on supprimer ? ».
type MotPluriel = { singulier: string; regle: string; choix: string[] };
export function motsDuPalier(niveau: number): MotPluriel[] {
  const mots = T.phrases.mots as MotPluriel[];
  // « un manteau neuf » : un nom et son adjectif, pour le palier 3.
  const simple = (m: MotPluriel): boolean => m.singulier.split(' ').length <= 2;
  if (niveau >= 3) return mots;
  return mots.filter((m) => simple(m) && (m.regle === 's' || (niveau === 2 && m.regle === 'x')));
}
const ROLES_DU_PALIER: Record<number, readonly Role[]> = { 1: ['sujet', 'ou'], 2: ['sujet', 'ou', 'quand', 'action'], 3: ['sujet', 'ou', 'quand', 'action', 'supprimer'] };
export const rolesDuPalier = (niveau: number): readonly Role[] => ROLES_DU_PALIER[Math.max(1, Math.min(3, niveau))]!;

// Les types et formes de phrases (synthèse de la classe, leçons 3, 4 et 5).
const G = T.phrases.grammaire;
type TypePhrase = 'declaratif' | 'interrogatif' | 'imperatif';
type FormePhrase = 'affirmative' | 'negative' | 'exclamative' | 'exclamativeNegative';
const PHRASES_GRAMMAIRE = G.phrases as Array<{ phrase: string; type: TypePhrase; forme: FormePhrase }>;
const NEGATIONS = G.negations as Array<{ phrase: string; reponse: string; pieges: string[]; aide: string; palier?: number }>;

// Les verbes de la fiche 22 : tous en -er ou en -ir.
const V = T.phrases.verbes;
/** grignoter → [« grignot », « -er »]. */
export const decouper = (verbe: string): [string, string] => [verbe.slice(0, -2), `-${verbe.slice(-2)}`];

// Les devoirs du 26 décembre 2026 : s ou ss (fiche 40), le nom (7), le genre et le nombre (8).
const F = T.phrases.fiches;
type RegleS = keyof typeof F.sOuSs.aides;
type Genre = 'masculin' | 'feminin';
type Nombre = 'singulier' | 'pluriel';

export const phrases: StandEssai = atelier({
  id: 'phrases',
  titre: T.phrases.titre,
  consigne: T.phrases.consigne,
  brouillon: false,
  melange: ['pluriel', 'type', 'groupe', 'forme', 'pronom', 'negation', 'remplacer', 'ponctuation', 'radical', 'infinitif', ...(F.valide ? ['sOuSs', 'nom', 'genre', 'nombre'] : [])],
  sortes: {
    // s ou ss ? Entre deux voyelles, un seul s se dit « z » ; ailleurs, un seul s suffit.
    sOuSs(hasard) {
      const x = parmi(hasard, F.sOuSs.mots);
      const regle = x.regle as RegleS;
      return { type: 'choix', enonce: remplir(F.sOuSs.question, { trou: x.trou }), dit: remplir(F.sOuSs.question, { trou: x.mot }), choix: ['s', 'ss'], reponse: regle === 'ss' ? 'ss' : 's', aide: remplir(F.sOuSs.aides[regle], { mot: x.mot }), detail: regle };
    },
    // Le nom : le reconnaître parmi trois mots ; commun ou propre ?
    nom(hasard) {
      const N = F.nom;
      if (hasard() < 0.4) {
        const x = parmi(hasard, N.listes);
        return { type: 'choix', enonce: N.lequel, choix: melanger(hasard, [x.nom, ...x.autres]), reponse: x.nom, aide: remplir(N.aideLequel, { nom: x.nom, avec: x.avec }), detail: 'lequel' };
      }
      const propre = hasard() < 0.5;
      const mot = parmi(hasard, propre ? N.propres : N.communs);
      return { type: 'choix', enonce: remplir(N.sorte, { mot }), choix: [N.commun, N.propre], reponse: propre ? N.propre : N.commun, aide: propre ? N.aidePropre : N.aideCommun, detail: propre ? 'propre' : 'commun' };
    },
    genre(hasard) {
      const G = F.genreNombre;
      const x = parmi(hasard, G.groupes);
      const genre = x.genre as Genre;
      return { type: 'choix', enonce: remplir(G.genre, { groupe: x.groupe }), choix: [G.masculin, G.feminin], reponse: G[genre], aide: remplir(G.aideGenre, { un: x.un, genre: G[genre] }), detail: genre };
    },
    nombre(hasard) {
      const G = F.genreNombre;
      const x = parmi(hasard, G.groupes);
      const nombre = x.nombre as Nombre;
      const aide = nombre === 'pluriel' ? G.aidePluriel : x.genre === 'feminin' ? G.aideSingulierF : G.aideSingulierM;
      return { type: 'choix', enonce: remplir(G.nombre, { groupe: x.groupe }), choix: [G.singulier, G.pluriel], reponse: G[nombre], aide, detail: nombre };
    },
    // Infinitif, radical et terminaison (fiche 22) : infinitif = radical + marque de l'infinitif.
    radical(hasard) {
      const verbe = parmi(hasard, V.liste);
      const [radical, marque] = decouper(verbe);
      return { type: 'choix', enonce: remplir(V.radical, { verbe }), choix: melanger(hasard, [radical, verbe.slice(0, -1), verbe]), reponse: radical, aide: remplir(V.aideRadical, { verbe, radical, marque }), detail: marque.slice(1) };
    },
    marque(hasard) {
      const verbe = parmi(hasard, V.liste);
      const [radical, marque] = decouper(verbe);
      return { type: 'choix', enonce: remplir(V.marque, { verbe }), choix: [...V.marques], reponse: marque, aide: remplir(V.aideRadical, { verbe, radical, marque }), detail: marque.slice(1) };
    },
    // Dans une phrase, le verbe est conjugué : on retrouve son infinitif.
    infinitif(hasard) {
      const x = parmi(hasard, V.phrases);
      const [radical, marque] = decouper(x.infinitif);
      return { type: 'choix', enonce: remplir(V.infinitif, { phrase: x.phrase }), choix: melanger(hasard, [x.infinitif, x.conjugue, radical]), reponse: x.infinitif, aide: remplir(V.aideInfinitif, { ...x, radical, marque }), detail: marque.slice(1) };
    },
    // Les pronoms personnels sujets et leur personne (leçon M15).
    pronom(hasard, _rang, niveau) {
      const tous = T.phrases.pronoms as Array<{ pronoms: string[]; personne: string }>;
      // Palier 1 : les pronoms du singulier seulement (je, tu, il, elle, on).
      const liste = niveau <= 1 ? tous.filter((p) => p.personne.includes('singulier')) : tous;
      const bonne = parmi(hasard, liste);
      const autres = melanger(hasard, liste.filter((p) => p !== bonne)).slice(0, 2);
      if (hasard() < 0.5) {
        const pronom = parmi(hasard, bonne.pronoms);
        return { type: 'choix', enonce: remplir(T.phrases.quellePersonne, { pronom }), choix: melanger(hasard, [bonne.personne, ...autres.map((p) => p.personne)]), reponse: bonne.personne, aide: remplir(T.phrases.aidePronom, { pronoms: bonne.pronoms.join(', '), personne: bonne.personne }), detail: 'personne' };
      }
      const reponse = parmi(hasard, bonne.pronoms);
      return { type: 'choix', enonce: remplir(T.phrases.quelPronom, { personne: bonne.personne }), choix: melanger(hasard, [reponse, ...autres.map((p) => parmi(hasard, p.pronoms))]), reponse, aide: remplir(T.phrases.aidePronom, { pronoms: bonne.pronoms.join(', '), personne: bonne.personne }), detail: 'pronom' };
    },
    pluriel(hasard, _rang, niveau) {
      const m = parmi(hasard, motsDuPalier(niveau));
      const regle = (T.phrases.regles as Record<string, string>)[m.regle] ?? '';
      return { type: 'choix', enonce: remplir(T.phrases.pluriel, { singulier: m.singulier }), choix: melanger(hasard, m.choix), reponse: m.choix[0]!, aide: remplir(T.phrases.aidePluriel, { regle, reponse: m.choix[0]! }), detail: m.regle };
    },
    // Leçon M6 : on peut remplacer certains groupes par d'autres (« ma sœur » → « elle »).
    // Les types de phrases (déclaratif, interrogatif, impératif), d'après la synthèse de la classe.
    type(hasard) {
      const x = parmi(hasard, PHRASES_GRAMMAIRE);
      const t = G.types as Record<TypePhrase, string>;
      return { type: 'choix', enonce: remplir(G.quelType, { phrase: x.phrase }), choix: [t.declaratif, t.interrogatif, t.imperatif], reponse: t[x.type], aide: (G.aideTypes as Record<TypePhrase, string>)[x.type], detail: x.type };
    },
    // Les formes : affirmative, négative, exclamative ; au palier 3, aussi exclamative et négative.
    forme(hasard, _rang, niveau) {
      const x = parmi(hasard, PHRASES_GRAMMAIRE.filter((p) => niveau >= 3 || p.forme !== 'exclamativeNegative'));
      const f = G.formes as Record<FormePhrase, string>;
      const choix = [f.affirmative, f.negative, f.exclamative, ...(niveau >= 3 ? [f.exclamativeNegative] : [])];
      return { type: 'choix', enonce: remplir(G.quelleForme, { phrase: x.phrase }), choix, reponse: f[x.forme], aide: (G.aideFormes as Record<FormePhrase, string>)[x.forme], detail: x.forme };
    },
    // Passer à la forme négative : ne … pas, n' devant une voyelle ; au palier 3, ne … plus, jamais, rien.
    negation(hasard, _rang, niveau) {
      const x = parmi(hasard, NEGATIONS.filter((n) => (n.palier ?? 1) <= niveau));
      return {
        type: 'choix',
        enonce: remplir(G.negation, { phrase: x.phrase }),
        choix: melanger(hasard, [x.reponse, ...x.pieges]),
        reponse: x.reponse,
        aide: remplir((G.aidesNegation as Record<string, string>)[x.aide]!, { reponse: x.reponse }),
        detail: x.aide,
      };
    },
    // La ponctuation d'une phrase d'un type ou d'une forme donnés.
    ponctuation(hasard) {
      const x = parmi(hasard, PHRASES_GRAMMAIRE.filter((p) => p.type === 'interrogatif' || (p.type === 'declaratif' && p.forme !== 'exclamativeNegative')));
      const sorte = x.forme === 'exclamative' ? 'exclamative' : x.type === 'interrogatif' ? 'interrogatif' : 'declaratif';
      const signes = G.signes as Record<string, string>;
      return {
        type: 'choix',
        enonce: remplir(G.ponctuation, { phrase: x.phrase.replace(/\s*[.?!]$/, ''), sorte: (G.sortesPonctuation as Record<string, string>)[sorte]! }),
        choix: [signes.declaratif!, signes.interrogatif!, signes.exclamative!],
        reponse: signes[sorte]!,
        aide: (G.aidesPonctuation as Record<string, string>)[sorte]!,
        detail: sorte,
      };
    },
    remplacer(hasard) {
      const ex = parmi(hasard, T.phrases.exemples);
      const groupe = ex.groupes[ex.roles.sujet]!;
      const reponse = ex.remplacant;
      const autres = melanger(hasard, ['il', 'elle', 'ils', 'elles'].filter((p) => p !== reponse)).slice(0, 2);
      return {
        type: 'choix',
        enonce: remplir(T.phrases.remplacer, { groupe }),
        choix: melanger(hasard, [reponse, ...autres]),
        reponse,
        aide: remplir(T.phrases.aideRemplacer, { groupe, reponse }),
        detail: 'remplacer',
      };
    },
    // Les groupes : une phrase de la leçon, une question sur un de ses groupes.
    groupe(hasard, _rang, niveau) {
      const permis = rolesDuPalier(niveau);
      const avecRole = T.phrases.exemples.filter((x) => Object.keys(x.roles).some((r) => permis.includes(r as Role)));
      const ex = parmi(hasard, avecRole.length ? avecRole : T.phrases.exemples);
      const roles = (Object.entries(ex.roles) as Array<[Role, number]>).filter(([r]) => permis.includes(r) || !avecRole.length);
      const [role, k] = parmi(hasard, roles);
      const reponse = ex.groupes[k]!;
      return {
        type: 'choix',
        enonce: remplir(T.phrases.groupe, { phrase: ex.phrase, question: T.phrases.questions[role] }),
        choix: [...ex.groupes],
        reponse,
        aide: remplir(role === 'supprimer' ? T.phrases.aideSupprimer : T.phrases.aideGroupe, { reponse }),
        detail: role,
      };
    },
  },
});

// --- Le corps : les mouvements du corps (leçon de sciences) ------------------------------------

/** Les articulations de la silhouette (comme sur la leçon) : chacune deux fois, à gauche et à droite. */
export const ARTICULATIONS = ['epaule', 'coude', 'poignet', 'hanche', 'genou', 'cheville'] as const;
export type Articulation = (typeof ARTICULATIONS)[number];
const MOTS_CORPS = T.corps.mots as Record<string, { mot: string; definition: string }>;

export const corps: StandEssai = atelier({
  id: 'corps',
  titre: T.corps.titre,
  consigne: T.corps.consigne,
  brouillon: false,
  melange: ['placer', 'definition', 'muscle', 'nommer', 'definition', 'placer'],
  sortes: {
    // Touche le genou sur la silhouette.
    placer(hasard) {
      const a = parmi(hasard, ARTICULATIONS);
      const d = (T.corps.articulations as Record<string, { nom: string; le: string; pieges: string[] }>)[a]!;
      return { type: 'toucher', enonce: remplir(T.corps.placer, { le: d.le }), cibles: [`${a}-g`, `${a}-d`], aide: remplir(T.corps.aidePlacer, { le: d.le }), visuel: { sorte: 'silhouette' }, detail: a };
    },
    // Comment s'appelle cette articulation ? Le bon mot, et deux mots mal écrits (l'orthographe compte).
    nommer(hasard, _rang, niveau) {
      const a = parmi(hasard, ARTICULATIONS);
      const d = (T.corps.articulations as Record<string, { nom: string; le: string; pieges: string[] }>)[a]!;
      const choix = melanger(hasard, [d.nom, ...(niveau <= 1 ? melanger(hasard, ARTICULATIONS.filter((x) => x !== a)).slice(0, 2).map((x) => (T.corps.articulations as Record<string, { nom: string }>)[x]!.nom) : d.pieges.slice(0, 2))]);
      return { type: 'choix', enonce: T.corps.nommer, choix, reponse: d.nom, aide: remplir(T.corps.aideNommer, { nom: d.nom }), visuel: { sorte: 'silhouette', marque: `${a}-${hasard() < 0.5 ? 'g' : 'd'}` }, detail: a };
    },
    // Flexion ou extension : quel muscle se contracte ? (ou : quel mouvement ?)
    muscle(hasard) {
      const flexion = hasard() < 0.5;
      const mouvement = hasard() < 0.5;
      if (mouvement)
        return {
          type: 'choix',
          enonce: T.corps.mouvement,
          choix: [T.corps.flexion, T.corps.extension],
          reponse: flexion ? T.corps.flexion : T.corps.extension,
          aide: flexion ? T.corps.aideFlexion : T.corps.aideExtension,
          visuel: { sorte: 'bras', flexion },
          detail: flexion ? 'flexion' : 'extension',
        };
      return {
        type: 'choix',
        enonce: flexion ? T.corps.contracteFlexion : T.corps.contracteExtension,
        choix: [T.corps.biceps, T.corps.triceps],
        reponse: flexion ? T.corps.biceps : T.corps.triceps,
        aide: flexion ? T.corps.aideBiceps : T.corps.aideTriceps,
        visuel: { sorte: 'bras', flexion },
        detail: flexion ? 'biceps' : 'triceps',
      };
    },
    // Les définitions de la leçon (à savoir par cœur) ; au niveau 3, aussi les types d'articulation.
    definition(hasard, _rang, niveau) {
      const types = T.corps.types as Array<{ question: string; reponse: string; aide: string }>;
      if (niveau >= 3 && hasard() < 0.4) {
        const q = parmi(hasard, types);
        return { type: 'choix', enonce: q.question, choix: melanger(hasard, [T.corps.charniere, T.corps.rotule, T.corps.pivot]), reponse: q.reponse, aide: q.aide, detail: 'types' };
      }
      const cles = Object.keys(MOTS_CORPS);
      const cle = parmi(hasard, niveau <= 1 ? cles.filter((c) => ['muscle', 'squelette', 'articulation'].includes(c)) : cles);
      const m = MOTS_CORPS[cle]!;
      const autres = melanger(hasard, cles.filter((c) => c !== cle)).slice(0, 2).map((c) => MOTS_CORPS[c]!.mot);
      return { type: 'choix', enonce: remplir(T.corps.definition, { definition: m.definition }), choix: melanger(hasard, [m.mot, ...autres]), reponse: m.mot, aide: remplir(T.corps.aideDefinition, { definition: m.definition, mot: m.mot }), detail: cle };
    },
  },
});

/** La révision complète du corps, avant une évaluation : chaque articulation à toucher et à
 *  nommer (avec les pièges d'orthographe), chaque définition, chaque type d'articulation, la
 *  flexion, l'extension, le biceps et le triceps ; une fois chacun, dans le désordre. */
export function revisionDuCorps(hasard: Hasard): Question[] {
  const vues = new Map<string, Question>();
  const sortes = ['placer', 'nommer', 'muscle', 'definition'];
  for (let i = 0; i < 4000 && vues.size < REVISION_CORPS; i++) {
    const s = sortes[i % sortes.length]!;
    const { detail, ...q } = corps.sortes[s]!(hasard, 1, 3);
    const cle = `${s}.${detail}${detail === 'types' ? `.${q.enonce}` : ''}`;
    if (!vues.has(cle)) vues.set(cle, { ...q, competence: ['corps', s, ...(detail ? [detail] : [])].join('.'), palier: 3 } as Question);
  }
  return melanger(hasard, [...vues.values()]);
}
/** La révision complète de la grammaire, avant une évaluation : les types, les formes, la forme
 *  négative (avec n' et ne … plus, jamais, rien), la ponctuation ; au palier 3, dans le désordre,
 *  sans deux fois la même question. */
export function revisionDeLaGrammaire(hasard: Hasard): Question[] {
  const plan: Array<[string, number]> = [['type', 7], ['forme', 6], ['negation', 7], ['ponctuation', 4]];
  // Les premières questions de chaque sorte ont chacune une réponse différente.
  const DIFFERENTES: Record<string, number> = { type: 3, forme: 4, ponctuation: 3 };
  const qs: Question[] = [];
  const vues = new Set<string>();
  for (const [s, n] of plan) {
    for (let i = 0, k = 0; k < n && i < 400; i++) {
      const { detail, ...q } = phrases.sortes[s]!(hasard, 1, 3);
      if (vues.has(q.enonce)) continue;
      // Chaque réponse possible revient : pas sept fois le même type.
      if (k < (DIFFERENTES[s] ?? 0) && qs.some((x) => x.competence === `phrases.${s}.${detail}`)) continue;
      vues.add(q.enonce);
      qs.push({ ...q, competence: ['phrases', s, ...(detail ? [detail] : [])].join('.'), palier: 3 } as Question);
      k++;
    }
  }
  return melanger(hasard, qs);
}
/** 7 types, 6 formes, 7 phrases négatives, 4 ponctuations. */
export const REVISION_GRAMMAIRE = 24;

/** 6 articulations à toucher, 6 à nommer, 6 définitions, 3 types d'articulation, 4 sur le bras. */
export const REVISION_CORPS = 25;

// --- Les villes de France et l'agglomération (leçon de géographie) -----------------------------

/** Les villes des cartes des leçons (Nice : ajoutée le 26 décembre 2026), en longitude et latitude (pour les placer sur la carte). */
export const VILLES_CARTE: Record<string, [number, number]> = {
  Lille: [3.06, 50.63],
  Paris: [2.35, 48.86],
  Strasbourg: [7.75, 48.58],
  Nevers: [3.16, 46.99],
  Lyon: [4.84, 45.76],
  Toulouse: [1.44, 43.6],
  Marseille: [5.37, 43.3],
  Nice: [7.26, 43.7],
};

// Les paliers des villes (docs/paliers.md, validés par le parent) : 1, reconnaître une ville
// parmi des villes très éloignées ; 2, la toucher sur la carte (grande zone) ; 3, zone plus petite,
// choix entre villes proches, et l'agglomération.
const SECTEURS = T.geographie.secteurs as Array<{ nom: string; metier: string }>;
const distance = (a: string, b: string): number => Math.hypot(VILLES_CARTE[a]![0] - VILLES_CARTE[b]![0], VILLES_CARTE[a]![1] - VILLES_CARTE[b]![1]);
/** Deux autres villes : très éloignées (palier 1), au hasard (2), proches (3). */
function autresVilles(hasard: Hasard, ville: string, niveau: number): string[] {
  const autres = Object.keys(VILLES_CARTE).filter((v) => v !== ville);
  if (niveau === 2) return melanger(hasard, autres).slice(0, 2);
  const tri = [...autres].sort((a, b) => distance(ville, a) - distance(ville, b));
  return melanger(hasard, niveau <= 1 ? tri.slice(-3) : tri.slice(0, 3)).slice(0, 2);
}
function nommerVille(hasard: Hasard, niveau: number): QuestionBrute & { detail: string } {
  const ville = parmi(hasard, Object.keys(VILLES_CARTE));
  const choix = melanger(hasard, [ville, ...autresVilles(hasard, ville, niveau)]);
  return { type: 'choix', enonce: T.geographie.nommer, choix, reponse: ville, aide: remplir(T.geographie.aideNommer, { ville }), visuel: { sorte: 'carte', marque: ville }, detail: ville };
}
function secteurDuMetier(hasard: Hasard, niveau: number): QuestionBrute & { detail: string } {
  const s = parmi(hasard, SECTEURS);
  // Palier 1 : 3 choix au lieu des 5 secteurs.
  const noms = niveau <= 1 ? [s.nom, ...melanger(hasard, SECTEURS.filter((x) => x !== s)).slice(0, 2).map((x) => x.nom)] : SECTEURS.map((x) => x.nom);
  return { type: 'choix', enonce: remplir(T.geographie.secteurMetier, { metier: s.metier }), choix: melanger(hasard, noms), reponse: s.nom, aide: remplir(T.geographie.aideSecteur, { nom: s.nom, metier: s.metier }), detail: 'secteur' };
}

export const geographie: StandEssai = atelier({
  id: 'geographie',
  titre: T.geographie.titre,
  consigne: T.geographie.consigne,
  brouillon: false,
  melange: ['placer', 'secteur', 'nommer', 'metier', 'placer', 'agglomeration'],
  sortes: {
    // La France s'appelle aussi l'Hexagone (seulement avec les devoirs : une seule question).
    hexagone(hasard) {
      const h = T.geographie.hexagone;
      return { type: 'choix', enonce: h.question, choix: melanger(hasard, h.choix), reponse: h.choix[0]!, aide: h.aide };
    },
    // Touche Lyon sur la carte.
    // Palier 1 : on la reconnaît plutôt ; palier 3 : la zone à toucher est plus petite.
    placer(hasard, _rang, niveau) {
      if (niveau <= 1) return nommerVille(hasard, niveau);
      const ville = parmi(hasard, Object.keys(VILLES_CARTE));
      return { type: 'toucher', enonce: remplir(T.geographie.placer, { ville }), cibles: [ville], aide: remplir(T.geographie.aidePlacer, { ville }), visuel: { sorte: 'carte', zone: niveau >= 3 ? 14 : 22 }, detail: ville };
    },
    // Quelle est la ville en jaune ?
    nommer: (hasard, _rang, niveau) => nommerVille(hasard, niveau),
    // Le vocabulaire : centre historique, centre-ville, banlieue, périphérie, campagne.
    secteur: (hasard, _rang, niveau) => secteurDuMetier(hasard, niveau),
    // Le même, dans l'autre sens : où travaille-t-on, et à quoi ?
    metier(hasard) {
      const secteurs = T.geographie.secteurs as Array<{ nom: string; metier: string }>;
      const s = parmi(hasard, secteurs);
      const choix = melanger(hasard, [s.metier, ...melanger(hasard, secteurs.filter((x) => x !== s)).slice(0, 2).map((x) => x.metier)]);
      return { type: 'choix', enonce: remplir(T.geographie.metierSecteur, { nom: s.nom }), choix, reponse: s.metier, aide: remplir(T.geographie.aideSecteur, { nom: s.nom, metier: s.metier }), detail: 'metier' };
    },
    // Une agglomération urbaine, c'est…
    // Seulement au palier 3 ; avant, une question de secteur.
    agglomeration(hasard, _rang, niveau) {
      if (niveau < 3) return secteurDuMetier(hasard, niveau);
      const a = T.geographie.agglomeration;
      return { type: 'choix', enonce: a.question, choix: melanger(hasard, [...a.choix]), reponse: a.choix[0]!, aide: a.aide, detail: 'agglomeration' };
    },
  },
});

export const STANDS_ESSAI: readonly StandEssai[] = [monnaie, mesures, fractions, nombres, formes, phrases, corps, geographie];
