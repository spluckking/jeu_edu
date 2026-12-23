// Le Golem Express à l'écran : la scène 3D (golem-express-3d.ts), le capteur d'inclinaison, les
// cartes (consigne, bilan) et les résultats pour le parent. On pilote en penchant la tablette (ou
// au doigt, dans la moitié gauche) ; on attrape en touchant n'importe où dans la moitié droite.

import T from '../../content/fete/golem-express.json';
import { aujourdhui } from '../dictee/leitner.ts';
import { bruitage } from '../son/bruitages.ts';
import { musique, type Piste } from '../son/musique.ts';
import { confettis } from '../ui/confettis.ts';
import { bouton, creer, remplir, texteALire } from '../ville/interface.ts';
import { chargerModeles, COULEURS, creerScene, PORTEE_VUE, SYMBOLES, type Modeles, type Symbole } from './golem-express-3d.ts';
// Les styles des ateliers, des manèges et du Golem : chargés par l'écran lui-même, pour qu'ils
// s'appliquent aussi dans la ville (avant, seule la page des essais les chargeait).
import './essais.css';
import {
  affiner,
  ajuster,
  allureApres,
  avancePoursuite,
  avecRappel,
  CHOIX_MINUTES,
  cout,
  creerParcours,
  creerRiviere,
  departVol,
  dureeVol,
  DEMI_WAGONNET,
  DUREE_ECHAUFFEMENT,
  DUREE_MANCHE,
  DUREES_MANCHE,
  ecartAuRythme,
  elanApres,
  estLaCible,
  lieuOuvertPar,
  lieuxOuverts,
  manchesDuJour,
  mesuresVides,
  MINUTES_PAR_JOUR,
  penche,
  piegesPossibles,
  prochainObjet,
  rattrape,
  reglageCaisses,
  rythme,
  SORTIE_MAX,
  reglagePilotage,
  resultat,
  reussiteCaisses,
  reussitEpreuve,
  reussitePilotage,
  tireCible,
  VITESSE_COTE,
  vitesseDeCote,
  WAGONS_MAX,
  type Cible,
  type Epreuve,
  type IdLieu,
  type Mesures,
  type Niveaux,
  type Objet,
  type Resultat,
} from './golem-express.ts';

const CLE = 'golem-express';

// --- La sauvegarde (sur la tablette seulement) -------------------------------------------------

type Orientation = 'paysage' | 'portrait';
type Pilotage = 'inclinaison' | 'doigt';

interface Sauvegarde {
  niveaux: Niveaux;
  wagons: number;
  /** Le temps de jeu par jour choisi par le parent (minutes), et la durée d'une manche (s). */
  minutes: number;
  duree: number;
  difficiles: number;
  echauffement: string;
  resultats: Resultat[];
  /** Le jour en cours et ses manches jouées. */
  jour: string;
  manchesJour: number;
  pilotage: Pilotage;
  /** Le sens de l'inclinaison, appris au réglage, pour chaque orientation de l'écran. */
  sens: Partial<Record<Orientation, 1 | -1>>;
}

const neuve = (): Sauvegarde => ({
  niveaux: { pilotage: 1, caisses: 1 },
  wagons: 0,
  minutes: MINUTES_PAR_JOUR,
  duree: DUREE_MANCHE,
  difficiles: 0,
  echauffement: '',
  resultats: [],
  jour: '',
  manchesJour: 0,
  pilotage: 'inclinaison',
  sens: {},
});

export function lire(): Sauvegarde {
  try {
    const s = localStorage.getItem(CLE);
    return s ? { ...neuve(), ...(JSON.parse(s) as Partial<Sauvegarde>) } : neuve();
  } catch {
    return neuve();
  }
}
function ecrire(s: Sauvegarde): void {
  try {
    localStorage.setItem(CLE, JSON.stringify(s));
  } catch {
    // Pas de stockage (navigation privée) : le jeu marche quand même, sans mémoire.
  }
}

// --- Le capteur d'inclinaison ------------------------------------------------------------------

const orientation = (): Orientation => (window.innerWidth >= window.innerHeight ? 'paysage' : 'portrait');
const angleEcran = (): number => screen.orientation?.angle ?? 0;

/** La pesanteur mesurée par la tablette, lissée ; null tant que rien n'est arrivé. */
const capteur = (() => {
  let g: { x: number; y: number; z: number } | null = null;
  let ecoute = false;
  const recevoir = (e: DeviceMotionEvent): void => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x === null || a.y === null || a.z === null) return;
    g = g ? { x: g.x + (a.x - g.x) * 0.3, y: g.y + (a.y - g.y) * 0.3, z: g.z + (a.z - g.z) * 0.3 } : { x: a.x, y: a.y, z: a.z };
  };
  return {
    /** Se résout à vrai si la tablette donne son inclinaison (dans la seconde et demie). */
    demarrer(): Promise<boolean> {
      if (!ecoute) {
        window.addEventListener('devicemotion', recevoir);
        ecoute = true;
      }
      const debut = performance.now();
      return new Promise((ok) => {
        const voir = (): void => {
          if (g) ok(true);
          else if (performance.now() - debut > 1500) ok(false);
          else window.setTimeout(voir, 100);
        };
        voir();
      });
    },
    angle(): number | null {
      return g ? penche(g, angleEcran()) : null;
    },
  };
})();

/** Pendant la course : l'écran garde son sens (pencher la tablette ne doit pas le tourner) et ne
 *  se met pas en veille (en pilotant à l'inclinaison, on ne touche pas l'écran pendant 3 minutes).
 *  Le verrouillage du sens demande le plein écran : on le demande s'il n'y est pas déjà (dans un
 *  onglet de Chrome), et on en ressort à la fin. */
