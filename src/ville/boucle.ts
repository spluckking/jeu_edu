// Une animation qui boucle sans saut. Les courses livrées avec les personnages s'arrêtent au milieu
// d'une foulée : à chaque tour, le corps sautait d'une pose à une autre. On garde une foulée entière
// (du moment où la pose revient à elle-même), et sa fin se fond dans son début.

import * as THREE from 'three';

/** Images par seconde des poses comparées, et de l'animation rendue. */
const CADENCE = 60;
/** La durée (s) sur laquelle la fin de la foulée rejoint son début. */
const FONDU = 0.12;
/** Une foulée n'est pas plus courte (s). */
const COURTE = 0.4;

type Lire = (t: number) => ArrayLike<number>;

const estRotation = (p: THREE.KeyframeTrack): boolean => p.ValueTypeName === 'quaternion';

/** De combien deux poses diffèrent (0 : la même). Les os comptent tous autant. */
function ecart(pistes: readonly THREE.KeyframeTrack[], a: readonly Float32Array[], b: readonly Float32Array[]): number {
  let total = 0;
  pistes.forEach((p, i) => {
    if (!estRotation(p)) return;
    const q = a[i]!;
    const r = b[i]!;
    total += 1 - Math.abs(q[0]! * r[0]! + q[1]! * r[1]! + q[2]! * r[2]! + q[3]! * r[3]!);
  });
  return total;
}

/** L'animation, telle quelle si elle boucle déjà ; sinon une foulée entière, raccordée. */
export function boucler(clip: THREE.AnimationClip): THREE.AnimationClip {
  const pistes = clip.tracks;
  const lire: Lire[] = pistes.map((p) => {
    const f = (p as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant();
    return (t) => f.evaluate(t);
  });
  const n = Math.floor(clip.duration * CADENCE + 1e-6);
  const fondu = Math.round(FONDU * CADENCE);
  const courte = Math.round(COURTE * CADENCE);
  if (n < fondu + courte || !pistes.some(estRotation)) return clip;
  const poses = Array.from({ length: n + 1 }, (_, i) => lire.map((l) => Float32Array.from(l(i / CADENCE))));
  const entre = (i: number, j: number): number => ecart(pistes, poses[i]!, poses[j]!);
  let pas = 0;
  for (let i = 1; i <= n; i++) pas += entre(i - 1, i) / n;
  // Quand ça boucle, la dernière pose est la première : le raccord est presque nul.
  if (entre(0, n) <= pas * 0.5) return clip;
  // La même pose, et le même élan, au début et à la fin : on compare aussi les images d'avant.
  let debut = fondu;
  let fin = n;
  let mieux = Infinity;
  for (let a = fondu; a + courte <= n; a++) {
    for (let b = a + courte; b <= n; b++) {
      const e = entre(a, b) + entre(a - 3, b - 3) + entre(a - fondu, b - fondu);
      if (e < mieux) {
        mieux = e;
        debut = a;
        fin = b;
      }
    }
  }
  const longueur = fin - debut;
  const temps = Float32Array.from({ length: longueur + 1 }, (_, i) => i / CADENCE);
  const q = new THREE.Quaternion();
  const r = new THREE.Quaternion();
  const raccordees = pistes.map((p, k) => {
    const taille = p.getValueSize();
    const valeurs = new Float32Array((longueur + 1) * taille);
    for (let i = 0; i <= longueur; i++) {
      const v = poses[debut + i]![k]!;
      const reste = longueur - i;
      const part = reste >= fondu ? 0 : 1 - reste / fondu;
      const u = part * part * (3 - 2 * part);
      // Ce que faisait le corps juste avant le début : c'est là que la fin doit arriver.
      const w = u > 0 ? poses[debut - reste]![k]! : v;
      if (estRotation(p)) q.fromArray(v).slerp(r.fromArray(w), u).toArray(valeurs, i * taille);
      else for (let j = 0; j < taille; j++) valeurs[i * taille + j] = v[j]! + (w[j]! - v[j]!) * u;
    }
    const Piste = p.constructor as new (nom: string, temps: Float32Array, valeurs: Float32Array) => THREE.KeyframeTrack;
    return new Piste(p.name, temps, valeurs);
  });
  return new THREE.AnimationClip(clip.name, longueur / CADENCE, raccordees);
}
