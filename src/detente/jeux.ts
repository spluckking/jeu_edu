// Les stands de détente (jeu libre) : autos tamponneuses, trampoline, palais des glaces.
// Pas de chrono, pas de score qui baisse, pas d'échec : on joue tant qu'on veut et on
// revient à la fête quand on veut. En 3D, en plein écran, par le moteur de la ville (scene-manege.ts) ;
// les règles sont à part, dans regles-*.ts, et la difficulté suit l'enfant sans se montrer (niveau.ts).
// Chaque étoile, saut réussi ou palais traversé compte pour le prochain cadeau du manège.

import * as THREE from 'three';
import type { IdDetente } from '../scene/fete.ts';
import { chaises } from '../essais/maneges-essai.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import { autos3D } from './autos-3d.ts';
import { chaises3D } from './chaises-3d.ts';
import { glaces3D } from './glaces-3d.ts';
import { Niveau } from './niveau.ts';
import { creerScene, type Partie, type Plateau } from './scene-manege.ts';
import { trampoline3D } from './trampoline-3d.ts';

/** Le lien avec la progression du manège (src/detente/objectifs.ts, gardée dans la sauvegarde). */
export interface SuiviDetente {
  /** Où en est l'enfant, et le nom du prochain cadeau (null : pas de cadeau à annoncer). */
  objectif(): { fait: number; depuis: number; but: number; unite: string; cadeau: string | null };
  /** Un de plus ; renvoie le cadeau gagné à ce palier, s'il y en a un. */
  avancer(): { titre: string; texte: string } | null;
  /** Le niveau de ce manège, gardé d'un jour à l'autre. */
  niveau(): number;
  garderNiveau(n: number): void;
}
/** Les nouveautés déjà expliquées depuis l'ouverture de la ville. */
const expliquees = new Set<string>();

const TITRES: Record<IdDetente, [string, string]> = {
  autos: ['Les autos tamponneuses', 'Touche la piste pour conduire. Attrape les étoiles !'],
  trampoline: ['Le trampoline', 'Touche l’écran juste quand tu touches la toile pour sauter plus haut.'],
  glaces: ['Le palais des glaces', 'Trouve le chemin jusqu’à l’étoile. Touche une case à côté de toi pour avancer.'],
  chaises: [chaises.titre, chaises.consigne],
};

/** Le rayon laissé libre au milieu de la fête, et ce que couvrent les ombres (en mètres). */
const PLACE: Record<IdDetente, [number, number]> = { autos: [12, 13], trampoline: [9, 11], glaces: [13, 13], chaises: [14, 15] };

