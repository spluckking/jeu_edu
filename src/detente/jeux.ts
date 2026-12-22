// Les stands de détente (jeu libre) : autos tamponneuses, trampoline, palais des glaces.
// Pas de chrono, pas de score qui baisse, pas d'échec : on joue tant qu'on veut et on
// revient à la fête quand on veut. Dessinés dans une toile 2D, dans le style de la fête.
// Chaque étoile, saut réussi ou palais traversé compte pour le prochain cadeau du manège.

import type { IdDetente } from '../scene/fete.ts';
import { chaises } from '../essais/maneges-essai.ts';
import { H as HAUTEUR_CADRE, L as LARGEUR_CADRE, type Entree, type Manege } from '../essais/manege-cadre.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';

/** Le lien avec la progression du manège (src/detente/objectifs.ts, gardée dans la sauvegarde). */
export interface SuiviDetente {
  /** Où en est l'enfant, et le nom du prochain cadeau (null : pas de cadeau à annoncer). */
  objectif(): { fait: number; depuis: number; but: number; unite: string; cadeau: string | null };
  /** Un de plus ; renvoie le cadeau gagné à ce palier, s'il y en a un. */
  avancer(): { titre: string; texte: string } | null;
}

/** Les voitures : la carrosserie, et les cheveux de qui la conduit. */
const COULEURS = [
  ['#ff5a6e', ''],
  ['#4cc4ff', '#5b3a22'],
  ['#ffc93d', '#2f2a3a'],
  ['#6fcf4a', '#d98a3d'],
] as const;
const TITRES: Record<IdDetente, [string, string]> = {
  autos: ['Les autos tamponneuses', 'Touche la piste pour conduire. Attrape les étoiles !'],
  trampoline: ['Le trampoline', 'Touche l’écran juste quand tu touches la toile pour sauter plus haut.'],
  glaces: ['Le palais des glaces', 'Trouve le chemin jusqu’à l’étoile. Touche une case à côté de toi pour avancer.'],
  chaises: [chaises.titre, chaises.consigne],
};

interface Jeu {
  dessiner(c: CanvasRenderingContext2D, l: number, h: number, dt: number): void;
  toucher(x: number, y: number, l: number, h: number): void;
  /** Le doigt posé, déplacé ou levé (pour les jeux où l'on garde le doigt appuyé). */
  doigt?(appui: boolean, x: number, y: number, l: number, h: number): void;
}

/** Un manège de la page d'essai (toile de 1000 × 600) joué librement, sans chrono : chaque point
 *  marqué compte pour le prochain cadeau. */
function depuisManege(m: Manege, compte: () => void, image: HTMLImageElement | null): Jeu {
  const jeu = m.creer(Math.random, image);
  const e: Entree = { appui: false, x: 0, y: 0, tape: false };
  let t = 0;
  let points = 0;
  // Le cadre garde ses proportions, centré dans la toile.
  const cadre = (l: number, h: number): { s: number; ox: number; oy: number } => {
    const s = Math.min(l / LARGEUR_CADRE, h / HAUTEUR_CADRE);
    return { s, ox: (l - LARGEUR_CADRE * s) / 2, oy: (h - HAUTEUR_CADRE * s) / 2 };
  };
  const placer = (x: number, y: number, l: number, h: number): void => {
    const { s, ox, oy } = cadre(l, h);
    e.x = (x - ox) / s;
    e.y = (y - oy) / s;
  };
  return {
    dessiner(c, l, h, dt) {
      t += dt;
      jeu.maj(dt, e, t);
      e.tape = false;
      while (points < jeu.score()) {
        points++;
        compte();
      }
      const { s, ox, oy } = cadre(l, h);
      // Le ciel du manège, jusqu'aux bords d'une toile plus large que son cadre.
      const ciel = c.createLinearGradient(0, oy, 0, oy + HAUTEUR_CADRE * s);
      ciel.addColorStop(0, '#8fd0f5');
      ciel.addColorStop(1, '#e8f7ff');
      c.fillStyle = ciel;
      c.fillRect(0, 0, l, h);
      c.save();
      c.translate(ox, oy);
      c.scale(s, s);
      jeu.dessiner(c, t);
      c.restore();
    },
    toucher(x, y, l, h) {
      placer(x, y, l, h);
      e.appui = true;
      e.tape = true;
    },
    doigt(appui, x, y, l, h) {
      placer(x, y, l, h);
      e.appui = appui;
    },
  };
}

