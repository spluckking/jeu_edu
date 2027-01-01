// Les propositions du rêve sur le téléphone du parent : les demandes et les grandes quêtes pas encore
// décidées, à lire, puis valider ou refuser. Le choix va dans validations-telephone.json ; la tablette
// l'applique à son prochain échange (le feuilleton, que la ville n'affiche plus, n'est pas repris ici).

import demandes from '../../content/ville/demandes.json';
import epicerie from '../../content/ville/epicerie.json';
import T from '../../content/ville/propositions.json';
import verger from '../../content/ville/verger.json';
import { CHEMIN_DECISIONS, fusionnerDecisions, lireDecisions, type Decisions } from '../reve/decisions-telephone.ts';
import { lirePreparation } from '../reve/preparation.ts';
import { remplir } from '../ui/texte.ts';
import { lireDemandeRecue, PRODUITS } from '../ville/aventure-ville.ts';
import { enMots } from '../ville/demandes.ts';
import { lireGrandeQuete, type GrandeQuete } from '../ville/grande-quete.ts';
import { lireNouvelle } from '../ville/nouvelles.ts';
import { Conflit, type DepotPrive } from './depot.ts';

export interface Proposition {
  cle: string;
  titre: string;
  /** Les paragraphes à lire avant de décider. */
  lignes: string[];
  brut: unknown;
}

const nomDe = (id: string): { nom: string; pluriel: string } => [...epicerie.produits, ...demandes.objets, ...verger.arbres].find((p) => p.id === id) ?? { nom: id, pluriel: id };

function texteQuete(q: GrandeQuete): string[] {
  const chapitres = q.chapitres.flatMap((c, i) => [
    remplir(T.chapitre, { n: i + 1, titre: c.titre }),
    c.phrases.join(' '),
    ...c.questions.map((x) => `${T.question} ${x.question} (${x.choix.join(' / ')})`),
    `${T.tache} ${c.tache.texte}`,
  ]);
  const f = q.fin;
  return [...chapitres, remplir(T.fin, { titre: f.titre }), f.phrases.join(' '), `${T.question} ${f.reflexion.question} (${f.reflexion.choix.join(' / ')})`, `${T.morale} ${f.morale}`];
}

/** Les propositions bien formées de la préparation que la tablette n'a pas encore décidées. */
export function aDecider(preparation: unknown, validations: unknown): Proposition[] {
  const p = lirePreparation(preparation);
  const v = (validations && typeof validations === 'object' ? validations : {}) as Record<string, unknown>;
  const r: Proposition[] = [];
  for (const brut of p?.quetes ?? []) {
    const q = lireGrandeQuete(brut, PRODUITS);
    if (typeof q !== 'string') r.push({ cle: `quete:${q.id}`, titre: remplir(T.titreQuete, { titre: q.titre }), lignes: texteQuete(q), brut });
  }
  for (const brut of p?.demandes ?? []) {
    const d = lireDemandeRecue(brut);
    if (typeof d === 'string') continue;
    r.push({ cle: `demande:${d.id}`, titre: remplir(T.titreDemande, { besoin: enMots(d.besoin, nomDe) }), lignes: [d.texte, `${T.merci} ${d.merci}`], brut });
  }
  for (const brut of p?.nouvelles ?? []) {
    const n = lireNouvelle(brut);
    if (typeof n === 'string') continue;
    r.push({ cle: `nouvelle:${n.id}`, titre: remplir(T.titreNouvelle, { titre: n.titre }), lignes: [n.phrases.join(' '), ...n.questions.map((x) => `${T.question} ${x.question} (${x.choix.join(' / ')})`)], brut });
  }
  return r.filter((x) => !v[x.cle]);
}

/** Ajoute une décision au fichier du dépôt ; s'il a changé entre-temps, on le relit. */
export async function decider(depot: DepotPrive, nouvelle: Decisions): Promise<Decisions> {
  for (let essai = 0; essai < 3; essai++) {
    const f = await depot.lire(CHEMIN_DECISIONS);
    const toutes = fusionnerDecisions(lireDecisions(f?.contenu), nouvelle);
    try {
      await depot.ecrire(CHEMIN_DECISIONS, toutes, f?.sha ?? null, 'Téléphone : propositions du rêve');
      return toutes;
    } catch (e) {
      if (!(e instanceof Conflit)) throw e;
    }
  }
  throw new Error('Enregistrement impossible pour l’instant : réessaie dans un moment.');
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texte = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
}

/** La partie « propositions » de la page, à partir de ce que le dépôt contient. */
export function sectionPropositions(depot: DepotPrive, liste: Proposition[], decisions: Decisions): HTMLElement {
  let prises = decisions;
  const section = el('section', 'distance-propositions');
  section.append(el('h2', '', T.titre));
  if (!liste.length) section.append(el('p', 'distance-texte', T.aucune));
  else section.append(el('p', 'distance-texte', 'Touche « Valider » ou « Refuser ». La tablette prendra ton choix à sa prochaine ouverture ; jusque-là, tu peux encore le changer.'));
  const etat = el('p', 'distance-etat');
  section.append(etat);
  // Un enregistrement à la fois : deux touches rapprochées ne s'écrasent pas.
  let file: Promise<void> = Promise.resolve();
  for (const p of liste) {
    const carte = el('details', 'distance-jour');
    const titre = el('summary');
    const boutons = el('span', 'distance-boutons');
    const refuser = Object.assign(el('button', 'distance-choix', T.refuser), { type: 'button' });
    const valider = Object.assign(el('button', 'distance-choix', T.valider), { type: 'button' });
    const marquer = (): void => {
      const d = prises[p.cle];
      titre.textContent = d ? `${d.oui ? '✓' : '✗'} ${p.titre}` : p.titre;
      valider.classList.toggle('choisi', d?.oui === true);
      refuser.classList.toggle('choisi', d?.oui === false);
    };
    for (const [b, oui] of [
      [valider, true],
      [refuser, false],
    ] as const) {
      b.addEventListener('click', () => {
        etat.textContent = 'Enregistrement…';
        file = file.then(async () => {
          try {
            prises = await decider(depot, { [p.cle]: { oui, quand: new Date().toISOString(), brut: p.brut } });
            etat.textContent = 'Enregistré.';
          } catch (e) {
            etat.textContent = navigator.onLine && e instanceof Error ? e.message : 'Pas de réseau : touche à nouveau ton choix plus tard.';
          }
          marquer();
        });
      });
    }
    boutons.append(refuser, valider);
    carte.append(titre, ...p.lignes.map((l) => el('p', 'distance-texte', l)), boutons);
    marquer();
    section.append(carte);
  }
  return section;
}
