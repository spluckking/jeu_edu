import { describe, expect, it } from 'vitest';
import { CHAMP_HAUT, champPourLEcran, FORMAT_REFERENCE } from './suivi.ts';

const largeur = (champ: number, format: number): number => Math.atan(Math.tan((champ * Math.PI) / 360) * format);

describe('la caméra de promenade', () => {
  it('en paysage, le champ ne change pas', () => {
    expect(champPourLEcran(CHAMP_HAUT, 1.94)).toBe(CHAMP_HAUT);
    expect(champPourLEcran(CHAMP_HAUT, FORMAT_REFERENCE)).toBe(CHAMP_HAUT);
  });

  it('en portrait, on voit autant sur les côtés qu’en paysage', () => {
    const portrait = 0.67;
    const champ = champPourLEcran(CHAMP_HAUT, portrait);
    expect(champ).toBeGreaterThan(CHAMP_HAUT);
    expect(largeur(champ, portrait)).toBeCloseTo(largeur(CHAMP_HAUT, FORMAT_REFERENCE), 5);
    expect(champPourLEcran(CHAMP_HAUT, 0.2)).toBeLessThanOrEqual(80);
  });
});
