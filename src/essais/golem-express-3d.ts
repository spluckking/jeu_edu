// Le Golem Express en 3D, vu de derrière : la barque à roue du golem sur une rivière qui tourne, se
// rétrécit et s'élargit, à la poursuite d'un petit golem égaré. Ce module ne fait que dessiner : les
// règles et le temps sont dans golem-express-vue.ts, les lieux dans golem-decor.ts, les modèles dans
// golem-modeles.ts. Le monde avance vers -z ; à la distance d, la rivière a son milieu en
// x = centre(d) et va de x = -1 à x = 1 (en demi-largeurs de rivière).

import * as THREE from 'three';
import { chargerModeles, creerDecor, pieceDe, PORTEE_VUE, type Modeles } from './golem-decor.ts';
import { profondeur, RECUL, type Epreuve, type IdLieu, type Objet, type Riviere } from './golem-express.ts';
import { COULEURS, creerAtelier, creerCercles, creerMinerais, modeleBarque, modeleGolem, modelePetitGolem, SYMBOLES, textureHalo, type Cercle, type Golem, type Symbole } from './golem-modeles.ts';
import { creerParticules } from './golem-particules.ts';

export { chargerModeles, COULEURS, PORTEE_VUE, SYMBOLES, type Modeles, type Symbole };

/** Ce que la course donne à dessiner, à chaque image. */
export interface EtatCourse {
  dt: number;
  /** La barque : sa distance (m), sa place entre les rives, son virage (-1 à 1), son allure (0 à 1). */
  d: number;
  x: number;
  virage: number;
  allure: number;
  /** L'élan (0 à 1), et où en est la poursuite (0 à 1). */
  elan: number;
  approche: number;
  /** La vitesse, par rapport à celle du niveau (elle monte pendant la manche). */
  rythme: number;
  /** La berge qu'on frotte : -1 à gauche, 1 à droite, 0 aucune. */
  berge: -1 | 0 | 1;
  /** Le départ : de 0 (la caméra tourne autour de la barque) à 1 (elle est derrière). */
  depart: number;
}

export interface Scene {
  poserEpreuve(e: Epreuve, distance: number): number;
  marquerEpreuve(id: number, reussie: boolean): void;
  /** Un minerai qui vole vers le golem, d'un côté ou de l'autre, jamais sur l'eau devant la barque. */
  /** Un minerai apparaît, à « depart » mètres devant la barque. */
  poserObjet(o: Objet, depart: number): number;
  /** La part de son vol (0 : il apparaît ; 1 : il passe le golem). */
  deplacerObjet(id: number, part: number): void;
  /** Le golem bondit : le bon minerai lui saute dans les mains ; un piège fait un petit nuage gris. */
  attraper(id: number, bon: boolean): void;
  /** Un minerai qui a passé le golem n'est plus du tout visible. */
  horsEcran(id: number): boolean;
  /** Un minerai a quitté l'écran sans qu'on l'ait touché : un piège, bravo (le golem lève les bras,
   *  étincelles vertes) ; un bon, raté (il fait « non », comme pour un piège attrapé). */
  passer(id: number, bon: boolean): void;
  /** Où est un minerai sur l'écran (0 à 1, depuis le coin en haut à gauche), et sa taille à l'image. */
  surEcran(id: number): { x: number; y: number; taille: number };
  /** La barque vient de toucher une berge. */
  frotter(cote: -1 | 1): void;
  /** La fin de la manche : le petit golem est ramené, ou file encore devant. */
  finale(rattrape: boolean): void;
  image(e: EtatCourse): void;
  /** Pour les essais : ce que coûte une image. */
  infos(): { triangles: number; appels: number; finesse: number };
  liberer(): void;
}

export interface OptionsScene {
  lieu: IdLieu;
  /** Les petits golems déjà ramenés : trois au plus se montrent à la proue. */
  wagons: number;
  riviere: Riviere;
  modeles: Modeles;
  /** Le petit golem égaré file devant (manches à deux tâches). */
  poursuite: boolean;
  /** Un repère flotte au-dessus des cercles (pendant l'apprentissage). */
  reperes: boolean;
}

interface Pose {
  objet: THREE.Object3D;
  distance: number;
  sorte: 'cercle' | 'rocher' | 'objet';
  etat: '' | 'pris' | 'pschitt' | 'ratee' | 'reussie';
  depuis: number;
  cercle?: Cercle;
  rayon: number;
  /** Le vol d'un minerai : d'où il vient, vu de la caméra (de côté et en hauteur, à 1 m d'elle), et à
   *  quelle distance d'elle passe sa ligne (m). */
  deX: number;
  deY: number;
  passeX: number;
  passeY: number;
  /** D'où il est parti (m devant la barque), et la part de son vol déjà faite. */
  depart: number;
  part: number;
  couleur: THREE.Color;
}

