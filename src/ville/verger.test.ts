import { describe, expect, it } from 'vitest';
import { aSoif, arroser, cueillir, cueilletteDuJour, etapeArbre, joursAvantFruits, lireVerger, partageJuste, planter, vergerNeuf, type Arbre } from './verger.ts';

const pommier = { id: 'arbre-pommier', fruit: 'pomme', jours: 6, repousse: 3 };
const jours = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];

function arrosePendant(n: number): Arbre {
  let a = planter(null, 'arbre-pommier')!;
  for (const j of jours.slice(0, n)) a = arroser(a, pommier, j)!;
  return a;
}

describe('verger', () => {
  it('grandit avec un arrosage par jour : jeune arbre, arbuste, fleurs, fruits', () => {
    const vus = [0, 1, 2, 3, 4, 5, 6].map((n) => etapeArbre(arrosePendant(n), pommier, '2026-12-06'));
    expect(vus).toEqual(['jeune', 'jeune', 'jeune', 'arbuste', 'arbuste', 'fleurs', 'fruits']);
    expect(etapeArbre(null, pommier, '2026-12-06')).toBe('libre');
  });

  it('un arrosage par jour, et plus d’eau pour un grand arbre', () => {
    const a = arrosePendant(2);
    expect(arroser(a, pommier, '2026-12-02')).toBeNull();
    expect(aSoif(a, pommier, '2026-12-02')).toBe(false);
    expect(aSoif(a, pommier, '2026-12-10')).toBe(true);
    // Des jours oubliés ne font rien perdre.
    expect(arroser(a, pommier, '2026-12-10')?.arrosages).toHaveLength(3);
    const grand = arrosePendant(6);
    expect(arroser(grand, pommier, '2026-12-07')).toBeNull();
    expect(aSoif(grand, pommier, '2026-12-07')).toBe(false);
  });

  it('on ne plante pas sur un arbre', () => {
    expect(planter(arrosePendant(1), 'arbre-poirier')).toBeNull();
  });

  it('cueillir : paniers × fruits par panier, puis il refleurit et redonne des fruits', () => {
    const grand = arrosePendant(6);
    expect(cueillir(arrosePendant(5), pommier, '2026-12-06', 0)).toBeNull();
    const r = cueillir(grand, pommier, '2026-12-06', 0)!;
    const { paniers, parPanier } = cueilletteDuJour('2026-12-06', 0);
    expect(r).toMatchObject({ fruit: 'pomme', nombre: paniers * parPanier, paniers, parPanier });
    expect(etapeArbre(r.arbre, pommier, '2026-12-06')).toBe('fleurs');
    expect(cueillir(r.arbre, pommier, '2026-12-07', 0)).toBeNull();
    expect(joursAvantFruits(r.arbre, pommier, '2026-12-07')).toBe(2);
    expect(etapeArbre(r.arbre, pommier, '2026-12-09')).toBe('fruits');
    expect(joursAvantFruits(arrosePendant(4), pommier, '2026-12-09')).toBe(2);
  });

  it('la cueillette change chaque jour, de 2 à 4 paniers de 2 à 5 fruits', () => {
    const vues = new Set<string>();
    for (let d = 1; d <= 28; d++) {
      const c = cueilletteDuJour(`2026-12-${String(d).padStart(2, '0')}`, 1);
      expect(c.paniers).toBeGreaterThanOrEqual(2);
      expect(c.paniers).toBeLessThanOrEqual(4);
      expect(c.parPanier).toBeGreaterThanOrEqual(2);
      expect(c.parPanier).toBeLessThanOrEqual(5);
      vues.add(`${c.paniers}x${c.parPanier}`);
    }
    expect(vues.size).toBeGreaterThan(6);
  });

  it('le partage est juste quand tout est rangé, autant dans chaque panier', () => {
    expect(partageJuste([4, 4, 4], 12)).toBe(true);
    expect(partageJuste([5, 4, 3], 12)).toBe(false);
    expect(partageJuste([3, 3, 3], 12)).toBe(false);
  });

  it('relit un verger sauvegardé sans garder ce qui est abîmé', () => {
    expect(lireVerger(undefined, 4)).toEqual(vergerNeuf(4));
    const v = lireVerger([{ espece: 'arbre-pommier', arrosages: ['2026-12-01', 3], cueilli: 7 }, { espece: 2 }, null], 4);
    expect(v).toEqual([{ espece: 'arbre-pommier', arrosages: ['2026-12-01'], cueilli: null }, null, null, null]);
  });
});
