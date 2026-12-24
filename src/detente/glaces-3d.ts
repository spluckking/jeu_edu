// Le palais des glaces en 3D : des panneaux de verre entre des poteaux, l'enfant qui marche de case
// en case, l'étoile au bout. Les règles (et le labyrinthe) sont dans regles.ts.

import * as THREE from 'three';
import { bruitage } from '../son/bruitages.ts';
import { modele } from '../ville/modeles.ts';
import { Palais } from './regles.ts';
import { duModele, enSerie, formeEtoile, lueur, matiereEtoile, perso, toutCadrer, type Manege3D, type Scene3D } from './scene-manege.ts';

const CASE = 2;
/** À quelle allure il marche (m/s). */
const PAS = 5.2;

export async function glaces3D(s: Scene3D, message: (t: string) => void, compte: () => void): Promise<Manege3D> {
  const { scene, camera } = s;
  const jeu = new Palais(Math.random);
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
  const etoile = new THREE.Mesh(formeEtoile(0.55), matiereEtoile());
  etoile.castShadow = true;
  const halo = lueur(0xffd65a, 2.8);
  scene.add(etoile, halo);
  // Les cases où l'on peut aller s'éclairent.
  const verte = new THREE.MeshBasicMaterial({ color: 0x6fe05a, transparent: true, opacity: 0.5, depthWrite: false });
  const carre = new THREE.PlaneGeometry(CASE * 0.78, CASE * 0.78).rotateX(-Math.PI / 2);
  const ouvertes = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(carre, verte);
    scene.add(m);
    return m;
  });
  // Un reflet passe sur le sol de glace.
  const matSol = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.1 });

  const centre = (x: number, y: number): THREE.Vector3 => new THREE.Vector3((x + 0.5 - jeu.colonnes / 2) * CASE, 0.06, (y + 0.5 - jeu.lignes / 2) * CASE);
  let palais: THREE.Group | null = null;
  const defaire = (): void => {
    palais?.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    palais?.removeFromParent();
  };
  const chemin: THREE.Vector3[] = [];
  const montrerOuvertes = (): void => {
    const l = jeu.ouvertes();
    ouvertes.forEach((m, i) => {
      const c = l[i];
      m.visible = c !== undefined;
      if (c) m.position.copy(centre(c.x, c.y)).setY(0.085);
    });
  };
  const cadrer = (): void => {
    const [l, p] = [(jeu.colonnes * CASE) / 2 + 0.3, (jeu.lignes * CASE) / 2 + 0.3];
    const coins = [-l, l].flatMap((x) => [-p, p].flatMap((z) => [0, 1.6].map((y) => new THREE.Vector3(x, y, z))));
    toutCadrer(camera, coins, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.3, 1), s.marges());
  };
  const construire = (): void => {
    defaire();
    palais = new THREE.Group();
    const { colonnes, lignes, murs } = jeu;
    const [l, p] = [colonnes * CASE, lignes * CASE];
    // Le damier de glace, d'un seul morceau.
    const sol = new THREE.PlaneGeometry(l, p, colonnes, lignes).toNonIndexed().rotateX(-Math.PI / 2);
    const couleurs: number[] = [];
    for (let i = 0; i < colonnes * lignes; i++) {
      const c = new THREE.Color((i % colonnes) + Math.floor(i / colonnes) & 1 ? 0xe3f5ff : 0xa9d9f8);
      for (let k = 0; k < 6; k++) couleurs.push(c.r, c.g, c.b);
    }
    sol.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
    const dalle = new THREE.Mesh(sol, matSol);
    dalle.position.y = 0.06;
    dalle.receiveShadow = true;
    palais.add(dalle);
    // Chaque mur une seule fois : celui du haut et celui de gauche de chaque case, plus les bords.
    const places: THREE.Matrix4[] = [];
    const poteaux = new Map<string, THREE.Matrix4>();
    const poteau = (x: number, z: number): void => {
      poteaux.set(`${x},${z}`, new THREE.Matrix4().makeTranslation(x * CASE - l / 2, 0.04, z * CASE - p / 2));
    };
    for (let y = 0; y < lignes; y++)
      for (let x = 0; x < colonnes; x++) {
        const [haut, droite, bas, gauche] = murs[y]![x]!;
        const c = centre(x, y);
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
    const [panneau, pied, verre] = [nomme('panneau'), nomme('poteau'), nomme('verre')];
    if (panneau) palais.add(enSerie(panneau, places));
    if (pied) palais.add(enSerie(pied, [...poteaux.values()]));
    if (verre) {
      const v = enSerie(verre, places);
      v.traverse((o) => (o.castShadow = false));
      palais.add(v);
    }
    scene.add(palais);
    etoile.position.copy(centre(colonnes - 1, lignes - 1)).setY(1);
    chemin.length = 0;
    moi?.o.position.copy(centre(0, 0));
    if (moi) moi.o.rotation.y = 0.6;
    montrerOuvertes();
    cadrer();
  };
  construire();

  const plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const v = new THREE.Vector3();
  let fete = 0;
  let marche = false;
  return {
    cadrer,
    doigt(_, rayon, pose) {
      if (!pose || fete > 0 || !rayon.ray.intersectPlane(plan, v)) return;
      const x = Math.floor(v.x / CASE + jeu.colonnes / 2);
      const y = Math.floor(v.z / CASE + jeu.lignes / 2);
      const r = jeu.aller(x, y);
      if (!r) return;
      if (r === 'mur') {
        bruitage.son('mur', 0.6);
        return;
      }
      bruitage.son('pas', 0.5);
      chemin.push(centre(x, y));
      montrerOuvertes();
      if (r !== 'sortie') return;
      for (const m of ouvertes) m.visible = false;
      message('Bravo, tu as trouvé la sortie ! Un palais plus grand t’attend.');
      // Le temps d'arriver à l'étoile et de fêter ça, puis le palais suivant.
      fete = 2.4;
    },
    animer(dt, t) {
      const but = chemin[0];
      if (moi && but) {
        v.copy(but).sub(moi.o.position).setY(0);
        const d = v.length();
        const cap = Math.atan2(v.x, v.z);
        const ecart = cap - moi.o.rotation.y;
        moi.o.rotation.y += Math.atan2(Math.sin(ecart), Math.cos(ecart)) * Math.min(1, dt * 14);
        const pas = PAS * dt * (1 + (chemin.length - 1) * 0.6);
        if (d <= pas) {
          moi.o.position.x = but.x;
          moi.o.position.z = but.z;
          chemin.shift();
        } else moi.o.position.addScaledVector(v, pas / d);
      }
      const enMarche = chemin.length > 0;
      if (enMarche !== marche) {
        marche = enMarche;
        moi?.gestes.boucle(marche ? 'marche' : 'attente', 0.12, marche ? 2.1 : 1);
      }
      if (fete > 0) {
        const avant = fete;
        if (!enMarche) {
          if (etoile.visible) {
            etoile.visible = halo.visible = false;
            bruitage.finDeManche();
            s.eclats.jaillir(etoile.position, [0xffd447, 0xffb02e, 0xffffff, 0x9ad8ff], 30, 4.6, 0.3);
            moi?.gestes.unefois('joie');
            compte();
          }
          fete -= dt;
        }
        if (avant > 0 && fete <= 0) {
          fete = 0;
          etoile.visible = halo.visible = true;
          jeu.suivant();
          construire();
        }
      }
      moi?.gestes.avancer(dt);
      etoile.rotation.y = t * 1.7;
      etoile.position.y = 1 + Math.sin(t * 2.4) * 0.1;
      halo.position.copy(etoile.position);
      verte.opacity = 0.42 + Math.sin(t * 4) * 0.14;
    },
  };
}
