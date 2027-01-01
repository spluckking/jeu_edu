// La fête foraine dans la ville : les cinq stands de révision et les trois manèges du jeu
// d'avant, au même endroit (à l'est, après le pont). Chaque jour, seulement 3 exercices (voir
// fete-du-jour.ts) : devoirs d'abord, puis un point faible, puis un exercice réussi qui revient
// plus difficile ; les forains sans exercice se reposent (on peut jouer chez eux pour le plaisir). Les stands gardent exactement leur
// déroulé (cartes de manche, mémoire des révisions, journal pour le rêve) et écrivent dans la
// sauvegarde du jeu d'avant : rien de ce que l'enfant a appris n'est perdu, et le rêve continue
// de lire le même journal. Pas d'euros à la fête : chaque forain a son travail du jour ; fini, il
// part aider à construire l'attraction et propose le mode « pour le plaisir ». Quand les cinq ont
// fini, les manèges ouvrent. L'attraction se termine par le grand défi de son forain, à partir du
// vendredi midi (voir attraction.ts).

import { chargerContenus, lireContenu, type Contenu, type Element, type TypeContenu } from '../contenus/contenus.ts';
import { jouerDetente, type SuiviDetente } from '../detente/jeux.ts';
import type { Plateau } from '../detente/scene-manege.ts';
import { compter, objectif, type IdManege, uniteDe } from '../detente/objectifs.ts';
import { apresReponse, palierAJouer } from '../memoire/maitrise.ts';
import { maitriseDe, paliersDe } from './maitrise-fete.ts';
import { METIERS, PROPOSITIONS } from '../histoire/lecture.ts';
import { jourDe, type Jour } from '../memoire/jours.ts';
import { avancer, elementEnCours, enregistrer, estRattrapage, etatNeuf, mancheFinie, melanger, nouvelleManche, revisionsDuJour, type ElementSuivi, type Manche, type Revisions } from '../memoire/moteur.ts';
import { DEFIS_PAR_SEANCE, HEURES_PAR_SEANCE, journeeNeuve, PECHES_PAR_SEANCE, type Journee } from '../recompenses/recompenses.ts';
import { ordonner } from '../reve/preparation.ts';
import { sauvegardeNeuve, type Sauvegarde } from '../sauvegarde/format.ts';
import { ecrireSauvegarde, lireSauvegarde } from '../sauvegarde/stockage.ts';
import type { Fete, IdStand } from '../scene/fete.ts';
import { bruitage, reglerVolumes } from '../son/bruitages.ts';
import { musique } from '../son/musique.ts';
import { dire, direEnregistre, reglerVoix, reglerVolumeVoix } from '../son/voix.ts';
import { chamboule } from '../stands/chamboule.ts';
import { confiserie } from '../stands/confiserie.ts';
import { creerDefis } from '../stands/defis.ts';
import { creerHorloge } from '../stands/horloge.ts';
import { creerPeche } from '../stands/peche.ts';
import type { Paire } from '../exercices/homophones.ts';
import type { JeuDeStand } from '../stands/stand.ts';
import { cacherLeTempsDeRelire, noterAttention } from '../ui/attention.ts';
import { confettis } from '../ui/confettis.ts';
import fete from '../../content/ville/fete.json';
import { demanderUnPrenom } from '../ui/prenom.ts';
import { aAvanceCetteNuit, aDejaManque, chantierOuvert, compterJournee, epreuveOuverte, passerEpreuve, problemesDeLEpreuve, type EtatAttraction } from './attraction.ts';
import type { PointInteret } from './dictee-ville.ts';
import { carte, confirmerLaSortie, creer } from './interface.ts';
import { fichierForain } from './voix-forains.ts';
import { avecPrenom } from './prenom-ecrit.ts';
import { brouillonDisponible } from './brouillon.ts';
import { jouerAtelier, sansFaute } from '../essais/stand-vue.ts';
import { apresQuestion, atelierFini, questionsRestantes, type TravailDuJour } from './atelier-du-jour.ts';
import { depotDuJour, focusDuJour, prioritaireDuJour, programme, revisionDuDepot, semaineDuJour, STANDS_FETE, type AtelierDuJour } from './programme.ts';
import { arriveesDesDepots, notionsDuDepot, notionsRestantes, planDuDepot, type AvanceeDevoirs, type Depot } from './depot.ts';
import { depotDesFiches, fichesDuJour, revisionDesFiches, type Fiche } from './plan-devoirs.ts';
import { brancherJournal } from '../stats/noter.ts';
import { statistiques } from '../stats/stats.ts';
import { corps as atelierCorps, phrases as atelierPhrases, questionsDuPlan, revisionDeLaGrammaire, revisionDuCorps, STANDS_ESSAI, type Question, type StandEssai } from '../essais/stands-essai.ts';
import { ATELIERS } from '../reve/preparation.ts';
import { estHabituel, exercicesDuJour, type ExerciceDuJour, type IdExercice } from './fete-du-jour.ts';
import { finDeSeanceSiFinie } from './demandes-ville.ts';

export interface ContexteFete {
  points: PointInteret[];
  occupe(oui: boolean): void;
  /** Où sont les stands et les manèges dans la ville. */
  stands: Record<IdStand, { x: number; z: number }>;
  maneges: Record<IdManege, { x: number; z: number }>;
  /** Où se tient le forain de l'attraction. */
  forainAttraction: { x: number; z: number };
  /** Le moteur 3D et le personnage, prêtés aux manèges. */
  plateau: Plateau;
  /** L'état de l'attraction, gardé avec la ville. */
  etat(): EtatAttraction;
  changer(e: EtatAttraction): void;
  /** Quelque chose a changé à la fête : forains à replacer, chantier à redessiner (festif : elle
   *  vient d'être terminée). */
  majFete(festif?: boolean): void;
  /** La prochaine attraction de la liste, après celle-ci (ou null). */
  suivante(id: string): string | null;
}

const aujourdhui = (): Jour => jourDe(new Date());

// --- La sauvegarde du jeu d'avant, partagée ------------------------------------------------------
let sauvegarde: Sauvegarde;
let ecriture: Promise<void> = Promise.resolve();
/** Pendant le remplacement par une copie de secours, plus rien n'écrit l'ancienne sauvegarde. */
let remplacement = false;
function sauver(): void {
  if (remplacement) return;
  const copie = structuredClone(sauvegarde);
  ecriture = ecriture.then(() => ecrireSauvegarde(copie)).catch((e: unknown) => console.error(e));
}

let contenus: Contenu[] = [];
const elements = new Map<string, Element>();

function nom(id: IdStand): string {
  return sauvegarde.forains[id] ?? PROPOSITIONS[id]?.[0] ?? METIERS[id];
}

