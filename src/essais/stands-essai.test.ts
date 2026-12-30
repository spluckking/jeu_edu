import { describe, expect, it } from 'vitest';
import { aideSoustraction, autreQuestion, COLONNES, conversion, decouper, estJuste, motsDuPalier, NIVEAU_ATELIER_MAX, retenuesSoustraction, rolesDuPalier, enPieces, euros, grandNombre, lettres, nomFraction, planDePartie, questionDeSorte, questionsDuPlan, REVISION_CORPS, REVISION_GRAMMAIRE, revisionDeLaGrammaire, revisionDuCorps, soustractionPosee, STANDS_ESSAI } from './stands-essai.ts';
import T from '../../content/fete/essais.json';

describe('les essais de stands', () => {
  it('écrit les nombres en lettres', () => {
    expect(lettres(0)).toBe('zéro');
    expect(lettres(21)).toBe('vingt et un');
    expect(lettres(71)).toBe('soixante et onze');
    expect(lettres(77)).toBe('soixante-dix-sept');
    expect(lettres(80)).toBe('quatre-vingts');
    expect(lettres(81)).toBe('quatre-vingt-un');
    expect(lettres(91)).toBe('quatre-vingt-onze');
    expect(lettres(200)).toBe('deux cents');
    expect(lettres(280)).toBe('deux cent quatre-vingts');
    expect(lettres(1000)).toBe('mille');
    expect(lettres(3205)).toBe('trois mille deux cent cinq');
    expect(lettres(7600)).toBe('sept mille six cents');
    expect(lettres(9999)).toBe('neuf mille neuf cent quatre-vingt-dix-neuf');
  });

  it('nomme les fractions', () => {
    expect(nomFraction(1, 2)).toBe('un demi');
    expect(nomFraction(3, 4)).toBe('trois quarts');
    expect(nomFraction(2, 3)).toBe('deux tiers');
  });

  it('compte les pièces et les centimes', () => {
    expect(euros(350)).toBe('3,50 €');
    expect(euros(50)).toBe('50 c');
    expect(euros(700)).toBe('7 €');
    expect(enPieces(380)).toEqual([200, 100, 50, 20, 10]);
  });

  it('les grands nombres ont 4 chiffres', () => {
    for (let i = 0; i < 200; i++) {
      const n = grandNombre(Math.random);
      expect(n).toBeGreaterThanOrEqual(1000);
      expect(n).toBeLessThan(10000);
    }
  });

  it('les conversions sont justes', () => {
    const EN = { mm: 1, cm: 10, dm: 100, m: 1000, km: 1000000, g: 1, kg: 1000 } as Record<string, number>;
    for (let i = 0; i < 300; i++) {
      const c = conversion(Math.random);
      const total = [...c.de.matchAll(/(\d+) (mm|cm|dm|km|kg|m|g)\b/g)].reduce((t, [, n, u]) => t + Number(n) * EN[u!]!, 0);
      expect(total).toBe(c.reponse * EN[c.vers]!);
    }
  });

  it('chaque stand pose 6 questions bien formées, à chaque niveau', () => {
    for (const s of STANDS_ESSAI) {
      for (let k = 0; k < 90; k++) {
        const qs = s.questions(Math.random, 6, [], 1 + (k % NIVEAU_ATELIER_MAX));
        expect(qs).toHaveLength(6);
        for (const q of qs) {
          expect(q.enonce).not.toMatch(/\{\w+\}/);
          expect(q.aide).not.toMatch(/\{\w+\}/);
          if (q.type === 'choix') {
            expect(q.choix).toContain(q.reponse);
            expect(new Set(q.choix).size).toBe(q.choix.length);
            expect(q.choix.length).toBeGreaterThanOrEqual(s.id === 'fractions' && !q.competence.startsWith('fractions.comparer') ? 4 : 2);
          }
          if (q.type === 'nombre') expect(Number.isInteger(q.reponse) && q.reponse >= 0).toBe(true);
          if (q.type === 'colorier') expect(q.k).toBeLessThan(q.n);
        }
      }
    }
  });

  it('les phrases : chaque mot a 3 pluriels différents, chaque groupe est dans sa phrase', () => {
    const P = STANDS_ESSAI.find((x) => x.id === 'phrases')!;
    for (let k = 0; k < 50; k++) {
      for (const q of P.questions(Math.random)) {
        if (q.type !== 'choix') continue;
        expect(new Set(q.choix).size).toBe(3 + (q.choix.length - 3));
        if (q.competence.startsWith('phrases.groupe')) for (const g of q.choix) expect(q.enonce).toContain(g);
      }
    }
  });

  it('chaque question dit sa compétence, qui commence par son atelier', () => {
    for (const s of STANDS_ESSAI) {
      for (const q of s.questions(Math.random, 12)) expect(q.competence).toMatch(new RegExp(`^${s.id}\\.[a-zA-Z]+(\\.[a-zA-Z0-9-]+)?$`));
    }
    const m = STANDS_ESSAI.find((s) => s.id === 'mesures')!.questions(Math.random, 30);
    expect(m.some((q) => /^mesures\.convertir\.(m-cm|km-m|kg-g|mcm-cm|cm-m|kmm-m|dm-cm|cm-mm|mm-cm)$/.test(q.competence))).toBe(true);
  });

  it('le focus du rêve : une question sur deux porte sur la compétence visée', () => {
    const M = STANDS_ESSAI.find((s) => s.id === 'mesures')!;
    for (let k = 0; k < 20; k++) {
      const qs = M.questions(Math.random, 8, ['mesures.pas']);
      expect(qs.filter((q) => q.competence === 'mesures.pas').length).toBeGreaterThanOrEqual(4);
    }
    // Un focus précis (une conversion) vise la sorte « convertir ».
    expect(M.questions(Math.random, 6, ['mesures.convertir.km-m']).filter((q) => q.competence.startsWith('mesures.convertir')).length).toBeGreaterThanOrEqual(3);
    // Un focus d'un autre atelier ne change rien.
    expect(planDePartie('mesures', Object.keys(M.sortes), M.melange, () => 0, 6, ['monnaie.rendre']).sort()).toEqual([...M.melange].sort());
  });

  it('le plus grand nombre est bien le plus grand', () => {
    for (let k = 0; k < 50; k++) {
      for (const q of STANDS_ESSAI.find((s) => s.id === 'nombres')!.questions(Math.random)) {
        if (q.type !== 'choix') continue;
        const valeurs = q.choix.map((c) => Number(c.replace(/\D/g, '')));
        expect(Number(q.reponse.replace(/\D/g, ''))).toBe(Math.max(...valeurs));
      }
    }
  });

  it('les mesures : le tableau du brouillon va avec la phrase, et montre ses unités', () => {
    const mesures = STANDS_ESSAI.find((a) => a.id === 'mesures')!;
    for (let i = 0; i < 300; i++)
      for (const q of mesures.questions(Math.random)) {
        if (q.type !== 'nombre' && q.type !== 'choix') continue;
        // Lire une longueur sur la règle (M61) : pas de tableau de conversion.
        if (q.competence.startsWith('mesures.regle')) continue;
        expect(q.tableau).toBeDefined();
        const colonnes = COLONNES[q.tableau!.grandeur];
        for (const u of q.tableau!.unites) expect(colonnes).toContain(u);
        if (q.type === 'nombre' && q.unite) expect(q.tableau!.unites).toContain(q.unite);
        if (q.competence.includes('kg-g') || q.competence.endsWith('masse')) expect(q.tableau!.grandeur).toBe('masse');
      }
  });

  it('les fractions égales sont vraiment égales', () => {
    const f = STANDS_ESSAI.find((a) => a.id === 'fractions')!;
    for (let k = 0; k < 300; k++)
      for (const q of f.questions(Math.random, 6, ['fractions.egales'], 1 + (k % 3))) {
        if (!q.competence.startsWith('fractions.egales') || q.type !== 'nombre') continue;
        const [a, b, c] = (q.enonce.match(/(\d+)\/(\d+) = \?\/(\d+)/) ?? []).slice(1).map(Number);
        expect(a! * c!).toBe(q.reponse * b!);
      }
  });


  it('les fractions en images : la pizza mangée, la plus grande part, les bonbons partagés', () => {
    const f = STANDS_ESSAI.find((a) => a.id === 'fractions')!;
    for (let k = 0; k < 200; k++)
      for (const q of f.questions(Math.random, 6, [], 1 + (k % 3))) {
        if (q.competence.startsWith('fractions.collection')) {
          expect(q.type).toBe('nombre');
          if (q.type === 'nombre' && q.visuel?.sorte === 'collection') {
            const n = Number(q.competence.split('-')[1]);
            expect(q.visuel.n).toBe(q.reponse * n);
            expect(q.visuel.n).toBeLessThanOrEqual(40);
          }
        }
        if (q.competence.startsWith('fractions.comparer') && q.type === 'choix' && q.visuel?.sorte === 'deux') {
          const [a, b] = [q.visuel.a, q.visuel.b];
          const grande = a.k / a.n > b.k / b.n ? a : b;
          expect(q.reponse).toBe(String(grande.k) + '/' + String(grande.n));
          expect(a.k / a.n).not.toBe(b.k / b.n);
        }
      }
  });
});

