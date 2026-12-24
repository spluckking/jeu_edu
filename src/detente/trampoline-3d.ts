// Le trampoline en 3D : l'enfant saute de plus en plus haut au-dessus de la fête ; au-delà d'une
// certaine hauteur, il fait la galipette. Les règles sont dans regles.ts.

import * as THREE from 'three';
import { bruitage } from '../son/bruitages.ts';
import { modele } from '../ville/modeles.ts';
import { HAUTEUR_MAX, Rebond } from './regles.ts';
import { duModele, formeEtoile, lueur, matiereEtoile, ombrer, perso, type Manege3D, type Scene3D } from './scene-manege.ts';

/** Un cran de hauteur, en mètres, et la hauteur de la toile. */
const CRAN = 1.12;
const TOILE = 0.99;
const TAILLE = 1.75;

export async function trampoline3D(s: Scene3D, message: (t: string) => void, compte: () => void): Promise<Manege3D> {
  const { scene, camera } = s;
  const jeu = new Rebond();
  const creux = { value: 0 };
  let lumiere: THREE.MeshStandardMaterial | null = null;
  const g = await modele('trampoline-jeu');
  if (g) {
    g.scene.rotation.y = -Math.PI / 2;
    ombrer(g.scene);
    scene.add(duModele(g.scene));
    g.scene.getObjectByName('toile')?.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = (o.material as THREE.MeshStandardMaterial).clone();
      m.userData.propre = true;
      m.emissive.set(0x58e04a);
      m.emissiveIntensity = 0;
      // La toile s'enfonce au milieu, pas sur les bords.
      const taille = o.getWorldScale(new THREE.Vector3()).x;
      m.onBeforeCompile = (x) => {
        x.uniforms.uCreux = creux;
        x.vertexShader = x.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uCreux;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float r = length(transformed.xz) * ${taille.toFixed(5)} / 1.9; transformed.y -= uCreux * max(0.0, 1.0 - r * r) / ${taille.toFixed(5)}; }`);
      };
      m.customProgramCacheKey = () => `toile-${taille.toFixed(5)}`;
      o.material = m;
      lumiere = m;
    });
  }
  const moi = await perso(s.plateau.heros(), TAILLE, ['envol', 'boule', 'joie']);
  // Il tourne autour de son ventre, pas de ses pieds.
  const pivot = new THREE.Group();
  if (moi) {
    moi.o.position.y = -TAILLE * 0.5;
    pivot.add(duModele(moi.o));
    moi.gestes.boucle('attente', 0);
  }
  scene.add(pivot);

  // Les étoiles de la hauteur : allumées jusqu'au plus haut saut.
  const forme = formeEtoile(0.3);
  const allumee = matiereEtoile();
  const eteinte = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.6 });
  const echelle = Array.from({ length: HAUTEUR_MAX }, (_, i) => {
    const m = new THREE.Mesh(forme, eteinte);
    m.position.set(2.35, TOILE + TAILLE * 0.6 + (i + 1) * CRAN, 0);
    scene.add(m);
    return m;
  });
  const halo = lueur(0xffd65a, 2.4);
  halo.visible = false;
  scene.add(halo);
  // Des nuages à la hauteur où il monte.
  const nuage = new THREE.SphereGeometry(1, 14, 10);
  const coton = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xdfeeff, emissiveIntensity: 0.35 });
  const nuages = [[-9, 9.5, -16, 1.5], [8, 12, -20, 1.9], [-3, 14, -24, 1.6], [13, 8, -22, 1.4]].map(([x, y, z, k]) => {
    const o = new THREE.Group();
    for (const [dx, dy, r] of [[-1.3, -0.1, 0.8], [0, 0.15, 1.15], [1.3, 0, 0.85], [0.5, -0.25, 1]] as const) {
      const b = new THREE.Mesh(nuage, coton);
      b.position.set(dx, dy, 0);
      b.scale.set(r, r * 0.75, r * 0.8);
      o.add(b);
    }
    o.position.set(x!, y!, z!);
    o.scale.setScalar(k!);
    scene.add(o);
    return o;
  });

  let geste = 'attente';
  const mettre = (nom: string, fondu: number): void => {
    if (nom === geste) return;
    geste = nom;
    moi?.gestes.boucle(nom, fondu);
  };
  let regard = 2;
  let tour = 0;
  let recul = 11;
  const v = new THREE.Vector3();
  const cadrer = (): void => {
    camera.aspect = innerWidth / innerHeight;
    camera.clearViewOffset();
    camera.fov = 42;
    // Assez loin pour voir tout le trampoline et l'échelle des étoiles.
    recul = Math.max(9.5, 3.1 / (Math.tan((42 * Math.PI) / 360) * camera.aspect));
    camera.updateProjectionMatrix();
  };
  return {
    cadrer,
    doigt(_, __, pose) {
      if (!pose) return;
      const r = jeu.toucher();
      if (!r) return;
      if (r === 'rate') {
        bruitage.son('boing-rate', 0.6);
        return;
      }
      bruitage.son('boing', 0.8);
      s.eclats.jaillir(v.set(0, TOILE + 0.2, 0), [0x9ff08a, 0xffffff, 0xffd447], 12, 4.2, 0.24);
      compte();
      if (r === 'record') {
        const e = echelle[jeu.record - 1]!;
        s.eclats.jaillir(e.position, [0xffd447, 0xfff2b0], 12, 2.6, 0.2);
        message(jeu.hauteur === HAUTEUR_MAX ? 'Tout là-haut, bravo !' : `Plus haut ! Hauteur ${jeu.hauteur}`);
      }
    },
    animer(dt, t) {
      if (jeu.maj(dt)) tour = jeu.hauteur >= 5 ? 1 : 0;
      const haut = jeu.altitude();
      const contact = Math.max(0, 1 - Math.sin(jeu.phase * Math.PI) * 4);
      creux.value = contact * (0.16 + jeu.elan * 0.03);
      if (lumiere) lumiere.emissiveIntensity += ((jeu.pres() ? 0.55 : 0) - lumiere.emissiveIntensity) * Math.min(1, dt * 18);
      const y = TOILE - creux.value + haut * CRAN;
      // Étiré quand il file, tassé sur la toile.
      const tasse = contact * 0.16;
      const file = Math.abs(Math.cos(jeu.phase * Math.PI)) * (1 - contact) * 0.05;
      pivot.scale.set(1 + tasse * 0.6, 1 - tasse + file, 1 + tasse * 0.6);
      pivot.position.set(0, y + TAILLE * 0.5 * pivot.scale.y, 0);
      // La galipette, bien en haut du saut.
      const k = tour ? THREE.MathUtils.smootherstep(jeu.phase, 0.2, 0.8) : 0;
      pivot.rotation.x = k * Math.PI * 2;
      pivot.rotation.y = Math.sin(t * 0.6) * 0.25;
      if (contact > 0.3) mettre('attente', 0.1);
      else if (tour && jeu.phase > 0.2 && jeu.phase < 0.72) mettre('boule', 0.14);
      else mettre('envol', 0.16);
      moi?.gestes.avancer(dt);
      echelle.forEach((e, i) => {
        const oui = i < jeu.record;
        e.material = oui ? allumee : eteinte;
        e.rotation.y = oui ? t * 1.4 + i * 0.4 : 0;
        e.scale.setScalar(oui ? 1.15 : 0.85);
      });
      halo.visible = true;
      halo.position.copy(echelle[jeu.record - 1]!.position);
      nuages.forEach((n, i) => (n.position.x += dt * (0.25 + i * 0.06) * (n.position.x > 22 ? -180 : 1)));
      // La caméra monte avec lui, en gardant la toile en vue tant qu'il est bas.
      const voulu = Math.max(2.3, 1.2 + haut * CRAN * 0.8);
      regard += (voulu - regard) * Math.min(1, dt * 5);
      camera.position.set(0.6, regard + 1.5, recul);
      camera.lookAt(0, regard + 0.05, 0);
    },
  };
}