function etoile(c: CanvasRenderingContext2D, x: number, y: number, r: number, couleur = '#ffd447'): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fillStyle = couleur;
  c.fill();
}

/** Une couleur plus claire (k > 0) ou plus sombre (k < 0). */
function nuance(couleur: string, k: number): string {
  const n = Number.parseInt(couleur.slice(1), 16);
  const vers = k > 0 ? 255 : 0;
  const m = (v: number): number => Math.round(v + (vers - v) * Math.abs(k));
  return `rgb(${m(n >> 16)}, ${m((n >> 8) & 255)}, ${m(n & 255)})`;
}
function disque(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, couleur: string | CanvasGradient): void {
  c.fillStyle = couleur;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}
/** Le personnage (l'image de sa tenue), les pieds en (x, y) ; sans image, un petit bonhomme. */
function bonhomme(c: CanvasRenderingContext2D, image: HTMLImageElement | null, x: number, y: number, h: number, sx = 1, sy = 1): void {
  c.save();
  c.translate(x, y);
  c.scale(sx, sy);
  if (image?.complete && image.naturalWidth) c.drawImage(image, -h / 2, -h * 0.97, h, h);
  else {
    c.fillStyle = '#ff5a6e';
    c.beginPath();
    c.roundRect(-h * 0.16, -h * 0.55, h * 0.32, h * 0.55, h * 0.12);
    c.fill();
    disque(c, 0, -h * 0.72, h * 0.19, h * 0.19, '#ffd0b0');
  }
  c.restore();
}

// --- Autos tamponneuses ------------------------------------------------------------------
/** Une voiture vue de haut, l'avant vers la droite : son boudin, sa carrosserie, son phare, sa perche. */
function voiture(c: CanvasRenderingContext2D, couleur: string, cheveux: string): void {
  c.fillStyle = '#2b2233';
  c.beginPath();
  c.roundRect(-44, -31, 88, 62, 28);
  c.fill();
  c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(-39, -26, 78, 52, 23);
  c.stroke();
  const g = c.createLinearGradient(0, -24, 0, 24);
  g.addColorStop(0, nuance(couleur, 0.35));
  g.addColorStop(0.45, couleur);
  g.addColorStop(1, nuance(couleur, -0.28));
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(-34, -22, 68, 44, [16, 22, 22, 16]);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.85)';
  c.fillRect(10, -3, 22, 6);
  disque(c, 31, -12, 4, 5, '#fff6c8');
  disque(c, 31, 12, 4, 5, '#fff6c8');
  // Le siège et son conducteur.
  c.fillStyle = nuance(couleur, -0.55);
  c.beginPath();
  c.roundRect(-25, -15, 30, 30, 11);
  c.fill();
  if (!cheveux) return;
  disque(c, -9, 0, 12, 12, '#ffd0b0');
  disque(c, -12, 0, 11, 12, cheveux);
}

