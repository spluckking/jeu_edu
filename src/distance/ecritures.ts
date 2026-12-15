// Ce que la page du téléphone montre des écritures : les fichiers déposés par la tablette
// (dictee/ecritures/AAAA-MM-JJ.json), ce que le rêve a lu, et les corrections du parent.
// Pur : testé dans ecritures.test.ts.

import { avisDuParent, verdictAvec, type Correction, type Corrections, type EcritureVue } from '../dictee/corrections.ts';

export interface EcritureDepot extends EcritureVue {
  ms: number;
  lu?: string;
  /** Le chemin de l'image, depuis dictee/ecritures/. */
  image: string;
}

/** Les jours à montrer : les fichiers « AAAA-MM-JJ.json » des `jours` derniers jours, le plus récent d'abord. */
export function joursAMontrer(noms: readonly string[], aujourdhui: string, jours = 14): string[] {
  const limite = new Date(Date.parse(aujourdhui) - jours * 86400000).toISOString().slice(0, 10);
  return noms
    .map((n) => /^(\d{4}-\d{2}-\d{2})\.json$/.exec(n)?.[1])
    .filter((j): j is string => !!j && j >= limite && j <= aujourdhui)
    .sort()
    .reverse();
}

/** Les écritures d'un fichier du dépôt (ce qui n'a pas la bonne forme est ignoré ; pas les reprises). */
export function lireEcrituresDuJour(jour: string, brut: unknown): EcritureDepot[] {
  if (!Array.isArray(brut)) return [];
  const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);
  return brut.flatMap((x: Record<string, unknown>) => {
    if (!x || typeof x.id !== 'string' || typeof x.mot !== 'string' || typeof x.image !== 'string') return [];
    const sorte = x.sorte === 'concours' || x.sorte === 'reprise' ? x.sorte : 'revision';
    if (sorte === 'reprise') return [];
    return [
      {
        id: x.id,
        jour,
        mot: x.mot,
        sorte,
        ms: typeof x.ms === 'number' ? x.ms : 0,
        enfant: bool(x.enfant),
        parent: bool(x.parent),
        ...(typeof x.parentQuand === 'string' ? { parentQuand: x.parentQuand } : {}),
        reve: bool(x.reve),
        ...(typeof x.lu === 'string' ? { lu: x.lu } : {}),
        image: x.image,
      },
    ];
  });
}

/** Ce que le rêve a lu cette nuit et que la tablette n'a pas encore reçu (preparation.json). */
export function lecturesDuReve(preparation: unknown): Map<string, { juste: boolean; lu?: string }> {
  const r = new Map<string, { juste: boolean; lu?: string }>();
  const l = (preparation as { dictee?: { lectures?: unknown } } | null)?.dictee?.lectures;
  if (!Array.isArray(l)) return r;
  for (const x of l as Array<Record<string, unknown>>) if (x && typeof x.id === 'string' && typeof x.juste === 'boolean') r.set(x.id, { juste: x.juste, ...(typeof x.lu === 'string' ? { lu: x.lu } : {}) });
  return r;
}

/** L'écriture avec la lecture du rêve, si la tablette ne l'a pas encore. */
export function avecLeReve(x: EcritureDepot, lectures: ReadonlyMap<string, { juste: boolean; lu?: string }>): EcritureDepot {
  const l = lectures.get(x.id);
  return x.reve === null && l ? { ...x, reve: l.juste, ...(l.lu ? { lu: l.lu } : {}) } : x;
}

/** Encore à vérifier : ni le parent, ni le rêve. */
export const aVerifier = (x: EcritureDepot, c: Correction | undefined): boolean => avisDuParent(x, c) === null && x.reve === null;

/** La ligne sous le mot, comme sur la tablette : « Lui : juste · Rêve : faux (« batô ») · Toi : faux · 12,4 s ». */
export function avis(x: EcritureDepot, c: Correction | undefined): string {
  const dit = (v: boolean | null): string => (v === null ? '?' : v ? 'juste' : 'faux');
  const m = [`Lui : ${dit(x.enfant)}`];
  if (x.reve !== null) m.push(`Rêve : ${dit(x.reve)}${x.lu ? ` (« ${x.lu} »)` : ''}`);
  const p = avisDuParent(x, c);
  if (p !== null) m.push(`Toi : ${dit(p)}`);
  m.push(`${(x.ms / 1000).toFixed(1).replace('.', ',')} s`);
  return m.join(' · ');
}

/** Le bouton allumé : le verdict qui compte. */
export const verdictAffiche = (x: EcritureDepot, corrections: Corrections): boolean | null => verdictAvec(x, corrections[x.id]);

/** « Dernier envoi de la tablette : aujourd’hui à 18 h 42 » (l'heure du téléphone). */
export function dernierEnvoi(iso: string | null, maintenant: Date = new Date()): string {
  if (!iso) return 'Aucun envoi de la tablette pour l’instant.';
  const d = new Date(iso);
  const jour = (x: Date): string => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const hier = new Date(maintenant.getTime() - 86400000);
  const heure = `${d.getHours()}\u00a0h\u00a0${String(d.getMinutes()).padStart(2, '0')}`; // insécables : jamais coupé
  const quand = jour(d) === jour(maintenant) ? 'aujourd’hui' : jour(d) === jour(hier) ? 'hier' : `le ${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}`;
  return `Dernier envoi de la tablette : ${quand} à ${heure}.`;
}
