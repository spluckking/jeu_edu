import { describe, expect, it } from 'vitest';
import { Niveau, NIVEAU_MAX } from './niveau.ts';
import { PisteAutos, RAYON_AUTO } from './regles-autos.ts';
import { VolDesChaises } from './regles-chaises.ts';
import { labyrinthe, Palais, pas, solution } from './regles-glaces.ts';
import { HAUTEUR_MAX, Rebond } from './regles-trampoline.ts';

/** Un hasard qui rend toujours la même suite. */
function suite(graine: number): () => number {
  let g = graine;
  return () => (g = (g * 16807) % 2147483647) / 2147483647;
}
/** Un niveau qui ne bouge pas, pour essayer une difficulté ; il garde les notes reçues. */
class Fixe extends Niveau {
  notes: number[] = [];
  constructor(private readonly n: number) {
    super(n);
  }
  override get valeur(): number {
    return this.n;
  }
  override noter(note: number): void {
    this.notes.push(note);
  }
  get moyenne(): number {
    return this.notes.reduce((a, b) => a + b, 0) / Math.max(1, this.notes.length);
  }
}
const TOUS = Array.from({ length: NIVEAU_MAX }, (_, i) => i + 1);

describe('le niveau d’un manège', () => {
  it('monte de plus en plus vite quand tout réussit, sans dépasser 12', () => {
    const n = new Niveau(1);
    for (let i = 0; i < 5; i++) n.noter(1);
    expect(n.valeur).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < 30; i++) n.noter(1);
    expect(n.valeur).toBe(NIVEAU_MAX);
  });

  it('redescend quand c’est difficile, sans passer sous 1, et prévient pour la sauvegarde', () => {
    let garde = 0;
    const n = new Niveau(6, (v) => (garde = v));
    n.noter(0.2);
    expect(garde).toBeCloseTo(5.25);
    n.noter(0.2);
    expect(garde).toBeCloseTo(3.75);
    for (let i = 0; i < 9; i++) n.noter(0);
    expect(n.valeur).toBe(1);
  });

  it('reste là quand c’est juste comme il faut ; un niveau abîmé repart de 1', () => {
    const n = new Niveau(4);
    n.noter(0.65);
    expect(n.valeur).toBe(4);
    expect(new Niveau(Number.NaN).valeur).toBe(1);
  });
});

/** Un joueur correct : il vise l'étoile la plus proche, sinon l'auto qui en porte, et réfléchit un peu. */
function conduire(niveau: Niveau, graine: number, secondes: number, [l, p]: [number, number] = [16, 12]): { piste: PisteAutos; vus: Record<string, number> } {
  const piste = new PisteAutos(l, p, suite(graine), niveau);
  const vus: Record<string, number> = {};
  for (let i = 0; i < 60 * secondes; i++) {
    if (i % 15 === 0) {
      const moi = piste.autos[0]!;
      const loin = (c: { x: number; z: number }): number => Math.hypot(c.x - moi.x, c.z - moi.z);
      const but = [...piste.etoiles.filter((e) => e.vol <= 0), ...piste.autos.filter((a) => a.butin)].sort((a, b) => loin(a) - loin(b))[0];
      if (but) piste.viser(but.x, but.z);
    }
    for (const e of piste.maj(1 / 60)) vus[e.quoi] = (vus[e.quoi] ?? 0) + 1;
    for (const a of piste.autos) {
      expect(Math.abs(a.x)).toBeLessThanOrEqual(l / 2 - RAYON_AUTO + 0.7);
      expect(Math.abs(a.z)).toBeLessThanOrEqual(p / 2 - RAYON_AUTO + 0.7);
    }
  }
  return { piste, vus };
}

describe('les autos tamponneuses', () => {
  it.each(TOUS)('au niveau %i, un joueur correct finit des figures, sans que rien ne sorte de la piste', (n) => {
    const { vus } = conduire(new Fixe(n), n + 3, 90);
    expect(vus.figure ?? 0).toBeGreaterThan(3);
  });

  it('au niveau 1, personne ne prend d’étoile ; plus haut, on tamponne pour les récupérer', () => {
    expect(conduire(new Fixe(1), 5, 60).vus.volee ?? 0).toBe(0);
    const { vus } = conduire(new Fixe(8), 5, 120);
    expect(vus.volee ?? 0).toBeGreaterThan(3);
    expect(vus.lachee ?? 0).toBeGreaterThan(1);
  });

  it('aucune étoile ne se perd', () => {
    const niveau = new Fixe(9);
    const piste = new PisteAutos(16, 12, suite(4), niveau);
    const total = piste.etoiles.length;
    let prises = 0;
    for (let i = 0; i < 60 * 25; i++) {
      const cible = piste.autos.slice(1).find((a) => a.butin) ?? piste.autos[2]!;
      piste.viser(cible.x, cible.z);
      const e = piste.maj(1 / 60);
      prises += e.filter((x) => x.quoi === 'etoile').length;
      if (e.some((x) => x.quoi === 'figure')) break;
      expect(prises + piste.etoiles.length + piste.autos.reduce((s, a) => s + a.butin, 0)).toBe(total);
    }
  });

  it('avance aussi vite à 30 images par seconde qu’à 120', () => {
    const arrivee = (ips: number): number => {
      const p = new PisteAutos(16, 11, suite(3), new Fixe(1), 1);
      const x0 = p.autos[0]!.x;
      p.viser(6, -2.2);
      for (let i = 0; i < ips; i++) p.maj(1 / ips);
      return p.autos[0]!.x - x0;
    };
    expect(Math.abs(arrivee(30) - arrivee(120))).toBeLessThan(0.3);
  });
});