function suivis(type: TypeContenu): ElementSuivi[] {
  const arrivees = new Map<string, Jour[]>();
  for (const c of contenus) {
    if (c.type !== type) continue;
    const jour = sauvegarde.arrivees[c.id];
    if (!jour) continue;
    for (const e of c.elements) arrivees.set(e.id, [...(arrivees.get(e.id) ?? []), jour]);
  }
  return [...arrivees].map(([id, jours]) => ({ id, arrivees: jours }));
}
const revisions = (jeu: JeuDeStand): Revisions => revisionsDuJour(aujourdhui(), suivis(jeu.type), sauvegarde.etats);
const journee = (): Journee => (sauvegarde.journees[aujourdhui()] ??= journeeNeuve());
function restants(j: JeuDeStand): number | null {
  if (j.type === 'defi') return Math.max(0, DEFIS_PAR_SEANCE - journee().defis);
  if (j.type === 'heure') return Math.max(0, HEURES_PAR_SEANCE - (journee().heures ?? 0));
  if (j.type === 'homophone') return Math.max(0, PECHES_PAR_SEANCE - (journee().peches ?? 0));
  return null;
}

// Les stands réagissent dans la scène de la fête d'avant ; ici, un simple bruitage suffit.
const feteMuette = new Proxy({}, { get: () => () => undefined }) as unknown as Fete;

let jeux: Record<IdStand, JeuDeStand>;

// --- Le panneau du stand (les mêmes éléments que dans le jeu d'avant, mêmes styles) -------------
type TypeManche = 'semaine' | 'memoire' | 'libre' | 'defis' | 'epreuve';
const NOMS: Record<TypeManche, string> = { semaine: 'Cette semaine', memoire: 'Mémoire', libre: 'Pour le plaisir', defis: 'Défis du jour', epreuve: 'Le grand défi' };

const PANNEAU = `
<section class="stand stand-ville" hidden aria-live="polite">
  <header class="stand-tete">
    <button class="bouton-retour" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>La fête</button>
    <p class="manche-nom"></p>
  </header>
  <ol class="progres" aria-label="Progression de la manche"></ol>
  <div class="carte-manche" hidden>
    <p class="carte-titre"></p>
    <p class="carte-texte"></p>
    <button class="bouton-principal carte-bouton" type="button"></button>
    <button class="bouton-secondaire carte-retour" type="button" hidden>Retour à la fête</button>
  </div>
  <div class="exercice" hidden>
    <div class="question-ligne">
      <p class="question"></p>
      <button class="bouton-rond ecouter" type="button" aria-label="Écouter la question"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16 9a4 4 0 0 1 0 6" /></svg></button>
      <button class="bouton-rond ecouter bouton-indice" type="button" aria-label="Un indice" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z" /></svg></button>
    </div>
    <p class="indice" hidden></p>
    <p class="correction" hidden></p>
    <div class="clavier"></div>
    <button class="bouton-principal continuer" type="button" hidden>Continuer</button>
  </div>
</section>`;

let ui: Record<string, HTMLElement> & { stand: HTMLElement };
let ctx: ContexteFete;
let jeu: JeuDeStand = chamboule;
let manche: Manche | null = null;
let typeManche: TypeManche = 'libre';
let saisie = '';
let niveauIndice = 0;
let debutQuestion = 0;
let attente = false;
/** Deux réponses au hasard d'affilée : la question suivante cache le clavier le temps de la lire. */
let verrouProchaine = false;
let ouvert = false;

const q = <T extends HTMLElement>(sel: string): T => ui.stand.querySelector(sel) as T;

function prochaineManche(j: JeuDeStand = jeu): TypeManche {
  if (auRepos(j.id)) return 'libre';
  const reste = restants(j);
  if (reste !== null) return reste > 0 ? 'defis' : 'libre';
  const r = revisions(j);
  if (r.semaine.length) return 'semaine';
  if (r.memoire.length) return 'memoire';
  return 'libre';
}
const elementsDuStand = (): string[] => [...elements.values()].filter((e) => e.type === jeu.type).map((e) => e.id);

/** Les fiches de devoirs d'aujourd'hui (voir plan-devoirs.ts), choisies avec les exercices du jour. */
const fichesDAujourdhui = (): Fiche[] => (journee().fiches ?? []).flatMap((id) => (programme.fiches ?? []).filter((f) => f.id === id && f.valide));
/** Les devoirs d'aujourd'hui : ceux envoyés aujourd'hui, et les fiches du plan. */
function devoirsDAujourdhui(): Depot | undefined {
  const jour = aujourdhui();
  const liste = [depotDuJour(programme, jour, sauvegarde.arrivees), depotDesFiches(fichesDAujourdhui(), jour)].filter((d) => d !== undefined);
  if (liste.length < 2) return liste[0];
  return { jour, titre: liste.map((d) => d.titre).join(' '), exercices: [...new Set(liste.flatMap((d) => d.exercices))], focus: [...new Set(liste.flatMap((d) => d.focus))] };
}

/** Les fiches du jour pour la Gazette (le choix du jour est fait ici s'il ne l'est pas encore), et ce
 *  qu'annoncent les autres. */
export function devoirsPourLaGazette(): { fiches: Fiche[]; autres: string[] } {
  exercicesFete();
  const fiches = fichesDAujourdhui();
  return { fiches, autres: (programme.fiches ?? []).filter((f) => f.valide && !fiches.includes(f)).map((f) => f.annonce) };
}

/** Les 3 exercices du jour : choisis à la première visite du jour, puis gardés pour la journée. */
function exercicesFete(): ExerciceDuJour[] {
  const j = journee();
  const jour = aujourdhui();
  // La préparation du rêve arrive souvent juste après l'ouverture du jeu : si le choix du jour a
  // été fait sans elle et que l'enfant n'a encore rien fait à la fête, on le refait avec elle.
  const prepDuJour = sauvegarde.preparation?.jour === jour;
  const rienFait = !sauvegarde.journal.some((r) => r.manche !== 'ville' && jourDe(new Date(r.instant)) === jour && (STANDS_FETE as readonly string[]).includes(r.stand));
  // Des devoirs arrivés avec une mise à jour, après le premier choix du jour : on refait le choix
  // pour que tous les devoirs envoyés aujourd'hui y soient.
  // Les devoirs reçus aujourd'hui par la tablette (voir depot.ts) : notés une fois pour toutes.
  const nouvelles = arriveesDesDepots(programme.depots ?? [], jour, sauvegarde.arrivees);
  if (Object.keys(nouvelles).length) sauvegarde.arrivees = { ...sauvegarde.arrivees, ...nouvelles };
  // Les fiches du plan : choisies une fois par jour, d'après ce qui a été fait les jours d'avant (et
  // refaites avec le choix du rêve, s'il arrive avant le premier exercice).
  if (!j.fiches || (prepDuJour && !j.exercicesAvecReve && rienFait)) {
    j.fiches = fichesDuJour(programme.fiches ?? [], sauvegarde.journal, jour, prepDuJour ? (sauvegarde.preparation?.devoirs ?? []) : []).map((f) => f.id);
  }
  const depot = devoirsDAujourdhui();
  const depotManquant = Boolean(depot && j.exercices && depot.exercices.some((x) => !j.exercices!.some((c) => c.exercice === x)) && j.exercices.length < STANDS_FETE.length);
  if (j.exercices && !(prepDuJour && !j.exercicesAvecReve && rienFait) && !depotManquant) return j.exercices as ExerciceDuJour[];
  const semaine = semaineDuJour(programme, jour);
  const ontDuTravail = (id: IdStand): boolean => {
    const r = revisions(jeux[id]);
    return r.semaine.length + r.memoire.length > 0;
  };
  // Les devoirs : les mots ou les calculs arrivés cette semaine, et les ateliers du programme.
  const devoirs: IdExercice[] = [];
  if (revisions(jeux.confiserie).semaine.length) devoirs.push('mots');
  if (revisions(jeux.chamboule).semaine.length) devoirs.push('tables');
  for (const a of Object.values(semaine?.ateliers ?? {})) if (a) devoirs.push(a);
  for (const x of semaine?.exercices ?? []) devoirs.push(x as IdExercice);
  const possibles: IdExercice[] = [
    ...(ontDuTravail('chamboule') ? (['tables'] as const) : []),
    ...(ontDuTravail('confiserie') ? (['mots'] as const) : []),
    'calcul',
    'heure',
    'homophones',
    ...ATELIERS,
  ];
  const stats = statistiques(sauvegarde.journal, jour);
  const historique: Partial<Record<IdExercice, { recents: { total: number; justes: number }; dernier: Jour }>> = {};
  for (const x of possibles) {
    const s = stats[x];
    if (s) historique[x] = { recents: s.recents, dernier: s.dernier };
  }
  const prep = sauvegarde.preparation;
  const duReve = prep?.jour === jour ? (Object.values(prep.ateliers ?? {}) as IdExercice[]) : [];
  j.exercicesAvecReve = prepDuJour;
  const prioritaire = prioritaireDuJour(programme, jour) as IdExercice | undefined;
  j.exercices = exercicesDuJour({
    devoirs,
    possibles,
    historique,
    duReve,
    hasard: Math.random,
    standsEteints: sauvegarde.reglages.standsEteints,
    ...(prioritaire ? { prioritaire } : {}),
    ...(depot ? { depot: depot.exercices as IdExercice[] } : {}),
  });
  sauver();
  return j.exercices as ExerciceDuJour[];
}
/** Pour l'espace parent : refaire les exercices de la fête aujourd'hui (les mêmes 3 exercices ; ce
 *  qui a été gagné reste, et le bonus de fin de séance n'est pas redonné). */
