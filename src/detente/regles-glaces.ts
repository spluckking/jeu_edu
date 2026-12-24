// Le palais des glaces : un labyrinthe avec, petit à petit, plusieurs chemins, des clés à trouver,
// du sol qui glisse et des portes de couleur qu'un bouton ouvre et ferme. Chaque palais est essayé
// par le programme avant d'être montré : il a toujours une solution, et on connaît la plus courte.

import { avance, type Niveau } from './niveau.ts';

type Hasard = () => number;

/** Les murs de chaque case : [haut, droite, bas, gauche]. */
export type Murs = boolean[][][];
const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
export interface Case {
  x: number;
  y: number;
}
/** Une porte entre une case et sa voisine de droite (1) ou du dessous (2). */
export interface Porte extends Case {
  cote: 1 | 2;
  /** La position du bouton qui l'ouvre : 0 (au départ) ou 1. */
  ouverte: 0 | 1;
}
export interface Plan {
  colonnes: number;
  lignes: number;
  murs: Murs;
  cles: Case[];
  glace: boolean[][];
  portes: Porte[];
  boutons: Case[];
}
interface Etat extends Case {
  /** Les clés prises, une par bit. */
  cles: number;
  bouton: 0 | 1;
}

/** Un labyrinthe creusé en profondeur : un chemin, et un seul, mène d'une case à une autre. */
export function labyrinthe(colonnes: number, lignes: number, hasard: Hasard): Murs {
  const murs: Murs = Array.from({ length: lignes }, () => Array.from({ length: colonnes }, () => [true, true, true, true]));
  const vu = new Set(['0,0']);
  const pile: Array<[number, number]> = [[0, 0]];
  while (pile.length) {
    const [x, y] = pile[pile.length - 1]!;
    const choix = [0, 1, 2, 3].filter((m) => {
      const [nx, ny] = [x + DIRS[m]![0], y + DIRS[m]![1]];
      return nx >= 0 && ny >= 0 && nx < colonnes && ny < lignes && !vu.has(`${nx},${ny}`);
    });
    if (!choix.length) {
      pile.pop();
      continue;
    }
    const m = choix[Math.floor(hasard() * choix.length)]!;
    const [nx, ny] = [x + DIRS[m]![0], y + DIRS[m]![1]];
    murs[y]![x]![m] = false;
    murs[ny]![nx]![(m + 2) % 4] = false;
    vu.add(`${nx},${ny}`);
    pile.push([nx, ny]);
  }
  return murs;
}

const arrivee = (p: Plan): Case => ({ x: p.colonnes - 1, y: p.lignes - 1 });
const estArrivee = (p: Plan, c: Case): boolean => c.x === p.colonnes - 1 && c.y === p.lignes - 1;
const toutes = (p: Plan): number => (1 << p.cles.length) - 1;

/** Peut-on passer de cette case dans cette direction, avec le bouton dans cette position ? */
export function passe(p: Plan, c: Case, m: number, bouton: 0 | 1): boolean {
  if (p.murs[c.y]![c.x]![m]) return false;
  const [x, y] = m === 3 ? [c.x - 1, c.y] : m === 0 ? [c.x, c.y - 1] : [c.x, c.y];
  const cote = m === 1 || m === 3 ? 1 : 2;
  const porte = p.portes.find((q) => q.x === x && q.y === y && q.cote === cote);
  return !porte || porte.ouverte === bouton;
}

/** Un pas dans cette direction, glissade comprise : les cases traversées et l'état d'arrivée. */
export function pas(p: Plan, e: Etat, m: number): { etat: Etat; chemin: Case[] } | null {
  if (!passe(p, e, m, e.bouton)) return null;
  const chemin: Case[] = [];
  let { x, y, cles, bouton } = e;
  do {
    x += DIRS[m]![0];
    y += DIRS[m]![1];
    chemin.push({ x, y });
    p.cles.forEach((c, i) => {
      if (c.x === x && c.y === y) cles |= 1 << i;
    });
    if (p.boutons.some((b) => b.x === x && b.y === y)) bouton = bouton ? 0 : 1;
  } while (p.glace[y]![x] && passe(p, { x, y }, m, bouton));
  return { etat: { x, y, cles, bouton }, chemin };
}

const cle = (e: Etat): number => (((e.y * 16 + e.x) * 16 + e.cles) << 1) | e.bouton;