function autos(message: (t: string) => void, compte: () => void, image: HTMLImageElement | null): Jeu {
  const voitures = COULEURS.map(([couleur, cheveux], i) => ({
    x: 0.2 + i * 0.2,
    y: 0.3 + (i % 2) * 0.4,
    vx: (Math.random() - 0.5) * 0.3,
    vy: (Math.random() - 0.5) * 0.3,
    cap: 0,
    couleur: couleur as string,
    cheveux: cheveux as string,
  }));
  const moi = voitures[0]!;
  let but = { x: moi.x, y: moi.y };
  let piece = { x: 0.7, y: 0.6 };
  let etoiles = 0;
  let bonk = 0;
  let t = 0;
  /** Les étincelles d'un choc ou d'une étoile attrapée. */
  let eclats: Array<{ x: number; y: number; vx: number; vy: number; vie: number; couleur: string }> = [];
  const jaillir = (x: number, y: number, couleur: string, n: number): void => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      const v = 90 + Math.random() * 130;
      eclats.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: 0.5, couleur });
    }
  };
  return {
    toucher(x, y, l, h) {
      but = { x: x / l, y: y / h };
    },
    dessiner(c, l, h, dt) {
      t += dt;
      // La même conduite quel que soit le nombre d'images par seconde de l'écran.
      const images = dt * 60;
      // Ma voiture va vers le doigt ; les autres roulent et rebondissent.
      const frein = 0.94 ** images;
      moi.vx = (moi.vx + (but.x - moi.x) * 4 * dt) * frein;
      moi.vy = (moi.vy + (but.y - moi.y) * 4 * dt) * frein;
      const bx = 52 / l;
      const by = 52 / h;
      for (const v of voitures) {
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        if (v.x < bx) v.vx = Math.abs(v.vx);
        if (v.x > 1 - bx) v.vx = -Math.abs(v.vx);
        if (v.y < by) v.vy = Math.abs(v.vy);
        if (v.y > 1 - by) v.vy = -Math.abs(v.vy);
        v.x = Math.min(1 - bx, Math.max(bx, v.x));
        v.y = Math.min(1 - by, Math.max(by, v.y));
        // Elle tourne vers où elle va, sans pivoter d'un coup.
        if (Math.hypot(v.vx * l, v.vy * h) > 12) {
          const d = Math.atan2(v.vy * h, v.vx * l) - v.cap;
          v.cap += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 8);
        }
      }
      // Un petit choc doux entre deux voitures.
      for (const a of voitures) {
        for (const b of voitures) {
          if (a === b) continue;
          const dx = (b.x - a.x) * l;
          const dy = (b.y - a.y) * h;
          const n = Math.hypot(dx, dy) || 1;
          if (n > 76) continue;
          a.vx -= (dx / n) * 0.05 * images;
          a.vy -= (dy / n) * 0.05 * images;
          if ((a === moi || b === moi) && bonk <= 0) {
            bruitage.son('tamponneuse', 0.8);
            jaillir((a.x * l + b.x * l) / 2, (a.y * h + b.y * h) / 2, '#fff2b0', 9);
            bonk = 0.5;
          }
        }
      }
      // Les autres ne s'arrêtent jamais tout à fait, ni ne s'emballent.
      for (const v of voitures.slice(1)) {
        const allure = Math.hypot(v.vx, v.vy) || 0.001;
        const k = Math.min(0.32, Math.max(0.1, allure)) / allure;
        v.vx *= k;
        v.vy *= k;
      }
      bonk -= dt;
      if (Math.hypot((piece.x - moi.x) * l, (piece.y - moi.y) * h) < 58) {
        etoiles++;
        bruitage.son('etoile');
        jaillir(piece.x * l, piece.y * h, '#ffd447', 14);
        compte();
        piece = { x: 0.1 + Math.random() * 0.8, y: 0.15 + Math.random() * 0.7 };
        message(etoiles % 10 === 0 ? `Bravo, ${etoiles} étoiles !` : `Étoiles : ${etoiles}`);
      }

      // La piste : un damier de plaques, plus clair au milieu, et son bord rayé.
      c.fillStyle = '#4d5478';
      c.fillRect(0, 0, l, h);
      c.fillStyle = 'rgba(255, 255, 255, 0.05)';
      const pas = 64;
      for (let y = 0; y * pas < h; y++) for (let x = y % 2; x * pas < l; x += 2) c.fillRect(x * pas, y * pas, pas, pas);
      const lueur = c.createRadialGradient(l / 2, h / 2, 20, l / 2, h / 2, Math.max(l, h) * 0.6);
      lueur.addColorStop(0, 'rgba(255, 236, 190, 0.28)');
      lueur.addColorStop(1, 'rgba(24, 22, 48, 0.42)');
      c.fillStyle = lueur;
      c.fillRect(0, 0, l, h);
      const bord = 14;
      c.save();
      c.beginPath();
      c.rect(0, 0, l, h);
      c.rect(bord, bord, l - 2 * bord, h - 2 * bord);
      c.clip('evenodd');
      c.fillStyle = '#fff6e6';
      c.fillRect(0, 0, l, h);
      c.strokeStyle = '#ff5a6e';
      c.lineWidth = 16;
      for (let x = -h; x < l + h; x += 46) {
        c.beginPath();
        c.moveTo(x, h);
        c.lineTo(x + h, 0);
        c.stroke();
      }
      c.restore();
      // L'étoile, qui se balance et brille.
      const px = piece.x * l;
      const py = piece.y * h;
      const halo = c.createRadialGradient(px, py, 4, px, py, 48);
      halo.addColorStop(0, 'rgba(255, 226, 120, 0.65)');
      halo.addColorStop(1, 'rgba(255, 226, 120, 0)');
      disque(c, px, py, 48, 48, halo);
      c.save();
      c.translate(px, py);
      c.rotate(Math.sin(t * 2) * 0.25);
      etoile(c, 0, 0, 25 + Math.sin(t * 5) * 1.5, '#e09a1c');
      etoile(c, 0, -2, 21 + Math.sin(t * 5) * 1.5);
      c.restore();
      for (const v of [...voitures].sort((a, b) => a.y - b.y)) {
        const x = v.x * l;
        const y = v.y * h;
        disque(c, x + 5, y + 12, 46, 34, 'rgba(18, 14, 34, 0.35)');
        c.save();
        c.translate(x, y);
        c.rotate(v.cap);
        voiture(c, v.couleur, v.cheveux);
        c.restore();
        if (v !== moi) continue;
        // L'enfant dépasse de sa voiture, toujours droit.
        c.save();
        c.beginPath();
        c.rect(x - 60, y - 120, 120, 124);
        c.clip();
        bonhomme(c, image, x, y + 38, 96);
        c.restore();
      }
      eclats = eclats.filter((e) => (e.vie -= dt) > 0);
      for (const e of eclats) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        c.globalAlpha = Math.min(1, e.vie * 3);
        disque(c, e.x, e.y, 4, 4, e.couleur);
      }
      c.globalAlpha = 1;
    },
  };
}

