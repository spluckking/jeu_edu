// Le programme de la semaine : d'après les devoirs de l'enfant (photos envoyées par le parent le
// week-end), certains stands de la fête prennent un atelier (les mesures, les phrases…) à la place
// de leur travail habituel, avec un nombre fixe de questions par jour. D'abord les devoirs (le
// programme, validé par le parent) ; ensuite les points faibles : pour les stands que le
// programme laisse libres, le rêve peut choisir un atelier pour le lendemain, et il désigne les
// compétences sur lesquelles insister (d'après les statistiques).
// Pur : testé dans programme.test.ts.

import P from '../../content/ville/programme.json';
import type { StandEssai } from '../essais/stands-essai.ts';
import { lundiDe, type Jour } from '../memoire/jours.ts';
import { ATELIERS, type IdAtelier, type Preparation } from '../reve/preparation.ts';
import { STANDS, type IdStand } from '../scene/stands.ts';
import { depotDuJour as depotDe, estRevision, type Depot } from './depot.ts';
import type { Fiche } from './plan-devoirs.ts';

export { ATELIERS, type IdAtelier };
export const STANDS_FETE: readonly IdStand[] = STANDS;

export interface SemaineProgramme {
  /** Le lundi de la semaine. */
  lundi: Jour;
  /** Ce que disent les devoirs, pour le parent. */
  titre: string;
  /** Validé par le parent : sans ça, rien ne change. */
  valide: boolean;
  /** Les stands qui prennent un atelier cette semaine. */
  ateliers: Partial<Record<IdStand, IdAtelier>>;
  /** Les exercices habituels qui font aussi partie des devoirs (« homophones », « tables »…). */
  exercices?: string[];
  /** Les compétences des devoirs (« mesures.convertir », « phrases.pluriel »). */
  focus: string[];
  /** Un devoir qui passe en premier chaque jour jusqu'à une date (une évaluation à préparer). */
  prioritaire?: { exercice: string; jusquau: Jour };
}

/** L'exercice qui passe en premier aujourd'hui, s'il y en a un (jusqu'à sa date, comprise). */
export function prioritaireDuJour(prog: Programme, jour: Jour): string | undefined {
  const p = semaineDuJour(prog, jour)?.prioritaire;
  return p && jour <= p.jusquau ? p.exercice : undefined;
}

export interface Programme {
  /** Le nombre de questions d'un atelier, chaque jour. */
  questionsParStand: number;
  semaines: SemaineProgramme[];
  /** Les devoirs envoyés par le parent, datés du jour de l'envoi (voir depot.ts). */
  depots?: Depot[];
  /** Les fiches de devoirs, avec le jour où elles sont à rendre : étalées par plan-devoirs.ts. */
  fiches?: Fiche[];
}

/** Les devoirs reçus aujourd'hui (le dépôt du jour), s'il y en a. vues : le jour où la tablette a
 *  reçu chaque dépôt (les arrivées de la sauvegarde). */
export const depotDuJour = (prog: Programme, jour: Jour, vues: Readonly<Record<string, Jour>> = {}): Depot | undefined => depotDe(prog.depots ?? [], jour, vues);
/** Cet exercice du dépôt du jour est-il une révision (les mêmes devoirs déjà envoyés un autre jour) ? */
export function revisionDuDepot(prog: Programme, jour: Jour, exercice: string, vues: Readonly<Record<string, Jour>> = {}): boolean {
  const d = depotDuJour(prog, jour, vues);
  if (!d) return false;
  // Les dépôts reçus ce jour-là, avec leur propre date : on compare aux envois d'avant.
  const recus = (prog.depots ?? []).filter((x) => (vues[`depot:${x.jour}`] ?? x.jour) === jour);
  const premier = recus.map((x) => x.jour).sort()[0] ?? jour;
  return estRevision(prog.depots ?? [], { ...d, jour: premier }, exercice);
}

export const programme = P as unknown as Programme;

/** L'atelier d'un stand aujourd'hui (un des 3 exercices du jour, voir fete-du-jour.ts). */
export interface AtelierDuJour {
  atelier: StandEssai;
  /** Le nombre de questions du jour. */
  n: number;
  /** Les compétences sur lesquelles insister. */
  focus: string[];
  source: 'devoirs' | 'reve';
}

/** La semaine validée du programme qui contient ce jour (ou rien). */
export function semaineDuJour(prog: Programme, jour: Jour): SemaineProgramme | undefined {
  return prog.semaines.find((s) => s.valide && s.lundi === lundiDe(jour));
}

/** Les compétences sur lesquelles insister ce jour : celles des devoirs de la semaine, puis celles
 *  que le rêve a choisies pour ce jour-là. */
export function focusDuJour(prog: Programme, jour: Jour, prep: Preparation | null, vues: Readonly<Record<string, Jour>> = {}): string[] {
  return [...(depotDuJour(prog, jour, vues)?.focus ?? []), ...(semaineDuJour(prog, jour)?.focus ?? []), ...(prep?.jour === jour ? (prep.competences ?? []) : [])];
}
