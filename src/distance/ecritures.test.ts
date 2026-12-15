import { describe, expect, it } from 'vitest';
import { aVerifier, avecLeReve, avis, joursAMontrer, lecturesDuReve, lireEcrituresDuJour } from './ecritures.ts';

describe('la page du téléphone', () => {
  it('montre les 14 derniers jours, le plus récent d’abord', () => {
    expect(joursAMontrer(['2026-12-15.json', '2026-11-20.json', '2026-12-14.json', 'autre.txt', '2026-12-14'], '2026-12-15')).toEqual(['2026-12-15', '2026-12-14']);
  });

  it('lit les écritures déposées par la tablette, sans les reprises', () => {
    const l = lireEcrituresDuJour('2026-12-15', [
      { id: 'a', mot: 'la nuit', sorte: 'revision', ms: 4200, enfant: true, parent: null, reve: null, image: '2026-12-15/a.png' },
      { id: 'b', mot: 'le jour', sorte: 'reprise', ms: 1, enfant: true, parent: null, reve: null, image: '2026-12-15/b.png' },
      { id: 'c' },
    ]);
    expect(l.map((x) => x.id)).toEqual(['a']);
    expect(avis(l[0]!, undefined)).toBe('Lui : juste · 4,2 s');
    expect(aVerifier(l[0]!, undefined)).toBe(true);
    // Ce que le rêve a lu cette nuit, pas encore reçu par la tablette.
    const lu = avecLeReve(l[0]!, lecturesDuReve({ dictee: { lectures: [{ id: 'a', mot: 'la nuit', juste: false, lu: 'nui' }] } }));
    expect(avis(lu, undefined)).toBe('Lui : juste · Rêve : faux (« nui ») · 4,2 s');
    expect(aVerifier(lu, undefined)).toBe(false);
    expect(avis(lu, { mot: 'la nuit', juste: true, quand: '2026-12-16T07:00:00Z' })).toBe('Lui : juste · Rêve : faux (« nui ») · Toi : juste · 4,2 s');
  });
});
