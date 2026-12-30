// L'écran commun des ateliers : une question à la fois (nombre au clavier, choix, pièces à donner,
// parts à colorier). La question se dit toute seule, et les réponses n'ouvrent qu'après. Une erreur
// mène à la règle (tout de suite pour un choix ; au 2e essai faux pour le reste), qu'on ne peut pas
// passer, et ajoute une question. « Sortir » demande d'abord confirmation. Le bilan à la fin.

import T from '../../content/fete/essais.json';
import { bruitage } from '../son/bruitages.ts';
import { bouton as touche } from '../stands/stand.ts';
import { ecouteMaximale, ecouteMinimale, tempsDeRelecture } from '../memoire/attention.ts';
import { direEtAttendre } from '../son/voix.ts';
import { noterAttention } from '../ui/attention.ts';
import { confettis } from '../ui/confettis.ts';
import { brouillonDisponible, tableauBrouillon } from '../ville/brouillon.ts';
import { bouton, confirmerLaSortie, consigneAEcouter, creer, remplir, texteALire, voixDeLaConsigne } from '../ville/interface.ts';
import { autreQuestion, estJuste, euros, VILLES_CARTE, type Question, type StandEssai, type Visuel } from './stands-essai.ts';
// Les styles des ateliers, des manèges et du Golem : chargés par l'écran lui-même, pour qu'ils
// s'appliquent aussi dans la ville (avant, seule la page des essais les chargeait).
import './essais.css';

const SVG = 'http://www.w3.org/2000/svg';
const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attributs: Record<string, string | number>): SVGElementTagNameMap[K] => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, String(v));
  return e;
};

/** Un disque ou une barre en n parts égales ; les parts coloriées, et celles qu'on touche. */
export function dessinParts(forme: 'disque' | 'barre', n: number, colorees: number, toucher?: (i: number, oui: boolean) => void): SVGSVGElement {
  const s = svg('svg', { viewBox: forme === 'disque' ? '-110 -110 220 220' : '0 0 420 110', class: 'essai-parts' });
  for (let i = 0; i < n; i++) {
    let part: SVGElement;
    if (forme === 'disque') {
      const a0 = (i / n) * 2 * Math.PI - Math.PI / 2;
      const a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
      const p = (a: number): string => `${(100 * Math.cos(a)).toFixed(2)} ${(100 * Math.sin(a)).toFixed(2)}`;
      part = svg('path', { d: n === 1 ? 'M0 -100 A100 100 0 1 1 0 100 A100 100 0 1 1 0 -100' : `M0 0 L${p(a0)} A100 100 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z` });
    } else {
      const w = 400 / n;
      part = svg('rect', { x: 10 + i * w, y: 10, width: w, height: 90 });
    }
    part.setAttribute('class', i < colorees ? 'part coloree' : 'part');
    if (toucher) {
      part.addEventListener('click', () => {
        const oui = !part.classList.contains('coloree');
        part.classList.toggle('coloree', oui);
        bruitage.touche();
        toucher(i, oui);
      });
    }
    s.append(part);
  }
  return s;
}

/** Une figure de géométrie, un peu tournée parfois. */
export function dessinFigure(figure: string, tourne: number): SVGSVGElement {
  const s = svg('svg', { viewBox: '-120 -100 240 200', class: 'essai-figure' });
  const g = svg('g', { transform: `rotate(${tourne})` });
  const poly = (pts: Array<[number, number]>): SVGElement => svg('polygon', { points: pts.map((p) => p.join(',')).join(' ') });
  const regulier = (n: number): Array<[number, number]> => Array.from({ length: n }, (_, i) => [80 * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), 80 * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2)]);
  const formes: Record<string, () => SVGElement> = {
    carre: () => poly([[-70, -70], [70, -70], [70, 70], [-70, 70]]),
    rectangle: () => poly([[-100, -55], [100, -55], [100, 55], [-100, 55]]),
    losange: () => poly([[0, -85], [60, 0], [0, 85], [-60, 0]]),
    triangle: () => poly([[-90, 70], [100, 70], [-10, -80]]),
    triangleRectangle: () => poly([[-80, 75], [90, 75], [-80, -75]]),
    cercle: () => svg('circle', { r: 80 }),
    pentagone: () => poly(regulier(5)),
    hexagone: () => poly(regulier(6)),
    // Pas des polygones : des lignes courbes.
    coeur: () => svg('path', { d: 'M0 80 C-120 0 -80 -90 0 -35 C80 -90 120 0 0 80 Z' }),
    arche: () => svg('path', { d: 'M-90 75 L-90 0 A90 90 0 0 1 90 0 L90 75 L50 75 L50 0 A50 50 0 0 0 -50 0 L-50 75 Z' }),
  };
  g.append((formes[figure] ?? formes.carre!)());
  s.append(g);
  return s;
}

