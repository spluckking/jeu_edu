// Le lien vers l'appli gardienne de la tablette (dossier gardien/) : quand la séance du jour est
// finie, un bouton ouvre le gardien avec la date et une signature, et le gardien débloque les
// applis du groupe « séance du jour » jusqu'à minuit. Le jeu montre aussi le code du jour, à
// taper sur l'écran d'attente si le bouton ne marche pas.
//
// La signature est un HMAC-SHA256 de « jeu_edu|seance|AAAA-MM-JJ », tronqué à 8 octets (16
// caractères hexadécimaux). La clé est un code de 16 caractères créé par le gardien et recopié
// par le parent dans l'espace parent. Le dépôt et le site sont publics : la clé n'est jamais dans
// le code ; elle reste sur la tablette, à part de la sauvegarde (elle n'est pas dans la copie de
// secours). Sans clé, le jeu n'affiche aucun bouton.

import { memoire } from '../app/essai.ts';

const CLE_GARDIEN = memoire('jeu-edu:gardien');

/** Le schéma d'adresse que le gardien écoute. */
export const SCHEMA = 'jeu-edu-gardien';

/** Les 32 caractères du code (ni I, ni O, ni 0, ni 1 : on ne peut pas les confondre). */
export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LONGUEUR = 16;

/** Le code tel que le parent l'a tapé : majuscules, sans tirets ni espaces. */
export function normaliserCle(texte: string): string {
  return texte
    .toUpperCase()
    .split('')
    .filter((c) => ALPHABET.includes(c))
    .join('');
}

export const cleValide = (cle: string): boolean => cle.length === LONGUEUR && [...cle].every((c) => ALPHABET.includes(c));

/** Le code par groupes de 4, comme le gardien l'affiche. */
export const cleLisible = (cle: string): string => cle.match(/.{1,4}/g)?.join('-') ?? '';

export const message = (jour: string): string => `jeu_edu|seance|${jour}`;

/** La signature de la séance finie de ce jour. */
export async function signer(cle: string, jour: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(cle), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(message(jour))));
  return [...sig.slice(0, 8)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

/**
 * Le code du jour, 6 chiffres : HMAC-SHA256 de « jeu_edu|code|AAAA-MM-JJ », 4 premiers octets
 * lus comme un entier, modulo 1 000 000. Le jeu le montre en fin de séance ; l'enfant le tape
 * sur l'écran d'attente du gardien ; le rêve du soir l'envoie au parent (scripts/code-du-jour.mjs).
 */
export async function codeDuJour(cle: string, jour: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(cle), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new DataView(await crypto.subtle.sign('HMAC', k, enc.encode(`jeu_edu|code|${jour}`)));
  return String(sig.getUint32(0) % 1_000_000).padStart(6, '0');
}

/** « 066 564 » : plus facile à recopier. */
export const codeLisible = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;

/**
 * L'adresse qui ouvre le gardien. Sans paquet ni adresse de repli : si le gardien n'est pas
 * installé, Chrome ne fait rien (ni Play Store, ni page d'erreur) et l'enfant reste dans le jeu.
 */
export const lienGardien = (jour: string, signature: string): string =>
  `intent://seance?jour=${jour}&sig=${signature}#Intent;scheme=${SCHEMA};end`;

export function lireCleGardien(): string | null {
  try {
    const c = localStorage.getItem(CLE_GARDIEN);
    return c && cleValide(c) ? c : null;
  } catch {
    return null;
  }
}

/** Rend faux si la tablette n'a pas pu garder le code. null : oublier le code. */
export function ecrireCleGardien(cle: string | null): boolean {
  try {
    if (cle) localStorage.setItem(CLE_GARDIEN, cle);
    else localStorage.removeItem(CLE_GARDIEN);
    return true;
  } catch {
    return false;
  }
}

/** Les textes que l'enfant lit (à valider par le parent, voir A_VALIDER.md). */
export const TEXTES_GARDIEN = {
  bouton: 'Ouvrir mes applis',
  code: 'Ton code du jour : {code}',
};

/** « Ton code du jour : 066 564 », ou null si le parent n'a pas réglé le code du gardien. */
export async function texteCodeDuJour(jour: string, classe = 'code-gardien'): Promise<HTMLElement | null> {
  const cle = lireCleGardien();
  if (!cle) return null;
  const p = document.createElement('p');
  p.className = classe;
  p.textContent = TEXTES_GARDIEN.code.replace('{code}', codeLisible(await codeDuJour(cle, jour)));
  return p;
}

/** Le bouton « Ouvrir mes applis », ou null si le parent n'a pas réglé le code du gardien. */
export async function boutonGardien(jour: string, classe = 'bouton-secondaire'): Promise<HTMLAnchorElement | null> {
  const cle = lireCleGardien();
  if (!cle) return null;
  const a = document.createElement('a');
  a.className = `${classe} lien-gardien`;
  a.textContent = TEXTES_GARDIEN.bouton;
  a.href = lienGardien(jour, await signer(cle, jour));
  return a;
}