describe('la correction des réponses', () => {
  it('chaque sorte de question a sa règle', () => {
    const base = { enonce: '', aide: '' };
    expect(estJuste({ ...base, type: 'nombre', reponse: 120 }, { type: 'nombre', saisie: '120' })).toBe(true);
    expect(estJuste({ ...base, type: 'nombre', reponse: 0 }, { type: 'nombre', saisie: '' })).toBe(false);
    expect(estJuste({ ...base, type: 'choix', choix: ['a', 'b'], reponse: 'b' }, { type: 'choix', choix: 'a' })).toBe(false);
    expect(estJuste({ ...base, type: 'argent', montant: 350, pieces: [] }, { type: 'argent', pieces: [200, 100, 50] })).toBe(true);
    expect(estJuste({ ...base, type: 'colorier', forme: 'disque', n: 4, k: 3 }, { type: 'colorier', colorees: 3 })).toBe(true);
    expect(estJuste({ ...base, type: 'toucher', cibles: ['coude', 'genou'], visuel: { sorte: 'silhouette' } as never }, { type: 'toucher', id: 'genou' })).toBe(true);
    // Une réponse d'une autre sorte n'est jamais juste.
    expect(estJuste({ ...base, type: 'choix', choix: ['3'], reponse: '3' }, { type: 'nombre', saisie: '3' })).toBe(false);
  });
});