/** Des bonbons de toutes les couleurs, par rangées de 10 et par groupes de 5 (faciles à compter). */
function dessinBonbons(n: number): SVGSVGElement {
  const colonnes = Math.min(10, n);
  const rangees = Math.ceil(n / 10);
  const s = svg('svg', { viewBox: `0 0 ${colonnes * 54 + 16} ${rangees * 46 + 8}`, class: 'essai-bonbons' });
  const couleurs = ['#e0443a', '#f6c945', '#35c47a', '#6aa8ef', '#c58ce8'];
  for (let i = 0; i < n; i++) {
    const x = 28 + (i % 10) * 54 + (i % 10 >= 5 ? 8 : 0);
    const y = 27 + Math.floor(i / 10) * 46;
    const g = svg('g', { transform: `translate(${x} ${y})` });
    const c = couleurs[Math.floor(i / 5) % couleurs.length]!;
    g.append(svg('path', { d: 'M-11 0 L-20 -8 L-20 8 Z M11 0 L20 -8 L20 8 Z', fill: c, stroke: '#3b2b2b', 'stroke-width': 1.5 }), svg('circle', { r: 12, fill: c, stroke: '#3b2b2b', 'stroke-width': 2 }));
    s.append(g);
  }
  return s;
}

/** Une droite (qui sort du dessin des deux côtés) ou un segment, avec ses points nommés. */
function dessinSegment(droite: boolean, points: string[]): SVGSVGElement {
  const s = svg('svg', { viewBox: '0 0 420 110', class: 'essai-segment' });
  const [x1, y1, x2, y2] = droite ? [0, 85, 420, 35] : [40, 80, 380, 40];
  s.append(svg('line', { x1, y1, x2, y2, class: 'trait' }));
  points.forEach((p, i) => {
    const k = points.length === 1 ? 0 : i / (points.length - 1);
    const x = x1 + (x2 - x1) * k;
    const y = y1 + (y2 - y1) * k;
    s.append(svg('line', { x1: x - 5, y1: y - 9, x2: x + 5, y2: y + 9, class: 'trait' }));
    const t = svg('text', { x, y: y - 16, 'text-anchor': 'middle', class: 'nom-point' });
    t.textContent = p;
    s.append(t);
  });
  return s;
}

/** Un angle : deux demi-droites depuis le sommet, et un arc pour montrer l'écartement. */
export function dessinAngle(degres: number, tourne: number, sommet = false): SVGSVGElement {
  const L = 170;
  const t = (tourne * Math.PI) / 180;
  const d = (degres * Math.PI) / 180;
  // En SVG, y descend : l'angle s'ouvre vers le haut (angle décroissant).
  const bout = (a: number, r: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)];
  const [x1, y1] = bout(t, L);
  const [x2, y2] = bout(t - d, L);
  const [a1x, a1y] = bout(t, 34);
  const [a2x, a2y] = bout(t - d, 34);
  const xs = [0, x1, x2];
  const ys = [0, y1, y2];
  const m = 24;
  const x0 = Math.min(...xs) - m;
  const y0 = Math.min(...ys) - m;
  const s = svg('svg', { viewBox: `${x0.toFixed(1)} ${y0.toFixed(1)} ${(Math.max(...xs) + m - x0).toFixed(1)} ${(Math.max(...ys) + m - y0).toFixed(1)}`, class: 'essai-segment essai-angle' });
  s.append(
    svg('path', { d: `M${a1x.toFixed(1)} ${a1y.toFixed(1)} A34 34 0 0 0 ${a2x.toFixed(1)} ${a2y.toFixed(1)}`, class: 'arc' }),
    svg('line', { x1: 0, y1: 0, x2: x1.toFixed(1), y2: y1.toFixed(1), class: 'trait' }),
    svg('line', { x1: 0, y1: 0, x2: x2.toFixed(1), y2: y2.toFixed(1), class: 'trait' }),
  );
  if (sommet) s.append(svg('circle', { cx: 0, cy: 0, r: 7, class: 'sommet' }));
  return s;
}

