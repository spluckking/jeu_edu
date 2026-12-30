// Les dépôts de devoirs : chaque fois que le parent envoie des photos de devoirs, Claude ajoute au
// programme un dépôt daté du jour de l'envoi (content/ville/programme.json, « depots »).
//   - Le jour du dépôt, l'enfant voit TOUS ses devoirs : chaque exercice du dépôt passe avant le
//     reste de la fête (plus de limite à 3), chaque notion revient au moins une fois, et ces
//     exercices font partie de la séance du jour (avec les mots et les demandes).
//   - Un dépôt qui reprend des devoirs déjà déposés un autre jour est une révision : il faut
//     montrer qu'on a compris. Chaque notion doit être réussie du premier coup, sans aide.
//   - Une question ratée en ajoute une autre de la même notion, et l'atelier n'est fini que quand
//     toutes ses questions ont été faites (voir atelier-du-jour.ts).
// Une notion, c'est une sorte de question d'un atelier (« formes.angle », « formes.milieu »).
// Pur : testé dans depot.test.ts.

import { ecartEnJours, type Jour } from '../memoire/jours.ts';

export interface Depot {
  /** Le jour où le parent a envoyé les devoirs. */
  jour: Jour;
  /** Ce que disent les devoirs, pour le parent. */
  titre: string;
  /** Les exercices des devoirs : des ateliers (« formes ») ou des exercices habituels (« homophones »). */
  exercices: string[];
  /** Les compétences des devoirs (« formes.angle ») : les notions à voir. */
  focus: string[];
}

/** Les jours de révision, une notion ratée se retente au plus ce nombre de fois. */
export const REPRISES_REVISION = 3;

/** Un dépôt compte le jour où la tablette le reçoit (la mise à jour peut arriver le lendemain de
 *  l'envoi), mais pas s'il arrive plus de DELAI_ARRIVEE jours après : c'est alors une vieille
 *  nouvelle (une tablette remise à zéro, par exemple), il garde son propre jour. */
export const DELAI_ARRIVEE = 2;
/** La clé d'un dépôt dans les arrivées de la sauvegarde. */
export const cleDepot = (d: Depot): string => `depot:${d.jour}`;

/** Les arrivées à ajouter aujourd'hui pour les dépôts pas encore vus par la tablette (vide : rien
 *  de nouveau). */
export function arriveesDesDepots(depots: readonly Depot[], jour: Jour, vues: Readonly<Record<string, Jour>>): Record<string, Jour> {
  const nouvelles: Record<string, Jour> = {};
  for (const d of depots) {
    if (vues[cleDepot(d)] || d.jour > jour) continue;
    nouvelles[cleDepot(d)] = ecartEnJours(d.jour, jour) <= DELAI_ARRIVEE ? jour : d.jour;
  }
  return nouvelles;
}

/** Le dépôt de ce jour, s'il y en a un (plusieurs envois le même jour : réunis en un seul).
 *  vues : le jour où la tablette a reçu chaque dépôt (sinon, son propre jour). */
export function depotDuJour(depots: readonly Depot[], jour: Jour, vues: Readonly<Record<string, Jour>> = {}): Depot | undefined {
  const du = depots.filter((d) => (vues[cleDepot(d)] ?? d.jour) === jour);
  if (!du.length) return undefined;
  const unique = (l: string[]): string[] => [...new Set(l)];
  return { jour, titre: du.map((d) => d.titre).join(' '), exercices: unique(du.flatMap((d) => d.exercices)), focus: unique(du.flatMap((d) => d.focus)) };
}

/** Deux compétences se rejoignent : « formes » vise « formes.angle », et l'inverse. */
const rejoint = (a: string, b: string): boolean => a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);

/** Cet exercice du dépôt est-il une révision ? Oui si un dépôt d'un jour d'avant avait déjà cet
 *  exercice avec au moins une notion en commun (ou sans notion précisée). */
export function estRevision(depots: readonly Depot[], depot: Depot, exercice: string): boolean {
  const miennes = depot.focus.filter((f) => rejoint(f, exercice));
  return depots.some((d) => d.jour < depot.jour && d.exercices.includes(exercice) && (!miennes.length || d.focus.some((f) => miennes.some((m) => rejoint(f, m)))));
}

/** Les notions d'un atelier visées par le dépôt, dans l'ordre des sortes de l'atelier :
 *  « formes.angle »… Sans compétence précisée pour cet atelier, toutes ses sortes. */
export function notionsDuDepot(atelier: string, sortes: readonly string[], focus: readonly string[]): string[] {
  const toutes = sortes.map((s) => `${atelier}.${s}`);
  const visees = toutes.filter((n) => focus.some((f) => rejoint(n, f)));
  return visees.length ? visees : toutes;
}

/** La notion d'une compétence : « formes.angle.aigu » → « formes.angle ». */
export const notionDe = (competence: string): string => competence.split('.').slice(0, 2).join('.');

export interface ReponseNotee {
  competence?: string;
  /** Juste du premier coup. */
  reussi: boolean;
  aide?: boolean;
}

/** Les notions qui restent à faire aujourd'hui, d'après les réponses du jour à cet atelier.
 *  Découverte : une notion est faite dès qu'on l'a vue. Révision : quand elle est réussie du
 *  premier coup sans aide, ou quand elle a été tentée 1 + REPRISES_REVISION fois (on n'enferme pas
 *  l'enfant ; le parent et le rêve la voient dans les statistiques). */
export function notionsRestantes(notions: readonly string[], reponses: readonly ReponseNotee[], revision: boolean): string[] {
  return notions.filter((n) => {
    const miennes = reponses.filter((r) => r.competence && notionDe(r.competence) === n);
    if (!revision) return miennes.length === 0;
    if (miennes.some((r) => r.reussi && !r.aide)) return false;
    return miennes.length < 1 + REPRISES_REVISION;
  });
}

/** Des notions qui n'ont qu'une seule question : on ne la pose pas deux fois dans la même partie. */
const UNE_SEULE_QUESTION: ReadonlySet<string> = new Set(['hexagone']);

/** Les sortes des questions à poser : chaque notion restante une fois, puis on complète jusqu'à
 *  `minimum` questions en reprenant les notions de l'atelier dans l'ordre. */
export function planDuDepot(notions: readonly string[], restantes: readonly string[], minimum: number): string[] {
  const sorte = (n: string): string => n.split('.')[1]!;
  const plan = restantes.map(sorte);
  const variees = notions.map(sorte).filter((s) => !UNE_SEULE_QUESTION.has(s));
  // Il ne reste qu'une question unique, ratée la première fois : on la repose.
  const aRepeter = variees.length || plan.length ? variees : notions.map(sorte);
  for (let i = 0; aRepeter.length && plan.length < minimum; i++) plan.push(aRepeter[i % aRepeter.length]!);
  return plan;
}

/** Où en sont les devoirs du jour dans la séance : faits sur le total (0 sur 0 : pas de dépôt). */
export interface AvanceeDevoirs {
  faits: number;
  total: number;
}
export const devoirsFinis = (a: AvanceeDevoirs): boolean => a.faits >= a.total;