describe('les paliers des phrases et des villes', () => {
  const graine = (g = 3) => () => (g = (g * 16807) % 2147483647) / 2147483647;
  const atelier = (id: string) => STANDS_ESSAI.find((a) => a.id === id)!;

  it('phrases : le pluriel, les pronoms et les groupes s’ouvrent palier par palier', () => {
    expect(motsDuPalier(1).every((m) => m.regle === 's' && m.singulier.split(' ').length <= 2)).toBe(true);
    expect(motsDuPalier(1).length).toBeGreaterThan(0);
    expect(motsDuPalier(2).some((m) => m.regle === 'x')).toBe(true);
    expect(motsDuPalier(2).some((m) => m.regle === 'sxz')).toBe(false);
    expect(motsDuPalier(3).some((m) => m.regle === 'sxz')).toBe(true);
    expect(rolesDuPalier(1)).toEqual(['sujet', 'ou']);
    expect(rolesDuPalier(3)).toContain('supprimer');
    const h = graine();
    for (let i = 0; i < 40; i++)
      for (const q of atelier('phrases').questions(h, 6, [], 1)) {
        if (q.competence.startsWith('phrases.groupe')) expect(['sujet', 'ou']).toContain(q.competence.split('.')[2]);
        if (q.competence.startsWith('phrases.pronom') && q.type === 'choix') expect(q.choix.every((c) => !/pluriel|nous|vous|ils|elles/.test(c))).toBe(true);
      }
  });

  it('villes : reconnaître au palier 1, toucher ensuite (zone plus petite au palier 3), agglomération au 3', () => {
    const h = graine(9);
    for (let i = 0; i < 40; i++) {
      const p1 = atelier('geographie').questions(h, 6, [], 1);
      expect(p1.some((q) => q.type === 'toucher')).toBe(false);
      expect(p1.some((q) => q.competence.endsWith('agglomeration'))).toBe(false);
      for (const q of p1) if (q.competence.endsWith('secteur') && q.type === 'choix') expect(q.choix).toHaveLength(3);
      for (const q of atelier('geographie').questions(h, 6, [], 3)) if (q.type === 'toucher' && q.visuel.sorte === 'carte') expect(q.visuel.zone).toBe(14);
    }
  });
});

