// Ce que partagent les manèges en 3D : la fête autour (sol, arbres, stands, grande roue), la lumière,
// le cadrage selon l'écran, les étoiles et les éclats. Ils sont dessinés par le moteur de la ville
// (même carte graphique, mêmes textures) : rien n'est chargé deux fois.

import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloner } from 'three/addons/utils/SkeletonUtils.js';
import type { Niveau } from './niveau.ts';
import { Gestes } from '../ville/gestes.ts';
import { modele } from '../ville/modeles.ts';
import { guirlandes } from '../ville/monde-scene.ts';
import { creerNeige } from '../ville/neige.ts';
import { creerGestes, type NomDeGeste } from '../ville/poses.ts';

/** Ce que la ville prête à un manège. */
export interface Plateau {
  moteur: THREE.WebGLRenderer;
  hiver: boolean;
  /** Qualité haute : ombres et reflets. */
  haute: boolean;
  /** Les reflets de la ville. */
  reflets: THREE.Texture | null;
  /** Le personnage de l'enfant, dans sa tenue. */
  heros(): Promise<GLTF | null>;
  /** Donne l'écran à un manège, à la place de la ville ; null le lui rend. */
  prendre(image: ((dt: number, t: number) => void) | null): void;
}

/** Un manège ouvert, vu par jeux.ts. */
export interface Manege3D {
  /** À chaque image. */
  animer(dt: number, t: number): void;
  /** L'écran a changé de taille : recadrer. */
  cadrer(): void;
  /** Le doigt posé ou glissé (appui), ou levé. pose : il vient de se poser. ou : sa place sur
   *  l'écran, en part de sa hauteur (x vers la droite, y vers le haut). */
  doigt(appui: boolean, rayon: THREE.Raycaster, pose: boolean, ou: THREE.Vector2): void;
}

/** Ce que jeux.ts prête à un manège pour une partie. */
export interface Partie {
  /** Une phrase courte, le temps de la lire ; ensuite la consigne revient. */
  message(texte: string): void;
  /** Pareil, mais une seule fois par visite de la ville : pour expliquer une nouveauté. */
  nouveau(texte: string): void;
  /** Un de plus vers le compte du manège. */
  compte(): void;
  niveau: Niveau;
}

/** Des sons de plus en plus aigus quand on enchaîne : les notes d'une gamme douce. */
export const montee = (suite: number): number => 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, Math.max(0, suite - 1))]! / 12);

export interface Scene3D {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  soleil: THREE.DirectionalLight;
  plateau: Plateau;
  eclats: Eclats;
  /** La part de l'écran prise en haut par la carte de texte, en bas par le bouton. */
  marges(): { haut: number; bas: number };
  /** Libère ce qui a été fabriqué pour ce manège (pas ce qui est partagé avec la ville). */
  jeter(): void;
}

const FACE = -Math.PI / 2;

/** Un modèle de la ville, à cette hauteur ('y') ou cette longueur ('x'), centré, l'avant vers +z. */
export async function piece(id: string, axe: 'x' | 'y', taille: number): Promise<THREE.Object3D> {
  const r = duModele(new THREE.Group());
  const g = await modele(id);
  if (!g) return r;
  const o = g.scene;
  const b = new THREE.Box3().setFromObject(o);
  const t = b.getSize(new THREE.Vector3());
  const s = taille / Math.max(1e-6, axe === 'y' ? t.y : Math.max(t.x, t.z));
  const c = b.getCenter(new THREE.Vector3());
  o.position.set(-c.x * s, -b.min.y * s, -c.z * s);
  o.scale.setScalar(s);
  o.rotation.y = 0;
  const tourne = new THREE.Group();
  tourne.rotation.y = FACE;
  tourne.add(o);
  r.add(tourne);
  return r;
}

/** Des copies d'une pièce (à sa taille d'origine, l'avant vers +x), en un seul dessin par matière.
 *  teintes : une couleur par copie, pour la matière que le modèle laisse à peindre. */
