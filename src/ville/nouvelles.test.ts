import { describe, expect, it } from 'vitest';
import { aDecider } from '../distance/propositions.ts';
import { lirePreparation } from '../reve/preparation.ts';
import { lireNouvelle, nouvelleDuJour } from './nouvelles.ts';

const n = (id: string) => ({ id, titre: 'La fontaine', phrases: ['La fontaine a gelé.', 'Elle brille au soleil.'], questions: [{ question: 'Qu’est-ce qui a gelé ?', choix: ['la fontaine', 'la rivière', 'le pont'], indice: 1 }] });

describe('les nouvelles du rêve', () => {
  it('refuse ce qui est mal formé', () => {
    expect(lireNouvelle(n('fontaine'))).toMatchObject({ id: 'fontaine' });
    expect(lireNouvelle(null)).toMatch(/illisible/);
    expect(lireNouvelle({ ...n('fontaine'), id: '<b>' })).toMatch(/identifiant/);
    expect(lireNouvelle({ ...n('fontaine'), phrases: ['Une.'] })).toMatch(/phrases/);
    expect(lireNouvelle({ ...n('fontaine'), questions: [] })).toMatch(/question/);
    expect(lireNouvelle({ ...n('fontaine'), questions: [{ ...n('x').questions[0], indice: 9 }] })).toMatch(/indice/);
  });

  it('une par jour, la même toute la journée, jamais deux fois', () => {
    const recues = [n('un1'), 'abîmée', n('deux')];
    expect(nouvelleDuJour(recues, {}, '2027-01-02')!.id).toBe('un1');
    expect(nouvelleDuJour(recues, { un1: '2027-01-02' }, '2027-01-02')!.id).toBe('un1');
    expect(nouvelleDuJour(recues, { un1: '2027-01-02' }, '2027-01-03')!.id).toBe('deux');
    expect(nouvelleDuJour(recues, { un1: '2027-01-02', deux: '2027-01-03' }, '2027-01-04')).toBeNull();
  });

  it('le parent la lit en entier sur son téléphone avant de décider', () => {
    const prep = { jour: '2027-01-02', nouvelles: [n('fontaine')], lecon: 'pivot' };
    expect(lirePreparation(prep)).toMatchObject({ lecon: 'pivot', nouvelles: [{ id: 'fontaine' }] });
    const p = aDecider(prep, {});
    expect(p).toMatchObject([{ cle: 'nouvelle:fontaine' }]);
    expect(p[0]!.lignes.join(' ')).toContain('La fontaine a gelé. Elle brille au soleil. Question : Qu’est-ce qui a gelé ?');
    expect(aDecider(prep, { 'nouvelle:fontaine': 'refusee' })).toEqual([]);
  });
});
