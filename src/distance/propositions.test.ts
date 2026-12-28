import { describe, expect, it } from 'vitest';
import { aDecider } from './propositions.ts';

const demande = { id: 'tarte-2026-01-01', donneur: 'epiciere', destinataire: 'epiciere', fournit: [], besoin: [{ produit: 'poire', nombre: 3 }], recompense: [200], texte: 'Des poires ?', rappel: '3 poires.', merci: 'Merci !' };
const preparation = { jour: '2026-01-01', demandes: [demande, { id: 'mal-formee' }] };

describe('les propositions à décider sur le téléphone', () => {
  it('montre les demandes bien formées, avec la clé de validations.json', () => {
    expect(aDecider(preparation, {}).map((p) => p.cle)).toEqual(['demande:reve-tarte-2026-01-01']);
  });
  it('cache ce que la tablette a déjà décidé', () => {
    expect(aDecider(preparation, { 'demande:reve-tarte-2026-01-01': 'refusee' })).toEqual([]);
  });
});
