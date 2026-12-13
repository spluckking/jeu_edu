import { describe, expect, it } from 'vitest';
import { EXERCICES_PAR_JOUR, exercicesDuJour, type EntreeDuJour, type IdExercice } from './fete-du-jour.ts';

const TOUS: IdExercice[] = ['tables', 'mots', 'calcul', 'heure', 'homophones', 'monnaie', 'mesures', 'fractions', 'nombres', 'formes', 'phrases', 'corps', 'geographie'];
const h = (justes: number, total: number, dernier?: string) => ({ recents: { justes, total }, ...(dernier ? { dernier } : {}) });
const entree = (e: Partial<EntreeDuJour>): EntreeDuJour => ({ devoirs: [], possibles: TOUS, historique: {}, hasard: () => 0.5, ...e });

describe('les 3 exercices du jour à la fête', () => {
  it('jamais plus de 3, chacun chez un forain différent', () => {
    for (let i = 0; i < 200; i++) {
      const choix = exercicesDuJour(entree({ hasard: Math.random, devoirs: ['mesures', 'phrases', 'fractions', 'mots'] }));
      expect(choix).toHaveLength(EXERCICES_PAR_JOUR);
      expect(new Set(choix.map((c) => c.stand)).size).toBe(choix.length);
      expect(new Set(choix.map((c) => c.exercice)).size).toBe(choix.length);
    }
  });

  it('les devoirs d’abord', () => {
    const choix = exercicesDuJour(entree({ devoirs: ['mots', 'mesures'], historique: { heure: h(1, 10) } }));
    expect(choix.slice(0, 2)).toMatchObject([
      { exercice: 'mots', stand: 'confiserie', raison: 'devoirs' },
      { exercice: 'mesures', raison: 'devoirs' },
    ]);
    // Le mot du forain de la confiserie est pris : l'atelier va ailleurs.
    expect(choix[1]!.stand).not.toBe('confiserie');
    expect(choix[2]).toMatchObject({ exercice: 'heure', raison: 'faible' });
  });

  it('plus de 3 devoirs : ils tournent, le moins récemment fait d’abord', () => {
    const devoirs: IdExercice[] = ['formes', 'corps', 'homophones', 'fractions', 'geographie', 'phrases'];
    const lundi = exercicesDuJour(entree({ devoirs, historique: {} }));
    expect(lundi.map((c) => c.exercice)).toEqual(['formes', 'corps', 'homophones']);
    const mardi = exercicesDuJour(entree({ devoirs, historique: { formes: h(5, 6, '2026-11-30'), corps: h(5, 6, '2026-11-30'), homophones: h(5, 6, '2026-11-30') } }));
    expect(mardi.map((c) => c.exercice)).toEqual(['fractions', 'geographie', 'phrases']);
    expect(mardi.every((c) => c.raison === 'devoirs')).toBe(true);
  });

  it('puis le point faible le moins réussi, puis un exercice réussi pas vu depuis longtemps', () => {
    const choix = exercicesDuJour(
      entree({
        historique: {
          fractions: h(3, 10, '2026-11-25'),
          heure: h(6, 10, '2026-11-25'),
          calcul: h(10, 10, '2026-11-25'),
          formes: h(9, 10, '2026-11-10'),
        },
      }),
    );
    expect(choix.map((c) => [c.exercice, c.raison])).toEqual([
      ['fractions', 'faible'],
      ['formes', 'reussi'],
      // Le reste : jamais fait d'abord.
      [expect.any(String), 'autre'],
    ]);
    expect(['tables', 'mots', 'homophones', 'monnaie', 'mesures', 'nombres', 'phrases']).toContain(choix[2]!.exercice);
  });

  it('le choix du rêve passe avant les statistiques pour le point faible', () => {
    const choix = exercicesDuJour(entree({ duReve: ['nombres'], historique: { fractions: h(1, 10) } }));
    expect(choix[0]).toMatchObject({ exercice: 'nombres', raison: 'faible' });
  });

  it('un exercice sans travail aujourd’hui n’est jamais choisi', () => {
    const choix = exercicesDuJour(entree({ devoirs: ['tables'], possibles: ['calcul', 'heure', 'mesures', 'formes'] }));
    expect(choix.map((c) => c.exercice)).not.toContain('tables');
    expect(choix).toHaveLength(3);
  });

  it('les stands éteints par le parent ne prennent aucun exercice', () => {
    const choix = exercicesDuJour(entree({ devoirs: ['tables', 'mesures'], standsEteints: ['chamboule', 'confiserie', 'chantier'] }));
    expect(choix.map((c) => c.exercice)).not.toContain('tables');
    expect(choix.every((c) => c.stand === 'horloge' || c.stand === 'peche')).toBe(true);
    // Deux stands allumés : deux exercices au plus.
    expect(choix).toHaveLength(2);
    expect(choix[0]).toMatchObject({ exercice: 'mesures', raison: 'devoirs' });
  });

  it('trois ateliers prennent trois forains libres', () => {
    const choix = exercicesDuJour(entree({ devoirs: ['mesures', 'phrases', 'fractions'] }));
    expect(choix.map((c) => c.stand)).toEqual(['chamboule', 'confiserie', 'chantier']);
  });
});

describe('un devoir prioritaire (une évaluation à préparer)', () => {
  it('passe en premier, même s’il a été fait hier', () => {
    const devoirs: IdExercice[] = ['corps', 'formes', 'mesures', 'phrases', 'homophones'];
    const historique = { corps: h(9, 10, '2026-12-07'), formes: h(5, 10, '2026-12-01'), mesures: h(5, 10, '2026-12-01') };
    expect(exercicesDuJour(entree({ devoirs, historique })).map((c) => c.exercice)).not.toContain('corps');
    const choix = exercicesDuJour(entree({ devoirs, historique, prioritaire: 'corps' }));
    expect(choix[0]).toMatchObject({ exercice: 'corps', raison: 'devoirs' });
  });
});

describe('le dépôt du jour (les devoirs envoyés aujourd’hui)', () => {
  it('tous les exercices du dépôt passent d’abord, même plus de 3', () => {
    const choix = exercicesDuJour(entree({ depot: ['formes', 'phrases', 'corps', 'homophones'], devoirs: ['mesures'], prioritaire: 'fractions' }));
    expect(choix.map((c) => c.exercice)).toEqual(['formes', 'phrases', 'corps', 'homophones']);
    expect(choix.every((c) => c.raison === 'depot')).toBe(true);
    expect(new Set(choix.map((c) => c.stand)).size).toBe(4);
  });

  it('un petit dépôt : on complète jusqu’à 3 comme d’habitude', () => {
    const choix = exercicesDuJour(entree({ depot: ['formes'], devoirs: ['mesures'], prioritaire: 'corps' }));
    expect(choix.map((c) => [c.exercice, c.raison])).toEqual([
      ['formes', 'depot'],
      ['corps', 'devoirs'],
      ['mesures', 'devoirs'],
    ]);
  });

  it('jamais plus d’exercices que de stands allumés', () => {
    const choix = exercicesDuJour(entree({ depot: ['formes', 'phrases', 'corps', 'fractions', 'mesures', 'geographie'], standsEteints: ['peche'] }));
    expect(choix).toHaveLength(4);
  });
});
