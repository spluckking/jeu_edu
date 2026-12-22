import { describe, expect, it } from 'vitest';
import { lumiereDe } from './moment.ts';

const clarte = (c: number): number => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;

describe('la lumière du moment', () => {
  it('à midi : plein jour, lampes éteintes, en toute saison', () => {
    for (let m = 0; m < 12; m++) expect(lumiereDe(12, m, m < 2).lampes).toBe(0);
  });
  it('à 18 h : les lampes sont allumées en décembre, pas en juin', () => {
    expect(lumiereDe(18, 11, true).lampes).toBe(1);
    expect(lumiereDe(18, 5, false).lampes).toBe(0);
  });
  it('même la nuit, on y voit : jamais de brume ni de ciel sombres', () => {
    for (let h = 0; h < 24; h += 0.25)
      for (const m of [0, 5, 11]) {
        const l = lumiereDe(h, m, m !== 5);
        expect(clarte(l.brume)).toBeGreaterThan(110);
        expect(l.force + l.douce).toBeGreaterThan(2.2);
      }
  });
  it('la lumière glisse : pas de saut en cinq minutes', () => {
    for (let h = 0; h < 23.9; h += 1 / 12) {
      const a = lumiereDe(h, 11, true);
      const b = lumiereDe(h + 1 / 12, 11, true);
      expect(Math.abs(a.force - b.force)).toBeLessThan(0.35);
      expect(Math.abs(a.lampes - b.lampes)).toBeLessThan(0.12);
    }
  });
});