export function enSerie(source: THREE.Object3D, places: readonly THREE.Matrix4[], matiere = '', teintes: readonly number[] = []): THREE.Group {
  const r = new THREE.Group();
  source.updateMatrixWorld(true);
  const inverse = source.matrixWorld.clone().invert();
  source.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const local = inverse.clone().multiply(o.matrixWorld);
    const m = new THREE.InstancedMesh(o.geometry, o.material as THREE.Material, places.length);
    m.userData.partage = true;
    places.forEach((p, i) => m.setMatrixAt(i, p.clone().multiply(local)));
    if (matiere && (o.material as THREE.Material).name.endsWith(matiere)) teintes.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
    m.castShadow = m.receiveShadow = true;
    m.computeBoundingSphere();
    r.add(m);
  });
  return r;
}

export function ombrer(o: THREE.Object3D): void {
  o.traverse((x) => {
    if (x instanceof THREE.Mesh) x.castShadow = x.receiveShadow = true;
  });
}

/** Repeint, sur cette copie seulement, la matière que le modèle laisse à peindre. */
export function repeindre(o: THREE.Object3D, matiere: string, couleur: number): void {
  o.traverse((x) => {
    if (!(x instanceof THREE.Mesh) || !(x.material as THREE.Material).name.endsWith(matiere)) return;
    const m = (x.material as THREE.MeshStandardMaterial).clone();
    m.color.set(couleur);
    m.userData.propre = true;
    x.material = m;
  });
}

// --- Les personnages -------------------------------------------------------------------------------

export interface Perso {
  /** L'avant vers +z, les pieds en y = 0. */
  o: THREE.Group;
  gestes: Gestes;
  /** À quelle hauteur est son bassin, assis ou debout, dans son geste du moment. */
  bassin(): number;
}

export async function perso(source: Promise<GLTF | null>, hauteur: number, noms: readonly NomDeGeste[]): Promise<Perso | null> {
  const g = await source;
  if (!g) return null;
  const o = g.scene;
  const b = new THREE.Box3().setFromObject(o);
  const s = hauteur / Math.max(1e-6, b.max.y - b.min.y);
  const clips = creerGestes(cloner(o), g.animations.find((a) => /idle/i.test(a.name)), noms);
  const attente = g.animations.find((a) => /idle/i.test(a.name));
  const marche = g.animations.find((a) => /walk/i.test(a.name));
  if (attente) clips.push(Object.assign(attente.clone(), { name: 'attente' }));
  if (marche) clips.push(Object.assign(marche.clone(), { name: 'marche' }));
  o.scale.setScalar(s);
  o.position.set(0, -b.min.y * s, 0);
  o.rotation.y = FACE;
  o.traverse((x) => {
    // Ses gestes l'emmènent loin de sa pose de départ : la boîte qui sert à le cacher hors champ serait fausse.
    if (x instanceof THREE.Mesh) x.frustumCulled = false;
  });
  ombrer(o);
  const r = new THREE.Group();
  r.add(o);
  const os = o.getObjectByName('Hip') ?? o.getObjectByName('mixamorigHips');
  const v = new THREE.Vector3();
  return {
    o: r,
    gestes: new Gestes(o, clips),
    bassin() {
      if (!os) return hauteur * 0.45;
      r.updateMatrixWorld(true);
      return r.worldToLocal(os.getWorldPosition(v)).y;
    },
  };
}

// --- Les étoiles, les éclats, les ballons ------------------------------------------------------------

