import { describe, expect, it } from 'vitest';
import T from '../../content/ville/tortue.json';
import epicerie from '../../content/ville/epicerie.json';
import { STANDS_ESSAI } from '../essais/stands-essai.ts';
import { accessoireAChoisir, adopter, aVoix, carnet, comblee, comblerLEnvie, commencer, donnerAccessoire, envieDuJour, gagnerLeJeton, lettresOffertes, lireTortue, longueurDe, peutChercher, phrasesDeRose, prochainSeuil, queteDuJour, soigner, SOINS, tailleDe, tortueNeuve } from './tortue.ts';

const N = T.etapes.length;
const J = '2027-01-10';

describe('le trésor de Rose : la quête', () => {
  it('se suit énigme après énigme, deux par jour au plus', () => {
    let e = commencer(tortueNeuve());
    e = gagnerLeJeton(e, J, N)!;
    e = gagnerLeJeton(e, J, N)!;
    expect(e.etape).toBe(2);
    expect(peutChercher(e, J)).toBe(false);
    expect(gagnerLeJeton(e, J, N)).toBeNull();
    expect(gagnerLeJeton(e, '2027-01-11', N)).toMatchObject({ etape: 3, jour: '2027-01-11', ceJour: 1 });
  });

  it('l’étape du jour : la lettre et deux boîtes, puis le coffre, puis plus rien', () => {
    let e = tortueNeuve();
    expect(queteDuJour(e, J, N)).toEqual({ faits: 0, total: 2 });
    e = gagnerLeJeton(commencer(e), J, N)!;
    expect(queteDuJour(e, J, N)).toEqual({ faits: 1, total: 2 });
    e = gagnerLeJeton(e, J, N)!;
    expect(queteDuJour(e, J, N)).toEqual({ faits: 2, total: 2 });
    expect(queteDuJour(e, '2027-01-11', N)).toEqual({ faits: 0, total: 2 });
    // Une seule boîte à ouvrir : elle suffit… puis le coffre, tout de suite.
    e = { ...e, etape: N - 1 };
    expect(queteDuJour(e, '2027-01-11', N)).toEqual({ faits: 0, total: 1 });
    e = gagnerLeJeton(e, '2027-01-11', N)!;
    expect(queteDuJour(e, '2027-01-11', N)).toEqual({ faits: 1, total: 2 });
    e = adopter(e, 'Pistache', '2027-01-11', N)!;
    const q = queteDuJour(e, '2027-01-11', N);
    expect(q.faits).toBe(q.total);
    expect(queteDuJour(e, '2027-01-12', N)).toEqual({ faits: 0, total: 0 });
  });

  it('pas de jeton avant d’avoir ouvert la lettre, ni après la dernière boîte', () => {
    expect(gagnerLeJeton(tortueNeuve(), J, N)).toBeNull();
    expect(gagnerLeJeton({ ...tortueNeuve(), etape: N }, J, N)).toBeNull();
  });

  it('les jetons gagnés écrivent exactement le nom du trésor, mais pas dans l’ordre', () => {
    const { jetons, indices } = carnet({ ...tortueNeuve(), etape: N }, T.jetonDepart, T.etapes);
    expect([...jetons].sort()).toEqual([...T.mot].sort());
    expect(jetons.join('')).not.toBe(T.mot);
    expect(indices).toHaveLength(N);
    expect(carnet(tortueNeuve(), T.jetonDepart, T.etapes).jetons).toEqual([]);
  });

  it('aide peu à peu quand le mot résiste, sans jamais tout donner', () => {
    expect([0, 1, 2, 3, 4, 5, 7].map((r) => lettresOffertes(r, 6))).toEqual([0, 0, 0, 1, 1, 2, 3]);
    expect(lettresOffertes(99, 6)).toBe(4);
  });

  it('la petite tortue n’est adoptée qu’une fois, au bout de la quête', () => {
    expect(adopter({ ...tortueNeuve(), etape: 2 }, 'Pistache', J, N)).toBeNull();
    const e = adopter({ ...tortueNeuve(), etape: N }, 'Pistache', J, N)!;
    expect(e).toMatchObject({ nom: 'Pistache', adoptee: J, avecMoi: true });
    expect(adopter(e, 'Caramel', J, N)).toBeNull();
  });

  it('chaque boîte s’ouvre avec un atelier qui existe, et la clé du message contient ses lettres', () => {
    for (const x of T.etapes) if (x.epreuve !== 'palais') expect(STANDS_ESSAI.map((s) => s.id)).toContain(x.epreuve);
    expect([...T.code.pieges].some((l) => T.code.mot.includes(l))).toBe(false);
  });
});

