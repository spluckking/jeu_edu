// Les corrections du parent faites à distance, sur son téléphone (parent.html) : elles vont dans
// le dépôt privé du rêve, fichier dictee/corrections.json ; la tablette les lit à chaque échange
// et les applique comme une correction faite sur la tablette (l'avis du parent passe avant celui
// du rêve). Une correction plus récente l'emporte, qu'elle vienne du téléphone ou de la tablette.
// Pur : testé dans corrections.test.ts.

export const CHEMIN_CORRECTIONS = 'dictee/corrections.json';

export interface Correction {
  mot: string;
  juste: boolean;
  /** Quand le parent a corrigé (ISO), pour savoir quelle correction est la plus récente. */
  quand: string;
}
/** Id de l'écriture → la correction du parent. */
export type Corrections = Record<string, Correction>;

/** Ce qu'il faut d'une écriture pour décider. */
export interface EcritureVue {
  id: string;
  jour: string;
  mot: string;
  sorte: 'revision' | 'concours' | 'reprise';
  enfant: boolean | null;
  parent: boolean | null;
  /** Quand le parent a corrigé sur la tablette (absent : avant cette version, ou jamais). */
  parentQuand?: string;
  reve: boolean | null;
}

const ID = /^[\w.-]{1,80}$/;

/** Le fichier tel qu'il est dans le dépôt ; ce qui n'a pas la bonne forme est ignoré. */
export function lireCorrections(brut: unknown): Corrections {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return {};
  const r: Corrections = {};
  for (const [id, v] of Object.entries(brut as Record<string, unknown>).slice(0, 5000)) {
    const c = v as Partial<Correction> | null;
    if (!ID.test(id) || !c || typeof c.juste !== 'boolean' || typeof c.mot !== 'string' || typeof c.quand !== 'string') continue;
    r[id] = { mot: c.mot.slice(0, 80), juste: c.juste, quand: c.quand.slice(0, 40) };
  }
  return r;
}

/** La correction du téléphone compte-t-elle encore (pas remplacée par une correction plus récente
 *  sur la tablette) ? */
export const correctionValable = (c: Correction | undefined, x: Pick<EcritureVue, 'parentQuand'>): c is Correction => !!c && (!x.parentQuand || c.quand > x.parentQuand);

/** L'avis du parent qui compte : la plus récente de ses deux corrections. */
export function avisDuParent(x: EcritureVue, c: Correction | undefined): boolean | null {
  return correctionValable(c, x) ? c.juste : x.parent;
}

/** Le verdict qui compte pour une écriture : le parent d'abord, puis le rêve, puis l'enfant. */
export const verdictAvec = (x: EcritureVue, c: Correction | undefined): boolean | null => avisDuParent(x, c) ?? x.reve ?? x.enfant;

/** Les corrections du téléphone que la tablette n'a pas encore : celles qui changent l'avis du
 *  parent sur une écriture encore gardée. */
export function correctionsAAppliquer(corrections: Corrections, ecritures: readonly EcritureVue[]): Array<{ x: EcritureVue; c: Correction }> {
  const r: Array<{ x: EcritureVue; c: Correction }> = [];
  for (const x of ecritures) {
    const c = corrections[x.id];
    if (!correctionValable(c, x) || (x.parent === c.juste && x.parentQuand === c.quand)) continue;
    r.push({ x, c });
  }
  return r;
}

/** Les corrections après un « Juste » ou « Faux » du téléphone. */
export const corriger = (corrections: Corrections, x: Pick<EcritureVue, 'id' | 'mot'>, juste: boolean, quand: string): Corrections => ({ ...corrections, [x.id]: { mot: x.mot, juste, quand } });

/** Deux versions du fichier (le téléphone et le dépôt, modifié entre-temps) : pour chaque
 *  écriture, la correction la plus récente. */
export function fusionner(a: Corrections, b: Corrections): Corrections {
  const r: Corrections = { ...a };
  for (const [id, c] of Object.entries(b)) if (!r[id] || c.quand > r[id].quand) r[id] = c;
  return r;
}

/** Les corrections des écritures qui ne sont plus gardées (plus de 30 jours) sont oubliées. */
export function sansLesAnciennes(c: Corrections, aujourdhui: string, jours = 30): Corrections {
  const limite = new Date(Date.parse(aujourdhui) - jours * 86400000).toISOString().slice(0, 10);
  return Object.fromEntries(Object.entries(c).filter(([id]) => id.slice(0, 10) >= limite));
}