/** Le plus court chemin jusqu'à la sortie, en directions ; null s'il n'y en a pas. */
export function solution(p: Plan, depart: Etat): number[] | null {
  const vu = new Map<number, { avant: number; m: number } | null>([[cle(depart), null]]);
  const file: Etat[] = [depart];
  for (let i = 0; i < file.length; i++) {
    const e = file[i]!;
    if (estArrivee(p, e) && e.cles === toutes(p)) {
      const chemin: number[] = [];
      for (let k = vu.get(cle(e)); k; k = vu.get(k.avant)) chemin.unshift(k.m);
      return chemin;
    }
    for (let m = 0; m < 4; m++) {
      const s = pas(p, e, m)?.etat;
      if (!s || vu.has(cle(s))) continue;
      vu.set(cle(s), { avant: cle(e), m });
      file.push(s);
    }
  }
  return null;
}

/** Vrai si, de partout où l'on peut arriver, la sortie reste possible : on n'est jamais coincé. */
function sansPiege(p: Plan): boolean {
  const vus = new Map<number, number>([[cle(DEPART), 0]]);
  const file: Etat[] = [DEPART];
  const avant: number[][] = [[]];
  const bons: number[] = [];
  for (let i = 0; i < file.length; i++) {
    const e = file[i]!;
    if (estArrivee(p, e) && e.cles === toutes(p)) bons.push(i);
    for (let m = 0; m < 4; m++) {
      const s = pas(p, e, m)?.etat;
      if (!s) continue;
      let k = vus.get(cle(s));
      if (k === undefined) {
        k = file.push(s) - 1;
        vus.set(cle(s), k);
        avant.push([]);
      }
      avant[k]!.push(i);
    }
  }
  // On remonte depuis la sortie : tout le monde doit être atteint.
  const atteints = new Set(bons);
  for (const i of atteints) for (const a of avant[i]!) atteints.add(a);
  return atteints.size === file.length;
}

const DEPART: Etat = { x: 0, y: 0, cles: 0, bouton: 0 };

/** Un palais au hasard, de cette difficulté ; pas forcément faisable. */
function auHasard(n: number, debout: boolean, hasard: Hasard): Plan {
  const long = Math.min(9, 5 + Math.floor(n / 2.6));
  const court = Math.min(6, 4 + Math.floor(n / 4));
  const [colonnes, lignes] = debout ? [court, long] : [long, court];
  const murs = labyrinthe(colonnes, lignes, hasard);
  const place = (): Case => ({ x: Math.floor(hasard() * colonnes), y: Math.floor(hasard() * lignes) });
  const ouvrir = (c: Case, m: 1 | 2): void => {
    const [dx, dy] = DIRS[m];
    murs[c.y]![c.x]![m] = false;
    murs[c.y + dy]![c.x + dx]![m + 2 === 4 ? 0 : 3] = false;
  };
  const dedans = (c: Case, m: 1 | 2): boolean => (m === 1 ? c.x < colonnes - 1 : c.y < lignes - 1);
  // Quelques murs en moins : plusieurs chemins, et un choix à faire.
  for (let i = 0; i < (n < 2 ? 0 : 1 + Math.floor(n / 3)); i++) {
    const c = place();
    const m = hasard() < 0.5 ? 1 : 2;
    if (dedans(c, m)) ouvrir(c, m);
  }
  const prises = new Set(['0,0', `${colonnes - 1},${lignes - 1}`]);
  const libre = (): Case => {
    for (let i = 0; i < 40; i++) {
      const c = place();
      if (prises.has(`${c.x},${c.y}`)) continue;
      prises.add(`${c.x},${c.y}`);
      return c;
    }
    return { x: 1, y: 0 };
  };
  const cles = Array.from({ length: n < 2 ? 0 : n < 6 ? 1 : n < 10 ? 2 : 3 }, libre);
  const boutons = n < 7 ? [] : [libre()];
  const portes: Porte[] = [];
  for (let i = 0; boutons.length && i < 60 && portes.length < 2 + Math.floor(n / 4); i++) {
    const c = place();
    const m = hasard() < 0.5 ? 1 : 2;
    if (!dedans(c, m) || murs[c.y]![c.x]![m] || portes.some((q) => q.x === c.x && q.y === c.y && q.cote === m)) continue;
    portes.push({ ...c, cote: m, ouverte: portes.length % 2 ? 0 : 1 });
  }
  const glace = Array.from({ length: lignes }, () => Array.from({ length: colonnes }, () => false));
  const voulues = n < 4 ? 0 : Math.round(colonnes * lignes * (0.14 + avance(n) * 0.2));
  for (let i = 0; i < voulues; i++) {
    const c = place();
    if (!prises.has(`${c.x},${c.y}`)) glace[c.y]![c.x] = true;
  }
  return { colonnes, lignes, murs, cles, glace, portes, boutons };
}

