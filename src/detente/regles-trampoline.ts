// Le trampoline : toucher au bon moment pour monter, et, une fois assez haut, faire des figures en
// glissant le doigt comme les flèches. Une figure manquée ne coûte rien : on retombe et on réessaie.

import type { Niveau } from './niveau.ts';

export const HAUTEUR_MAX = 12;
/** À partir de cette hauteur, il a le temps de faire des figures. */
export const HAUTEUR_FIGURES = 4;
export type Sens = 'haut' | 'droite' | 'bas' | 'gauche';
export const SENS: readonly Sens[] = ['haut', 'droite', 'bas', 'gauche'];
/** Une manche, pour régler le niveau : ce nombre de sauts à figures. */
const MANCHE = 3;

export class Rebond {
  /** La hauteur visée ; elle ne redescend jamais. */
  hauteur = 2;
  record = 2;
  /** Où il en est de son saut : 0 sur la toile, 0,5 tout en haut, 1 de retour sur la toile. */
  phase = 0;
  /** La hauteur du saut en cours : elle rejoint « hauteur » en douceur. */
  elan = 2;
  /** Les flèches à suivre pendant ce saut, et combien sont faites. */
  fleches: Sens[] = [];
  faites = 0;
  /** Combien de sauts à figures réussis à la suite. */
  suite = 0;
  private dejaTouche = false;
  private notes: number[] = [];

  constructor(
    private readonly hasard: () => number,
    private readonly niveau: Niveau,
  ) {}

  /** Le bon moment pour toucher, de plus en plus près de la toile. */
  private get marge(): number {
    return 0.14 - (this.niveau.valeur - 1) * 0.0045;
  }

  pres(): boolean {
    return this.phase < this.marge || this.phase > 1 - this.marge;
  }

  /** Combien de temps dure un saut (s) : plus il monte, plus il a le temps. */
  get duree(): number {
    return 0.85 + this.elan * 0.13;
  }

  /** Une seule fois par rebond ; null si ce toucher ne compte pas (en l'air, il commence une figure). */
  toucher(): 'reussi' | 'record' | 'rate' | null {
    if (this.dejaTouche) return null;
    if (!this.pres()) {
      if (this.phase < 0.7) return null;
      this.dejaTouche = true;
      return 'rate';
    }
    this.dejaTouche = true;
    this.hauteur = Math.min(HAUTEUR_MAX, this.hauteur + 1);
    if (this.hauteur <= this.record) return 'reussi';
    this.record = this.hauteur;
    return 'record';
  }

  /** Le doigt glisse en l'air. « finie » : la dernière flèche du saut. */
  glisser(sens: Sens): 'bien' | 'finie' | 'autre' | null {
    const voulu = this.fleches[this.faites];
    if (!voulu) return null;
    if (sens !== voulu) return 'autre';
    this.faites++;
    if (this.faites < this.fleches.length) return 'bien';
    this.suite++;
    return 'finie';
  }

  /** Vrai à l'instant où il retombe sur la toile. */
  maj(dt: number): boolean {
    const avant = this.phase;
    const suite = avant + dt / this.duree;
    this.phase = suite % 1;
    this.elan += (this.hauteur - this.elan) * Math.min(1, dt * 4);
    // Tout en haut, on peut de nouveau toucher pour le prochain rebond.
    if (avant < 0.5 && this.phase >= 0.5) this.dejaTouche = false;
    if (suite < 1) return false;
    if (this.fleches.length) {
      if (this.faites < this.fleches.length) this.suite = 0;
      this.notes.push(this.faites === this.fleches.length ? 1 : (this.faites / this.fleches.length) * 0.6);
      if (this.notes.length === MANCHE) {
        this.niveau.noter(this.notes.reduce((a, b) => a + b, 0) / MANCHE);
        this.notes = [];
      }
    }
    this.faites = 0;
    this.fleches = this.elan > HAUTEUR_FIGURES - 0.5 ? this.nouvelles() : [];
    return true;
  }

  private nouvelles(): Sens[] {
    const n = this.niveau.valeur;
    // Pas plus que ce qu'on a le temps de faire : 0,42 s par flèche au moins.
    const nombre = Math.min(1 + Math.floor((n - 1) / 2.4), Math.floor((this.duree * 0.78) / 0.42), 4);
    // Au début, deux sens seulement ; les quatre ensuite.
    const choix = n < 3 ? SENS.filter((_, i) => i % 2) : SENS;
    return Array.from({ length: Math.max(1, nombre) }, () => choix[Math.floor(this.hasard() * choix.length)]!);
  }

  /** À quelle hauteur il est, en crans (0 : la toile). */
  altitude(): number {
    return Math.sin(this.phase * Math.PI) * this.elan;
  }
}
