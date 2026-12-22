// La lumière du moment : le plein jour, le doré de fin d'après-midi, le soir bleuté avec ses lampes.
// Elle suit l'heure de la tablette et la saison (l'hiver, le soleil se couche vers 17 h). Le soir
// reste clair : on doit toujours bien voir où l'on va et lire ce qui est écrit.

export interface Lumiere {
  soleil: number;
  force: number;
  ciel: number;
  terre: number;
  douce: number;
  brume: number;
  /** 0 : lampes éteintes ; 1 : allumées. */
  lampes: number;
}

const JOUR: Lumiere = { soleil: 0xffedd4, force: 3.5, ciel: 0xeaf4ff, terre: 0xdcefc6, douce: 0.85, brume: 0xcfeeff, lampes: 0 };
const JOUR_HIVER: Lumiere = { soleil: 0xfff3e4, force: 2.75, ciel: 0xd9e6ff, terre: 0xe8eef8, douce: 1.0, brume: 0xdfe9f5, lampes: 0 };
const DORE: Lumiere = { soleil: 0xffc58a, force: 3.0, ciel: 0xe9def2, terre: 0xe8d8c4, douce: 0.95, brume: 0xf6dfcf, lampes: 0.35 };
const SOIR: Lumiere = { soleil: 0xb4c2ff, force: 1.25, ciel: 0xa9b8ee, terre: 0x9aa4cc, douce: 1.55, brume: 0x8c9bcb, lampes: 1 };
const NUIT: Lumiere = { soleil: 0xa3b4ff, force: 1.05, ciel: 0x91a2e0, terre: 0x828dbb, douce: 1.4, brume: 0x6f7fb4, lampes: 1 };

/** Le lever et le coucher du soleil en France, au milieu de chaque mois (heure de la montre). */
const LEVER = [8.6, 7.9, 7.0, 7.2, 6.3, 5.9, 6.2, 6.8, 7.5, 8.2, 7.9, 8.6];
const COUCHER = [17.4, 18.2, 18.9, 20.7, 21.4, 21.9, 21.8, 21.0, 20.0, 18.9, 17.2, 16.9];

const melangeCouleur = (a: number, b: number, t: number): number => {
  const c = (d: number): number => Math.round(((a >> d) & 255) + (((b >> d) & 255) - ((a >> d) & 255)) * t) << d;
  return c(16) | c(8) | c(0);
};
function melanger(a: Lumiere, b: Lumiere, t: number): Lumiere {
  const n = (x: number, y: number): number => x + (y - x) * t;
  return {
    soleil: melangeCouleur(a.soleil, b.soleil, t),
    force: n(a.force, b.force),
    ciel: melangeCouleur(a.ciel, b.ciel, t),
    terre: melangeCouleur(a.terre, b.terre, t),
    douce: n(a.douce, b.douce),
    brume: melangeCouleur(a.brume, b.brume, t),
    lampes: n(a.lampes, b.lampes),
  };
}

/** La lumière à cette heure (13,5 = 13 h 30), ce mois-ci (0 : janvier). */
export function lumiereDe(heure: number, mois: number, hiver: boolean): Lumiere {
  const jour = hiver ? JOUR_HIVER : JOUR;
  const lever = LEVER[mois] ?? 7;
  const coucher = COUCHER[mois] ?? 19;
  const etapes: Array<[number, Lumiere]> = [
    [lever - 0.8, NUIT],
    [lever - 0.2, SOIR],
    [lever + 0.4, DORE],
    [lever + 1.3, jour],
    [coucher - 1.4, jour],
    [coucher - 0.4, DORE],
    [coucher + 0.5, SOIR],
    [coucher + 3, NUIT],
  ];
  if (heure <= etapes[0]![0]) return NUIT;
  for (let i = 1; i < etapes.length; i++) {
    const [h1, a] = etapes[i - 1]!;
    const [h2, b] = etapes[i]!;
    if (heure <= h2) return melanger(a, b, (heure - h1) / (h2 - h1));
  }
  return NUIT;
}

/** L'heure de la tablette, en heures décimales. */
export const heureDe = (d: Date): number => d.getHours() + d.getMinutes() / 60;
