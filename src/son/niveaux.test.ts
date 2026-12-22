import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import NIVEAUX from './niveaux.json';

// Les sons générés sortent avec des volumes très différents : chacun doit avoir été mesuré.
it('chaque son enregistré a son niveau (sinon : node scripts/niveaux-sons.mjs)', () => {
  const sons = readdirSync('public/sons').filter((f) => f.endsWith('.mp3')).map((f) => f.replace('.mp3', ''));
  expect(Object.keys(NIVEAUX).sort()).toEqual(sons.sort());
});

it('aucun son n’est muet ni démesuré', () => {
  for (const [id, n] of Object.entries(NIVEAUX)) {
    expect(n, id).toBeGreaterThan(0.05);
    expect(n, id).toBeLessThan(16);
  }
});
