// Les demandes des habitants dans la ville (tranche 1B) et la séance du jour : d'abord les mots
// du tableau, puis deux demandes ; à la fin, un moment de fête et le choix d'un meuble pour
// devant la maison. L'enfant lit les demandes lui-même (un mot touché se fait entendre) et
// prouve qu'il a compris en donnant exactement ce qu'il faut.

import demandes from '../../content/ville/demandes.json';
import epicerie from '../../content/ville/epicerie.json';
import verger from '../../content/ville/verger.json';
import meubles from '../../content/ville/meubles.json';
import { revisionDuJour } from '../dictee/etat.ts';
import { aujourdhui } from '../dictee/leitner.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import { ajouter } from './argent.ts';
import { enlever, mettre, type Panier } from './commerce.ts';
import { accepter, aRedonner, demandesDuJour, enMots, etapeSuivante, lotsProposes, seanceFinie, terminer, verifierDon, type EtatDemandes, type Ligne } from './demandes.ts';
import { aider } from './projets.ts';
import { bouton, carte, creer, icone, majuscule, piece, remplir, texteALire } from './interface.ts';
import type { EtatVille } from './etat.ts';
import { brouillonDisponible } from './brouillon.ts';
import { pastilleEtape, type EtapeSeance } from './menus-ville.ts';
import codeT from '../../content/ville/code.json';
import { codePret, tempsRestant } from './code-du-jour.ts';
import { disqueDuTemps, panneauDuCode } from './code-vue.ts';
import { boutonGardien, lireCleGardien, texteCodeDuJour } from './gardien.ts';
import { devoirsFinis, type AvanceeDevoirs } from './depot.ts';

export interface ContexteDemandes {
  etat(): EtatVille;
  changer(e: EtatVille): void;
  occupe(oui: boolean): void;
  /** Le nom affiché de chaque habitant. */
  noms: Record<string, string>;
  /** Pose un meuble gagné devant la maison. */
  poserMeuble(id: string): void;
  /** Le porte-monnaie et le panier ont changé. */
  apresUnChangement(): void;
  /** Le travail du jour peut-il partir vers le rêve (une clé, du réseau) ? */
  envoiPossible?(): boolean;
  /** Envoie le travail du jour et dit s'il est parti (20 s d'attente au plus). */
  envoyer?(): Promise<boolean>;
  /** L'enfant a touché la séance du jour, en haut de l'écran. */
  ouvrirSeance(): void;
}

/** Une demande d'habitant : celles du jeu, celles du rêve (validées), la tâche de la grande quête. */
export interface Demande {
  id: string;
  donneur: string;
  destinataire: string;
  fournit: Ligne[];
  besoin: Ligne[];
  recompense: number[];
  texte: string;
  rappel: string;
  merci: string;
  retour?: { destinataire: string; fournit: Ligne[]; merci: string; recompense: number[] };
}

/** D'où viennent les autres demandes : le rêve (validées par le parent) et la grande quête. */
let sources: () => { recues: Demande[]; imposees: Demande[] } = () => ({ recues: [], imposees: [] });

/** Les devoirs envoyés aujourd'hui (la fête foraine) : une étape de la séance, ce jour-là. */
let devoirs: () => AvanceeDevoirs = () => ({ faits: 0, total: 0 });
export function sourceDesDevoirs(f: () => AvanceeDevoirs): void {
  devoirs = f;
}
/** Ce que le code du jour attend en plus des mots et des demandes. */
export interface SourceDuCode {
  /** Les ateliers de la fête, et l'étape du jour de la quête de Rose. */
  ateliers(): AvanceeDevoirs;
  rose(): AvanceeDevoirs;
  /** Le temps de jeu de la journée, en secondes. */
  secondes(): number;
  dejaMontre(): boolean;
  noterMontre(): void;
}
let sourceCode: SourceDuCode | null = null;
export function sourceDuCode(s: SourceDuCode): void {
  sourceCode = s;
}
export function sourcesDeDemandes(f: () => { recues: Demande[]; imposees: Demande[] }): void {
  sources = f;
}
/** Toutes les demandes possibles : imposées, reçues du rêve, puis celles du jeu. */
function toutes(): Demande[] {
  const s = sources();
  const vues = new Set<string>();
  return [...s.imposees, ...s.recues, ...(demandes.demandes as Demande[])].filter((d) => !vues.has(d.id) && vues.add(d.id));
}
/** Les demandes du jour (la tâche de la grande quête passe devant). */
export function duJour(e: EtatDemandes, jour: string): EtatDemandes {
  const s = sources();
  const imposees = s.imposees.map((d) => d.id);
  const autres = toutes().filter((d) => !imposees.includes(d.id)).map((d) => d.id);
  return demandesDuJour(e, autres, jour, demandes.parJour, imposees);
}
const T = demandes.textes;