/** Les articulations de la silhouette, comme sur la leçon (g : à gauche du dessin). */
const POINTS_SILHOUETTE: Record<string, [number, number]> = {
  'epaule-g': [74, 64], 'epaule-d': [126, 64],
  'coude-g': [58, 108], 'coude-d': [142, 108],
  'poignet-g': [48, 150], 'poignet-d': [152, 150],
  'hanche-g': [86, 140], 'hanche-d': [114, 140],
  'genou-g': [82, 196], 'genou-d': [118, 196],
  'cheville-g': [80, 246], 'cheville-d': [120, 246],
};

/** Un pantin, ses articulations en ronds ; marque : celle à montrer ; toucher : on les touche. */
export function dessinSilhouette(marque?: string, toucher?: (id: string, rond: SVGElement) => void): SVGSVGElement {
  const s = svg('svg', { viewBox: '0 0 200 270', class: 'essai-silhouette' });
  const P = POINTS_SILHOUETTE;
  const membre = (a: string, b: string): void => {
    s.append(svg('line', { x1: P[a]![0], y1: P[a]![1], x2: P[b]![0], y2: P[b]![1], class: 'membre' }));
  };
  s.append(svg('circle', { cx: 100, cy: 30, r: 20, class: 'corps' }), svg('rect', { x: 92, y: 48, width: 16, height: 12, class: 'corps' }), svg('path', { d: 'M74 60 Q100 52 126 60 L120 140 Q100 150 80 140 Z', class: 'corps' }));
  for (const c of ['g', 'd']) {
    membre(`epaule-${c}`, `coude-${c}`);
    membre(`coude-${c}`, `poignet-${c}`);
    membre(`hanche-${c}`, `genou-${c}`);
    membre(`genou-${c}`, `cheville-${c}`);
  }
  for (const [id, [x, y]] of Object.entries(P)) {
    const rond = svg('circle', { cx: x, cy: y, r: 7, class: `articulation${id === marque ? ' marquee' : ''}`, 'data-id': id });
    s.append(rond);
    if (toucher) {
      // Une zone plus grande que le rond ; les deux hanches, proches, ne doivent pas se chevaucher.
      const zone = svg('circle', { cx: x, cy: y, r: id.startsWith('hanche') ? 13 : 17, class: 'zone-toucher' });
      zone.addEventListener('click', () => toucher(id, rond));
      s.append(zone);
    }
  }
  return s;
}

/** Le bras de la leçon : plié (flexion) ou tendu (extension) ; le muscle contracté est gonflé. */
function dessinBras(flexion: boolean): SVGSVGElement {
  const s = svg('svg', { viewBox: '0 0 220 250', class: 'essai-bras' });
  // L'os du bras, le coude, l'avant-bras.
  s.append(svg('line', { x1: 80, y1: 20, x2: 80, y2: 140, class: 'os' }), svg('circle', { cx: 80, cy: 146, r: 9, class: 'coude' }));
  s.append(flexion ? svg('line', { x1: 86, y1: 146, x2: 200, y2: 120, class: 'os' }) : svg('line', { x1: 82, y1: 154, x2: 92, y2: 240, class: 'os' }));
  // Le biceps à l'avant (à droite), le triceps à l'arrière (à gauche).
  const biceps = svg('ellipse', { cx: 100, cy: 80, rx: flexion ? 17 : 8, ry: flexion ? 40 : 52, class: `muscle${flexion ? ' contracte' : ''}` });
  const triceps = svg('ellipse', { cx: 60, cy: 80, rx: flexion ? 8 : 17, ry: flexion ? 52 : 40, class: `muscle${flexion ? '' : ' contracte'}` });
  s.append(biceps, triceps);
  return s;
}