let veille: { release(): Promise<void> } | null = null;
let pleinEcranDemande = false;
function bloquerEcran(oui: boolean): void {
  const o = screen.orientation as unknown as { type: string; lock?(x: string): Promise<void> };
  const verrouiller = (): void => {
    try {
      void o.lock?.(oui ? o.type : 'landscape')?.catch(() => undefined);
    } catch {
      // Pas de verrouillage possible : tant pis.
    }
  };
  const nav = navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } };
  if (oui) {
    void nav.wakeLock?.request('screen').then((v) => (veille = v)).catch(() => undefined);
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      pleinEcranDemande = true;
      void document.documentElement.requestFullscreen().then(verrouiller, () => (pleinEcranDemande = false));
    } else verrouiller();
    return;
  }
  void veille?.release().catch(() => undefined);
  veille = null;
  verrouiller();
  if (pleinEcranDemande && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  pleinEcranDemande = false;
}

// --- Les dessins des cartes (2D) ----------------------------------------------------------------

/** Un minerai (bloc carré à éclats, ou pépite en caillou), ou la TNT. */
export function dessinerObjet(c: CanvasRenderingContext2D, o: Objet, x: number, y: number, k = 1): void {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  if (o.sorte === 'tnt') {
    c.fillStyle = '#d63a2f';
    c.fillRect(-24, -24, 48, 48);
    c.fillStyle = '#fff8ee';
    c.fillRect(-24, -9, 48, 18);
    c.fillStyle = '#4a3833';
    c.font = '700 15px Andika, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('TNT', 0, 1);
    c.fillRect(-1.5, -34, 3, 10);
  } else if (o.forme === 'bloc') {
    const [a, b] = COULEURS[o.matiere];
    c.fillStyle = b;
    c.fillRect(-24, -24, 48, 48);
    c.fillStyle = a;
    c.fillRect(-20, -20, 40, 40);
    // Plus de petits éclats carrés ici : on les prenait pour le symbole du fer.
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fillRect(-20, -20, 40, 5);
  } else {
    const [a, b] = COULEURS[o.matiere];
    const caillou = (p: ReadonlyArray<readonly [number, number]>, couleur: string): void => {
      c.fillStyle = couleur;
      c.beginPath();
      for (const [px, py] of p) c.lineTo(px, py);
      c.closePath();
      c.fill();
    };
    caillou(
      [
        [-18, 4],
        [-10, -14],
        [8, -16],
        [19, -2],
        [12, 15],
        [-8, 16],
      ],
      b,
    );
    caillou(
      [
        [-12, 2],
        [-7, -9],
        [6, -10],
        [12, -1],
        [8, 9],
        [-5, 10],
      ],
      a,
    );
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.fillRect(-4, -6, 5, 5);
  }
  if (o.sorte === 'minerai') dessinerSymbole(c, SYMBOLES[o.matiere], o.forme === 'bloc' ? 11 : 8, COULEURS[o.matiere][1]);
  c.restore();
}

/** Le symbole de la matière au milieu de son image (le même que sur ses éclats en 3D). */
function dessinerSymbole(c: CanvasRenderingContext2D, s: Symbole, r: number, couleur: string): void {
  c.save();
  c.fillStyle = couleur;
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2.5;
  c.lineJoin = 'round';
  c.beginPath();
  const trait = (largeur: number, angles: number[]): void => {
    for (const a of angles) {
      c.save();
      c.rotate(a);
      c.rect(-r * 1.1, -largeur / 2, r * 2.2, largeur);
      c.restore();
    }
  };
  if (s === 'carre') c.rect(-r, -r, 2 * r, 2 * r);
  else if (s === 'rond') c.arc(0, 0, r, 0, Math.PI * 2);
  else if (s === 'triangle') (c.moveTo(0, -r * 1.1), c.lineTo(r * 1.1, r * 0.8), c.lineTo(-r * 1.1, r * 0.8), c.closePath());
  else if (s === 'losange') (c.moveTo(0, -r * 1.2), c.lineTo(r, 0), c.lineTo(0, r * 1.2), c.lineTo(-r, 0), c.closePath());
  else if (s === 'anneau') (c.arc(0, 0, r, 0, Math.PI * 2), c.moveTo(r * 0.5, 0), c.arc(0, 0, r * 0.5, 0, Math.PI * 2, true));
  else if (s === 'croix') trait(r * 0.6, [Math.PI / 4, -Math.PI / 4]);
  else trait(r * 0.5, [Math.PI / 2, Math.PI / 2 + Math.PI / 3, Math.PI / 2 - Math.PI / 3]);
  c.stroke();
  c.fill('evenodd');
  c.restore();
}

function imageObjet(o: Objet, taille = 120, classe = 'golem-objet'): HTMLCanvasElement {
  const t = creer('canvas', classe);
  t.width = taille;
  t.height = taille;
  dessinerObjet(t.getContext('2d')!, o, taille / 2, taille / 2, taille / 60);
  return t;
}

function nomCible(c: Cible): string {
  // « les pépites d’or », « les blocs d’émeraude » : de devant une voyelle s'élide.
  return remplir(T.formes[c.forme][1]!, { matiere: T.matieres[c.matiere] }).replace(/ de ([aeiouyéèêh])/iu, ' d’$1');
}

// --- Une manche --------------------------------------------------------------------------------

type Mode = 'double' | 'pilotage' | 'caisses';
type Controle = { sorte: 'inclinaison'; sens: 1 | -1 } | { sorte: 'doigt' };

interface Posee {
  id: number;
  distance: number;
  fini: boolean;
}
interface EpreuvePosee extends Posee {
  epreuve: Epreuve;
}
interface ObjetPose {
  id: number;
  fini: boolean;
  cible: boolean;
  /** La part de son vol déjà faite (1 : il passe le golem), et la durée de ce vol (s). */
  part: number;
  vol: number;
  /** Le moment où il est apparu (s). */
  entree: number;
}
/** Au moins ce temps (s) entre la fin d'un minerai et l'arrivée du suivant : on voit si c'est réussi. */
const SOUFFLE = 0.3;

