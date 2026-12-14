import { describe, expect, it } from 'vitest';
import { choixPossible, lotsDeLaVitrine, rangDOuverture, vitrineOuverte } from './vitrine.ts';

const catalogue = ['a', 'b', 'c', 'd', 'e'];

describe('vitrine des lots', () => {
  it('ouvre le mercredi et le samedi seulement', () => {
    // Du lundi 14 au dimanche 20 décembre 2026.
    const semaine = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
    expect(semaine.map(vitrineOuverte)).toEqual([false, false, true, false, false, true, false]);
    expect(lotsDeLaVitrine(catalogue, [], '2026-12-15')).toEqual([]);
  });

  it('avance d’un cran à chaque ouverture, sans hasard', () => {
    expect(rangDOuverture('2026-12-19')).toBe(rangDOuverture('2026-12-16') + 1);
    expect(rangDOuverture('2026-12-23')).toBe(rangDOuverture('2026-12-16') + 2);
    const mercredi = lotsDeLaVitrine(catalogue, [], '2026-12-16');
    expect(lotsDeLaVitrine(catalogue, [], '2026-12-16')).toEqual(mercredi);
    expect(mercredi).toHaveLength(3);
    const samedi = lotsDeLaVitrine(catalogue, [], '2026-12-19');
    expect(catalogue.indexOf(samedi[0]!)).toBe((catalogue.indexOf(mercredi[0]!) + 1) % catalogue.length);
  });

  it('ne montre que ce que l’enfant n’a pas encore', () => {
    expect(lotsDeLaVitrine(catalogue, ['a', 'c', 'e'], '2026-12-16').sort()).toEqual(['b', 'd']);
    expect(lotsDeLaVitrine(catalogue, catalogue, '2026-12-16')).toEqual([]);
  });

  it('un lot par jour d’ouverture, après la séance du jour', () => {
    expect(choixPossible('2026-12-15', '', true)).toBe('ferme');
    expect(choixPossible('2026-12-16', '', false)).toBe('seance');
    expect(choixPossible('2026-12-16', '2026-12-16', true)).toBe('deja');
    expect(choixPossible('2026-12-16', '2026-12-09', true)).toBe('oui');
  });
});
