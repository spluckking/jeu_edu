// La musique. Chaque moment a son morceau enregistré (public/sons/musique-*.mp3, généré par
// scripts/generer-sons.mjs) : promenade, exercices, détente, pause. Il boucle avec un fondu
// enchaîné, et passer d'un moment à l'autre fond aussi un morceau dans l'autre.
// Repli, tant qu'un fichier manque : la musique calme fabriquée ici (sinus et triangle, une
// petite mélodie pentatonique), seulement pour les exercices et la détente, comme avant.

import { charger, niveauDe, oublier, sortieSon, volumes } from './bruitages.ts';

const TEMPO = 76;
const NOIRE = 60 / TEMPO;
/** Gamme pentatonique de do majeur, sur deux octaves (Hz). */
const GAMME = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
/** Basses : do, la, fa, sol (une par mesure de 4 temps). */
const BASSES = [130.81, 110.0, 87.31, 98.0];
const VOLUME = 0.32;

let bus: GainNode | null = null;
let minuterie = 0;
let prochainTemps = 0;
let pas = 0;
let degre = 4;

function note(c: AudioContext, sortie: AudioNode, frequence: number, debut: number, duree: number, force: number, forme: OscillatorType): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = forme;
  o.frequency.value = frequence;
  g.gain.setValueAtTime(0.0001, debut);
  g.gain.exponentialRampToValueAtTime(force, debut + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  o.connect(g).connect(sortie);
  o.start(debut);
  o.stop(debut + duree + 0.05);
}

/** Programme les notes un peu en avance, pour une musique régulière même si l'image saccade. */
function programmer(): void {
  const son = sortieSon();
  if (!son || !bus) return;
  const c = son.contexte;
  while (prochainTemps < c.currentTime + 0.3) {
    const temps = pas % 16;
    if (temps % 4 === 0) {
      const basse = BASSES[Math.floor(pas / 4) % BASSES.length] ?? 130.81;
      note(c, bus, basse, prochainTemps, NOIRE * 3.8, 0.1, 'sine');
      note(c, bus, basse * 1.5, prochainTemps, NOIRE * 3.8, 0.04, 'sine');
    }
    // Une note sur deux environ, qui avance par petits pas : pas de saut brusque.
    if (temps % 2 === 0 && Math.random() < 0.75) {
      degre = Math.max(0, Math.min(GAMME.length - 1, degre + Math.round((Math.random() - 0.5) * 3)));
      note(c, bus, GAMME[degre] ?? 440, prochainTemps, NOIRE * 1.6, 0.05, 'triangle');
    }
    prochainTemps += NOIRE / 2;
    pas++;
  }
}

function demarrerFabriquee(): void {
  const son = sortieSon();
  if (!son || bus || volumes.musique <= 0) return;
  bus = son.contexte.createGain();
  bus.gain.setValueAtTime(0.0001, son.contexte.currentTime);
  bus.gain.exponentialRampToValueAtTime(Math.max(0.0002, VOLUME * volumes.musique), son.contexte.currentTime + 1.5);
  bus.connect(son.volume);
  prochainTemps = son.contexte.currentTime + 0.1;
  pas = 0;
  programmer();
  minuterie = window.setInterval(programmer, 100);
}

function arreterFabriquee(): void {
  const son = sortieSon();
  window.clearInterval(minuterie);
  if (!son || !bus) return;
  const b = bus;
  bus = null;
  b.gain.setTargetAtTime(0.0001, son.contexte.currentTime, 0.3);
  window.setTimeout(() => b.disconnect(), 1500);
}

// --- Les morceaux enregistrés ------------------------------------------------------------------
/** Le lieu : la promenade, un stand de révision, un jeu d'adresse ou la pause. */
export type Piste = 'ville' | 'ville-hiver' | 'ville-soir' | 'noel' | 'maison' | 'etang' | 'bois' | 'fete-soir' | 'roue' | 'promenade' | 'pause' | 'chamboule' | 'confiserie' | 'chantier' | 'horloge' | 'peche' | 'autos' | 'trampoline' | 'glaces' | 'chaises';
/** Les morceaux de la promenade en ville : ils changent avec la saison, l'heure et le quartier. */
const DEHORS: readonly Piste[] = ['ville', 'ville-hiver', 'ville-soir', 'noel', 'etang', 'bois'];
const ADRESSE: readonly Piste[] = ['autos', 'trampoline', 'glaces', 'chaises'];
/** Volume de chaque morceau : discret pendant les révisions, plus présent dans les jeux d'adresse. */
function niveau(piste: Piste): number {
  if (piste === 'promenade' || piste === 'fete-soir') return 0.4;
  if (DEHORS.includes(piste)) return 0.3;
  if (piste === 'maison') return 0.26;
  if (piste === 'roue') return 0.42;
  if (piste === 'pause') return 0.35;
  return ADRESSE.includes(piste) ? 0.45 : 0.28;
}
const FONDU = 2.5;

