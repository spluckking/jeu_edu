// Les autos tamponneuses, en mètres et en secondes, sans rien de dessiné. Des étoiles se posent en
// figure sur la piste ; les autres autos viennent en prendre, et il faut les tamponner pour qu'elles
// les lâchent. Rien n'est jamais perdu : une étoile prise se récupère toujours.

import { avance, type Niveau } from './niveau.ts';

type Hasard = () => number;
const borner = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export interface Auto {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Vers où elle regarde (0 : vers +z). */
  cap: number;
  /** Juste après un choc : 1, puis redescend à 0 (elle tangue). */
  secousse: number;
  /** Combien d'étoiles elle transporte. */
  butin: number;
  /** Étourdie par un choc : elle ne prend rien pendant ce temps (s). */
  sonnee: number;
  but: { x: number; z: number };
}
export interface Etoile {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Le temps qu'elle vole, juste lâchée : personne ne l'attrape. */
  vol: number;
  /** Le temps où seul l'enfant peut la prendre. */
  gardee: number;
}
/** Une plaque à flèches qui lance l'auto, dans le sens de son cap. */
export interface Plaque {
  x: number;
  z: number;
  cap: number;
}
export type EvenementAutos =
  | { quoi: 'choc' | 'turbo'; x: number; z: number }
  | { quoi: 'etoile'; x: number; z: number; suite: number }
  | { quoi: 'volee' | 'lachee'; x: number; z: number; auto: number }
  | { quoi: 'figure'; x: number; z: number };

/** De quoi tient une auto (de son milieu au bord), et à partir d'où deux autos se touchent. */
export const RAYON_AUTO = 1.2;
const CONTACT = 2.15;
const ATTRAPE = 1.55;
/** L'allure de l'auto de l'enfant (m/s) ; les autres vont toujours moins vite. */
const ALLURE = 7.6;
/** À partir de quel élan un choc fait lâcher les étoiles (m/s) : presque toujours. */
const CHOC_FRANC = 0.5;

/** Les figures que dessinent les étoiles, dans un carré de -1 à 1. t : de 0 à 1 le long du trait. */
const FIGURES: ReadonlyArray<(t: number) => [number, number]> = [
  (t) => [t * 1.7 - 0.85, 0],
  (t) => [Math.cos(Math.PI * (1 - t)) * 0.85, 0.45 - Math.sin(Math.PI * t) * 0.9],
  (t) => [t * 1.7 - 0.85, Math.sin(t * Math.PI * 2) * 0.6],
  (t) => [Math.cos(t * Math.PI * 1.75) * 0.8, Math.sin(t * Math.PI * 1.75) * 0.75],
  (t) => [t * 1.7 - 0.85, (Math.round(t * 4) % 2 ? 0.7 : -0.7)],
];

export class PisteAutos {
  /** La première est celle de l'enfant. */
  readonly autos: Auto[];
  etoiles: Etoile[] = [];
  plaques: Plaque[] = [];
  /** Combien d'étoiles d'affilée, sans traîner. */
  suite = 0;
  /** L'élan d'une plaque, qui s'épuise : 1, puis 0. */
  turbo = 0;
  private but: { x: number; z: number };
  private calme = 0;
  private depuis = 9;
  private duree = 0;
  private attendu = 1;
  private numero = 0;
  private rang = 0;
  private pause = 0;
  /** Combien d'étoiles les autres peuvent encore prendre dans cette figure : la partie de chasse finit toujours. */
  private aPrendre = 0;

  /** Une piste de l mètres sur p, son milieu en (0, 0). */
  constructor(
    readonly l: number,
    readonly p: number,
    private readonly hasard: Hasard,
    private readonly niveau: Niveau,
    nombre = 4,
  ) {
    this.autos = Array.from({ length: nombre }, (_, i) => {
      const x = (((i + 0.5) / nombre) * 0.8 - 0.4) * l;
      const z = (i % 2 ? 0.2 : -0.2) * p;
      return { x, z, vx: 0, vz: 0, cap: 0, secousse: 0, butin: 0, sonnee: 1, but: { x: -x, z: -z } };
    });
    this.but = { x: this.autos[0]!.x, z: this.autos[0]!.z };
    this.poserFigure();
  }

  viser(x: number, z: number): void {
    this.but = { x: borner(x, -this.l / 2, this.l / 2), z: borner(z, -this.p / 2, this.p / 2) };
  }

  /** Combien d'étoiles les autres autos peuvent avoir prises en même temps. */
  get voleesAuPlus(): number {
    return Math.max(0, Math.min(4, Math.ceil((this.niveau.valeur - 1) * 0.5)));
  }

