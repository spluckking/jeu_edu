import { describe, expect, it } from 'vitest';
import { manchesRestantes, neuve, relire } from './golem-sauvegarde.ts';

describe('la mémoire du Golem Express', () => {
  it('reprend une sauvegarde d’avant l’arrivée en ville sans rien perdre', () => {
    const avant = { niveaux: { pilotage: 4, caisses: 3 }, wagons: 5, minutes: 15, duree: 90, resultats: [], jour: '2026-12-20', manchesJour: 2, sens: { paysage: -1 } };
    expect(relire(JSON.stringify(avant))).toEqual({ ...neuve(), ...avant, ouvertLe: '' });
  });

  it('garde le jour où la barque est arrivée', () => {
    expect(relire(JSON.stringify({ ...neuve(), ouvertLe: '2026-12-23' })).ouvertLe).toBe('2026-12-23');
  });

  it('repart de zéro si le texte est absent ou illisible', () => {
    for (const texte of [null, '', '{', 'null', '3']) expect(relire(texte)).toEqual(neuve());
  });

  it('compte les manches qui restent, et les rend toutes le lendemain', () => {
    const s = { ...neuve(), minutes: 10, duree: 180, jour: '2026-12-23', manchesJour: 2 };
    expect(manchesRestantes(s, '2026-12-23')).toBe(1);
    expect(manchesRestantes({ ...s, manchesJour: 9 }, '2026-12-23')).toBe(0);
    expect(manchesRestantes(s, '2026-12-24')).toBe(3);
  });
});
