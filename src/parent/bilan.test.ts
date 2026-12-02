import { describe, expect, it } from 'vitest';
import type { EtatElement } from '../memoire/moteur.ts';
import { journeeNeuve } from '../recompenses/recompenses.ts';
import type { EntreeJournal } from '../sauvegarde/format.ts';
import { bilanDepuis, elementsFragiles, lisible, minutesParJour } from './bilan.ts';

const ligne = (jour: string, stand: string, reussi: boolean, aide = false): EntreeJournal =>
  ({ instant: `${jour}T10:00:00.000Z`, stand, manche: 'semaine', element: 'x', reponse: '', reussi, aide, duree: 0 }) as EntreeJournal;

describe('le bilan de l’espace parent', () => {
  it('compte les réponses par stand depuis un jour, le plus actif d’abord', () => {
    const journal = [ligne('2026-11-20', 'chamboule', true), ligne('2026-11-25', 'chamboule', true), ligne('2026-11-25', 'chamboule', false, true), ligne('2026-11-26', 'peche', true)];
    expect(bilanDepuis(journal, '2026-11-24')).toEqual([
      { stand: 'chamboule', reponses: 2, justes: 1, aides: 1 },
      { stand: 'peche', reponses: 1, justes: 1, aides: 0 },
    ]);
    expect(bilanDepuis(journal, '2026-12-01')).toEqual([]);
  });

  it('les éléments fragiles : au moins deux échecs, les plus ratés d’abord, sangsue à 4', () => {
    const e = (echecs: number, reussites: number) => ({ echecs, reussites }) as unknown as EtatElement;
    const f = elementsFragiles({ a: e(1, 0), b: e(2, 5), c: e(4, 1), d: e(2, 1) });
    expect(f.map((x) => x.id)).toEqual(['c', 'd', 'b']);
    expect(f[0]!.sangsue).toBe(true);
    expect(f[1]!.sangsue).toBe(false);
    expect(elementsFragiles({ a: e(3, 0), b: e(3, 0) }, 1)).toHaveLength(1);
  });

  it('montre les éléments au parent, et le temps de jeu en minutes', () => {
    expect(lisible('x-6-7')).toBe('6 × 7');
    expect(lisible('m-école')).toBe('école');
    expect(lisible('autre')).toBe('autre');
    expect(minutesParJour({ '2026-11-25': { ...journeeNeuve(), secondes: 125 } }, ['2026-11-25', '2026-11-26'])).toEqual([2, 0]);
  });
});
