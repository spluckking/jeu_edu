// Le Golem Express en ville : le quai au bord de la rivière, à la fête foraine, avec son ponton, son
// enseigne, et le golem dans sa barque, qui fait signe quand on peut embarquer. Les règles sont dans
// quai.ts, les textes dans content/ville/quai.json, le jeu dans src/essais/golem-express-vue.ts
// (chargé seulement quand on embarque).

import * as THREE from 'three';
import G from '../../content/fete/golem-express.json';
import T from '../../content/ville/quai.json';
import { aujourdhui } from '../dictee/leitner.ts';
import { creerAtelier, modeleBarque, modeleGolem } from '../essais/golem-modeles.ts';
import { ecrire, lire, manchesRestantes } from '../essais/golem-sauvegarde.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import type { PointInteret } from './dictee-ville.ts';
import { carte, creer, icone } from './interface.ts';
import type { Lampes } from './lampes.ts';
import { modele } from './modeles.ts';
import { FETE } from './monde.ts';
import { etatDuQuai, surpriseAAnnoncer, type EtatDuQuai } from './quai.ts';

export interface ContexteQuai {
  points: PointInteret[];
  obstacles: Array<{ x: number; z: number; r: number }>;
  lampes: Lampes;
  occupe(oui: boolean): void;
  seanceFinie(): boolean;
  /** L'enfant se promène en ville, sans rien d'ouvert : on peut lui annoncer la surprise. */
  libre(): boolean;
  /** Pendant la course, la ville laisse le Golem Express choisir ses sons. */
  enCourse(oui: boolean): void;
  poser(o: THREE.Object3D, axe: 'x' | 'y', voulu: number, x: number, z: number, cap: number): void;
  ombres(o: THREE.Object3D): void;
}

export interface Quai {
  /** heros : où est l'enfant (le golem lui fait signe quand il approche). */
  animer(t: number, heros: { x: number; z: number }): void;
  /** Peut-on embarquer maintenant ? (le « ! » sur la carte et au-dessus du quai) */
  ouvert(): boolean;
}

/** Le golem et sa barque sont faits pour la course : en ville, ils sont un peu plus grands. */
const TAILLE = 1.45;
/** Le niveau de la barque dans l'eau. */
const FLOTTE = -0.14;

const etatDuJour = (seanceFinie: boolean): EtatDuQuai => {
  const s = lire();
  return etatDuQuai(s.ouvertLe, seanceFinie, manchesRestantes(s, aujourdhui()));
};

/** Du milieu de l'enseigne à chacun de ses poteaux. */
const ECART_POTEAUX = 1.72;
/** L'enseigne : deux poteaux et une planche peinte, avec le nom du jeu des deux côtés. */
function enseigne(): THREE.Group {
  const g = new THREE.Group();
  const bois = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.85 });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.5, 10).translate(s * ECART_POTEAUX, 1.75, 0), bois);
    g.add(p);
  }
  const toile = document.createElement('canvas');
  toile.width = 768;
  toile.height = 224;
  const c = toile.getContext('2d')!;
  const fond = c.createLinearGradient(0, 0, 0, 224);
  fond.addColorStop(0, '#2f9a8c');
  fond.addColorStop(1, '#1f7468');
  c.fillStyle = fond;
  c.fillRect(0, 0, 768, 224);
  c.strokeStyle = '#ffd36b';
  c.lineWidth = 14;
  c.strokeRect(14, 14, 740, 196);
  c.fillStyle = '#fff8ea';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '700 84px Andika, system-ui, sans-serif';
  c.fillText(G.titre, 384, 118, 690);
  const peinte = new THREE.CanvasTexture(toile);
  peinte.colorSpace = THREE.SRGBColorSpace;
  peinte.anisotropy = 4;
  const face = new THREE.MeshStandardMaterial({ map: peinte, roughness: 0.75 });
  const planche = new THREE.Mesh(new THREE.BoxGeometry(3.7, 1.08, 0.14), [bois, bois, bois, bois, face, face]);
  // Devant les poteaux : ils ne cachent pas le nom.
  planche.position.set(0, 2.85, 0.17);
  g.add(planche);
  return g;
}

/** Les résultats et les réglages, depuis l'espace parent. */
export async function resultatsDuGolem(): Promise<void> {
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  await (await import('../essais/golem-express-vue.ts')).voirResultats(f);
  f.remove();
}

