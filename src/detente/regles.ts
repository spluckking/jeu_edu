// Les règles des quatre manèges de la fête, en mètres et en secondes, sans rien de dessiné : la
// conduite des autos tamponneuses, le rebond du trampoline, le labyrinthe du palais des glaces, le
// vol des chaises. Pas d'échec, pas de chrono, rien n'est jamais retiré.

type Hasard = () => number;
const borner = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

// --- Les autos tamponneuses ------------------------------------------------------------------------

export interface Auto {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Vers où elle regarde (0 : vers +z). */
  cap: number;
  /** Juste après un choc : 1, puis redescend à 0 (elle tangue). */
  secousse: number;
}
export type EvenementAutos = { quoi: 'choc' | 'etoile'; x: number; z: number };

/** De quoi tient une auto (de son milieu au bord), et à partir d'où deux autos se touchent. */
export const RAYON_AUTO = 1.2;
const CONTACT = 2.15;
const ATTRAPE = 1.75;

export class PisteAutos {
  /** La première est celle de l'enfant. */
  readonly autos: Auto[];
  etoile: { x: number; z: number };
  private but: { x: number; z: number };
  private calme = 0;

  /** Une piste de l mètres sur p, son milieu en (0, 0). */
  constructor(
    readonly l: number,
    readonly p: number,
    private readonly hasard: Hasard,
    nombre = 4,
  ) {
    this.autos = Array.from({ length: nombre }, (_, i) => ({
      x: (((i + 0.5) / nombre) * 0.8 - 0.4) * l,
      z: (i % 2 ? 0.2 : -0.2) * p,
      vx: (hasard() - 0.5) * 5,
      vz: (hasard() - 0.5) * 5,
      cap: 0,
      secousse: 0,
    }));
    const moi = this.autos[0]!;
    moi.vx = moi.vz = 0;
    this.but = { x: moi.x, z: moi.z };
    this.etoile = { x: l * 0.2, z: p * 0.1 };
  }

  viser(x: number, z: number): void {
    this.but = { x: borner(x, -this.l / 2, this.l / 2), z: borner(z, -this.p / 2, this.p / 2) };
  }

  maj(dt: number): EvenementAutos[] {
    const evenements: EvenementAutos[] = [];
    const moi = this.autos[0]!;
    // La mienne va vers le doigt ; la même conduite quel que soit le nombre d'images par seconde.
    const frein = 0.94 ** (dt * 60);
    moi.vx = (moi.vx + (this.but.x - moi.x) * 4.6 * dt) * frein;
    moi.vz = (moi.vz + (this.but.z - moi.z) * 4.6 * dt) * frein;
    const bx = this.l / 2 - RAYON_AUTO;
    const bz = this.p / 2 - RAYON_AUTO;
    for (const a of this.autos) {
      a.x += a.vx * dt;
      a.z += a.vz * dt;
      a.secousse = Math.max(0, a.secousse - dt * 1.8);
      if (Math.abs(a.x) > bx) {
        a.x = borner(a.x, -bx, bx);
        a.vx = -Math.sign(a.x) * Math.abs(a.vx) * (a === moi ? 0.3 : 1);
      }
      if (Math.abs(a.z) > bz) {
        a.z = borner(a.z, -bz, bz);
        a.vz = -Math.sign(a.z) * Math.abs(a.vz) * (a === moi ? 0.3 : 1);
      }
      // Elle tourne vers où elle va, sans pivoter d'un coup.
      if (Math.hypot(a.vx, a.vz) > 0.35) {
        const d = Math.atan2(a.vx, a.vz) - a.cap;
        a.cap += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 7);
      }
    }
    this.calme -= dt;
    for (let i = 0; i < this.autos.length; i++) {
      for (let k = i + 1; k < this.autos.length; k++) {
        const a = this.autos[i]!;
        const b = this.autos[k]!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz) || 0.001;
        if (d > CONTACT) continue;
        const nx = dx / d;
        const nz = dz / d;
        // Elles s'écartent, et repartent chacune de son côté.
        const recul = (CONTACT - d) / 2;
        a.x -= nx * recul;
        a.z -= nz * recul;
        b.x += nx * recul;
        b.z += nz * recul;
        const approche = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (approche <= 0) continue;
        const elan = approche * 0.8 + 1.2;
        a.vx -= nx * elan;
        a.vz -= nz * elan;
        b.vx += nx * elan;
        b.vz += nz * elan;
        a.secousse = b.secousse = 1;
        if (i === 0 && this.calme <= 0) {
          this.calme = 0.5;
          evenements.push({ quoi: 'choc', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
        }
      }
    }
    // Les autres ne s'arrêtent jamais tout à fait, ni ne s'emballent.
    for (const a of this.autos.slice(1)) {
      const allure = Math.hypot(a.vx, a.vz) || 0.001;
      const k = borner(allure, 1.5, 4.2) / allure;
      a.vx *= k;
      a.vz *= k;
    }
    if (Math.hypot(this.etoile.x - moi.x, this.etoile.z - moi.z) < ATTRAPE) {
      evenements.push({ quoi: 'etoile', ...this.etoile });
      this.etoile = this.nouvelleEtoile(moi);
    }
    return evenements;
  }

  /** Jamais juste devant lui : il y a toujours un petit trajet à faire. */
  private nouvelleEtoile(moi: Auto): { x: number; z: number } {
    let place = this.etoile;
    for (let i = 0; i < 12; i++) {
      place = { x: (this.hasard() - 0.5) * (this.l - 3.4), z: (this.hasard() - 0.5) * (this.p - 3.4) };
      if (Math.hypot(place.x - moi.x, place.z - moi.z) > 4) break;
    }
    return place;
  }
}

