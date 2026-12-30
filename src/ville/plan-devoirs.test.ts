import { describe, expect, it } from 'vitest';
import P from '../../content/ville/programme.json';
import { STANDS_ESSAI } from '../essais/stands-essai.ts';
import { ajouterJours, type Jour } from '../memoire/jours.ts';
import { ATELIERS } from '../reve/preparation.ts';
import { bilanDesFiches, depotDesFiches, etatFiche, fichesDuJour, REPONSES_PAR_JOUR, revisionDesFiches, suitePrevue, type Fiche, type ReponseDatee } from './plan-devoirs.ts';

const fiche = (id: string, pour: Jour, plus: Partial<Fiche> = {}): Fiche => ({ id, pour, depuis: '2026-12-26', titre: `${id}.`, annonce: id, exercice: 'phrases', notions: [`phrases.${id}`], valide: true, ...plus });
/** Un jour de travail sur une fiche : 6 réponses, dont « justes » bonnes. */
const travail = (f: Fiche, jour: Jour, justes = 6): ReponseDatee[] => Array.from({ length: 6 }, (_, i) => ({ instant: `${jour}T18:0${i}:00`, competence: `${f.notions[i % f.notions.length]}.detail`, reussi: i < justes, aide: false }));
const ids = (l: readonly Fiche[]): string[] => l.map((f) => f.id);

const lundi = [fiche('a', '2027-01-04'), fiche('b', '2027-01-04'), fiche('c', '2027-01-04')];
const evaluation = fiche('eval', '2027-01-08', { exercice: 'nombres', notions: ['nombres.soustraction', 'nombres.verifier'], evaluation: true });
const jeudi = fiche('jeudi', '2027-01-07');

describe('l’état d’une fiche', () => {
  it('réussie : elle revient deux jours plus tard, puis elle est sue', () => {
    const a = lundi[0]!;
    expect(etatFiche(a, [], '2026-12-27')).toMatchObject({ reussis: 0, finie: false, prochain: '2026-12-26' });
    const un = travail(a, '2026-12-27');
    expect(etatFiche(a, un, '2026-12-27')).toMatchObject({ reussis: 1, finie: false, prochain: '2026-12-29' });
    expect(etatFiche(a, [...un, ...travail(a, '2026-12-29')], '2026-12-29').finie).toBe(true);
  });
  it('ratée : elle revient dès le lendemain, sans s’acharner', () => {
    const a = lundi[0]!;
    expect(etatFiche(a, travail(a, '2026-12-27', 2), '2026-12-27')).toMatchObject({ reussis: 0, prochain: '2026-12-28' });
    const cinq = [27, 28, 29, 30, 31].flatMap((j) => travail(a, `2026-12-${j}`, 1));
    expect(etatFiche(a, cinq, '2026-12-31').finie).toBe(true);
  });
  it('toutes ses notions doivent être vues ; une aide ne compte pas ; rien d’avant la fiche', () => {
    const uneSeule = travail(evaluation, '2026-12-28').filter((r) => r.competence!.startsWith('nombres.soustraction'));
    expect(etatFiche(evaluation, uneSeule, '2026-12-28').jours).toEqual([]);
    const a = lundi[0]!;
    expect(etatFiche(a, travail(a, '2026-12-27').map((r) => ({ ...r, aide: true })), '2026-12-27').reussis).toBe(0);
    expect(etatFiche(a, travail(a, '2026-12-20'), '2026-12-27').jours).toEqual([]);
  });
  it('sortir de l’atelier après quelques réponses ne compte pas pour un jour fait', () => {
    const a = lundi[0]!;
    expect(REPONSES_PAR_JOUR).toBe(P.questionsParStand);
    expect(etatFiche(a, travail(a, '2026-12-27').slice(0, 1), '2026-12-27')).toMatchObject({ jours: [], reussis: 0, finie: false });
    expect(etatFiche(a, travail(a, '2026-12-27').slice(0, REPONSES_PAR_JOUR - 1), '2026-12-27').jours).toEqual([]);
    expect(etatFiche(a, travail(a, '2026-12-27'), '2026-12-27').jours).toHaveLength(1);
  });
});