  private poserFigure(): void {
    const n = this.niveau.valeur;
    const moi = this.autos[0]!;
    const nombre = Math.min(9, 4 + Math.floor(n / 2));
    const figure = FIGURES[Math.min(FIGURES.length - 1, this.rang) % FIGURES.length]!;
    // D'abord dans l'ordre, de la plus simple à la plus tordue ; ensuite au hasard.
    const f = this.rang < FIGURES.length ? figure : FIGURES[Math.floor(this.hasard() * FIGURES.length)]!;
    this.rang++;
    const [lx, lz] = [this.l / 2 - 1.5, this.p / 2 - 1.5];
    const tourne = this.hasard() < 0.5;
    const miroir = this.hasard() < 0.5 ? -1 : 1;
    let points = Array.from({ length: nombre }, (_, i) => {
      const [x, z] = f(i / (nombre - 1));
      return tourne ? { x: z * miroir * lx, z: x * lz } : { x: x * lx, z: z * miroir * lz };
    });
    const loin = (p: { x: number; z: number }): number => Math.hypot(p.x - moi.x, p.z - moi.z);
    if (loin(points[nombre - 1]!) < loin(points[0]!)) points = points.reverse();
    this.etoiles = points.map((p) => ({ id: ++this.numero, ...p, vx: 0, vz: 0, vol: 0.5, gardee: Math.max(1.5, 5 - n * 0.35) }));
    // Le temps d'un bon trajet, que personne ne voit : il sert à régler le niveau.
    let trajet = loin(points[0]!);
    for (let i = 1; i < nombre; i++) trajet += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z);
    this.attendu = 2 + trajet / (3.2 + avance(n) * 1.6);
    this.duree = 0;
    this.aPrendre = Math.min(7, Math.ceil((n - 1) * 0.65));
    this.plaques = [];
    if (n >= 4)
      for (const c of n >= 8 ? [-1, 1] : [this.hasard() < 0.5 ? -1 : 1]) {
        const debout = this.p > this.l;
        this.plaques.push(debout ? { x: c * this.l * 0.33, z: 0, cap: c > 0 ? 0 : Math.PI } : { x: 0, z: c * this.p * 0.33, cap: (c * Math.PI) / 2 });
      }
  }

  maj(dt: number): EvenementAutos[] {
    const evenements: EvenementAutos[] = [];
    const moi = this.autos[0]!;
    this.duree += dt;
    this.depuis += dt;
    if (this.depuis > 2.2) this.suite = 0;
    this.turbo = Math.max(0, this.turbo - dt * 1.5);
    // La mienne va vers le doigt ; la même conduite quel que soit le nombre d'images par seconde.
    // Elle file franchement, et ne ralentit que tout près : on peut rattraper une auto qui se sauve.
    const loin = Math.hypot(this.but.x - moi.x, this.but.z - moi.z) || 1;
    const voulue = Math.min(ALLURE + this.turbo * 5, loin * 3.2) / loin;
    const k = 1 - Math.exp(-dt * 4.2);
    moi.vx += ((this.but.x - moi.x) * voulue - moi.vx) * k;
    moi.vz += ((this.but.z - moi.z) * voulue - moi.vz) * k;
    this.autos.forEach((a, i) => i > 0 && this.conduire(a, dt));
    for (const a of this.autos) this.avancer(a, dt, a === moi);
    this.tamponner(dt, evenements);
    for (const p of this.plaques) {
      if (this.turbo > 0.3 || Math.hypot(p.x - moi.x, p.z - moi.z) > 1.1) continue;
      this.turbo = 1;
      moi.vx += Math.sin(p.cap) * 9;
      moi.vz += Math.cos(p.cap) * 9;
      evenements.push({ quoi: 'turbo', x: p.x, z: p.z });
    }
    this.ramasser(dt, evenements);
    // Toutes ramassées, y compris celles qu'on avait prises : la figure d'après.
    if (!this.etoiles.length && this.autos.every((a) => !a.butin)) {
      if (this.pause <= 0) {
        this.pause = 1.1;
        this.niveau.noter(Math.min(1, (0.5 * this.attendu) / this.duree));
        evenements.push({ quoi: 'figure', x: moi.x, z: moi.z });
      }
      this.pause -= dt;
      if (this.pause <= 0) this.poserFigure();
    }
    return evenements;
  }

  /** Une autre auto : elle va prendre une étoile, se sauve si elle en porte, ou se promène. */
  private conduire(a: Auto, dt: number): void {
    const moi = this.autos[0]!;
    const n = this.niveau.valeur;
    a.sonnee = Math.max(0, a.sonnee - dt);
    const prises = this.autos.reduce((s, x) => s + x.butin, 0);
    let presse = 0.6;
    const libre = this.aPrendre > 0 && a.sonnee <= 0 && a.butin < 3 && prises < this.voleesAuPlus ? this.etoiles.filter((e) => e.gardee <= 0) : [];
    if (libre.length) {
      const e = libre.reduce((m, x) => (Math.hypot(x.x - a.x, x.z - a.z) < Math.hypot(m.x - a.x, m.z - a.z) ? x : m));
      a.but = { x: e.x, z: e.z };
      presse = 1;
    } else if (a.butin && Math.hypot(moi.x - a.x, moi.z - a.z) < 3 + n * 0.22) {
      // Elle s'écarte de l'enfant, sans rester collée au bord.
      const d = Math.hypot(a.x - moi.x, a.z - moi.z) || 1;
      a.but = { x: borner(a.x + ((a.x - moi.x) / d) * 4 - a.x * 0.35, -this.l / 2 + 1.5, this.l / 2 - 1.5), z: borner(a.z + ((a.z - moi.z) / d) * 4 - a.z * 0.35, -this.p / 2 + 1.5, this.p / 2 - 1.5) };
      presse = 0.9;
    } else if (Math.hypot(a.but.x - a.x, a.but.z - a.z) < 1.2) a.but = { x: (this.hasard() - 0.5) * (this.l - 3), z: (this.hasard() - 0.5) * (this.p - 3) };
    const d = Math.hypot(a.but.x - a.x, a.but.z - a.z) || 1;
    const voulue = (2.2 + avance(n) * 3.2) * presse * (a.sonnee > 0 ? 0.25 : 1);
    const k = 1 - Math.exp(-dt * (a.sonnee > 0 ? 1.2 : 2.6));
    a.vx += (((a.but.x - a.x) / d) * voulue - a.vx) * k;
    a.vz += (((a.but.z - a.z) / d) * voulue - a.vz) * k;
  }

  private avancer(a: Auto, dt: number, moi: boolean): void {
    const bx = this.l / 2 - RAYON_AUTO;
    const bz = this.p / 2 - RAYON_AUTO;
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    a.secousse = Math.max(0, a.secousse - dt * 1.8);
    if (Math.abs(a.x) > bx) {
      a.x = borner(a.x, -bx, bx);
      a.vx = -Math.sign(a.x) * Math.abs(a.vx) * (moi ? 0.3 : 0.7);
    }
    if (Math.abs(a.z) > bz) {
      a.z = borner(a.z, -bz, bz);
      a.vz = -Math.sign(a.z) * Math.abs(a.vz) * (moi ? 0.3 : 0.7);
    }
    // Elle tourne vers où elle va, sans pivoter d'un coup.
    if (Math.hypot(a.vx, a.vz) > 0.35) {
      const d = Math.atan2(a.vx, a.vz) - a.cap;
      a.cap += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 7);
    }
  }

  private tamponner(dt: number, evenements: EvenementAutos[]): void {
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
        const [ma, mb] = i === 0 ? [0.55, 1.35] : [1, 1];
        a.vx -= nx * elan * ma;
        a.vz -= nz * elan * ma;
        b.vx += nx * elan * mb;
        b.vz += nz * elan * mb;
        a.secousse = b.secousse = 1;
        if (i !== 0) continue;
        if (approche > CHOC_FRANC || this.turbo > 0) {
          b.sonnee = 1.8;
          if (b.butin) {
            evenements.push({ quoi: 'lachee', x: b.x, z: b.z, auto: k });
            for (let e = 0; e < b.butin; e++) {
              const angle = Math.atan2(nx, nz) + (e - (b.butin - 1) / 2) * 0.9;
              this.etoiles.push({ id: ++this.numero, x: b.x, z: b.z, vx: Math.sin(angle) * 6, vz: Math.cos(angle) * 6, vol: 0.45, gardee: 3.5 });
            }
            b.butin = 0;
          }
        }
        if (this.calme > 0) continue;
        this.calme = 0.5;
        evenements.push({ quoi: 'choc', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
      }
    }
  }

  private ramasser(dt: number, evenements: EvenementAutos[]): void {
    const moi = this.autos[0]!;
    const [bx, bz] = [this.l / 2 - 0.9, this.p / 2 - 0.9];
    this.etoiles = this.etoiles.filter((e) => {
      e.vol = Math.max(0, e.vol - dt);
      e.gardee = Math.max(0, e.gardee - dt);
      e.x = borner(e.x + e.vx * dt, -bx, bx);
      e.z = borner(e.z + e.vz * dt, -bz, bz);
      const f = Math.exp(-dt * 3.5);
      e.vx *= f;
      e.vz *= f;
      if (e.vol > 0) return true;
      if (Math.hypot(e.x - moi.x, e.z - moi.z) < ATTRAPE) {
        this.suite++;
        this.depuis = 0;
        evenements.push({ quoi: 'etoile', x: e.x, z: e.z, suite: this.suite });
        return false;
      }
      if (e.gardee > 0 || this.aPrendre <= 0) return true;
      const qui = this.autos.findIndex((a, i) => i > 0 && a.sonnee <= 0 && a.butin < 3 && Math.hypot(e.x - a.x, e.z - a.z) < 1.2);
      if (qui < 0 || this.autos.reduce((s, a) => s + a.butin, 0) >= this.voleesAuPlus) return true;
      this.autos[qui]!.butin++;
      this.aPrendre--;
      evenements.push({ quoi: 'volee', x: e.x, z: e.z, auto: qui });
      return false;
    });
  }
}