/** Où se tient le petit golem (m devant la barque) : tout au début, et juste avant d'être rattrapé. */
const PETIT_LOIN = 48;
const PETIT_PRES = 13;
const TRACE = 256;
/** De combien la caméra suit la barque d'une berge à l'autre (1 : entièrement). */
const SUIVI = 0.6;
/** La ligne d'un minerai passe à cette distance de la caméra (m) : de côté, et en dessous. Il ne vient
 *  jamais droit sur elle : il resterait à l'écran. Plus près sur un écran étroit, sinon il filerait
 *  vers le bord en arrivant. */
const passageCote = (largeurSurHauteur: number): number => Math.max(3.6, Math.min(6, largeurSurHauteur * 4));
const PASSAGE_BAS = -2;
/** La hauteur (m) d'où il part, au-dessus de l'eau. */
const HAUT_DEPART = 4.1;
/** La taille d'un minerai ne change jamais : c'est en approchant qu'il grandit sur l'écran. */
const TAILLE_MINERAI = 2.2;
/** On le dessine à cette part de sa distance, et plus petit d'autant. L'image est exactement la même,
 *  mais ni un arbre, ni un virage, ni la paroi de la mine ne peut le cacher. */
const DEVANT = 0.5;
const doux = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const entre = (a: number, b: number, k: number): number => a + (b - a) * k;

