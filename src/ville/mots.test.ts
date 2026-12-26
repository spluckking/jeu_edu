import { describe, expect, it } from 'vitest';
import { aEntendre, decouper, ponctuationCollee } from './mots.ts';

describe('mots touchables', () => {
  it('sépare les mots de la ponctuation et des espaces', () => {
    const m = decouper('Bonjour ! Tu viens, ce matin ?');
    expect(m.filter((x) => x.mot).map((x) => x.texte)).toEqual(['Bonjour', 'Tu', 'viens', 'ce', 'matin']);
    expect(m.map((x) => x.texte).join('')).toBe('Bonjour\u00a0! Tu viens, ce matin\u00a0?');
    // Un « ? » ne passe pas seul à la ligne : son espace est insécable.
  });

  it('garde ensemble les apostrophes, les traits d’union et les accents', () => {
    const mots = decouper('Aujourd’hui, l’épicière et mon grand-père mangent 3 pommes.').filter((x) => x.mot).map((x) => x.texte);
    expect(mots).toEqual(['Aujourd’hui', 'l’épicière', 'et', 'mon', 'grand-père', 'mangent', '3', 'pommes']);
  });

  it('un mot entendu sans apostrophe typographique', () => {
    expect(aEntendre('l’heure')).toBe("l'heure");
  });
});

describe('la ponctuation', () => {
  it('reste collée à son mot, et le texte ne change pas', () => {
    const t = '« Où est-il ? » dit la postière : vite !';
    expect(ponctuationCollee(t)).toBe('«\u00a0Où est-il\u00a0?\u00a0» dit la postière\u00a0: vite\u00a0!');
    expect(ponctuationCollee(t).replaceAll('\u00a0', ' ')).toBe(t);
  });
});