export function formeEtoile(r: number, epaisseur = 0.22): THREE.BufferGeometry {
  const f = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.52 : r;
    if (i) f.lineTo(Math.sin(a) * k, Math.cos(a) * k);
    else f.moveTo(0, k);
  }
  f.closePath();
  const g = new THREE.ExtrudeGeometry(f, { depth: r * epaisseur, bevelEnabled: true, bevelThickness: r * 0.14, bevelSize: r * 0.12, bevelSegments: 3, curveSegments: 1 });
  g.translate(0, 0, (-r * epaisseur) / 2);
  return g;
}
export const matiereEtoile = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0xffc62e, emissive: 0xff9a00, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.1 });

/** Une lueur ronde, dessinée une fois. */
export function lueur(couleur: number, taille: number): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, 'rgba(255,255,255,0.75)');
  d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: couleur, transparent: true, depthWrite: false, fog: false }));
  s.scale.setScalar(taille);
  return s;
}

/** De petits morceaux qui jaillissent et retombent (un choc, un ballon éclaté, une étoile attrapée). */
export class Eclats {
  readonly racine: THREE.InstancedMesh;
  private readonly grains: Array<{ p: THREE.Vector3; v: THREE.Vector3; tour: number; vie: number; taille: number }>;
  private suivant = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();

  /** forme : ce qui jaillit (des étoiles, ou les gouttes du bain de la tortue). */
  constructor(nombre = 90, forme: THREE.BufferGeometry = formeEtoile(0.5, 0.15)) {
    this.racine = new THREE.InstancedMesh(forme, new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.08 }), nombre);
    this.racine.frustumCulled = false;
    this.grains = Array.from({ length: nombre }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), tour: 0, vie: 0, taille: 0 }));
    for (let i = 0; i < nombre; i++) this.racine.setColorAt(i, new THREE.Color(0xffffff));
    this.animer(0);
  }

  jaillir(ou: THREE.Vector3, couleurs: readonly number[], nombre: number, force = 4, taille = 0.22): void {
    for (let i = 0; i < nombre; i++) {
      const k = this.suivant++ % this.grains.length;
      const g = this.grains[k]!;
      const a = (i / nombre) * Math.PI * 2 + Math.random();
      const v = force * (0.5 + Math.random() * 0.6);
      g.p.copy(ou);
      g.v.set(Math.cos(a) * v, force * (0.4 + Math.random() * 0.9), Math.sin(a) * v);
      g.vie = 0.65 + Math.random() * 0.35;
      g.tour = Math.random() * 6;
      g.taille = taille * (0.6 + Math.random() * 0.8);
      this.racine.setColorAt(k, new THREE.Color(couleurs[i % couleurs.length]));
    }
    this.racine.instanceColor!.needsUpdate = true;
  }

  animer(dt: number): void {
    const axe = new THREE.Vector3(0.4, 1, 0.2).normalize();
    this.grains.forEach((g, i) => {
      g.vie = Math.max(0, g.vie - dt);
      g.v.y -= 9 * dt;
      g.p.addScaledVector(g.v, dt);
      g.tour += dt * 9;
      this.m.compose(g.p, this.q.setFromAxisAngle(axe, g.tour), this.s.setScalar(g.taille * Math.min(1, g.vie * 4)));
      this.racine.setMatrixAt(i, this.m);
    });
    this.racine.instanceMatrix.needsUpdate = true;
  }
}

// --- La scène --------------------------------------------------------------------------------------