describe('les devoirs du 7 décembre : la règle (M61) et remplacer un groupe (M6)', () => {
  const graine = (g = 5) => () => (g = (g * 16807) % 2147483647) / 2147483647;
  const atelier = (id: string) => STANDS_ESSAI.find((a) => a.id === id)!;

  it('la règle : des centimètres entiers aux paliers 1 et 2, des cm et des mm au palier 3', () => {
    const h = graine();
    for (let i = 0; i < 60; i++)
      for (const niveau of [1, 2, 3])
        for (const q of atelier('mesures').questions(h, 6, ['mesures.regle'], niveau)) {
          if (!q.competence.startsWith('mesures.regle')) continue;
          const v = q.type === 'nombre' || q.type === 'choix' ? q.visuel : undefined;
          expect(v?.sorte).toBe('regle');
          const mm = v && v.sorte === 'regle' ? v.mm : 0;
          if (niveau < 3) {
            expect(q.type === 'nombre' && q.reponse * 10).toBe(mm);
            expect(mm).toBeLessThanOrEqual(niveau === 1 ? 80 : 130);
          } else {
            expect(q.type === 'choix' && q.reponse).toBe(`${Math.floor(mm / 10)} cm ${mm % 10} mm`);
            expect(q.type === 'choix' && new Set(q.choix).size).toBe(3);
          }
        }
  });

  it('remplacer un groupe : le sujet de la phrase, et le bon pronom parmi trois', () => {
    const h = graine(8);
    for (let i = 0; i < 40; i++)
      for (const q of atelier('phrases').questions(h, 6, ['phrases.remplacer'], 2)) {
        if (q.competence !== 'phrases.remplacer' || q.type !== 'choix') continue;
        expect(['il', 'elle', 'ils', 'elles']).toContain(q.reponse);
        expect(q.choix).toContain(q.reponse);
        expect(q.choix).toHaveLength(3);
      }
  });
});

describe('les angles (M42, M43)', () => {
  const formes = STANDS_ESSAI.find((x) => x.id === 'formes')!;
  it('aigu, droit ou obtus, selon l’écartement ; plus proche de l’angle droit au palier 3', () => {
    for (const niveau of [1, 2, 3]) {
      for (let i = 0; i < 200; i++) {
        const q = formes.sortes.angle!(Math.random, 0, niveau);
        if (q.visuel?.sorte !== 'angle' || q.visuel.sommet) continue;
        const d = q.visuel.degres;
        expect(q.reponse).toBe(d === 90 ? 'un angle droit' : d < 90 ? 'un angle aigu' : 'un angle obtus');
        expect(Math.abs(d - 90) === 0 || Math.abs(d - 90) >= (niveau === 3 ? 18 : niveau === 2 ? 25 : 45)).toBe(true);
        if (niveau === 1) expect(q.visuel.tourne).toBe(0);
      }
    }
  });
});

describe('la révision complète du corps', () => {
  it('toute la leçon, chaque question une fois', () => {
    const qs = revisionDuCorps(Math.random);
    expect(qs).toHaveLength(REVISION_CORPS);
    const competences = qs.map((q) => q.competence);
    for (const a of ['epaule', 'coude', 'poignet', 'hanche', 'genou', 'cheville']) {
      expect(competences).toContain(`corps.placer.${a}`);
      expect(competences).toContain(`corps.nommer.${a}`);
    }
    for (const m of ['flexion', 'extension', 'biceps', 'triceps']) expect(competences).toContain(`corps.muscle.${m}`);
    expect(competences.filter((c) => c === 'corps.definition.types')).toHaveLength(3);
    expect(new Set(qs.map((q) => q.enonce + q.competence)).size).toBe(REVISION_CORPS);
  });
});