/** Les lieux où l'on reste longtemps ont plusieurs morceaux (musique-ville, musique-ville-2…) :
 *  chacun joue TOURS fois, puis fond dans le suivant. */
const VERSIONS: Partial<Record<Piste, number>> = {
  ville: 3,
  'ville-hiver': 3,
  'ville-soir': 2,
  noel: 2,
  promenade: 3,
  'fete-soir': 2,
  maison: 2,
  etang: 2,
  bois: 2,
  chamboule: 2,
  confiserie: 2,
  chantier: 2,
  horloge: 2,
  peche: 2,
  autos: 2,
};
const TOURS = 2;
/** Le prochain morceau de chaque lieu : le premier du jour change avec la date. */
const versions = new Map<Piste, number>();
function morceauSuivant(piste: Piste): string {
  const v = versions.get(piste) ?? new Date().getDate() % (VERSIONS[piste] ?? 1);
  versions.set(piste, (v + 1) % (VERSIONS[piste] ?? 1));
  return v === 0 ? `musique-${piste}` : `musique-${piste}-${v + 1}`;
}
interface Morceau {
  tampon: AudioBuffer;
  /** De combien le monter ou le baisser pour qu'il s'entende comme les autres. */
  niveau: number;
}
/** Le morceau, prêt à jouer ; s'il manque, le premier du lieu. */
async function chargerMorceau(piste: Piste): Promise<Morceau | null> {
  const id = morceauSuivant(piste);
  garderEnMemoire(id);
  const tampon = await charger(id);
  if (tampon) return { tampon, niveau: niveauDe(id) };
  const premier = `musique-${piste}`;
  if (id === premier) return null;
  garderEnMemoire(premier);
  const secours = await charger(premier);
  return secours && { tampon: secours, niveau: niveauDe(premier) };
}

interface Lecture {
  piste: Piste;
  gain: GainNode;
  sources: AudioBufferSourceNode[];
  minuterie: number;
  /** Combien de fois le morceau en cours a commencé, et celui d'après quand il est prêt. */
  tours: number;
  suivant: Morceau | null;
}
let lecture: Lecture | null = null;
let voulue: Piste | null = null;
/** Le morceau vraiment lancé : seulement une fois le son prêt (après le premier toucher). */
let lancee: Piste | null = null;

/** Les morceaux décodés gardés en mémoire : les trois derniers seulement. Avant, chaque morceau
 *  entendu y restait (20 Mo chacun) jusqu'à la fermeture du jeu. */
const enMemoire: string[] = [];
function garderEnMemoire(id: string): void {
  const i = enMemoire.indexOf(id);
  if (i >= 0) enMemoire.splice(i, 1);
  enMemoire.push(id);
  while (enMemoire.length > 3) oublier(enMemoire.shift()!);
}

/** Joue une boucle : chaque tour commence FONDU secondes avant la fin du précédent, en fondu. Au
 *  dernier tour d'un morceau, le suivant se prépare. */
function boucler(l: Lecture, morceau: Morceau, debut: number): void {
  const { tampon, niveau: force } = morceau;
  const son = sortieSon();
  if (!son || lecture !== l) return;
  const c = son.contexte;
  const source = c.createBufferSource();
  source.buffer = tampon;
  const g = c.createGain();
  const duree = tampon.duration;
  g.gain.setValueAtTime(0.0001, debut);
  g.gain.linearRampToValueAtTime(force, debut + FONDU);
  g.gain.setValueAtTime(force, debut + duree - FONDU);
  g.gain.linearRampToValueAtTime(0.0001, debut + duree);
  source.connect(g).connect(l.gain);
  source.start(debut);
  source.stop(debut + duree + 0.1);
  l.sources.push(source);
  if (l.sources.length > 3) l.sources.shift();
  const suivant = debut + duree - FONDU;
  if (++l.tours >= TOURS && (VERSIONS[l.piste] ?? 1) > 1) {
    void chargerMorceau(l.piste).then((t) => {
      if (t && lecture === l) l.suivant = t;
    });
  }
  l.minuterie = window.setTimeout(() => {
    const change = l.suivant;
    if (change) {
      l.suivant = null;
      l.tours = 0;
    }
    boucler(l, change ?? morceau, suivant);
  }, Math.max(0, (suivant - c.currentTime - 1) * 1000));
}

function couper(l: Lecture): void {
  const son = sortieSon();
  window.clearTimeout(l.minuterie);
  if (!son) return;
  l.gain.gain.cancelScheduledValues(son.contexte.currentTime);
  l.gain.gain.setValueAtTime(l.gain.gain.value, son.contexte.currentTime);
  l.gain.gain.linearRampToValueAtTime(0.0001, son.contexte.currentTime + 1.2);
  window.setTimeout(() => {
    for (const s of l.sources) s.stop();
    l.gain.disconnect();
  }, 1400);
}

