import { describe, expect, it } from 'vitest';
import {
  affiner,
  ajuster,
  allureApres,
  avancePoursuite,
  avecRappel,
  cout,
  creerParcours,
  creerRiviere,
  departVol,
  dureeVol,
  ecartAuRythme,
  DEMI_RIVIERE_MAX,
  DEMI_RIVIERE_MIN,
  DEMI_WAGONNET,
  DERIVE_MAX,
  dPrime,
  ecartType,
  elanApres,
  estLaCible,
  FACTEUR_MAX,
  FACTEUR_MIN,
  FREIN_BERGE,
  lieuOuvertPar,
  lieuxOuverts,
  manchesDuJour,
  mesuresVides,
  NIVEAU_MAX,
  NIVEAU_SANS_RAPPEL,
  penche,
  profondeur,
  piege,
  piegesPossibles,
  prochainObjet,
  rattrape,
  RECUL,
  reglageCaisses,
  reglagePilotage,
  reussiteCaisses,
  reussitEpreuve,
  rythme,
  RYTHME_DEBUT,
  RYTHME_FIN,
  RYTHME_MAX,
  VOL_MIN,
  tireCible,
  VITESSE_COTE,
  vitesseDeCote,
  zNormale,
  type Mesures,
} from './golem-express.ts';

const manche = (reussies: number, attrapees: number, piegesAttrapes: number): Mesures => ({
  ...mesuresVides(),
  epreuves: 100,
  reussies,
  cibles: 20,
  attrapees,
  pieges: 10,
  piegesAttrapes,
});

const cle = (o: ReturnType<typeof piege>): string => (o.sorte === 'tnt' ? 'tnt' : `${o.matiere}-${o.forme}`);

