// Les chaises volantes : les ballons arrivent en files qui dessinent des lignes, des vagues, des
// marches ; il faut suivre leur trait en montant et en descendant. Plus tard, des nuages gris entre
// les files : ils font rebondir, sans rien retirer.

import { avance, type Niveau } from './niveau.ts';

type Hasard = () => number;
const borner = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export interface Ballon {
  /** À combien de mètres devant lui, le long du tour. */
  loin: number;
  y: number;
  phase: number;
  couleur: number;
  file: number;
  /** Le dernier de la file, doré. */
  dore: boolean;
  /** Passé derrière lui sans être touché. */
  passe: boolean;
}
export interface Nuage {
  loin: number;
  y: number;
  touche: boolean;
}
interface File {
  total: number;
  pris: number;
  /** Ceux qui sont passés, pris ou non. */
  passes: number;
}
export type EvenementChaises = { quoi: 'ballon'; ballon: Ballon; suite: number } | { quoi: 'file'; ballon: Ballon } | { quoi: 'nuage'; nuage: Nuage };

/** D'où viennent les ballons, en mètres le long du tour. */
const DEPART = 21;

/** Les traits des files, de -1 (en bas) à 1 (en haut). t : de 0 à 1. */
const TRAITS: ReadonlyArray<(t: number) => number> = [
  () => 0,
  (t) => t * 2 - 1,
  (t) => Math.sin(t * Math.PI * 2),
  (t) => Math.sin(t * Math.PI) * 2 - 1,
  (t) => (t < 0.34 ? -1 : t < 0.67 ? 0 : 1),
  (t) => Math.sin(t * Math.PI * 3),
];

export class VolDesChaises {
  y = 4.6;
  vy = 0;
  ballons: Ballon[] = [];
  nuages: Nuage[] = [];
  /** Ballons éclatés d'affilée. */
  suite = 0;
  private readonly files = new Map<number, File>();
  private numero = 0;
  /** Ce qui reste à parcourir avant la prochaine file. */
  private avant = 3;
  /** La hauteur où finit la dernière file : la suivante part de là. */
  private fin = 5;
  private touches = 0;
  static readonly BAS = 1.8;
  static readonly HAUT = 9.2;

  constructor(
    private readonly hasard: Hasard,
    private readonly couleurs: number,
    private readonly niveau: Niveau,
  ) {}

  /** À quelle allure les ballons arrivent (m/s). */
  get allure(): number {
    return 4.6 + avance(this.niveau.valeur) * 3;
  }

  /** La hauteur d'un ballon, qui flotte doucement. */
  static hauteur(b: { y: number; phase: number }, t: number): number {
    return b.y + 0.16 * Math.sin(t * 2 + b.phase);
  }

  private poserFile(): void {
    const n = this.niveau.valeur;
    const nombre = Math.min(10, 5 + Math.floor(n / 2.5));
    const pas = 1.9;
    const sortes = Math.min(TRAITS.length, 2 + Math.floor(n / 2));
    const k = this.numero < sortes ? this.numero : Math.floor(this.hasard() * sortes);
    const trait = TRAITS[k]!;
    const sens = this.hasard() < 0.5 ? -1 : 1;
    // La pente reste à la portée de la nacelle : au plus tant de mètres par seconde.
    const pente = 1.6 + avance(n) * 2.6;
    let raide = 0;
    for (let i = 1; i < nombre; i++) raide = Math.max(raide, Math.abs(trait(i / (nombre - 1)) - trait((i - 1) / (nombre - 1))));
    const ampleur = Math.min(3.1, raide ? (pente * pas) / this.allure / raide : 0);
    const depart = sens * trait(0) * ampleur;
    const milieu = borner(this.fin + (this.hasard() - 0.5) * (2 + avance(n) * 3) - depart, 2.6 + ampleur, 8.6 - ampleur);
    const couleur = Math.floor(this.hasard() * this.couleurs);
    const file = ++this.numero;
    this.files.set(file, { total: nombre, pris: 0, passes: 0 });
    for (let i = 0; i < nombre; i++) this.ballons.push({ loin: DEPART + i * pas, y: milieu + sens * trait(i / (nombre - 1)) * ampleur, phase: i * 0.5, couleur, file, dore: i === nombre - 1, passe: false });
    this.fin = milieu + sens * trait(1) * ampleur;
    const longueur = (nombre - 1) * pas;
    const trou = 7 - avance(n) * 1.5;
    this.avant = longueur + trou;
    if (n >= 4) {
      // Un nuage dans le trou, à la hauteur de la nacelle : il faut l'éviter, puis revenir.
      const haut = this.fin > 5.5 ? this.fin + 0.9 : this.fin - 0.9;
      this.nuages.push({ loin: DEPART + longueur + trou * 0.5, y: borner(haut, 2, 9), touche: false });
    }
  }

  /** Appuyer fait monter, lâcher fait descendre. */
  maj(dt: number, appui: boolean, t: number): EvenementChaises[] {
    const evenements: EvenementChaises[] = [];
    this.vy = borner((this.vy + (appui ? 22 : -14) * dt) * Math.exp(-1.2 * dt), -7.6, 8.4);
    this.y += this.vy * dt;
    if (this.y < VolDesChaises.BAS || this.y > VolDesChaises.HAUT) {
      this.y = borner(this.y, VolDesChaises.BAS, VolDesChaises.HAUT);
      this.vy = 0;
    }
    const v = this.allure * dt;
    this.avant -= v;
    if (this.avant <= 0) this.poserFile();
    const portee = 1.3 - avance(this.niveau.valeur) * 0.25;
    this.ballons = this.ballons.filter((b) => {
      b.loin -= v;
      const f = this.files.get(b.file);
      if (Math.hypot(b.loin, VolDesChaises.hauteur(b, t) - this.y) < portee) {
        this.suite++;
        evenements.push({ quoi: 'ballon', ballon: b, suite: this.suite });
        if (f) {
          f.pris++;
          f.passes++;
          if (f.pris === f.total) evenements.push({ quoi: 'file', ballon: b });
        }
        this.finir(b.file);
        return false;
      }
      if (b.loin < -5) return false;
      if (b.loin < -portee && !b.passe) {
        b.passe = true;
        this.suite = 0;
        if (f) f.passes++;
        this.finir(b.file);
      }
      return true;
    });
    this.nuages = this.nuages.filter((n) => {
      n.loin -= v;
      if (!n.touche && Math.abs(n.loin) < 1.3 && Math.abs(n.y - this.y) < 1.15) {
        n.touche = true;
        this.touches++;
        // Doux comme un coussin : il renvoie de l'autre côté.
        this.vy = this.y >= n.y ? 6 : -6;
        evenements.push({ quoi: 'nuage', nuage: n });
      }
      return n.loin > -6;
    });
    return evenements;
  }

  private finir(id: number): void {
    const f = this.files.get(id);
    if (!f || f.passes < f.total) return;
    this.files.delete(id);
    this.niveau.noter(f.pris / f.total - Math.min(0.2, this.touches * 0.1));
    this.touches = 0;
  }
}
