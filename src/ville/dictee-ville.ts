// La dictée dans la ville (tranche 1A) : le tableau des mots sur la place (révision du jour,
// ou concours d'écriture la veille de la dictée), deux lieux de piège où habitent des mots,
// le mur des mots sus pour toujours, et un panneau parent provisoire (liste, jour de la
// dictée, import de Dictée-Blocs). Voir docs/VILLE.md.

import * as THREE from 'three';
import { aujourdhui } from '../dictee/leitner.ts';
import { changerListe, concoursAFaire, estJourDeConcours, importerDicteeBlocs, jamaisVu, motsRestants, noter, noterConcours, phraseDe, revisionDuJour, type EtatDictee, type Reponse } from '../dictee/etat.ts';
import { changerEcriture, toutesLesEcritures } from './ecritures.ts';
import { detecter, LIEUX as PIEGES, type IdLieu } from '../dictee/pieges.ts';
import { modele } from './modeles.ts';
import { LIEUX, type Lieu } from './monde.ts';
import { bruitage } from '../son/bruitages.ts';
import { musique } from '../son/musique.ts';
import { dire } from '../son/voix.ts';
import { confettis } from '../ui/confettis.ts';
import { exercer } from './exercice.ts';

export interface PointInteret {
  /** Le verbe du bouton : « Parler », « Lire »… */
  verbe: string;
  nom: string;
  x: number;
  z: number;
  action(): void;
  /** Le bouton n'apparaît que si c'est vrai (par défaut : toujours). */
  visible?(): boolean;
  /** À quelle distance le bouton apparaît (par défaut : 3,4 m). */
  rayon?: number;
  /** Une quête à part (demande, lettre) : un second bouton « Quête » apparaît à côté. */
  quete?: { visible(): boolean; action(): void };
}

export interface Contexte {
  ville: THREE.Group;
  obstacles: Array<{ x: number; z: number; r: number }>;
  points: PointInteret[];
  dictee(): EtatDictee;
  changer(e: EtatDictee): void;
  /** Coupe ou rend les commandes de promenade pendant un exercice. */
  occupe(oui: boolean): void;
  /** Pour chaque modèle posé (il devient transparent quand il cache le personnage). */
  pose(o: THREE.Object3D): void;
  /** Après un moment de dictée (les écritures partent aussitôt, en arrière-plan). */
  apres?(): void;
}

const creer = <K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texte = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
};
const bouton = (classe: string, texte: string): HTMLButtonElement => {
  const b = creer('button', classe, texte);
  b.type = 'button';
  return b;
};

// --- Le décor : tableau, tour, pont, mur -------------------------------------------------------

/** Les places des plaques sur le mur (en mètres, depuis son milieu) : les mêmes que dans
 *  scripts/blender/place.py. Une plaque dorée par mot su pour toujours, dix-huit au plus. */
const PLACES_DES_PLAQUES = [1.62, 1.16, 0.7].flatMap((y) => [-1.75, -1.05, -0.35, 0.35, 1.05, 1.75].map((x) => ({ x, y })));
export const MODELES_DE_LA_DICTEE = ['tableau-mots', 'mur-des-mots'] as const;
let plaques: THREE.Object3D[] = [];
function montrerLesPlaques(c: Contexte): void {
  const n = c.dictee().retires.length;
  plaques.forEach((p, i) => (p.visible = i < n));
}

/** Le tableau des mots et le mur des mots, sur la place (scripts/blender/place.py). */
async function construireDecor(c: Contexte): Promise<void> {
  c.obstacles.push({ x: LIEUX.tableau.x, z: LIEUX.tableau.z, r: 1.3 });
  // La tour des lettres doubles est un modèle Tripo, posé avec le paysage (main.ts).
  c.obstacles.push({ x: LIEUX.tour.x, z: LIEUX.tour.z, r: 2 });
  // Le pont du m, c'est le pont sur la rivière, sur la route de la fête (monde.ts).
  c.obstacles.push({ x: LIEUX.murDesMots.x, z: LIEUX.murDesMots.z, r: 2.3 });
  const [tableau, mur] = await Promise.all(MODELES_DE_LA_DICTEE.map((id) => modele(id)));
  const poser = (o: THREE.Object3D, l: Lieu): void => {
    o.position.set(l.x, 0, l.z);
    // Le devant des modèles est vers +x : ce quart de tour le met face à la caméra.
    o.rotation.y = l.cap - Math.PI / 2;
    c.ville.add(o);
    c.pose(o);
  };
  if (tableau) poser(tableau.scene, LIEUX.tableau);
  if (!mur) return;
  const premiere = mur.scene.getObjectByName('plaque');
  if (premiere) {
    const depart = PLACES_DES_PLAQUES[0]!;
    plaques = PLACES_DES_PLAQUES.map(({ x, y }) => {
      const p = premiere.clone();
      // Dans le modèle, la gauche du mur est vers +z.
      p.position.z -= x - depart.x;
      p.position.y += y - depart.y;
      premiere.parent!.add(p);
      return p;
    });
    premiere.removeFromParent();
    montrerLesPlaques(c);
  }
  poser(mur.scene, LIEUX.murDesMots);
}

