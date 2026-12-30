import { describe, expect, it } from 'vitest';
import { apresReponse, attentionNeuve, compterMots, ecouteMaximale, ecouteMinimale, lectureMinimale, SERIE_POUR_BONUS, tempsDeRelecture, tropVite } from './attention.ts';

const Q = 'Par quel mot peut-on remplacer « ma sœur » ?'; // 7 mots : 2,75 s pour lire

describe('lire avant de répondre', () => {
  it('compte les mots, pas la ponctuation', () => {
    expect(compterMots(Q)).toBe(7);
    expect(compterMots('  ')).toBe(0);
  });

  it('trop vite : moins de 1 s plus 0,25 s par mot', () => {
    expect(tropVite(Q, 2700)).toBe(true);
    expect(tropVite(Q, 2750)).toBe(false);
  });

  it('écouter avant de répondre : un minimum même son coupé, et jamais d’attente sans fin', () => {
    expect(ecouteMinimale(Q)).toBe(2750);
    expect(ecouteMaximale(Q)).toBe(10_300);
    expect(ecouteMaximale('')).toBeGreaterThan(ecouteMinimale(''));
  });

  it('une réponse juste, même très rapide, ne freine jamais', () => {
    const s = apresReponse(attentionNeuve(), { juste: true, duree: 200, texte: Q });
    expect(s).toMatchObject({ auHasard: false, verrou: false });
  });

  it('une erreur après avoir pris le temps de lire n’est pas au hasard', () => {
    const s = apresReponse({ hasards: 1, serie: 3 }, { juste: false, duree: 8000, texte: Q });
    expect(s).toEqual({ etat: { hasards: 0, serie: 0 }, auHasard: false, verrou: false, bonus: false });
  });

  it('deux réponses au hasard d’affilée cachent les réponses', () => {
    const a = apresReponse(attentionNeuve(), { juste: false, duree: 500, texte: Q });
    expect(a).toMatchObject({ auHasard: true, verrou: false });
    const b = apresReponse(a.etat, { juste: false, duree: 500, texte: Q });
    expect(b).toMatchObject({ auHasard: true, verrou: true, etat: { hasards: 0 } });
  });

  it('une réponse juste entre deux remet le compte à zéro', () => {
    const a = apresReponse(attentionNeuve(), { juste: false, duree: 500, texte: Q });
    const b = apresReponse(a.etat, { juste: true, duree: 500, texte: Q });
    const c = apresReponse(b.etat, { juste: false, duree: 500, texte: Q });
    expect(c.verrou).toBe(false);
  });

  it('le bonus après une série de réponses justes du premier coup, puis la série repart', () => {
    let a = attentionNeuve();
    const bonus: boolean[] = [];
    for (let i = 0; i < SERIE_POUR_BONUS * 2; i++) {
      const s = apresReponse(a, { juste: true, duree: 5000, texte: Q });
      bonus.push(s.bonus);
      a = s.etat;
    }
    expect(bonus.filter(Boolean)).toHaveLength(2);
    expect(bonus[SERIE_POUR_BONUS - 1]).toBe(true);
  });

  it('relire : au moins 3 s ; la Gazette : 3 mots par seconde, au plus 2 minutes', () => {
    expect(tempsDeRelecture('Combien ?')).toBe(3000);
    expect(tempsDeRelecture('Quelle est la longueur du segment AB sur la règle ?')).toBe(4000);
    expect(lectureMinimale('un deux trois quatre cinq six')).toBe(2000);
    expect(lectureMinimale('mot '.repeat(1000))).toBe(120_000);
  });
});
