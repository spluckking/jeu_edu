// Le palais des glaces en 3D : des panneaux de verre entre des poteaux, l'enfant qui va de case en
// case, les clés, le sol qui glisse, les portes de couleur, l'étoile en cage. Les règles sont dans
// regles-glaces.ts.

import * as THREE from 'three';
import T from '../../content/ville/maneges.json';
import { bruitage } from '../son/bruitages.ts';
import { modele } from '../ville/modeles.ts';
import { Palais, type Case } from './regles-glaces.ts';
import { duModele, enSerie, formeEtoile, lueur, matiereEtoile, perso, toutCadrer, type Manege3D, type Partie, type Scene3D } from './scene-manege.ts';

const CASE = 2;
/** À quelle allure il marche, et glisse (m/s). */
const PAS = 5.6;
const GLISSE = 9;
/** Les portes ouvertes au départ, puis les autres. */
const TEINTES = [0xff8a3c, 0x3f8cff] as const;

/** Le sol qui glisse : des reflets en biais sur un bleu franc. */
function dessinGlace(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#5cc3f7';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineCap = 'round';
  for (const [x, y, l, e] of [[22, 58, 34, 9], [44, 66, 20, 5], [70, 104, 38, 9], [92, 108, 18, 5], [84, 40, 20, 6]] as const) {
    g.lineWidth = e;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + l, y - l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function cleEn3D(matiere: THREE.Material): THREE.Group {
  const o = new THREE.Group();
  const ajouter = (f: THREE.BufferGeometry, x: number, y: number): void => {
    const m = new THREE.Mesh(f, matiere);
    m.position.set(x, y, 0);
    m.castShadow = true;
    o.add(m);
  };
  ajouter(new THREE.TorusGeometry(0.24, 0.085, 10, 22), 0, 0.42);
  ajouter(new THREE.CylinderGeometry(0.075, 0.075, 0.72, 10), 0, -0.16);
  ajouter(new THREE.BoxGeometry(0.24, 0.1, 0.1), 0.14, -0.44);
  ajouter(new THREE.BoxGeometry(0.18, 0.1, 0.1), 0.12, -0.24);
  o.rotation.z = -0.35;
  return o;
}

export async function glaces3D(s: Scene3D, partie: Partie): Promise<Manege3D> {
  const { scene, camera } = s;
  const jeu = new Palais(Math.random, partie.niveau, innerHeight > innerWidth);
  const pieces = await modele('glaces-jeu');
  const nomme = (n: string): THREE.Object3D | undefined => pieces?.scene.getObjectByName(n);
  nomme('verre')?.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.material = new THREE.MeshStandardMaterial({ name: 'verre', color: 0xbfe6ff, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 3.2 });
  });

  const moi = await perso(s.plateau.heros(), 1.45, ['joie']);
  if (moi) {
    scene.add(duModele(moi.o));
    moi.gestes.boucle('attente', 0);
  }
  const doree = matiereEtoile();
  const etoile = new THREE.Mesh(formeEtoile(0.55), doree);
  etoile.castShadow = true;
  const halo = lueur(0xffd65a, 2.8);
  scene.add(etoile, halo);

  // La cage de l'étoile : elle s'envole quand toutes les clés sont là.
  const cage = new THREE.Group();
  const or = new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.3, metalness: 0.6 });
  const barreau = new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6);
  const cercle = new THREE.TorusGeometry(0.74, 0.05, 6, 28).rotateX(Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const b = new THREE.Mesh(barreau, or);
    b.position.set(Math.cos(a) * 0.74, 0.75, Math.sin(a) * 0.74);
    b.castShadow = true;
    cage.add(b);
  }
  for (const y of [0.05, 1.5]) {
    const c = new THREE.Mesh(cercle, or);
    c.position.y = y;
    cage.add(c);
  }
  scene.add(cage);
  const cles = [0, 1, 2].map(() => {
    const o = new THREE.Group();
    const l = lueur(0xffd65a, 1.7);
    o.add(cleEn3D(doree), l);
    scene.add(o);
    return o;
  });

  const verte = new THREE.MeshBasicMaterial({ color: 0x59d64a, transparent: true, opacity: 0.5, depthWrite: false });
  const carre = new THREE.PlaneGeometry(CASE * 0.78, CASE * 0.78).rotateX(-Math.PI / 2);
  const ouvertes = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(carre, verte);
    scene.add(m);
    return m;
  });
  // L'indice : des ronds dorés sur les prochaines cases.
  const matAide = new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0, depthWrite: false });
  const rond = new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2);
  const aides = Array.from({ length: 12 }, () => {
    const m = new THREE.Mesh(rond, matAide);
    m.visible = false;
    scene.add(m);
    return m;
  });

  const matSol = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.05 });
  const matGlace = new THREE.MeshStandardMaterial({ map: dessinGlace(), roughness: 0.1, metalness: 0.1, envMapIntensity: 1.6 });
  const formeGlace = new THREE.PlaneGeometry(CASE, CASE).rotateX(-Math.PI / 2);
  const formePorte = new THREE.BoxGeometry(CASE - 0.34, 1.2, 0.16);
  const matPortes = TEINTES.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, emissive: c, emissiveIntensity: 0.18 }));
  const formeSeuil = new THREE.BoxGeometry(CASE - 0.34, 0.03, 0.2);
  const formeBouton = new THREE.CylinderGeometry(0.52, 0.56, 0.14, 28);
  const formeSocle = new THREE.CylinderGeometry(0.72, 0.76, 0.08, 28);
  const matSocle = new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.5 });

  const centre = (c: Case): THREE.Vector3 => new THREE.Vector3((c.x + 0.5 - jeu.plan.colonnes / 2) * CASE, 0.06, (c.y + 0.5 - jeu.plan.lignes / 2) * CASE);
  const partages = new Set<THREE.BufferGeometry>([formeGlace, formePorte, formeSeuil, formeBouton, formeSocle]);
  let palais: THREE.Group | null = null;
  let portes: Array<{ o: THREE.Mesh; ouverte: 0 | 1 }> = [];
  let boutons: THREE.Mesh[] = [];
  const defaire = (): void => {
    palais?.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else if (o instanceof THREE.Mesh && !partages.has(o.geometry)) o.geometry.dispose();
    });
    palais?.removeFromParent();
  };
  /** Ce qu'on voit suit le personnage, un peu après les règles : il marche encore vers sa case. */
  let vues = { cles: 0, bouton: 0 as 0 | 1 };
  const chemin: Array<{ c: Case; glisse: boolean }> = [];
  const montrerOuvertes = (): void => {
    const l = jeu.ouvertes();
    ouvertes.forEach((m, i) => {
      const c = l[i];
      m.visible = c !== undefined;
      if (c) m.position.copy(centre(c)).setY(0.09);
    });
  };
  const cadrer = (): void => {
    const [l, p] = [(jeu.plan.colonnes * CASE) / 2 + 0.3, (jeu.plan.lignes * CASE) / 2 + 0.3];
    const coins = [-l, l].flatMap((x) => [-p, p].flatMap((z) => [0, 1.6].map((y) => new THREE.Vector3(x, y, z))));
    toutCadrer(camera, coins, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.5, 1), s.marges());
  };
  const construire = (): void => {
    defaire();
    const g = new THREE.Group();
    palais = g;
    const { colonnes, lignes, murs, glace } = jeu.plan;
    const [l, p] = [colonnes * CASE, lignes * CASE];
    // Le damier, d'un seul morceau, et la glace par-dessus.
    const sol = new THREE.PlaneGeometry(l, p, colonnes, lignes).toNonIndexed().rotateX(-Math.PI / 2);
    const couleurs: number[] = [];
    for (let i = 0; i < colonnes * lignes; i++) {
      const c = new THREE.Color(((i % colonnes) + Math.floor(i / colonnes)) % 2 ? 0xfdf3e3 : 0xf3dcc8);
      for (let k = 0; k < 6; k++) couleurs.push(c.r, c.g, c.b);
    }
    sol.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
    const dalle = new THREE.Mesh(sol, matSol);
    dalle.position.y = 0.06;
    dalle.receiveShadow = true;
    g.add(dalle);
    const glacees = glace.flatMap((r, y) => r.flatMap((oui, x) => (oui ? [centre({ x, y }).setY(0.07)] : [])));
    if (glacees.length) {
      const m = new THREE.InstancedMesh(formeGlace, matGlace, glacees.length);
      glacees.forEach((c, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(c)));
      m.receiveShadow = true;
      g.add(m);
    }
    // Chaque mur une seule fois : celui du haut et celui de gauche de chaque case, plus les bords.
    const places: THREE.Matrix4[] = [];
    const poteaux = new Map<string, THREE.Matrix4>();
    const poteau = (x: number, z: number): void => {
      poteaux.set(`${x},${z}`, new THREE.Matrix4().makeTranslation(x * CASE - l / 2, 0.04, z * CASE - p / 2));
    };
    for (let y = 0; y < lignes; y++)
      for (let x = 0; x < colonnes; x++) {
        const [haut, droite, bas, gauche] = murs[y]![x]!;
        const c = centre({ x, y });
        const mur = (dx: number, dz: number): void => {
          places.push(new THREE.Matrix4().makeRotationY(dz ? -Math.PI / 2 : 0).setPosition(c.x + (dx * CASE) / 2, 0.04, c.z + (dz * CASE) / 2));
          if (dz) [0, 1].forEach((k) => poteau(x + k, y + (dz + 1) / 2));
          else [0, 1].forEach((k) => poteau(x + (dx + 1) / 2, y + k));
        };
        if (haut) mur(0, -1);
        if (gauche) mur(-1, 0);
        if (droite && x === colonnes - 1) mur(1, 0);
        if (bas && y === lignes - 1) mur(0, 1);
      }
    portes = jeu.plan.portes.map((q) => {
      const c = centre(q);
      const o = new THREE.Mesh(formePorte, matPortes[q.ouverte]);
      const seuil = new THREE.Mesh(formeSeuil, matPortes[q.ouverte]);
      if (q.cote === 1) o.rotation.y = seuil.rotation.y = Math.PI / 2;
      o.position.set(c.x + (q.cote === 1 ? CASE / 2 : 0), 0, c.z + (q.cote === 2 ? CASE / 2 : 0));
      seuil.position.copy(o.position).setY(0.085);
      o.castShadow = true;
      g.add(o, seuil);
      if (q.cote === 1) [0, 1].forEach((k) => poteau(q.x + 1, q.y + k));
      else [0, 1].forEach((k) => poteau(q.x + k, q.y + 1));
      return { o, ouverte: q.ouverte };
    });
    boutons = jeu.plan.boutons.map((b) => {
      const c = centre(b);
      const socle = new THREE.Mesh(formeSocle, matSocle);
      const o = new THREE.Mesh(formeBouton, matPortes[1]);
      socle.position.copy(c).setY(0.1);
      o.position.copy(c).setY(0.18);
      socle.receiveShadow = o.castShadow = true;
      g.add(socle, o);
      return o;
    });
    const [panneau, pied, verre] = [nomme('panneau'), nomme('poteau'), nomme('verre')];
    if (panneau) g.add(enSerie(panneau, places));
    if (pied) g.add(enSerie(pied, [...poteaux.values()]));
    if (verre) {
      const v = enSerie(verre, places);
      v.traverse((o) => (o.castShadow = false));
      g.add(v);
    }
    scene.add(g);
    cles.forEach((o, i) => {
      const c = jeu.plan.cles[i];
      o.visible = c !== undefined;
      if (c) o.position.copy(centre(c)).setY(0.95);
    });
    vues = { cles: 0, bouton: 0 };
    etoile.position.copy(centre(jeu.sortie)).setY(1);
    cage.position.copy(centre(jeu.sortie));
    cage.visible = jeu.plan.cles.length > 0;
    cage.scale.setScalar(1);
    chemin.length = 0;
    for (const m of aides) m.visible = false;
    moi?.o.position.copy(centre({ x: 0, y: 0 }));
    if (moi) moi.o.rotation.y = 0.6;
    montrerOuvertes();
    cadrer();
    // Une seule nouveauté expliquée à la fois.
    if (jeu.plan.boutons.length) partie.nouveau(T.glaces.portes);
    else if (glacees.length) partie.nouveau(T.glaces.glace);
    else if (jeu.plan.cles.length === 1) partie.nouveau(T.glaces.cle);
    if (jeu.plan.cles.length > 1) partie.nouveau(T.glaces.cles);
  };
  construire();

  const plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const v = new THREE.Vector3();
  let fete = 0;
  let sorti = false;
  let geste = 'attente';
  /** Un pas vers cette case ; vrai si l'on a avancé d'une simple case, et qu'on peut continuer. */
  const avancer = (x: number, y: number, pose: boolean): boolean => {
    const r = jeu.aller(x, y);
    if (!r) return false;
    if (r === 'mur') {
      if (pose) bruitage.son('mur', 0.6);
      return false;
    }
    r.chemin.forEach((c, i) => chemin.push({ c, glisse: r.glisse && i > 0 }));
    for (const m of aides) m.visible = false;
    if (r.quoi === 'sortie') {
      sorti = true;
      for (const m of ouvertes) m.visible = false;
      partie.message(T.glaces.sortie);
      return false;
    }
    montrerOuvertes();
    return !r.glisse && !r.bouton;
  };
  /** Il arrive sur une case : la clé, le bouton. */
  const arriver = (c: Case): void => {
    jeu.plan.cles.forEach((k, i) => {
      if (k.x !== c.x || k.y !== c.y || !cles[i]!.visible) return;
      cles[i]!.visible = false;
      vues.cles++;
      bruitage.son('etoile', 0.8, 1 + vues.cles * 0.12);
      s.eclats.jaillir(cles[i]!.position, [0xffd447, 0xffffff], 18, 4, 0.24);
      if (vues.cles === jeu.plan.cles.length) {
        bruitage.son('porte', 0.7);
        s.eclats.jaillir(v.copy(cage.position).setY(1), [0xffd98a, 0xffffff], 16, 3.4, 0.22);
      }
    });
    if (jeu.plan.boutons.some((b) => b.x === c.x && b.y === c.y)) {
      vues.bouton = vues.bouton ? 0 : 1;
      bruitage.son('porte', 0.6);
    }
  };
  return {
    cadrer,
    doigt(appui, rayon, pose) {
      if (!appui || sorti || !rayon.ray.intersectPlane(plan, v)) return;
      // Le doigt glissé trace le chemin ; on n'accumule pas trop de pas d'avance.
      if (!pose && chemin.length > 2) return;
      const x = Math.floor(v.x / CASE + jeu.plan.colonnes / 2);
      const y = Math.floor(v.z / CASE + jeu.plan.lignes / 2);
      // Toucher une case plus loin, tout droit : il y va d'un trait.
      for (let i = 0; i < 9 && avancer(x, y, pose && i === 0); i++);
    },
    animer(dt, t) {
      if (!sorti) {
        const aide = jeu.maj(dt);
        if (aide?.length) {
          partie.message(T.glaces.aide);
          bruitage.son('indice', 0.6);
          aides.forEach((m, i) => {
            const c = aide[i];
            m.visible = c !== undefined;
            if (c) m.position.copy(centre(c)).setY(0.1);
          });
        }
      }
      matAide.opacity = 0.65 + Math.sin(t * 5) * 0.25;
      const but = chemin[0];
      if (moi && but) {
        v.copy(centre(but.c)).sub(moi.o.position).setY(0);
        const d = v.length();
        const ecart = Math.atan2(v.x, v.z) - moi.o.rotation.y;
        moi.o.rotation.y += Math.atan2(Math.sin(ecart), Math.cos(ecart)) * Math.min(1, dt * 16);
        const pas = (but.glisse ? GLISSE : PAS) * dt * (1 + (chemin.length - 1) * 0.25);
        if (d <= pas) {
          moi.o.position.x = v.x + moi.o.position.x;
          moi.o.position.z = v.z + moi.o.position.z;
          arriver(but.c);
          chemin.shift();
          if (!but.glisse) bruitage.son('pas', 0.4);
        } else moi.o.position.addScaledVector(v, pas / d);
      }
      // Sur la glace, il glisse sans bouger les pieds, un peu penché.
      const glisse = chemin[0]?.glisse ?? false;
      const voulu = chemin.length && !glisse ? 'marche' : 'attente';
      if (voulu !== geste) {
        geste = voulu;
        moi?.gestes.boucle(voulu, 0.12, voulu === 'marche' ? 2.2 : 1);
      }
      if (moi) moi.o.rotation.x += ((glisse ? -0.2 : 0) - moi.o.rotation.x) * Math.min(1, dt * 10);
      for (const q of portes) {
        const cible = q.ouverte === vues.bouton ? -0.62 : 0.66;
        q.o.position.y += (cible - q.o.position.y) * Math.min(1, dt * 9);
      }
      // Le bouton a la couleur des portes qu'il va ouvrir.
      for (const b of boutons) b.material = matPortes[vues.bouton ? 0 : 1];
      if (cage.visible && vues.cles === jeu.plan.cles.length) {
        cage.position.y += dt * 3.2;
        cage.scale.multiplyScalar(Math.exp(-dt * 2.4));
        if (cage.position.y > 4) cage.visible = false;
      }
      if (sorti && !chemin.length) {
        if (etoile.visible) {
          etoile.visible = halo.visible = cage.visible = false;
          bruitage.finDeManche();
          s.eclats.jaillir(etoile.position, [0xffd447, 0xffb02e, 0xffffff, 0x9ad8ff], 30, 4.6, 0.3);
          moi?.gestes.unefois('joie');
          partie.compte();
          fete = 2;
        }
        fete -= dt;
        if (fete <= 0) {
          sorti = false;
          etoile.visible = halo.visible = true;
          jeu.suivant();
          construire();
        }
      }
      moi?.gestes.avancer(dt);
      cles.forEach((o, i) => {
        o.rotation.set(-0.45, Math.sin(t * 1.6 + i) * 0.7, 0);
        o.position.y = 0.95 + Math.sin(t * 2.6 + i) * 0.08;
      });
      etoile.rotation.set(-0.5, Math.sin(t * 1.7) * 0.7, 0);
      etoile.position.y = 0.95 + Math.sin(t * 2.4) * 0.08;
      halo.position.copy(etoile.position);
      verte.opacity = 0.42 + Math.sin(t * 4) * 0.14;
    },
  };
}
