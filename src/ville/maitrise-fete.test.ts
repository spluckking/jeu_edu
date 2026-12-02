import { describe, expect, it } from 'vitest';
import { maitriseAuPalier } from '../memoire/maitrise.ts';
import { sauvegardeNeuve } from '../sauvegarde/format.ts';
import { maitriseDe, paliersDe } from './maitrise-fete.ts';

describe('les paliers de la fête', () => {
  it('reprend les anciens niveaux sans faire redescendre personne', () => {
    const s = sauvegardeNeuve();
    s.niveauDefis = { niveau: 4, reussitesDeSuite: 1, erreursDeSuite: 0 };
    s.niveauPeche = { niveau: 5, reussitesDeSuite: 0, erreursDeSuite: 0 };
    s.niveauxAteliers = { mesures: 3 };
    expect(maitriseDe(s, 'defis').palier).toBe(4);
    // La pêche n'a que 3 paliers (ses niveaux 3 à 5 étaient identiques).
    expect(maitriseDe(s, 'peche').palier).toBe(3);
    expect(maitriseDe(s, 'mesures').palier).toBe(3);
    // Un atelier jamais joué part au palier 2, comme avant.
    expect(maitriseDe(s, 'formes').palier).toBe(2);
    expect(maitriseDe(s, 'horloge').palier).toBe(1);
  });

  it('une maîtrise enregistrée passe avant les anciens niveaux', () => {
    const s = sauvegardeNeuve();
    s.niveauDefis = { niveau: 4, reussitesDeSuite: 0, erreursDeSuite: 0 };
    s.maitrise = { defis: maitriseAuPalier(2) };
    expect(maitriseDe(s, 'defis').palier).toBe(2);
  });

  it('le nombre de paliers en CE2', () => {
    expect(paliersDe('defis')).toBe(5);
    expect(paliersDe('horloge')).toBe(5);
    expect(paliersDe('peche')).toBe(3);
    expect(paliersDe('fractions')).toBe(3);
  });
});
