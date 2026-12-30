import { describe, expect, it } from 'vitest';
import T from '../../content/ville/code.json';
import { codePret, DELAI_CODE, minutesRestantes, secteurRestant, tempsRestant } from './code-du-jour.ts';

const FINI = [{ faits: 5, total: 5 }, { faits: 0, total: 0 }];

describe('le code du jour', () => {
  it('attend que tout soit fini ET que les 30 minutes soient passées', () => {
    expect(DELAI_CODE).toBe(1800);
    expect(codePret(FINI, 1799)).toBe(false);
    expect(codePret(FINI, 1800)).toBe(true);
    expect(codePret([...FINI, { faits: 1, total: 2 }], 5000)).toBe(false);
  });

  it('compte les minutes qui restent', () => {
    expect(minutesRestantes(0)).toBe(30);
    expect(minutesRestantes(61)).toBe(29);
    expect(minutesRestantes(1799)).toBe(1);
    expect(minutesRestantes(1800)).toBe(0);
    expect(tempsRestant(9999)).toBe(0);
  });

  it('le disque : plein au début, à moitié à 15 minutes, vide à la fin', () => {
    expect(secteurRestant(0, 10)).toContain('A10 10');
    expect(secteurRestant(900, 10)).toBe('M0 0 L0 -10 A10 10 0 0 0 -0.00 10.00 Z');
    // 7 min 30 : un quart, à gauche du haut.
    expect(secteurRestant(1350, 10)).toBe('M0 0 L0 -10 A10 10 0 0 0 -10.00 -0.00 Z');
    expect(secteurRestant(1800, 10)).toBe('');
  });

  it('les textes ont leurs mots à remplir', () => {
    expect(JSON.stringify(T)).toContain('{n}');
  });
});
