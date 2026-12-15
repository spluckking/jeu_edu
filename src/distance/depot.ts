// Le dépôt privé du rêve, vu du téléphone du parent (parent.html) : lister les écritures, les lire,
// et enregistrer ses corrections. La clé reste sur le téléphone (comme celle de la tablette).

import { memoire } from '../app/essai.ts';

export interface AccesParent {
  /** « propriétaire/nom » du dépôt privé. */
  depot: string;
  cle: string;
}
export type Recuperer = (url: string, init?: RequestInit) => Promise<Response>;

export const DEPOT_VALIDE = /^[\w.-]+\/[\w.-]+$/;
const CLE = memoire('jeu-edu:acces-telephone');

export function lireAccesParent(): AccesParent | null {
  try {
    const a = JSON.parse(localStorage.getItem(CLE) ?? 'null') as Partial<AccesParent> | null;
    return a && typeof a.depot === 'string' && typeof a.cle === 'string' && DEPOT_VALIDE.test(a.depot) ? { depot: a.depot, cle: a.cle } : null;
  } catch {
    return null;
  }
}

/** Rend faux si le téléphone n'a pas pu garder la clé. */
export function ecrireAccesParent(a: AccesParent | null): boolean {
  try {
    if (a) localStorage.setItem(CLE, JSON.stringify(a));
    else localStorage.removeItem(CLE);
    return true;
  } catch {
    return false;
  }
}

/** Le fichier a changé dans le dépôt pendant qu'on l'écrivait : il faut le relire. */
export class Conflit extends Error {}

function enBase64(texte: string): string {
  let binaire = '';
  for (const o of new TextEncoder().encode(texte)) binaire += String.fromCharCode(o);
  return btoa(binaire);
}
function depuisBase64(b64: string): string {
  const binaire = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0)));
}

export function depotPrive(acces: AccesParent, recuperer: Recuperer = (u, i) => fetch(u, i)) {
  const base = `https://api.github.com/repos/${acces.depot}/contents/`;
  const entetes = (brut = false): Record<string, string> => ({
    Authorization: `Bearer ${acces.cle}`,
    Accept: brut ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  });
  const verifier = (r: Response): void => {
    if (r.status === 401 || r.status === 403) throw new Error('La clé est refusée : vérifie-la, ou ses droits sur le dépôt.');
    if (!r.ok && r.status !== 404 && r.status !== 409 && r.status !== 422) throw new Error(`Le dépôt a répondu ${r.status}.`);
  };
  return {
    /** Les noms des fichiers d'un dossier (vide s'il n'existe pas). */
    async lister(dossier: string): Promise<string[]> {
      const r = await recuperer(base + dossier, { headers: entetes(), cache: 'no-store' });
      verifier(r);
      if (!r.ok) return [];
      const l = (await r.json()) as unknown;
      return Array.isArray(l) ? l.map((x: { name?: unknown }) => (typeof x?.name === 'string' ? x.name : '')).filter(Boolean) : [];
    },
    /** Un fichier JSON et sa version (sha), pour le réécrire ; null s'il n'existe pas. */
    async lire(chemin: string): Promise<{ contenu: unknown; sha: string } | null> {
      const r = await recuperer(base + chemin, { headers: entetes(), cache: 'no-store' });
      verifier(r);
      if (!r.ok) return null;
      const f = (await r.json()) as { content?: string; sha?: string };
      let contenu: unknown = null;
      try {
        contenu = JSON.parse(depuisBase64(f.content ?? ''));
      } catch {
        contenu = null;
      }
      return { contenu, sha: f.sha ?? '' };
    },
    /** Une image (null si elle n'est pas encore arrivée). */
    async image(chemin: string): Promise<Blob | null> {
      const r = await recuperer(base + chemin, { headers: entetes(true) });
      verifier(r);
      return r.ok ? r.blob() : null;
    },
    /** Quand ce chemin a changé pour la dernière fois dans le dépôt (ISO), ou null. */
    async dernierChangement(chemin: string): Promise<string | null> {
      const r = await recuperer(`https://api.github.com/repos/${acces.depot}/commits?path=${encodeURIComponent(chemin)}&per_page=1`, { headers: entetes(), cache: 'no-store' });
      verifier(r);
      if (!r.ok) return null;
      const l = (await r.json()) as Array<{ commit?: { committer?: { date?: string } } }>;
      return (Array.isArray(l) && l[0]?.commit?.committer?.date) || null;
    },
    /** Écrit un fichier JSON ; sha : la version lue (absent : un nouveau fichier). */
    async ecrire(chemin: string, contenu: unknown, sha: string | null, message: string): Promise<string> {
      const r = await recuperer(base + chemin, {
        method: 'PUT',
        headers: { ...entetes(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, content: enBase64(`${JSON.stringify(contenu, null, 2)}\n`), ...(sha ? { sha } : {}) }),
      });
      verifier(r);
      if (r.status === 409 || r.status === 422) throw new Conflit('Le fichier a changé entre-temps.');
      if (!r.ok) throw new Error('Dépôt introuvable : vérifie son nom.');
      return ((await r.json()) as { content?: { sha?: string } }).content?.sha ?? '';
    },
  };
}
export type DepotPrive = ReturnType<typeof depotPrive>;
