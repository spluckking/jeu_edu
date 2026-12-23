import { describe, expect, it } from 'vitest';
import { etatDuQuai, surpriseAAnnoncer } from './quai.ts';

describe('le quai du Golem Express', () => {
  it('ne se montre pas avant la fin de la première séance', () => {
    expect(etatDuQuai('', false, 3)).toBe('surprise');
    expect(surpriseAAnnoncer('', false)).toBe(false);
  });

  it('arrive à la fin de la séance, et ne s’annonce qu’une fois', () => {
    expect(surpriseAAnnoncer('', true)).toBe(true);
    expect(etatDuQuai('', true, 3)).toBe('ouvert');
    expect(surpriseAAnnoncer('2026-12-23', true)).toBe(false);
  });

  it('les jours suivants, demande la séance d’abord', () => {
    expect(etatDuQuai('2026-12-23', false, 3)).toBe('ferme');
    expect(etatDuQuai('2026-12-23', true, 3)).toBe('ouvert');
  });

  it('se repose quand les manches du jour sont jouées', () => {
    expect(etatDuQuai('2026-12-23', true, 0)).toBe('repos');
  });
});
