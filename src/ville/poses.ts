// Les gestes des personnages, écrits en code : saluer, applaudir, sauter de joie, ramasser, s'asseoir.
// Tous les personnages (le héros dans chaque tenue, les habitants, les forains) ont le même
// squelette : un geste s'écrit une fois. Il part du geste d'attente du modèle, et tourne quelques os.

import * as THREE from 'three';
import { clone as cloner } from 'three/addons/utils/SkeletonUtils.js';

/** Des degrés autour des axes du modèle : x va vers l'avant (pencher de côté), y monte (tourner),
 *  z va vers sa droite (un bras ou une jambe pendante avance quand z est positif). */
type Tours = readonly [number, number, number];
export type Pose = Record<string, Tours>;
interface Geste {
  duree: number;
  /** t : 0 au début, 1 à la fin. */
  pose(t: number): Pose;
  /** De combien le bassin monte (en part de sa hauteur). */
  bassin?(t: number): number;
}

const doux = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Monte de a à b, tient, redescend de c à d. */
const tenir = (a: number, b: number, c: number, d: number, t: number): number => doux(a, b, t) * (1 - doux(c, d, t));
const onde = (t: number, tours: number): number => Math.sin(t * tours * Math.PI * 2);

/** Assis, les jambes devant ; les bras vers un volant ou une barre. */
const assis = (t: number, bras: number, balance: number): Pose => ({
  L_Thigh: [0, 6, 82],
  R_Thigh: [0, -6, 82],
  L_Calf: [0, 0, -72 + onde(t, 1) * balance],
  R_Calf: [0, 0, -72 - onde(t, 1) * balance],
  L_Upperarm: [0, 0, bras],
  R_Upperarm: [0, 0, bras],
  L_Forearm: [0, 0, 34],
  R_Forearm: [0, 0, 34],
  Spine01: [onde(t, 1) * 2, 0, -3],
  Head: [onde(t, 1) * -3, onde(t, 1) * 5, 3],
});

const GESTES = {
  saluer: {
    duree: 1.9,
    pose(t) {
      const k = tenir(0, 0.2, 0.78, 1, t);
      return { R_Upperarm: [-118 * k, 0, 18 * k], R_Forearm: [(-34 + onde(t, 4) * 24) * k, 0, 0], Head: [-7 * k, 0, 0], Spine01: [4 * k, 0, 0] };
    },
  },
  applaudir: {
    duree: 2,
    pose(t) {
      const k = tenir(0, 0.14, 0.86, 1, t);
      // Les mains se touchent six fois.
      const ecart = Math.abs(onde(t, 3)) * 26;
      return {
        L_Upperarm: [0, (-20 + ecart) * k, 52 * k],
        R_Upperarm: [0, (20 - ecart) * k, 52 * k],
        L_Forearm: [0, -30 * k, 62 * k],
        R_Forearm: [0, 30 * k, 62 * k],
        Head: [0, 0, 5 * k * Math.abs(onde(t, 3))],
      };
    },
  },
  joie: {
    duree: 1.5,
    pose(t) {
      const k = tenir(0.04, 0.24, 0.72, 1, t);
      const plie = tenir(0, 0.1, 0.14, 0.24, t) + tenir(0.4, 0.48, 0.52, 0.62, t) + tenir(0.8, 0.86, 0.88, 1, t);
      return {
        L_Upperarm: [(142 + onde(t, 4) * 10) * k, 0, 0],
        R_Upperarm: [(-142 + onde(t, 4) * 10) * k, 0, 0],
        L_Forearm: [16 * k, 0, 0],
        R_Forearm: [-16 * k, 0, 0],
        L_Thigh: [0, 0, 32 * plie],
        R_Thigh: [0, 0, 32 * plie],
        L_Calf: [0, 0, -62 * plie],
        R_Calf: [0, 0, -62 * plie],
        L_Foot: [0, 0, 30 * plie],
        R_Foot: [0, 0, 30 * plie],
        Head: [0, 0, 10 * k],
      };
    },
    bassin(t) {
      const saut = (a: number, b: number): number => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0);
      const plie = tenir(0, 0.1, 0.14, 0.24, t) + tenir(0.4, 0.48, 0.52, 0.62, t) + tenir(0.8, 0.86, 0.88, 1, t);
      return saut(0.18, 0.44) * 0.62 + saut(0.56, 0.84) * 0.62 - plie * 0.1;
    },
  },
  ramasser: {
    duree: 0.85,
    pose(t) {
      const k = tenir(0, 0.38, 0.52, 1, t);
      return {
        Spine01: [0, 0, -38 * k],
        Spine02: [0, 0, -14 * k],
        Head: [0, 0, 14 * k],
        R_Upperarm: [0, 0, 62 * k],
        R_Forearm: [0, 0, 8 * k],
        L_Upperarm: [6 * k, 0, 24 * k],
        L_Thigh: [0, 0, 46 * k],
        R_Thigh: [0, 0, 46 * k],
        L_Calf: [0, 0, -84 * k],
        R_Calf: [0, 0, -84 * k],
        L_Foot: [0, 0, 38 * k],
        R_Foot: [0, 0, 38 * k],
      };
    },
    bassin: (t) => -0.24 * tenir(0, 0.38, 0.52, 1, t),
  },
  conduire: { duree: 2, pose: (t) => assis(t, 42, 2) },
  assis: { duree: 2.4, pose: (t) => assis(t, 30, 13) },
  /** En l'air : les bras en l'air, les jambes écartées. */
  envol: {
    duree: 1,
    pose: (t) => ({
      L_Upperarm: [(128 + onde(t, 2) * 9), 0, 0],
      R_Upperarm: [(-128 - onde(t, 2) * 9), 0, 0],
      L_Thigh: [16, 0, 26 + onde(t, 1) * 12],
      R_Thigh: [-16, 0, 26 - onde(t, 1) * 12],
      L_Calf: [0, 0, -44 - onde(t, 1) * 10],
      R_Calf: [0, 0, -44 + onde(t, 1) * 10],
      Head: [0, 0, 8],
    }),
  },
  /** Roulé en boule, pour la galipette du trampoline. */
  boule: {
    duree: 1,
    pose: () => ({ L_Thigh: [0, 0, 104], R_Thigh: [0, 0, 104], L_Calf: [0, 0, -118], R_Calf: [0, 0, -118], L_Upperarm: [0, 0, 58], R_Upperarm: [0, 0, 58], L_Forearm: [0, 0, 44], R_Forearm: [0, 0, 44], Spine01: [0, 0, -26], Head: [0, 0, -18] }),
  },
} satisfies Record<string, Geste>;
export type NomDeGeste = keyof typeof GESTES;

