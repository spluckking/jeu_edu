// Le trésor de Rose : une vieille lettre, cinq énigmes qui mènent chacune à un lieu (sans le nommer),
// une petite boîte à ouvrir avec un atelier des stands, un jeton et un indice à chaque fois. Avec les
// jetons, l'enfant écrit le nom du trésor. Puis il s'occupe de la petite tortue : quatre soins par jour
// et l'envie du jour donnent des cœurs ; elle grandit avec eux. Rien ne se perd jamais : ni cœurs, ni
// taille ; elle n'est pas malade et ne s'en va pas quand l'enfant ne vient pas.
// Pur : testé dans tortue.test.ts. Les textes sont dans content/ville/tortue.json.

import { ecartEnJours, type Jour } from '../memoire/jours.ts';

/** Combien d'énigmes on peut résoudre le même jour. */
export const ENIGMES_PAR_JOUR = 2;

export const SOINS = ['manger', 'bain', 'brosse', 'jeu'] as const;
export type Soin = (typeof SOINS)[number];

export interface EtatTortue {
  /** -1 : la lettre n'est pas ouverte ; 0…n-1 : l'énigme en cours ; n : le coffre ; n+1 : adoptée. */
  etape: number;
  /** Le dernier jour où une boîte a été ouverte, et combien ce jour-là. */
  jour: Jour;
  ceJour: number;
  /** Le nom de la petite tortue, et le jour de la rencontre ('' avant). */
  nom: string;
  adoptee: Jour;
  coeurs: number;
  /** Les soins du jour, et l'envie du jour. */
  soins: { jour: Jour; faits: Soin[]; envie: boolean };
  accessoires: string[];
  porte: string | null;
  /** Elle suit l'enfant dans la ville. */
  avecMoi: boolean;
}

export const tortueNeuve = (): EtatTortue => ({
  etape: -1,
  jour: '',
  ceJour: 0,
  nom: '',
  adoptee: '',
  coeurs: 0,
  soins: { jour: '', faits: [], envie: false },
  accessoires: [],
  porte: null,
  avecMoi: false,
});

export function lireTortue(brut: unknown): EtatTortue {
  const neuve = tortueNeuve();
  const o = brut as Partial<EtatTortue> | null;
  if (!o || typeof o !== 'object' || !Number.isInteger(o.etape)) return neuve;
  const texte = (v: unknown): string => (typeof v === 'string' ? v : '');
  const entier = (v: unknown): number => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0);
  const accessoires = Array.isArray(o.accessoires) ? [...new Set(o.accessoires.filter((x): x is string => typeof x === 'string'))] : [];
  const faits = Array.isArray(o.soins?.faits) ? SOINS.filter((s) => o.soins!.faits.includes(s)) : [];
  return {
    etape: Math.max(-1, o.etape as number),
    jour: texte(o.jour),
    ceJour: entier(o.ceJour),
    nom: texte(o.nom),
    adoptee: /^\d{4}-\d{2}-\d{2}$/.test(texte(o.adoptee)) ? texte(o.adoptee) : '',
    coeurs: entier(o.coeurs),
    soins: { jour: texte(o.soins?.jour), faits, envie: o.soins?.envie === true },
    accessoires,
    porte: typeof o.porte === 'string' && accessoires.includes(o.porte) ? o.porte : null,
    avecMoi: o.avecMoi === true,
  };
}

// --- La quête -------------------------------------------------------------------------------------

export const commencer = (e: EtatTortue): EtatTortue => (e.etape < 0 ? { ...e, etape: 0 } : e);

export const peutChercher = (e: EtatTortue, jour: Jour): boolean => e.jour !== jour || e.ceJour < ENIGMES_PAR_JOUR;

/** Ce que la quête demande aujourd'hui, fait sur le total : les boîtes du jour, puis le coffre (0 sur 0
 *  quand il n'y a plus rien à y faire). Le code du jour l'attend (code-du-jour.ts). */
export function queteDuJour(e: EtatTortue, jour: Jour, enigmes: number): { faits: number; total: number } {
  const faits = e.jour === jour ? e.ceJour : 0;
  if (e.etape > enigmes) return { faits, total: faits };
  if (e.etape === enigmes) return { faits, total: faits + 1 };
  return { faits, total: Math.min(ENIGMES_PAR_JOUR, faits + enigmes - Math.max(0, e.etape)) };
}

/** La boîte de l'énigme en cours est ouverte (null si ce n'est pas le moment). */
export function gagnerLeJeton(e: EtatTortue, jour: Jour, enigmes: number): EtatTortue | null {
  if (e.etape < 0 || e.etape >= enigmes || !peutChercher(e, jour)) return null;
  return { ...e, etape: e.etape + 1, jour, ceJour: e.jour === jour ? e.ceJour + 1 : 1 };
}

/** Ce que l'enfant a déjà : le jeton de la lettre et ceux des boîtes ouvertes, et leurs indices. */
export function carnet(e: EtatTortue, depart: string, etapes: ReadonlyArray<{ jeton: string; indice: string }>): { jetons: string[]; indices: string[] } {
  if (e.etape < 0) return { jetons: [], indices: [] };
  const faites = etapes.slice(0, e.etape);
  return { jetons: [depart, ...faites.map((x) => x.jeton)], indices: faites.map((x) => x.indice) };
}

/** Combien de lettres sont déjà posées d'office quand le mot résiste : une au 3e essai, puis une de
 *  plus tous les deux essais ; jamais tout le mot. */