/** Le contour de la France (longitude, latitude), simplifié, et la Corse. */
const FRANCE: Array<[number, number]> = [
  [2.5, 51.1], [4.2, 50.1], [4.8, 50.0], [6.2, 49.5], [8.2, 49.0], [7.6, 47.6], [6.9, 47.4], [6.1, 46.4], [7.0, 45.9], [6.6, 45.1],
  [7.7, 44.2], [7.5, 43.8], [6.0, 43.1], [4.6, 43.4], [3.1, 43.1], [3.1, 42.4], [1.7, 42.5], [-1.8, 43.4], [-1.5, 43.7], [-1.25, 44.6], [-1.1, 45.6], [-1.2, 46.2], [-2.2, 47.1],
  [-2.5, 47.3], [-4.7, 47.9], [-4.6, 48.6], [-3.0, 48.8], [-1.6, 48.6], [-1.9, 49.7], [-1.2, 49.4], [0.2, 49.5], [1.5, 50.1], [1.6, 50.9],
];
const CORSE: Array<[number, number]> = [[9.4, 43.0], [9.6, 42.2], [9.2, 41.4], [8.6, 41.9], [8.7, 42.6]];
const projeter = ([lon, lat]: [number, number]): [number, number] => [(lon + 5.2) * 0.69 * 32, (51.6 - lat) * 32];

/** La carte de France de la leçon : les villes en points ; marque : celle à montrer en jaune ;
 *  toucher : on touche une ville (ses points ne portent pas de nom). */
export function dessinCarte(marque?: string, toucher?: (id: string, rond: SVGElement) => void, rayon = 22): SVGSVGElement {
  const s = svg('svg', { viewBox: '0 0 330 345', class: 'essai-carte' });
  const chemin = (pts: Array<[number, number]>): string => `M${pts.map((p) => projeter(p).map((c) => c.toFixed(1)).join(' ')).join(' L')} Z`;
  s.append(svg('path', { d: chemin(FRANCE), class: 'pays' }), svg('path', { d: chemin(CORSE), class: 'pays' }));
  for (const [ville, lieu] of Object.entries(VILLES_CARTE)) {
    const [x, y] = projeter(lieu);
    const rond = svg('circle', { cx: x, cy: y, r: 6, class: `ville${ville === marque ? ' marquee' : ''}`, 'data-id': ville });
    s.append(rond);
    if (toucher) {
      const zone = svg('circle', { cx: x, cy: y, r: rayon, class: 'zone-toucher' });
      zone.addEventListener('click', () => toucher(ville, rond));
      s.append(zone);
    }
  }
  return s;
}

/** Une règle graduée de 0 à 13 cm (un trait par millimètre), et au-dessus le segment AB, de 0 à
 *  mm millimètres : le zéro est sous A, comme dans la leçon M61. */
export function dessinRegle(mm: number): SVGSVGElement {
  const X0 = 24;
  const PAS = 3.4; // un millimètre
  const s = svg('svg', { viewBox: `0 0 ${X0 * 2 + 130 * PAS} 120`, class: 'essai-regle' });
  s.append(svg('rect', { x: X0 - 14, y: 52, width: 130 * PAS + 28, height: 56, rx: 6, class: 'regle-fond' }));
  for (let i = 0; i <= 130; i++) {
    const x = X0 + i * PAS;
    const h = i % 10 === 0 ? 18 : i % 5 === 0 ? 12 : 7;
    s.append(svg('line', { x1: x, y1: 52, x2: x, y2: 52 + h, class: 'regle-trait' }));
    if (i % 10 === 0) {
      const t = svg('text', { x, y: 88, 'text-anchor': 'middle', class: 'regle-nombre' });
      t.textContent = String(i / 10);
      s.append(t);
    }
  }
  const xb = X0 + mm * PAS;
  s.append(svg('line', { x1: X0, y1: 34, x2: xb, y2: 34, class: 'trait' }));
  for (const [x, nom] of [[X0, 'A'], [xb, 'B']] as const) {
    s.append(svg('line', { x1: x, y1: 26, x2: x, y2: 42, class: 'trait' }));
    const t = svg('text', { x, y: 18, 'text-anchor': 'middle', class: 'nom-point' });
    t.textContent = nom;
    s.append(t);
  }
  return s;
}

