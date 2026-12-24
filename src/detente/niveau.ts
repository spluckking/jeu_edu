// Le niveau d'un manège, de 1 à 12, réglé tout seul d'après ce que l'enfant réussit. Il ne le voit
// jamais. Après chaque petite manche, une note de 0 à 1 : facile, le manège se corse, et de plus en
// plus vite quand tout réussit ; difficile, il redevient plus doux. Le but : environ 80 % de réussite.

export const NIVEAU_MAX = 12;
const borner = (n: number): number => Math.min(NIVEAU_MAX, Math.max(1, n));

export class Niveau {
  private elan = 0.5;
  private rates = 0;
  private exact: number;

  constructor(
    depart = 1,
    /** Prévenu à chaque changement, pour la sauvegarde. */
    private readonly changer: (n: number) => void = () => {},
  ) {
    this.exact = borner(Number.isFinite(depart) ? depart : 1);
  }

  /** Le niveau entier, celui qui règle le manège. */
  get valeur(): number {
    return Math.floor(this.exact);
  }

  /** La note d'une petite manche : 1, tout réussi sans peine ; 0, rien. */
  noter(note: number): void {
    if (note >= 0.8) {
      this.exact = borner(this.exact + this.elan);
      this.elan = Math.min(1.5, this.elan + 0.25);
      this.rates = 0;
    } else if (note >= 0.5) {
      // Juste comme il faut : on reste là, et on montera moins vite.
      this.elan = 0.5;
      this.rates = 0;
    } else {
      this.elan = 0.5;
      this.rates++;
      this.exact = borner(this.exact - (this.rates > 1 ? 1.5 : 0.75));
    }
    this.changer(Math.round(this.exact * 100) / 100);
  }
}

/** Où l'on en est entre le niveau 1 (0) et le niveau 12 (1). */
export const avance = (niveau: number): number => (borner(niveau) - 1) / (NIVEAU_MAX - 1);
