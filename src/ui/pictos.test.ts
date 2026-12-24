import { describe, expect, it } from 'vitest';
import { pictoDuVerbe } from './pictos.ts';

describe('le pictogramme du bouton d’action', () => {
  it('suit le verbe, quelle que soit sa forme', () => {
    expect(pictoDuVerbe('Parler')).toBe('parler');
    expect(pictoDuVerbe('Cueillir')).toBe('cueillir');
    expect(pictoDuVerbe('S’occuper')).toBe('coeur');
    expect(pictoDuVerbe('Lire')).toBe('lire');
    expect(pictoDuVerbe('Trier le courrier')).toBe('trier');
  });
  it('a toujours quelque chose à montrer', () => {
    expect(pictoDuVerbe('Décorer')).toBe('etoile');
  });
});