/** libre : le rayon laissé vide au milieu. portee : la demi-largeur couverte par les ombres. */
export async function creerScene(p: Plateau, libre: number, portee: number): Promise<Scene3D> {
  const scene = new THREE.Scene();
  const horizon = p.hiver ? 0xdfeaf6 : 0xd3efff;
  scene.fog = new THREE.Fog(horizon, libre + 34, libre + 105);
  scene.background = new THREE.Color(horizon);
  if (p.haute) {
    scene.environment = p.reflets;
    scene.environmentIntensity = 0.32;
  }
  // Toujours en plein jour : on voit bien où l'on va, même quand on joue le soir.
  const ciel = new THREE.HemisphereLight(p.hiver ? 0xe2ecff : 0xeaf4ff, p.hiver ? 0xe8eef8 : 0xdcefc6, p.haute ? 1.0 : 2.0);
  const soleil = new THREE.DirectionalLight(p.hiver ? 0xfff3e4 : 0xffedd4, p.haute ? 3.0 : 1.6);
  soleil.position.set(-16, 26, 15);
  if (p.haute) {
    soleil.castShadow = true;
    soleil.shadow.mapSize.set(1024, 1024);
    const c = soleil.shadow.camera;
    c.left = c.bottom = -portee;
    c.right = c.top = portee;
    c.near = 1;
    c.far = 90;
    soleil.shadow.bias = -0.0005;
    soleil.shadow.normalBias = 0.04;
    soleil.shadow.radius = 3;
  }
  scene.add(ciel, soleil, soleil.target);

  // La voûte du ciel : claire à l'horizon, bleue en haut.
  const voute = new THREE.SphereGeometry(230, 24, 12);
  const couleurs: number[] = [];
  const [bas, haut] = [new THREE.Color(horizon), new THREE.Color(p.hiver ? 0x8fbdea : 0x55aef0)];
  const pos = voute.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const c = bas.clone().lerp(haut, THREE.MathUtils.smoothstep(pos.getY(i) / 230, 0.02, 0.6));
    couleurs.push(c.r, c.g, c.b);
  }
  voute.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
  scene.add(new THREE.Mesh(voute, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));

  const sol = new THREE.Mesh(new THREE.CircleGeometry(150, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: p.hiver ? 0xf3f6fb : 0x8fcf5e, roughness: 0.95 }));
  sol.receiveShadow = true;
  scene.add(sol);
  // La terre battue autour du manège, là où tout le monde passe.
  const allee = new THREE.Mesh(new THREE.CircleGeometry(libre + 6.5, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: p.hiver ? 0xe6d9c6 : 0xe9cf9f, roughness: 0.95 }));
  allee.position.y = 0.02;
  allee.receiveShadow = true;
  scene.add(allee);

  // La fête tout autour : des arbres, les stands, la grande roue, des fanions entre des lampadaires.
  const autour: Array<[string, 'x' | 'y', number, number, number]> = [
    ['grande-roue', 'x', 15, -0.32, 21],
    ['stand-chamboule', 'x', 5.4, 0.12, 8.5],
    ['stand-confiserie', 'x', 5.4, 0.62, 9],
    ['chariot-ballons', 'y', 3.4, -0.02, 6.5],
    ['stand-peche', 'x', 5.4, 1.25, 9],
    ['camion-gaufres', 'x', 5.4, -1.1, 9],
    ['stand-horloge', 'x', 5.4, 2.2, 10],
    ['chariot-popcorn', 'y', 3.2, -1.75, 8],
    ['stand-chantier', 'x', 5.4, -2.5, 10],
  ];
  const posees = autour.map(async ([id, axe, taille, angle, loin]) => {
    const o = await piece(id, axe, taille);
    const d = libre + loin;
    o.position.set(Math.sin(angle) * d, 0, -Math.cos(angle) * d);
    o.rotation.y = -angle;
    ombrer(o);
    scene.add(o);
  });
  let graine = 11;
  const hasard = (): number => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const arbres = (['arbre-sapin', 'arbre-chene', 'arbre-cerisier'] as const).map(async (id, sorte) => {
    const o = await piece(id, 'y', 1);
    const places: THREE.Matrix4[] = [];
    const nombre = [16, 12, 6][sorte]!;
    for (let i = 0; i < nombre; i++) {
      const a = ((i + sorte * 0.33 + hasard() * 0.4) / nombre) * Math.PI * 2;
      const d = libre + 21 + hasard() * 17;
      // Rien devant la grande roue.
      if (Math.abs(Math.atan2(Math.sin(a + 0.32), Math.cos(a + 0.32))) < 0.3 && d < libre + 32) continue;
      const h = 5.5 + hasard() * 3;
      places.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * d, 0, -Math.cos(a) * d), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hasard() * 6), new THREE.Vector3(h, h, h)));
    }
    scene.add(enSerie(o, places));
  });
  const n = 10;
  const mats = Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return new THREE.Vector3(Math.sin(a) * (libre + 4.2), 0, -Math.cos(a) * (libre + 4.2));
  });
  const lampadaires = piece('lampadaire', 'y', 4.3).then((o) => scene.add(enSerie(o, mats.map((m) => new THREE.Matrix4().makeTranslation(m)))));
  scene.add(guirlandes(mats.map((m, i) => [m.clone().setY(3.8), mats[(i + 1) % n]!.clone().setY(3.8)])));
  await Promise.all([...posees, ...arbres, lampadaires]);
  // Le décor ne bouge pas : ses places sont calculées une fois.
  scene.traverse((o) => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });

  const eclats = new Eclats();
  scene.add(eclats.racine);
  const flocons = p.hiver ? creerNeige(420) : null;
  if (flocons) scene.add(flocons.racine);
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 300);
  scene.add(camera);
  scene.userData.animer = (dt: number, t: number): void => {
    eclats.animer(dt);
    flocons?.animer(dt, t, { x: 0, z: 0 });
  };
  return {
    scene,
    camera,
    soleil,
    plateau: p,
    eclats,
    marges: () => ({ haut: 0.2, bas: 0.12 }),
    jeter() {
      soleil.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments || o instanceof THREE.Sprite)) return;
        const mats = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[];
        const partage = o.userData.partage || estPartage(o);
        for (const m of mats) {
          if (partage && !m.userData.propre) continue;
          // Une matière repeinte garde la texture du modèle, partagée.
          if (!m.userData.propre) (m as THREE.MeshStandardMaterial).map?.dispose();
          m.dispose();
        }
        if (!partage && !(o instanceof THREE.Sprite)) o.geometry.dispose();
      });
    },
  };
}