/** La tenue au bonnet a un autre squelette (Mixamo) : le nom de ses os, dans celui des autres. */
const MIXAMO: Record<string, string> = { Hips: 'Hip', Spine1: 'Spine01', Spine2: 'Spine02', Head: 'Head' };
for (const [cote, l] of [['Left', 'L_'], ['Right', 'R_']] as const)
  for (const [a, b] of [['UpLeg', 'Thigh'], ['Leg', 'Calf'], ['Foot', 'Foot'], ['Arm', 'Upperarm'], ['ForeArm', 'Forearm']] as const) MIXAMO[cote + a] = l + b;
export const nomDeLOs = (nom: string): string => (nom.startsWith('mixamorig') ? (MIXAMO[nom.replace(/^mixamorig:?/, '')] ?? nom) : nom);

const IPS = 15;
const DEGRES = Math.PI / 180;

/** Ces gestes, pour ce modèle. attente : son geste de repos, d'où partent tous les autres. */
export function creerGestes(scene: THREE.Object3D, attente: THREE.AnimationClip | undefined, noms: readonly NomDeGeste[]): THREE.AnimationClip[] {
  const o = cloner(scene);
  const os: THREE.Bone[] = [];
  o.traverse((x) => {
    if (x instanceof THREE.Bone) os.push(x);
  });
  if (!os.length) return [];
  const m = new THREE.AnimationMixer(o);
  if (attente) m.clipAction(attente).play();
  m.setTime(0);
  o.updateMatrixWorld(true);
  const versModele = o.getWorldQuaternion(new THREE.Quaternion()).invert();
  // Comment chaque os est orienté au repos : sert à tourner autour des axes du modèle, et non des siens.
  const repere = new Map(os.map((b) => [b.name, versModele.clone().multiply(b.parent!.getWorldQuaternion(new THREE.Quaternion()))] as const));
  const bassin = os.find((b) => nomDeLOs(b.name) === 'Hip');
  const haut = bassin ? bassin.getWorldPosition(new THREE.Vector3()).sub(o.getWorldPosition(new THREE.Vector3())).length() : 0;
  const montee = bassin ? new THREE.Vector3(0, haut, 0).applyQuaternion(bassin.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()).divideScalar(bassin.parent!.getWorldScale(new THREE.Vector3()).x) : null;
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  return noms.map((nom) => {
    const g: Geste = GESTES[nom];
    const n = Math.round(g.duree * IPS);
    const temps: number[] = [];
    const tours = os.map(() => [] as number[]);
    const places: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      temps.push(t * g.duree);
      m.setTime(t * g.duree);
      const pose: Pose = g.pose(t);
      os.forEach((b, k) => {
        const r = pose[nomDeLOs(b.name)];
        q.copy(b.quaternion);
        if (r) {
          const p = repere.get(b.name)!;
          e.set(r[0] * DEGRES, r[1] * DEGRES, r[2] * DEGRES);
          q.premultiply(p).premultiply(new THREE.Quaternion().setFromEuler(e)).premultiply(p.clone().invert());
        }
        tours[k]!.push(q.x, q.y, q.z, q.w);
      });
      if (bassin && montee) places.push(...bassin.position.clone().addScaledVector(montee, g.bassin?.(t) ?? 0).toArray());
    }
    const pistes: THREE.KeyframeTrack[] = os.map((b, k) => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, temps, tours[k]!));
    // L'attente place aussi chaque os : sans ça, le corps changerait un peu de taille en passant d'un geste à l'autre.
    m.setTime(0);
    for (const b of os) if (b !== bassin) pistes.push(new THREE.VectorKeyframeTrack(`${b.name}.position`, [0], b.position.toArray()));
    if (bassin) pistes.push(new THREE.VectorKeyframeTrack(`${bassin.name}.position`, temps, places));
    return new THREE.AnimationClip(nom, g.duree, pistes);
  });
}
