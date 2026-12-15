import { describe, expect, it } from 'vitest';
import { commencer, lireOurson, oursonNeuf, peutChercher, rendre, trouver } from './ourson.ts';

describe('l’ourson perdu', () => {
  it('se suit trace après trace, deux par jour au plus', () => {
    let e = commencer(oursonNeuf());
    expect(e.etape).toBe(0);
    e = trouver(e, '2026-12-16', 5)!;
    e = trouver(e, '2026-12-16', 5)!;
    expect(e.etape).toBe(2);
    expect(peutChercher(e, '2026-12-16')).toBe(false);
    expect(trouver(e, '2026-12-16', 5)).toBeNull();
    e = trouver(e, '2026-12-17', 5)!;
    expect(e).toEqual({ etape: 3, jour: '2026-12-17', ceJour: 1 });
  });

  it('pas de trace avant d’avoir parlé à maman ourse, ni après la dernière', () => {
    expect(trouver(oursonNeuf(), '2026-12-16', 5)).toBeNull();
    expect(trouver({ etape: 5, jour: '', ceJour: 0 }, '2026-12-16', 5)).toBeNull();
  });

  it('l’ourson retrouvé est rendu une seule fois', () => {
    expect(rendre({ etape: 5, jour: 'x', ceJour: 1 }, 5)?.etape).toBe(6);
    expect(rendre({ etape: 4, jour: 'x', ceJour: 1 }, 5)).toBeNull();
    expect(rendre({ etape: 6, jour: 'x', ceJour: 1 }, 5)).toBeNull();
  });

  it('relit un état abîmé comme un état neuf', () => {
    expect(lireOurson(null)).toEqual(oursonNeuf());
    expect(lireOurson({ etape: 'x' })).toEqual(oursonNeuf());
    expect(lireOurson({ etape: 3, jour: '2026-12-16', ceJour: 2 }).etape).toBe(3);
  });
});