describe('la petite tortue : les soins', () => {
  const chez = (): ReturnType<typeof tortueNeuve> => adopter({ ...tortueNeuve(), etape: N }, 'Pistache', J, N)!;

  it('un cœur par soin et par jour, deux pour l’envie du jour', () => {
    let e = chez();
    for (const s of SOINS) {
      expect(comblee(e, J)).toBe(false);
      const r = soigner(e, s, J);
      expect(r.coeurs).toBe(1);
      e = r.etat;
    }
    expect(comblee(e, J)).toBe(true);
    expect(soigner(e, 'bain', J).coeurs).toBe(0);
    const envie = comblerLEnvie(e, J);
    expect(envie.etat.coeurs).toBe(6);
    expect(comblerLEnvie(envie.etat, J).coeurs).toBe(0);
    expect(soigner(envie.etat, 'bain', '2027-01-11').coeurs).toBe(1);
  });

  it('une longue absence ne fait rien perdre', () => {
    const e = { ...chez(), coeurs: 30, accessoires: ['noeud'], porte: 'noeud' };
    const r = soigner(e, 'manger', '2027-06-01').etat;
    expect(r).toMatchObject({ coeurs: 31, accessoires: ['noeud'], porte: 'noeud', soins: { jour: '2027-06-01', faits: ['manger'], envie: false } });
  });

  it('les envies se suivent, une par jour ; chacune se trouve dans la ville', () => {
    const jours = ['2027-01-10', '2027-01-11', '2027-01-15', '2027-01-16'];
    expect(jours.map((j) => envieDuJour(chez(), j, T.envies).aliment)).toEqual(['pissenlit', 'carotte', 'poire', 'pissenlit']);
    const produits = epicerie.produits.map((p) => p.id);
    for (const v of T.envies) if (v.aliment !== 'pissenlit') expect(produits).toContain(v.aliment);
  });

  it('elle grandit avec ses cœurs, jamais l’inverse', () => {
    let avant = 0;
    for (let c = 0; c <= 200; c += 5) {
      expect(longueurDe(c)).toBeGreaterThan(avant);
      avant = longueurDe(c);
    }
    expect(avant).toBeLessThan(0.9);
    expect(tailleDe(0, T.tailles).nom).toBe('bébé tortue');
    expect(tailleDe(45, T.tailles).nom).toBe('grande tortue');
    expect(tailleDe(999, T.tailles).nom).toBe('très grande tortue');
  });

  it('un accessoire à choisir à chaque palier de cœurs', () => {
    expect(T.accessoires).toHaveLength(T.coeurs.length);
    let e = { ...chez(), coeurs: T.coeurs[0]! - 1 };
    expect(accessoireAChoisir(e, T.coeurs)).toBe(false);
    e = donnerAccessoire({ ...e, coeurs: T.coeurs[0]! }, 'chapeau');
    expect(e.porte).toBe('chapeau');
    expect(accessoireAChoisir(e, T.coeurs)).toBe(false);
    expect(prochainSeuil(e, T.coeurs)).toBe(T.coeurs[1]);
    expect(prochainSeuil({ ...e, accessoires: T.accessoires.map((a) => a.id) }, T.coeurs)).toBeNull();
  });
});

it('un état abîmé se relit sans rien inventer', () => {
  expect(lireTortue(null)).toEqual(tortueNeuve());
  expect(lireTortue({ etape: 'x' })).toEqual(tortueNeuve());
  const e = lireTortue({ etape: 6, nom: 'Pistache', adoptee: J, coeurs: -3, soins: { jour: J, faits: ['bain', 'voler'], envie: 1 }, accessoires: ['noeud', 4], porte: 'couronne', avecMoi: true });
  expect(e).toEqual({ ...tortueNeuve(), etape: 6, nom: 'Pistache', adoptee: J, soins: { jour: J, faits: ['bain'], envie: false }, accessoires: ['noeud'], avecMoi: true });
});

describe('la voix enregistrée', () => {
  it('ne dit pas le nom choisi par l’enfant', () => {
    expect(aVoix('{tortue} te suit !')).toBe('Ta tortue te suit !');
    expect(aVoix('Touche {tortue} pour l’éclabousser.')).toBe('Touche ta tortue pour l’éclabousser.');
    expect(aVoix('Quelle partie ! {tortue} s’est bien amusée.')).toBe('Quelle partie ! Ta tortue s’est bien amusée.');
  });

  it('connaît toutes les phrases, comme l’écran les montre', () => {
    const p = phrasesDeRose(T);
    expect(p.filter((x) => /[{}]/.test(x))).toEqual([]);
    expect(p).toContain(T.textes.lettre);
    expect(p).toContain(`${T.etapes[0]!.trouvaille} ${T.textes.raconter}`);
    expect(p).toContain('Ta tortue a grandi : c’est maintenant une petite tortue !');
    expect(p).not.toContain('Plus tard');
  });
});