interface OptionsManche {
  mode: Mode;
  niveaux: Niveaux;
  cible: Cible;
  duree: number;
  /** Le numéro de la manche dans la journée : chacune part un peu plus vite que la précédente. */
  manche?: number;
  wagons: number;
  entete: string;
  lieu: IdLieu;
  controle: Controle;
  modeles: Modeles;
}

/** Le départ (s) : la caméra passe derrière la barque, qui prend sa vitesse ; rien ne compte encore. */
const DEPART = 2.4;
/** La fin d'une manche (s) : le petit golem est ramené, ou file encore devant. */
const FIN_RATTRAPE = 4;
const FIN_AUTRE = 2.4;
const FIN_ECHAUFFEMENT = 1;
/** Sous ce niveau de pilotage, l'échauffement montre les cercles d'un repère qui flotte. */
const NIVEAU_REPERES = 3;

/** Le morceau de chaque lieu. */
const MUSIQUES: Record<IdLieu, Piste> = { mine: 'chantier', riviere: 'trampoline', foret: 'bois', montagne: 'glaces', volcan: 'autos' };

/** Une manche ; se résout avec les mesures, ou null si l'enfant l'a arrêtée. */
function courir(f: HTMLElement, o: OptionsManche): Promise<Mesures | null> {
  return new Promise((fini) => {
    const { mode } = o;
    const cadre = creer('section', 'golem3d');
    const toile = creer('canvas', 'golem-toile');
    // En haut : la poursuite (le golem à gauche, le petit golem à droite, l'écart entre eux) ; à
    // l'échauffement, une simple barre qui se remplit. Jamais de temps qui reste.
    const haut = creer('div', 'golem-haut');
    const barre = creer('div', mode === 'double' ? 'golem-poursuite' : 'golem-barre');
    const avance = creer('div', mode === 'double' ? 'golem-tete' : 'golem-reste');
    barre.append(avance);
    if (mode === 'double') barre.append(creer('div', 'golem-tete petite'));
    haut.append(creer('span', 'golem-entete', o.entete), barre);
    const pause = bouton('golem-pause', T.pause);
    const bords = { '-1': creer('div', 'golem-bord gauche'), '1': creer('div', 'golem-bord droite') };
    cadre.append(toile, bords['-1'], bords['1'], haut, pause);
    const attrape = creer('div', 'golem-zone-droite', T.toucheIci);
    if (mode !== 'pilotage') {
      if (avecRappel(o.niveaux.caisses)) {
        const rappel = creer('div', 'golem-rappel');
        rappel.append(imageObjet({ sorte: 'minerai', ...o.cible }, 80, 'golem-rappel-image'));
        cadre.append(rappel);
      }
      cadre.append(attrape);
    }
    if (mode !== 'caisses' && o.controle.sorte === 'doigt') cadre.append(creer('div', 'golem-zone-gauche'));
    // Pendant l'échauffement du pilotage : une petite tablette montre de quel côté pencher.
    const apprend = mode === 'pilotage' && o.niveaux.pilotage <= NIVEAU_REPERES;
    const tablette = creer('div', 'golem-penche');
    if (apprend && o.controle.sorte === 'inclinaison') {
      tablette.append(creer('div', 'golem-penche-tablette'));
      cadre.append(tablette);
    }
    f.replaceChildren(cadre);
    const riviere = creerRiviere(Math.random);
    const scene = creerScene(toile, { lieu: o.lieu, wagons: o.wagons, riviere, modeles: o.modeles, poursuite: mode === 'double', reperes: apprend });
    bloquerEcran(true);

    const pil = reglagePilotage(mode === 'caisses' ? 3 : o.niveaux.pilotage);
    const cai = reglageCaisses(o.niveaux.caisses);
    const m = mesuresVides();
    // Le temps de la manche (s) : négatif pendant le départ.
    let t = -DEPART;
    let d = 0;
    let x = 0;
    let virage = 0;
    let berge: -1 | 0 | 1 = 0;
    let allure = 1;
    let elan = 0;
    let serie = 0;
    /** La fin de la manche, une fois commencée : le temps passé (s) et sa durée. */
    let final: { age: number; duree: number } | null = null;
    // Le réglage fin (pilotage : vitesse ; minerais : temps pour attraper), et ses fenêtres de 10 s.
    let fp = 1;
    let fc = 1;
    const fenP = { ok: 0, n: 0 };
    const fenC = { ok: 0, n: 0 };
    let prochainReglage = 10;
    const parcours = creerParcours(o.niveaux.pilotage, Math.random);
    // Le premier cercle arrive un peu moins de deux secondes après le départ.
    let prochaineEpreuveA = pil.vitesse * (DEPART * 0.7 + 1.8);
    let prochainObjetDans = 1.6;
    const epreuves: EpreuvePosee[] = [];
    let objets: ObjetPose[] = [];
    // La position de repos de la tablette : relevée pendant le départ, quand elle est bien en main.
    let neutre = capteur.angle() ?? 0;
    let doigtX: number | null = null;
    let clavierDir = 0;
    let enPause = false;
    let arrete = false;
    let forcage: number | null = null;

    // La vitesse monte tout au long de la manche ; le réglage fin s'y ajoute en douceur.
    let fpDoux = 1;
    const auRythme = (): number => rythme(t / o.duree, fpDoux, o.manche);
    const vitesse = (): number => pil.vitesse * auRythme() * allure * (t < 0 ? 0.4 + 0.6 * (1 + t / DEPART) : 1);
    // Réussi ou raté : une marque, juste au-dessus du minerai (jamais tout au bord, ni sur le
    // bouton, ni sur la rivière devant la barque).
    const marque = creer('div', 'golem-marque');
    cadre.append(marque);
    const montrer = (id: number, bon: boolean): void => {
      const { x: mx, y: my } = scene.surEcran(id);
      marque.className = `golem-marque ${bon ? 'bien' : 'rate'}`;
      marque.style.left = `${Math.max(16, Math.min(84, mx * 100))}%`;
      marque.style.top = `${Math.max(22, Math.min(54, my * 100 - 13))}%`;
      marque.getAnimations().forEach((a) => a.cancel());
      marque.animate([{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1.15, offset: 0.2 }, { opacity: 1, scale: 1, offset: 0.65 }, { opacity: 0, scale: 1 }], { duration: 750, easing: 'ease-out' });
    };
    // Un seul minerai à la fois : on peut l'attraper dès qu'il apparaît, et jusqu'à ce qu'il sorte
    // de l'écran, juste après la barque.
    const enVol = (): ObjetPose | undefined => objets.find((p) => !p.fini);

    const toucher = (): void => {
      if (mode === 'pilotage' || enPause || final || t < 0) return;
      attrape.animate([{ scale: 1 }, { scale: 0.86 }, { scale: 1 }], 180);
      const p = enVol();
      if (!p) {
        m.dansLeVide++;
        return;
      }
      p.fini = true;
      montrer(p.id, p.cible);
      scene.attraper(p.id, p.cible);
      prochainObjetDans = Math.max(prochainObjetDans, SOUFFLE);
      elan = elanApres(elan, p.cible);
      fenC.n++;
      if (p.cible) {
        m.cibles++;
        m.attrapees++;
        m.reactions.push(Math.round((t - p.entree) * 1000));
        fenC.ok++;
        if (!bruitage.son('etoile', 0.6)) bruitage.ticket();
      } else {
        m.pieges++;
        m.piegesAttrapes++;
        bruitage.erreur();
      }
    };

    // Les gestes : la moitié droite attrape ; la moitié gauche pilote (au doigt).
    const moitieDroite = (e: PointerEvent): boolean => {
      const r = cadre.getBoundingClientRect();
      return e.clientX > r.left + r.width / 2;
    };
    const versX = (e: PointerEvent): number => {
      const r = cadre.getBoundingClientRect();
      return Math.max(-1, Math.min(1, ((e.clientX - r.left) / (r.width / 2)) * 2 - 1));
    };
    let doigtPilote: number | null = null;
    cadre.addEventListener('pointerdown', (e) => {
      if (e.target === pause || enPause) return;
      e.preventDefault();
      if (moitieDroite(e)) toucher();
      else if (o.controle.sorte === 'doigt' && mode !== 'caisses') {
        doigtPilote = e.pointerId;
        doigtX = versX(e);
      }
    });
    cadre.addEventListener('pointermove', (e) => {
      if (e.pointerId === doigtPilote) doigtX = versX(e);
    });
    const lacher = (e: PointerEvent): void => {
      if (e.pointerId === doigtPilote) doigtPilote = null;
    };
    cadre.addEventListener('pointerup', lacher);
    cadre.addEventListener('pointercancel', lacher);
    const clavier = (e: KeyboardEvent): void => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.type === 'keydown' && !e.repeat) toucher();
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        const s = e.code === 'ArrowLeft' ? -1 : 1;
        if (e.type === 'keydown') clavierDir = s;
        else if (clavierDir === s) clavierDir = 0;
      }
    };
    window.addEventListener('keydown', clavier);
    window.addEventListener('keyup', clavier);

    // La pause : le bouton en haut à gauche, ou quand on quitte l'application.
    const carton = creer('div', 'golem-pause-fond');
    carton.hidden = true;
    const carteP = creer('div', 'exercice golem-pause-carte');
    const reprendre = bouton('bouton-principal', T.reprendre);
    const arreter = bouton('bouton-secondaire', T.arreter);
    const actionsP = creer('div', 'exercice-actions');
    actionsP.append(arreter, reprendre);
    carteP.append(creer('p', 'exercice-titre', T.pause), actionsP);
    carton.append(carteP);
    cadre.append(carton);
    const mettrePause = (oui: boolean): void => {
      enPause = oui;
      carton.hidden = !oui;
      // Au retour (après être sorti de l'appli, la veille a été relâchée) : on la redemande.
      if (!oui && !veille) bloquerEcran(true);
    };
    pause.addEventListener('click', () => {
      bruitage.touche();
      mettrePause(true);
    });
    reprendre.addEventListener('click', () => {
      bruitage.touche();
      mettrePause(false);
    });
    arreter.addEventListener('click', () => {
      bruitage.touche();
      arrete = true;
    });
    const cache = (): void => {
      if (document.hidden) mettrePause(true);
    };
    document.addEventListener('visibilitychange', cache);

    // Pour les essais sur ordinateur : l'état du jeu, lisible et pilotable par un robot de test.
    if (new URLSearchParams(location.search).has('essai')) {
      (window as unknown as Record<string, unknown>).golem = {
        etat: () => ({ t, d, x, fp, fc, elan, allure, berge, final: final !== null, rendu: scene.infos(), mesures: { ...m }, prochaine: epreuves.find((p) => !p.fini)?.epreuve ?? null, rythme: auRythme(), aPortee: objets.filter((p) => !p.fini).map((p) => p.cible), vols: objets.filter((p) => !p.fini).map((p) => ({ part: p.part, vol: p.vol })), v: vitesse(), ecran: objets.filter((p) => !p.fini).map((p) => scene.surEcran(p.id)) }),
        toucher,
        piloter: (v: number | null) => (forcage = v),
        finir: () => (t = o.duree),
        niveau: () => ({ ...o.niveaux }),
        // Pour voir la fin sans jouer trois minutes : tout réussi, ou tout raté.
        noter: (reussi: boolean) => Object.assign(m, reussi ? { epreuves: 10, reussies: 10, cibles: 10, attrapees: 10, pieges: 2, piegesAttrapes: 0 } : { epreuves: 10, reussies: 2, cibles: 10, attrapees: 2, pieges: 2, piegesAttrapes: 2 }),
        pause: (oui: boolean) => mettrePause(oui),
      };
    }

    const terminer = (resultatManche: Mesures | null): void => {
      window.removeEventListener('keydown', clavier);
      window.removeEventListener('keyup', clavier);
      document.removeEventListener('visibilitychange', cache);
      bloquerEcran(false);
      scene.liberer();
      fini(resultatManche);
    };

    let avant = performance.now();
    const image = (maintenant: number): void => {
      const dt = Math.min(0.05, (maintenant - avant) / 1000);
      avant = maintenant;
      if (arrete) return terminer(null);
      if (enPause) {
        requestAnimationFrame(image);
        return;
      }
      t += dt;
      if (!final && t >= o.duree) {
        const gagne = mode === 'double' && rattrape(m);
        final = { age: 0, duree: mode !== 'double' ? FIN_ECHAUFFEMENT : gagne ? FIN_RATTRAPE : FIN_AUTRE };
        scene.finale(gagne);
        cadre.classList.add('fini');
        if (gagne) window.setTimeout(() => bruitage.son('envol', 0.7), 500);
      }
      if (final) final.age += dt;
      const joue = t >= 0 && !final;
      // À la fin, la barque ralentit doucement ; contre une berge aussi.
      allure = final ? Math.max(0.45, allure - dt * 0.5) : allureApres(allure, berge !== 0, dt);
      fpDoux += (fp - fpDoux) * Math.min(1, dt * 0.6);
      const v = vitesse();
      d += v * dt;

      // Le pilotage.
      let vx = 0;
      if (mode === 'caisses' || !joue) vx = Math.max(-VITESSE_COTE, Math.min(VITESSE_COTE, -x * 3));
      else if (forcage !== null) vx = forcage;
      else if (clavierDir) vx = clavierDir * VITESSE_COTE;
      else if (o.controle.sorte === 'inclinaison') {
        const a = capteur.angle();
        vx = a === null ? 0 : vitesseDeCote(o.controle.sens * (a - neutre));
      } else if (doigtX !== null) vx = Math.max(-VITESSE_COTE, Math.min(VITESSE_COTE, (doigtX - x) * 6));
      if (t < 0) neutre += ((capteur.angle() ?? neutre) - neutre) * Math.min(1, dt * 4);
      // Dans un virage, le courant pousse la barque vers l'extérieur (pas pendant les minerais seuls).
      x += (vx + (mode === 'caisses' || !joue ? 0 : riviere.derive(d, vitesse()))) * dt;
      const limite = 1 - DEMI_WAGONNET;
      const avantBerge = berge;
      berge = 0;
      if (Math.abs(x) > limite) {
        x = Math.sign(x) * limite;
        if (joue && mode !== 'caisses') {
          berge = x > 0 ? 1 : -1;
          if (berge !== avantBerge) {
            m.murs++;
            scene.frotter(berge);
            bruitage.son('mur', 0.35);
            navigator.vibrate?.(35);
          }
        }
      }
      if (berge !== avantBerge) for (const c of [-1, 1] as const) bords[c].classList.toggle('contact', berge === c);
      virage += (vx / VITESSE_COTE - virage) * Math.min(1, dt * 6);

      // Les cercles et les rochers.
      if (mode !== 'caisses' && !final) {
        while (prochaineEpreuveA <= d + PORTEE_VUE) {
          const { epreuve, ecart } = parcours.suivante();
          epreuves.push({ id: scene.poserEpreuve(epreuve, prochaineEpreuveA), distance: prochaineEpreuveA, fini: false, epreuve });
          prochaineEpreuveA += ecartAuRythme(ecart, auRythme());
        }
        for (const p of epreuves) {
          if (p.fini || p.distance > d) continue;
          p.fini = true;
          const ok = reussitEpreuve(p.epreuve, x);
          m.epreuves++;
          fenP.n++;
          elan = elanApres(elan, ok);
          if (ok) {
            m.reussies++;
            fenP.ok++;
            if (p.epreuve.sorte === 'cercle') bruitage.cercle(serie++);
          } else {
            serie = 0;
            if (p.epreuve.sorte === 'rocher') bruitage.son('mur', 0.5);
          }
          scene.marquerEpreuve(p.id, ok);
        }
        if (epreuves.length > 40) epreuves.splice(0, epreuves.findIndex((p) => !p.fini));
      }
      if (apprend) {
        // La petite tablette penche vers le prochain cercle, tant qu'on n'est pas en face.
        const but = epreuves.find((p) => !p.fini)?.epreuve;
        const ecart = but && joue ? but.x - x : 0;
        tablette.style.setProperty('--penche', `${Math.abs(ecart) < 0.2 ? 0 : Math.sign(ecart) * 20}deg`);
      }

      // Les minerais.
      if (mode !== 'pilotage' && joue) {
        prochainObjetDans -= dt;
        if (prochainObjetDans <= 0 && !enVol()) {
          prochainObjetDans = cai.intervalle * (0.8 + Math.random() * 0.4);
          const ob = prochainObjet(o.cible, cai.ressemblance, Math.random);
          // Son allure est celle du moment, et il la garde : la barque peut freiner ou relancer, pas lui.
          const r = auRythme();
          const vol = dureeVol(cai.fenetre / fc, r);
          objets.push({ id: scene.poserObjet(ob, departVol(pil.vitesse * r, vol)), part: 0, vol, fini: false, cible: estLaCible(ob, o.cible), entree: t });
        }
        for (const p of objets) {
          p.part += dt / p.vol;
          scene.deplacerObjet(p.id, p.part);
          if (p.fini || (p.part < SORTIE_MAX && !scene.horsEcran(p.id))) continue;
          // Il a disparu de l'écran sans qu'on l'ait touché : un bon est raté, un piège est réussi.
          p.fini = true;
          prochainObjetDans = Math.max(prochainObjetDans, SOUFFLE);
          montrer(p.id, !p.cible);
          scene.passer(p.id, !p.cible);
          elan = elanApres(elan, !p.cible);
          fenC.n++;
          if (p.cible) {
            m.cibles++;
            bruitage.erreur();
          } else {
            m.pieges++;
            fenC.ok++;
            bruitage.retenu();
          }
        }
        objets = objets.filter((p) => !p.fini);
      }

      // Le réglage fin, toutes les dix secondes.
      if (joue && t >= prochainReglage) {
        prochainReglage += 10;
        if (mode !== 'caisses') fp = affiner(fp, fenP.ok, fenP.n);
        if (mode !== 'pilotage') fc = affiner(fc, fenC.ok, fenC.n);
        fenP.ok = fenP.n = fenC.ok = fenC.n = 0;
      }

      const part = Math.max(0, Math.min(1, t / o.duree));
      const approche = mode === 'double' ? avancePoursuite(part, m) : part;
      avance.style.setProperty('--avance', String(final && mode !== 'double' ? 1 : approche));
      scene.image({ dt, d, x, virage, allure, elan, approche, rythme: auRythme(), berge, depart: Math.min(1, 1 + t / DEPART) });
      if (final && final.age >= final.duree) terminer(m);
      else requestAnimationFrame(image);
    };
    requestAnimationFrame(image);
  });
}