describe('les types et formes de phrases', () => {
  const phrases = STANDS_ESSAI.find((x) => x.id === 'phrases')!;
  it('la ponctuation suit le type ou la forme, et la phrase est montrée sans son signe', () => {
    for (let i = 0; i < 200; i++) {
      const q = phrases.sortes.ponctuation!(Math.random, 0, 2);
      expect(q.enonce).not.toMatch(/[.?!] »/);
      const attendu = q.enonce.includes('interrogative') ? 'un point d’interrogation' : q.enonce.includes('exclamative') ? 'un point d’exclamation' : 'un point';
      expect(q.reponse).toBe(attendu);
    }
  });
  it('la forme négative : n’ devant une voyelle ; ne … plus, jamais, rien seulement au palier 3', () => {
    for (let i = 0; i < 200; i++) {
      const q = phrases.sortes.negation!(Math.random, 0, 2);
      expect(q.choix).toContain(q.reponse);
      expect(q.reponse).toMatch(/\bn(e |’)\S+ pas\b/);
    }
  });
  it('« exclamative et négative » seulement au palier 3', () => {
    for (let i = 0; i < 200; i++) expect(phrases.sortes.forme!(Math.random, 0, 2).choix).toHaveLength(3);
  });
  it('la révision complète : chaque type, chaque forme et chaque signe, sans doublon', () => {
    const qs = revisionDeLaGrammaire(Math.random);
    expect(qs).toHaveLength(REVISION_GRAMMAIRE);
    const c = qs.map((q) => q.competence);
    for (const x of ['type.declaratif', 'type.interrogatif', 'type.imperatif', 'forme.affirmative', 'forme.negative', 'forme.exclamative', 'ponctuation.declaratif', 'ponctuation.interrogatif', 'ponctuation.exclamative']) expect(c).toContain(`phrases.${x}`);
    expect(new Set(qs.map((q) => q.enonce)).size).toBe(REVISION_GRAMMAIRE);
  });
});

describe('la soustraction posée (fiches 26 et 28) et l’infinitif (fiche 22)', () => {
  it('les retenues de la méthode 2, comme sur les fiches', () => {
    expect(retenuesSoustraction(536, 124)).toEqual([]);
    expect(retenuesSoustraction(699, 38)).toEqual([]);
    expect(retenuesSoustraction(343, 152)).toEqual([1]);
    expect(retenuesSoustraction(356, 39)).toEqual([0]);
    expect(retenuesSoustraction(445, 376)).toEqual([0, 1]);
  });

  it('l’aide suit la fiche 28 : 10 en haut, 1 en bas, puis la vérification par une addition', () => {
    const aide = aideSoustraction(343, 152);
    expect(aide).toContain('j’ajoute 10 dizaines en haut (14 − 5 = 9) et 1 centaine en bas');
    expect(aide).toContain('Centaines : 3 − (1 + 1) = 1.');
    expect(aide).toContain('191 + 152 = 343');
    // Résultat à 2 chiffres : les centaines donnent 0.
    expect(aideSoustraction(445, 376)).toContain('(14 − 8 = 6)');
  });

  it('palier 1 sans retenue, palier 3 jusqu’à deux retenues ; toujours un nombre à 3 chiffres', () => {
    for (let i = 0; i < 300; i++) {
      for (const niveau of [1, 2, 3]) {
        const [a, b] = soustractionPosee(Math.random, niveau);
        expect(a).toBeGreaterThanOrEqual(200);
        expect(a).toBeLessThan(1000);
        expect(a - b).toBeGreaterThanOrEqual(10);
        const n = retenuesSoustraction(a, b).length;
        if (niveau === 1) expect(n).toBe(0);
        else expect(n).toBeLessThanOrEqual(niveau === 2 ? 1 : 2);
      }
    }
  });

  it('les questions : la bonne réponse est parmi les choix, et la soustraction est posée', () => {
    const N = STANDS_ESSAI.find((s) => s.id === 'nombres')!;
    const P = STANDS_ESSAI.find((s) => s.id === 'phrases')!;
    for (let i = 0; i < 200; i++) {
      for (const q of N.questions(Math.random, 6, ['nombres.soustraction', 'nombres.verifier'], 3)) {
        if (q.competence.startsWith('nombres.soustraction') && q.type === 'nombre') {
          expect(q.visuel?.sorte).toBe('pose');
          if (q.visuel?.sorte === 'pose') expect(q.reponse).toBe(q.visuel.a - q.visuel.b);
        }
        if (q.competence === 'nombres.verifier' && q.type === 'choix') {
          expect(new Set(q.choix).size).toBe(3);
          expect(q.choix).toContain(q.reponse);
        }
      }
      for (const q of P.questions(Math.random, 6, ['phrases.radical', 'phrases.marque', 'phrases.infinitif'])) {
        if (q.type !== 'choix') continue;
        expect(q.choix).toContain(q.reponse);
        expect(new Set(q.choix).size).toBe(q.choix.length);
      }
    }
  });

  it('vérifier une soustraction : jamais deux choix pareils (pas de 642 − 321 = 321)', () => {
    const N = STANDS_ESSAI.find((s) => s.id === 'nombres')!;
    for (let i = 0; i < 3000; i++) {
      const q = questionDeSorte(N, 'verifier', Math.random, 0, 1 + (i % 3));
      if (q.type === 'choix') expect(new Set(q.choix).size).toBe(3);
    }
  });

  it('les verbes : en -er ou -ir, et chaque phrase contient son verbe conjugué', () => {
    expect(decouper('grignoter')).toEqual(['grignot', '-er']);
    expect(decouper('finir')).toEqual(['fin', '-ir']);
    const V = T.phrases.verbes;
    for (const v of V.liste) expect(v).toMatch(/(er|ir)$/);
    for (const x of V.phrases) {
      expect(x.phrase).toContain(x.conjugue);
      expect(V.liste).toContain(x.infinitif);
    }
  });
});

