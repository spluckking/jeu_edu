// Les propositions du rêve validées ou refusées depuis le téléphone du parent (parent.html) : elles
// vont dans le dépôt privé, fichier validations-telephone.json ; la tablette les lit à chaque échange
// et les applique comme une décision prise dans l'espace parent. Une décision déjà prise sur la
// tablette reste. Pur : testé dans decisions-telephone.test.ts.

export const CHEMIN_DECISIONS = 'validations-telephone.json';

export interface Decision {
  oui: boolean;
  /** Quand le parent a décidé (ISO). */
  quand: string;
  /** La proposition telle que le parent l'a lue : la tablette joue exactement ce texte. */
  brut: unknown;
}
/** « quete:<id> », « nouvelle:<id> » ou « demande:reve-<id> » (comme dans validations.json) → la décision. */
export type Decisions = Record<string, Decision>;

const CLE = /^(quete|demande|nouvelle):[a-z0-9-]{3,80}$/;

export function lireDecisions(brut: unknown): Decisions {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return {};
  const r: Decisions = {};
  for (const [cle, v] of Object.entries(brut as Record<string, unknown>).slice(0, 500)) {
    const d = v as Partial<Decision> | null;
    if (!CLE.test(cle) || !d || typeof d.oui !== 'boolean' || typeof d.quand !== 'string') continue;
    r[cle] = { oui: d.oui, quand: d.quand.slice(0, 40), brut: d.brut };
  }
  return r;
}

/** Les décisions que la tablette n'a pas encore. */
export const decisionsAAppliquer = (d: Decisions, validations: Readonly<Record<string, unknown>>): Array<[string, Decision]> =>
  Object.entries(d).filter(([cle]) => !validations[cle]);

/** Deux versions du fichier : pour chaque proposition, la décision la plus récente. */
export function fusionnerDecisions(a: Decisions, b: Decisions): Decisions {
  const r: Decisions = { ...a };
  for (const [cle, d] of Object.entries(b)) if (!r[cle] || d.quand > r[cle].quand) r[cle] = d;
  return r;
}
