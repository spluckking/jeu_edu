import { describe, expect, it } from 'vitest';
import { DISTANCE, TANGAGE } from '../scene/suivi.ts';
import { coupe, profil, silhouette, silhouetteDArbre, voirATravers, type Point3 } from './cache-vue.ts';

/** Une boîte de deux triangles par face : aucun sommet ailleurs qu'aux coins, comme un grand mur. */
function boite(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): { sommets: number[]; index: number[] } {
  const sommets = [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1];
  const index = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 4, 7, 0, 7, 3, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7];
  return { sommets, index };
}
const maison = (() => {
  const b = boite(-3, 3, 0, 5, -2, 2);
  return silhouette(b.sommets, b.index);
})();
/** La caméra de promenade, pour un personnage à cet endroit. */
const camera = (h: Point3): Point3 => ({ x: h.x, y: 0.8 + Math.sin(TANGAGE) * DISTANCE, z: h.z + Math.cos(TANGAGE) * DISTANCE });
const vu = (x: number, z: number, deja = false, s = maison): boolean => {
  const h = { x, y: 0.06, z };
  return voirATravers(s, h, camera(h), deja);
};

describe('ce qui cache le personnage', () => {
  it('derrière la maison (au nord), on voit à travers', () => {
    expect(vu(0, -3)).toBe(true);
    expect(vu(2, -5)).toBe(true);
  });

  it('devant, à côté, ou assez loin derrière, la maison reste pleine', () => {
    expect(vu(0, 3)).toBe(false);
    expect(vu(4, -3)).toBe(false);
    expect(vu(0, -12)).toBe(false);
  });

  it('au bord, elle ne clignote pas : elle reste transparente tant qu’un bout est caché', () => {
    expect(vu(3.3, -3)).toBe(false);
    expect(vu(3.3, -3, true)).toBe(true);
    expect(vu(4, -3, true)).toBe(false);
  });

  it('un grand mur sans sommet au milieu cache quand même', () => {
    expect(maison.plein(0, 2.5, 2)).toBe(true);
    expect(coupe(maison, { x: 0, y: 1, z: -4 }, { x: 0, y: 1, z: 6 })).toBe(true);
  });

  it('sous une arche, rien n’est caché ; plus loin derrière, la poutre cache', () => {
    const poutre = boite(-3, 3, 3.4, 4.6, -0.3, 0.3);
    const arche = silhouette(poutre.sommets, poutre.index);
    expect(vu(0, 0, false, arche)).toBe(false);
    expect(vu(0, -5, false, arche)).toBe(true);
  });

  it('un arbre cache derrière son feuillage, à sa taille et à sa place', () => {
    // Un tronc fin, et une boule de feuilles de 1,6 m de rayon entre 1,5 et 4,5 m de haut.
    const s: number[] = [0, 0, 0, 0.1, 1.5, 0];
    for (let a = 0; a < 40; a++) for (let b = 0; b <= 40; b++) s.push(Math.cos(a) * 1.6 * Math.sin((b / 40) * Math.PI), 3 + 1.5 * Math.cos((b / 40) * Math.PI), Math.sin(a) * 1.6 * Math.sin((b / 40) * Math.PI));
    const p = profil(s);
    const arbre = silhouetteDArbre(p, 20, 10, 1);
    expect(vu(20, 7, false, arbre)).toBe(true);
    expect(vu(23, 7, false, arbre)).toBe(false);
    expect(vu(20, 13, false, arbre)).toBe(false);
    expect(silhouetteDArbre(p, 0, 0, 2).haut).toBeCloseTo(9, 5);
  });
});