/** Une soustraction posée, comme sur la fiche : les colonnes c, d, u, le trait du résultat. */
function dessinPose(a: number, b: number): HTMLElement {
  const g = creer('div', 'essai-pose');
  const ligne = (signe: string, n: number | null): void => {
    g.append(creer('span', 'pose-signe', signe));
    const c = n === null ? ['', '', ''] : String(n).padStart(3, ' ').split('');
    for (const x of c) g.append(creer('span', 'pose-chiffre', x.trim()));
  };
  for (const x of ['', 'c', 'd', 'u']) g.append(creer('span', 'pose-entete', x));
  ligne('', a);
  ligne('−', b);
  const trait = creer('div', 'pose-trait');
  g.append(trait);
  ligne('', null);
  return g;
}

function visuel(v: Visuel): SVGSVGElement | HTMLElement {
  if (v.sorte === 'carte') return dessinCarte(v.marque);
  if (v.sorte === 'regle') return dessinRegle(v.mm);
  if (v.sorte === 'segment') return dessinSegment(v.droite, v.points);
  if (v.sorte === 'angle') return dessinAngle(v.degres, v.tourne, v.sommet);
  if (v.sorte === 'silhouette') return dessinSilhouette(v.marque);
  if (v.sorte === 'bras') return dessinBras(v.flexion);
  if (v.sorte === 'parts') {
    const d = dessinParts(v.forme, v.n, v.colorees);
    if (v.theme) d.classList.add(v.theme);
    return d;
  }
  if (v.sorte === 'deux') {
    // Deux tartes pareilles, côte à côte, chacune avec sa part.
    const r = creer('div', 'essai-deux');
    for (const p of [v.a, v.b]) {
      const c = creer('div', 'essai-deux-part');
      c.append(dessinParts(v.forme, p.n, p.k), creer('p', 'essai-deux-nom', `${p.k}/${p.n}`));
      r.append(c);
    }
    return r;
  }
  if (v.sorte === 'collection') return dessinBonbons(v.n);
  if (v.sorte === 'pose') return dessinPose(v.a, v.b);
  return dessinFigure(v.figure, v.tourne);
}

/** Ce qu'a donné une question : pour le bilan, et pour le journal (les statistiques). */
export interface ResultatQuestion {
  /** Trouvée, au 1er ou au 2e essai. */
  trouve: boolean;
  /** Juste au premier essai. */
  premierCoup: boolean;
  /** L'aide a été montrée (deux essais faux). */
  aide: boolean;
  /** La première réponse donnée. */
  reponse: string;
  /** Le temps jusqu'à la première réponse, en millisecondes. */
  duree: number;
}
/** Juste du premier coup, sans aide : ce qui compte pour le travail du jour. */
export const sansFaute = (r: ResultatQuestion): boolean => r.premierCoup && !r.aide;

const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
/** Dit la phrase et attend la fin : au moins `minimum`, et jamais sans fin si la voix se tait. */
async function faireEcouter(texte: string, minimum: number): Promise<void> {
  await Promise.all([attendre(minimum), Promise.race([direEtAttendre(texte), attendre(Math.max(minimum, ecouteMaximale(texte)))])]);
}

/** Une question. noter est appelé dès que la réponse est jugée (avant la règle : sortir à ce moment-là
 *  ne l'efface pas) et dit si une question s'ajoute ; la promesse se résout quand on passe à la suite. */