/** Le nom et le pluriel d'un produit ou d'un objet. */
export function nomDe(id: string): { nom: string; pluriel: string; article: string } {
  return [...epicerie.produits, ...demandes.objets, ...verger.arbres].find((p) => p.id === id) ?? { nom: id, pluriel: id, article: id };
}

const motsFaits = (e: EtatVille, jour: string): boolean => revisionDuJour(e.dictee, jour).quotidien.fini;
/** La séance du jour est finie : les devoirs envoyés aujourd'hui (s'il y en a), les mots et les demandes. */
const seanceDuJourFinie = (e: EtatVille, jour: string): boolean => devoirsFinis(devoirs()) && seanceFinie(motsFaits(e, jour), duJour(e.demandes, jour));

/** Les habitantes : elles disent « Désolée ». */
const FEMININS = new Set(['epiciere', 'postiere']);

/** Où en est une demande : à qui donner, quoi, ce qu'on reçoit. Un aller-retour a deux étapes ;
 *  au retour, on rapporte ce que le destinataire a confié. */
interface Etape {
  destinataire: string;
  besoin: Ligne[];
  merci: string;
  recompense: number[];
  rappel: string;
  /** Ce que le destinataire confie à rapporter (aller d'un aller-retour). */
  confie: Ligne[];
}
function etapeDe(d: Demande, etat: EtatDemandes): Etape {
  const retour = d.retour;
  if (!retour || (etat.etapes[d.id] ?? 0) === 0) {
    return { destinataire: d.destinataire, besoin: d.besoin, merci: d.merci, recompense: d.recompense, rappel: d.rappel, confie: retour?.fournit ?? [] };
  }
  // Au retour, pas de rappel écrit : on rapporte ce qu'on a reçu.
  return { destinataire: retour.destinataire, besoin: retour.fournit, merci: retour.merci, recompense: retour.recompense, rappel: '', confie: [] };
}

/** Ce que dit l'habitant quand le don n'est pas juste. */
function remarques(v: { manque: Ligne[]; trop: Ligne[]; inutiles: string[] }, besoin: readonly Ligne[], habitant: string): string {
  const phrases: string[] = [];
  if (v.manque.length) phrases.push(remplir(T.manque, { liste: enMots(v.manque, nomDe) }));
  // En trop : on redit la bonne quantité (« il me faut seulement 2 carottes »).
  if (v.trop.length) phrases.push(remplir(T.tropQuantite, { liste: enMots(besoin.filter((b) => v.trop.some((t) => t.produit === b.produit)), nomDe) }));
  for (const p of v.inutiles) phrases.push(remplir(FEMININS.has(habitant) ? T.pasBesoinF : T.pasBesoin, { produit: nomDe(p).nom }));
  return phrases.join(' ');
}

let ctx: ContexteDemandes | null = null;
let pastille: HTMLElement | null = null;

/** Les étapes de la séance du jour : les devoirs envoyés aujourd'hui (seulement ce jour-là), les
 *  mots, puis les demandes. */
export function etapesDeLaSeance(): EtapeSeance[] {
  if (!ctx) return [];
  const jour = aujourdhui();
  const e = ctx.etat();
  const d = duJour(e.demandes, jour);
  const faites = d.ids.filter((id) => d.faites.includes(id)).length;
  const dev = devoirs();
  return [
    ...(dev.total ? [{ nom: T.seanceDevoirs, picto: 'lire' as const, fait: devoirsFinis(dev), compte: `${dev.faits}/${dev.total}` }] : []),
    { nom: T.seanceMots, picto: 'crayon', fait: motsFaits(e, jour), compte: '' },
    { nom: T.seanceDemandes, picto: 'coeur', fait: faites === d.ids.length, compte: `${faites}/${d.ids.length}` },
  ];
}