export const lettresOffertes = (rates: number, longueur: number): number => (rates < 3 ? 0 : Math.min(longueur - 2, 1 + Math.floor((rates - 3) / 2)));

export function adopter(e: EtatTortue, nom: string, jour: Jour, enigmes: number): EtatTortue | null {
  return e.etape === enigmes ? { ...e, etape: enigmes + 1, nom, adoptee: jour, avecMoi: true } : null;
}
export const estAdoptee = (e: EtatTortue): boolean => e.adoptee !== '';

// --- Les soins -----------------------------------------------------------------------------------

export const soinsDuJour = (e: EtatTortue, jour: Jour): EtatTortue['soins'] => (e.soins.jour === jour ? e.soins : { jour, faits: [], envie: false });

/** Tous les soins du jour sont faits (l'envie est en plus). */
export const comblee = (e: EtatTortue, jour: Jour): boolean => soinsDuJour(e, jour).faits.length === SOINS.length;

/** Un soin est fini. Il donne un cœur une fois par jour ; le refaire, c'est pour le plaisir. */
export function soigner(e: EtatTortue, soin: Soin, jour: Jour): { etat: EtatTortue; coeurs: number } {
  const s = soinsDuJour(e, jour);
  if (s.faits.includes(soin)) return { etat: { ...e, soins: s }, coeurs: 0 };
  return { etat: { ...e, coeurs: e.coeurs + 1, soins: { ...s, faits: [...s.faits, soin] } }, coeurs: 1 };
}

/** L'enfant a trouvé l'envie du jour : deux cœurs de plus, une fois par jour. */
export function comblerLEnvie(e: EtatTortue, jour: Jour): { etat: EtatTortue; coeurs: number } {
  const s = soinsDuJour(e, jour);
  if (s.envie) return { etat: { ...e, soins: s }, coeurs: 0 };
  return { etat: { ...e, coeurs: e.coeurs + 2, soins: { ...s, envie: true } }, coeurs: 2 };
}

/** L'envie du jour : elles reviennent dans l'ordre, une par jour depuis la rencontre. */
export function envieDuJour<X>(e: EtatTortue, jour: Jour, envies: readonly X[]): X {
  const n = Math.max(0, ecartEnJours(e.adoptee || jour, jour));
  return envies[n % envies.length]!;
}

/** Sa longueur, en mètres : elle grandit vite au début, puis de moins en moins. */
export const longueurDe = (coeurs: number): number => 0.36 + 0.5 * (1 - Math.exp(-coeurs / 50));

/** Le nom de sa taille (« petite tortue »). */
export function tailleDe<X extends { coeurs: number }>(coeurs: number, tailles: readonly X[]): X {
  return [...tailles].reverse().find((t) => coeurs >= t.coeurs) ?? tailles[0]!;
}

/** Peut-on choisir un accessoire de plus ? (coeurs : à partir de combien de cœurs, pour chacun) */
export const accessoireAChoisir = (e: EtatTortue, seuils: readonly number[]): boolean => {
  const seuil = seuils[e.accessoires.length];
  return seuil !== undefined && e.coeurs >= seuil;
};
/** Combien de cœurs pour le prochain accessoire ; null quand elle les a tous. */
export const prochainSeuil = (e: EtatTortue, seuils: readonly number[]): number | null => seuils[e.accessoires.length] ?? null;

export function donnerAccessoire(e: EtatTortue, id: string): EtatTortue {
  return e.accessoires.includes(id) ? { ...e, porte: id } : { ...e, accessoires: [...e.accessoires, id], porte: id };
}

// --- La voix ------------------------------------------------------------------------------------------
/** Ce que dit la voix enregistrée : elle ne connaît pas le nom choisi par l'enfant. */
export const aVoix = (phrase: string): string => phrase.replace(/(^|[.!?] )\{tortue\}/g, '$1Ta tortue').replaceAll('{tortue}', 'ta tortue');

/** Toutes les phrases du trésor de Rose à enregistrer, telles que l'écran les montre. */
export function phrasesDeRose(t: {
  etapes: ReadonlyArray<{ enigme: string; trouvaille: string; indice: string; epreuve: string }>;
  code: { intro: string; consigne: string; rate: string; trouve: string };
  coffre: Record<'enigme' | 'trouvaille' | 'consigne' | 'rate' | 'aide' | 'ouvert' | 'dernierMot', string>;
  rencontre: Record<string, string>;
  envies: ReadonlyArray<{ texte: string }>;
  tailles: ReadonlyArray<{ nom: string }>;
  soins: Record<string, string>;
  textes: Record<string, string>;
}): string[] {
  const ensemble = [
    ...t.etapes.flatMap((e) => [e.enigme, e.epreuve === 'palais' ? e.trouvaille : `${e.trouvaille} ${t.textes.raconter}`, e.indice]),
    `${t.code.intro} ${t.code.consigne}`,
    t.code.consigne,
    t.code.rate,
    t.code.trouve,
    ...Object.values(t.coffre),
    `${t.coffre.rate} ${t.coffre.aide}`,
    ...t.envies.map((e) => e.texte),
    ...[...Object.values(t.rencontre), ...Object.values(t.soins), ...Object.values(t.textes)].flatMap((p) => (p.includes('{taille}') ? t.tailles.map((x) => p.replace('{taille}', x.nom)) : [p])),
  ];
  // Les mots des boutons ne se lisent pas ; un nombre ne peut pas être enregistré d'avance.
  return [...new Set(ensemble.map(aVoix))].filter((p) => p.split(' ').length > 2 && !p.includes('{'));
}
