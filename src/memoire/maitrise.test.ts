import { describe, expect, it } from 'vitest';
import { apresReponse, CHANCE_DEFI, maitriseAuPalier, palierAJouer, pasDErreur, pasDeReussite, type Maitrise } from './maitrise.ts';

/** Un enfant qui réussit avec ce taux, réponse après réponse (sans défi), sur plusieurs jours. */
function jouer(m: Maitrise, max: number, taux: number, questions: number, parJour = 8): Maitrise {
  let x = m;
  let reste = 0;
  for (let i = 0; i < questions; i++) {
    // Réussites régulièrement réparties : taux 0,9 → 9 sur 10.
    reste += taux;
    const juste = reste >= 1;
    if (juste) reste -= 1;
    x = apresReponse(x, max, { juste, defi: false }, `2026-12-${String(1 + Math.floor(i / parJour)).padStart(2, '0')}`);
  }
  return x;
}

describe('la maîtrise (escalier pondéré)', () => {
  it('des pas qui rapetissent, et une erreur vaut quatre réussites (cible 80 %)', () => {
    expect(pasDeReussite(1)).toBeCloseTo(0.2);
    expect(pasDeReussite(5)).toBeCloseTo(0.1);
    expect(pasDErreur(1)).toBeCloseTo(0.8);
  });

  it('à 80 % de réussite, la note reste stable', () => {
    const m = jouer(maitriseAuPalier(2), 3, 0.8, 200);
    expect(m.palier).toBe(2);
    expect(m.note).toBeGreaterThan(1.8);
    expect(m.note).toBeLessThan(2.8);
  });

  it('à 90 %, elle monte ; à 60 %, elle descend, jamais sous 1', () => {
    expect(jouer(maitriseAuPalier(1), 5, 0.9, 30).palier).toBeGreaterThanOrEqual(2);
    expect(jouer(maitriseAuPalier(1), 3, 0.95, 400).palier).toBe(3);
    const bas = jouer(maitriseAuPalier(3), 3, 0.5, 200);
    expect(bas.palier).toBe(1);
    expect(bas.note).toBeGreaterThanOrEqual(1);
  });

  it('jamais au-dessus du dernier palier de la classe', () => {
    const m = jouer(maitriseAuPalier(3), 3, 1, 100);
    expect(m.palier).toBe(3);
    expect(m.note).toBeLessThan(4);
  });

  it('pas plus d’un palier de moins dans la journée', () => {
    let m = maitriseAuPalier(3);
    for (let i = 0; i < 20; i++) m = apresReponse(m, 5, { juste: false, defi: false }, '2026-12-02');
    expect(m.palier).toBe(2);
    // Le lendemain, il peut redescendre encore.
    for (let i = 0; i < 20; i++) m = apresReponse(m, 5, { juste: false, defi: false }, '2026-12-03');
    expect(m.palier).toBe(1);
  });

  it('juste après une montée, une erreur coûte moitié moins (le temps de prendre confiance)', () => {
    let m = maitriseAuPalier(1);
    while (m.palier === 1) m = apresReponse(m, 3, { juste: true, defi: false }, '2026-12-02');
    const avant = m.note;
    m = apresReponse(m, 3, { juste: false, defi: false }, '2026-12-02');
    expect(avant - m.note).toBeCloseTo(pasDErreur(2) / 2, 3);
    // Une seule erreur ne le fait pas redescendre.
    expect(m.palier).toBe(2);
  });

  it('les défis : du palier au-dessus, une fois sur 8 environ ; réussis, ils comptent double', () => {
    const m = maitriseAuPalier(2);
    let defis = 0;
    let graine = 7;
    const hasard = (): number => (graine = (graine * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 8000; i++) if (palierAJouer(m, 3, hasard).defi) defis++;
    expect(defis / 8000).toBeCloseTo(CHANCE_DEFI, 1);
    expect(palierAJouer(maitriseAuPalier(3), 3, () => 0)).toEqual({ palier: 3, defi: false });
    expect(palierAJouer(m, 3, () => 0)).toEqual({ palier: 3, defi: true });
    const r = apresReponse(m, 3, { juste: true, defi: true }, 'j');
    expect(r.note - m.note).toBeCloseTo(2 * pasDeReussite(2));
    expect(apresReponse(m, 3, { juste: false, defi: true }, 'j').note).toBe(m.note);
  });
});