// --- Les cartes ----------------------------------------------------------------------------------

function carte(f: HTMLElement, titre: string, contenu: HTMLElement[], boutons: string[]): Promise<number> {
  return new Promise((ok) => {
    const s = creer('section', 'exercice golem-carte');
    const actions = creer('div', 'exercice-actions');
    boutons.forEach((libelle, i) => {
      const b = bouton(i === boutons.length - 1 ? 'bouton-principal' : 'bouton-secondaire', libelle);
      b.addEventListener('click', () => {
        bruitage.touche();
        ok(i);
      });
      actions.append(b);
    });
    s.append(creer('p', 'exercice-titre', titre), ...contenu, actions);
    f.replaceChildren(s);
  });
}

/** L'écran de consigne : la cible, tout ce qu'il faut laisser passer, puis « OK ». */
function consigne(f: HTMLElement, titre: string, cible: Cible, niveauCaisses: number, avant: HTMLElement[] = []): Promise<number> {
  const pieges = creer('div', 'golem-pieges');
  for (const p of piegesPossibles(cible, reglageCaisses(niveauCaisses).ressemblance).slice(0, 8)) pieges.append(imageObjet(p, 64, 'golem-piege'));
  const contenu = [...avant, texteALire(remplir(T.consigne, { cible: nomCible(cible) })), imageObjet({ sorte: 'minerai', ...cible }), texteALire(T.laisse), pieges];
  if (!avecRappel(niveauCaisses)) contenu.push(texteALire(T.retiens));
  contenu.push(texteALire(T.pret));
  return carte(f, titre, contenu, [T.sortir, T.ok]);
}

