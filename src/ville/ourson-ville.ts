// L'ourson perdu dans la ville : maman ourse au bois des mûres, les traces à suivre, l'ourson qui
// suit l'enfant une fois retrouvé. Les règles sont dans ourson.ts ; les textes dans
// content/ville/ourson.json. La scène 3D (les ours, les empreintes) est dans main.ts : majScene.

import ourson from '../../content/ville/ourson.json';
import { aujourdhui } from '../dictee/leitner.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import { ajouter } from './argent.ts';
import type { PointInteret } from './dictee-ville.ts';
import type { EtatVille } from './etat.ts';
import { carte, creer, piece, texteALire } from './interface.ts';
import { commencer, peutChercher, rendre, trouver } from './ourson.ts';

export interface ContexteOurson {
  points: PointInteret[];
  etat(): EtatVille;
  changer(e: EtatVille): void;
  occupe(oui: boolean): void;
  apresUnChangement(): void;
  /** Où est maman ourse, et où est chaque lieu de la piste. */
  maman: { x: number; z: number };
  places: Record<string, { x: number; z: number }>;
  /** Les ours et les empreintes suivent l'état. */
  majScene(): void;
}

const T = ourson.textes;
const ETAPES = ourson.etapes;
const N = ETAPES.length;

/** Une carte avec une trace à lire : le texte, puis la trace mise en valeur. */
function avecTrace(f: HTMLElement, titre: string, texte: string, trace: string, bouton: string): Promise<number> {
  const t = texteALire(trace, 'exercice-texte texte-a-lire trace-ourson');
  return carte(f, titre, texte, [bouton], [t]);
}

async function ouvrir(c: ContexteOurson, faire: (f: HTMLElement) => Promise<void>): Promise<void> {
  c.occupe(true);
  const f = creer('div', 'exercice-fond');
  document.body.append(f);
  await faire(f);
  f.remove();
  c.occupe(false);
  c.majScene();
}

async function parlerAMaman(c: ContexteOurson, f: HTMLElement): Promise<void> {
  const e = c.etat();
  const o = e.ourson;
  if (o.etape < 0) {
    if ((await carte(f, T.maman, T.rencontre, [T.aider, T.plusTard])) !== 0) return;
    c.changer({ ...e, ourson: commencer(o) });
    await avecTrace(f, T.maman, T.premiereTrace, ETAPES[0]!.trace, 'D’accord !');
  } else if (o.etape < N) {
    await avecTrace(f, T.maman, T.relire, ETAPES[o.etape]!.trace, 'D’accord');
  } else if (o.etape === N) {
    const rendu = rendre(o, N);
    if (!rendu) return;
    await carte(f, T.maman, T.attendre, ['Oui !']);
    c.changer({ ...c.etat(), ourson: rendu, porteMonnaie: ajouter(c.etat().porteMonnaie, ourson.recompense) });
    c.apresUnChangement();
    c.majScene();
    bruitage.finDeManche();
    confettis(90);
    const rangee = creer('div', 'rangee-argent');
    for (const v of ourson.recompense) rangee.append(piece(v));
    await carte(f, T.maman, T.merci, ['Merci !'], [rangee]);
  } else {
    await carte(f, T.maman, T.apres, ['Au revoir !']);
  }
}

async function regarder(c: ContexteOurson, f: HTMLElement): Promise<void> {
  const e = c.etat();
  const jour = aujourdhui();
  if (!peutChercher(e.ourson, jour)) {
    await carte(f, T.maman, T.assez, ['D’accord']);
    return;
  }
  const apres = trouver(e.ourson, jour, N);
  const etape = ETAPES[e.ourson.etape];
  if (!apres || !etape) return;
  c.changer({ ...e, ourson: apres });
  c.majScene();
  bruitage.son('indice');
  if (apres.etape < N) await avecTrace(f, T.maman, `${etape.trouvaille} ${T.suite}`, ETAPES[apres.etape]!.trace, 'D’accord !');
  else {
    confettis();
    await carte(f, T.ourson, `${etape.trouvaille} ${T.ramener}`, ['D’accord !']);
  }
}

export function installerOurson(c: ContexteOurson): void {
  c.points.push({ verbe: T.parler, nom: T.maman, x: c.maman.x, z: c.maman.z, action: () => void ouvrir(c, (f) => parlerAMaman(c, f)) });
  ETAPES.forEach((etape, i) => {
    const p = c.places[etape.lieu];
    if (!p) return;
    c.points.push({
      verbe: T.regarder,
      nom: i === N - 1 ? T.ourson : '',
      x: p.x,
      z: p.z,
      rayon: 2.6,
      visible: () => c.etat().ourson.etape === i,
      action: () => void ouvrir(c, (f) => regarder(c, f)),
    });
  });
}