// --- Trampoline ----------------------------------------------------------------------------
function trampoline(message: (t: string) => void, compte: () => void, image: HTMLImageElement | null): Jeu {
  let hauteur = 2;
  let record = 2;
  let t = 0;
  /** Où il en est de son saut : 0 sur la toile, 0,5 tout en haut, 1 de retour sur la toile. */
  let phase = 0;
  /** La hauteur du saut en cours : elle rejoint « hauteur » en douceur. */
  let elan = 2;
  let dejaTouche = false;
  const pres = (): boolean => phase < 0.12 || phase > 0.88;
  return {
    toucher() {
      // Bien tombé : près du bas du saut. Une seule fois par rebond.
      if (dejaTouche) return;
      dejaTouche = true;
      if (pres()) {
        hauteur = Math.min(8, hauteur + 1);
        bruitage.son('boing', 0.8);
        compte();
        if (hauteur > record) {
          record = hauteur;
          message(hauteur === 8 ? 'Tout là-haut, bravo !' : `Plus haut ! Hauteur ${hauteur}`);
        }
      } else {
        bruitage.son('boing-rate', 0.6);
      }
    },
    dessiner(c, l, h, dt) {
      t += dt;
      const avant = phase;
      phase = (phase + dt / (0.8 + elan * 0.12)) % 1;
      elan += (hauteur - elan) * Math.min(1, dt * 4);
      // Tout en haut, on peut de nouveau toucher pour le prochain rebond.
      if (avant < 0.5 && phase >= 0.5) dejaTouche = false;

      const ciel = c.createLinearGradient(0, 0, 0, h);
      ciel.addColorStop(0, '#4aa8f5');
      ciel.addColorStop(0.75, '#cdeefc');
      c.fillStyle = ciel;
      c.fillRect(0, 0, l, h);
      for (let i = 0; i < 4; i++) {
        const x = ((i * 0.31 * l + t * (6 + i * 2)) % (l + 200)) - 100;
        const y = h * (0.12 + ((i * 37) % 40) / 100);
        for (const [dx, dy, r] of [[-30, 6, 20], [0, 0, 28], [30, 7, 21], [8, 12, 26]] as const) disque(c, x + dx, y + dy, r, r * 0.8, 'rgba(255, 255, 255, 0.85)');
      }
      const sol = h - 64;
      disque(c, l * 0.18, sol + 60, l * 0.42, 130, '#8fd36a');
      disque(c, l * 0.85, sol + 70, l * 0.4, 120, '#7cc65b');
      c.fillStyle = '#6fbb4e';
      c.fillRect(0, sol + 22, l, h);
      // Les étoiles de la hauteur : allumées jusqu'au plus haut saut.
      for (let i = 1; i <= 8; i++) {
        const y = sol - 22 - (i * (h - 130)) / 8;
        etoile(c, l - 42, y, i <= record ? 16 : 13, i <= record ? '#ffc928' : 'rgba(255, 255, 255, 0.6)');
      }
      // Le trampoline : ses pieds, son cadre, sa toile qui s'enfonce quand il la touche.
      const saut = Math.sin(phase * Math.PI);
      const creux = Math.max(0, 1 - saut * 4) * 15;
      disque(c, l / 2, sol + 40, 168, 17, 'rgba(38, 70, 30, 0.3)');
      c.strokeStyle = '#6b6f86';
      c.lineWidth = 8;
      c.lineCap = 'round';
      for (const x of [-126, -60, 60, 126]) {
        c.beginPath();
        c.moveTo(l / 2 + x, sol + 6);
        c.lineTo(l / 2 + x * 1.05, sol + 40);
        c.stroke();
      }
      disque(c, l / 2, sol + 3, 160, 30, '#2f63c9');
      disque(c, l / 2, sol - 2, 158, 28, '#4c8dff');
      disque(c, l / 2, sol, 128, 20, '#29304d');
      if (pres()) disque(c, l / 2, sol, 128, 20, 'rgba(111, 226, 84, 0.75)');
      disque(c, l / 2, sol + creux * 0.5, 34 + (1 - saut) * 24, 7 + (1 - saut) * 3, 'rgba(0, 0, 0, 0.35)');
      // Lui : étiré quand il monte, tassé sur la toile.
      const y = sol + creux - (saut * (h - 190) * elan) / 8;
      const tasse = Math.max(0, 1 - saut * 5);
      bonhomme(c, image, l / 2, y, 122, 1 + tasse * 0.14, 1 - tasse * 0.2 + (1 - Math.abs(phase - 0.5) * 2) * 0.05);
    },
  };
}