/** Le réglage de l'inclinaison : la tablette droite, puis penchée à gauche ; rend le sens, ou
 *  null si l'enfant préfère le doigt. */
function reglerInclinaison(f: HTMLElement): Promise<1 | -1 | null> {
  return new Promise((ok) => {
    const s = creer('section', 'exercice golem-carte');
    const texte = texteALire(T.reglageTenir);
    const jauge = creer('div', 'golem-jauge');
    const point = creer('div', 'golem-jauge-point');
    jauge.append(point);
    const actions = creer('div', 'exercice-actions');
    const doigt = bouton('bouton-secondaire', T.parent.doigt);
    const suivant = bouton('bouton-principal', T.ok);
    actions.append(doigt, suivant);
    s.append(creer('p', 'exercice-titre', T.reglageTitre), texte, jauge, actions);
    f.replaceChildren(s);
    let neutre: number | null = null;
    let fini = false;
    const suivre = (): void => {
      if (fini) return;
      const a = capteur.angle() ?? 0;
      const ecart = neutre === null ? 0 : a - neutre;
      // Le point part toujours vers la gauche, comme la tablette : on ne connaît pas encore le sens
      // du capteur, et un point qui partirait de l'autre côté ferait pencher l'enfant à l'envers.
      point.style.left = `${50 - Math.min(45, Math.abs(ecart) * 2.5)}%`;
      if (neutre !== null && Math.abs(ecart) > 12) {
        fini = true;
        texte.replaceWith(texteALire(T.reglageBravo));
        bruitage.reussite();
        window.setTimeout(() => ok(ecart < 0 ? 1 : -1), 1200);
        return;
      }
      requestAnimationFrame(suivre);
    };
    suivant.addEventListener('click', () => {
      bruitage.touche();
      neutre = capteur.angle() ?? 0;
      suivant.hidden = true;
      const t2 = texteALire(T.reglageGauche);
      texte.replaceWith(t2);
    });
    doigt.addEventListener('click', () => {
      fini = true;
      ok(null);
    });
    requestAnimationFrame(suivre);
  });
}

