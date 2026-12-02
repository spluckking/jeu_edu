import { describe, expect, it } from 'vitest';
import Q from '../../content/ville/grandes-quetes.json';
import { aventureAujourdhui, aventurePourLaGazette, demandesVenues, lireDemandeRecue, quetesJouables } from './aventure-ville.ts';
import { etatNeuf } from './etat.ts';
import { CHAPITRES } from './grande-quete.ts';

const premiere = Q.quetes[0]!;
const tacheDuJeu = premiere.chapitres[0]!.tache;

describe('l’aventure dans la ville', () => {
  it('les quêtes jouables : celles du jeu, puis celles du rêve, sans doublon ni quête mal formée', () => {
    const e = etatNeuf();
    const duJeu = quetesJouables(e).map((q) => q.id);
    expect(duJeu).toEqual(Q.quetes.map((q) => q.id));
    e.quetesRecues = [{ ...premiere }, { ...premiere, id: 'reve-nouvelle' }, { id: 'cassee' }];
    expect(quetesJouables(e).map((q) => q.id)).toEqual([...duJeu, 'reve-nouvelle']);
  });

  it('une demande du rêve : identifiant vérifié, préfixé, tâche relue', () => {
    expect(lireDemandeRecue({ ...tacheDuJeu, id: 'A B' })).toBe('identifiant invalide');
    expect(lireDemandeRecue(null)).toBe('identifiant invalide');
    expect(typeof lireDemandeRecue({ ...tacheDuJeu, id: 'colis', donneur: 'inconnu' })).toBe('string');
    const d = lireDemandeRecue({ ...tacheDuJeu, id: 'colis' });
    expect(typeof d === 'string' ? d : d.id).toBe('reve-colis');
  });

  it('lire les demandes du jour ne fait pas avancer l’aventure', () => {
    const e = etatNeuf();
    const avant = JSON.stringify(e);
    const { imposees, recues } = demandesVenues(e, '2026-12-02');
    expect(JSON.stringify(e)).toBe(avant);
    expect(imposees).toHaveLength(1);
    expect(recues).toEqual([]);
    // C'est le lancement de la ville qui l'avance, et le signale pour l'enregistrer.
    expect(aventureAujourdhui(e, '2026-12-02').change).toBe(true);
    expect(aventureAujourdhui(e, '2026-12-02').change).toBe(false);
  });

  it('la Gazette : le chapitre du jour, puis la fin', () => {
    const e = etatNeuf();
    const { quete } = aventureAujourdhui(e, '2026-12-02');
    const chapitre = aventurePourLaGazette(e, quete)!;
    expect(chapitre.titre).toBe(premiere.titre);
    expect(chapitre.phrases).toEqual(premiere.chapitres[0]!.phrases);
    e.grandeQuete.chapitre = CHAPITRES;
    expect(aventurePourLaGazette(e, quete)!.morale).toBe(premiere.fin.morale);
    expect(aventurePourLaGazette(e, null)).toBeNull();
  });
});