describe('les fiches du jour', () => {
  it('une nouvelle fiche par jour, celles à rendre d’abord ; au plus deux avec une révision', () => {
    expect(ids(fichesDuJour([jeudi, ...lundi], [], '2026-12-27'))).toEqual(['a']);
    const j = travail(lundi[0]!, '2026-12-27');
    expect(ids(fichesDuJour([jeudi, ...lundi], j, '2026-12-28'))).toEqual(['b']);
    expect(ids(fichesDuJour([jeudi, ...lundi], [...j, ...travail(lundi[1]!, '2026-12-28')], '2026-12-29'))).toEqual(['c', 'a']);
  });
  it('une fiche ratée la veille passe avant une révision réussie', () => {
    const j = [...travail(lundi[0]!, '2026-12-27'), ...travail(lundi[1]!, '2026-12-28', 1)];
    expect(ids(fichesDuJour(lundi, j, '2026-12-29'))).toEqual(['c', 'b']);
  });
  it('ce qui est fait dans la journée ne change pas le choix du jour', () => {
    expect(ids(fichesDuJour(lundi, travail(lundi[0]!, '2026-12-27'), '2026-12-27'))).toEqual(['a']);
  });
  it('un jour sans jeu : rien ne se perd ; en retard, deux nouvelles par jour', () => {
    expect(ids(fichesDuJour(lundi, [], '2026-12-30'))).toEqual(['a']);
    expect(ids(fichesDuJour(lundi, [], '2027-01-02'))).toEqual(['a', 'b']);
  });
  it('rendue ou pas validée : elle n’est plus proposée', () => {
    expect(fichesDuJour(lundi, [], '2027-01-04')).toEqual([]);
    expect(fichesDuJour([fiche('x', '2027-01-04', { valide: false })], [], '2026-12-27')).toEqual([]);
  });
  it('une évaluation : révisée la veille même si elle est sue, et rien le jour même', () => {
    const sue = [1, 3, 5].flatMap((j) => travail(evaluation, `2027-01-0${j}`));
    expect(etatFiche(evaluation, sue, '2027-01-06').finie).toBe(true);
    expect(fichesDuJour([evaluation], sue, '2027-01-06')).toEqual([]);
    expect(ids(fichesDuJour([evaluation], sue, '2027-01-07'))).toEqual(['eval']);
    expect(fichesDuJour([evaluation], sue, '2027-01-08')).toEqual([]);
  });
  it('le rêve choisit ; un choix impossible est ignoré ; la veille d’une évaluation reste', () => {
    expect(ids(fichesDuJour([...lundi, jeudi], [], '2026-12-27', ['jeudi', 'c', 'inconnue']))).toEqual(['jeudi', 'c']);
    expect(ids(fichesDuJour(lundi, [], '2026-12-27', ['inconnue']))).toEqual(['a']);
    const autre = fiche('autre', '2027-01-15');
    expect(ids(fichesDuJour([evaluation, autre], [], '2027-01-07', ['autre']))).toEqual(['eval', 'autre']);
  });
  it('le dépôt du jour, et la révision', () => {
    const d = depotDesFiches([lundi[0]!, evaluation], '2026-12-29')!;
    expect(d.exercices).toEqual(['phrases', 'nombres']);
    expect(d.focus).toEqual(['phrases.a', 'nombres.soustraction', 'nombres.verifier']);
    expect(depotDesFiches([], '2026-12-29')).toBeUndefined();
    const j = travail(lundi[0]!, '2026-12-27');
    expect(revisionDesFiches([lundi[0]!], j, '2026-12-27', 'phrases')).toBe(false);
    expect(revisionDesFiches([lundi[0]!], j, '2026-12-29', 'phrases')).toBe(true);
    // Une fiche nouvelle avec une ancienne, au même stand : on découvre.
    expect(revisionDesFiches([lundi[0]!, lundi[1]!], j, '2026-12-29', 'phrases')).toBe(false);
  });
});

describe('les fiches du jeu', () => {
  const fiches = (P.fiches as Fiche[]);
  it('bien formées : des notions qui existent, des dates justes, des identifiants uniques', () => {
    const connues = new Set(STANDS_ESSAI.flatMap((a) => Object.keys(a.sortes).map((s) => `${a.id}.${s}`)));
    expect(new Set(fiches.map((f) => f.id)).size).toBe(fiches.length);
    for (const f of fiches) {
      expect(f.id).toMatch(/^[a-z0-9-]{2,60}$/);
      expect(f.depuis < f.pour).toBe(true);
      for (const j of [f.depuis, f.pour]) expect(ajouterJours(j, 0)).toBe(j);
      expect(ATELIERS).toContain(f.exercice);
      expect(f.notions.length).toBeGreaterThan(0);
      for (const n of f.notions) {
        expect(connues.has(n), n).toBe(true);
        expect(n.startsWith(`${f.exercice}.`)).toBe(true);
      }
    }
  });
  it('les devoirs de janvier 2027 tiennent dans les jours qui restent, même en commençant trois jours plus tard', () => {
    const validees = fiches.filter((f) => f.pour <= '2027-01-08').map((f) => ({ ...f, valide: true }));
    for (const depart of ['2026-12-26', '2026-12-27', '2026-12-29']) {
      const suite = suitePrevue(validees, [], depart);
      for (const f of validees) {
        const jours = suite.filter((x) => x.fiches.includes(f.id)).map((x) => x.jour);
        expect(jours.length, `${f.id} depuis le ${depart}`).toBeGreaterThanOrEqual(f.evaluation ? 3 : 2);
        expect(jours.at(-1)! < f.pour).toBe(true);
      }
      expect(Math.max(...suite.map((x) => x.fiches.length))).toBeLessThanOrEqual(2);
      expect(suite.find((x) => x.jour === '2027-01-07')?.fiches).toContain('soustraction-posee');
    }
  });
  it('le bilan pour le rêve : l’état du jour, et la suite à partir de demain', () => {
    const b = bilanDesFiches(lundi, travail(lundi[0]!, '2026-12-27'), '2026-12-27');
    expect(b.fiches[0]).toMatchObject({ id: 'a', reussis: 1, voulus: 2, prochain: '2026-12-29' });
    expect(b.suite[0]).toEqual({ jour: '2026-12-28', fiches: ['b'] });
  });
});