export async function installerQuai(ville: THREE.Object3D, c: ContexteQuai): Promise<Quai> {
  const Q = FETE.quai;
  const racine = new THREE.Group();
  ville.add(racine);
  const [ponton, coque] = await Promise.all([modele('ponton'), modele('barque')]);
  if (ponton) {
    c.poser(ponton.scene, 'x', 3.4, Q.ponton.x, Q.ponton.z, Q.ponton.cap);
    racine.add(ponton.scene);
  }
  // L'enseigne attend que la police soit là : sinon, son texte serait peint avec une autre.
  await document.fonts?.load('700 84px Andika', G.titre).catch(() => undefined);
  const panneau = enseigne();
  panneau.position.set(Q.enseigne.x, 0, Q.enseigne.z);
  panneau.rotation.y = Q.enseigne.cap;
  racine.add(panneau);

  const a = creerAtelier();
  const golem = modeleGolem(a, { lumiere: new THREE.Color(0x7ce9ff) });
  const bateau = modeleBarque(a, coque?.scene ?? null);
  golem.objet.position.set(0, 0.42, 0.1);
  const flotteur = new THREE.Group();
  flotteur.add(bateau.objet, golem.objet);
  flotteur.scale.setScalar(TAILLE);
  flotteur.position.set(Q.barque.x, FLOTTE, Q.barque.z);
  flotteur.rotation.order = 'YXZ';
  flotteur.rotation.y = Q.barque.cap;
  racine.add(flotteur);
  c.ombres(racine);

  let etat = etatDuJour(c.seanceFinie());
  let arrivee = false;
  /** La barque est au quai : on la voit, on s'y cogne, et sa lanterne brille le soir. */
  const arriver = (): void => {
    if (arrivee) return;
    arrivee = true;
    racine.visible = true;
    c.obstacles.push({ x: Q.ponton.x + 0.2, z: Q.ponton.z, r: 1.1 });
    for (const s of [-1, 1]) c.obstacles.push({ x: Q.enseigne.x + Math.cos(Q.enseigne.cap) * ECART_POTEAUX * s, z: Q.enseigne.z - Math.sin(Q.enseigne.cap) * ECART_POTEAUX * s, r: 0.25 });
    c.lampes.ajouter({ x: Q.embarquer.x - 0.6, y: 3.6, z: Q.embarquer.z - 3.4, sol: 3.4 });
  };
  racine.visible = false;
  if (lire().ouvertLe) arriver();

  /** La première fois : l'annonce, à la fin de la séance du jour, dès que l'enfant est libre. */
  async function annoncer(): Promise<void> {
    ecrire({ ...lire(), ouvertLe: aujourdhui() });
    arriver();
    c.occupe(true);
    const f = creer('div', 'exercice-fond');
    document.body.append(f);
    bruitage.finDeManche();
    confettis(90);
    const image = icone('golem-express', '');
    image.className = 'image-surprise';
    await carte(f, T.surprise, T.arrivee, [T.allerVoir], [image]);
    f.remove();
    c.occupe(false);
  }

  async function embarquer(): Promise<void> {
    c.occupe(true);
    const f = creer('div', 'exercice-fond');
    document.body.append(f);
    if (etatDuJour(c.seanceFinie()) === 'ferme') await carte(f, T.nom, T.ferme, [T.daccord]);
    else {
      bruitage.ouverture();
      c.enCourse(true);
      try {
        await (await import('../essais/golem-express-vue.ts')).jouerGolem(f);
      } finally {
        c.enCourse(false);
      }
    }
    f.remove();
    c.occupe(false);
    etat = etatDuJour(c.seanceFinie());
  }
  c.points.push({ verbe: T.embarquer, nom: T.nom, x: Q.embarquer.x, z: Q.embarquer.z, visible: () => arrivee, action: () => void embarquer() });

  let prochain = 0;
  let signe = 0;
  let avant = 0;
  return {
    ouvert: () => arrivee && etat === 'ouvert',
    animer(t, heros) {
      const dt = Math.min(0.1, Math.max(0, t - avant));
      avant = t;
      if (t > prochain) {
        prochain = t + 1;
        const finie = c.seanceFinie();
        etat = etatDuJour(finie);
        if (surpriseAAnnoncer(lire().ouvertLe, finie) && c.libre()) void annoncer();
      }
      if (!arrivee) return;
      const d = Math.hypot(heros.x - Q.barque.x, heros.z - Q.barque.z);
      // Trop loin pour voir autre chose que la barque : inutile d'animer le golem.
      if (d > 60) return;
      flotteur.position.y = FLOTTE + Math.sin(t * 1.2) * 0.04;
      flotteur.rotation.x = Math.sin(t * 0.9) * 0.02;
      flotteur.rotation.z = Math.sin(t * 1.35) * 0.035;
      // Prêt à partir : la roue tourne, le dos brille, et il lève les bras quand l'enfant approche.
      const pret = etat === 'ouvert';
      signe += ((pret && d < 16 ? 1 : 0) - signe) * (1 - Math.exp(-dt * 4));
      if (pret) bateau.roue(-t * 0.9);
      golem.bras(signe * (0.62 + 0.3 * Math.sin(t * 6)));
      golem.spirale(pret ? 0.5 + 0.4 * Math.sin(t * 2) : 0);
      golem.bouger(Math.sin(t * (pret ? 1.8 : 0.7)) * (pret ? 0.35 : 0.12), Math.sin(t * 0.5) * 0.25, t);
    },
  };
}