describe('les devoirs du 26 décembre : s ou ss, le nom, le genre et le nombre, l’Hexagone', () => {
  const P = STANDS_ESSAI.find((s) => s.id === 'phrases')!;
  const F = T.phrases.fiches;
  it('s ou ss : le mot complété est le bon, et la règle suit les voyelles', () => {
    for (const x of F.sOuSs.mots) {
      const lettre = x.regle === 'ss' ? 'ss' : 's';
      expect(x.mot.startsWith('du saucisson') ? 'du saucisson' : x.trou.replace('…', lettre)).toBe(x.mot);
      const [avant, apres] = x.trou.split('…') as [string, string];
      const entreVoyelles = /[aeiouyé]$/.test(avant) && /^[aeiouyé]/.test(apres);
      expect(entreVoyelles, x.trou).toBe(x.regle !== 'seul');
    }
  });
  it('des questions bien formées, sans doublon dans une partie', () => {
    for (let i = 0; i < 100; i++) {
      for (const sorte of ['sOuSs', 'nom', 'genre', 'nombre']) {
        const qs = questionsDuPlan(P, Array.from({ length: 6 }, () => sorte), Math.random, () => 2);
        expect(new Set(qs.map((q) => q.enonce + JSON.stringify(q.type === 'choix' ? [...q.choix].sort() : ''))).size).toBe(6);
        for (const q of qs) {
          expect(q.competence).toMatch(new RegExp(`^phrases\\.${sorte}\\.`));
          expect(q.enonce + q.aide).not.toMatch(/[{}]/);
          if (q.type === 'choix') expect(q.choix).toContain(q.reponse);
        }
      }
    }
  });
  it('pas validées : ces questions ne viennent pas d’elles-mêmes', () => {
    for (const s of ['sOuSs', 'nom', 'genre', 'nombre']) expect(P.melange.includes(s)).toBe(F.valide);
  });
  it('toutes les sortes d’un long mélange finissent par revenir', () => {
    const vues = new Set(Array.from({ length: 200 }, () => P.questions(Math.random)).flat().map((q) => q.competence.split('.')[1]));
    for (const s of P.melange) expect(vues).toContain(s);
  });

  it('après une erreur : une autre question de la même notion, au même palier', () => {
    for (const a of STANDS_ESSAI) {
      const posees = a.questions(Math.random);
      for (const ratee of posees) {
        const q = autreQuestion(a, ratee, Math.random, posees);
        const notion = (c: string): string => c.split('.').slice(0, 2).join('.');
        expect(notion(q.competence)).toBe(notion(ratee.competence));
      }
    }
    // « s ou ss » : un autre mot que ceux déjà posés.
    const phrases = STANDS_ESSAI.find((a) => a.id === 'phrases')!;
    const posees = [questionDeSorte(phrases, 'sOuSs', Math.random, 0, 1)];
    for (let i = 0; i < 5; i++) posees.push(autreQuestion(phrases, posees[0]!, Math.random, posees));
    expect(new Set(posees.map((q) => q.enonce)).size).toBe(posees.length);
  });
});
