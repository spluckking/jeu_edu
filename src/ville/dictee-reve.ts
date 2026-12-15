// La dictée et le rêve : chaque échange dépose dans le dépôt privé l'état de la dictée (la
// mémoire de chaque mot, les concours) et les écritures pas encore envoyées (une image par mot,
// avec ce que l'enfant et le parent en ont dit). La nuit, le rêve relit les images ; sa
// préparation renvoie ce qu'il a lu (juste ou faux, ce qui est écrit) et les mots à revoir en
// priorité. Voir docs/reve-dictee.md (la consigne à donner au rêve).

import { corrigerEssai, type EtatDictee } from '../dictee/etat.ts';
import type { Envoi } from '../reve/synchro.ts';
import { changerEcriture, oublierLesAnciennes, toutesLesEcritures, type Ecriture } from './ecritures.ts';

/** Ce que le rêve renvoie pour la dictée (dans preparation.json, champ « dictee »). */
export interface RetourDictee {
  /** Le jour de la préparation (pour ne l'appliquer qu'une fois). */
  jour: string;
  prioritaires: string[];
  lectures: Array<{ id: string; mot: string; juste: boolean; lu?: string }>;
}

export function lireRetourDictee(brut: unknown): RetourDictee | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const o = brut as { jour?: unknown; dictee?: unknown };
  const d = o.dictee as { prioritaires?: unknown; lectures?: unknown } | undefined;
  if (!d || typeof d !== 'object') return null;
  // Tout vient du réseau : nombres et longueurs bornés avant d'être enregistrés.
  const court = (x: unknown, n: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= n;
  const textes = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => court(x, 60)) : []);
  const lectures = Array.isArray(d.lectures)
    ? d.lectures.slice(0, 200).flatMap((l: unknown) => {
        const x = l as { id?: unknown; mot?: unknown; juste?: unknown; lu?: unknown };
        return court(x?.id, 80) && court(x.mot, 60) && typeof x.juste === 'boolean'
          ? [{ id: x.id, mot: x.mot, juste: x.juste, ...(court(x.lu, 60) ? { lu: x.lu } : {}) }]
          : [];
      })
    : [];
  return { jour: court(o.jour, 10) ? o.jour : '', prioritaires: textes(d.prioritaires).slice(0, 20), lectures };
}

/** Les mots revus le lendemain après une faute lue par le rêve : les 5 derniers seulement. */
export const A_REVOIR_MAX = 5;

/** Après une correction (du rêve ou du parent) : s'il s'était dit juste et que c'est faux, il
 *  revoit son écriture à côté du mot juste à sa prochaine dictée ; si le parent la remet juste,
 *  elle n'est plus à revoir. */
export function aRevoirApres(d: EtatDictee, x: Pick<Ecriture, 'id' | 'mot' | 'jour' | 'sorte' | 'enfant'>, juste: boolean): EtatDictee {
  const sans = d.aRevoir.filter((r) => r.ecriture !== x.id);
  if (juste) return sans.length === d.aRevoir.length ? d : { ...d, aRevoir: sans };
  if (x.enfant !== true || x.sorte === 'reprise' || sans.length !== d.aRevoir.length) return d;
  return { ...d, aRevoir: [...d.aRevoir, { w: x.mot, ecriture: x.id, jour: x.jour }].slice(-A_REVOIR_MAX) };
}

/**
 * Ce que le retour du rêve change : les écritures à marquer (ce que le rêve a lu), et la
 * correction à appliquer à la dictée du moment. La correction est rendue à part, pour être
 * appliquée d'un coup après l'écriture des marques : une réponse de l'enfant ou une correction
 * du parent arrivée entre-temps n'est pas écrasée. Pur : le jeu fait l'écriture et l'enregistrement.
 */
export function effetsDuRetour(
  retour: RetourDictee,
  ecritures: ReadonlyMap<string, Pick<Ecriture, 'jour' | 'sorte' | 'enfant' | 'parent' | 'reve'>>,
): { marques: Array<{ id: string; reve: boolean; lu?: string }>; corriger(d: EtatDictee): EtatDictee } {
  const marques: Array<{ id: string; reve: boolean; lu?: string }> = [];
  const corrections: Array<(d: EtatDictee) => EtatDictee> = [];
  for (const l of retour.lectures) {
    const x = ecritures.get(l.id);
    if (!x || x.reve !== null) continue;
    marques.push({ id: l.id, reve: l.juste, ...(l.lu ? { lu: l.lu } : {}) });
    // Le parent a déjà vérifié : son avis compte plus que celui du rêve.
    if (x.parent !== null) continue;
    corrections.push((d) => {
      const c = corrigerEssai(d, l.mot, l.id, l.juste, 'reve', l.lu);
      return aRevoirApres(c, { ...x, id: l.id, mot: l.mot }, l.juste);
    });
  }
  return {
    marques,
    corriger: (d) => corrections.reduce((e, f) => f(e), { ...d, prioritaires: retour.prioritaires, retourLu: retour.jour } as EtatDictee),
  };
}

/** Les fichiers à déposer : l'état de la dictée, puis, par jour, la liste des écritures et les images pas encore parties. */
export async function envoisDictee(e: EtatDictee): Promise<Envoi[]> {
  const envois: Envoi[] = [
    {
      chemin: 'dictee/etat.json',
      contenu: { titre: e.titre, jourDictee: e.jourDictee, mots: e.mots, fiches: e.fiches, concours: e.concours, retires: e.retires, prioritaires: e.prioritaires },
    },
  ];
  const ecritures = await toutesLesEcritures();
  const jours = new Set(ecritures.map((x) => x.jour));
  for (const jour of jours) {
    const duJour = ecritures.filter((x) => x.jour === jour);
    envois.push({
      chemin: `dictee/ecritures/${jour}.json`,
      contenu: duJour.map((x) => ({ id: x.id, mot: x.mot, sorte: x.sorte, ms: x.ms, enfant: x.enfant, parent: x.parent, ...(x.parentQuand ? { parentQuand: x.parentQuand } : {}), reve: x.reve, ...(x.lu ? { lu: x.lu } : {}), image: `${jour}/${x.id}.png` })),
    });
    for (const x of duJour.filter((y) => !y.envoyee)) envois.push({ chemin: `dictee/ecritures/${jour}/${x.id}.png`, contenu: null, octets: new Uint8Array(await x.image.arrayBuffer()) });
  }
  return envois;
}

/** Après l'échange : les images parties sont marquées, les plus anciennes oubliées. */
export async function apresEnvoi(chemins: readonly string[], aujourdhui: string): Promise<void> {
  const partis = new Set(chemins);
  for (const x of await toutesLesEcritures()) if (!x.envoyee && partis.has(`dictee/ecritures/${x.jour}/${x.id}.png`)) await changerEcriture(x.id, { envoyee: true });
  await oublierLesAnciennes(aujourdhui);
}