// --- Les séances ---------------------------------------------------------------------------

let fond: HTMLElement | null = null;
function ouvrirFond(c: Contexte): HTMLElement {
  c.occupe(true);
  musique.arreter();
  fond = creer('div', 'exercice-fond');
  document.body.append(fond);
  return fond;
}
function fermerFond(c: Contexte): void {
  fond?.remove();
  fond = null;
  c.occupe(false);
  // Un mot de plus su pour toujours : sa plaque l'attend déjà sur le mur.
  montrerLesPlaques(c);
  c.apres?.();
}

/** Un message simple, avec un bouton. */
function message(f: HTMLElement, titre: string, texte: string, libelle: string): Promise<void> {
  return new Promise((ok) => {
    const carte = creer('section', 'exercice');
    const b = bouton('bouton-principal', libelle);
    carte.append(creer('p', 'exercice-titre', titre), creer('p', 'exercice-texte', texte), b);
    f.replaceChildren(carte);
    b.addEventListener('click', () => {
      bruitage.touche();
      ok();
    });
  });
}

/** L'enfant a touché « Sortir » : la séance s'arrête, ce qui est fait est gardé. */
let sorti = false;

/** Une série de mots : chaque mot raté revient plus loin (au plus deux fois). */
async function serie(c: Contexte, f: HTMLElement, mots: string[], quitter: () => boolean): Promise<void> {
  const file = [...mots];
  const reprises = new Map<string, number>();
  let rang = 0;
  while (file.length && !quitter()) {
    const w = file.shift() as string;
    rang++;
    const e = c.dictee();
    const r = await exercer(f, { mot: w, phrase: phraseDe(e, w), fiche: jamaisVu(e, w), aide: true, rang: `${rang} / ${rang + file.length}` });
    if (!r) {
      sorti = true;
      return;
    }
    const jour = aujourdhui();
    const res = noter(c.dictee(), w, r, jour);
    c.changer(res.etat);
    if (res.retire) {
      bruitage.finDeManche();
      await message(f, 'Su pour toujours !', `« ${w} » est gravé sur le mur des mots.`, 'Super !');
    }
    if (!r.juste) {
      const n = reprises.get(w) ?? 0;
      if (n < 2) {
        reprises.set(w, n + 1);
        file.splice(Math.min(3, file.length), 0, w);
      }
    }
  }
}

