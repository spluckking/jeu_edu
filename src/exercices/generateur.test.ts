import { describe, expect, it } from 'vitest';
import { genererExercice, type Personne } from './generateur.ts';

function hasardFixe(graine = 11): () => number {
  let g = graine;
  return () => {
    g = (g * 16807) % 2147483647;
    return g / 2147483647;
  };
}

const gens: Personne[] = [
  { nom: 'Marcel', feminin: false, objets: 'ballons' },
  { nom: 'Lila', feminin: true, objets: 'bonbons' },
];

/** Recalcule la réponse à partir des nombres de l'identifiant. */
function recalculer(id: string): number {
  const [, calcul] = id.split(':');
  const m = /^(\d+)([+\-x])(\d+)$/.exec(calcul ?? '');
  if (!m) throw new Error(id);
  const a = Number(m[1]);
  const b = Number(m[3]);
  return m[2] === '+' ? a + b : m[2] === '-' ? a - b : a * b;
}

describe('exercices générés', () => {
  it('la réponse est toujours juste, positive, sous 100 jusqu’au palier 4 et sous 1 000 au palier 5', () => {
    const hasard = hasardFixe();
    for (let niveau = 1; niveau <= 5; niveau++) {
      for (let i = 0; i < 300; i++) {
        const e = genererExercice(niveau, hasard, gens);
        const r = Number(e.reponse);
        expect(r, e.id).toBe(recalculer(e.id));
        expect(r).toBeGreaterThan(0);
        expect(r).toBeLessThan(niveau === 5 ? 1000 : 100);
      }
    }
  });

  it('palier 5 : 3 chiffres, une seule retenue, aux unités', () => {
    const hasard = hasardFixe(11);
    const d = (n: number): number => Math.floor(n / 10) % 10;
    for (let i = 0; i < 300; i++) {
      const e = genererExercice(5, hasard, gens);
      if (e.probleme) continue;
      const [, a, signe, b] = /^(\d+)([+-])(\d+)$/.exec(e.id.split(':')[1]!)!.map((x, k) => (k === 2 ? x : Number(x))) as [unknown, number, string, number];
      expect(a).toBeGreaterThanOrEqual(100);
      expect(b).toBeGreaterThanOrEqual(100);
      if (signe === '+') {
        expect((a % 10) + (b % 10)).toBeGreaterThanOrEqual(10);
        expect(d(a) + d(b) + 1).toBeLessThan(10);
      } else {
        expect(a % 10).toBeLessThan(b % 10);
        expect(d(a) - 1).toBeGreaterThanOrEqual(d(b));
      }
    }
  });

  it('niveau 1 : pas de retenue et pas de problème', () => {
    const hasard = hasardFixe(5);
    for (let i = 0; i < 200; i++) {
      const e = genererExercice(1, hasard, gens);
      expect(e.probleme).toBe(false);
      expect(e.id).not.toContain('-r:');
    }
  });

  it('un problème parle d’une foraine au féminin', () => {
    const hasard = hasardFixe(9);
    const lila = [gens[1] as Personne];
    const pb = Array.from({ length: 200 }, () => genererExercice(4, hasard, lila)).filter((e) => e.probleme);
    expect(pb.length).toBeGreaterThan(20);
    for (const e of pb) {
      expect(e.enonce).toContain('Lila');
      expect(e.enonce).not.toMatch(/\bIl en\b|-t-il maintenant|a-t-il de/);
    }
  });
});