export function refaireLesExercicesDuJour(): void {
  const j = sauvegarde.journees[aujourdhui()];
  if (!j) return;
  sauvegarde.journees[aujourdhui()] = { ...j, defis: 0, heures: 0, peches: 0, ateliers: {}, ajoutees: {}, depotDepuis: new Date().toISOString() };
  sauver();
  ctx.majFete();
}
/** Pour l'espace parent : les 3 exercices de la fête aujourd'hui, et le niveau de chaque atelier. */
export function feteDuJour(): { exercices: ExerciceDuJour[]; niveaux: Record<string, number> } | null {
  if (!sauvegarde || !jeux) return null;
  return { exercices: exercicesFete(), niveaux: Object.fromEntries(ATELIERS.map((a) => [a, niveauAtelier(a)])) };
}
/** L'exercice de ce forain aujourd'hui (undefined : il se repose). */
const exerciceDe = (id: IdStand): ExerciceDuJour | undefined => (sauvegarde && jeux ? exercicesFete().find((e) => e.stand === id) : undefined);
/** Ce forain se repose aujourd'hui (pas d'exercice pour lui). */
const auRepos = (id: IdStand): boolean => Boolean(sauvegarde && jeux) && !exerciceDe(id);

/** L'atelier du stand aujourd'hui (un des exercices du jour), ou null. */
const atelierDe = (id: IdStand): AtelierDuJour | null => {
  const e = exerciceDe(id);
  if (!e || estHabituel(e.exercice)) return null;
  const atelier = STANDS_ESSAI.find((a) => a.id === e.exercice);
  if (!atelier) return null;
  return { atelier, n: programme.questionsParStand, focus: [...new Set([...(devoirsDAujourdhui()?.focus ?? []), ...focusDuJour(programme, aujourdhui(), sauvegarde.preparation ?? null, sauvegarde.arrivees)])], source: e.raison === 'devoirs' || e.raison === 'depot' ? 'devoirs' : 'reve' };
};
const travailDe = (id: IdStand): TravailDuJour => ({ comptees: journee().ateliers?.[id] ?? 0, ajoutees: journee().ajoutees?.[id] ?? 0 });

/** Un atelier des devoirs envoyés aujourd'hui (le dépôt) : ses notions, celles qui restent, et si
 *  c'est une révision (les mêmes devoirs déjà envoyés un autre jour). Voir depot.ts. */
interface AtelierDuDepot {
  notions: string[];
  restantes: string[];
  revision: boolean;
}
function depotDe(id: IdStand): AtelierDuDepot | null {
  const e = exerciceDe(id);
  if (!e || e.raison !== 'depot' || estHabituel(e.exercice)) return null;
  const atelier = STANDS_ESSAI.find((a) => a.id === e.exercice);
  const depot = devoirsDAujourdhui();
  if (!atelier || !depot) return null;
  const jour = aujourdhui();
  const depuis = journee().depotDepuis ?? '';
  const reponses = sauvegarde.journal.filter((r) => r.element === atelier.id && r.manche === 'programme' && jourDe(new Date(r.instant)) === jour && r.instant >= depuis);
  const notions = notionsDuDepot(atelier.id, Object.keys(atelier.sortes), depot.focus);
  const revision = revisionDuDepot(programme, jour, atelier.id, sauvegarde.arrivees) || revisionDesFiches(fichesDAujourdhui(), sauvegarde.journal, jour, atelier.id);
  return { notions, restantes: notionsRestantes(notions, reponses, revision), revision };
}

/** Les questions prévues aujourd'hui à cet atelier. */
const questionsPrevues = (a: AtelierDuJour, d: AtelierDuDepot | null): number => (d ? planDuDepot(d.notions, d.notions, a.n).length : a.n);

/** Pour le code du jour : les exercices de la fête finis, sur le total. */
export function avanceeAteliers(): { faits: number; total: number } {
  const exercices = sauvegarde && jeux ? exercicesFete() : [];
  // Pas encore chargée : rien n'est fini.
  return exercices.length ? { faits: exercices.filter((e) => standFini(e.stand)).length, total: exercices.length } : { faits: 0, total: 1 };
}
/** Le temps de jeu de la journée, en secondes, et l'annonce du code (code-du-jour.ts). */
export const tempsDuJour = (): number => (sauvegarde ? (journee().secondes ?? 0) : 0);
let pasEnregistre = 0;
export function ajouterDuTemps(secondes: number, enregistrer = false): void {
  if (!sauvegarde) return;
  const j = journee();
  j.secondes = (j.secondes ?? 0) + secondes;
  pasEnregistre += secondes;
  if (pasEnregistre < 30 && !(enregistrer && pasEnregistre)) return;
  pasEnregistre = 0;
  sauver();
}
export const codeDejaMontre = (): boolean => Boolean(sauvegarde && journee().codeMontre);
export function noterCodeMontre(): void {
  journee().codeMontre = true;
  sauver();
}

/** Pour la séance du jour : les exercices des devoirs envoyés aujourd'hui, faits sur le total
 *  (0 sur 0 sans dépôt). */
export function avanceeDevoirs(): AvanceeDevoirs {
  if (!sauvegarde || !jeux) return { faits: 0, total: 0 };
  const duDepot = exercicesFete().filter((e) => e.raison === 'depot');
  return { faits: duDepot.filter((e) => standFini(e.stand)).length, total: duDepot.length };
}
const niveauAtelier = (id: string): number => maitriseDe(sauvegarde, id).palier;

