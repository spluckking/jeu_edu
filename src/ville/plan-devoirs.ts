// Le plan des devoirs : les fiches envoyées par le parent (content/ville/programme.json, « fiches »),
// chacune avec le jour où elle est à rendre, étalées sur les jours qui restent. Rien n'est fixé
// d'avance : chaque jour, on regarde ce qui a vraiment été joué.
//   - une fiche se travaille plusieurs fois, à des jours espacés : 2 jours réussis (3 avant une
//     évaluation) et elle est sue ; ratée, elle revient dès le lendemain ;
//   - un jour sans jeu ne fait rien perdre : tout se décale, et on presse le pas si le temps manque ;
//   - une nouvelle fiche par jour, au plus 2 fiches par jour ;
//   - une évaluation se révise la veille, même si la fiche est sue.
// Le rêve reçoit l'état des fiches et la suite prévue (stats.json) ; il peut choisir lui-même les
// fiches du lendemain (preparation.devoirs). Sans lui, ce plan suffit.
// Pur : testé dans plan-devoirs.test.ts.

import { ajouterJours, ecartEnJours, jourDe, type Jour } from '../memoire/jours.ts';
import { notionDe, type Depot } from './depot.ts';

export interface Fiche {
  /** Minuscules, chiffres et tirets ; ne change jamais. */
  id: string;
  /** Le jour où la fiche est à rendre (ou le jour de l'évaluation). */
  pour: Jour;
  /** Le premier jour où elle peut être proposée ; les réponses d'avant ne comptent pas. */
  depuis: Jour;
  /** Pour le parent et pour le rêve. */
  titre: string;
  /** Ce que le forain annonce à l'enfant : « s ou ss ». */
  annonce: string;
  /** L'atelier (« phrases »), et ses notions (« phrases.nom »). */
  exercice: string;
  notions: string[];
  /** Une évaluation ce jour-là : plus de révisions, dont une la veille. */
  evaluation?: boolean;
  /** Validée par le parent : sans ça, l'enfant ne la voit pas. */
  valide: boolean;
}

/** Ce qu'il faut d'une ligne du journal. */
export interface ReponseDatee {
  instant: string;
  competence?: string;
  reussi: boolean;
  aide: boolean;
}

/** Au plus ce nombre de fiches par jour. */
export const FICHES_PAR_JOUR = 2;
/** Le rêve peut aller jusque-là. */
export const FICHES_DU_REVE = 3;
/** Un jour ne compte pour une fiche que si l'atelier a été fait en entier : au moins ce nombre de
 *  réponses (celui des questions d'un atelier). Sortir après une seule réponse ne compte pas. */
export const REPONSES_PAR_JOUR = 6;
/** Un jour est réussi à partir de 7 réponses justes sur 10. */
const REUSSITE = 0.7;
/** Une évaluation se commence plus tôt : elle passe avant les fiches à rendre dans ces jours-là. */
const AVANCE_EVALUATION = 4;
/** On n'enferme pas l'enfant : une fiche difficile s'arrête après ce nombre de jours en plus. */
const JOURS_EN_PLUS = 3;

export const passagesVoulus = (f: Fiche): number => (f.evaluation ? 3 : 2);

export interface EtatFiche {
  /** Les jours où toutes ses notions ont été vues, et si c'était réussi. */
  jours: Array<{ jour: Jour; reussi: boolean }>;
  /** Le nombre de jours réussis. */
  reussis: number;
  finie: boolean;
  /** Le prochain jour où elle devrait revenir (si elle n'est pas finie). */
  prochain: Jour;
}

/** L'état d'une fiche d'après ses jours déjà faits. */
function etatDepuisJours(f: Fiche, jours: Array<{ jour: Jour; reussi: boolean }>): EtatFiche {
  const reussis = jours.filter((j) => j.reussi).length;
  const dernier = jours.at(-1);
  const attente = !dernier ? 0 : !dernier.reussi ? 1 : reussis >= 2 ? 3 : 2;
  return {
    jours,
    reussis,
    finie: reussis >= passagesVoulus(f) || jours.length >= passagesVoulus(f) + JOURS_EN_PLUS,
    prochain: dernier ? ajouterJours(dernier.jour, attente) : f.depuis,
  };
}

/** L'état d'une fiche d'après le journal, jusqu'au jour donné (compris). */
export function etatFiche(f: Fiche, journal: readonly ReponseDatee[], jusquau: Jour): EtatFiche {
  const parJour = new Map<Jour, ReponseDatee[]>();
  /** Toutes les réponses du jour à l'atelier (il sert parfois plusieurs fiches à la fois). */
  const aLAtelier = new Map<Jour, number>();
  for (const r of journal) {
    if (!r.competence?.startsWith(`${f.exercice}.`)) continue;
    const jour = jourDe(new Date(r.instant));
    if (jour < f.depuis || jour > jusquau) continue;
    aLAtelier.set(jour, (aLAtelier.get(jour) ?? 0) + 1);
    if (!f.notions.includes(notionDe(r.competence))) continue;
    parJour.set(jour, [...(parJour.get(jour) ?? []), r]);
  }
  const jours = [...parJour]
    .filter(([jour, l]) => aLAtelier.get(jour)! >= REPONSES_PAR_JOUR && f.notions.every((n) => l.some((r) => notionDe(r.competence!) === n)))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([jour, l]) => ({ jour, reussi: l.filter((r) => r.reussi && !r.aide).length / l.length >= REUSSITE }));
  return etatDepuisJours(f, jours);
}