describe('le trampoline', () => {
  it('monte quand on touche au bon moment, une fois par rebond, et ne redescend jamais', () => {
    const r = new Rebond(suite(1), new Fixe(1));
    expect(r.toucher()).toBe('record');
    expect(r.toucher()).toBeNull();
    expect(r.hauteur).toBe(3);
    while (r.phase < 0.5) r.maj(1 / 60);
    // En l'air, toucher commence une figure : ce n'est pas une erreur.
    expect(r.toucher()).toBeNull();
    while (r.phase < 0.75) r.maj(1 / 60);
    expect(r.toucher()).toBe('rate');
    expect(r.hauteur).toBe(3);
  });

  it.each(TOUS)('au niveau %i, il a le temps de suivre toutes les flèches (une toutes les 0,38 s)', (n) => {
    const niveau = new Fixe(n);
    const r = new Rebond(suite(n), niveau);
    let attente = 0;
    let plus = 0;
    for (let i = 0; i < 60 * 90; i++) {
      if (r.pres()) r.toucher();
      const saut = r.maj(1 / 60);
      attente = saut ? 0.5 : attente - 1 / 60;
      plus = Math.max(plus, r.fleches.length);
      if (attente > 0 || r.faites >= r.fleches.length) continue;
      expect(r.glisser(r.fleches[r.faites]!)).not.toBe('autre');
      attente = 0.38;
    }
    expect(r.record).toBe(HAUTEUR_MAX);
    expect(niveau.moyenne).toBeGreaterThan(0.9);
    expect(plus).toBe(Math.min(4, 1 + Math.floor((n - 1) / 2.4)));
  });

  it('une mauvaise flèche ne fait rien perdre : on peut réessayer', () => {
    const r = new Rebond(suite(2), new Fixe(5));
    while (!r.fleches.length) {
      if (r.pres()) r.toucher();
      r.maj(1 / 60);
    }
    const bon = r.fleches[0]!;
    expect(r.glisser(bon === 'haut' ? 'bas' : 'haut')).toBe('autre');
    expect(['bien', 'finie']).toContain(r.glisser(bon));
  });
});

describe('le palais des glaces', () => {
  it('le labyrinthe relie toutes ses cases', () => {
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

  it.each(TOUS)('au niveau %i, chaque palais a une issue, et jamais de cul-de-sac sans retour', (n) => {
    for (let graine = 1; graine < 7; graine++) {
      const p = new Palais(suite(graine * 31), new Fixe(n), graine % 2 === 0);
      // De partout où l'on peut arriver, la sortie reste possible : il ne reste jamais coincé.
      const vus = new Set<string>();
      const file = [p.etat];
      for (let i = 0; i < file.length; i++) {
        const e = file[i]!;
        const cle = JSON.stringify(e);
        if (vus.has(cle)) continue;
        vus.add(cle);
        expect(solution(p.plan, e)).not.toBeNull();
        for (let m = 0; m < 4; m++) {
          const s = pas(p.plan, e, m);
          if (s) file.push(s.etat);
        }
      }
    }
  });

  it('en suivant la solution, on sort, avec la meilleure note', () => {
    const niveau = new Fixe(9);
    const p = new Palais(suite(12), niveau);
    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    let fin = false;
    for (const m of solution(p.plan, p.etat)!) {
      p.maj(0.8);
      const r = p.aller(p.etat.x + DIRS[m]![0]!, p.etat.y + DIRS[m]![1]!);
      fin = r !== null && r !== 'mur' && r.quoi === 'sortie';
    }
    expect(fin).toBe(true);
    expect(niveau.moyenne).toBeGreaterThanOrEqual(0.8);
  });

  it('montre le début du chemin à qui cherche longtemps, et adoucit la suite', () => {
    const p = new Palais(suite(3), new Fixe(5));
    let aide = null;
    for (let i = 0; i < 17 && !aide; i++) aide = p.maj(1);
    expect(aide!.length).toBeGreaterThan(0);
  });

  it('refuse d’aller en biais', () => {
    expect(new Palais(suite(5), new Fixe(1)).aller(1, 1)).toBeNull();
  });
});

describe('les chaises volantes', () => {
  it('monte en appuyant, descend en lâchant, et reste entre ses deux hauteurs', () => {
    const v = new VolDesChaises(suite(2), 5, new Fixe(1));
    for (let i = 0; i < 300; i++) v.maj(1 / 60, true, i / 60);
    expect(v.y).toBe(VolDesChaises.HAUT);
    for (let i = 0; i < 300; i++) v.maj(1 / 60, false, i / 60);
    expect(v.y).toBe(VolDesChaises.BAS);
  });

  it.each(TOUS)('au niveau %i, un bon joueur suit les files de ballons', (n) => {
    const niveau = new Fixe(n);
    const v = new VolDesChaises(suite(n + 7), 5, niveau);
    let files = 0;
    let appui = false;
    for (let i = 0; i < 60 * 60; i++) {
      const t = i / 60;
      // Il décide dix fois par seconde, d'après le prochain ballon.
      if (i % 6 === 0) {
        const b = v.ballons.filter((x) => x.loin > 0.6).sort((a, c) => a.loin - c.loin)[0];
        appui = b !== undefined && VolDesChaises.hauteur(b, t) > v.y + v.vy * 0.28;
      }
      files += v.maj(1 / 60, appui, t).filter((e) => e.quoi === 'file').length;
    }
    expect(files).toBeGreaterThan(2);
    expect(niveau.moyenne).toBeGreaterThan(0.75);
  });
});
