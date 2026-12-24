// Les bêtes de la ville : des canards sur l'étang, des lapins et des écureuils qui détalent quand on
// approche, des rouges-gorges qui picorent et s'envolent, un chat près de la maison. Leur squelette et
// leurs gestes (bondir, picorer, voler, se lisser les plumes…) viennent de scripts/blender/animaux.py ;
// ici, on décide où elles vont et quel geste elles font.

import * as THREE from 'three';
import { bruitage } from '../son/bruitages.ts';
import { Gestes } from './gestes.ts';
import { ETANG, occupe, type Point } from './monde.ts';
import { modele } from './modeles.ts';

export const MODELES_ANIMAUX = ['canard', 'chat', 'ecureuil', 'lapin', 'rouge-gorge'] as const;

/** Là où vivent les bêtes : assez près des chemins pour les voir, assez loin pour qu'elles aient la paix. */
const TERRIERS = [
  { id: 'lapin', hauteur: 0.75, x: 9, z: 34, r: 6 },
  { id: 'lapin', hauteur: 0.62, x: 12, z: 35, r: 6 },
  { id: 'lapin', hauteur: 0.72, x: -52, z: -10, r: 6 },
  { id: 'ecureuil', hauteur: 0.7, x: -37, z: -17, r: 5 },
  { id: 'ecureuil', hauteur: 0.66, x: -46, z: 8, r: 5 },
  { id: 'ecureuil', hauteur: 0.7, x: 14, z: -36, r: 5 },
] as const;
/** Où les rouges-gorges se posent, par quartier : ils volent d'un point à l'autre du même quartier. */
const PERCHOIRS: Point[][] = [
  [{ x: -3.2, z: 7.4 }, { x: 4.6, z: 9.8 }, { x: 10.5, z: -7 }, { x: -1.5, z: -13 }, { x: -11.5, z: 3 }, { x: 12.5, z: 9.5 }],
  [{ x: 0.5, z: -21 }, { x: 10, z: -20.5 }, { x: -3.5, z: -26 }, { x: 14.5, z: -29 }],
];

interface Bete {
  bouger(t: number, dt: number, heros: Point): void;
}

/** Plus loin que ça de l'enfant, une bête ne bouge plus : on ne la voit pas. */
const VUE = 45;

interface Corps {
  o: THREE.Group;
  gestes: Gestes;
}

/** Un modèle à la bonne hauteur, dans un groupe dont l'avant est +z et le pied au sol. */
async function corps(id: string, hauteur: number): Promise<Corps | null> {
  const g = await modele(id);
  if (!g) return null;
  const o = g.scene;
  const b = new THREE.Box3().setFromObject(o);
  const c = b.getCenter(new THREE.Vector3());
  const s = hauteur / Math.max(1e-6, b.max.y - b.min.y);
  o.scale.setScalar(s);
  o.position.set(-c.x * s, -b.min.y * s, -c.z * s);
  // Tripo exporte ses modèles face à +x.
  const tourne = new THREE.Group();
  tourne.rotation.y = -Math.PI / 2;
  tourne.add(o);
  const r = new THREE.Group();
  r.add(tourne);
  return { o: r, gestes: new Gestes(o, g.animations) };
}