const urgence = (f: Fiche): Jour => (f.evaluation ? ajouterJours(f.pour, -AVANCE_EVALUATION) : f.pour);
const enCours = (f: Fiche, jour: Jour): boolean => f.valide && f.depuis <= jour && jour < f.pour;

/** Les fiches d'un jour, d'après l'état de chacune avant ce jour. */
function choisir(fiches: readonly Fiche[], etat: (f: Fiche) => EtatFiche, jour: Jour): Fiche[] {
  const possibles = fiches.filter((f) => enCours(f, jour)).map((f, i) => ({ f, i, e: etat(f) }));
  const choix = possibles.filter((x) => x.f.evaluation && ajouterJours(x.f.pour, -1) === jour).map((x) => x.f);
  const reste = possibles.filter((x) => !choix.includes(x.f) && !x.e.finie).sort((a, b) => (urgence(a.f) < urgence(b.f) ? -1 : urgence(a.f) > urgence(b.f) ? 1 : a.i - b.i));
  const nouvelles = reste.filter((x) => !x.e.jours.length);
  // À revoir : d'abord ce qui a été raté la dernière fois.
  const ratee = (e: EtatFiche): number => (e.jours.at(-1)?.reussi ? 1 : 0);
  const aRevoir = reste.filter((x) => x.e.jours.length && x.e.prochain <= jour).sort((a, b) => ratee(a.e) - ratee(b.e));
  // En retard : autant (ou plus) de fiches jamais vues que de jours avant de les rendre.
  const presse = nouvelles.some((x, i) => i + 1 >= ecartEnJours(jour, x.f.pour));
  const ordre = [...nouvelles.slice(0, presse ? 2 : 1), ...aRevoir].map((x) => x.f);
  return [...choix, ...ordre].slice(0, FICHES_PAR_JOUR);
}

/** Les fiches d'aujourd'hui : celles que le rêve a choisies, sinon celles du plan. Seul ce qui a
 *  été fait avant aujourd'hui compte : le choix ne bouge pas pendant la journée. */
export function fichesDuJour(fiches: readonly Fiche[], journal: readonly ReponseDatee[], jour: Jour, duReve: readonly string[] = []): Fiche[] {
  const veille = ajouterJours(jour, -1);
  const plan = choisir(fiches, (f) => etatFiche(f, journal, veille), jour);
  const choisies = [...new Set(duReve)].flatMap((id) => fiches.filter((f) => f.id === id && enCours(f, jour))).slice(0, FICHES_DU_REVE);
  if (!choisies.length) return plan;
  // La veille d'une évaluation, sa fiche reste, quoi que dise le rêve.
  const evaluations = plan.filter((f) => f.evaluation && ajouterJours(f.pour, -1) === jour && !choisies.includes(f));
  return [...evaluations, ...choisies].slice(0, FICHES_DU_REVE);
}

/** La suite prévue à partir d'un jour, si tout est joué et réussi. */
export function suitePrevue(fiches: readonly Fiche[], journal: readonly ReponseDatee[], depart: Jour, duReve: readonly string[] = []): Array<{ jour: Jour; fiches: string[] }> {
  const fin = fiches.filter((f) => f.valide).map((f) => f.pour).sort().at(-1);
  const etats = new Map(fiches.map((f) => [f.id, etatFiche(f, journal, ajouterJours(depart, -1))]));
  const suite: Array<{ jour: Jour; fiches: string[] }> = [];
  for (let jour = depart; fin && jour < fin; jour = ajouterJours(jour, 1)) {
    const duJour = jour === depart ? fichesDuJour(fiches, journal, jour, duReve) : choisir(fiches, (f) => etats.get(f.id)!, jour);
    for (const f of duJour) etats.set(f.id, etatDepuisJours(f, [...etats.get(f.id)!.jours, { jour, reussi: true }]));
    if (duJour.length) suite.push({ jour, fiches: duJour.map((f) => f.id) });
  }
  return suite;
}

/** Les fiches du jour, sous la forme d'un dépôt : elles passent en premier à la fête et comptent
 *  dans la séance du jour. */
export function depotDesFiches(duJour: readonly Fiche[], jour: Jour): Depot | undefined {
  if (!duJour.length) return undefined;
  return { jour, titre: duJour.map((f) => f.titre).join(' '), exercices: [...new Set(duJour.map((f) => f.exercice))], focus: [...new Set(duJour.flatMap((f) => f.notions))] };
}

/** Un exercice du jour est une révision si toutes ses fiches ont déjà été vues un autre jour. */
export function revisionDesFiches(duJour: readonly Fiche[], journal: readonly ReponseDatee[], jour: Jour, exercice: string): boolean {
  const siennes = duJour.filter((f) => f.exercice === exercice);
  return siennes.length > 0 && siennes.every((f) => etatFiche(f, journal, ajouterJours(jour, -1)).jours.length > 0);
}

/** Pour le rêve et pour le parent : l'état des fiches encore à rendre, et la suite prévue à partir de demain. */
export function bilanDesFiches(fiches: readonly Fiche[], journal: readonly ReponseDatee[], jour: Jour): { fiches: unknown[]; suite: Array<{ jour: Jour; fiches: string[] }> } {
  return {
    fiches: fiches
      .filter((f) => f.valide && jour <= f.pour)
      .map((f) => {
        const e = etatFiche(f, journal, jour);
        return { id: f.id, titre: f.titre, pour: f.pour, evaluation: Boolean(f.evaluation), notions: f.notions, jours: e.jours, reussis: e.reussis, voulus: passagesVoulus(f), finie: e.finie, prochain: e.prochain };
      }),
    suite: suitePrevue(fiches, journal, ajouterJours(jour, 1)),
  };
}
