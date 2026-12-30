import { describe, expect, it } from 'vitest';
import { apresQuestion, atelierFini, questionsRestantes, type TravailDuJour } from './atelier-du-jour.ts';

const NEUF: TravailDuJour = { comptees: 0, ajoutees: 0 };
const jouer = (reponses: boolean[], prevues = 6): TravailDuJour => reponses.reduce((t, juste) => apresQuestion(t, juste, prevues).travail, NEUF);

describe('l’atelier du jour', () => {
  it('n’est fini que quand toutes ses questions sont faites', () => {
    expect(atelierFini(jouer([true]), 6)).toBe(false);
    expect(atelierFini(jouer(Array(5).fill(true)), 6)).toBe(false);
    expect(atelierFini(jouer(Array(6).fill(true)), 6)).toBe(true);
  });

  it('sortir en route : on reprend avec ce qui reste', () => {
    expect(questionsRestantes(NEUF, 6)).toBe(6);
    expect(questionsRestantes(jouer([true, true]), 6)).toBe(4);
    expect(questionsRestantes(jouer(Array(6).fill(true)), 6)).toBe(0);
  });

  it('une erreur ajoute une question', () => {
    expect(apresQuestion(NEUF, false, 6)).toEqual({ travail: { comptees: 0, ajoutees: 1 }, plusUne: true });
    expect(atelierFini(jouer([false, true, true, true, true, true]), 6)).toBe(false);
    expect(atelierFini(jouer([false, true, true, true, true, true, true]), 6)).toBe(true);
  });

  it('tout faux : l’atelier finit quand même, sans enfermer l’enfant', () => {
    const t = jouer(Array(12).fill(false));
    expect(t).toEqual({ comptees: 6, ajoutees: 6 });
    expect(atelierFini(t, 6)).toBe(true);
    expect(atelierFini(t, 6, 1)).toBe(true);
  });

  it('une notion des devoirs encore à voir garde l’atelier ouvert', () => {
    const t = jouer(Array(6).fill(true));
    expect(atelierFini(t, 6, 2)).toBe(false);
    expect(questionsRestantes(t, 6, 2)).toBe(2);
  });
});