const loinDe = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Un lapin, un écureuil : il attend, fait quelques bonds, et détale quand l'enfant arrive. */
function sauteur({ o, gestes }: Corps, chez: Point & { r: number }, libre: (x: number, z: number) => boolean): Bete {
  let bonds = 0;
  let avance = 1;
  let attente = 1 + chez.r * 0.2 + Math.random() * 3;
  let fuite = false;
  const de = { x: chez.x, z: chez.z };
  const vers = { x: chez.x, z: chez.z };
  o.position.set(chez.x, 0, chez.z);
  gestes.boucle('attente', 0, 0.9 + Math.random() * 0.2);
  gestes.avancer(Math.random() * 4);
  const viser = (heros: Point): void => {
    const p = { x: o.position.x, z: o.position.z };
    // En fuite : à l'opposé de l'enfant ; trop loin de chez lui : il revient ; sinon, où il veut.
    const cap = fuite ? Math.atan2(p.x - heros.x, p.z - heros.z) : loinDe(p, chez) > chez.r ? Math.atan2(chez.x - p.x, chez.z - p.z) : Math.random() * Math.PI * 2;
    const pas = fuite ? 1.5 : 0.8;
    de.x = vers.x = p.x;
    de.z = vers.z = p.z;
    for (let i = 0; i < 9; i++) {
      const a = cap + Math.ceil(i / 2) * (i % 2 ? 0.45 : -0.45);
      const x = p.x + Math.sin(a) * pas;
      const z = p.z + Math.cos(a) * pas;
      if (!libre(x, z)) continue;
      vers.x = x;
      vers.z = z;
      o.rotation.y = a;
      break;
    }
    avance = 0;
    gestes.unefois('bond', fuite ? 0.24 : 0.38, 0.06);
  };
  return {
    bouger(_, dt, heros) {
      const d = Math.hypot(heros.x - o.position.x, heros.z - o.position.z);
      if (d < 3.4 && !fuite) {
        fuite = true;
        bonds = 6;
        if (avance >= 1) viser(heros);
      }
      if (avance < 1) {
        avance = Math.min(1, avance + dt / (fuite ? 0.24 : 0.38));
        const haut = Math.sin(avance * Math.PI);
        o.position.set(de.x + (vers.x - de.x) * avance, haut * (fuite ? 0.42 : 0.24), de.z + (vers.z - de.z) * avance);
        if (avance >= 1) {
          bonds--;
          if (bonds > 0) viser(heros);
          else {
            fuite = false;
            attente = 2 + Math.random() * 5;
          }
        }
        return;
      }
      attente -= dt;
      if (attente > 0) return;
      bonds = 1 + Math.floor(Math.random() * 3);
      viser(heros);
    },
  };
}

/** Un rouge-gorge : il picore, sautille, et s'envole vers un autre perchoir quand on s'approche. */
function oiseau({ o, gestes }: Corps, perchoirs: readonly Point[], depart: number): Bete {
  let ou = depart % perchoirs.length;
  let vol = 1;
  let duree = 1;
  const de = { ...perchoirs[ou]! };
  let vers: Point = perchoirs[ou]!;
  let attente = 2 + depart;
  o.position.set(de.x, 0, de.z);
  o.rotation.y = depart * 2;
  gestes.boucle('attente', 0, 0.9 + depart * 0.07);
  gestes.avancer(depart * 1.3);
  return {
    bouger(_, dt, heros) {
      if (vol < 1) {
        vol = Math.min(1, vol + dt / duree);
        const u = vol * vol * (3 - 2 * vol);
        o.position.set(de.x + (vers.x - de.x) * u, Math.sin(vol * Math.PI) * 3.4, de.z + (vers.z - de.z) * u);
        // Il se cabre au départ, et pour se poser.
        o.rotation.x = Math.cos(vol * Math.PI) * -0.35;
        if (vol >= 1) {
          o.rotation.x = 0;
          gestes.boucle('attente', 0.18);
          attente = 1.5 + Math.random() * 3;
        }
        return;
      }
      if (loinDe({ x: o.position.x, z: o.position.z }, heros) < 3.2) {
        // Le perchoir libre le plus proche de lui, mais loin de l'enfant.
        const choix = perchoirs
          .map((p, i) => ({ p, i }))
          .filter(({ p, i }) => i !== ou && loinDe(p, heros) > 5)
          .sort((a, b) => loinDe(a.p, vers) - loinDe(b.p, vers))[0];
        if (!choix) return;
        de.x = o.position.x;
        de.z = o.position.z;
        ou = choix.i;
        vers = choix.p;
        duree = Math.max(0.9, loinDe(de, vers) / 7.5);
        vol = 0;
        gestes.boucle('vol', 0.06, 1.15);
        o.rotation.y = Math.atan2(vers.x - de.x, vers.z - de.z);
        bruitage.son('envol', 0.5);
        return;
      }
      attente -= dt;
      if (attente < 0) {
        attente = 1.2 + Math.random() * 3.5;
        if (Math.random() < 0.6) gestes.unefois('picore', 0, 0.1);
        else o.rotation.y += (Math.random() - 0.5) * 2;
      }
    },
  };
}