function poser(carte: HTMLElement, q: Question, noter: (r: ResultatQuestion) => boolean): Promise<ResultatQuestion> {
  return new Promise((resoudre) => {
    const retour = creer('div', 'essai-retour');
    const zone = creer('div', 'essai-reponse');
    const debut = performance.now();
    /** Un choix se devine au 2e essai : une seule réponse. Un calcul se retente. */
    const essaisPermis = q.type === 'choix' ? 1 : 2;
    let essais = 0;
    let saisie = '';
    let fait = false;
    let valider: HTMLButtonElement | null = null;
    let premiere: { reponse: string; duree: number } | null = null;

    // Juste, ou faux : au dernier essai faux, la règle, puis « Suivant » quand elle a été écoutée.
    const juger = (juste: boolean, reponse: string): void => {
      if (fait) return;
      if (!premiere) {
        premiere = { reponse, duree: Math.round(performance.now() - debut) };
        noterAttention(juste, premiere.duree, q.enonce);
      }
      const r: ResultatQuestion = { trouve: juste, premierCoup: juste && essais === 0, aide: !juste, ...premiere };
      if (juste) {
        fait = true;
        noter(r);
        bruitage.reussite();
        retour.replaceChildren(texteALire(T.commun.bravo));
        retour.className = 'essai-retour juste';
        setTimeout(() => resoudre(r), 1100);
        return;
      }
      essais++;
      bruitage.erreur();
      retour.className = 'essai-retour';
      if (essais < essaisPermis) {
        retour.replaceChildren(texteALire(T.commun.pasJuste));
        return;
      }
      fait = true;
      montrerLaRegle(noter(r), () => resoudre(r));
    };
    const montrerLaRegle = (plusUne: boolean, suite: () => void): void => {
      const minimum = tempsDeRelecture(q.aide);
      const suivant = bouton('bouton-principal bouton-attente', '');
      suivant.append(creer('span', '', T.commun.suivant));
      suivant.style.setProperty('--attente', `${minimum}ms`);
      suivant.disabled = true;
      suivant.addEventListener('click', () => {
        bruitage.touche();
        suite();
      });
      const regle = creer('div', 'essai-regle-dite');
      regle.append(creer('p', 'essai-regle-titre', T.ecoute.regle), texteALire(q.aide));
      retour.className = 'essai-retour essai-explication';
      retour.replaceChildren(regle, ...(plusUne ? [creer('p', 'essai-plus-une', T.ecoute.plusUne)] : []), suivant);
      zone.inert = true;
      carte.classList.add('avec-regle');
      suivant.scrollIntoView({ block: 'end' });
      void faireEcouter(voixDeLaConsigne(q.aide), minimum).then(() => (suivant.disabled = false));
    };

    if (q.type === 'nombre') {
      const caseR = creer('span', 'case', '?');
      const ligne = creer('p', 'question essai-ligne');
      ligne.append(caseR);
      if (q.unite) ligne.append(creer('span', 'essai-unite', q.unite));
      const clavier = creer('div', 'clavier chiffres essai-clavier');
      const maj = (): void => {
        caseR.textContent = saisie || '?';
        if (valider) valider.disabled = saisie === '';
      };
      const toucher = (t: string): void => {
        if (fait) return;
        bruitage.touche();
        if (t === 'effacer') saisie = saisie.slice(0, -1);
        else if (t === 'valider') {
          const ok = estJuste(q, { type: 'nombre', saisie });
          if (ok) caseR.className = 'case juste';
          juger(ok, saisie);
          if (!ok) saisie = '';
        } else if (saisie.length < 5) saisie = (saisie + t).replace(/^0+(?=\d)/, '');
        maj();
      };
      clavier.replaceChildren(...['7', '8', '9', '4', '5', '6', '1', '2', '3', 'effacer', '0', 'valider'].map((t) => touche(t, toucher)));
      valider = clavier.querySelector('.valider');
      zone.append(ligne, clavier);
      maj();
    } else if (q.type === 'choix') {
      const choix = creer('div', 'essai-choix');
      for (const c of q.choix) {
        const b = bouton('bouton-secondaire essai-choix-bouton', c);
        b.addEventListener('click', () => {
          if (fait) return;
          const ok = estJuste(q, { type: 'choix', choix: c });
          b.classList.add(ok ? 'juste' : 'faux');
          if (!ok) choix.querySelectorAll<HTMLElement>('button').forEach((x) => x.classList.toggle('juste', x.textContent === q.reponse));
          juger(ok, c);
        });
        choix.append(b);
      }
      zone.append(choix);
    } else if (q.type === 'argent') {
      const donnes: number[] = [];
      const plateau = creer('div', 'essai-plateau');
      const somme = creer('p', 'essai-somme');
      const maj = (): void => {
        const s = donnes.reduce((a, b) => a + b, 0);
        somme.textContent = remplir(T.monnaie.tonArgent, { somme: euros(s) });
        if (valider) valider.disabled = !donnes.length;
      };
      const caisse = creer('div', 'essai-pieces');
      for (const v of q.pieces) {
        const b = bouton(`${v >= 500 ? 'billet' : 'piece'} argent-${v}`, euros(v));
        b.addEventListener('click', () => {
          if (fait) return;
          bruitage.touche();
          donnes.push(v);
          const p = bouton(`${v >= 500 ? 'billet' : 'piece'} argent-${v} petite`, euros(v));
          // Toucher une pièce posée la reprend.
          p.addEventListener('click', () => {
            if (fait) return;
            donnes.splice(donnes.indexOf(v), 1);
            p.remove();
            maj();
          });
          plateau.append(p);
          maj();
        });
        caisse.append(b);
      }
      valider = bouton('bouton-principal', T.commun.valider);
      valider.addEventListener('click', () => {
        juger(estJuste(q, { type: 'argent', pieces: donnes }), String(donnes.reduce((a, b) => a + b, 0)));
      });
      zone.append(plateau, somme, caisse, valider);
      maj();
    } else if (q.type === 'toucher') {
      const quandTouche = (id: string, rond: SVGElement): void => {
        if (fait) return;
        const ok = estJuste(q, { type: 'toucher', id });
        rond.classList.add(ok ? 'juste' : 'faux');
        if (!ok) setTimeout(() => rond.classList.remove('faux'), 700);
        juger(ok, id);
        // Après deux erreurs, la bonne réponse s'allume.
        if (fait && !ok) dessin.querySelectorAll<SVGElement>('[data-id]').forEach((r) => r.classList.toggle('marquee', q.cibles.includes(r.dataset.id ?? r.getAttribute('data-id') ?? '')));
      };
      const dessin = q.visuel.sorte === 'carte' ? dessinCarte(undefined, quandTouche, q.visuel.zone) : dessinSilhouette(undefined, quandTouche);
      zone.append(dessin);
    } else {
      const colorees = new Set<number>();
      const dessin = dessinParts(q.forme, q.n, 0, (i, oui) => {
        if (oui) colorees.add(i);
        else colorees.delete(i);
        if (valider) valider.disabled = colorees.size === 0;
      });
      valider = bouton('bouton-principal', T.commun.valider);
      valider.disabled = true;
      valider.addEventListener('click', () => juger(estJuste(q, { type: 'colorier', colorees: colorees.size }), `${colorees.size}/${q.n}`));
      zone.append(dessin, valider);
    }

    // Le tableau de conversion qui va avec la question, dans le brouillon.
    tableauBrouillon('tableau' in q && q.tableau ? q.tableau : null);
    const dit = (q.type === 'choix' ? q.dit : undefined) ?? q.enonce;
    const enonce = consigneAEcouter(q.enonce, undefined, dit, true);
    enonce.classList.add('essai-enonce');
    const image = 'visuel' in q && q.visuel && q.type !== 'toucher' ? visuel(q.visuel) : null;
    image?.classList.add('essai-visuel');
    // Sur un écran large et bas (la tablette), le dessin se met à gauche et la réponse à droite, pour
    // que tout tienne sans faire défiler (essais.css).
    carte.classList.toggle('avec-visuel', !!image);
    carte.classList.remove('avec-regle');
    carte.replaceChildren(enonce, ...(image ? [image] : []), zone, retour);

    // D'abord écouter : la question se dit toute seule, les réponses ouvrent à la fin.
    zone.inert = enonce.inert = true;
    zone.classList.add('en-ecoute');
    enonce.classList.add('se-dit');
    retour.replaceChildren(creer('p', 'essai-ecoute', T.ecoute.dAbord));
    void faireEcouter(voixDeLaConsigne(dit), ecouteMinimale(q.enonce)).then(() => {
      zone.inert = enonce.inert = false;
      zone.classList.remove('en-ecoute');
      enonce.classList.remove('se-dit');
      retour.replaceChildren();
    });
  });
}

