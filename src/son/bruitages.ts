// Bruitages. D'abord des fichiers enregistrés (public/sons/, générés par scripts/generer-sons.mjs,
// mis en cache hors ligne) ; tant qu'un fichier manque ou n'est pas encore chargé, le son est
// fabriqué dans le code avec Web Audio. Le son d'erreur est doux et neutre, jamais une sanction.

import NIVEAUX from './niveaux.json';

let contexte: AudioContext | null = null;
let volume: GainNode | null = null;
const CLE_MUET = 'jeu-edu:muet';
let muet = lireMuet();

/** Le choix « muet » est une préférence de la tablette : il est mémorisé à part de la sauvegarde. */
function lireMuet(): boolean {
  try {
    return localStorage.getItem(CLE_MUET) === '1';
  } catch {
    return false;
  }
}

// Le jeu passe à l'arrière-plan (écran éteint, autre appli) : tout le son se tait, musique et
// ambiances comprises, et reprend au retour. Avant, la musique continuait dans la poche.
globalThis.document?.addEventListener('visibilitychange', () => {
  if (!contexte) return;
  if (document.visibilityState === 'hidden') void contexte.suspend();
  else void contexte.resume();
});

/** À appeler au premier toucher : les navigateurs n'autorisent le son qu'après un geste. */
export function demarrerSon(): void {
  if (!contexte) {
    contexte = new AudioContext();
    volume = contexte.createGain();
    volume.gain.value = muet ? 0 : 0.7;
    volume.connect(contexte.destination);
    for (const id of SONS) void charger(id);
  }
  if (contexte.state === 'suspended') void contexte.resume();
}

// --- Les fichiers enregistrés --------------------------------------------------------------
const DOSSIER = `${import.meta.env.BASE_URL}sons/`;
/** Les bruitages, chargés dès le premier toucher (quelques ko chacun). */
export type Bruit =
  | 'pas'
  | 'pas-neige'
  | 'arrosoir'
  | 'plantation'
  | 'cueillette'
  | 'porte'
  | 'habiller'
  | 'indice'
  | 'construction'
  | 'page'
  | 'tamponneuse'
  | 'etoile'
  | 'boing'
  | 'boing-rate'
  | 'mur'
  | 'fete-cloche'
  | 'fete-rires'
  | 'fete-popcorn'
  | 'fete-orgue'
  | 'ronron'
  | 'miaou'
  | 'canard'
  | 'envol'
  | 'rouge-gorge'
  | 'pas-pierre'
  | 'pas-bois'
  | 'boule'
  | 'pieces'
  | 'caisse'
  | 'plouf'
  | 'poisson'
  | 'lettre'
  | 'porte-maison'
  | 'ballon'
  | 'applaudir'
  | 'saut-neige';
const BRUITS: Bruit[] = ['pas', 'pas-neige', 'arrosoir', 'plantation', 'cueillette', 'porte', 'habiller', 'indice', 'construction', 'page', 'tamponneuse', 'etoile', 'boing', 'boing-rate', 'mur', 'fete-cloche', 'fete-rires', 'fete-popcorn', 'fete-orgue', 'ronron', 'miaou', 'canard', 'envol', 'rouge-gorge', 'pas-pierre', 'pas-bois', 'boule', 'pieces', 'caisse', 'plouf', 'poisson', 'lettre', 'porte-maison', 'ballon', 'applaudir', 'saut-neige'];
const STANDS_REUSSITE = ['chamboule', 'peche', 'confiserie', 'horloge', 'chantier'];
/** Les sons qu'on entend souvent existent en plusieurs versions (bruitage-pas, bruitage-pas-2…) : le
 *  jeu en change à chaque fois. */