describe('le Golem Express', () => {
  it('un piège n’est jamais la cible, et ressemble plus aux hauts niveaux', () => {
    for (let i = 0; i < 500; i++) {
      const c = tireCible(Math.random);
      for (let r = 0; r <= 3; r++) {
        const p = piege(c, r, Math.random);
        expect(estLaCible(p, c)).toBe(false);
        // L'écran de consigne montre tous les pièges possibles : celui-ci en fait partie.
        expect(piegesPossibles(c, r).map(cle)).toContain(cle(p));
      }
      const p = piege(c, 0, Math.random);
      expect(p.sorte === 'tnt' || (p.sorte === 'minerai' && p.matiere === 'charbon')).toBe(true);
    }
    let memeMatiere = 0;
    const c = { matiere: 'diamant', forme: 'bloc' } as const;
    for (let i = 0; i < 1000; i++) {
      const p = piege(c, 3, Math.random);
      if (p.sorte === 'minerai' && p.matiere === 'diamant') memeMatiere++;
    }
    expect(memeMatiere).toBeGreaterThan(100);
    expect(piegesPossibles(c, 0)).toHaveLength(2);
    expect(piegesPossibles(c, 3).some((o) => estLaCible(o, c))).toBe(false);
  });

  it('environ 3 minerais sur 4 sont à attraper', () => {
    const c = tireCible(Math.random);
    let cibles = 0;
    for (let i = 0; i < 4000; i++) if (estLaCible(prochainObjet(c, 2, Math.random), c)) cibles++;
    expect(cibles / 4000).toBeGreaterThan(0.7);
    expect(cibles / 4000).toBeLessThan(0.8);
  });

  it('les niveaux rendent le jeu plus dur', () => {
    const facile = reglagePilotage(1);
    const dur = reglagePilotage(NIVEAU_MAX);
    expect(dur.vitesse).toBeGreaterThan(facile.vitesse);
    // Moins de temps d'une épreuve à la suivante.
    expect(dur.espacement / dur.vitesse).toBeLessThan(facile.espacement / facile.vitesse);
    expect(dur.largeurCercle).toBeLessThan(facile.largeurCercle);
    expect(dur.ecartMax).toBeGreaterThan(facile.ecartMax);
    expect(facile.partRochers).toBe(0);
    expect(reglageCaisses(NIVEAU_MAX).fenetre).toBeLessThan(reglageCaisses(1).fenetre);
    expect(reglageCaisses(1).ressemblance).toBe(0);
    expect(reglageCaisses(NIVEAU_MAX).ressemblance).toBe(3);
  });

  it('au dernier niveau, aucun cercle n’est trop loin pour la barque (tirages qui échouaient)', () => {
    const tirages = (graine: number) => (): number => {
      graine = (graine + 0x6d2b79f5) | 0;
      let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const r = reglagePilotage(NIVEAU_MAX);
    for (const graine of [74, 95, 134, 139, 172, 193, 229, 289]) {
      const parcours = creerParcours(NIVEAU_MAX, tirages(graine));
      let x = 0;
      let distance = 0;
      for (let i = 0; i < 400; i++) {
        const { epreuve: e, ecart } = parcours.suivante();
        distance += ecart;
        if (e.sorte !== 'cercle') continue;
        expect((Math.abs(e.x - x) - e.largeur) / (VITESSE_COTE - DERIVE_MAX)).toBeLessThan(distance / r.vitesse);
        x = e.x;
        distance = 0;
      }
    }
  });

  it('les cercles restent sur l’eau, toujours atteignables, et vont d’une berge à l’autre', () => {
    for (let n = 1; n <= NIVEAU_MAX; n++) {
      const r = reglagePilotage(n);
      const parcours = creerParcours(n, Math.random);
      let x = 0;
      let distance = 0;
      let gauche = 0;
      let droite = 0;
      for (let i = 0; i < 400; i++) {
        const { epreuve: e, ecart } = parcours.suivante();
        expect(ecart).toBeGreaterThanOrEqual(r.espacement * 0.9 - 1e-9);
        distance += ecart;
        expect(Math.abs(e.x) + (e.sorte === 'cercle' ? e.largeur : 0)).toBeLessThanOrEqual(0.96);
        if (e.sorte !== 'cercle') continue;
        // Le temps depuis le cercle d'avant suffit pour arriver sur celui-ci, même contre le courant.
        expect((Math.abs(e.x - x) - e.largeur) / (VITESSE_COTE - DERIVE_MAX)).toBeLessThan(distance / r.vitesse);
        x = e.x;
        distance = 0;
        if (x < -0.15) gauche++;
        if (x > 0.15) droite++;
      }
      expect(gauche).toBeGreaterThan(20);
      expect(droite).toBeGreaterThan(20);
    }
  });

  it('les cercles se suivent de près : plusieurs sont visibles à la fois', () => {
    for (let n = 1; n <= NIVEAU_MAX; n++) {
      const r = reglagePilotage(n);
      expect(r.espacement / r.vitesse).toBeLessThanOrEqual(1.7);
      expect(140 / r.espacement).toBeGreaterThan(3);
    }
  });

  it('la vitesse monte tout au long de la manche, sans à-coup, et les cercles restent atteignables', () => {
    expect(rythme(0, 1)).toBeCloseTo(RYTHME_DEBUT, 9);
    expect(rythme(1, 1)).toBeCloseTo(RYTHME_FIN, 9);
    for (let i = 0; i < 180; i++) {
      const pas = rythme((i + 1) / 180, 1) - rythme(i / 180, 1);
      expect(pas).toBeGreaterThan(0);
      expect(pas).toBeLessThan(0.01);
    }
    expect(rythme(1, FACTEUR_MAX, 3)).toBe(RYTHME_MAX);
    // Le temps d'un cercle au suivant ne descend jamais sous celui du niveau.
    for (const r of [0.7, 0.8, 1, 1.2, RYTHME_MAX]) expect(ecartAuRythme(40, r) / r).toBeGreaterThanOrEqual(40 - 1e-9);
  });

  it('chaque manche part un peu plus vite que la précédente, jusqu’à la troisième', () => {
    expect(rythme(0, 1, 2)).toBeGreaterThan(rythme(0, 1, 1));
    expect(rythme(0, 1, 3)).toBeGreaterThan(rythme(0, 1, 2));
    expect(rythme(1, 1, 8)).toBe(rythme(1, 1, 3));
  });

  it('un minerai arrive plus vite quand le rythme monte, mais laisse toujours le temps de réagir', () => {
    expect(dureeVol(1.2, 0.8)).toBeCloseTo(1.5, 9);
    expect(dureeVol(1.2, 1.3)).toBeLessThan(1);
    expect(dureeVol(0.5, RYTHME_MAX)).toBe(VOL_MIN);
  });

  it('un minerai garde une allure égale à l’œil, sans jamais aller moins vite que la rivière', () => {
    for (let n = 1; n <= 12; n++)
      for (const fc of [FACTEUR_MIN, 1, FACTEUR_MAX])
        for (const r of [RYTHME_DEBUT * FACTEUR_MIN, 1, 1.3, RYTHME_MAX]) {
          const v = reglagePilotage(n).vitesse;
          const vol = dureeVol(reglageCaisses(n).fenetre / fc, r);
          const depart = departVol(v * r, vol);
          const pas = 0.002;
          /** Sa vitesse sur l'écran (en 1 / distance), et en vrai (m/s vers la barque). */
          const ecran = (k: number): number => (1 / profondeur(k + pas, depart) - 1 / profondeur(k, depart)) / pas;
          const metres = (k: number): number => (profondeur(k, depart) - profondeur(k + pas, depart)) / (pas * vol);
          expect(profondeur(0, depart)).toBeCloseTo(RECUL + depart, 6);
          expect(profondeur(1, depart)).toBeCloseTo(RECUL, 6);
          // Jamais moins vite que la rivière : il semblerait ralentir. Et jamais beaucoup plus à la fin.
          for (let k = 0; k < 1 - pas; k += 0.05) expect(metres(k)).toBeGreaterThan(v * r);
          expect(metres(1 - pas)).toBeLessThan(v * r * 1.4);
          // À l'écran, l'écart entre le début et la fin du vol reste mesuré (il était de 75 fois).
          expect(ecran(1 - pas) / ecran(0)).toBeLessThan(13);
          // Et une fois le golem passé, sa vitesse à l'écran ne bouge plus.
          expect(ecran(1) / ecran(1 - pas)).toBeCloseTo(1, 1);
          for (let k = 1; k < 3; k += 0.1) expect(ecran(k)).toBeCloseTo(ecran(1), 6);
        }
  });

  it('frotter la berge ralentit un peu, puis la barque repart', () => {
    let a = 1;
    for (let i = 0; i < 60; i++) a = allureApres(a, true, 1 / 60);
    expect(a).toBe(FREIN_BERGE);
    for (let i = 0; i < 60; i++) a = allureApres(a, false, 1 / 60);
    expect(a).toBe(1);
  });

  it('la rivière tourne et change de largeur, sans à-coups', () => {
    const r = creerRiviere(Math.random);
    let tourne = false;
    for (let d = 0; d < 3000; d += 1) {
      const w = r.demi(d);
      expect(w).toBeGreaterThanOrEqual(DEMI_RIVIERE_MIN - 1e-9);
      expect(w).toBeLessThanOrEqual(DEMI_RIVIERE_MAX + 1e-9);
      // D'un mètre au suivant, le milieu bouge peu : pas de cassure.
      expect(Math.abs(r.centre(d + 1) - r.centre(d))).toBeLessThan(1);
      expect(Math.abs(r.derive(d, 24))).toBeLessThanOrEqual(DERIVE_MAX);
      if (Math.abs(r.centre(d)) > 10) tourne = true;
    }
    expect(tourne).toBe(true);
    // On part tout droit.
    expect(r.centre(0)).toBe(0);
    expect(r.derive(0, 14)).toBeCloseTo(0, 6);
  });

  it('passer sur un cercle, passer à côté d’un rocher', () => {
    const cercle = { sorte: 'cercle', x: 0.3, largeur: 0.2 } as const;
    expect(reussitEpreuve(cercle, 0.35)).toBe(true);
    // Le bord de la coque suffit.
    expect(reussitEpreuve(cercle, 0.3 + 0.2 + DEMI_WAGONNET / 2 - 0.01)).toBe(true);
    expect(reussitEpreuve(cercle, 0.6)).toBe(false);
    const rocher = { sorte: 'rocher', x: 0, largeur: 0.26 } as const;
    expect(reussitEpreuve(rocher, 0.1)).toBe(false);
    expect(reussitEpreuve(rocher, 0.26 + DEMI_WAGONNET + 0.01)).toBe(true);
  });

  it('pencher la tablette : à plat, debout, couchée, et en paysage', () => {
    // Tablette debout, droite : la pesanteur tire vers le bas de l'écran.
    expect(penche({ x: 0, y: 9.8, z: 0 }, 0)).toBeCloseTo(0, 6);
    // Couchée vers l'arrière, toujours droite : pas de penche à gauche ou à droite.
    expect(penche({ x: 0, y: 6.9, z: 6.9 }, 0)).toBeCloseTo(0, 6);
    // Penchée de 20° sur le côté.
    const s = Math.sin((20 * Math.PI) / 180) * 9.8;
    const c = Math.cos((20 * Math.PI) / 180) * 9.8;
    expect(penche({ x: s, y: c, z: 0 }, 0)).toBeCloseTo(20, 4);
    // En paysage (écran tourné d'un quart de tour), c'est l'autre axe de la tablette qui compte.
    expect(Math.abs(penche({ x: c, y: s, z: 0 }, 90))).toBeCloseTo(20, 4);
    expect(Math.abs(penche({ x: c, y: s, z: 0 }, 270))).toBeCloseTo(20, 4);
  });

  it('la vitesse de côté : rien au milieu, plafonnée bien penchée', () => {
    expect(vitesseDeCote(1)).toBe(0);
    expect(vitesseDeCote(-1.5)).toBe(0);
    expect(vitesseDeCote(10)).toBeGreaterThan(0);
    expect(vitesseDeCote(-10)).toBeLessThan(0);
    expect(vitesseDeCote(45)).toBe(VITESSE_COTE);
    expect(vitesseDeCote(-45)).toBe(-VITESSE_COTE);
  });

  it('le réglage fin pendant la manche', () => {
    expect(affiner(1, 1, 2)).toBe(1);
    expect(affiner(1, 10, 10)).toBeGreaterThan(1);
    expect(affiner(1, 2, 10)).toBeLessThan(1);
    expect(affiner(1, 7, 10)).toBe(1);
    let f = 1;
    for (let i = 0; i < 50; i++) f = affiner(f, 10, 10);
    expect(f).toBe(FACTEUR_MAX);
  });

  it('attraper tous les minerais, pièges compris, ne fait pas 100 %', () => {
    expect(reussiteCaisses(manche(100, 20, 10))).toBe(0.5);
    expect(reussiteCaisses(manche(100, 20, 0))).toBe(1);
  });

  it('chaque tâche a son niveau, réglé à part', () => {
    const n = { pilotage: 5, caisses: 5 };
    const a = ajuster(n, manche(90, 19, 1), 0);
    expect(a.niveaux).toEqual({ pilotage: 6, caisses: 6 });
    expect(a.etoile).toBe(true);
    const b = ajuster(n, manche(90, 12, 6), 0);
    expect(b.niveaux).toEqual({ pilotage: 6, caisses: 4 });
    expect(b.etoile).toBe(false);
    const c = ajuster(n, manche(75, 15, 2), 0);
    expect(c.niveaux).toEqual({ pilotage: 5, caisses: 5 });
  });

  it('deux manches difficiles d’affilée : deux crans plus facile', () => {
    const n = { pilotage: 6, caisses: 6 };
    const a = ajuster(n, manche(50, 10, 5), 0);
    expect(a.niveaux).toEqual({ pilotage: 5, caisses: 5 });
    expect(a.difficiles).toBe(1);
    const b = ajuster(a.niveaux, manche(50, 10, 5), a.difficiles);
    expect(b.niveaux).toEqual({ pilotage: 3, caisses: 3 });
    expect(ajuster({ pilotage: 1, caisses: 1 }, manche(10, 0, 10), 3).niveaux).toEqual({ pilotage: 1, caisses: 1 });
  });

  it('l’élan monte à chaque réussite, retombe un peu à chaque raté, et reste entre 0 et 1', () => {
    let e = 0;
    for (let i = 0; i < 20; i++) e = elanApres(e, true);
    expect(e).toBe(1);
    e = elanApres(e, false);
    expect(e).toBeGreaterThan(0.5);
    for (let i = 0; i < 20; i++) e = elanApres(e, false);
    expect(e).toBe(0);
  });

  it('la poursuite : au bout de la manche, le petit golem est rattrapé si et seulement s’il y a une étoile', () => {
    for (const m of [manche(90, 19, 1), manche(80, 16, 2), manche(79, 20, 0), manche(100, 10, 0), manche(100, 20, 10), mesuresVides()]) {
      const etoile = ajuster({ pilotage: 5, caisses: 5 }, m, 0).etoile;
      expect(rattrape(m)).toBe(etoile);
      expect(avancePoursuite(1, m) >= 1).toBe(etoile);
    }
    // En route : il se rapproche avec le temps, et plus vite quand on réussit mieux.
    expect(avancePoursuite(0, manche(90, 19, 1))).toBe(0);
    expect(avancePoursuite(0.5, manche(90, 19, 1))).toBeCloseTo(0.5, 6);
    expect(avancePoursuite(0.5, manche(40, 19, 1))).toBeLessThan(avancePoursuite(0.5, manche(60, 19, 1)));
  });

  it('la régularité des réactions', () => {
    expect(ecartType([500, 500, 500])).toBe(0);
    expect(ecartType([400, 600])).toBeCloseTo(141.4, 0);
  });

  it('le d′ : distinguer les cibles des pièges', () => {
    expect(zNormale(0.5)).toBeCloseTo(0, 6);
    expect(zNormale(0.975)).toBeCloseTo(1.96, 2);
    expect(zNormale(0.01)).toBeCloseTo(-2.326, 2);
    // Tout attraper, pièges compris : aucune distinction.
    expect(Math.abs(dPrime(manche(100, 20, 10)))).toBeLessThan(0.5);
    // Les bons minerais, et presque aucun piège : un bon d′.
    expect(dPrime(manche(100, 19, 1))).toBeGreaterThan(2);
    expect(dPrime(manche(100, 19, 1))).toBeGreaterThan(dPrime(manche(100, 15, 4)));
  });

  it('le coût de la double tâche', () => {
    expect(cout(2, 1.5)).toBe(25);
    expect(cout(100, 90)).toBe(10);
    expect(cout(1, 1.2)).toBe(-20);
    expect(cout(0, 1)).toBeNull();
  });

  it('la cible n’est plus rappelée aux hauts niveaux', () => {
    expect(avecRappel(1)).toBe(true);
    expect(avecRappel(NIVEAU_SANS_RAPPEL)).toBe(false);
  });

  it('les lieux s’ouvrent avec les wagons, et la journée a un nombre de manches', () => {
    expect(lieuxOuverts(0)).toEqual(['mine']);
    expect(lieuxOuverts(5)).toEqual(['mine', 'riviere', 'foret']);
    expect(lieuOuvertPar(2, 3)).toBe('riviere');
    expect(lieuOuvertPar(3, 4)).toBeNull();
    expect(manchesDuJour(10, 180)).toBe(3);
    expect(manchesDuJour(25, 90)).toBe(17);
    expect(manchesDuJour(1, 180)).toBe(1);
  });
});