// --- Les paliers (voir src/memoire/maitrise.ts) ----------------------------------------------------
/** La question en cours de chaque stand à paliers : son palier, si c'est un défi, et si elle a déjà
 *  compté (une deuxième tentative sur la même question ne compte pas). */
const tirages: Record<string, { palier: number; defi: boolean; comptee: boolean }> = {};
/** Le palier de la prochaine question (de temps en temps, un défi du palier au-dessus). */
function tirerPalier(id: string): number {
  const t = palierAJouer(maitriseDe(sauvegarde, id), paliersDe(id), Math.random);
  tirages[id] = { ...t, comptee: false };
  return t.palier;
}
/** Une réponse : la maîtrise de l'exercice avance (juste : du premier coup, sans aide). */
function noterMaitrise(id: string, juste: boolean, defi: boolean): void {
  sauvegarde.maitrise = { ...sauvegarde.maitrise, [id]: apresReponse(maitriseDe(sauvegarde, id), paliersDe(id), { juste, defi }, aujourdhui()) };
}
function noterQuestion(id: string, juste: boolean): void {
  const t = tirages[id];
  if (t?.comptee) return;
  noterMaitrise(id, juste, t?.defi ?? false);
  if (t) t.comptee = true;
}

/** Une révision complète (avant une évaluation), lancée par le parent : toutes les questions de
 *  la leçon, chacune une fois ; une question ratée revient à la fin. Elle ne compte pas dans le
 *  travail du jour, mais elle va dans le journal (statistiques, rêve). */