/** Le nombre de questions qu'une partie d'essai peut ajouter après des erreurs. */
const AJOUTS_ESSAI = 6;
/** Des parties du stand, l'une après l'autre (la page d'essais) ; se résout quand on sort. */
export async function jouerStand(f: HTMLElement, stand: StandEssai): Promise<void> {
  for (;;) {
    let ajoutees = 0;
    const partie = await jouerAtelier(f, stand, {
      titre: stand.titre,
      questions: stand.questions(Math.random),
      noter: (_q, r) => !sansFaute(r) && ajoutees++ < AJOUTS_ESSAI,
      sortie: T.commun.sortir,
      encore: T.commun.encore,
    });
    if (!partie.encore) return;
  }
}

export interface PartieAtelier {
  /** Le titre en haut (« Le stand des mesures de Lucien »). */
  titre: string;
  /** Les questions prévues. */
  questions: readonly Question[];
  /** Chaque réponse, pour le journal ; vrai pour ajouter une question. */
  noter(q: Question, r: ResultatQuestion): boolean;
  /** La question ajoutée (une autre de la même notion, par défaut). */
  reprise?: (q: Question) => Question;
  /** Le texte du bouton de sortie, à la fin, et celui pour rejouer (s'il y en a un). */
  sortie: string;
  encore?: string;
}
export interface FinDePartie {
  /** Toutes les questions ont été faites (faux : l'enfant est sorti avant). */
  finie: boolean;
  /** L'enfant veut rejouer. */
  encore: boolean;
}

