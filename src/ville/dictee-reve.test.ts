import { describe, expect, it } from 'vitest';
import { dicteeNeuve } from '../dictee/etat.ts';
import { A_REVOIR_MAX, aRevoirApres, effetsDuRetour, lireRetourDictee } from './dictee-reve.ts';

describe('le retour du rêve pour la dictée', () => {
  it('lit les mots prioritaires et les lectures, ignore le reste', () => {
    const r = lireRetourDictee({
      jour: '2026-11-21',
      dictee: { prioritaires: ['bateau', 3], lectures: [{ id: 'a', mot: 'bateau', juste: false, lu: 'batô' }, { id: 'b', mot: 'x' }] },
    });
    expect(r).toEqual({ jour: '2026-11-21', prioritaires: ['bateau'], lectures: [{ id: 'a', mot: 'bateau', juste: false, lu: 'batô' }] });
  });
  it('rien pour la dictée : null', () => {
    expect(lireRetourDictee({ jour: '2026-11-21' })).toBeNull();
    expect(lireRetourDictee(null)).toBeNull();
  });
});

describe('le retour du rêve sur la dictée', () => {
  const ecriture = (id: string, x: Partial<{ enfant: boolean | null; parent: boolean | null; reve: boolean | null; sorte: 'revision' | 'concours' | 'reprise' }> = {}) =>
    [id, { jour: '2026-12-01', sorte: 'revision' as const, enfant: true, parent: null, reve: null, ...x }] as const;

  it('marque les écritures pas encore relues, et laisse le parent avoir le dernier mot', () => {
    const retour = { jour: '2026-12-02', prioritaires: ['bateau'], lectures: [
      { id: 'a', mot: 'bateau', juste: false, lu: 'batô' },
      { id: 'b', mot: 'maison', juste: true },
      { id: 'c', mot: 'lapin', juste: false },
      { id: 'inconnue', mot: 'chat', juste: true },
    ] };
    const ecritures = new Map([ecriture('a'), ecriture('b', { reve: true }), ecriture('c', { parent: true })]);
    const { marques, corriger } = effetsDuRetour(retour, ecritures);
    // b est déjà relue, l'inconnue n'existe pas : seules a et c sont marquées.
    expect(marques).toEqual([{ id: 'a', reve: false, lu: 'batô' }, { id: 'c', reve: false }]);
    const d = corriger(dicteeNeuve());
    expect(d.prioritaires).toEqual(['bateau']);
    expect(d.retourLu).toBe('2026-12-02');
    // Il s'était dit juste, le rêve a lu une faute : il revoit a ; c a été jugée par le parent.
    expect(d.aRevoir.map((x) => x.ecriture)).toEqual(['a']);
  });

  it('pas de révision pour une reprise, ni quand l’enfant s’était dit faux ; 5 au plus', () => {
    const lectures = Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, mot: `mot${i}`, juste: false }));
    const ecritures = new Map([...lectures.map((l) => ecriture(l.id)), ecriture('r', { sorte: 'reprise' }), ecriture('f', { enfant: false })]);
    const { corriger } = effetsDuRetour({ jour: 'x', prioritaires: [], lectures: [...lectures, { id: 'r', mot: 'r', juste: false }, { id: 'f', mot: 'f', juste: false }] }, ecritures);
    const d = corriger(dicteeNeuve());
    expect(d.aRevoir).toHaveLength(A_REVOIR_MAX);
    expect(d.aRevoir.map((x) => x.ecriture)).toEqual(['e3', 'e4', 'e5', 'e6', 'e7']);
  });
});

describe('après une correction du parent', () => {
  const x = { id: '2026-12-15-a', mot: 'la nuit', jour: '2026-12-15', sorte: 'revision' as const, enfant: true };
  it('il s’était dit juste, le parent dit faux : il revoit son écriture ; remise juste, plus rien à revoir', () => {
    const d = aRevoirApres(dicteeNeuve(), x, false);
    expect(d.aRevoir).toEqual([{ w: 'la nuit', ecriture: '2026-12-15-a', jour: '2026-12-15' }]);
    // Une deuxième fois : pas de doublon.
    expect(aRevoirApres(d, x, false).aRevoir).toHaveLength(1);
    expect(aRevoirApres(d, x, true).aRevoir).toEqual([]);
    // Il savait déjà que c'était faux : rien à revoir.
    expect(aRevoirApres(dicteeNeuve(), { ...x, enfant: false }, false).aRevoir).toEqual([]);
  });
});
