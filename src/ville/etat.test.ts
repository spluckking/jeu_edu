import { describe, expect, it } from 'vitest';
import { etatNeuf, lireEtat, natureDeLEtat, VERSION_ETAT } from './etat.ts';

describe('état de la ville', () => {
  it('un état illisible repart de zéro', () => {
    expect(lireEtat(null)).toEqual(etatNeuf());
    expect(lireEtat('n’importe quoi')).toEqual(etatNeuf());
  });

  it('garde la position et les dialogues lus, ignore le reste', () => {
    const e = lireEtat({ position: { x: 2, z: -3, cap: 1 }, lus: ['forain-accueil', 4], autre: true });
    expect(e.position).toEqual({ x: 2, z: -3, cap: 1 });
    expect(e.lus).toEqual(['forain-accueil']);
  });

  it('garde le prénom du personnage, nettoyé', () => {
    expect(lireEtat({ prenom: '  Zoé ' }).prenom).toBe('Zoé');
    expect(lireEtat({ prenom: 3 }).prenom).toBe('');
  });

  it('une position abîmée reprend la position de départ', () => {
    expect(lireEtat({ position: { x: 'a', z: 1, cap: 0 } }).position).toEqual(etatNeuf().position);
  });

  it('reprend une sauvegarde de la version 1 sans argent ni panier', () => {
    const e = lireEtat({ version: 1, position: { x: 1, z: 2, cap: 0 }, lus: ['forain-accueil'] });
    expect(e.version).toBe(17);
    expect(e.sol).toEqual([]);
    expect(e.gazette).toEqual({ valideLe: '', premiere: '', histoiresLues: [], chronique: [], lecons: {}, nouvelles: {}, essaiLe: '' });
    expect(e.prenom).toBe('');
    expect(e.attraction.enCours).toBe('grande-roue');
    expect(e.projets.enCours).toBe('boulangerie');
    expect(e.poste).toEqual({ tri: '', aLivrer: [], paye: '' });
    expect(e.riviere).toEqual({ peche: '', cueillis: { jour: '', buissons: [] } });
    expect(e.parcelles).toHaveLength(4);
    expect(e.demandes).toEqual(etatNeuf().demandes);
    expect(e.meubles).toEqual([]);
    expect(e.position).toEqual({ x: 1, z: 2, cap: 0 });
    expect(e.porteMonnaie).toEqual({});
    expect(e.panier).toEqual({});
    expect(e.pommier).toEqual(etatNeuf().pommier);
  });

  it('garde l’argent, le panier et le pommier, sans les valeurs abîmées', () => {
    const e = lireEtat({ porteMonnaie: { 500: 1, 200: -1, 100: 1.5 }, panier: { pomme: 2, pain: 'x' }, pommier: { restantes: 0, repousse: '2026-11-20' }, ventes: { jour: '2026-11-18', nombre: 3 } });
    expect(e.porteMonnaie).toEqual({ 500: 1 });
    expect(e.panier).toEqual({ pomme: 2 });
    expect(e.pommier).toEqual({ restantes: 0, repousse: '2026-11-20' });
    expect(e.ventes).toEqual({ jour: '2026-11-18', nombre: 3 });
  });

  it('garde les demandes du jour et les meubles gagnés', () => {
    const e = lireEtat({ demandes: { jour: '2026-11-18', ids: ['a', 3], acceptees: ['a'], faites: [], historique: { a: '2026-11-11', b: 4 } }, lotChoisi: '2026-11-18', meubles: ['meuble-banc'] });
    expect(e.demandes).toEqual({ jour: '2026-11-18', ids: ['a'], acceptees: ['a'], faites: [], historique: { a: '2026-11-11' }, etapes: {} });
    expect(e.lotChoisi).toBe('2026-11-18');
    expect(e.meubles).toEqual(['meuble-banc']);
  });

  it('garde le potager, et complète les parcelles abîmées', () => {
    const e = lireEtat({ parcelles: [{ graine: 'graines-carotte', arrosages: ['2026-11-18', 3] }, 'x'] });
    expect(e.parcelles[0]).toEqual({ graine: 'graines-carotte', arrosages: ['2026-11-18'] });
    expect(e.parcelles[1]).toEqual({ graine: null, arrosages: [] });
    expect(e.parcelles).toHaveLength(4);
  });

  it('une ville de la version 12 a un verger vide ; un arbre planté est gardé', () => {
    expect(lireEtat({ version: 12, prenom: 'x' }).verger).toEqual([null, null, null, null]);
    const arbre = { espece: 'arbre-pommier', arrosages: ['2026-12-14'], cueilli: null };
    expect(lireEtat({ version: 13, verger: [null, arbre] }).verger).toEqual([null, arbre, null, null]);
  });

  it('une ville de la version 16 garde tout, sans nouvelles du rêve ; celles validées sont gardées', () => {
    const avant = { ...etatNeuf(), version: 16, prenom: 'Zoé', demandesRecues: [{ id: 'x' }], gazette: { valideLe: '2026-12-31', premiere: '2026-11-16', histoiresLues: ['2026-11-16'], chronique: [{ jour: '2026-12-31', texte: 'Lue.' }], lecons: { pivot: '2026-12-31' }, essaiLe: '2026-12-31' } } as Record<string, unknown>;
    delete avant.nouvellesRecues;
    const e = lireEtat(avant);
    expect(e).toEqual({ ...avant, version: 17, nouvellesRecues: [], gazette: { ...(avant.gazette as object), nouvelles: {} } });
    const apres = { ...e, nouvellesRecues: [{ id: 'neige' }], gazette: { ...e.gazette, nouvelles: { neige: '2027-01-02' } } };
    expect(lireEtat(JSON.parse(JSON.stringify(apres)))).toEqual(apres);
  });

  it('une ville de la version 15 garde tout, et la lettre de Rose l’attend', () => {
    const avant = { ...etatNeuf(), version: 15, prenom: 'Zoé', porteMonnaie: { 200: 3 }, meubles: ['meuble-banc'], ourson: { etape: 6, jour: '2026-12-18', ceJour: 1 } } as Record<string, unknown>;
    delete avant.tortue;
    expect(natureDeLEtat(avant)).toBe('connu');
    expect(lireEtat(avant)).toEqual({ ...avant, version: 17, tortue: etatNeuf().tortue });
    const tortue = { ...etatNeuf().tortue, etape: 6, nom: 'Pistache', adoptee: '2027-01-10', coeurs: 12 };
    expect(lireEtat({ ...etatNeuf(), tortue }).tortue).toEqual(tortue);
  });

  it('ne jamais écraser une partie que ce code ne sait pas relire', () => {
    expect(natureDeLEtat(undefined)).toBe('vide');
    expect(natureDeLEtat({ version: VERSION_ETAT, prenom: 'x' })).toBe('connu');
    expect(natureDeLEtat({ version: 1, position: { x: 1, z: 2, cap: 0 } })).toBe('connu');
    expect(natureDeLEtat({ ...etatNeuf() })).toBe('connu');
    // Une version plus récente : on la garde intacte, sans rien enregistrer.
    expect(natureDeLEtat({ version: VERSION_ETAT + 1 })).toBe('inconnu');
    // Une dictée d'une autre forme serait remise à zéro : pareil.
    expect(natureDeLEtat({ version: VERSION_ETAT, dictee: { version: 2, mots: [] } })).toBe('inconnu');
    expect(natureDeLEtat('abîmé')).toBe('inconnu');
  });
});