// --- Le déroulé d'une partie -------------------------------------------------------------------

/** Une partie, avec sa musique, qui s'arrête quand on sort. */
export async function jouerGolem(f: HTMLElement): Promise<void> {
  try {
    await partie(f);
  } finally {
    musique.arreter();
    musique.endroit('ambiance-riviere', 0);
    musique.endroit('ambiance-feu', 0);
  }
}

/** Le réglage (la première fois), l'échauffement (une fois par jour), puis les manches du jour. */
async function partie(f: HTMLElement): Promise<void> {
  let s = lire();
  const jour = aujourdhui();
  if (s.jour !== jour) {
    s.jour = jour;
    s.manchesJour = 0;
    ecrire(s);
  }
  const total = manchesDuJour(s.minutes, s.duree);
  if (s.manchesJour >= total) {
    await carte(f, T.titre, [texteALire(T.finDuJour)], [T.sortir]);
    return;
  }

  // La présentation, et le lieu (dès qu'il y en a plusieurs).
  const ouverts = lieuxOuverts(s.wagons);
  const presentation = [texteALire(T.presentation), texteALire(T.difficile)];
  let lieu: IdLieu = ouverts[ouverts.length - 1]!;
  if (ouverts.length > 1) {
    presentation.push(texteALire(T.choisirLieu));
    const i = await carte(f, T.titre, presentation, [T.sortir, ...ouverts.map((l) => T.lieux[l])]);
    if (i === 0) return;
    lieu = ouverts[i - 1]!;
  } else if ((await carte(f, T.titre, presentation, [T.sortir, T.cestParti])) === 0) return;

  // Les arbres et les rochers du lieu se chargent pendant les cartes qui suivent.
  const chargement = chargerModeles(lieu);
  musique.demarrer(MUSIQUES[lieu]);
  musique.endroit(lieu === 'volcan' ? 'ambiance-feu' : 'ambiance-riviere', 0.8);

  // Le pilotage : l'inclinaison si la tablette la donne (réglée une fois par orientation).
  let controle: Controle = { sorte: 'doigt' };
  if (s.pilotage === 'inclinaison') {
    if (await capteur.demarrer()) {
      let sens = s.sens[orientation()];
      if (!sens) {
        const r = await reglerInclinaison(f);
        if (r) {
          sens = r;
          s = lire();
          s.sens = { ...s.sens, [orientation()]: r };
          ecrire(s);
        }
      }
      if (sens) controle = { sorte: 'inclinaison', sens };
    } else await carte(f, T.titre, [texteALire(T.pasDeCapteur)], [T.ok]);
  }

  const commun = { lieu, controle, modeles: await chargement };

  // L'échauffement, une fois par jour : chaque tâche seule (pour mesurer le coût de la double tâche).
  if (s.echauffement !== jour) {
    const cible = tireCible(Math.random);
    await carte(f, T.echauffement, [texteALire(controle.sorte === 'inclinaison' ? T.echauffePilotage : T.echauffePilotageDoigt)], [T.cestParti]);
    const mp = await courir(f, { mode: 'pilotage', niveaux: s.niveaux, cible, duree: DUREE_ECHAUFFEMENT, wagons: s.wagons, entete: T.echauffement, ...commun });
    if (!mp) return;
    s = lire();
    s.resultats.push(resultat(jour, 'pilotage', s.niveaux, mp));
    ecrire(s);
    if ((await consigne(f, T.echauffement, cible, s.niveaux.caisses, [texteALire(T.echauffeCaisses)])) === 0) return;
    const mc = await courir(f, { mode: 'caisses', niveaux: s.niveaux, cible, duree: DUREE_ECHAUFFEMENT, wagons: s.wagons, entete: T.echauffement, ...commun });
    if (!mc) return;
    s = lire();
    s.resultats.push(resultat(jour, 'caisses', s.niveaux, mc));
    s.echauffement = jour;
    ecrire(s);
  }

  // Les manches du jour.
  while (s.manchesJour < total) {
    const n = s.manchesJour + 1;
    const cible = tireCible(Math.random);
    const entete = remplir(T.mancheN, { n, total });
    if ((await consigne(f, entete, cible, s.niveaux.caisses, n === 1 ? [texteALire(T.lesDeux)] : [])) === 0) return;
    const m = await courir(f, { mode: 'double', niveaux: s.niveaux, cible, duree: s.duree, manche: n, wagons: s.wagons, entete, ...commun });
    if (!m) return;
    s = lire();
    const a = ajuster(s.niveaux, m, s.difficiles);
    s.resultats.push(resultat(jour, 'double', s.niveaux, m, s.duree));
    s.niveaux = a.niveaux;
    s.difficiles = a.difficiles;
    s.manchesJour++;
    const avant = s.wagons;
    if (a.etoile) s.wagons = Math.min(WAGONS_MAX, s.wagons + 1);
    const nouveau = lieuOuvertPar(avant, s.wagons);
    ecrire(s);
    const textes = [remplir(T.bilanManche, { pilotage: Math.round(100 * reussitePilotage(m)), caisses: Math.round(100 * reussiteCaisses(m)) })];
    textes.push(a.etoile ? T.etoile : T.presque);
    if (nouveau) textes.push(remplir(T.nouveauLieu, { lieu: T.lieux[nouveau].toLowerCase() }));
    if (a.monte.pilotage) textes.push(T.plusVite);
    if (a.monte.caisses) textes.push(T.plusMalin);
    if (a.descend) textes.push(T.plusDoux);
    if (a.etoile) {
      bruitage.finDeManche();
      confettis();
    }
    const derniere = s.manchesJour >= total;
    if ((await carte(f, entete, textes.map((x) => texteALire(x)), derniere ? [T.continuer] : [T.sortir, T.continuer])) === 0 && !derniere) return;
  }
  bruitage.finDeManche();
  await carte(f, T.titre, [texteALire(s.wagons === 0 ? T.finZero : s.wagons === 1 ? T.finUn : remplir(T.fin, { wagons: s.wagons })), texteALire(T.finDuJour)], [T.continuer]);
}

