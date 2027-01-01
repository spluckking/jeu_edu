import { describe, expect, it } from 'vitest';
import { decisionsAAppliquer, fusionnerDecisions, lireDecisions, type Decision } from './decisions-telephone.ts';

const d = (oui: boolean, quand: string): Decision => ({ oui, quand, brut: { id: 'tarte' } });

describe('les décisions du téléphone', () => {
  it('ignore ce qui est mal formé', () => {
    expect(lireDecisions(null)).toEqual({});
    expect(lireDecisions({ 'demande:reve-tarte': d(true, 'a'), 'autre:x': d(true, 'a'), 'quete:abc': { oui: 'oui' } })).toEqual({ 'demande:reve-tarte': d(true, 'a') });
    expect(Object.keys(lireDecisions({ 'nouvelle:la-neige': d(true, 'a') }))).toEqual(['nouvelle:la-neige']);
  });

  it('ne revient pas sur une décision de la tablette', () => {
    const toutes = { 'demande:reve-tarte': d(true, 'a'), 'quete:jardin': d(false, 'a') };
    expect(decisionsAAppliquer(toutes, { 'demande:reve-tarte': 'refusee' }).map(([c]) => c)).toEqual(['quete:jardin']);
  });

  it('garde la plus récente', () => {
    expect(fusionnerDecisions({ 'quete:jardin': d(true, '2') }, { 'quete:jardin': d(false, '1') })['quete:jardin']!.oui).toBe(true);
  });
});