export function creerScene(toile: HTMLCanvasElement, o: OptionsScene): Scene {
  const { riviere } = o;
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
  let finesse = Math.min(1.5, window.devicePixelRatio || 1);
  rendu.setPixelRatio(finesse);
  rendu.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 420);
  scene.add(camera);
  const a = creerAtelier();
  const decor = creerDecor(scene, o.lieu, riviere, o.modeles, a);
  const grains = creerParticules();
  scene.add(grains.objet);
  const minerais = creerMinerais(a);
  const cercles = creerCercles(a, decor.cercle);

  // --- La barque, le golem, et les petits golems déjà ramenés, assis à la proue.
  const coque = o.modeles.get('barque')?.clone() ?? null;
  const barque = modeleBarque(a, coque);
  const golem = modeleGolem(a, { lumiere: decor.cercle });
  golem.objet.scale.setScalar(1.12);
  golem.objet.position.set(0, 0.42, 0.2);
  barque.objet.add(golem.objet);
  scene.add(barque.objet);
  const passagers: Golem[] = [];
  for (let i = 0; i < Math.min(3, o.wagons); i++) {
    const p = modeleGolem(a, { lumiere: decor.cercle, mousse: [0x9ad46a, 0x6fc7b0, 0xc9b45a][i]! });
    p.objet.scale.setScalar(0.46);
    p.objet.position.set([-0.34, 0.34, 0][i]!, 0.5, [-0.72, -0.72, -1.02][i]!);
    barque.objet.add(p.objet);
    passagers.push(p);
  }
  const texOmbre = a.garde(textureHalo('#000000'));
  const matOmbre = a.garde(new THREE.MeshBasicMaterial({ map: texOmbre, transparent: true, opacity: 0.45, depthWrite: false }));
  const planOmbre = a.garde(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const ombre = new THREE.Mesh(planOmbre, matOmbre);
  ombre.scale.set(2.6, 1, 4.4);
  ombre.renderOrder = 1;
  scene.add(ombre);

  // --- Le petit golem égaré, et la corde qui le ramène.
  const petit = o.poursuite ? modelePetitGolem(a, decor.cercle, o.wagons) : null;
  if (petit) {
    scene.add(petit.objet);
  }
  const corde = new THREE.Mesh(a.garde(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5)), a.matiere(0xe8cf9a));
  corde.visible = false;
  scene.add(corde);

  // --- Le sillage : une bande d'écume qui s'ouvre derrière la barque, sur sa trace.
  const RANGS = 16;
  const sPos = new Float32Array(RANGS * 3 * 3);
  const sUv = new Float32Array(RANGS * 3 * 2);
  const sIdx: number[] = [];
  for (let j = 0; j < RANGS; j++)
    for (let i = 0; i < 3; i++) {
      sUv[(j * 3 + i) * 2] = i - 1;
      sUv[(j * 3 + i) * 2 + 1] = j / (RANGS - 1);
      if (j < RANGS - 1 && i < 2) {
        const p = j * 3 + i;
        sIdx.push(p, p + 1, p + 3, p + 1, p + 4, p + 3);
      }
    }
  const geoSillage = a.garde(new THREE.BufferGeometry());
  geoSillage.setAttribute('position', new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage));
  geoSillage.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));
  geoSillage.setIndex(sIdx);
  const matSillage = a.garde(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uVagues: { value: decor.vagues }, uTemps: { value: 0 }, uForce: { value: 1 }, uEcume: { value: decor.ecume }, uElan: { value: 0 }, uCercle: { value: decor.cercle } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vMonde;
        void main() {
          vUv = uv;
          vMonde = position;
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uVagues;
        uniform float uTemps;
        uniform float uForce;
        uniform float uElan;
        uniform vec3 uEcume;
        uniform vec3 uCercle;
        varying vec2 vUv;
        varying vec3 vMonde;
        void main() {
          float n = texture2D(uVagues, vMonde.xz * 0.16 + vec2(0.0, uTemps * 0.1)).r;
          float m = texture2D(uVagues, vMonde.xz * 0.42).g;
          float bord = abs(vUv.x);
          float v = smoothstep(0.55, 0.9, bord) * smoothstep(1.0, 0.9, bord);
          float milieu = (1.0 - smoothstep(0.0, 0.75, bord)) * (1.0 - vUv.y);
          float a = max(v * 0.9, milieu * 0.9) * smoothstep(0.28, 0.62, n * 0.6 + m * 0.5) * (1.0 - vUv.y) * smoothstep(0.0, 0.08, vUv.y + 0.05);
          gl_FragColor = vec4(mix(uEcume, uCercle, uElan * 0.4 * (1.0 - vUv.y)), clamp(a * 1.5, 0.0, 0.95) * uForce);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const sillage = new THREE.Mesh(geoSillage, matSillage);
  sillage.frustumCulled = false;
  sillage.renderOrder = 2;
  scene.add(sillage);
  // La trace de la barque : sa place entre les rives, tous les demi-mètres.
  const trace = new Float32Array(TRACE);
  let traceJusque = 0;
  const traceA = (dist: number): number => {
    const k = Math.max(0, Math.min(traceJusque, Math.floor(dist * 2)));
    return traceJusque - k >= TRACE ? 0 : trace[k % TRACE]!;
  };

  // --- Des traits de vitesse, sur les côtés, quand la barque a de l'élan.
  const NB_TRAITS = 34;
  const tPos = new Float32Array(NB_TRAITS * 6);
  const geoTraits = a.garde(new THREE.BufferGeometry());
  geoTraits.setAttribute('position', new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage));
  const matTraits = a.garde(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  const traits = new THREE.LineSegments(geoTraits, matTraits);
  traits.frustumCulled = false;
  camera.add(traits);
  const lancerTrait = (i: number, z: number): void => {
    const cote = Math.random() < 0.5 ? -1 : 1;
    const x = cote * (3.4 + Math.random() * 3.4);
    const y = -1.8 + Math.random() * 5;
    const l = 1.2 + Math.random() * 2.4;
    tPos.set([x, y, z, x, y, z - l], i * 6);
  };
  for (let i = 0; i < NB_TRAITS; i++) lancerTrait(i, -Math.random() * 30);

  // --- Les rochers sur l'eau, avec un peu d'écume autour.
  const piece = pieceDe(o.modeles, 'rocher', a);
  const geoRocher = piece?.geo ?? a.garde(new THREE.DodecahedronGeometry(0.6, 0).translate(0, 0.5, 0));
  const matRocher = piece?.mat ?? a.matiere(0xffffff, { flatShading: true });
  matRocher.color.copy(decor.rocher);
  geoRocher.computeBoundingBox();
  const boiteRocher = geoRocher.boundingBox!;
  const demiRocher = (boiteRocher.max.x - boiteRocher.min.x) / 2;
  const matMousse = a.garde(new THREE.MeshBasicMaterial({ map: a.garde(textureHalo('#ffffff')), color: decor.ecume, transparent: true, opacity: 0.75, depthWrite: false }));

  /** Le point du monde à la distance dist, en x (en demi-largeurs de rivière). */
  const monde = (dist: number, x: number): number => riviere.centre(dist) + x * riviere.demi(dist);
  /** La direction de la rivière (angle à donner à ce qui la suit). */
  const direction = (dist: number): number => -Math.atan((riviere.centre(dist + 1) - riviere.centre(dist - 1)) / 2);

  /** Un point du monde, vu de la caméra : de côté et en hauteur, à 1 m d'elle. */
  const vuDeCamera = (px: number, py: number, pz: number): { x: number; y: number } => {
    camera.worldToLocal(point.set(px, py, pz));
    return { x: -point.x / point.z, y: -point.y / point.z };
  };

  let compteur = 0;
  const poses = new Map<number, Pose>();
  let temps = 0;
  let dernierD = 0;
  let xBarque = 0;
  let angleRoue = 0;
  let secousse = 0;
  let coteSecousse = 0;
  // Les petits gestes : le moment où ils ont commencé.
  let saut = -9;
  let non = -9;
  let fier = -9;
  let coupDeRein = 0;
  let ecartPetit = PETIT_LOIN;
  let fin: { rattrape: boolean; depuis: number; ecart: number; arrive: boolean } | null = null;
  const blanc = new THREE.Color('#ffffff');
  const gris = new THREE.Color('#c9c4bd');
  const orange = new THREE.Color('#ffb84d');
  const vert = new THREE.Color('#7ddc4f');
  const point = new THREE.Vector3();
  const champ = new THREE.Frustum();
  const vue = new THREE.Matrix4();
  const boule = new THREE.Sphere();
  const mains = new THREE.Vector3();
  const regard = new THREE.Vector3();

  const taille = (): void => {
    const r = toile.getBoundingClientRect();
    if (!r.width || !r.height) return;
    rendu.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
  };
  taille();
  const observateur = new ResizeObserver(taille);
  observateur.observe(toile);

  const retirer = (id: number): void => {
    const p = poses.get(id);
    if (!p) return;
    if (p.sorte === 'objet') minerais.rendre(p.objet);
    else if (p.cercle) cercles.rendre(p.cercle);
    else scene.remove(p.objet);
    poses.delete(id);
  };
  const ajouter = (p: Pose): number => {
    if (!p.objet.parent) scene.add(p.objet);
    poses.set(++compteur, p);
    return compteur;
  };
  /** Une gerbe d'étoiles et de points, autour d'un endroit. */
  const gerbe = (x: number, y: number, z: number, n: number, force: number, couleur: THREE.Color, etoiles: boolean, lumiere = 1): void => {
    for (let i = 0; i < n; i++) {
      const t = Math.random() * Math.PI * 2;
      const h = Math.random() * 2 - 0.7;
      const r = Math.sqrt(Math.max(0, 1 - h * h * 0.4));
      const f = force * (0.5 + Math.random() * 0.7);
      // La gerbe avance avec la barque : on a le temps de la voir.
      grains.naitre(x, y, z, Math.cos(t) * r * f, h * f + 1, Math.sin(t) * r * f - vitesse * 0.8, 0.45 + Math.random() * 0.4, 0.22 + Math.random() * 0.3, i % 3 === 0 ? blanc : couleur, lumiere, 5, etoiles && i % 3 !== 1);
    }
  };
  let vitesse = 0;

  // Tout est préparé avant le départ : le premier minerai ne fait pas sauter une image.
  const essais = [minerais.prendre({ sorte: 'tnt' }), minerais.prendre({ sorte: 'minerai', matiere: 'fer', forme: 'bloc' }), minerais.prendre({ sorte: 'minerai', matiere: 'or', forme: 'pepite' })];
  const essaiCercle = cercles.prendre(1, true);
  const essaiRocher = new THREE.Mesh(geoRocher, matRocher);
  for (const e of [...essais, essaiCercle.objet, essaiRocher]) scene.add(e);
  rendu.compile(scene, camera);
  essais.forEach((e) => minerais.rendre(e));
  cercles.rendre(essaiCercle);
  scene.remove(essaiRocher);

  // La finesse baisse toute seule si la tablette ne suit pas.
  let cumul = 0;
  let images = 0;
  const surveiller = (dt: number): void => {
    cumul += dt;
    if (++images < 90) return;
    const moyen = cumul / images;
    cumul = images = 0;
    if (moyen > 0.0205 && finesse > 0.8) {
      finesse = Math.max(0.8, finesse - 0.2);
      rendu.setPixelRatio(finesse);
      taille();
    }
  };

  return {
    poserEpreuve(e, distance) {
      const w = riviere.demi(distance);
      const commun = { distance, etat: '' as const, depuis: 0, rayon: e.largeur * w, deX: 0, deY: 0, passeX: 0, passeY: 0, depart: 1, part: 0, couleur: decor.cercle };
      let pose: Pose;
      if (e.sorte === 'cercle') {
        const cercle = cercles.prendre(e.largeur * w, o.reperes);
        pose = { ...commun, sorte: 'cercle', objet: cercle.objet, cercle };
      } else {
        const g = new THREE.Group();
        const r = new THREE.Mesh(geoRocher, matRocher);
        const k = commun.rayon / demiRocher;
        r.scale.set(k, k * (0.95 + Math.random() * 0.3), k);
        r.position.y = -0.18;
        r.rotation.y = Math.random() * 6;
        const mousse = new THREE.Mesh(planOmbre, matMousse);
        mousse.scale.set(commun.rayon * 3.6, 1, commun.rayon * 3.6);
        mousse.position.y = 0.05;
        g.add(r, mousse);
        pose = { ...commun, sorte: 'rocher', objet: g };
      }
      pose.objet.position.set(monde(distance, e.x), 0, -distance);
      pose.objet.rotation.y = direction(distance);
      return ajouter(pose);
    },
    marquerEpreuve(id, reussie) {
      const p = poses.get(id);
      if (!p) return;
      p.etat = reussie ? 'reussie' : 'ratee';
      p.depuis = temps;
      if (p.sorte === 'cercle' && reussie) {
        coupDeRein = 1;
        p.cercle!.repere.visible = false;
        const { x, z } = barque.objet.position;
        gerbe(x, 0.5, z, 12, 3.4, decor.cercle, true);
      } else if (p.sorte === 'rocher' && !reussie) {
        secousse = 0.5;
        coteSecousse = Math.sign(barque.objet.position.x - p.objet.position.x) || 1;
        non = temps;
        gerbe(p.objet.position.x, 0.6, p.objet.position.z, 10, 3, gris, false, 0);
      }
    },
    poserObjet(obj, depart) {
      const objet = minerais.prendre(obj);
      const cote = Math.random() < 0.5 ? -1 : 1;
      objet.position.set(0, -50, -dernierD);
      // Il peut venir d'en face, d'en haut ou de l'autre côté : on ne sait pas où il va surgir.
      const loin = dernierD + depart;
      const de = vuDeCamera(monde(loin, xBarque * SUIVI) + (Math.random() * 2 - 1) * 7, Math.min(decor.plafond, HAUT_DEPART + Math.random() * 4.5), -loin);
      // Toujours bien dans l'écran au départ.
      const haut = Math.tan((camera.fov * Math.PI) / 360) * 0.7;
      const deX = Math.max(-haut * camera.aspect, Math.min(haut * camera.aspect, de.x));
      const deY = Math.min(haut, de.y);
      return ajouter({
        objet,
        distance: dernierD + depart,
        sorte: 'objet',
        etat: '',
        depuis: temps,
        rayon: 0,
        deX,
        deY,
        passeX: cote * passageCote(camera.aspect),
        passeY: PASSAGE_BAS,
        depart,
        part: 0,
        couleur: new THREE.Color(obj.sorte === 'tnt' ? '#d63a2f' : COULEURS[obj.matiere][0]),
      });
    },
    deplacerObjet(id, part) {
      const p = poses.get(id);
      if (p) p.part = part;
    },
    attraper(id, bon) {
      const p = poses.get(id);
      if (!p) return;
      p.etat = bon ? 'pris' : 'pschitt';
      p.depuis = temps;
      // Il revient à sa vraie place (la même image), près du golem qui l'attrape.
      p.objet.position.sub(camera.position).divideScalar(DEVANT).add(camera.position);
      p.objet.scale.divideScalar(DEVANT);
      const { x, y, z } = p.objet.position;
      if (bon) {
        saut = temps;
        gerbe(x, y, z, 16, 4.5, p.couleur, true);
      } else {
        // Pas d'explosion, jamais : un petit nuage gris, et le golem fait « non ».
        non = temps;
        gerbe(x, y, z, 12, 1.8, gris, false, 0);
      }
    },
    passer(id, bon) {
      const p = poses.get(id);
      if (!p) return;
      const { x, z } = barque.objet.position;
      if (bon) {
        fier = temps;
        gerbe(x, 2.4, z, 12, 3, vert, true);
      } else {
        non = temps;
        gerbe(x, 2.4, z, 10, 1.6, gris, false, 0);
      }
      retirer(id);
    },
    horsEcran(id) {
      const p = poses.get(id);
      if (!p) return true;
      if (p.part < 1) return false;
      champ.setFromProjectionMatrix(vue.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      return !champ.intersectsSphere(boule.set(p.objet.position, p.objet.scale.x * 0.64));
    },
    surEcran(id) {
      const p = poses.get(id);
      if (!p) return { x: 0.5, y: 0.4, taille: 0 };
      const loin = -point.copy(p.objet.position).applyMatrix4(camera.matrixWorldInverse).z;
      point.copy(p.objet.position).project(camera);
      return { x: (point.x + 1) / 2, y: (1 - point.y) / 2, taille: p.objet.scale.x / loin };
    },
    frotter(cote) {
      secousse = 0.35;
      coteSecousse = -cote;
    },
    finale(rattrape) {
      fin = { rattrape, depuis: temps, ecart: ecartPetit, arrive: false };
      // Plus rien à viser : ce qui restait en route s'efface.
      for (const p of poses.values())
        if (!p.etat) {
          p.etat = p.sorte === 'objet' ? 'pschitt' : 'ratee';
          p.depuis = temps;
        }
    },
    image(e) {
      const { dt, d, x, virage, elan } = e;
      temps += dt;
      surveiller(dt);
      vitesse = dt > 0 ? entre(vitesse, (d - dernierD) / dt, 0.2) : vitesse;
      dernierD = d;
      xBarque = x;
      const z = -d;
      const X = monde(d, x);
      const dir = direction(d);
      for (let k = traceJusque + 1; k <= Math.floor(d * 2); k++) {
        trace[k % TRACE] = x;
        traceJusque = k;
      }
      secousse = Math.max(0, secousse - dt);
      coupDeRein = Math.max(0, coupDeRein - dt * 3.2);

      // La barque se balance, penche dans les virages, et se cabre un peu en passant un cercle.
      const b = barque.objet;
      b.position.set(X + coteSecousse * secousse * 0.25, Math.sin(temps * 3.1) * 0.05 + coupDeRein * 0.12, z);
      b.rotation.set(0.03 + coupDeRein * 0.13 + Math.sin(temps * 2.3) * 0.015, dir - virage * 0.22, -virage * 0.24 + Math.sin(temps * 2.6) * 0.025 + coteSecousse * secousse * 0.5, 'YXZ');
      ombre.position.set(X, 0.03, z + 0.2);
      ombre.rotation.y = b.rotation.y;
      angleRoue += dt * (5 + 6 * elan) * e.allure;
      barque.roue(angleRoue);

      // Le golem : il se penche, bondit pour attraper, secoue la tête pour un piège.
      const kSaut = Math.min(1, (temps - saut) / 0.5);
      const kNon = Math.min(1, (temps - non) / 0.65);
      const joie = fin?.arrive ? Math.abs(Math.sin((temps - fin.depuis) * 7)) : 0;
      const hop = Math.max(Math.sin(kSaut * Math.PI), joie * 0.7);
      golem.objet.position.y = 0.42 + hop * 0.75;
      golem.objet.scale.set(1.12 - hop * 0.05, 1.12 + hop * 0.1, 1.12 - hop * 0.05);
      const adieu = fin && !fin.rattrape ? 0.75 + Math.sin(temps * 9) * 0.2 : 0;
      golem.bras(Math.max(kSaut < 1 ? Math.min(1, Math.sin(kSaut * Math.PI) * 1.6) : 0, joie, adieu, coupDeRein * 0.45, temps - fier < 0.45 ? Math.sin(((temps - fier) / 0.45) * Math.PI) * 0.6 : 0));
      golem.spirale(Math.min(1, elan * 0.9 + coupDeRein * 0.4));
      golem.bouger(virage, kNon < 1 ? Math.sin(kNon * 20) * 0.5 * (1 - kNon) : 0, temps);
      passagers.forEach((p, i) => {
        p.bras(Math.max(coupDeRein, joie, 0.05 + 0.05 * Math.sin(temps * 3 + i)));
        p.objet.position.y = 0.5 + Math.abs(Math.sin(temps * 6 + i * 1.3)) * 0.05 * (1 + 3 * joie);
        p.bouger(virage, 0, temps + i * 2);
      });

      // Le petit golem égaré : plus tout va bien, plus il est près.
      if (petit) {
        let place = 0.35 * Math.sin(temps * 0.55);
        if (!fin) ecartPetit += (entre(PETIT_LOIN, PETIT_PRES, e.approche) - ecartPetit) * Math.min(1, dt * 0.9);
        else {
          const age = temps - fin.depuis;
          if (fin.rattrape) {
            const k = doux((age - 0.55) / 1.35);
            ecartPetit = entre(fin.ecart, 0.2, k);
            const libre = 1 - (0.95 + 0.62) / riviere.demi(d);
            place = entre(place, xBarque > 0 ? Math.max(-libre, xBarque - 1.9 / riviere.demi(d)) : Math.min(libre, xBarque + 1.9 / riviere.demi(d)), k);
            if (k >= 1 && !fin.arrive) {
              fin.arrive = true;
              gerbe(petit.objet.position.x, 1.6, petit.objet.position.z, 34, 6, decor.cercle, true);
              gerbe(X, 2.2, z, 26, 6, orange, true);
            }
          } else ecartPetit = fin.ecart + age * age * 9;
        }
        const dp = d + ecartPetit;
        // Au loin, un peu plus grand que nature : on le voit toujours.
        petit.objet.scale.setScalar(entre(1.1, 1.7, doux(ecartPetit / PETIT_PRES)));
        petit.objet.position.set(monde(dp, place), Math.sin(temps * 2.7) * 0.07 + (fin?.arrive ? joie * 0.35 : 0), -dp);
        petit.objet.rotation.set(Math.sin(temps * 2.1) * 0.05, direction(dp) + Math.sin(temps * 0.8) * 0.4, Math.sin(temps * 1.7) * 0.07);
        // Il appelle : un bras, puis l'autre.
        petit.golem.bras(fin?.arrive ? 1 : 0.55 + 0.45 * Math.sin(temps * 6));
        petit.golem.bouger(Math.sin(temps * 1.3) * 0.3, 0, temps);
        if (fin && temps - fin.depuis > 0.15 && fin.rattrape && !fin.arrive) {
          mains.set(X, 1.75, z - 0.2);
          regard.copy(petit.objet.position).setY(1.1);
          corde.visible = true;
          corde.position.copy(mains);
          corde.lookAt(regard);
          corde.scale.z = mains.distanceTo(regard) * doux((temps - fin.depuis - 0.15) / 0.35);
        } else corde.visible = false;
      }

      // L'écume de la roue, et celle de la coque contre une berge.
      const arriere = z + 1.55;
      if (Math.random() < dt * 55 * e.allure) grains.naitre(X + (Math.random() - 0.5) * 0.9, 0.3 + Math.random() * 0.3, arriere, (Math.random() - 0.5) * 1.6, 1.4 + Math.random() * 1.8, -vitesse * 0.72, 0.5, 0.2 + Math.random() * 0.22, decor.ecume, decor.lave ? 0.8 : 0.15, 7, false);
      if (elan > 0.35 && Math.random() < dt * 34 * elan) grains.naitre(X + (Math.random() < 0.5 ? -0.55 : 0.55), 0.5, arriere - 0.4, (Math.random() - 0.5) * 0.8, 0.7 + Math.random(), -vitesse * 0.78, 0.6, 0.2 + 0.2 * elan, decor.cercle, 1, 1.5, true);
      if (e.berge && Math.random() < dt * 60) grains.naitre(X + e.berge * 0.75, 0.35, z - 0.6 + Math.random() * 1.2, -e.berge * (1 + Math.random() * 2), 1.8 + Math.random() * 2, -vitesse * 0.7, 0.45, 0.24, decor.ecume, 0.2, 8, false);

      // Le sillage.
      for (let j = 0; j < RANGS; j++) {
        const dist = d - 1.3 - j * 0.65;
        const cx = monde(dist, traceA(dist));
        const large = 0.5 + j * 0.16;
        for (let i = 0; i < 3; i++) {
          const k = (j * 3 + i) * 3;
          sPos[k] = cx + (i - 1) * large;
          sPos[k + 1] = 0.045;
          sPos[k + 2] = -dist;
        }
      }
      geoSillage.attributes.position!.needsUpdate = true;
      matSillage.uniforms.uTemps!.value = temps;
      matSillage.uniforms.uForce!.value = 0.35 + 0.65 * e.allure * e.depart;
      matSillage.uniforms.uElan!.value = elan;

      // La caméra : derrière et au-dessus ; elle recule quand la barque a de l'élan. Au départ, elle
      // passe de l'avant de la barque à l'arrière ; à la fin, elle se rapproche.
      const kFin = fin ? doux((temps - fin.depuis) / 1.6) * (fin.rattrape ? 1 : 0.35) : 0;
      const recul = entre(RECUL, 5.6, kFin);
      const haut = entre(5.2, 2.9, kFin);
      const dc = d - recul;
      const dv = d + entre(16, 4, kFin);
      camera.position.set(monde(dc, x * SUIVI), haut, -dc);
      regard.set(monde(dv, x * 0.62), entre(0.9, 1.1, kFin), -dv);
      if (e.depart < 1) {
        const k = 1 - doux(e.depart);
        const angle = k * 2.5;
        const r = entre(recul, 5.2, k);
        // Jamais dans la berge (ni dans la paroi de la mine).
        const px = X + Math.min(Math.sin(angle) * r, riviere.demi(d) * 0.8);
        const pz = z + Math.cos(angle) * r;
        camera.position.set(entre(camera.position.x, px, Math.min(1, k * 1.8)), entre(haut, 1.9, k), entre(camera.position.z, pz, Math.min(1, k * 1.8)));
        regard.lerp(mains.set(X, 1.1, z), Math.min(1, k * 1.8));
      }
      const tremble = secousse * 0.35;
      camera.position.x += (Math.random() - 0.5) * tremble;
      camera.position.y += (Math.random() - 0.5) * tremble;
      camera.lookAt(regard);
      camera.rotation.z += -virage * 0.05;
      const fov = 60 + elan * 5 + Math.max(0, Math.min(1, (e.rythme - 0.8) / 0.8)) * 9 + coupDeRein * 2.5;
      if (Math.abs(camera.fov - fov) > 0.02) {
        camera.fov += (fov - camera.fov) * Math.min(1, dt * 5);
        camera.updateProjectionMatrix();
      }

      // Les traits de vitesse.
      const visibles = Math.max(0, elan - 0.3) / 0.7;
      matTraits.opacity = visibles * 0.34 * e.allure;
      if (visibles > 0) {
        for (let i = 0; i < NB_TRAITS; i++) {
          tPos[i * 6 + 2]! += dt * 46;
          tPos[i * 6 + 5]! += dt * 46;
          if (tPos[i * 6 + 5]! > 0) lancerTrait(i, -26 - Math.random() * 8);
        }
        geoTraits.attributes.position!.needsUpdate = true;
      }

      decor.image(dt, temps, d, X, camera, grains);

      // Les cercles, les rochers et les minerais.
      camera.updateMatrixWorld();
      mains.set(X, 2.35 + hop * 0.75, z + 0.1);
      for (const [id, p] of poses) {
        const age = temps - p.depuis;
        if (p.sorte === 'cercle') {
          const c = p.cercle!;
          if (p.etat === 'reussie') {
            const k = Math.min(1, age / 0.5);
            c.objet.position.set(X, 0, z);
            const s = p.rayon * (1 + k * 1.1);
            c.objet.scale.set(s, 1, s);
            c.disque.color.copy(blanc).lerp(decor.cercle, k);
            c.disque.opacity = 1 - k;
            c.voile.opacity = 0.9 * (1 - k);
            c.colonne.scale.y = 1.5 + k * 3.4;
            if (k >= 1) retirer(id);
            continue;
          }
          const bat = 0.85 + 0.15 * Math.sin(temps * 5 - p.distance * 0.12);
          const eteint = p.etat === 'ratee' ? Math.max(0, 1 - age / 0.35) : 1;
          // Il s'allume doucement en sortant de la brume.
          const loin = Math.min(1, (PORTEE_VUE + 4 - (p.distance - d)) / 30);
          c.disque.opacity = bat * eteint * loin;
          c.voile.opacity = 0.75 * bat * eteint * loin;
          c.colonne.rotation.y = temps * 0.7;
          c.repere.position.y = 2.5 + Math.sin(temps * 4 + p.distance) * 0.2;
          c.repere.rotation.y = temps * 2;
        } else if (p.sorte === 'objet') {
          if (p.etat) {
            // Pris : il file dans les mains du golem. Piège : il disparaît dans son nuage.
            const k = Math.min(1, age / (p.etat === 'pris' ? 0.26 : 0.14));
            if (p.etat === 'pris') p.objet.position.lerp(mains, k * k);
            p.objet.scale.setScalar(TAILLE_MINERAI * (1 - k * (p.etat === 'pris' ? 0.75 : 1)));
            p.objet.rotation.y += dt * 14;
            if (k >= 1) {
              if (p.etat === 'pris') gerbe(mains.x, mains.y, mains.z, 6, 2.4, p.couleur, true);
              retirer(id);
            }
            continue;
          }
          // Une ligne droite sur l'écran, d'un bout à l'autre, même si la barque tourne : la place d'un
          // point qui avance tout droit suit 1 / distance.
          const z = profondeur(p.part, p.depart);
          const f = 1 / z - 1 / (RECUL + p.depart);
          p.objet.position
            .set(p.deX + p.passeX * f, p.deY + p.passeY * f, -1)
            .multiplyScalar(z * DEVANT)
            .applyMatrix4(camera.matrixWorld);
          p.objet.rotation.x += dt * 2.6;
          p.objet.rotation.y += dt * 3.8;
          p.objet.scale.setScalar(TAILLE_MINERAI * DEVANT * doux(age / 0.12));
        }
        if (p.sorte !== 'objet' && p.distance < d - 11) retirer(id);
      }
      grains.image(dt, toile.height, camera.fov);
      rendu.render(scene, camera);
    },
    infos: () => ({ triangles: rendu.info.render.triangles, appels: rendu.info.render.calls, finesse }),
    liberer() {
      observateur.disconnect();
      grains.liberer();
      a.liberer();
      rendu.dispose();
      // Rend tout de suite la carte graphique à la tablette (sinon chaque manche en garde un morceau).
      rendu.forceContextLoss();
    },
  };
}
