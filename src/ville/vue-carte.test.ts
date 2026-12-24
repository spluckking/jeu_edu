import { describe, expect, it } from 'vitest';
import { borner, centrer, entreDeux, etiquettesVisibles, glisser, grouper, zoomEntier, zoomer } from './vue-carte.ts';

const plan = { l: 3000, h: 2000 };
const fenetre = { l: 800, h: 600 };
const zoom = { min: zoomEntier(plan, fenetre), max: 1 };

describe('la vue de la carte', () => {
  it('ne sort jamais de la ville, même lancée très loin', () => {
    expect(borner({ k: 0.5, x: 900, y: 900 }, plan, fenetre, zoom)).toEqual({ k: 0.5, x: 0, y: 0 });
    expect(borner({ k: 0.5, x: -9000, y: -9000 }, plan, fenetre, zoom)).toEqual({ k: 0.5, x: 800 - 1500, y: 600 - 1000 });
  });

  it('montre toute la ville au plus loin, au milieu de la fenêtre', () => {
    const v = borner({ k: 0.01, x: 0, y: 0 }, plan, fenetre, zoom);
    expect(v.k).toBeCloseTo(800 / 3000);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo((600 - 2000 * v.k) / 2);
  });

  it('zoome autour des doigts : l’endroit touché ne bouge pas', () => {
    const v = { k: 0.4, x: -120, y: -60 };
    const doigt = { x: 250, y: 410 };
    const endroit = (w: typeof v): number[] => [(doigt.x - w.x) / w.k, (doigt.y - w.y) / w.k];
    const apres = zoomer(v, 1.6, doigt, zoom);
    expect(apres.k).toBeCloseTo(0.64);
    endroit(apres).forEach((n, i) => expect(n).toBeCloseTo(endroit(v)[i]!));
    // Arrivé au plus près, pincer encore ne déplace pas la carte.
    expect(zoomer({ k: 1, x: -120, y: -60 }, 2, doigt, zoom)).toEqual({ k: 1, x: -120, y: -60 });
  });

  it('va d’un endroit à l’autre en partant et en arrivant au bon endroit', () => {
    const a = centrer({ x: 500, y: 500 }, 0.4, fenetre);
    const b = centrer({ x: 2000, y: 1500 }, 0.8, fenetre);
    for (const [t, but] of [[0, a], [1, b]] as const) {
      const v = entreDeux(a, b, t, fenetre);
      expect(v.k).toBeCloseTo(but.k);
      expect(v.x).toBeCloseTo(but.x);
      expect(v.y).toBeCloseTo(but.y);
    }
  });

  it('ralentit après un coup de doigt', () => {
    const un = glisser({ k: 1, x: 0, y: 0 }, { x: 2, y: -1 }, 16);
    expect(un.vue.x).toBeCloseTo(32);
    expect(un.vue.y).toBeCloseTo(-16);
    expect(Math.abs(un.vitesse.x)).toBeLessThan(2);
  });
});

describe('les repères et les noms', () => {
  it('réunit les quêtes au même endroit, sans en perdre', () => {
    const g = grouper([{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 10, y: 5 }, { x: 0, y: 0 }], 48);
    expect(g).toEqual([[0, 2, 3], [1]]);
  });

  it('sépare en zoomant deux quêtes voisines', () => {
    const a = [{ x: 0, y: 0 }, { x: 30, y: 0 }];
    expect(grouper(a, 48)).toHaveLength(1);
    expect(grouper(a.map((p) => ({ x: p.x * 2, y: 0 })), 48)).toHaveLength(2);
  });

  it('cache un nom qui en chevauche un autre, plus important', () => {
    const nom = { l: 100, h: 24 };
    expect(etiquettesVisibles([{ x: 0, y: 0, ...nom }, { x: 60, y: 4, ...nom }, { x: 60, y: 60, ...nom }])).toEqual([true, false, true]);
    // Un repère de quête posé là passe avant tous les noms.
    expect(etiquettesVisibles([{ x: 0, y: 0, ...nom }], [{ x: 10, y: 10, l: 40, h: 60 }])).toEqual([false]);
  });
});