/** Un canard : il fait le tour de l'étang sans se presser, en se dandinant sur l'eau. */
function nageur({ o, gestes }: Corps, rang: number): Bete {
  const tour = 0.36 + rang * 0.13;
  const sens = rang % 2 ? -1 : 1;
  let cri = 4 + rang * 5;
  let plumes = 6 + rang * 7;
  gestes.boucle('nage', 0, 1.1 - rang * 0.08);
  gestes.avancer(rang * 0.9);
  const place = (a: number): Point => {
    const r = tour + Math.sin(a * 3 + rang) * 0.06;
    return { x: ETANG.x + Math.cos(a) * ETANG.rx * r, z: ETANG.z + Math.sin(a) * ETANG.rz * r };
  };
  return {
    bouger(t, dt, heros) {
      const a = rang * 2.1 + sens * t * (0.05 - rang * 0.006);
      const p = place(a);
      const q = place(a + sens * 0.02);
      o.position.set(p.x, 0.0 + Math.sin(t * 1.7 + rang) * 0.025, p.z);
      o.rotation.set(0, Math.atan2(q.x - p.x, q.z - p.z), 0);
      plumes -= dt;
      if (plumes < 0) {
        plumes = 14 + Math.random() * 16;
        gestes.unefois('toilette', 0, 0.4);
      }
      cri -= dt;
      if (cri < 0) {
        cri = 9 + Math.random() * 12;
        const d = loinDe(p, heros);
        if (d < 16) bruitage.son('canard', 0.4 * (1 - d / 20));
      }
    },
  };
}

export interface Animaux {
  racine: THREE.Group;
  animer(t: number, dt: number, heros: Point): void;
  /** Le chat : où il est, et le caresser (il s'étire et ronronne). */
  chat: { x: number; z: number; caresser(): void } | null;
}

/** Fait venir les bêtes. obstacles : ce qu'elles contournent (la même liste que pour l'enfant). */
export async function creerAnimaux(obstacles: ReadonlyArray<Point & { r: number }>, placeDuChat: Point, ombres: (o: THREE.Object3D) => void): Promise<Animaux> {
  const racine = new THREE.Group();
  const betes: Array<Bete & { corps: Corps }> = [];
  const libre = (x: number, z: number): boolean => !occupe(x, z, []) && !obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.3);
  const ajouter = (c: Corps | null, bete: (c: Corps) => Bete): void => {
    if (!c) return;
    ombres(c.o);
    racine.add(c.o);
    betes.push({ ...bete(c), corps: c });
  };
  for (const t of TERRIERS) ajouter(await corps(t.id, t.hauteur), (c) => sauteur(c, t, libre));
  for (const [i, p] of PERCHOIRS.entries()) for (let k = 0; k < 2; k++) ajouter(await corps('rouge-gorge', 0.42), (c) => oiseau(c, p, k * 2 + i));
  for (let i = 0; i < 4; i++) ajouter(await corps('canard', i === 0 ? 0.95 : 0.6 + i * 0.05), (c) => nageur(c, i));

  let prochainMiaou = 0;
  const minet = await corps('chat', 0.95);
  if (minet) {
    minet.o.position.set(placeDuChat.x, 0, placeDuChat.z);
    minet.gestes.boucle('attente', 0);
    ajouter(minet, ({ o }) => ({
      bouger(t, dt, heros) {
        // Il suit l'enfant des yeux quand il est tout près ; sinon il regarde le chemin.
        const d = loinDe(placeDuChat, heros);
        const cap = d < 5 ? Math.atan2(heros.x - placeDuChat.x, heros.z - placeDuChat.z) : 0.25;
        o.rotation.y += Math.atan2(Math.sin(cap - o.rotation.y), Math.cos(cap - o.rotation.y)) * (1 - Math.exp(-dt * 3));
        if (d < 3 && t > prochainMiaou) {
          prochainMiaou = t + 45;
          bruitage.son('miaou', 0.4);
        }
      },
    }));
  }
  return {
    racine,
    animer(t, dt, heros) {
      for (const b of betes) {
        b.bouger(t, dt, heros);
        if (loinDe(b.corps.o.position, heros) < VUE) b.corps.gestes.avancer(dt);
      }
    },
    chat: minet && {
      ...placeDuChat,
      caresser() {
        minet.gestes.unefois('calin', 0, 0.2);
        bruitage.son('ronron', 0.8);
      },
    },
  };
}
