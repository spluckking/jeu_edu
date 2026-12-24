import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fichierForain, phrasesDesForains, phrasesDesHabitants } from './voix-forains.ts';

const lire = (nom: string): never => JSON.parse(readFileSync(`content/ville/${nom}.json`, 'utf8')) as never;
const fete = lire('fete') as { valide: boolean; repos: string } & Parameters<typeof phrasesDesForains>[0];
const habitants = lire('salutations-habitants') as { valide: boolean } & Parameters<typeof phrasesDesHabitants>[0];

describe('les voix des forains et des habitants', () => {
  it('chaque phrase validée est enregistrée : la tablette ne lit rien avec sa voix de secours', () => {
    const phrases = [...(fete.valide ? phrasesDesForains(fete) : []), ...(habitants.valide ? phrasesDesHabitants(habitants) : [])];
    const absentes = phrases.filter(([qui, p]) => !existsSync(`public/voix/${fichierForain(qui, p)}`));
    expect(phrases.length).toBeGreaterThan(0);
    expect(absentes).toEqual([]);
  });

  it('le forain qui se repose le dit avec sa voix', () => {
    expect(phrasesDesForains(fete)).toContainEqual(['horloge', fete.repos]);
  });
});
