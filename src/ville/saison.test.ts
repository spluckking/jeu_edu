import { describe, expect, it } from 'vitest';
import { estHiver, lireReglageHiver } from './saison.ts';

describe('hiver', () => {
  it('du 21 décembre au 20 mars', () => {
    expect(['2026-12-20', '2026-12-21', '2027-01-15', '2027-03-20', '2027-03-21', '2027-07-01'].map((j) => estHiver(j))).toEqual([false, true, true, true, false, false]);
  });
  it('le parent peut le forcer ou l’enlever', () => {
    expect(estHiver('2027-07-01', 'toujours')).toBe(true);
    expect(estHiver('2027-01-15', 'jamais')).toBe(false);
    expect(lireReglageHiver('nimporte')).toBe('auto');
    expect(lireReglageHiver('jamais')).toBe('jamais');
  });
});
