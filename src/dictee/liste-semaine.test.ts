import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dicteeNeuve } from './etat.ts';
import { installerListeDeLaSemaine, partieDeLaSemaine } from './liste-semaine.ts';

const FICHIER = `# Dictée n°6 : La chambre
une chambre | Ma chambre est au premier étage.
le lit | Le soir, je lis dans mon lit.

# Les anciens mots (semaines passées)
# Dictée n°5 : La Préhistoire
la grotte | La famille dort au fond de la grotte.
`;

describe('la liste de dictée arrive avec le jeu', () => {
  it('seule la première partie est la liste de la semaine', () => {
    expect(partieDeLaSemaine(FICHIER)).not.toContain('grotte');
    expect(partieDeLaSemaine(FICHIER)).toContain('le lit');
  });

  it('une nouvelle liste s’installe une fois ; l’ancienne passe en mémoire', () => {
    const avant = { ...dicteeNeuve(), titre: 'Dictée n°5 : La Préhistoire', mots: [{ w: 'la grotte', phrase: '' }] };
    const apres = installerListeDeLaSemaine(avant, FICHIER, '2026-11-29');
    expect(apres.titre).toBe('Dictée n°6 : La chambre');
    expect(apres.mots.map((m) => m.w)).toEqual(['une chambre', 'le lit']);
    expect(Object.keys(apres.memoire)).toContain('la grotte');
    expect(apres.listeInstallee).toContain('Dictée n°6 : La chambre');
    // Déjà installée : rien ne bouge (une correction du parent resterait).
    const corrigee = { ...apres, mots: [...apres.mots, { w: 'la chaise', phrase: '' }] };
    expect(installerListeDeLaSemaine(corrigee, FICHIER, '2026-11-30')).toBe(corrigee);
    // Une phrase corrigée dans le jeu : la liste revient, la progression des mots est gardée.
    const avecProgres = { ...apres, progres: { 'le lit': { b: 2 } } } as unknown as typeof apres;
    const nouvelle = installerListeDeLaSemaine(avecProgres, FICHIER.replace('je lis dans mon lit', 'je me couche dans mon lit'), '2026-11-30');
    expect(nouvelle.mots[1]!.phrase).toBe('Le soir, je me couche dans mon lit.');
    expect(nouvelle.progres['le lit']).toBeDefined();
  });

  it('la liste du jeu est bien formée : un titre, des mots, chacun avec sa phrase qui le contient', () => {
    const fichier = readFileSync('content/ville/mots-dictee.txt', 'utf8');
    const texte = partieDeLaSemaine(fichier);
    expect(texte.startsWith('# Dictée n°')).toBe(true);
    const lignes = texte.split('\n').slice(1).filter((l) => l.trim());
    expect(lignes.length).toBeGreaterThan(5);
    for (const l of lignes) {
      const [mot, phrase] = l.split('|').map((x) => x.trim());
      expect(phrase).toBeTruthy();
      // Le mot (sans son article) est dans sa phrase.
      const nu = mot!.replace(/^(une|un|les|le|la)\s+|^l['’]/i, '').toLowerCase();
      expect(phrase!.toLowerCase().replace(/’/g, "'")).toContain(nu.replace(/’/g, "'"));
    }
  });
});
