import { describe, expect, it } from 'vitest';
import { lirePreparation } from '../reve/preparation.ts';
import P from '../../content/ville/programme.json';
import { ATELIERS, focusDuJour, prioritaireDuJour, semaineDuJour, STANDS_FETE, type Programme } from './programme.ts';
import { STAND_HABITUEL } from './fete-du-jour.ts';
import { STANDS_ESSAI } from '../essais/stands-essai.ts';

const prog: Programme = {
  questionsParStand: 6,
  semaines: [
    { lundi: '2026-11-23', titre: 'Les mesures', valide: true, ateliers: { horloge: 'mesures' }, focus: ['mesures.convertir'] },
    { lundi: '2026-11-30', titre: 'Pas encore validée', valide: false, ateliers: { horloge: 'phrases' }, focus: [] },
  ],
};

describe('le programme de la semaine', () => {
  it('la semaine du jour : seulement une semaine validée, du lundi au dimanche', () => {
    expect(semaineDuJour(prog, '2026-11-25')?.titre).toBe('Les mesures');
    expect(semaineDuJour(prog, '2026-11-29')?.titre).toBe('Les mesures');
    // Une semaine pas validée ne change rien.
    expect(semaineDuJour(prog, '2026-12-01')).toBeUndefined();
    expect(focusDuJour(prog, '2026-11-25', null)).toEqual(['mesures.convertir']);
  });

  it('ensuite le rêve : il choisit pour les stands libres, et seulement pour son jour', () => {
    const prep = lirePreparation({ jour: '2026-11-25', resume: '', niveaux: {}, focus: [], feuilleton: [], ateliers: { horloge: 'phrases', peche: 'fractions', chamboule: 'inconnu' }, competences: ['fractions.colorier', 'mesures.pas', 'pas une compétence !'] })!;
    expect(prep.ateliers).toEqual({ horloge: 'phrases', peche: 'fractions' });
    expect(prep.competences).toEqual(['fractions.colorier', 'mesures.pas']);
    // Le rêve ajoute ses compétences à celles des devoirs, seulement pour son jour.
    expect(focusDuJour(prog, '2026-11-25', prep)).toEqual(['mesures.convertir', 'fractions.colorier', 'mesures.pas']);
    expect(focusDuJour(prog, '2026-11-26', prep)).toEqual(['mesures.convertir']);
  });

  it('le programme du jeu est bien formé', () => {
    const p = P as unknown as Programme;
    expect(p.questionsParStand).toBeGreaterThanOrEqual(3);
    for (const s of p.semaines) {
      expect(s.lundi).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const a of Object.values(s.ateliers)) expect(ATELIERS).toContain(a);
    }
  });

  // Le fichier est modifié chaque semaine : une faute de frappe ferait disparaître un devoir sans
  // rien dire. Ce test la repère avant la publication.
  it('programme.json est bien formé', () => {
    const p = P as unknown as Programme;
    expect(Number.isInteger(p.questionsParStand) && p.questionsParStand > 0).toBe(true);
    const competences = new Set(STANDS_ESSAI.flatMap((a) => Object.keys(a.sortes).map((x) => `${a.id}.${x}`)));
    for (const s of p.semaines) {
      expect(s.lundi).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${s.lundi}T12:00:00`).getDay(), `${s.lundi} doit être un lundi`).toBe(1);
      expect(typeof s.titre === 'string' && typeof s.valide === 'boolean').toBe(true);
      for (const [stand, atelier] of Object.entries(s.ateliers)) {
        expect(STANDS_FETE, `stand inconnu : ${stand}`).toContain(stand);
        expect(ATELIERS, `atelier inconnu : ${atelier}`).toContain(atelier);
      }
      for (const x of s.exercices ?? []) expect([...Object.keys(STAND_HABITUEL), ...ATELIERS], `exercice inconnu : ${x}`).toContain(x);
      for (const f of s.focus) {
        const [domaine, sorte] = f.split('.');
        if (domaine === 'homophones') expect(['a', 'et', 'on', 'son'], `paire inconnue : ${f}`).toContain(sorte);
        else expect(competences.has(`${domaine}.${sorte}`), `compétence inconnue : ${f}`).toBe(true);
      }
    }
    // Les dépôts (les devoirs envoyés un jour donné) : un jour réel, des exercices et des
    // compétences connus.
    for (const d of p.depots ?? []) {
      expect(d.jour).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(d.jour)), `jour impossible : ${d.jour}`).toBe(false);
      expect(typeof d.titre).toBe('string');
      expect(d.exercices.length, `dépôt du ${d.jour} sans exercice`).toBeGreaterThan(0);
      for (const x of d.exercices) expect([...Object.keys(STAND_HABITUEL), ...ATELIERS], `exercice inconnu : ${x}`).toContain(x);
      for (const f of d.focus) {
        const [domaine, sorte] = f.split('.');
        if (domaine === 'homophones') expect(['a', 'et', 'on', 'son'], `paire inconnue : ${f}`).toContain(sorte);
        else expect(competences.has(`${domaine}.${sorte}`), `compétence inconnue : ${f}`).toBe(true);
      }
    }
  });
});

describe('le devoir prioritaire de la semaine', () => {
  it('jusqu’à sa date comprise, puis plus rien', () => {
    const p: Programme = { questionsParStand: 6, semaines: [{ lundi: '2026-12-07', titre: '', valide: true, ateliers: {}, focus: [], prioritaire: { exercice: 'corps', jusquau: '2026-12-08' } }] };
    expect(prioritaireDuJour(p, '2026-12-07')).toBe('corps');
    expect(prioritaireDuJour(p, '2026-12-08')).toBe('corps');
    expect(prioritaireDuJour(p, '2026-12-09')).toBeUndefined();
  });
});
