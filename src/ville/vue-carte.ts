// Les calculs de la carte, sans affichage : la glisser, zoomer autour des doigts, ne jamais sortir
// de la ville, réunir les quêtes trop proches et choisir les noms de lieux qui tiennent à l'écran.

/** Ce qu'on voit de la carte. Un point p de l'image est à l'écran en p × k + (x, y). */
export interface Vue {
  /** Pixels d'écran par pixel de l'image. */
  k: number;
  x: number;
  y: number;
}
export interface Taille {
  l: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}
export interface Zoom {
  min: number;
  max: number;
}

const entre = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

/** De quoi voir toute la ville dans la fenêtre. */
export const zoomEntier = (plan: Taille, fenetre: Taille): number => Math.min(fenetre.l / plan.l, fenetre.h / plan.h);

/** La même vue, sans sortir de la ville ; plus petite que la fenêtre, la ville est au milieu. */
export function borner(v: Vue, plan: Taille, fenetre: Taille, zoom: Zoom): Vue {
  const k = entre(v.k, zoom.min, zoom.max);
  const axe = (t: number, taille: number, place: number): number => (taille <= place ? (place - taille) / 2 : entre(t, place - taille, 0));
  return { k, x: axe(v.x, plan.l * k, fenetre.l), y: axe(v.y, plan.h * k, fenetre.h) };
}

/** Zoome en gardant sous le doigt (ou entre les deux doigts) le même endroit de la ville. */
export function zoomer(v: Vue, facteur: number, doigt: Point, zoom: Zoom): Vue {
  const k = entre(v.k * facteur, zoom.min, zoom.max);
  const f = k / v.k;
  return { k, x: doigt.x - (doigt.x - v.x) * f, y: doigt.y - (doigt.y - v.y) * f };
}

/** La vue qui met ce point de l'image au milieu de la fenêtre. */
export const centrer = (p: Point, k: number, fenetre: Taille): Vue => ({ k, x: fenetre.l / 2 - p.x * k, y: fenetre.h / 2 - p.y * k });

/** Entre deux vues, à l'instant t (0 à 1) : le zoom avance régulièrement, et le milieu de la fenêtre va
 *  tout droit d'un endroit à l'autre. */
export function entreDeux(a: Vue, b: Vue, t: number, fenetre: Taille): Vue {
  const k = a.k * (b.k / a.k) ** t;
  const milieu = (v: Vue): Point => ({ x: (fenetre.l / 2 - v.x) / v.k, y: (fenetre.h / 2 - v.y) / v.k });
  const [m, n] = [milieu(a), milieu(b)];
  return centrer({ x: m.x + (n.x - m.x) * t, y: m.y + (n.y - m.y) * t }, k, fenetre);
}

/** Réunit les points à moins de `distance` du premier de leur groupe : leurs repères se
 *  cacheraient. Renvoie les numéros des points, groupe par groupe, dans l'ordre reçu. */
export function grouper(points: readonly Point[], distance: number): number[][] {
  const groupes: number[][] = [];
  points.forEach((p, i) => {
    const g = groupes.find(([premier]) => Math.hypot(points[premier!]!.x - p.x, points[premier!]!.y - p.y) < distance);
    if (g) g.push(i);
    else groupes.push([i]);
  });
  return groupes;
}

/** Un nom de lieu à l'écran : son milieu, sa largeur et sa hauteur. */
export interface Etiquette extends Point, Taille {}

/** Les noms qui tiennent sans se chevaucher ni passer sur un obstacle (un repère de quête) ; les
 *  premiers de la liste passent d'abord. */
export function etiquettesVisibles(noms: readonly Etiquette[], obstacles: readonly Etiquette[] = [], marge = 4): boolean[] {
  const posees = [...obstacles];
  return noms.map((n) => {
    const libre = posees.every((p) => Math.abs(p.x - n.x) >= (p.l + n.l) / 2 + marge || Math.abs(p.y - n.y) >= (p.h + n.h) / 2 + marge);
    if (libre) posees.push(n);
    return libre;
  });
}

/** Où finit la carte lancée d'un coup de doigt, `dt` millisecondes plus tard : elle ralentit vite. */
export function glisser(v: Vue, vitesse: Point, dt: number): { vue: Vue; vitesse: Point } {
  const frein = Math.exp(-dt / 260);
  return { vue: { k: v.k, x: v.x + vitesse.x * dt, y: v.y + vitesse.y * dt }, vitesse: { x: vitesse.x * frein, y: vitesse.y * frein } };
}