const VARIANTES: Record<string, number> = {
  'bruitage-pas': 4,
  'bruitage-pas-neige': 4,
  'bruitage-pas-pierre': 4,
  'bruitage-pas-bois': 4,
  'bruitage-reussite': 3,
  'bruitage-reussite-chamboule': 2,
  'bruitage-reussite-peche': 2,
  'bruitage-reussite-confiserie': 2,
  'bruitage-reussite-horloge': 2,
  'bruitage-reussite-chantier': 2,
  'bruitage-tamponneuse': 3,
  'bruitage-boing': 3,
  'bruitage-miaou': 3,
  'bruitage-canard': 3,
  'bruitage-rouge-gorge': 3,
  'bruitage-fete-rires': 2,
  'bruitage-fete-cloche': 2,
  'bruitage-cueillette': 2,
  'bruitage-arrosoir': 2,
  'bruitage-plouf': 2,
};
const nomDeVariante = (id: string, v: number): string => (v === 0 ? id : `${id}-${v + 1}`);
/** La dernière version jouée de chaque son. */
const derniere = new Map<string, number>();
/** Une version prête de ce son, jamais la même deux fois de suite ; et son nom. */
function choisirVariante(id: string): [AudioBuffer | undefined, string] {
  const n = VARIANTES[id] ?? 1;
  const avant = derniere.get(id) ?? 0;
  const v = n > 1 ? (avant + 1 + Math.floor(Math.random() * (n - 1))) % n : 0;
  derniere.set(id, v);
  const nom = nomDeVariante(id, v);
  return prets.has(nom) ? [prets.get(nom), nom] : [prets.get(id), id];
}
const SONS = [
  'bruitage-touche',
  'bruitage-ouverture',
  'bruitage-reussite',
  'bruitage-erreur',
  'bruitage-fin',
  'bruitage-ticket',
  ...BRUITS.map((b) => `bruitage-${b}`),
  ...STANDS_REUSSITE.map((id) => `bruitage-reussite-${id}`),
].flatMap((id) => Array.from({ length: VARIANTES[id] ?? 1 }, (_, v) => nomDeVariante(id, v)));
const prets = new Map<string, AudioBuffer>();
const enCharge = new Map<string, Promise<AudioBuffer | null>>();

/** De combien monter ou baisser ce son pour que tous s'entendent pareil (mesuré à l'avance par
 *  scripts/niveaux-sons.mjs). */
export const niveauDe = (id: string): number => (NIVEAUX as Record<string, number>)[id] ?? 1;