async function revisionOuConcours(c: Contexte): Promise<void> {
  const jour = aujourdhui();
  const f = ouvrirFond(c);
  let e = revisionDuJour(c.dictee(), jour);
  c.changer(e);
  if (!e.mots.length && !e.quotidien.mots.length) {
    await message(f, 'Pas encore de mots', 'Les mots de la semaine arrivent bientôt sur le tableau.', 'D’accord');
    fermerFond(c);
    return;
  }
  // Le concours d'écriture, sans aide : la veille de la dictée (une fois), ou quand le parent
  // demande la dictée de toute la semaine.
  if (concoursAFaire(e, jour)) {
    if (estJourDeConcours(e, jour)) await message(f, 'Le concours d’écriture !', 'Demain, c’est la dictée. Écris tous les mots de la semaine, sans aide. À la fin, on reprend ensemble ceux qui manquent.', 'C’est parti !');
    else await message(f, 'La dictée de la semaine !', 'Écris tous les mots de la semaine, sans aide. À la fin, on reprend ensemble ceux qui manquent.', 'C’est parti !');
    // La dictée demandée par le parent : chaque mot est corrigé tout de suite, comme d'habitude
    // (sans indice) ; le concours de la veille compare tout à la fin.
    const corriger = e.dicteeDemandee === jour;
    const ecrits: Array<{ w: string; r: Reponse }> = [];
    let rang = 0;
    for (const m of e.mots) {
      rang++;
      const r = await exercer(f, { mot: m.w, phrase: m.phrase, fiche: false, aide: false, corriger, rang: `${rang} / ${e.mots.length}` });
      if (!r) {
        fermerFond(c);
        return;
      }
      ecrits.push({ w: m.w, r });
    }
    // À la fin du concours, il compare chaque écriture au mot juste (déjà fait mot par mot sinon).
    const jugements = corriger ? ecrits.map((x) => x.r.juste) : await comparerTout(f, ecrits.map((x) => ({ w: x.w, ecriture: x.r.ecriture ?? '' })));
    const resultats = ecrits.map((x, i) => ({ w: x.w, juste: jugements[i] ?? false }));
    for (const [i, x] of ecrits.entries()) c.changer(noter(c.dictee(), x.w, { ...x.r, juste: jugements[i] ?? false }, jour).etat);
    c.changer(noterConcours(c.dictee(), jour, resultats));
    const justes = resultats.filter((x) => x.juste).length;
    bruitage.finDeManche();
    bruitage.son('applaudir', 0.6);
    confettis(60);
    await message(f, 'Bravo pour le concours !', `${justes} mot${justes > 1 ? 's' : ''} sur ${resultats.length} du premier coup.${justes < resultats.length ? ' On reprend les autres ensemble.' : ' Tout est juste !'}`, 'Continuer');
    e = c.dictee();
  }
  // Ce que le rêve a trouvé faux alors qu'il l'avait jugé juste : il revoit son écriture d'hier.
  if (e.aRevoir.length) {
    // « Sortir » arrête là : les mots pas encore revus le seront la prochaine fois.
    const revus: string[] = [];
    let arret = false;
    for (const x of e.aRevoir) {
      if (!(await revoirHier(f, x.w, x.ecriture))) {
        arret = true;
        break;
      }
      revus.push(x.ecriture);
    }
    c.changer({ ...c.dictee(), aRevoir: c.dictee().aRevoir.filter((x) => !revus.includes(x.ecriture)) });
    e = c.dictee();
    if (arret) return fermerFond(c);
  }
  sorti = false;
  await serie(c, f, motsRestants(e), () => sorti);
  e = c.dictee();
  if (e.quotidien.fini && !sorti) {
    bruitage.finDeManche();
    confettis(70);
    await message(f, 'Les mots du jour sont faits !', 'Tous les mots sont justes aujourd’hui. Ils reviendront au bon moment pour bien rester en mémoire.', 'Super !');
  }
  fermerFond(c);
}

/** Il compare chaque écriture du concours au mot juste ; rend ses réponses, dans l'ordre. */
async function comparerTout(f: HTMLElement, ecrits: Array<{ w: string; ecriture: string }>): Promise<boolean[]> {
  const images = new Map((await toutesLesEcritures()).map((x) => [x.id, x.image]));
  return new Promise((ok) => {
    const carte = creer('section', 'exercice');
    const liste = creer('div', 'comparaisons');
    const choix: Array<boolean | null> = ecrits.map(() => null);
    const valider = bouton('bouton-principal', 'J’ai tout comparé');
    valider.disabled = true;
    ecrits.forEach((x, i) => {
      const rangee = creer('div', 'comparaison');
      const img = creer('img', 'comparaison-image');
      const b = images.get(x.ecriture);
      if (b) {
        img.src = URL.createObjectURL(b);
        img.onload = () => URL.revokeObjectURL(img.src);
      }
      const mot = creer('span', 'comparaison-mot', x.w);
      const pareil = bouton('choix-petit', 'Pareil');
      const faux = bouton('choix-petit', 'Trompé');
      const choisir = (oui: boolean): void => {
        bruitage.touche();
        choix[i] = oui;
        pareil.classList.toggle('choisi', oui);
        faux.classList.toggle('choisi', !oui);
        valider.disabled = choix.some((v) => v === null);
      };
      pareil.addEventListener('click', () => choisir(true));
      faux.addEventListener('click', () => choisir(false));
      rangee.append(img, mot, faux, pareil);
      liste.append(rangee);
    });
    valider.addEventListener('click', () => {
      bruitage.touche();
      ecrits.forEach((x, i) => {
        if (x.ecriture) void changerEcriture(x.ecriture, { enfant: choix[i] ?? false });
      });
      ok(choix.map((v) => v ?? false));
    });
    carte.append(creer('p', 'exercice-titre', 'Compare avec les mots justes'), creer('p', 'exercice-texte', 'Pour chaque mot : as-tu écrit exactement pareil ?'), liste, valider);
    f.replaceChildren(carte);
  });
}