// --- L'ambiance sous la musique, très bas : à la fête (foule lointaine, orgue de manège), en ville
// (oiseaux, petit vent). Une seule à la fois, en fondu.
let fond: { id: string; source: AudioBufferSourceNode; gain: GainNode } | null = null;
const AMBIANCES: Partial<Record<Piste, string>> = {
  promenade: 'ambiance-fete',
  'fete-soir': 'ambiance-fete',
  ville: 'ambiance-ville',
  'ville-hiver': 'ambiance-hiver',
  noel: 'ambiance-hiver',
  'ville-soir': 'ambiance-soir',
};
function ambiance(piste: Piste | null): void {
  const son = sortieSon();
  if (!son) return;
  const c = son.contexte;
  const id = piste ? AMBIANCES[piste] : undefined;
  if (fond && fond.id !== id) {
    const f = fond;
    fond = null;
    f.gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.4);
    window.setTimeout(() => f.source.stop(), 2000);
  }
  if (!id || fond) return;
  void charger(id).then((tampon) => {
    if (!tampon || fond || !piste || voulue !== piste) return;
    const source = c.createBufferSource();
    source.buffer = tampon;
    source.loop = true;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.linearRampToValueAtTime(0.16 * niveauDe(id) * volumes.musique, c.currentTime + 2);
    source.connect(gain).connect(son.volume);
    source.start();
    fond = { id, source, gain };
  });
}

// --- Les ambiances d'un endroit (l'eau de la rivière, les oiseaux du verger et du bois), en plus
// de celle du quartier : elles montent doucement quand on approche, et se taisent quand on s'éloigne.
export type AmbianceLocale = 'ambiance-riviere' | 'ambiance-oiseaux' | 'ambiance-fontaine' | 'ambiance-bois' | 'ambiance-moulin' | 'ambiance-etang' | 'ambiance-feu';
const locales = new Map<string, { source: AudioBufferSourceNode; gain: GainNode } | 'charge'>();
function ambianceLocale(id: string, force: number): void {
  const son = sortieSon();
  if (!son) return;
  const c = son.contexte;
  const cible = Math.max(0, Math.min(1, force)) * 0.2 * niveauDe(id) * volumes.musique;
  const l = locales.get(id);
  if (l === 'charge') return;
  if (!l) {
    if (cible < 0.002) return;
    locales.set(id, 'charge');
    void charger(id).then((tampon) => {
      // Pas de fichier : on n'essaie plus (« charge » reste).
      if (!tampon) return;
      const source = c.createBufferSource();
      source.buffer = tampon;
      source.loop = true;
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, c.currentTime);
      source.connect(gain).connect(son.volume);
      source.start();
      locales.set(id, { source, gain });
    });
    return;
  }
  l.gain.gain.setTargetAtTime(Math.max(0.0001, cible), c.currentTime, 0.6);
}

export const musique = {
  /** Règle le volume d'une ambiance d'endroit (0 : on ne l'entend plus, 1 : on y est). */
  endroit(id: AmbianceLocale, force: number): void {
    ambianceLocale(id, force);
  },
  /** Lance le morceau de ce lieu, en fondu depuis le précédent. */
  demarrer(piste: Piste): void {
    voulue = piste;
    const son = sortieSon();
    if (!son || volumes.musique <= 0) return;
    lancee = piste;
    ambiance(piste);
    if (lecture?.piste === piste) return;
    void chargerMorceau(piste).then((morceau) => {
      if (voulue !== piste || lecture?.piste === piste) return;
      if (!morceau) {
        // Pas de fichier : la musique fabriquée, seulement là où elle existait avant.
        if (lecture) couper(lecture);
        lecture = null;
        if (!DEHORS.includes(piste) && !['promenade', 'pause', 'fete-soir', 'maison', 'roue'].includes(piste)) demarrerFabriquee();
        else arreterFabriquee();
        return;
      }
      arreterFabriquee();
      if (lecture) couper(lecture);
      const c = son.contexte;
      const gain = c.createGain();
      gain.gain.value = niveau(piste) * volumes.musique;
      gain.connect(son.volume);
      const l: Lecture = { piste, gain, sources: [], minuterie: 0, tours: 0, suivant: null };
      lecture = l;
      boucler(l, morceau, c.currentTime + 0.05);
    });
  },
  /** Le morceau qui joue (ou qui se charge), s'il y en a un. */
  actuelle(): Piste | null {
    return lancee;
  },
  arreter(): void {
    voulue = null;
    lancee = null;
    ambiance(null);
    arreterFabriquee();
    if (lecture) couper(lecture);
    lecture = null;
  },
};