/** Combien de temps sans se rapprocher avant qu'un indice s'allume (s). */
const PATIENCE = 16;

export class Palais {
  plan: Plan;
  etat: Etat = { ...DEPART };
  /** La longueur du plus court chemin. */
  court = 1;
  private pas = 0;
  private duree = 0;
  private mieux = 0;
  private bloque = 0;
  private aides = 0;

  /** debout : l'écran est plus haut que large, le palais aussi. */
  constructor(
    private readonly hasard: Hasard,
    private readonly niveau: Niveau,
    private readonly debout = false,
  ) {
    this.plan = this.nouveau();
  }

  private nouveau(): Plan {
    const n = this.niveau.valeur;
    const vise = 7 + n * 1.8;
    let [bon, ecart]: [Plan | null, number] = [null, Infinity];
    for (let i = 0; i < 400 && (i < 40 || !bon); i++) {
      const p = auHasard(n, this.debout, this.hasard);
      const s = solution(p, DEPART);
      if (!s || !sansPiege(p)) continue;
      // Une porte ou un bouton doivent servir : sinon ils encombrent.
      const inutile = p.boutons.length && solution({ ...p, boutons: [] }, DEPART) ? 4 : 0;
      const e = Math.abs(s.length - vise) + inutile;
      if (e < ecart) [bon, ecart, this.court] = [p, e, s.length];
    }
    // Jamais de palais sans issue : au pire, un labyrinthe tout simple.
    if (!bon) {
      bon = auHasard(1, this.debout, this.hasard);
      this.court = solution(bon, DEPART)?.length ?? 1;
    }
    this.etat = { ...DEPART };
    this.pas = this.duree = this.bloque = this.aides = 0;
    this.mieux = this.court;
    return bon;
  }

  get sortieOuverte(): boolean {
    return this.etat.cles === toutes(this.plan);
  }

  /** Les cases où il peut aller d'un pas. */
  ouvertes(): Case[] {
    return DIRS.flatMap(([dx, dy], m) => (passe(this.plan, this.etat, m, this.etat.bouton) ? [{ x: this.etat.x + dx, y: this.etat.y + dy }] : []));
  }

  /** Un pas vers cette case, si elle est sur sa ligne ou sa colonne ; null sinon. */
  aller(x: number, y: number): { quoi: 'pas' | 'sortie'; chemin: Case[]; cle: boolean; bouton: boolean; glisse: boolean } | 'mur' | null {
    const [dx, dy] = [Math.sign(x - this.etat.x), Math.sign(y - this.etat.y)];
    const m = DIRS.findIndex(([a, b]) => a === dx && b === dy);
    if (m < 0) return null;
    const s = pas(this.plan, this.etat, m);
    if (!s) return 'mur';
    const avant = this.etat;
    this.etat = s.etat;
    this.pas++;
    const reste = solution(this.plan, this.etat)?.length ?? 0;
    if (reste < this.mieux) {
      this.mieux = reste;
      this.bloque = 0;
    }
    const sortie = estArrivee(this.plan, s.etat) && this.sortieOuverte;
    if (sortie) {
      // Le chemin compte, et un peu le temps mis à le trouver ; un indice, et le suivant sera plus doux.
      const chemin = (1.25 * this.court) / this.pas;
      const temps = (4 + this.court * 1.5) / this.duree;
      this.niveau.noter(Math.min(this.aides ? 0.5 / this.aides : 1, chemin, Math.max(0.5, temps)));
    }
    return { quoi: sortie ? 'sortie' : 'pas', chemin: s.chemin, cle: s.etat.cles !== avant.cles, bouton: s.etat.bouton !== avant.bouton, glisse: s.chemin.length > 1 };
  }

  /** Le temps passe ; rend les prochaines cases à montrer quand il cherche depuis longtemps. */
  maj(dt: number): Case[] | null {
    this.duree += dt;
    this.bloque += dt;
    if (this.bloque < PATIENCE) return null;
    this.bloque = 0;
    this.aides++;
    let e = this.etat;
    const cases: Case[] = [];
    for (const m of (solution(this.plan, e) ?? []).slice(0, 3)) {
      const s = pas(this.plan, e, m)!;
      cases.push(...s.chemin);
      e = s.etat;
    }
    return cases;
  }

  suivant(): void {
    this.plan = this.nouveau();
  }

  get sortie(): Case {
    return arrivee(this.plan);
  }
}
