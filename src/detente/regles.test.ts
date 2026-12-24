import { describe, expect, it } from 'vitest';
import { PisteAutos, Palais, RAYON_AUTO, Rebond, VolDesChaises, labyrinthe } from './regles.ts';

/** Un hasard qui rend toujours la même suite. */
function suite(graine: number): () => number {
  let g = graine;
  return () => (g = (g * 16807) % 2147483647) / 2147483647;
}

describe('les autos tamponneuses', () => {
  it('va vers le doigt et attrape l’étoile, sans jamais sortir de la piste', () => {
    for (let graine = 1; graine < 12; graine++) {
      const p = new PisteAutos(16, 11, suite(graine));
      let etoiles = 0;
      for (let i = 0; i < 60 * 40; i++) {
        p.viser(p.etoile.x, p.etoile.z);
        etoiles += p.maj(1 / 60).filter((e) => e.quoi === 'etoile').length;
        for (const a of p.autos) {
          expect(Math.abs(a.x)).toBeLessThanOrEqual(8 - RAYON_AUTO + 0.6);
          expect(Math.abs(a.z)).toBeLessThanOrEqual(5.5 - RAYON_AUTO + 0.6);
        }
      }
      expect(etoiles).toBeGreaterThan(8);
    }
  });

  it('avance aussi vite à 30 images par seconde qu’à 120', () => {
    const arrivee = (ips: number): number => {
      const p = new PisteAutos(16, 11, suite(3), 1);
      const x0 = p.autos[0]!.x;
      p.viser(6, -2.2);
      for (let i = 0; i < ips; i++) p.maj(1 / ips);
      return p.autos[0]!.x - x0;
    };
    expect(Math.abs(arrivee(30) - arrivee(120))).toBeLessThan(0.3);
  });
});

describe('le trampoline', () => {
  it('monte quand on touche au bon moment, une fois par rebond', () => {
    const r = new Rebond();
    expect(r.toucher()).toBe('record');
    expect(r.toucher()).toBeNull();
    expect(r.hauteur).toBe(3);
  });

  it('ne redescend jamais, même en touchant au mauvais moment', () => {
    const r = new Rebond();
    while (r.phase < 0.5) r.maj(1 / 60);
    expect(r.toucher()).toBe('rate');
    expect(r.hauteur).toBe(2);
  });

  it('plafonne à 8', () => {
    const r = new Rebond();
    for (let i = 0; i < 60 * 60; i++) {
      if (r.pres()) r.toucher();
      r.maj(1 / 60);
    }
    expect(r.hauteur).toBe(8);
    expect(r.record).toBe(8);
  });
});

describe('le palais des glaces', () => {
  it('a toujours un chemin jusqu’à la sortie, à toutes les tailles', () => {
    for (let graine = 1; graine < 30; graine++) {
      const [c, l] = [5 + (graine % 5), 4 + (graine % 3)];
      const murs = labyrinthe(c, l, suite(graine));
      const vu = new Set(['0,0']);
      const file: Array<[number, number]> = [[0, 0]];
      for (let f = file.pop(); f; f = file.pop()) {
        const [x, y] = f;
        [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], m) => {
          const cle = `${x + dx!},${y + dy!}`;
          if (murs[y]![x]![m] || vu.has(cle)) return;
          vu.add(cle);
          file.push([x + dx!, y + dy!]);
        });
      }
      expect(vu.size).toBe(c * l);
    }
  });

  it('avance d’une case ouverte, pas à travers un mur ni de deux cases', () => {
    const p = new Palais(suite(5));
    const libre = p.ouvertes()[0]!;
    const mur = [{ x: 1, y: 0 }, { x: 0, y: 1 }].find((k) => k.x !== libre.x || k.y !== libre.y)!;
    if (p.ouvertes().length === 1) expect(p.aller(mur.x, mur.y)).toBe('mur');
    expect(p.aller(2, 0)).toBeNull();
    expect(p.aller(libre.x, libre.y)).toBe('pas');
    expect(p.moi).toEqual(libre);
  });

  it('grandit jusqu’à 9 cases sur 6', () => {
    const p = new Palais(suite(5));
    for (let i = 0; i < 10; i++) p.suivant();
    expect([p.colonnes, p.lignes]).toEqual([9, 6]);
  });
});

describe('les chaises volantes', () => {
  it('monte en appuyant, descend en lâchant, et reste entre ses deux hauteurs', () => {
    const v = new VolDesChaises(suite(2), 5);
    for (let i = 0; i < 300; i++) v.maj(1 / 60, true, i / 60);
    expect(v.y).toBe(VolDesChaises.HAUT);
    for (let i = 0; i < 300; i++) v.maj(1 / 60, false, i / 60);
    expect(v.y).toBe(VolDesChaises.BAS);
  });

  it('éclate les ballons qu’on va chercher', () => {
    const v = new VolDesChaises(suite(7), 5);
    let eclates = 0;
    for (let i = 0; i < 60 * 40; i++) {
      const t = i / 60;
      const devant = v.ballons.filter((b) => b.loin > 0.5).sort((a, b) => a.loin - b.loin)[0];
      eclates += v.maj(1 / 60, devant !== undefined && VolDesChaises.hauteur(devant, t) > v.y + v.vy * 0.25, t).length;
    }
    expect(eclates).toBeGreaterThan(15);
  });
});