/** Le retour du lendemain : son écriture d'hier, à côté du mot juste, puis il l'écrit encore.
 *  Rend faux si l'enfant a touché « Sortir ». */
async function revoirHier(f: HTMLElement, w: string, ecriture: string): Promise<boolean> {
  const image = (await toutesLesEcritures()).find((x) => x.id === ecriture)?.image;
  await new Promise<void>((ok) => {
    const carte = creer('section', 'exercice');
    const tienne = creer('div', 'ecriture-comparee');
    if (image) {
      const img = creer('img');
      img.src = URL.createObjectURL(image);
      // L'image affichée, son adresse temporaire n'est plus utile.
      img.onload = () => URL.revokeObjectURL(img.src);
      img.alt = '';
      tienne.append(creer('span', 'ecriture-etiquette', 'Hier'), img);
    }
    const juste = creer('p', 'fiche-mot', w);
    const suite = bouton('bouton-principal', 'Je regarde, puis je l’écris');
    suite.addEventListener('click', () => {
      bruitage.touche();
      ok();
    });
    carte.append(creer('p', 'exercice-titre', 'Regarde bien'), creer('p', 'exercice-texte', 'Hier, tu as écrit ceci. Regarde la bonne orthographe.'), tienne, juste, suite);
    f.replaceChildren(carte);
    dire(w, true);
  });
  return (await exercer(f, { mot: w, phrase: '', fiche: false, aide: true, rang: '' })) !== null;
}

/** S'entraîner aux mots qui habitent ce lieu (sans récompense, mais leur mémoire avance). */
async function lieuDePiege(c: Contexte, lieu: IdLieu): Promise<void> {
  const f = ouvrirFond(c);
  const e = c.dictee();
  const ici = [...e.mots.map((m) => m.w), ...Object.keys(e.memoire)].filter((w) => detecter(w).lieu === lieu);
  if (!ici.length) await message(f, PIEGES[lieu].nom, `Aucun mot n’habite ici cette semaine. ${PIEGES[lieu].regle}`, 'D’accord');
  else {
    await message(f, PIEGES[lieu].nom, `${PIEGES[lieu].regle} ${ici.length} mot${ici.length > 1 ? 's habitent' : ' habite'} ici.`, 'Je m’entraîne');
    sorti = false;
    await serie(c, f, ici.slice(0, 8), () => sorti);
  }
  fermerFond(c);
}

function murDesMots(c: Contexte): void {
  const f = ouvrirFond(c);
  const e = c.dictee();
  const carte = creer('section', 'exercice');
  const liste = creer('div', 'mur-mots');
  for (const r of e.retires) {
    const b = bouton('mot-grave', r.w);
    b.addEventListener('click', () => dire(r.w, true));
    liste.append(b);
  }
  const fermer = bouton('bouton-principal', 'Retour en ville');
  fermer.addEventListener('click', () => fermerFond(c));
  carte.append(
    creer('p', 'exercice-titre', 'Le mur des mots'),
    creer('p', 'exercice-texte', e.retires.length ? 'Ces mots sont sus pour toujours. Touche-en un pour l’entendre.' : 'Les mots sus pour toujours viendront s’écrire ici.'),
    liste,
    fermer,
  );
  f.replaceChildren(carte);
}

// --- La liste de la semaine : ouverte depuis l'espace parent -------------------------------------