// --- Palais des glaces : un labyrinthe ------------------------------------------------------
function labyrinthe(colonnes: number, lignes: number): boolean[][][] {
  // murs[y][x] = [haut, droite, bas, gauche] ; on creuse en profondeur.
  const murs = Array.from({ length: lignes }, () => Array.from({ length: colonnes }, () => [true, true, true, true]));
  const vu = Array.from({ length: lignes }, () => Array.from({ length: colonnes }, () => false));
  const pile: Array<[number, number]> = [[0, 0]];
  (vu[0] as boolean[])[0] = true;
  const DIRS: Array<[number, number, number, number]> = [
    [0, -1, 0, 2],
    [1, 0, 1, 3],
    [0, 1, 2, 0],
    [-1, 0, 3, 1],
  ];
  while (pile.length > 0) {
    const [x, y] = pile[pile.length - 1] as [number, number];
    const voisins = DIRS.filter(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < colonnes && ny < lignes && !vu[ny]?.[nx];
    });
    if (voisins.length === 0) {
      pile.pop();
      continue;
    }
    const [dx, dy, m, n] = voisins[Math.floor(Math.random() * voisins.length)] as [number, number, number, number];
    (murs[y]?.[x] as boolean[])[m] = false;
    (murs[y + dy]?.[x + dx] as boolean[])[n] = false;
    (vu[y + dy] as boolean[])[x + dx] = true;
    pile.push([x + dx, y + dy]);
  }
  return murs;
}

