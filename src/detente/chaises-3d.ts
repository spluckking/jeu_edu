// Les chaises volantes en 3D : l'enfant tourne au-dessus de la fête, assis dans sa nacelle ; appuyer
// le fait monter, et il éclate les ballons qui viennent vers lui. Les règles sont dans regles.ts.

import * as THREE from 'three';
import { bruitage } from '../son/bruitages.ts';
import { modele } from '../ville/modeles.ts';
import { VolDesChaises, type Ballon } from './regles.ts';
import { duModele, ombrer, perso, type Manege3D, type Scene3D } from './scene-manege.ts';

const COULEURS = [0xff5a6e, 0x3fb4f5, 0xffc93d, 0x6fcf4a, 0xb06be0, 0xff8a3c];
/** Le rayon du tour de l'enfant, celui des autres nacelles, et le bord de la couronne. */
const RAYON = 9;
const DEDANS = 6.4;
const BORD = 5.6;
const HAUT_COURONNE = 10.7;
const HABITANTS = ['epiciere', 'boulanger', 'postiere'];

export async function chaises3D(s: Scene3D, compte: () => void): Promise<Manege3D> {
  const { scene, camera } = s;
  const jeu = new VolDesChaises(Math.random, COULEURS.length);
  // Tout ce qui tourne : la couronne, les nacelles, l'enfant, ses ballons et la caméra. Le sol et la
  // fête restent en place.
  const tour = new THREE.Group();
  scene.add(tour);
  const g = await modele('chaises-jeu');
  const nomme = (n: string): THREE.Object3D | undefined => g?.scene.getObjectByName(n);
  if (g) {
    ombrer(g.scene);
    const [base, couronne] = [nomme('base'), nomme('couronne')];
    if (base) scene.add(duModele(base));
    if (couronne) tour.add(duModele(couronne));
  }
  const chaine = new THREE.CylinderGeometry(0.022, 0.022, 1, 5);
  const fer = new THREE.MeshStandardMaterial({ color: 0xc9ced8, roughness: 0.35, metalness: 0.5 });
  const haut = new THREE.Vector3(0, 1, 0);
  const [a, b, ab] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  /** Une nacelle et ses deux chaînes, à cet angle du tour, tournée vers l'avant (-z quand l'angle est 0). */
  const nacelle = (angle: number): { bras: THREE.Group; siege: THREE.Group; placer(rayon: number, y: number, roulis: number): void } => {
    const bras = new THREE.Group();
    bras.rotation.y = angle;
    const siege = new THREE.Group();
    const n = nomme('nacelle')?.clone();
    if (n) {
      n.position.set(0, 0, 0);
      n.rotation.y = Math.PI / 2;
      siege.add(duModele(n));
    }
    bras.add(siege);
    const chaines = [-1, 1].map(() => {
      const c = new THREE.Mesh(chaine, fer);
      c.castShadow = true;
      bras.add(c);
      return c;
    });
    tour.add(bras);
    return {
      bras,
      siege,
      placer(rayon, y, roulis) {
        siege.position.set(rayon, y, 0);
        // Il penche comme ses chaînes : le siège part vers l'extérieur.
        siege.rotation.z = Math.atan2(rayon - BORD, HAUT_COURONNE - y) * 0.7;
        siege.rotation.x = roulis;
        siege.updateMatrix();
        chaines.forEach((c, i) => {
          const cote = i ? 1 : -1;
          a.set(cote * 0.44, 1.36, 0).applyMatrix4(siege.matrix);
          b.set(BORD + cote * 0.3, HAUT_COURONNE, 0);
          ab.copy(b).sub(a);
          c.scale.y = ab.length();
          c.position.copy(a).addScaledVector(ab, 0.5);
          c.quaternion.setFromUnitVectors(haut, ab.normalize());
        });
      },
    };
  };

  const mienne = nacelle(0);
  const moi = await perso(s.plateau.heros(), 1.75, ['assis', 'joie']);
  const asseoir = (p: NonNullable<typeof moi>, dans: THREE.Group): void => {
    p.gestes.boucle('assis', 0);
    p.gestes.avancer(0.01);
    p.o.position.set(0, 0.16 - p.bassin(), -0.02);
    p.o.rotation.y = Math.PI;
    dans.add(duModele(p.o));
  };
  if (moi) asseoir(moi, mienne.siege);
  // Les autres nacelles, sur un cercle plus petit : elles ne gênent ni la vue, ni les ballons.
  const autres = await Promise.all(
    [0, 1, 2, 3, 4, 5].map(async (i) => {
      const n = nacelle(((i + 0.5) / 6) * Math.PI * 2);
      const qui = i % 2 ? null : await perso(modele(HABITANTS[i / 2]!), 1.85, ['assis']);
      if (qui) {
        asseoir(qui, n.siege);
        qui.gestes.avancer(i * 0.4);
      }
      return { n, qui, i };
    }),
  );

  // Les ballons : une petite réserve, réutilisée.
  const forme = new THREE.SphereGeometry(0.62, 20, 14);
  const sommets = forme.getAttribute('position');
  for (let i = 0; i < sommets.count; i++) if (sommets.getY(i) < 0) sommets.setXYZ(i, sommets.getX(i) * (1 + sommets.getY(i) * 0.35), sommets.getY(i) * 1.25, sommets.getZ(i) * (1 + sommets.getY(i) * 0.35));
  forme.computeVertexNormals();
  const noeud = new THREE.ConeGeometry(0.09, 0.14, 8).translate(0, -0.82, 0);
  const ficelle = new THREE.CylinderGeometry(0.012, 0.012, 1.1, 4).translate(0, -1.42, 0);
  const blanche = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const matieres = COULEURS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.18, envMapIntensity: 2.2, emissive: c, emissiveIntensity: 0.12 }));
  const reserve = Array.from({ length: 34 }, () => {
    const o = new THREE.Group();
    const corps = new THREE.Mesh(forme, matieres[0]);
    const bout = new THREE.Mesh(noeud, matieres[0]);
    corps.castShadow = true;
    o.add(corps, bout, new THREE.Mesh(ficelle, blanche));
    o.visible = false;
    tour.add(o);
    return { o, corps, bout };
  });
  const placer = (o: THREE.Object3D, bal: Ballon, t: number): void => {
    const angle = bal.loin / RAYON;
    o.position.set(Math.cos(angle) * RAYON, VolDesChaises.hauteur(bal, t), -Math.sin(angle) * RAYON);
  };

  let appui = false;
  let suivi = jeu.y;
  const v = new THREE.Vector3();
  const cadrer = (): void => {
    camera.aspect = innerWidth / innerHeight;
    camera.clearViewOffset();
    camera.fov = innerHeight > innerWidth ? 58 : 44;
    camera.updateProjectionMatrix();
  };
  tour.add(camera);
  return {
    cadrer,
    doigt(oui) {
      appui = oui;
    },
    animer(dt, t) {
      const eclates = jeu.maj(dt, appui, t);
      tour.rotation.y += (VolDesChaises.ALLURE / RAYON) * 0.8 * dt;
      tour.updateMatrixWorld();
      for (const e of eclates) {
        if (!bruitage.son('ballon', 0.8)) bruitage.reussite();
        const angle = e.loin / RAYON;
        v.set(Math.cos(angle) * RAYON, VolDesChaises.hauteur(e, t), -Math.sin(angle) * RAYON).applyMatrix4(tour.matrixWorld);
        s.eclats.jaillir(v, [COULEURS[e.couleur]!, 0xffffff], 16, 4.2, 0.26);
        compte();
      }
      reserve.forEach((r, i) => {
        const bal = jeu.ballons[i];
        r.o.visible = bal !== undefined;
        if (!bal) return;
        r.corps.material = r.bout.material = matieres[bal.couleur]!;
        placer(r.o, bal, t);
        r.o.rotation.z = Math.sin(t * 1.7 + bal.phase) * 0.09;
      });
      mienne.placer(RAYON, jeu.y + Math.sin(t * 3) * 0.06, jeu.vy * 0.035);
      moi?.gestes.avancer(dt);
      for (const { n, qui, i } of autres) {
        n.placer(DEDANS + Math.sin(t * 0.7 + i) * 0.1, 4.2 + Math.sin(t * 0.9 + i * 1.3) * 0.7, Math.sin(t * 1.1 + i) * 0.05);
        qui?.gestes.avancer(dt);
      }
      // La caméra le suit par derrière, un peu à l'extérieur : on voit venir les ballons.
      suivi += (jeu.y - suivi) * Math.min(1, dt * 4);
      const debout = camera.aspect < 1;
      const derriere = debout ? -0.62 : -0.56;
      const r = RAYON + (debout ? 4.8 : 5.2);
      camera.position.set(Math.cos(derriere) * r, suivi * 0.86 + 2.5, -Math.sin(derriere) * r);
      a.set(Math.cos(0.42) * RAYON, suivi * 0.72 + 1.75, -Math.sin(0.42) * RAYON);
      camera.lookAt(tour.localToWorld(a));
    },
  };
}