async function revisionComplete(atelier: StandEssai, stand: IdStand, titre: string, questions: Question[]): Promise<void> {
  ctx.occupe(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  // Une question ratée revient une fois, à la fin.
  const revenues = new Set<Question>();
  await jouerAtelier(f, atelier, {
    titre,
    questions,
    sortie: fete.atelierRetour,
    reprise: (question) => question,
    noter: (question, r) => {
      sauvegarde.journal.push({ instant: new Date().toISOString(), stand, manche: 'libre', element: atelier.id, reponse: r.reponse, reussi: r.premierCoup, aide: r.aide, duree: r.duree, competence: question.competence });
      sauver();
      if (sansFaute(r) || revenues.has(question)) return false;
      revenues.add(question);
      return true;
    },
  });
  f.remove();
  ctx.occupe(false);
}
export const revisionCompleteDuCorps = (): Promise<void> => revisionComplete(atelierCorps, 'chamboule', 'La grande révision du corps', revisionDuCorps(Math.random));
export const revisionCompleteDeLaGrammaire = (): Promise<void> => revisionComplete(atelierPhrases, 'chantier', 'La grande révision de la grammaire', revisionDeLaGrammaire(Math.random));

/** Ce forain a-t-il fini son travail du jour ? (un forain au repos n'en a pas) */
export const standFini = (id: IdStand): boolean => {
  if (!jeux) return false;
  if (auRepos(id)) return true;
  const a = atelierDe(id);
  if (!a) return prochaineManche(jeux[id]) === 'libre';
  const d = depotDe(id);
  return atelierFini(travailDe(id), questionsPrevues(a, d), d?.restantes.length);
};
/** Le nom d'un stand aujourd'hui (son atelier, s'il en a un). */
const titreDuStand = (id: IdStand): string => `${atelierDe(id)?.atelier.titre ?? jeux[id].titre} de ${nom(id)}`;

/** Un stand qui a un atelier aujourd'hui : ses questions du jour, puis « pour le plaisir ». */
async function ouvrirAtelier(id: IdStand): Promise<void> {
  const a = atelierDe(id)!;
  // Les devoirs envoyés aujourd'hui : chaque notion qui reste, une question chacune (voir depot.ts).
  const d = depotDe(id);
  const m = maitriseDe(sauvegarde, a.atelier.id);
  // Le palier de l'atelier, et de temps en temps un défi du palier au-dessus (jamais la 1re question).
  const niveau = (rang: number): number => (rang === 0 ? m.palier : palierAJouer(m, paliersDe(a.atelier.id), Math.random).palier);
  const prevues = questionsPrevues(a, d);
  const reste = questionsRestantes(travailDe(id), prevues, d?.restantes.length);
  ctx.occupe(true);
  bruitage.ouverture();
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  const titre = titreDuStand(id);
  // Les fiches du jour : le forain dit ce qu'on travaille (« s ou ss »), pas tout ce que fait son stand.
  const annonces = fichesDAujourdhui().filter((x) => x.exercice === a.atelier.id).map((x) => x.annonce);
  const consigne = d && annonces.length ? fete.atelierFiches.replace('{liste}', annonces.join(', ')) : a.atelier.consigne;
  const phrase = d ? (d.revision ? fete.atelierRevision : fete.atelierDepot) : fete.atelier;
  const texte = reste ? avecPrenom(phrase.replace('{n}', String(reste)).replace('{consigne}', consigne)) : avecPrenom(fete.finiAujourdhui);
  // Pas de voix enregistrée pour la phrase de l'atelier : le forain salue, simplement.
  if (reste) saluer(id);
  else parlerForain(id, fete.finiAujourdhui);
  const choix = await carte(f, titre, texte, reste ? [fete.atelierPartir, fete.atelierPlusTard] : [fete.atelierPlaisir, fete.atelierRetour]);
  if (choix === 0) {
    musique.demarrer(id);
    const typeManche = reste ? 'programme' : 'libre';
    await jouerAtelier(f, a.atelier, {
      titre,
      // Les devoirs du jour : d'abord une question par notion encore à voir.
      questions: d && reste ? questionsDuPlan(a.atelier, planDuDepot(d.notions, d.restantes, reste), Math.random, niveau) : a.atelier.questions(Math.random, reste || a.n, a.focus, niveau),
      sortie: fete.atelierRetour,
      noter: (question, r) => {
        sauvegarde.journal.push({ instant: new Date().toISOString(), stand: id, manche: typeManche, element: a.atelier.id, reponse: r.reponse, reussi: r.premierCoup, aide: r.aide, duree: r.duree, competence: question.competence });
        // La maîtrise avance à chaque question (pas seulement en fin de partie).
        noterMaitrise(a.atelier.id, r.premierCoup && !r.aide, question.palier > maitriseDe(sauvegarde, a.atelier.id).palier);
        // Une erreur ne compte pas dans le travail du jour : une question s'ajoute. Pour le plaisir, non.
        let plusUne = false;
        if (reste) {
          const suite = apresQuestion(travailDe(id), sansFaute(r), prevues);
          plusUne = suite.plusUne;
          const j = journee();
          j.ateliers = { ...j.ateliers, [id]: suite.travail.comptees };
          j.ajoutees = { ...j.ajoutees, [id]: suite.travail.ajoutees };
        }
        sauver();
        return plusUne;
      },
    });
    musique.arreter();
    // Le travail du jour fini : le merci du forain, qui part aider à l'attraction.
    if (reste && standFini(id)) {
      parlerForain(id, fete.apresUneManche);
      await carte(f, 'Bravo !', avecPrenom(fete.apresUneManche), [fete.atelierRetour]);
      verifierLaJournee();
      ctx.majFete();
      // Les derniers devoirs du jour : la séance est peut-être finie.
      if (d) await finDeSeanceSiFinie(f);
    }
  }
  f.remove();
  ctx.occupe(false);
}
/** Les cinq forains ont-ils fini ? (les manèges ouvrent, le chantier avance) */
export const toutFini = (): boolean => Boolean(jeux) && (Object.keys(jeux) as IdStand[]).every(standFini);

/** Un forain parle, avec sa voix (enregistrée à l'avance). */
const parlerForain = (forain: string, texte: string): void => direEnregistre(fichierForain(forain, texte), texte);
function saluer(id: IdStand): void {
  const phrases = fete.salutations[id];
  const p = phrases[Math.floor(Math.random() * phrases.length)];
  if (p) parlerForain(id, p);
}

/** Si les cinq forains ont fini, la journée compte pour le chantier (une fois par jour). */
function verifierLaJournee(): void {
  if (!toutFini()) return;
  const avant = ctx.etat();
  const apres = compterJournee(avant, aujourdhui());
  if (apres !== avant) ctx.changer(apres);
}

/** La carte d'un forain qui a fini sa journée (merci : il vient juste de finir). */
function carteFini(merci: boolean): void {
  typeManche = 'libre';
  const repos = !merci && auRepos(jeu.id);
  q('.exercice').hidden = true;
  q('.carte-manche').hidden = false;
  q('.progres').replaceChildren();
  q('.manche-nom').textContent = '';
  q('.carte-titre').textContent = merci ? 'Bravo !' : `${jeu.titre} de ${nom(jeu.id)}`;
  const texte = merci ? fete.apresUneManche : repos ? fete.repos : fete.finiAujourdhui;
  q('.carte-texte').textContent = avecPrenom(texte);
  parlerForain(jeu.id, texte);
  q('.carte-bouton').textContent = 'Jouer';
  // Juste après le merci, le forain part aider : on rejouera une autre fois.
  q('.carte-bouton').hidden = merci;
  q('.carte-retour').textContent = 'Retour à la fête';
  (q('.carte-bouton') as HTMLButtonElement).disabled = elementsDuStand().length === 0;
  q('.carte-retour').hidden = false;
}

function montrerCarte(type: TypeManche, apresUneManche: boolean): void {
  q('.carte-bouton').hidden = false;
  typeManche = type;
  q('.exercice').hidden = true;
  q('.carte-manche').hidden = false;
  q('.progres').replaceChildren();
  q('.manche-nom').textContent = '';
  const r = revisions(jeu);
  const nombre = type === 'defis' ? (restants(jeu) ?? 0) : Math.min(type === 'semaine' ? r.semaine.length : type === 'memoire' ? r.memoire.length : 8, 8);
  q('.carte-titre').textContent = apresUneManche ? 'Bravo !' : `${jeu.titre} de ${nom(jeu.id)}`;
  const texte =
    type === 'libre'
      ? 'Tout est révisé ici pour aujourd’hui. Tu peux jouer pour le plaisir.'
      : type === 'defis'
        ? `${nom(jeu.id)} te lance ${jeu.unite(nombre)}.`
        : type === 'semaine'
          ? `Manche « Cette semaine » : ${jeu.unite(nombre)}.`
          : `Manche « Mémoire » : ${jeu.unite(nombre)} pour ne pas oublier.`;
  q('.carte-texte').textContent = avecPrenom(texte);
  q('.carte-bouton').textContent = type === 'libre' ? 'Jouer' : 'C’est parti !';
  (q('.carte-bouton') as HTMLButtonElement).disabled = elementsDuStand().length === 0;
  // Le forain propose sa manche : on peut revenir plus tard.
  q('.carte-retour').textContent = apresUneManche ? 'Retour à la fête' : 'Plus tard';
  q('.carte-retour').hidden = false;
}

function lancerManche(): void {
  const r = revisions(jeu);
  const ids =
    typeManche === 'epreuve'
      ? Array.from({ length: problemesDeLEpreuve(ctx.etat()) }, (_, i) => `defi-${i}`)
      : typeManche === 'semaine'
        ? r.semaine
        : typeManche === 'memoire'
          ? r.memoire
          : typeManche === 'defis'
            ? elementsDuStand().slice(0, restants(jeu) ?? 0)
            : elementsDuStand();
  reussisEpreuve = 0;
  totalEpreuve = ids.length;
  musique.demarrer(typeManche === 'epreuve' ? 'chantier' : jeu.id);
  const focus = sauvegarde.preparation?.focus ?? [];
  const choisis = focus.length && typeManche !== 'epreuve' ? ordonner(melanger(ids, Math.random), focus).slice(0, 8) : ids;
  manche = nouvelleManche(choisis, Math.random);
  q('.carte-manche').hidden = true;
  q('.exercice').hidden = false;
  q('.manche-nom').textContent = NOMS[typeManche];
  q('.progres').replaceChildren(...Array.from({ length: manche.total }, () => document.createElement('li')));
  poserQuestion();
}

const elementCourant = (): Element | undefined => {
  const id = manche ? elementEnCours(manche) : undefined;
  return id ? elements.get(id) : undefined;
};

function afficher(etat: 'saisie' | 'juste' | 'faux'): void {
  const e = elementCourant();
  if (!e) return;
  q('.question').replaceChildren(...jeu.afficher(e, saisie, etat));
  const v = q('.clavier').querySelector<HTMLButtonElement>('.valider');
  if (v) v.disabled = saisie.trim() === '';
}

function majProgres(): void {
  if (!manche) return;
  const faits = manche.faits.length;
  const enCours = !mancheFinie(manche);
  q('.progres').querySelectorAll('li').forEach((li, i) => (li.className = i < faits ? 'fait' : i === faits && enCours ? 'courant' : ''));
}

function poserQuestion(): void {
  const e = elementCourant();
  if (!manche || !e) return;
  jeu.preparer(e);
  saisie = '';
  niveauIndice = 0;
  attente = false;
  q('.question-ligne').className = 'question-ligne';
  q('.correction').hidden = true;
  q('.indice').hidden = true;
  q('.bouton-indice').hidden = jeu.indice(e, 1) === null;
  q('.continuer').hidden = true;
  q('.clavier').hidden = false;
  afficher('saisie');
  majProgres();
  debutQuestion = performance.now();
  jeu.ecouter(e);
  if (verrouProchaine) {
    verrouProchaine = false;
    attente = true;
    void cacherLeTempsDeRelire(q('.clavier'), q('.indice'), q('.question').textContent ?? '', false).then(() => {
      q('.indice').hidden = true;
      attente = false;
      debutQuestion = performance.now();
    });
  }
}

function toucher(touche: string): void {
  if (attente || !manche) return;
  bruitage.touche();
  if (touche === 'effacer') saisie = saisie.slice(0, -1);
  else if (touche === 'valider') return valider();
  else saisie = jeu.saisir(saisie, touche);
  afficher('saisie');
}

function valider(): void {
  const e = elementCourant();
  if (!manche || !e || saisie.trim() === '') return;
  attente = true;
  const reponse = saisie.trim();
  const reussi = jeu.verifier(e, reponse);
  const aide = niveauIndice > 0;
  const duree = Math.round(performance.now() - debutQuestion);
  // Lire avant de répondre (pas pour les mots de la dictée, qu'on écoute et qu'on écrit).
  if (jeu.type !== 'mots' && typeManche !== 'epreuve' && noterAttention(reussi && !aide, duree, q('.question').textContent ?? '').verrou) verrouProchaine = true;
  // Le grand défi ne touche ni aux niveaux, ni à la mémoire, ni au journal du jeu d'avant.
  if (typeManche === 'epreuve') return validerEpreuve(reussi);
  if (jeu.type === 'defi') {
    noterQuestion('defis', reussi && !aide);
    if (reussi && typeManche === 'defis') journee().defis += 1;
  } else if (jeu.type === 'heure') {
    noterQuestion('horloge', reussi && !aide);
    if (reussi && typeManche === 'defis') journee().heures = (journee().heures ?? 0) + 1;
  } else if (jeu.type === 'homophone') {
    noterQuestion('peche', reussi && !aide);
    if (reussi && typeManche === 'defis') journee().peches = (journee().peches ?? 0) + 1;
  } else if (typeManche !== 'libre') {
    sauvegarde.etats[e.id] = enregistrer(sauvegarde.etats[e.id] ?? etatNeuf(), {
      jour: aujourdhui(),
      reussi,
      aide,
      reponse,
      duree,
      prioritaire: typeManche === 'semaine',
      rattrapage: estRattrapage(manche, e.id),
    });
  }
  sauvegarde.journal.push({ instant: new Date().toISOString(), stand: jeu.id, manche: typeManche, element: jeu.idExercice?.() ?? e.id, reponse, reussi, aide, duree });
  sauver();
  q('.indice').hidden = true;
  q('.bouton-indice').hidden = true;
  if (reussi) {
    q('.question-ligne').className = 'question-ligne juste';
    afficher('juste');
    jeu.reussite(feteMuette);
    bruitage.reussite(jeu.id);
    const r = q('.question').getBoundingClientRect();
    confettis(22, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    manche = avancer(manche, true);
    majProgres();
    minuteurSuite = window.setTimeout(suite, 1500);
    return;
  }
  bruitage.erreur();
  q('.question-ligne').className = 'question-ligne a-revoir';
  afficher('faux');
  q('.correction').replaceChildren(...jeu.correction(e, reponse));
  q('.correction').hidden = false;
  q('.clavier').hidden = true;
  q('.continuer').hidden = false;
  dire(jeu.voixCorrection(e), jeu.type === 'mots');
  manche = avancer(manche, false);
}

/** La question suivante, un instant après une bonne réponse. */
let minuteurSuite = 0;
function suite(): void {
  if (!manche) return;
  if (!mancheFinie(manche)) return poserQuestion();
  if (typeManche === 'epreuve') return finirEpreuve();
  if (typeManche === 'defis' && (restants(jeu) ?? 0) > 0) return lancerManche();
  musique.arreter();
  bruitage.finDeManche();
  confettis(48);
  const prochaine = prochaineManche();
  if (prochaine !== 'libre') return montrerCarte(prochaine, true);
  if (typeManche === 'libre') return carteFini(false);
  // Le travail du jour est fini : merci, et le forain part aider au chantier.
  carteFini(true);
  verifierLaJournee();
  ctx.majFete();
}

// --- Le grand défi de l'attraction -------------------------------------------------------------
let epreuve: JeuDeStand;
let reussisEpreuve = 0;
let totalEpreuve = 0;

function validerEpreuve(reussi: boolean): void {
  if (!manche) return;
  q('.indice').hidden = true;
  q('.bouton-indice').hidden = true;
  if (reussi) {
    reussisEpreuve++;
    q('.question-ligne').className = 'question-ligne juste';
    afficher('juste');
    bruitage.reussite('chantier');
    const r = q('.question').getBoundingClientRect();
    confettis(22, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    manche = avancer(manche, true);
    majProgres();
    minuteurSuite = window.setTimeout(suite, 1500);
    return;
  }
  const e = elementCourant();
  bruitage.erreur();
  q('.question-ligne').className = 'question-ligne a-revoir';
  afficher('faux');
  if (e) {
    q('.correction').replaceChildren(...jeu.correction(e, saisie.trim()));
    dire(jeu.voixCorrection(e));
  }
  q('.correction').hidden = false;
  q('.clavier').hidden = true;
  q('.continuer').hidden = false;
  // Pas de deuxième essai dans le grand défi : on passe au problème suivant.
  manche = avancer(manche, true);
}

function finirEpreuve(): void {
  musique.arreter();
  const e = ctx.etat();
  const id = e.enCours;
  fermerStand();
  if (!id) return;
  const apres = passerEpreuve(e, aujourdhui(), reussisEpreuve, totalEpreuve, ctx.suivante(id));
  ctx.changer(apres);
  const reussi = apres.construites.length > e.construites.length;
  if (reussi) {
    bruitage.finDeManche();
    bruitage.son('applaudir', 0.6);
    confettis(80);
    ctx.majFete(true);
    void direAttraction(fete.attraction.reussite, ['D’accord'], e);
    return;
  }
  // Manqué : on peut réessayer tout de suite, avec un seul problème.
  void direAttraction(fete.attraction.rate, ['Je réessaie', 'Plus tard']).then((choix) => {
    if (choix === 0) ouvrirEpreuve();
  });
}

/** Les trois prénoms proposés pour le forain d'une attraction. */
export const PRENOMS_ATTRACTION: Record<string, readonly string[]> = { 'grande-roue': ['Gustave', 'Firmin', 'Émile'] };

/** Comment on appelle le forain de l'attraction : son prénom, s'il en a un. */
export function nomDuForainDeLAttraction(e: EtatAttraction = ctx.etat()): string {
  const id = e.enCours ?? e.construites[e.construites.length - 1] ?? '';
  return e.prenoms[id] ?? fete.attraction.nom;
}

/** Le forain de l'attraction dit une phrase, dans une carte ; rend le bouton choisi. */
async function direAttraction(texte: string, boutons = ['D’accord'], etat?: EtatAttraction): Promise<number> {
  ctx.occupe(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  parlerForain('roue', texte);
  const choix = await carte(f, nomDuForainDeLAttraction(etat), texte, boutons);
  f.remove();
  ctx.occupe(false);
  return choix;
}

let pointDuForain: PointInteret | null = null;

/** On parle au forain de l'attraction. */
async function parlerAuForainDeLAttraction(): Promise<void> {
  const e = ctx.etat();
  const jour = aujourdhui();
  if (!e.enCours || !chantierOuvert(e, jour)) {
    await direAttraction(fete.attraction.ouverte);
    return;
  }
  // La première rencontre : il se présente, et l'enfant lui donne un prénom.
  const id = e.enCours;
  if (!e.prenoms[id]) {
    parlerForain('roue', fete.attraction.avant);
    ctx.occupe(true);
    const prenom = await demanderUnPrenom(PRENOMS_ATTRACTION[id] ?? PRENOMS_ATTRACTION['grande-roue'] ?? [], 'le forain de la grande roue', fete.attraction.avant);
    ctx.occupe(false);
    ctx.changer({ ...ctx.etat(), prenoms: { ...ctx.etat().prenoms, [id]: prenom } });
    if (pointDuForain) pointDuForain.nom = prenom;
    return;
  }
  if (epreuveOuverte(e, new Date())) {
    const deNouveau = aDejaManque(e);
    const choix = await direAttraction(deNouveau ? fete.attraction.dejaEssaye : fete.attraction.defi, ['C’est parti !', 'Plus tard']);
    if (choix === 0) ouvrirEpreuve();
    return;
  }
  if (e.compteLe === jour) {
    await direAttraction(fete.attraction.journeeFinie);
    return;
  }
  if (aAvanceCetteNuit(e, jour)) {
    ctx.changer({ ...e, vuLe: jour });
    await direAttraction(fete.attraction.lendemain);
    return;
  }
  await direAttraction(fete.attraction.avant);
}

function ouvrirEpreuve(): void {
  jeu = epreuve;
  ouvert = true;
  ctx.occupe(true);
  bruitage.ouverture();
  ui.stand.classList.remove('large');
  ui.stand.hidden = false;
  // Le grand défi : des problèmes, avec le brouillon.
  brouillonDisponible(true);
  jeu.construireClavier(q('.clavier'), toucher);
  typeManche = 'epreuve';
  lancerManche();
}

export function ouvrirStand(id: IdStand): void {
  if (atelierDe(id)) {
    void ouvrirAtelier(id);
    return;
  }
  jeu = jeux[id];
  ouvert = true;
  ctx.occupe(true);
  bruitage.ouverture();
  ui.stand.classList.toggle('large', jeu.large);
  ui.stand.hidden = false;
  // Les stands de calcul (tables, défis, horloge) : le brouillon est là.
  brouillonDisponible(['calcul', 'defi', 'heure'].includes(jeu.type));
  jeu.construireClavier(q('.clavier'), toucher);
  const prochaine = prochaineManche();
  if (prochaine === 'libre') return carteFini(false);
  saluer(id);
  montrerCarte(prochaine, false);
}

function fermerStand(): void {
  clearTimeout(minuteurSuite);
  brouillonDisponible(false);
  musique.arreter();
  ouvert = false;
  manche = null;
  ui.stand.hidden = true;
  ctx.occupe(false);
  // Parti juste après sa dernière bonne réponse, sans attendre le merci : le travail du jour est
  // fini quand même, et la journée compte pour le chantier.
  if (typeManche !== 'epreuve' && standFini(jeu.id)) {
    verifierLaJournee();
    ctx.majFete();
  }
}

// --- Les manèges -------------------------------------------------------------------------------
const NOMS_MANEGES: Record<IdManege, string> = { autos: 'Les autos tamponneuses', trampoline: 'Le trampoline', glaces: 'Le palais des glaces', chaises: 'Les chaises volantes' };

function suiviDetente(id: IdManege): SuiviDetente {
  return {
    // Dans la ville, pas de cadeau à ce manège : seulement le compte, bien accordé.
    objectif: () => ({ ...objectif(sauvegarde.maneges, id), unite: uniteDe(id, sauvegarde.maneges.compte[id]), cadeau: null }),
    avancer() {
      sauvegarde.maneges = compter(sauvegarde.maneges, id).suivi;
      sauver();
      return null;
    },
    niveau: () => sauvegarde.maneges.niveaux[id],
    garderNiveau(n) {
      sauvegarde.maneges = { ...sauvegarde.maneges, niveaux: { ...sauvegarde.maneges.niveaux, [id]: n } };
      sauver();
    },
  };
}

async function monterSurLeManege(id: IdManege): Promise<void> {
  ctx.occupe(true);
  if (!toutFini()) {
    const f = creer('div', 'exercice-fond');
    document.body.append(f);
    await carte(f, NOMS_MANEGES[id], fete.manegesFermes, ['D’accord']);
    f.remove();
  } else await tourDeManege(id);
  ctx.occupe(false);
}
/** Le manège lui-même. niveau : pour la page d'essai, une difficulté choisie, qui n'est pas gardée. */
export async function tourDeManege(id: IdManege, niveau?: number): Promise<void> {
  musique.demarrer(id);
  const suivi = suiviDetente(id);
  await jouerDetente(id, niveau === undefined ? suivi : { ...suivi, niveau: () => niveau, garderNiveau: () => {} }, ctx.plateau);
  musique.arreter();
}

// --- Les énigmes de Rose (tortue-ville.ts) -------------------------------------------------------
/** Ouvrir une boîte de Rose : n questions d'un atelier, au palier de l'enfant. Vrai quand les n
 *  questions ont eu leur réponse, juste ou corrigée ; faux s'il est sorti avant. */
export async function epreuveDeRose(f: HTMLElement, id: string, n: number, titre: string, sortie: string): Promise<boolean> {
  const atelier = STANDS_ESSAI.find((a) => a.id === id);
  if (!atelier) return true;
  let ajoutees = 0;
  const partie = await jouerAtelier(f, atelier, {
    titre,
    questions: atelier.questions(Math.random, n, [], (rang) => (rang === 0 ? niveauAtelier(id) : palierAJouer(maitriseDe(sauvegarde, id), paliersDe(id), Math.random).palier)),
    sortie,
    noter: (question, r) => {
      sauvegarde.journal.push({ instant: new Date().toISOString(), stand: 'rose', manche: 'ville', element: id, reponse: r.reponse, reussi: r.premierCoup, aide: r.aide, duree: r.duree, competence: question.competence });
      noterMaitrise(id, r.premierCoup && !r.aide, question.palier > niveauAtelier(id));
      sauver();
      return !sansFaute(r) && ajoutees++ < n;
    },
  });
  return partie.finie;
}
/** Le palais n'ouvre, comme les autres manèges, que quand les forains ont fini : ce qu'on dit alors. */
export const palaisFerme = (): string | null => (toutFini() ? null : fete.manegesFermes);
/** Traverser une fois le palais des glaces : vrai si l'enfant a trouvé la sortie. cadeau : ce que dit
 *  la carte à la sortie. */
export async function palaisDeRose(cadeau: { titre: string; texte: string }): Promise<boolean> {
  let sorti = false;
  const suivi = suiviDetente('glaces');
  musique.demarrer('glaces');
  await jouerDetente(
    'glaces',
    {
      ...suivi,
      avancer() {
        suivi.avancer();
        if (sorti) return null;
        sorti = true;
        return cadeau;
      },
    },
    ctx.plateau,
  );
  musique.arreter();
  return sorti;
}

// --- Installation --------------------------------------------------------------------------------
export async function installerFete(c: ContexteFete): Promise<void> {
  ctx = c;
  try {
    sauvegarde = await lireSauvegarde();
  } catch (e) {
    // Sauvegarde illisible (abîmée, ou d'une version plus récente) : la fête s'installe quand même
    // sur une sauvegarde neuve, sans rien enregistrer par-dessus l'ancienne, pour que le parent
    // puisse toujours ouvrir son espace et réimporter sa copie de secours.
    console.error('Sauvegarde des stands illisible', e);
    sauvegarde = sauvegardeNeuve();
    remplacement = true;
    const b = document.createElement('p');
    b.className = 'bandeau-essai bandeau-lecture-seule';
    b.textContent = 'Les révisions de la fête n’ont pas pu être chargées : rien n’est enregistré. Demande à un adulte.';
    document.body.append(b);
  }
  // Les réponses de la ville (Gazette, poste, épicerie, pêche) vont dans le même journal.
  brancherJournal((r) => {
    sauvegarde.journal.push({ ...r, manche: 'ville' });
    sauver();
  });
  const listes = sauvegarde.listesRapides.flatMap((l) => {
    const lu = lireContenu({ id: l.id, titre: l.titre, type: 'mots', elements: l.mots.map((mot) => ({ mot })) }, l.titre);
    return Array.isArray(lu) ? [] : [lu];
  });
  contenus = [...chargerContenus(), ...listes];
  for (const contenu of contenus) for (const e of contenu.elements) elements.set(e.id, e);
  for (const contenu of contenus) sauvegarde.arrivees[contenu.id] ??= aujourdhui();
  for (let i = 0; i < DEFIS_PAR_SEANCE; i++) elements.set(`defi-${i}`, { type: 'defi', id: `defi-${i}` });
  for (let i = 0; i < HEURES_PAR_SEANCE; i++) elements.set(`heure-${i}`, { type: 'heure', id: `heure-${i}` });
  for (let i = 0; i < PECHES_PAR_SEANCE; i++) elements.set(`peche-${i}`, { type: 'homophone', id: `peche-${i}` });
  jeux = {
    chamboule,
    confiserie,
    chantier: creerDefis({
      niveau: () => tirerPalier('defis'),
      gens: () => [
        { nom: nom('chamboule'), feminin: false, objets: 'ballons' },
        { nom: nom('confiserie'), feminin: true, objets: 'bonbons' },
        { nom: nom('chantier'), feminin: false, objets: 'boulons' },
      ],
    }),
    horloge: creerHorloge({ niveau: () => tirerPalier('horloge') }),
    peche: creerPeche({
      niveau: () => tirerPalier('peche'),
      noms: () => sauvegarde.forains,
      // Les paires des devoirs de la semaine (« homophones.a » : a / à).
      prioritaires: () => {
        const semaine = semaineDuJour(programme, aujourdhui());
        const depot = devoirsDAujourdhui();
        return [...new Set([...(depot?.focus ?? []), ...(semaine?.focus ?? [])])].filter((f) => f.startsWith('homophones.')).map((f) => f.split('.')[1] as Paire);
      },
    }),
  };
  // Le grand défi : des problèmes du même générateur que les défis, au niveau de l'enfant.
  epreuve = {
    ...creerDefis({
      // Le grand défi se joue à son palier, sans défi en plus.
      niveau: () => maitriseDe(sauvegarde, 'defis').palier,
      problemes: true,
      gens: () => [
        { nom: nom('chamboule'), feminin: false, objets: 'ballons' },
        { nom: nom('confiserie'), feminin: true, objets: 'bonbons' },
        { nom: nom('chantier'), feminin: false, objets: 'boulons' },
      ],
    }),
    titre: 'Le grand défi',
  };
  sauver();

  document.body.insertAdjacentHTML('beforeend', PANNEAU);
  ui = { stand: document.querySelector('.stand-ville') as HTMLElement };
  q('.bouton-retour').addEventListener('click', () => {
    bruitage.touche();
    // Au milieu d'une manche, on demande d'abord : un doigt posé là par erreur n'arrête rien.
    if (q('.exercice').hidden) return fermerStand();
    void confirmerLaSortie().then((oui) => oui && ouvert && fermerStand());
  });
  q('.carte-retour').addEventListener('click', fermerStand);
  q('.carte-bouton').addEventListener('click', () => {
    bruitage.touche();
    lancerManche();
  });
  q('.continuer').addEventListener('click', () => {
    bruitage.touche();
    suite();
  });
  q('.ecouter').addEventListener('click', () => {
    const e = elementCourant();
    if (e) jeu.ecouter(e);
  });
  q('.bouton-indice').addEventListener('click', () => {
    const e = elementCourant();
    if (!e || attente) return;
    const t = jeu.indice(e, niveauIndice + 1);
    if (t === null) return;
    bruitage.son('indice');
    niveauIndice++;
    q('.indice').textContent = t;
    q('.indice').hidden = false;
  });
  addEventListener('keydown', (e) => {
    if (!ouvert || q('.exercice').hidden) return;
    if (e.key === 'Backspace') toucher('effacer');
    else if (e.key === 'Enter') {
      if (!q('.continuer').hidden) q('.continuer').click();
      else toucher('valider');
    } else {
      const t = jeu.touchePhysique(e.key);
      if (t !== null) {
        e.preventDefault();
        toucher(t);
      }
    }
  });

  for (const id of Object.keys(c.stands) as IdStand[]) {
    const p = c.stands[id];
    // Le forain du chamboule-tout a son propre bouton « Parler » (accueil, demandes, lettres).
    if (id === 'chamboule') continue;
    c.points.push({
      verbe: 'Jouer',
      // Le nom change avec l'atelier du jour.
      get nom() {
        return titreDuStand(id);
      },
      x: p.x,
      z: p.z,
      action: () => ouvrirStand(id),
    });
  }
  for (const id of Object.keys(c.maneges) as IdManege[]) {
    const p = c.maneges[id];
    c.points.push({ verbe: 'Monter', nom: NOMS_MANEGES[id], x: p.x, z: p.z, action: () => void monterSurLeManege(id) });
  }
  pointDuForain = { verbe: 'Parler', nom: nomDuForainDeLAttraction(), x: c.forainAttraction.x, z: c.forainAttraction.z, action: () => void parlerAuForainDeLAttraction() };
  c.points.push(pointDuForain);
  // Les forains ont peut-être déjà fini aujourd'hui, lors d'une visite précédente.
  verifierLaJournee();
  c.majFete();
}

/** Essais seulement : le grand défi tout de suite, sans attendre le vendredi. */
export const essaiGrandDefi = (): void => ouvrirEpreuve();

// --- Pour l'espace parent, ouvert depuis la ville : la sauvegarde du jeu d'avant (la même que
// celle des stands, jamais une copie), ses réglages, et l'échange avec le dépôt privé du rêve.
/** La sauvegarde de la fête, à lire seulement : pour la changer, passer par modifierLeJeu. */
export const sauvegardeDuJeu = (): Readonly<Sauvegarde> => sauvegarde;
/** La seule porte pour changer la sauvegarde de la fête depuis ailleurs : on modifie, et c'est
 *  enregistré aussitôt (plus d'oubli possible). */
export function modifierLeJeu(f: (s: Sauvegarde) => void): void {
  f(sauvegarde);
  sauver();
}
export const standsDuJeu = (): Array<{ id: string; titre: string }> => (jeux ? Object.values(jeux).map((j) => ({ id: j.id, titre: j.titre })) : []);
/** Les volumes et la voix choisis par le parent. */
export function appliquerReglagesDuJeu(): void {
  reglerVolumes(sauvegarde.reglages.volumeBruitages, sauvegarde.reglages.volumeMusique);
  reglerVoix(sauvegarde.reglages.vitesseVoix);
  reglerVolumeVoix(sauvegarde.reglages.volumeVoix ?? 1);
}
/** Remplace toute la sauvegarde (copie de secours du parent), puis relance. */
export async function remplacerSauvegarde(nouvelle: Sauvegarde): Promise<void> {
  remplacement = true;
  await ecriture;
  await ecrireSauvegarde(nouvelle);
  location.reload();
}