function panneauParent(c: Contexte): Promise<void> {
  let ferme = (): void => {};
  const fini = new Promise<void>((r) => (ferme = r));
  const f = ouvrirFond(c);
  const e = c.dictee();
  const carte = creer('section', 'exercice parent');
  const zone = creer('textarea', 'parent-liste');
  zone.rows = 10;
  zone.value = e.titre ? [`# ${e.titre}`, ...e.mots.map((m) => (m.phrase ? `${m.w} | ${m.phrase}` : m.w))].join('\n') : '';
  zone.placeholder = '# Dictée n°6 : titre\nun mot | Une phrase avec le mot.';
  const jour = creer('select');
  ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'].forEach((n, i) => {
    const o = creer('option', '', n);
    o.value = String(i);
    o.selected = i === e.jourDictee;
    jour.append(o);
  });
  const fichier = creer('input');
  fichier.type = 'file';
  fichier.accept = 'application/json,.json';
  const etat = creer('p', 'exercice-texte');
  const enregistrer = bouton('bouton-principal', 'Enregistrer la liste');
  const fermer = bouton('bouton-secondaire', 'Fermer');
  enregistrer.addEventListener('click', () => {
    const suivant = { ...changerListe(c.dictee(), zone.value, aujourdhui()), jourDictee: Number(jour.value) };
    c.changer(suivant);
    etat.textContent = `Liste enregistrée : ${suivant.mots.length} mots.`;
  });
  fichier.addEventListener('change', () => {
    const fic = fichier.files?.[0];
    if (!fic) return;
    void fic.text().then((t) => {
      let brut: unknown = null;
      try {
        brut = JSON.parse(t);
      } catch {
        brut = null;
      }
      const importe = importerDicteeBlocs(brut, aujourdhui());
      if (!importe) {
        etat.textContent = 'Ce fichier ne vient pas de Dictée-Blocs.';
        return;
      }
      // La ville a déjà sa propre histoire de la dictée : on demande avant de la remplacer.
      const deja = Object.values(c.dictee().fiches ?? {}).some((x) => x.essais.some((y) => y.ecriture));
      if (deja && !window.confirm('La dictée de la ville a déjà des essais au stylet. Les remplacer par la progression de Dictée-Blocs ? (Les écritures restent gardées.)')) {
        etat.textContent = 'Import annulé.';
        return;
      }
      c.changer(importe);
      etat.textContent = `Import réussi : ${importe.mots.length} mots de la semaine, ${Object.keys(importe.memoire).length} en mémoire, ${importe.retires.length} sus pour toujours.`;
      zone.value = [`# ${importe.titre}`, ...importe.mots.map((m) => (m.phrase ? `${m.w} | ${m.phrase}` : m.w))].join('\n');
    });
  });
  fermer.addEventListener('click', () => {
    fermerFond(c);
    ferme();
  });
  const ligneJour = creer('label', 'parent-ligne', 'Jour de la dictée : ');
  ligneJour.append(jour);
  const ligneImport = creer('label', 'parent-ligne', 'Importer Dictée-Blocs : ');
  ligneImport.append(fichier);
  const actions = creer('div', 'exercice-actions');
  actions.append(fermer, enregistrer);
  carte.append(creer('p', 'exercice-titre', 'Les mots de la semaine'), zone, ligneJour, ligneImport, etat, actions);
  f.replaceChildren(carte);
  return fini;
}

/** Ce que l'espace parent peut ouvrir. */
export interface Dictee {
  ouvrirLaListe(): Promise<void>;
  /** Le tableau et le mur sont posés. */
  pret: Promise<void>;
}

export function installerDictee(c: Contexte): Dictee {
  const pret = construireDecor(c);
  c.points.push(
    { verbe: 'Lire', nom: 'Le tableau des mots', x: LIEUX.tableau.x, z: LIEUX.tableau.z, action: () => void revisionOuConcours(c) },
    { verbe: 'Entrer', nom: PIEGES.double.nom, x: LIEUX.tour.x, z: LIEUX.tour.z, action: () => void lieuDePiege(c, 'double') },
    { verbe: 'Traverser', nom: PIEGES.mbp.nom, x: LIEUX.pont.x - 4.5, z: LIEUX.pont.z, action: () => void lieuDePiege(c, 'mbp') },
    { verbe: 'Regarder', nom: 'Le mur des mots', x: LIEUX.murDesMots.x, z: LIEUX.murDesMots.z, action: () => murDesMots(c) },
  );
  return { ouvrirLaListe: () => panneauParent(c), pret };
}
