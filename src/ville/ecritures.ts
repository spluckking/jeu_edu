// Les écritures de l'enfant (une image par mot écrit), gardées sur la tablette seulement (base
// « jeu-edu-ecritures », hors de l'export de sauvegarde). Elles partent la nuit vers le dépôt
// privé du rêve, qui les relit ; le parent peut aussi les vérifier chaque soir dans l'espace
// parent. Elles sont effacées de la tablette au bout de 14 jours, une fois envoyées.

import { memoire } from '../app/essai.ts';

export interface Ecriture {
  id: string;
  jour: string;
  mot: string;
  sorte: 'revision' | 'concours' | 'reprise';
  /** Temps d'écriture (ms) : pour le calcul seulement, jamais montré à l'enfant. */
  ms: number;
  /** Ce que l'enfant a dit en comparant (null : pas encore jugé). */
  enfant: boolean | null;
  /** Ce que le parent a décidé en vérifiant (null : pas vérifié). */
  parent: boolean | null;
  /** Quand le parent a décidé (ISO) : sa correction la plus récente compte, tablette ou téléphone. */
  parentQuand?: string;
  /** Ce que le rêve a lu la nuit (null : pas encore relu). */
  reve: boolean | null;
  /** Ce que le rêve ou le parent a lu (« batô »…). */
  lu?: string;
  envoyee: boolean;
  image: Blob;
}

const BASE = memoire('jeu-edu-ecritures');
const GARDE_JOURS = 14;

// Une seule connexion, gardée ouverte (avant : une nouvelle à chaque appel, jamais fermée).
let connexion: Promise<IDBDatabase> | null = null;
function ouvrir(): Promise<IDBDatabase> {
  connexion ??= new Promise<IDBDatabase>((ok, ko) => {
    const d = indexedDB.open(BASE, 1);
    d.onupgradeneeded = () => d.result.createObjectStore('ecritures', { keyPath: 'id' });
    d.onsuccess = () => {
      const db = d.result;
      db.onclose = () => (connexion = null);
      db.onversionchange = () => {
        db.close();
        connexion = null;
      };
      ok(db);
    };
    d.onerror = () => ko(d.error);
  }).catch((e: unknown) => {
    connexion = null;
    throw e;
  });
  return connexion;
}

async function magasin<T>(mode: IDBTransactionMode, f: (m: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await ouvrir();
  return new Promise((ok, ko) => {
    const t = db.transaction('ecritures', mode);
    const r = f(t.objectStore('ecritures'));
    // Le résultat n'est acquis qu'une fois la transaction finie (une écriture peut encore être annulée).
    t.oncomplete = () => ok(r.result);
    t.onerror = () => ko(t.error ?? r.error);
    t.onabort = () => ko(t.error ?? new Error('Transaction annulée'));
  });
}

export async function garderEcriture(e: Omit<Ecriture, 'id' | 'envoyee' | 'parent' | 'reve'>): Promise<string> {
  const id = `${e.jour}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
  try {
    await magasin('readwrite', (m) => m.put({ ...e, id, envoyee: false, parent: null, reve: null }));
  } catch {
    // Pas de place ou base indisponible : l'exercice continue sans garder l'image.
  }
  return id;
}

export async function toutesLesEcritures(): Promise<Ecriture[]> {
  try {
    const t = await magasin<Ecriture[]>('readonly', (m) => m.getAll() as IDBRequest<Ecriture[]>);
    return t.sort((a, b) => a.id.localeCompare(b.id));
  } catch {
    return [];
  }
}

export async function changerEcriture(id: string, changement: Partial<Ecriture>): Promise<void> {
  try {
    // Lire et réécrire dans la même transaction : l'avis du parent et celui du rêve, arrivés en
    // même temps, ne s'écrasent pas.
    const db = await ouvrir();
    await new Promise<void>((ok, ko) => {
      const t = db.transaction('ecritures', 'readwrite');
      const m = t.objectStore('ecritures');
      const r = m.get(id) as IDBRequest<Ecriture | undefined>;
      r.onsuccess = () => {
        if (r.result) m.put({ ...r.result, ...changement });
      };
      t.oncomplete = () => ok();
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error ?? new Error('Transaction annulée'));
    });
  } catch {
    // Rien à faire : la vérification reste à faire.
  }
}

/** Efface les écritures envoyées depuis plus de 14 jours. */
export async function oublierLesAnciennes(aujourdhui: string): Promise<void> {
  const limite = new Date(Date.parse(aujourdhui) - GARDE_JOURS * 86400000).toISOString().slice(0, 10);
  for (const e of await toutesLesEcritures()) if (e.envoyee && e.jour < limite) await magasin('readwrite', (m) => m.delete(e.id));
}

/** Le verdict qui compte : le parent d'abord, puis le rêve, puis l'enfant. */
export const verdict = (e: Ecriture): boolean | null => e.parent ?? e.reve ?? e.enfant;