/** Les pièces venues d'un fichier sont partagées avec la ville et la prochaine partie. */
function estPartage(o: THREE.Object3D): boolean {
  for (let x: THREE.Object3D | null = o; x; x = x.parent) if (x.userData.duModele) return true;
  return false;
}
/** À mettre sur tout ce qui vient d'un fichier de modèle. */
export function duModele<T extends THREE.Object3D>(o: T): T {
  o.userData.duModele = true;
  return o;
}

/** Recule la caméra, dans cette direction, jusqu'à ce que tous ces points tiennent à l'écran, entre
 *  la carte de texte et le bouton. */
export function toutCadrer(camera: THREE.PerspectiveCamera, points: readonly THREE.Vector3[], cible: THREE.Vector3, direction: THREE.Vector3, { haut, bas }: { haut: number; bas: number }): void {
  camera.aspect = innerWidth / innerHeight;
  camera.clearViewOffset();
  const v = new THREE.Vector3();
  const d = direction.clone().normalize();
  for (let loin = 5; loin < 90; loin += 0.4) {
    camera.position.copy(cible).addScaledVector(d, loin);
    camera.lookAt(cible);
    camera.updateMatrixWorld(true);
    let [xm, yMin, yMax] = [0, 1, -1];
    for (const p of points) {
      v.copy(p).project(camera);
      xm = Math.max(xm, Math.abs(v.x));
      yMin = Math.min(yMin, v.y);
      yMax = Math.max(yMax, v.y);
    }
    if (xm > 0.96 || yMax - yMin > 2 - 2 * (haut + bas)) continue;
    // Le milieu de la place qui reste, et non celui de l'écran.
    const decale = (yMax + yMin) / 2 - (bas - haut);
    camera.setViewOffset(innerWidth, innerHeight, 0, (-decale * innerHeight) / 2, innerWidth, innerHeight);
    return;
  }
}