/** Ce que le code du jour attend : les mots, les demandes, tous les ateliers de la fête (les devoirs
 *  en font partie), et l'étape du jour de la quête de Rose. */
function etapesDuCode(s: SourceDuCode): Array<EtapeSeance & AvanceeDevoirs> {
  const jour = aujourdhui();
  const e = ctx!.etat();
  const d = duJour(e.demandes, jour);
  const etape = (nom: string, picto: EtapeSeance['picto'], a: AvanceeDevoirs, compte = true): EtapeSeance & AvanceeDevoirs => ({ nom, picto, ...a, fait: a.faits >= a.total, compte: compte ? `${a.faits}/${a.total}` : '' });
  const rose = s.rose();
  return [
    etape(T.seanceMots, 'crayon', { faits: motsFaits(e, jour) ? 1 : 0, total: 1 }, false),
    // Pas de demande tirée : la séance n'a pas commencé, rien n'est fini.
    etape(T.seanceDemandes, 'coeur', { faits: d.ids.filter((id) => d.faites.includes(id)).length, total: Math.max(1, d.ids.length) }),
    etape(codeT.ateliers, 'jouer', s.ateliers()),
    ...(rose.total ? [etape(codeT.rose, 'tortue', rose)] : []),
  ];
}
const leCodeEstPret = (): boolean => Boolean(ctx && sourceCode && tempsRestant(sourceCode.secondes()) === 0 && codePret(etapesDuCode(sourceCode), sourceCode.secondes()));

/** Le panneau du code (ce qu'il reste à finir, le disque des 30 minutes, ou le code) ; rien si
 *  l'appli gardienne n'est pas réglée. */
export async function elementsDuCode(): Promise<HTMLElement[]> {
  if (!ctx || !sourceCode || !lireCleGardien()) return [];
  const jour = aujourdhui();
  const [code, bouton] = leCodeEstPret() ? await Promise.all([texteCodeDuJour(jour), boutonGardien(jour)]) : [null, null];
  return [panneauDuCode(etapesDuCode(sourceCode), sourceCode.secondes, code && bouton ? [code, bouton] : [])];
}