/** Charge et décode un son de public/sons/ (null s'il n'existe pas). */
export function charger(id: string): Promise<AudioBuffer | null> {
  const deja = enCharge.get(id);
  if (deja) return deja;
  if (!contexte) return Promise.resolve(null);
  const c = contexte;
  const promesse = fetch(`${DOSSIER}${id}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((octets) => (octets ? c.decodeAudioData(octets) : null))
    .then((tampon) => {
      if (tampon) prets.set(id, tampon);
      return tampon;
    })
    .catch(() => null);
  enCharge.set(id, promesse);
  return promesse;
}

/** Oublie un son décodé (une musique d'une minute occupe 20 Mo de mémoire) : il sera rechargé au
 *  besoin, depuis le cache de l'appli. */
export function oublier(id: string): void {
  prets.delete(id);
  enCharge.delete(id);
}

/** Joue un son enregistré s'il est prêt ; faux sinon (on fabrique alors le son). */
function jouer(id: string, force = 0.9, hauteur = 1): boolean {
  const [tampon, nom] = choisirVariante(id);
  if (!contexte || !volume || !tampon) return false;
  if (volumes.bruitages <= 0) return true;
  const source = contexte.createBufferSource();
  source.buffer = tampon;
  source.playbackRate.value = hauteur;
  const g = contexte.createGain();
  g.gain.value = force * niveauDe(nom) * volumes.bruitages;
  source.connect(g).connect(volume);
  source.start();
  return true;
}

/** Volumes séparés réglés par le parent (0 à 1) ; 0 aussi pour ce que l'enfant a coupé. */
export const volumes = { bruitages: 1, musique: 1 };
export type SorteDeSon = keyof typeof volumes;
const demandes = { bruitages: 1, musique: 1 };

/** Ce que l'enfant coupe lui-même (menu « Les sons ») : une préférence de la tablette, à part de la
 *  sauvegarde. Les voix n'en font pas partie : il en a besoin pour les exercices. */
const CLE_COUPES = 'jeu-edu:sons-coupes';
const coupes = new Set<string>(lireCoupes());
function lireCoupes(): string[] {
  try {
    return (localStorage.getItem(CLE_COUPES) ?? '').split(',').filter(Boolean);
  } catch {
    return [];
  }
}
function appliquerVolumes(): void {
  for (const k of ['bruitages', 'musique'] as const) volumes[k] = coupes.has(k) ? 0 : demandes[k];
}

export function reglerVolumes(bruitages: number, musique: number): void {
  demandes.bruitages = Math.max(0, Math.min(1, bruitages));
  demandes.musique = Math.max(0, Math.min(1, musique));
  appliquerVolumes();
}

export const sonCoupe = (k: SorteDeSon): boolean => coupes.has(k);
export function couperSon(k: SorteDeSon, oui: boolean): void {
  if (oui) coupes.add(k);
  else coupes.delete(k);
  try {
    localStorage.setItem(CLE_COUPES, [...coupes].join(','));
  } catch {
    // Pas de stockage : le choix vaut pour cette fois.
  }
  appliquerVolumes();
}

/** La sortie son commune (null tant que l'enfant n'a pas touché l'écran). Le muet y coupe tout. */
export function sortieSon(): { contexte: AudioContext; volume: GainNode } | null {
  return contexte && volume ? { contexte, volume } : null;
}

export function estMuet(): boolean {
  return muet;
}

/** Une note douce : attaque rapide, extinction en douceur. */
function note(frequence: number, debut: number, duree: number, forceDemandee = 0.25, forme: OscillatorType = 'sine'): void {
  if (!contexte || !volume || volumes.bruitages <= 0) return;
  const force = Math.max(0.0002, forceDemandee * volumes.bruitages);
  const t = contexte.currentTime + debut;
  const oscillateur = contexte.createOscillator();
  const enveloppe = contexte.createGain();
  oscillateur.type = forme;
  oscillateur.frequency.setValueAtTime(frequence, t);
  enveloppe.gain.setValueAtTime(0.0001, t);
  enveloppe.gain.exponentialRampToValueAtTime(force, t + 0.012);
  enveloppe.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  oscillateur.connect(enveloppe).connect(volume);
  oscillateur.start(t);
  oscillateur.stop(t + duree + 0.05);
}

/** Un souffle de bruit filtré (balle qui part, boîtes qui tombent). */
function souffle(debut: number, duree: number, frequence: number, forceDemandee: number, glisse = 1): void {
  if (!contexte || !volume || volumes.bruitages <= 0) return;
  const force = Math.max(0.0002, forceDemandee * volumes.bruitages);
  const t = contexte.currentTime + debut;
  const echantillons = Math.ceil(contexte.sampleRate * duree);
  const tampon = contexte.createBuffer(1, echantillons, contexte.sampleRate);
  const donnees = tampon.getChannelData(0);
  for (let i = 0; i < echantillons; i++) donnees[i] = Math.random() * 2 - 1;
  const source = contexte.createBufferSource();
  source.buffer = tampon;
  const filtre = contexte.createBiquadFilter();
  filtre.type = 'bandpass';
  filtre.Q.value = 1.4;
  filtre.frequency.setValueAtTime(frequence, t);
  filtre.frequency.exponentialRampToValueAtTime(frequence * glisse, t + duree);
  const enveloppe = contexte.createGain();
  enveloppe.gain.setValueAtTime(0.0001, t);
  enveloppe.gain.exponentialRampToValueAtTime(force, t + 0.01);
  enveloppe.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  source.connect(filtre).connect(enveloppe).connect(volume);
  source.start(t);
}

export const bruitage = {
  /** Toucher une touche du clavier. */
  touche(): void {
    if (jouer('bruitage-touche', 0.6)) return;
    note(880, 0, 0.06, 0.08, 'triangle');
  },
  /** Ouvrir un stand. */
  ouverture(): void {
    if (jouer('bruitage-ouverture', 0.7)) return;
    [523, 659, 784].forEach((f, i) => note(f, i * 0.08, 0.25, 0.12, 'triangle'));
  },
  /** Bonne réponse : le son du stand (boîtes qui tombent, canard, bonbon…), sinon un carillon. */
  reussite(stand?: string): void {
    if (stand && jouer(`bruitage-reussite-${stand}`, 0.8)) return;
    if (jouer('bruitage-reussite', 0.8)) return;
    souffle(0, 0.35, 900, 0.25, 2.5);
    for (let i = 0; i < 5; i++) souffle(0.42 + i * 0.07 + Math.random() * 0.03, 0.12, 1800 + Math.random() * 1500, 0.35);
    note(784, 0.55, 0.3, 0.18);
    note(1047, 0.67, 0.45, 0.18);
  },
  /** Erreur : deux notes basses et douces, sans rien de punitif. */
  erreur(): void {
    if (jouer('bruitage-erreur', 0.6)) return;
    note(392, 0, 0.22, 0.12);
    note(349, 0.16, 0.32, 0.1);
  },
  /** Fin de manche : petite fanfare. */
  finDeManche(): void {
    if (jouer('bruitage-fin', 0.8)) return;
    [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, 0.4, 0.14, 'triangle'));
    note(1319, 0.5, 0.7, 0.12);
  },
  /** Un bruitage enregistré (rien tant qu'il n'est pas chargé : il n'a pas d'équivalent fabriqué).
   *  Vrai s'il a été joué : sinon, l'appelant peut jouer un son de secours.
   *  hauteur : 1, tel quel ; 2, une octave plus haut. */
  son(id: Bruit, force = 0.7, hauteur = 1): boolean {
    return jouer(`bruitage-${id}`, force, hauteur);
  },
  /** Un pas, jamais tout à fait le même : dans l'herbe sur les pavés ou sur des
   *  planches (sans enregistrement : de petits chocs sourds, fabriqués). */
  pas(sol: 'herbe' | 'pierre' | 'bois', force = 0.15): void {
    const h = 0.88 + Math.random() * 0.24;
    if (sol === 'herbe') {
      if (!jouer('bruitage-pas', force, h)) souffle(0, 0.08, 900 * h, force * 0.4, 0.7);
      return;
    }
    if (jouer(`bruitage-pas-${sol}`, force * 1.6, h)) return;
    if (sol === 'pierre') {
      souffle(0, 0.05, 1500 * h, force * 0.9, 0.6);
      note(210 * h, 0, 0.05, force * 0.35, 'triangle');
      return;
    }
    note(118 * h, 0, 0.09, force * 0.9, 'sine');
    note(236 * h, 0, 0.05, force * 0.3, 'triangle');
    souffle(0, 0.04, 700 * h, force * 0.5, 0.6);
  },
  /** Un pas dans la neige : le son enregistré, sinon un petit crissement de bruit filtré. */
  pasDansLaNeige(force = 0.25): void {
    if (jouer('bruitage-pas-neige', force, 0.88 + Math.random() * 0.24)) return;
    souffle(0, 0.09, 2600 + Math.random() * 900, force * 0.45, 0.7);
    souffle(0.05, 0.1, 1800 + Math.random() * 600, force * 0.35, 0.8);
  },
  /** Des tickets gagnés : petit scintillement. */
  /** Un cercle de lumière du Golem Express : une note douce, plus haute à chaque cercle d'une série. */
  cercle(serie: number): void {
    const gamme = [523, 587, 659, 784, 880, 1047, 1175, 1319];
    const f = gamme[serie < gamme.length ? serie : 5 + (serie % 3)]!;
    note(f, 0, 0.3, 0.11, 'triangle');
    note(f * 2, 0.03, 0.22, 0.035);
  },
  /** Un piège qu'on a bien laissé passer : deux notes douces qui montent. */
  retenu(): void {
    note(784, 0, 0.16, 0.08, 'triangle');
    note(1047, 0.09, 0.28, 0.08, 'triangle');
  },
  ticket(): void {
    if (jouer('bruitage-ticket', 0.7)) return;
    note(1568, 0, 0.18, 0.1, 'triangle');
    note(2093, 0.08, 0.3, 0.08, 'triangle');
  },
};