function glaces(message: (t: string) => void, compte: () => void, image: HTMLImageElement | null): Jeu {
  let colonnes = 5;
  let lignes = 4;
  let murs = labyrinthe(colonnes, lignes);
  let moi = { x: 0, y: 0 };
  /** Où on le dessine : il glisse jusqu'à sa case. */
  let vu = { x: 0, y: 0 };
  let t = 0;
  const taille = (l: number, h: number): { case_: number; ox: number; oy: number } => {
    const case_ = Math.min((l - 40) / colonnes, (h - 40) / lignes);
    return { case_, ox: (l - case_ * colonnes) / 2, oy: (h - case_ * lignes) / 2 };
  };
  return {
    toucher(x, y, l, h) {
      const { case_, ox, oy } = taille(l, h);
      const cx = Math.floor((x - ox) / case_);
      const cy = Math.floor((y - oy) / case_);
      const dx = cx - moi.x;
      const dy = cy - moi.y;
      if (Math.abs(dx) + Math.abs(dy) !== 1) return;
      const m = dy === -1 ? 0 : dx === 1 ? 1 : dy === 1 ? 2 : 3;
      if (murs[moi.y]?.[moi.x]?.[m]) {
        bruitage.son('mur', 0.6);
        return;
      }
      moi = { x: cx, y: cy };
      bruitage.son('pas', 0.5);
      if (cx === colonnes - 1 && cy === lignes - 1) {
        bruitage.finDeManche();
        message('Bravo, tu as trouvé la sortie ! Un palais plus grand t’attend.');
        compte();
        colonnes = Math.min(9, colonnes + 1);
        lignes = Math.min(6, lignes + (colonnes % 2));
        murs = labyrinthe(colonnes, lignes);
        moi = { x: 0, y: 0 };
        vu = { x: 0, y: 0 };
      }
    },
    dessiner(c, l, h, dt) {
      t += dt;
      vu.x += (moi.x - vu.x) * Math.min(1, dt * 12);
      vu.y += (moi.y - vu.y) * Math.min(1, dt * 12);
      c.fillStyle = '#d3e9f7';
      c.fillRect(0, 0, l, h);
      const { case_, ox, oy } = taille(l, h);
      for (let y = 0; y < lignes; y++) {
        for (let x = 0; x < colonnes; x++) {
          const px = ox + x * case_;
          const py = oy + y * case_;
          c.fillStyle = (x + y) % 2 === 0 ? '#c4e6fa' : '#d9f1fd';
          c.fillRect(px, py, case_, case_);
          // Un reflet passe sur les miroirs.
          const reflet = ((t * 0.35 + (x + y) * 0.13) % 2) * case_ * 1.6 - case_ * 0.3;
          c.save();
          c.beginPath();
          c.rect(px, py, case_, case_);
          c.clip();
          c.fillStyle = 'rgba(255, 255, 255, 0.4)';
          c.beginPath();
          c.moveTo(px + reflet, py);
          c.lineTo(px + reflet + case_ * 0.22, py);
          c.lineTo(px + reflet - case_ * 0.18, py + case_);
          c.lineTo(px + reflet - case_ * 0.4, py + case_);
          c.fill();
          c.restore();
          // Les cases où l'on peut aller s'éclairent.
          const dx = x - moi.x;
          const dy = y - moi.y;
          if (Math.abs(dx) + Math.abs(dy) === 1) {
            const m = dy === -1 ? 0 : dx === 1 ? 1 : dy === 1 ? 2 : 3;
            if (!murs[moi.y]?.[moi.x]?.[m]) {
              c.fillStyle = 'rgba(111, 207, 74, 0.35)';
              c.fillRect(px + 4, py + 4, case_ - 8, case_ - 8);
            }
          }
        }
      }
      // Les murs de verre, par-dessus le sol : un trait épais, et son arête claire.
      const murs_ = new Path2D();
      for (let y = 0; y < lignes; y++) {
        for (let x = 0; x < colonnes; x++) {
          const px = ox + x * case_;
          const py = oy + y * case_;
          const [haut, droite, bas, gauche] = murs[y]?.[x] ?? [];
          if (haut) murs_.moveTo(px, py), murs_.lineTo(px + case_, py);
          if (droite) murs_.moveTo(px + case_, py), murs_.lineTo(px + case_, py + case_);
          if (bas) murs_.moveTo(px, py + case_), murs_.lineTo(px + case_, py + case_);
          if (gauche) murs_.moveTo(px, py), murs_.lineTo(px, py + case_);
        }
      }
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(40, 60, 110, 0.22)';
      c.lineWidth = 10;
      c.save();
      c.translate(3, 5);
      c.stroke(murs_);
      c.restore();
      c.strokeStyle = '#5b6fb0';
      c.lineWidth = 10;
      c.stroke(murs_);
      c.strokeStyle = '#b9d2ff';
      c.lineWidth = 3.5;
      c.stroke(murs_);
      const ex = ox + (colonnes - 0.5) * case_;
      const ey = oy + (lignes - 0.5) * case_;
      const r = case_ * (0.31 + Math.sin(t * 4) * 0.015);
      etoile(c, ex, ey + 2, r * 1.14, '#e09a1c');
      etoile(c, ex, ey, r);
      const mx = ox + (vu.x + 0.5) * case_;
      const my = oy + (vu.y + 0.5) * case_;
      disque(c, mx, my + case_ * 0.36, case_ * 0.2, case_ * 0.06, 'rgba(30, 40, 80, 0.3)');
      // Un petit pas quand il avance.
      const marche = Math.hypot(moi.x - vu.x, moi.y - vu.y);
      bonhomme(c, image, mx, my + case_ * 0.38 - Math.abs(Math.sin(marche * Math.PI)) * case_ * 0.08, case_ * 0.86);
    },
  };
}