/** À appeler quand l'enfant se promène : le code vient d'être gagné, on le lui annonce (une fois). */
export async function annoncerLeCode(): Promise<void> {
  const c = ctx;
  if (!c || !sourceCode || sourceCode.dejaMontre() || !lireCleGardien() || !leCodeEstPret()) return;
  sourceCode.noterMontre();
  c.occupe(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  await envoyerLeTravail(c, f);
  bruitage.finDeManche();
  confettis(90);
  await carte(f, codeT.titre, '', ['Super !'], await elementsDuCode());
  f.remove();
  c.occupe(false);
  majSeance();
}

/** La séance du jour, en haut de l'écran ; la toucher ouvre son menu. */
export function majSeance(): void {
  if (!ctx) return;
  const jour = aujourdhui();
  if (!pastille) {
    pastille = creer('div', 'hud-seance');
    (document.querySelector('.hud-ville') ?? document.body).append(pastille);
  }
  const ouvrirLaSeance = bouton('seance-bouton', '');
  ouvrirLaSeance.append(creer('span', 'seance-titre', T.seance), ...etapesDeLaSeance().map(pastilleEtape));
  ouvrirLaSeance.addEventListener('click', () => {
    bruitage.touche();
    ctx?.ouvrirSeance();
  });
  pastille.replaceChildren(ouvrirLaSeance);
  if (!sourceCode || !lireCleGardien()) return;
  // Appli gardienne réglée : le disque des 30 minutes ; puis, tout fini, de quoi ouvrir ses applis.
  if (!leCodeEstPret()) ouvrirLaSeance.append(disqueDuTemps(sourceCode.secondes, false));
  else {
    const p = pastille;
    void Promise.all([texteCodeDuJour(jour, 'seance-etape code-gardien'), boutonGardien(jour, 'seance-etape faite')]).then(([code, a]) => {
      if (a && code && p.isConnected && !p.querySelector('.lien-gardien')) p.append(code, a);
    });
  }
}

function ouvrir(c: ContexteDemandes): HTMLElement {
  c.occupe(true);
  // Des calculs (payer, rendre, compter) : le brouillon est là.
  brouillonDisponible(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  return f;
}
function fermer(c: ContexteDemandes, f: HTMLElement): void {
  brouillonDisponible(false);
  f.remove();
  c.occupe(false);
  c.apresUnChangement();
  majSeance();
}

/** Choisir dans son panier ce qu'on donne. Renvoie ce qui est donné, ou null pour « Plus tard ». */
function choisirDansLePanier(f: HTMLElement, titre: string, rappel: string, panier: Panier): Promise<Panier | null> {
  return new Promise((ok) => {
    const donne: Panier = {};
    const s = creer('section', 'exercice');
    const reste = creer('div', 'grille-produits');
    const plateau = creer('div', 'grille-produits plateau');
    const remarque = creer('div', 'remarque');
    const actions = creer('div', 'exercice-actions');
    const donner = bouton('bouton-principal', T.donner);
    const tard = bouton('bouton-secondaire', T.plusTard);
    actions.append(donner, tard);
    s.append(creer('p', 'exercice-titre', titre), texteALire(rappel), creer('p', 'legende', T.choisir), reste, creer('p', 'legende', 'Je donne'), plateau, remarque, actions);
    f.replaceChildren(s);
    const case_ = (id: string, n: number, clic: () => void): HTMLButtonElement => {
      const b = bouton('produit', '');
      b.append(icone(id), creer('span', 'produit-nom', `${n} ${n > 1 ? nomDe(id).pluriel : nomDe(id).nom}`));
      b.addEventListener('click', () => {
        bruitage.touche();
        remarque.replaceChildren();
        clic();
        dessiner();
      });
      return b;
    };
    const dessiner = (): void => {
      reste.replaceChildren();
      for (const [id, n] of Object.entries(panier)) {
        const libres = n - (donne[id] ?? 0);
        if (libres > 0) reste.append(case_(id, libres, () => (donne[id] = (donne[id] ?? 0) + 1)));
      }
      plateau.replaceChildren();
      for (const [id, n] of Object.entries(donne)) {
        if (n > 0) plateau.append(case_(id, n, () => (donne[id] = n - 1)));
      }
      donner.disabled = !Object.values(donne).some((n) => n > 0);
    };
    dessiner();
    donner.addEventListener('click', () => ok(Object.fromEntries(Object.entries(donne).filter(([, n]) => n > 0))));
    tard.addEventListener('click', () => ok(null));
  });
}

/** Le donneur met ses objets dans le panier, et le dit. */
async function confier(c: ContexteDemandes, f: HTMLElement, nom: string, objets: readonly Ligne[]): Promise<void> {
  if (!objets.length) return;
  let panier = c.etat().panier;
  for (const x of objets) panier = mettre(panier, x.produit, x.nombre);
  c.changer({ ...c.etat(), panier });
  const rangee = creer('div', 'rangee-icones');
  for (const x of objets) rangee.append(icone(x.produit));
  await carte(f, nom, remplir(T.fourni, { Liste: majuscule(enMots(objets, nomDe)) }), ['D’accord !'], [rangee]);
}

/** Donner à l'habitant ce qu'une demande réclame, jusqu'à ce que ce soit juste (ou « Plus tard »). */
async function livrer(c: ContexteDemandes, f: HTMLElement, d: Demande): Promise<void> {
  const etape = etapeDe(d, c.etat().demandes);
  const nom = c.noms[etape.destinataire] ?? '';
  let rappel = etape.rappel;
  for (;;) {
    const donne = await choisirDansLePanier(f, nom, rappel, c.etat().panier);
    if (!donne) return;
    const v = verifierDon(etape.besoin, donne);
    if (v.juste) break;
    bruitage.erreur();
    rappel = remarques(v, etape.besoin, etape.destinataire);
  }
  let e = c.etat();
  let panier = e.panier;
  for (const b of etape.besoin) panier = enlever(panier, b.produit, b.nombre) ?? panier;
  // L'aller d'un aller-retour : le destinataire confie quelque chose à rapporter.
  if (etape.confie.length) {
    for (const x of etape.confie) panier = mettre(panier, x.produit, x.nombre);
    c.changer({ ...e, panier, demandes: etapeSuivante(e.demandes, d.id) });
    c.apresUnChangement();
    bruitage.reussite();
    const rangee = creer('div', 'rangee-icones');
    for (const x of etape.confie) rangee.append(icone(x.produit));
    await carte(f, nom, etape.merci, ['D’accord !'], [rangee]);
    await carte(f, nom, remplir(T.fourni, { Liste: majuscule(enMots(etape.confie, nomDe)) }), ['D’accord !'], [rangee.cloneNode(true) as HTMLElement]);
    return;
  }
  // Une demande faite compte aussi comme un coup de main pour le grand projet.
  e = { ...e, panier, porteMonnaie: ajouter(e.porteMonnaie, etape.recompense), demandes: terminer(e.demandes, d.id), projets: aider(e.projets) };
  c.changer(e);
  c.apresUnChangement();
  majSeance();
  bruitage.reussite();
  confettis();
  const rangee = creer('div', 'rangee-argent');
  for (const v of etape.recompense) rangee.append(piece(v));
  await carte(f, nom, etape.merci, ['Merci !'], [rangee]);
  if (seanceDuJourFinie(c.etat(), aujourdhui())) await finDeSeance(c, f);
}

/** La séance du jour est-elle finie ? (La vitrine des lots ne s'ouvre qu'après.) */
export const seanceDuJourEstFinie = (): boolean => !!ctx && seanceDuJourFinie(ctx.etat(), aujourdhui());

/** Après les derniers devoirs du jour à la fête : si c'était la dernière étape, la fin de séance. */
export async function finDeSeanceSiFinie(f: HTMLElement): Promise<void> {
  majSeance();
  if (ctx && seanceDuJourFinie(ctx.etat(), aujourdhui())) await finDeSeance(ctx, f);
}

/** Le moment de fête, puis le choix d'un meuble (jamais tiré au sort). */
async function finDeSeance(c: ContexteDemandes, f: HTMLElement): Promise<void> {
  const jour = aujourdhui();
  const e = c.etat();
  if (e.lotChoisi === jour) return;
  bruitage.finDeManche();
  confettis(90);
  const choix = lotsProposes(meubles.meubles.map((m) => m.id), e.meubles);
  if (!choix.length) {
    c.changer({ ...e, lotChoisi: jour });
    await carte(f, T.seance, T.toutGagne, ['Super !'], await elementsDuCode());
    return;
  }
  const id = await new Promise<string>((ok) => {
    const s = creer('section', 'exercice');
    const grille = creer('div', 'grille-produits');
    for (const m of meubles.meubles.filter((x) => choix.includes(x.id))) {
      const b = bouton('produit lot', '');
      b.append(icone(m.id, ''), creer('span', 'produit-nom', majuscule(m.nom)));
      b.addEventListener('click', () => {
        bruitage.touche();
        ok(m.id);
      });
      grille.append(b);
    }
    s.append(creer('p', 'exercice-titre', T.seance), texteALire(T.finSeance), grille);
    f.replaceChildren(s);
  });
  c.changer({ ...c.etat(), lotChoisi: jour, meubles: [...c.etat().meubles, id] });
  c.poserMeuble(id);
  const m = meubles.meubles.find((x) => x.id === id);
  await carte(f, T.seance, remplir(T.cadeauPose, { meuble: m?.nom ?? '' }), ['Super !'], [icone(id, ''), ...(await elementsDuCode())]);
}

/** Avant de donner le code, le travail du jour part vers le rêve : l'enfant attend son code, le parent
 *  pourra corriger le soir même depuis son téléphone. Sans réseau ou si c'est trop long, le code vient
 *  quand même. */
async function envoyerLeTravail(c: ContexteDemandes, f: HTMLElement): Promise<void> {
  if (c.envoiPossible?.() && c.envoyer) {
    const texte = creer('p', 'exercice-texte', T.envoi);
    const s = creer('section', 'exercice');
    s.append(creer('p', 'exercice-titre', codeT.titre), texte);
    f.replaceChildren(s);
    if (await c.envoyer()) {
      texte.textContent = T.envoye;
      await new Promise((ok) => setTimeout(ok, 1200));
    }
  }
}

/**
 * Parler à un habitant : livrer ce qu'il attend, ou recevoir sa demande du jour. Renvoie vrai si
 * la conversation a eu lieu ici ; sinon l'habitant fait comme d'habitude (dialogue, boutique).
 * boutique : l'habitant a sa propre boutique, qu'on ouvre après la demande.
 */
/** Ce qui se passe d'abord quand on parle à un habitant (recevoir une lettre…). */
const avantDeParler: Array<(habitant: string, nom: string) => Promise<void>> = [];
export function quandOnParle(f: (habitant: string, nom: string) => Promise<void>, enAttente?: (habitant: string) => boolean): void {
  avantDeParler.push(f);
  if (enAttente) attentes.push(enAttente);
}
/** Ce que d'autres lieux attendent de l'habitant (une lettre à recevoir…). */
const attentes: Array<(habitant: string) => boolean> = [];

/** L'habitant a une quête pour l'enfant aujourd'hui : une demande à donner, à recevoir ou en
 *  cours, ou une lettre à recevoir. Le bouton « Quête » apparaît alors à côté de « Parler ». */
export function aUneQuete(habitant: string): boolean {
  const c = ctx;
  if (!c) return false;
  if (attentes.some((f) => f(habitant))) return true;
  const e = c.etat();
  const dj = duJour(e.demandes, aujourdhui());
  return toutes().some((d) => {
    if (!dj.ids.includes(d.id) || dj.faites.includes(d.id)) return false;
    if (d.donneur === habitant && !dj.acceptees.includes(d.id)) return motsFaits(e, aujourdhui());
    return dj.acceptees.includes(d.id) && (etapeDe(d, dj).destinataire === habitant || d.donneur === habitant);
  });
}

export async function parlerA(habitant: string, boutique = false): Promise<boolean> {
  const c = ctx;
  if (!c) return false;
  for (const f of avantDeParler) await f(habitant, c.noms[habitant] ?? '');
  const jour = aujourdhui();
  let e = c.etat();
  const dj = duJour(e.demandes, jour);
  if (dj !== e.demandes) c.changer((e = { ...e, demandes: dj }));
  const duJourListe = toutes().filter((d) => dj.ids.includes(d.id) && !dj.faites.includes(d.id));
  const aLivrer = duJourListe.find((d) => etapeDe(d, dj).destinataire === habitant && dj.acceptees.includes(d.id));
  const aDonner = duJourListe.find((d) => d.donneur === habitant && !dj.acceptees.includes(d.id));
  const enCours = duJourListe.find((d) => d.donneur === habitant && etapeDe(d, dj).destinataire !== habitant && dj.acceptees.includes(d.id));
  const nom = c.noms[habitant] ?? '';
  if (aLivrer) {
    const f = ouvrir(c);
    await livrer(c, f, aLivrer);
    fermer(c, f);
    return !boutique;
  }
  if (aDonner) {
    const f = ouvrir(c);
    if (!motsFaits(e, jour)) {
      await carte(f, nom, T.avantLesMots, ['D’accord !']);
    } else if ((await carte(f, nom, aDonner.texte, [T.accepter, T.plusTard])) === 0) {
      c.changer({ ...c.etat(), demandes: accepter(c.etat().demandes, aDonner.id) });
      await confier(c, f, nom, aDonner.fournit);
    }
    fermer(c, f);
    return !boutique;
  }
  if (enCours) {
    const f = ouvrir(c);
    await carte(f, nom, enCours.rappel, ['D’accord !']);
    // L'objet confié n'est plus là : le donneur le redonne (à l'aller seulement).
    if ((dj.etapes[enCours.id] ?? 0) === 0) await confier(c, f, nom, aRedonner(enCours.fournit, c.etat().panier, c.etat().sol));
    fermer(c, f);
    return !boutique;
  }
  return false;
}

/** Les habitants qui ont une demande aujourd'hui (leur nom), pour les annonces de la Gazette. */
export function donneursDuJour(): string[] {
  const c = ctx;
  if (!c) return [];
  const dj = duJour(c.etat().demandes, aujourdhui());
  return toutes()
    .filter((d) => dj.ids.includes(d.id) && !dj.faites.includes(d.id))
    .map((d) => c.noms[d.donneur] ?? '')
    .filter(Boolean);
}

/** À appeler après l'épicerie : la séance du jour se range à côté du porte-monnaie. */
export function installerDemandes(c: ContexteDemandes): void {
  ctx = c;
}