// --- Pour le parent ------------------------------------------------------------------------------

function choix<V extends string | number>(etiquette: string, valeurs: ReadonlyArray<[V, string]>, actuelle: V, changer: (v: V) => void): HTMLElement {
  const l = creer('label', 'golem-reglage', `${etiquette} : `);
  const sel = creer('select');
  for (const [v, nom] of valeurs) {
    const op = creer('option', '', nom);
    op.value = String(v);
    op.selected = v === actuelle;
    sel.append(op);
  }
  sel.addEventListener('change', () => {
    const v = valeurs.find(([x]) => String(x) === sel.value);
    if (v) changer(v[0]);
  });
  l.append(sel);
  return l;
}

/** Les résultats des manches, et les réglages du parent. */
export function voirResultats(f: HTMLElement): Promise<void> {
  return new Promise((fini) => {
    const s = lire();
    const modifier = (m: (x: Sauvegarde) => void): void => {
      const x = lire();
      m(x);
      ecrire(x);
    };
    const carteR = creer('section', 'exercice golem-resultats');
    const minutes = choix(
      T.parent.minutes,
      CHOIX_MINUTES.map((n) => [n, remplir(T.parent.minutesN, { n })] as [number, string]),
      s.minutes,
      (v) => modifier((x) => (x.minutes = v)),
    );
    const duree = choix(
      T.parent.duree,
      DUREES_MANCHE.map((d) => [d, d === 90 ? T.parent.duree90 : T.parent.duree180] as [number, string]),
      s.duree,
      (v) => modifier((x) => (x.duree = v)),
    );
    const pilotage = choix<Pilotage>(
      T.parent.pilotage,
      [
        ['inclinaison', T.parent.inclinaison],
        ['doigt', T.parent.doigt],
      ],
      s.pilotage,
      (v) => modifier((x) => (x.pilotage = v)),
    );
    // Si la barque part du mauvais côté : on retourne le sens appris, sans refaire le réglage.
    const inverser = bouton('bouton-secondaire', T.parent.inverserSens);
    inverser.disabled = !Object.keys(s.sens).length;
    inverser.addEventListener('click', () => {
      modifier((x) => {
        for (const k of Object.keys(x.sens) as Orientation[]) x.sens[k] = x.sens[k] === 1 ? -1 : 1;
      });
      inverser.disabled = true;
      inverser.textContent = T.parent.sensInverse;
    });
    const refaire = bouton('bouton-secondaire', T.parent.refaireReglage);
    refaire.addEventListener('click', () => {
      modifier((x) => (x.sens = {}));
      refaire.disabled = true;
      refaire.textContent = T.parent.reglageEfface;
    });
    const tableau = creer('table', 'golem-tableau');
    const tete = creer('tr');
    for (const col of T.parent.colonnes) tete.append(creer('th', '', col));
    tableau.append(tete);
    const echauffe = (date: string, sorte: 'pilotage' | 'caisses'): Resultat | undefined => s.resultats.find((x) => x.date === date && x.sorte === sorte);
    const pourcent = (v: number | null): string => (v === null ? '–' : `${v} %`);
    for (const r of [...s.resultats].reverse().slice(0, 40)) {
      const l = creer('tr', r.sorte === 'double' ? '' : 'echauffement');
      const seulC = r.sorte === 'double' ? echauffe(r.date, 'caisses') : undefined;
      const seulP = r.sorte === 'double' ? echauffe(r.date, 'pilotage') : undefined;
      const coutCaisses = seulC?.dprime !== undefined && r.dprime !== undefined ? cout(seulC.dprime, r.dprime) : null;
      const coutPilotage = seulP ? cout(seulP.pilotage, r.pilotage) : null;
      const date = r.sorte === 'double' ? r.date : `${r.date} (${r.sorte === 'pilotage' ? T.parent.seulChemin : T.parent.seulesCaisses})`;
      for (const v of [date, r.niveaux.pilotage, r.niveaux.caisses, r.sorte === 'caisses' ? '–' : `${r.pilotage} %`, r.sorte === 'pilotage' ? '–' : `${r.caisses} %`, r.oubliees, r.erreurs, r.reaction ? `${r.reaction} ms` : '–', r.regularite ? `${r.regularite} ms` : '–', r.dprime === undefined ? '–' : r.dprime.toFixed(2), pourcent(coutPilotage), pourcent(coutCaisses)]) l.append(creer('td', '', String(v)));
      tableau.append(l);
    }
    const effacer = bouton('bouton-secondaire', T.parent.effacer);
    let sur = false;
    effacer.addEventListener('click', () => {
      if (!sur) {
        sur = true;
        effacer.textContent = `${T.parent.effacer} ?`;
        return;
      }
      const x = lire();
      ecrire({ ...neuve(), minutes: x.minutes, duree: x.duree, pilotage: x.pilotage, sens: x.sens });
      fini();
    });
    const fermer = bouton('bouton-principal', T.parent.fermer);
    fermer.addEventListener('click', () => fini());
    const actions = creer('div', 'exercice-actions');
    actions.append(effacer, fermer);
    const fait = s.jour === aujourdhui() ? s.manchesJour : 0;
    carteR.append(
      creer('p', 'exercice-titre', T.parent.titre),
      minutes,
      duree,
      pilotage,
      inverser,
      refaire,
      creer('p', 'golem-aide', remplir(T.parent.aujourdhui, { fait, total: manchesDuJour(s.minutes, s.duree) })),
      s.resultats.length ? tableau : creer('p', '', T.parent.aucun),
      creer('p', 'golem-aide', T.parent.aide),
      creer('p', 'golem-aide', remplir(T.parent.niveaux, { ...s.niveaux, wagons: s.wagons })),
      actions,
    );
    f.replaceChildren(carteR);
  });
}
