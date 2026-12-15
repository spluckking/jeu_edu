import { describe, expect, it } from 'vitest';
import { avisDuParent, correctionsAAppliquer, corriger, fusionner, lireCorrections, sansLesAnciennes, verdictAvec, type EcritureVue } from './corrections.ts';

const x = (o: Partial<EcritureVue> = {}): EcritureVue => ({ id: '2026-12-15-a', jour: '2026-12-15', mot: 'la lumière', sorte: 'revision', enfant: true, parent: null, reve: null, ...o });

describe('les corrections du parent depuis son téléphone', () => {
  it('lit le fichier en ignorant ce qui n’a pas la bonne forme', () => {
    expect(lireCorrections({ '2026-12-15-a': { mot: 'la nuit', juste: false, quand: '2026-12-15T20:00:00Z' }, 'mauvais id !': { mot: 'x', juste: true, quand: 'q' }, b: { mot: 'x' } })).toEqual({
      '2026-12-15-a': { mot: 'la nuit', juste: false, quand: '2026-12-15T20:00:00Z' },
    });
    expect(lireCorrections(null)).toEqual({});
    expect(lireCorrections([1, 2])).toEqual({});
  });

  it('la correction la plus récente compte, téléphone ou tablette', () => {
    const c = { mot: 'la lumière', juste: false, quand: '2026-12-15T21:00:00Z' };
    expect(avisDuParent(x(), c)).toBe(false);
    expect(avisDuParent(x({ parent: true, parentQuand: '2026-12-15T20:00:00Z' }), c)).toBe(false);
    expect(avisDuParent(x({ parent: true, parentQuand: '2026-12-16T07:00:00Z' }), c)).toBe(true);
    // Le parent passe avant le rêve, le rêve avant l'enfant.
    expect(verdictAvec(x({ reve: true }), c)).toBe(false);
    expect(verdictAvec(x({ reve: false }), undefined)).toBe(false);
    expect(verdictAvec(x(), undefined)).toBe(true);
  });

  it('la tablette applique seulement ce qui change, une seule fois', () => {
    const corrections = corriger({}, x(), false, '2026-12-15T21:00:00Z');
    expect(correctionsAAppliquer(corrections, [x(), x({ id: '2026-12-15-b' })]).map((r) => r.x.id)).toEqual(['2026-12-15-a']);
    // Déjà appliquée (même avis, même moment) : rien à refaire.
    expect(correctionsAAppliquer(corrections, [x({ parent: false, parentQuand: '2026-12-15T21:00:00Z' })])).toEqual([]);
    // Une correction plus récente sur la tablette l'emporte.
    expect(correctionsAAppliquer(corrections, [x({ parent: true, parentQuand: '2026-12-16T07:00:00Z' })])).toEqual([]);
  });

  it('deux versions du fichier : la plus récente pour chaque écriture ; les vieilles sont oubliées', () => {
    const a = { e1: { mot: 'a', juste: true, quand: '2026-12-15T20:00:00Z' }, e2: { mot: 'b', juste: true, quand: '2026-12-15T20:00:00Z' } };
    const b = { e1: { mot: 'a', juste: false, quand: '2026-12-15T21:00:00Z' }, e2: { mot: 'b', juste: false, quand: '2026-12-15T19:00:00Z' } };
    expect(fusionner(a, b)).toEqual({ e1: b.e1, e2: a.e2 });
    expect(Object.keys(sansLesAnciennes({ '2026-10-01-x': a.e1, '2026-12-10-y': a.e1 }, '2026-12-15'))).toEqual(['2026-12-10-y']);
  });
});