// --- Le trampoline ---------------------------------------------------------------------------------

export const HAUTEUR_MAX = 8;

export class Rebond {
  /** La hauteur visée, de 2 à 8 ; elle ne redescend jamais. */
  hauteur = 2;
  record = 2;
  /** Où il en est de son saut : 0 sur la toile, 0,5 tout en haut, 1 de retour sur la toile. */
  phase = 0;
  /** La hauteur du saut en cours : elle rejoint « hauteur » en douceur. */
  elan = 2;
  private dejaTouche = false;

  /** Le bon moment pour toucher : près de la toile. */
  pres(): boolean {
    return this.phase < 0.12 || this.phase > 0.88;
  }

  /** Une seule fois par rebond ; null si ce toucher ne compte pas. */
  toucher(): 'reussi' | 'record' | 'rate' | null {
    if (this.dejaTouche) return null;
    this.dejaTouche = true;
    if (!this.pres()) return 'rate';
    this.hauteur = Math.min(HAUTEUR_MAX, this.hauteur + 1);
    if (this.hauteur <= this.record) return 'reussi';
    this.record = this.hauteur;
    return 'record';
  }

  /** Vrai à l'instant où il retombe sur la toile. */
  maj(dt: number): boolean {
    const avant = this.phase;
    const suite = avant + dt / (0.8 + this.elan * 0.12);
    this.phase = suite % 1;
    this.elan += (this.hauteur - this.elan) * Math.min(1, dt * 4);
    // Tout en haut, on peut de nouveau toucher pour le prochain rebond.
    if (avant < 0.5 && this.phase >= 0.5) this.dejaTouche = false;
    return suite >= 1;
  }

  /** À quelle hauteur il est, de 0 (la toile) à 8. */
  altitude(): number {
    return Math.sin(this.phase * Math.PI) * this.elan;
  }
}

// --- Le palais des glaces --------------------------------------------------------------------------

/** Les murs de chaque case : [haut, droite, bas, gauche]. */
export type Murs = boolean[][][];
const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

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

export class Palais {
  colonnes = 5;
  lignes = 4;
  murs: Murs;
  moi = { x: 0, y: 0 };

  constructor(private readonly hasard: Hasard) {
    this.murs = labyrinthe(this.colonnes, this.lignes, hasard);
  }

  /** Les cases où il peut aller d'un pas. */
  ouvertes(): Array<{ x: number; y: number }> {
    return DIRS.filter((_, m) => !this.murs[this.moi.y]![this.moi.x]![m]).map(([dx, dy]) => ({ x: this.moi.x + dx, y: this.moi.y + dy }));
  }

  /** Un pas vers cette case ; null si elle n'est pas à côté. */
  aller(x: number, y: number): 'pas' | 'mur' | 'sortie' | null {
    const m = DIRS.findIndex(([dx, dy]) => dx === x - this.moi.x && dy === y - this.moi.y);
    if (m < 0) return null;
    if (this.murs[this.moi.y]![this.moi.x]![m]) return 'mur';
    this.moi = { x, y };
    return x === this.colonnes - 1 && y === this.lignes - 1 ? 'sortie' : 'pas';
  }

  /** Le palais d'après, un peu plus grand. */
  suivant(): void {
    this.colonnes = Math.min(9, this.colonnes + 1);
    this.lignes = Math.min(6, this.lignes + (this.colonnes % 2));
    this.murs = labyrinthe(this.colonnes, this.lignes, this.hasard);
    this.moi = { x: 0, y: 0 };
  }
}

// --- Les chaises volantes --------------------------------------------------------------------------

export interface Ballon {
  /** À combien de mètres devant lui, le long du tour. */
  loin: number;
  y: number;
  phase: number;
  couleur: number;
}

export class VolDesChaises {
  y = 4.6;
  vy = 0;
  ballons: Ballon[] = [];
  private prochain = 0.5;
  static readonly BAS = 1.8;
  static readonly HAUT = 9.2;
  /** À quelle allure les ballons arrivent (m/s). */
  static readonly ALLURE = 4.8;

  constructor(
    private readonly hasard: Hasard,
    private readonly couleurs: number,
  ) {}

  /** La hauteur d'un ballon, qui flotte doucement. */
  static hauteur(b: Ballon, t: number): number {
    return b.y + 0.28 * Math.sin(t * 2 + b.phase);
  }

  /** Appuyer fait monter, lâcher fait descendre. Rend les ballons éclatés à cet instant. */
  maj(dt: number, appui: boolean, t: number): Ballon[] {
    this.vy = borner((this.vy + (appui ? 22 : -14) * dt) * Math.exp(-1.2 * dt), -7.6, 8.4);
    this.y += this.vy * dt;
    if (this.y < VolDesChaises.BAS || this.y > VolDesChaises.HAUT) {
      this.y = borner(this.y, VolDesChaises.BAS, VolDesChaises.HAUT);
      this.vy = 0;
    }
    this.prochain -= dt;
    if (this.prochain <= 0) {
      this.prochain = 0.7 + this.hasard() * 0.6;
      this.ballons.push({ loin: 21, y: 2.2 + this.hasard() * 6.6, phase: this.hasard() * 6, couleur: Math.floor(this.hasard() * this.couleurs) });
    }
    const eclates: Ballon[] = [];
    this.ballons = this.ballons.filter((b) => {
      b.loin -= VolDesChaises.ALLURE * dt;
      if (Math.hypot(b.loin, VolDesChaises.hauteur(b, t) - this.y) < 1.25) {
        eclates.push(b);
        return false;
      }
      return b.loin > -5;
    });
    return eclates;
  }
}