/** Ouvre un stand de détente ; se résout quand l'enfant revient à la fête. portrait : l'image de son
 *  personnage, dans sa tenue du moment. */
export function jouerDetente(id: IdDetente, suivi: SuiviDetente, portrait?: string): Promise<void> {
  return new Promise((fini) => {
    const fond = document.createElement('div');
    fond.className = 'vitrine-fond';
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
    const toile = document.createElement('canvas');
    toile.className = 'detente-toile';
    const retour = document.createElement('button');
    retour.type = 'button';
    retour.className = 'bouton-principal';
    retour.textContent = 'Retour à la fête';
    const scene = document.createElement('div');
    scene.className = 'detente-scene';
    scene.append(toile, cadeau);
    carte.append(titre, consigne, objectif, scene, retour);
    fond.append(carte);
    document.body.append(fond);

    const message = (t: string): void => {
      consigne.textContent = t;
    };
    const image = portrait ? Object.assign(new Image(), { src: portrait }) : null;
    const jeu = id === 'autos' ? autos(message, compte, image) : id === 'trampoline' ? trampoline(message, compte, image) : id === 'chaises' ? depuisManege(chaises, compte, image) : glaces(message, compte, image);
    const c = toile.getContext('2d');
    let actif = true;
    let avant = performance.now();
    const boucle = (maintenant: number): void => {
      if (!actif || !c) return;
      const dt = Math.min(0.05, (maintenant - avant) / 1000);
      avant = maintenant;
      const echelle = Math.min(window.devicePixelRatio, 2);
      const l = toile.clientWidth;
      const h = toile.clientHeight;
      if (toile.width !== Math.round(l * echelle) || toile.height !== Math.round(h * echelle)) {
        toile.width = Math.round(l * echelle);
        toile.height = Math.round(h * echelle);
      }
      c.setTransform(echelle, 0, 0, echelle, 0, 0);
      jeu.dessiner(c, l, h, dt);
      requestAnimationFrame(boucle);
    };
    requestAnimationFrame(boucle);
    const pointeur = (e: PointerEvent): void => {
      const r = toile.getBoundingClientRect();
      jeu.toucher(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    };
    toile.addEventListener('pointerdown', pointeur);
    toile.addEventListener('pointermove', (e) => {
      if (id === 'autos' && e.buttons > 0) pointeur(e);
      if (jeu.doigt && e.buttons > 0) {
        const r = toile.getBoundingClientRect();
        jeu.doigt(true, e.clientX - r.left, e.clientY - r.top, r.width, r.height);
      }
    });
    // Le doigt levé (jeux où l'on garde appuyé).
    const lever = (e: PointerEvent): void => {
      const r = toile.getBoundingClientRect();
      jeu.doigt?.(false, e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    };
    toile.addEventListener('pointerup', lever);
    toile.addEventListener('pointercancel', lever);
    toile.addEventListener('pointerleave', lever);
    retour.addEventListener('click', () => {
      bruitage.touche();
      actif = false;
      window.clearTimeout(finCadeau);
      fond.remove();
      fini();
    });
  });
}
