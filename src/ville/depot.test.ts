import { describe, expect, it } from 'vitest';
import { arriveesDesDepots, depotDuJour, estRevision, notionDe, notionsDuDepot, notionsRestantes, planDuDepot, REPRISES_REVISION, type Depot } from './depot.ts';

const SORTES = ['polygone', 'cotesEgaux', 'milieu', 'droiteSegment', 'angle', 'nom', 'cotes', 'anglesDroits'];
const geometrie = (jour: string): Depot => ({ jour, titre: 'Géométrie.', exercices: ['formes'], focus: ['formes.angle', 'formes.milieu'] });

describe('les dépôts de devoirs', () => {
  it('le dépôt du jour réunit les envois du même jour', () => {
    const depots = [geometrie('2026-12-13'), { jour: '2026-12-13', titre: 'a / à.', exercices: ['homophones'], focus: ['homophones.a'] }, geometrie('2026-12-14')];
    expect(depotDuJour(depots, '2026-12-13')).toEqual({ jour: '2026-12-13', titre: 'Géométrie. a / à.', exercices: ['formes', 'homophones'], focus: ['formes.angle', 'formes.milieu', 'homophones.a'] });
    expect(depotDuJour(depots, '2026-12-15')).toBeUndefined();
  });

  it('les mêmes devoirs renvoyés un autre jour : une révision', () => {
    const depots = [geometrie('2026-12-13'), geometrie('2026-12-14'), { jour: '2026-12-14', titre: '', exercices: ['phrases'], focus: ['phrases.type'] }];
    const lundi = depotDuJour(depots, '2026-12-14')!;
    expect(estRevision(depots, depotDuJour(depots, '2026-12-13')!, 'formes')).toBe(false);
    expect(estRevision(depots, lundi, 'formes')).toBe(true);
    expect(estRevision(depots, lundi, 'phrases')).toBe(false);
    // Même atelier, autre leçon : pas une révision.
    const autre = [geometrie('2026-12-13'), { jour: '2026-12-14', titre: '', exercices: ['formes'], focus: ['formes.polygone'] }];
    expect(estRevision(autre, depotDuJour(autre, '2026-12-14')!, 'formes')).toBe(false);
  });

  it('les notions : celles du focus, sinon toutes les sortes de l’atelier', () => {
    expect(notionsDuDepot('formes', SORTES, ['formes.angle', 'formes.milieu.moitie', 'phrases.type'])).toEqual(['formes.milieu', 'formes.angle']);
    expect(notionsDuDepot('formes', SORTES, ['formes'])).toHaveLength(SORTES.length);
    expect(notionsDuDepot('formes', SORTES, [])).toHaveLength(SORTES.length);
    expect(notionDe('formes.angle.aigu')).toBe('formes.angle');
  });

  it('le jour du dépôt : chaque notion vue une fois suffit', () => {
    const notions = ['formes.milieu', 'formes.angle'];
    expect(notionsRestantes(notions, [], false)).toEqual(notions);
    expect(notionsRestantes(notions, [{ competence: 'formes.angle.obtus', reussi: false }], false)).toEqual(['formes.milieu']);
  });

  it('en révision : chaque notion réussie du premier coup, sans aide (ou trop tentée)', () => {
    const notions = ['formes.milieu', 'formes.angle'];
    const rate = { competence: 'formes.angle.aigu', reussi: false };
    expect(notionsRestantes(notions, [rate, { competence: 'formes.milieu.moitie', reussi: true }], true)).toEqual(['formes.angle']);
    expect(notionsRestantes(notions, [{ competence: 'formes.angle.droit', reussi: true, aide: true }], true)).toContain('formes.angle');
    expect(notionsRestantes(notions, [{ competence: 'formes.angle.droit', reussi: true }], true)).toEqual(['formes.milieu']);
    const tropTentee = Array.from({ length: 1 + REPRISES_REVISION }, () => rate);
    expect(notionsRestantes(['formes.angle'], tropTentee, true)).toEqual([]);
  });

  it('le plan : chaque notion restante une fois, puis complété avec les notions de l’atelier', () => {
    const deux = ['formes.milieu', 'formes.angle'];
    expect(planDuDepot(deux, deux, 6)).toEqual(['milieu', 'angle', 'milieu', 'angle', 'milieu', 'angle']);
    // Reprise après une sortie : il reste 3 questions, dont une notion jamais vue.
    expect(planDuDepot(deux, ['formes.angle'], 3)).toEqual(['angle', 'milieu', 'angle']);
    expect(planDuDepot(deux, [], 2)).toEqual(['milieu', 'angle']);
    expect(planDuDepot(deux, deux, 0)).toEqual(['milieu', 'angle']);
    expect(planDuDepot([], [], 6)).toEqual([]);
    // L'Hexagone n'a qu'une question : une seule fois.
    const france = ['geographie.hexagone', 'geographie.nommer'];
    expect(planDuDepot(france, france, 4)).toEqual(['hexagone', 'nommer', 'nommer', 'nommer']);
    expect(planDuDepot(['geographie.hexagone'], ['geographie.hexagone'], 4)).toEqual(['hexagone']);
    // Ratée la première fois : on la repose, sinon l'atelier ne finirait jamais.
    expect(planDuDepot(['geographie.hexagone'], [], 2)).toEqual(['hexagone', 'hexagone']);
  });

  it('un dépôt compte le jour où la tablette le reçoit, sauf s’il est trop vieux', () => {
    const depots = [geometrie('2026-12-01'), geometrie('2026-12-13')];
    const vues = arriveesDesDepots(depots, '2026-12-14', {});
    expect(vues).toEqual({ 'depot:2026-12-01': '2026-12-01', 'depot:2026-12-13': '2026-12-14' });
    expect(depotDuJour(depots, '2026-12-14', vues)?.jour).toBe('2026-12-14');
    expect(depotDuJour(depots, '2026-12-13', vues)).toBeUndefined();
    // Déjà reçu : rien de nouveau ; un dépôt d'un jour à venir attend.
    expect(arriveesDesDepots(depots, '2026-12-15', vues)).toEqual({});
    expect(arriveesDesDepots([geometrie('2026-12-20')], '2026-12-15', {})).toEqual({});
  });
});