/** Ouvre un stand de détente ; se résout quand l'enfant revient à la fête. */
export function jouerDetente(id: IdDetente, suivi: SuiviDetente, plateau: Plateau): Promise<void> {
  return new Promise((fini) => {
    const fond = document.createElement('div');
    fond.className = 'detente-fond';
    const carte = document.createElement('div');
    carte.className = 'detente';
    const [titreTexte, consigneTexte] = TITRES[id];
    const titre = document.createElement('p');
    titre.className = 'lecture-titre';
    titre.textContent = titreTexte;
    const consigne = document.createElement('p');
    consigne.className = 'lecture-texte';
    consigne.textContent = consigneTexte;
    // Le prochain cadeau, et la barre qui s'en approche.
    const objectif = document.createElement('div');
    objectif.className = 'detente-objectif';
    const objectifTexte = document.createElement('p');
    const barre = document.createElement('div');
    barre.className = 'detente-barre';
    const remplissage = document.createElement('span');
    barre.append(remplissage);
    objectif.append(objectifTexte, barre);
    const majObjectif = (): void => {
      const o = suivi.objectif();
      objectifTexte.textContent = o.cadeau
        ? `Prochain cadeau : ${o.cadeau} · ${o.fait} / ${o.but} ${o.unite}`
        : `${o.fait} ${o.unite}`;
      barre.hidden = o.cadeau === null;
      remplissage.style.width = `${Math.min(100, Math.round(((o.fait - o.depuis) / Math.max(1, o.but - o.depuis)) * 100))}%`;
    };
    majObjectif();
    // Le cadeau gagné s'affiche un moment par-dessus le jeu, sans l'arrêter.
    const cadeau = document.createElement('div');
    cadeau.className = 'detente-cadeau';
    cadeau.hidden = true;
    cadeau.addEventListener('pointerdown', () => (cadeau.hidden = true));
    let finCadeau = 0;
    const montrerCadeau = (c: { titre: string; texte: string }): void => {
      cadeau.replaceChildren();
      const t = document.createElement('p');
      t.className = 'detente-cadeau-titre';
      t.textContent = `Cadeau gagné : ${c.titre} !`;
      const p = document.createElement('p');
      p.textContent = c.texte;
      cadeau.append(t, p);
      cadeau.hidden = false;
      bruitage.reussite();
      const r = cadeau.getBoundingClientRect();
      confettis(60, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      window.clearTimeout(finCadeau);
      // Assez longtemps pour lire le nom du cadeau (avant : 4,2 s) ; un toucher le ferme plus tôt.
      finCadeau = window.setTimeout(() => (cadeau.hidden = true), 9000);
    };
    const compte = (): void => {
      const gagne = suivi.avancer();
      majObjectif();
      if (gagne) montrerCadeau(gagne);
    };
    const retour = document.createElement('button');
    retour.type = 'button';
    retour.className = 'bouton-principal detente-retour';
    retour.textContent = 'Retour à la fête';
    carte.append(titre, consigne, objectif);
    fond.append(carte, cadeau, retour);
    document.body.append(fond);
    document.body.classList.add('au-manege');

    // Une phrase remplace la consigne le temps de la lire ; une explication n'est pas coupée par la suite.
    let [finMessage, jusqua] = [0, 0];
    const dire = (t: string, duree: number): void => {
      consigne.textContent = t;
      window.clearTimeout(finMessage);
      finMessage = window.setTimeout(() => (consigne.textContent = consigneTexte), duree);
    };
    const partie: Partie = {
      message(t) {
        if (performance.now() > jusqua) dire(t, 3500);
      },
      nouveau(t) {
        if (expliquees.has(t)) return;
        expliquees.add(t);
        jusqua = performance.now() + 7000;
        dire(t, 8000);
      },
      compte,
      niveau: new Niveau(suivi.niveau(), (n) => suivi.garderNiveau(n)),
    };
    let actif = true;
    let fermer = (): void => {};
    retour.addEventListener('click', () => {
      bruitage.touche();
      actif = false;
      window.clearTimeout(finCadeau);
      window.clearTimeout(finMessage);
      fermer();
      fond.remove();
      document.body.classList.remove('au-manege');
      fini();
    });

    void (async () => {
      const s = await creerScene(plateau, ...PLACE[id]);
      s.marges = () => ({ haut: (carte.getBoundingClientRect().bottom + 12) / innerHeight, bas: 1 - (retour.getBoundingClientRect().top - 12) / innerHeight });
      const jeu = await { autos: autos3D, trampoline: trampoline3D, chaises: chaises3D, glaces: glaces3D }[id](s, partie);
      if (!actif) return s.jeter();
      jeu.cadrer();
      jeu.animer(0, 0);
      const { moteur } = plateau;
      // Les shaders sont préparés avant de montrer le manège : pas de saccade au premier geste.
      await moteur.compileAsync(s.scene, s.camera).catch(() => undefined);
      if (!actif) return s.jeter();
      const taille = { l: innerWidth, h: innerHeight };
      plateau.prendre((dt, t) => {
        if (taille.l !== innerWidth || taille.h !== innerHeight) {
          taille.l = innerWidth;
          taille.h = innerHeight;
          jeu.cadrer();
        }
        jeu.animer(dt, t);
        (s.scene.userData.animer as (dt: number, t: number) => void)(dt, t);
        moteur.shadowMap.needsUpdate = true;
        moteur.render(s.scene, s.camera);
      });
      fermer = () => {
        plateau.prendre(null);
        s.jeter();
      };
      fond.classList.add('pret');
      const rayon = new THREE.Raycaster();
      const ou = new THREE.Vector2();
      const doigt = (e: PointerEvent, appui: boolean, pose: boolean): void => {
        ou.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
        s.camera.updateMatrixWorld();
        rayon.setFromCamera(ou, s.camera);
        jeu.doigt(appui, rayon, pose, new THREE.Vector2(e.clientX / innerHeight, -e.clientY / innerHeight));
      };
      fond.addEventListener('pointerdown', (e) => {
        if (!(e.target as HTMLElement).closest('button')) doigt(e, true, true);
      });
      fond.addEventListener('pointermove', (e) => {
        if (e.buttons > 0) doigt(e, true, false);
      });
      for (const fin of ['pointerup', 'pointercancel', 'pointerleave'] as const) fond.addEventListener(fin, (e) => doigt(e, false, false));
    })();
  });
}