/** Une partie d'atelier, puis le bilan. « Sortir », en haut, demande d'abord confirmation ; les
 *  réponses déjà données sont gardées (elles ont été notées une à une). */
export async function jouerAtelier(f: HTMLElement, stand: StandEssai, p: PartieAtelier): Promise<FinDePartie> {
  const carte = creer('section', 'exercice essai-stand');
  f.replaceChildren(carte);
  brouillonDisponible(stand.brouillon);
  let quitter = (): void => {};
  const sortie = new Promise<null>((ok) => (quitter = () => ok(null)));
  const qs = [...p.questions];
  let trouves = 0;
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i]!;
    const corps = creer('div', 'essai-corps');
    const tete = creer('div', 'exercice-tete');
    const sortir = bouton('bouton-sortir', T.commun.sortir);
    sortir.addEventListener('click', () => {
      bruitage.touche();
      void confirmerLaSortie().then((oui) => oui && quitter());
    });
    const compte = creer('p', 'essai-compte');
    const points = creer('ol', 'progres essai-progres');
    const progres = (): void => {
      compte.textContent = remplir(T.commun.questionN, { n: i + 1, total: qs.length });
      points.replaceChildren(...qs.map((_, k) => creer('li', k < i ? 'fait' : k === i ? 'courant' : '')));
    };
    progres();
    tete.append(sortir, points, compte);
    carte.replaceChildren(creer('p', 'exercice-titre', p.titre), tete, corps);
    carte.scrollTop = 0;
    const r = await Promise.race([
      poser(corps, q, (x) => {
        const plusUne = p.noter(q, x);
        if (plusUne) {
          qs.push(p.reprise ? p.reprise(q) : autreQuestion(stand, q, Math.random, qs));
          progres();
        }
        return plusUne;
      }),
      sortie,
    ]);
    if (!r) {
      brouillonDisponible(false);
      return { finie: false, encore: false };
    }
    if (r.trouve) trouves++;
  }
  brouillonDisponible(false);
  bruitage.finDeManche();
  if (trouves >= Math.ceil((qs.length * 2) / 3)) confettis();
  const actions = creer('div', 'exercice-actions');
  const choisi = new Promise<boolean>((ok) => {
    const sortir = bouton(p.encore ? 'bouton-secondaire' : 'bouton-principal', p.sortie);
    sortir.addEventListener('click', () => ok(false));
    actions.append(sortir);
    if (!p.encore) return;
    const encore = bouton('bouton-principal', p.encore);
    encore.addEventListener('click', () => ok(true));
    actions.append(encore);
  });
  carte.replaceChildren(creer('p', 'exercice-titre', p.titre), texteALire(remplir(trouves <= 1 ? T.commun.bilanUn : T.commun.bilan, { n: trouves, total: qs.length })), actions);
  return { finie: true, encore: await choisi };
}
