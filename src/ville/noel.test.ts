import { describe, expect, it } from 'vitest';
import { accrocher, anneeDuSapin, boulesDuSapin, lireSapin, periodeDesFetes, peutAccrocher, placeDeLaBoule, sapinNeuf } from './noel.ts';

describe('le sapin de la place', () => {
  it('est là du 1er décembre au 6 janvier', () => {
    expect(['2026-12-01', '2026-12-31', '2027-01-01', '2027-01-06'].map(periodeDesFetes)).toEqual([true, true, true, true]);
    expect(['2026-11-30', '2027-01-07', '2027-06-15'].map(periodeDesFetes)).toEqual([false, false, false]);
  });
  it('une boule par jour, après la séance seulement', () => {
    const s = sapinNeuf();
    expect(peutAccrocher(s, '2026-12-22', false)).toBe('seance');
    expect(peutAccrocher(s, '2026-12-22', true)).toBe('oui');
    const un = accrocher(s, '2026-12-22', 'rouge')!;
    expect(peutAccrocher(un, '2026-12-22', true)).toBe('deja');
    expect(accrocher(un, '2026-12-22', 'bleu')).toBeNull();
    // Trois jours sans jouer : rien n'est perdu.
    expect(accrocher(un, '2026-12-26', 'bleu')!.boules).toEqual(['rouge', 'bleu']);
  });
  it('le sapin de janvier est celui de décembre ; l’année suivante, un sapin neuf', () => {
    expect(anneeDuSapin('2027-01-03')).toBe('2026');
    const s = accrocher(sapinNeuf(), '2026-12-30', 'or')!;
    expect(accrocher(s, '2027-01-02', 'bleu')!.boules).toEqual(['or', 'bleu']);
    expect(boulesDuSapin(s, '2027-12-05')).toEqual([]);
    expect(accrocher(s, '2027-12-05', 'rose')!.boules).toEqual(['rose']);
  });
  it('relit une sauvegarde absente ou abîmée sans bloquer', () => {
    expect(lireSapin(undefined)).toEqual(sapinNeuf());
    expect(lireSapin({ boules: 'x' })).toEqual(sapinNeuf());
    expect(lireSapin({ annee: '2026', boules: ['or', 3], dernier: '2026-12-22' })).toEqual({ annee: '2026', boules: ['or'], dernier: '2026-12-22' });
  });
  it('les boules restent sur le feuillage et ne se superposent pas', () => {
    const p = Array.from({ length: 37 }, (_, i) => placeDeLaBoule(i));
    for (const { h } of p) {
      expect(h).toBeGreaterThan(0.1);
      expect(h).toBeLessThan(0.8);
    }
    for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(p[i]!.h - p[j]!.h, (p[i]!.a - p[j]!.a) * 0.3)).toBeGreaterThan(0.012);
  });
});
