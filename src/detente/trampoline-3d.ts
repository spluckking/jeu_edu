// Le trampoline en 3D : l'enfant saute de plus en plus haut au-dessus de la fête ; assez haut, il fait
// des figures en glissant le doigt comme les flèches. Les règles sont dans regles-trampoline.ts.

import * as THREE from 'three';
import T from '../../content/ville/maneges.json';
import { bruitage } from '../son/bruitages.ts';
import { modele } from '../ville/modeles.ts';
import { HAUTEUR_MAX, Rebond, type Sens } from './regles-trampoline.ts';
import { duModele, formeEtoile, lueur, matiereEtoile, montee, ombrer, perso, type Manege3D, type Partie, type Scene3D } from './scene-manege.ts';

/** Un cran de hauteur, en mètres, et la hauteur de la toile. */
const CRAN = 1.12;
const TOILE = 0.99;
const TAILLE = 1.75;
/** Glisser d'au moins cette part de la hauteur de l'écran. */
const GLISSE = 0.055;

const TOURS: Record<Sens, number> = { haut: 0, droite: -Math.PI / 2, bas: Math.PI, gauche: Math.PI / 2 };
const TEINTES: Record<Sens, string> = { haut: '#3fa9f5', droite: '#ff8a3c', bas: '#9b6be0', gauche: '#35b86b' };
/** Une carte ronde avec une grosse flèche. etat : à faire, déjà faite. */
function carteFleche(sens: Sens, faite: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d')!;
  g.translate(80, 80);
  g.fillStyle = '#fff8ea';
  g.beginPath();
  g.arc(0, 0, 76, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = faite ? '#ffc62e' : TEINTES[sens];
  g.beginPath();
  g.arc(0, 0, 65, 0, Math.PI * 2);
  g.fill();
  g.rotate(-TOURS[sens]);
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (const [x, y] of [[0, -46], [42, 0], [16, 0], [16, 42], [-16, 42], [-16, 0], [-42, 0]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export async function trampoline3D(s: Scene3D, partie: Partie): Promise<Manege3D> {
  const { scene, camera } = s;
  const jeu = new Rebond(Math.random, partie.niveau);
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

  // Les flèches, toujours à la même place sous la carte de texte : on les lit d'un coup d'œil.
  const cartes = new Map<string, THREE.SpriteMaterial>();
  for (const sens of Object.keys(TOURS) as Sens[]) for (const faite of [false, true]) cartes.set(`${sens}${faite}`, new THREE.SpriteMaterial({ map: carteFleche(sens, faite), depthTest: false, depthWrite: false, fog: false }));
  const fleches = Array.from({ length: 4 }, () => {
    const o = new THREE.Sprite(cartes.get('hautfalse'));
    o.renderOrder = 10;
    o.visible = false;
    camera.add(o);
    return o;
  });
  let placeFleches = 0;

  let geste = 'attente';
  const mettre = (nom: string, fondu: number): void => {
    if (nom === geste) return;
    geste = nom;
    moi?.gestes.boucle(nom, fondu);
  };
  let regard = 2;
  // La galipette (x) et la vrille (y) : où il en est, et où il doit arriver.
  const fait = new THREE.Vector2();
  const voulus = new THREE.Vector2();
  const FIGURES: Record<Sens, [number, number]> = { haut: [-1, 0], bas: [1, 0], droite: [0, 1], gauche: [0, -1] };
  /** D'où le doigt est parti ; null quand sa glissade a déjà compté. */
  let depart: THREE.Vector2 | null = null;
  const glisser = (sens: Sens): void => {
    const r = jeu.glisser(sens);
    if (!r) return;
    if (r === 'autre') {
      secoue = 1;
      bruitage.son('boing-rate', 0.35);
      return;
    }
    voulus.x += FIGURES[sens][0] * Math.PI * 2;
    voulus.y += FIGURES[sens][1] * Math.PI * 2;
    bruitage.son('etoile', 0.6, montee(jeu.faites));
    s.eclats.jaillir(pivot.position, [0xffffff, 0xffd447], 8, 3, 0.2);
    if (r !== 'finie') return;
    bruitage.reussite();
    s.eclats.jaillir(pivot.position, [0xffd447, 0xff7a8a, 0x7fd3ff, 0x9be36a], 26, 5.5, 0.3);
    partie.message(jeu.suite > 1 ? T.trampoline.suite.replace('{n}', String(jeu.suite)) : T.trampoline.figure);
  };
  let secoue = 0;
  let recul = 11;
  const v = new THREE.Vector3();
  const cadrer = (): void => {
    camera.aspect = innerWidth / innerHeight;
    camera.clearViewOffset();
    camera.fov = 42;
    // Assez loin pour voir tout le trampoline et l'échelle des étoiles.
    recul = Math.max(9.5, 3.1 / (Math.tan((42 * Math.PI) / 360) * camera.aspect));
    camera.updateProjectionMatrix();
    const demi = Math.tan((camera.fov * Math.PI) / 360) * 5;
    placeFleches = demi * (1 - 2 * s.marges().haut) - 0.42;
  };
  return {
    cadrer,
    doigt(appui, _, pose, ou) {
      if (!appui) depart = null;
      else if (pose) depart = ou.clone();
      else if (depart) {
        const [dx, dy] = [ou.x - depart.x, ou.y - depart.y];
        if (Math.max(Math.abs(dx), Math.abs(dy)) > GLISSE) {
          depart = null;
          glisser(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy > 0 ? 'haut' : 'bas');
        }
      }
      if (!pose) return;
      const r = jeu.toucher();
      if (!r) return;
      if (r === 'rate') {
        bruitage.son('boing-rate', 0.6);
        return;
      }
      bruitage.son('boing', 0.8);
      s.eclats.jaillir(v.set(0, TOILE + 0.2, 0), [0x9ff08a, 0xffffff, 0xffd447], 12, 4.2, 0.24);
      partie.compte();
      if (r === 'record') {
        const e = echelle[jeu.record - 1]!;
        s.eclats.jaillir(e.position, [0xffd447, 0xfff2b0], 12, 2.6, 0.2);
        partie.message(jeu.hauteur === HAUTEUR_MAX ? 'Tout là-haut, bravo !' : `Plus haut ! Hauteur ${jeu.hauteur}`);
      }
    },
    animer(dt, t) {
      if (jeu.maj(dt)) {
        // De retour sur la toile, il est droit : un tour entier ne se voit pas.
        fait.set(0, 0);
        voulus.set(0, 0);
        if (jeu.fleches.length) partie.nouveau(T.trampoline.fleches);
      }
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
      // Les figures tournent vite, et sont toujours finies avant la toile.
      const presse = jeu.phase > 0.8 ? 16 : 8;
      fait.lerp(voulus, Math.min(1, dt * presse));
      pivot.rotation.set(fait.x, fait.y + Math.sin(t * 0.6) * 0.25, 0);
      if (contact > 0.3) mettre('attente', 0.1);
      else if (Math.abs(voulus.x - fait.x) > 0.9) mettre('boule', 0.1);
      else mettre('envol', 0.16);
      moi?.gestes.avancer(dt);
      echelle.forEach((e, i) => {
        const oui = i < jeu.record;
        e.material = oui ? allumee : eteinte;
        e.rotation.y = oui ? Math.sin(t * 2 + i * 0.5) * 0.5 : 0;
        e.scale.setScalar(oui ? 1.15 : 0.85);
      });
      halo.visible = true;
      halo.position.copy(echelle[jeu.record - 1]!.position);
      nuages.forEach((n, i) => (n.position.x += dt * (0.25 + i * 0.06) * (n.position.x > 22 ? -180 : 1)));
      secoue = Math.max(0, secoue - dt * 3);
      fleches.forEach((o, i) => {
        const sens = jeu.fleches[i];
        o.visible = sens !== undefined;
        if (!sens) return;
        const faite = i < jeu.faites;
        const enCours = i === jeu.faites;
        o.material = cartes.get(`${sens}${faite}`)!;
        o.scale.setScalar(faite ? 0.5 : enCours ? 0.74 + Math.sin(t * 9) * 0.03 : 0.52);
        o.position.set((i - (jeu.fleches.length - 1) / 2) * 0.76 + (enCours ? Math.sin(t * 60) * secoue * 0.06 : 0), placeFleches, -5);
      });
      // La caméra monte avec lui, en gardant la toile en vue tant qu'il est bas.
      const voulu = Math.max(2.3, 1.2 + haut * CRAN * 0.94);
      regard += (voulu - regard) * Math.min(1, dt * 5);
      camera.position.set(0.6, regard + 1.5, recul);
      camera.lookAt(0, regard + 0.05, 0);
    },
  };
}
