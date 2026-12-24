// Le trésor de Rose dans la ville : la vieille lettre sous le tapis, les petites boîtes bleues des
// énigmes, le message secret, le coffre près du moulin, la rencontre avec les deux tortues ; puis la
// petite tortue, chez elle dans son enclos ou en promenade derrière l'enfant. Les règles sont dans
// tortue.ts, les soins dans tortue-soins.ts, les textes dans content/ville/tortue.json.

import * as THREE from 'three';
import texte from '../../content/ville/tortue.json';
import { aujourdhui } from '../dictee/leitner.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import { ecrirePrenom } from '../ui/prenom.ts';
import type { PointInteret } from './dictee-ville.ts';
import { bouton, carte, creer, remplir, texteALire } from './interface.ts';
import { INTERIEUR, type Cadre } from './maison-interieur.ts';
import type { Lieu } from './monde.ts';
import { chargerAffaires, creerTortue } from './tortue-3d.ts';
import { Enclos, ouvrirSoins, type ContexteSoins } from './tortue-soins.ts';
import { adopter, aVoix, carnet, comblee, commencer, estAdoptee, gagnerLeJeton, lettresOffertes, longueurDe, peutChercher, tortueNeuve, type EtatTortue } from './tortue.ts';

export interface ContexteTortue extends ContexteSoins {
  ville: THREE.Group;
  points: PointInteret[];
  obstacles: Array<{ x: number; z: number; r: number }>;
  occupe(oui: boolean): void;
  hiver: boolean;
  dansLaMaison(): boolean;
  heros: THREE.Object3D;
  /** La hauteur du sol (le pont monte). */
  sol(x: number, z: number): number;
  /** Où est chaque boîte (« lieu » des énigmes), le moulin, et la porte de la maison. */
  places: Record<string, Lieu>;
  moulin: Lieu;
  maison: { x: number; z: number };
  epreuve(f: HTMLElement, id: string, n: number, titre: string, sortie: string): Promise<boolean>;
  palais(cadeau: { titre: string; texte: string }): Promise<boolean>;
  /** Le palais des glaces ouvre quand les forains ont fini ; sinon, ce qu'on dit à l'enfant. */
  palaisFerme(): string | null;
  /** La lettre peut apparaître sous le tapis. */
  peutCommencer(): boolean;
  annoncer(texte: string): void;
}
export interface QueteDeRose {
  x: number;
  z: number;
  titre: string;
  texte: string;
  longue: boolean;
  hauteur: number;
}
export interface TortueVille {
  /** À chaque image, en ville et dans la maison. */
  animer(dt: number): void;
  quetes(pourLaCarte: boolean): QueteDeRose[];
  /** Essais : va à cette étape de la quête (6 : adoptée, avec ce nombre de cœurs). */
  aller(etape: number, coeurs?: number): void;
  soins(): void;
  /** Le cadre au mur de la maison : la photo y est une fois le coffre ouvert. */
  photoDeRose(cadre: Cadre): void;
}

const T = texte.textes;
const ETAPES = texte.etapes;
const N = ETAPES.length;
/** Dehors, vue de loin, elle est un peu plus grande : sinon l'enfant la perdrait dans l'herbe. */
const GRANDE_DEHORS = 1.4;
/** Le tapis, l'enclos et la photo de Rose, dans la maison. */
const TAPIS = { x: INTERIEUR.x + 0.72, z: INTERIEUR.z + 0.64 };
const ENCLOS = { x: INTERIEUR.x - 2.85, z: INTERIEUR.z + 1.98 };
export const PHOTO_ROSE = { x: INTERIEUR.x - INTERIEUR.largeur / 2 + 0.13, z: INTERIEUR.z + 0.2 };

// --- Les morceaux d'écran ----------------------------------------------------------------------
const jeton = (lettre: string, classe = ''): HTMLElement => creer('span', `jeton-rose ${classe}`, lettre);
function rangeeDeJetons(lettres: readonly string[]): HTMLElement {
  const d = creer('div', 'jetons-rose');
  for (const l of lettres) d.append(jeton(l));
  return d;
}
function listeDIndices(indices: readonly string[]): HTMLElement {
  const d = creer('div', 'indices-rose');
  if (indices.length) d.append(creer('p', 'indices-titre', T.indices));
  for (const i of indices) d.append(texteALire(i, 'indice-rose texte-a-lire', false));
  return d;
}
function photoDeRose(): HTMLElement {
  const i = creer('img', 'photo-rose');
  i.src = `${import.meta.env.BASE_URL}images/rose.webp`;
  i.alt = T.photo;
  return i;
}
function melanges<X>(liste: readonly X[]): X[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}

// --- Le message secret : un dessin pour chaque lettre ----------------------------------------------
const etoile = (branches: number, r = 0.45): string => Array.from({ length: branches * 2 }, (_, i) => ((a, k) => `${(32 + Math.sin(a) * 26 * k).toFixed(1)},${(32 - Math.cos(a) * 26 * k).toFixed(1)}`)((i * Math.PI) / branches, i % 2 ? r : 1)).join(' ');
const petales = (n: number): string => Array.from({ length: n }, (_, i) => `<ellipse cx="32" cy="15" rx="${n > 6 ? 6 : 9}" ry="12" transform="rotate(${(i * 360) / n} 32 32)"/>`).join('');
const LUNE = '<path d="M45 6a26 26 0 0 0 0 52a32 32 0 0 1 0-52z"/>';
const POISSON = '<path d="M6 32c10-15 28-17 38-3l13-11v28l-13-11c-10 14-28 12-38-3z"/><circle cx="18" cy="29" r="3" fill="#fff8ee"/>';
const retourne = (s: string): string => `<g transform="translate(64 0) scale(-1 1)">${s}</g>`;
/** Certains se ressemblent : il faut bien regarder. */
const DESSINS: Record<string, string> = {
  M: LUNE,
  A: retourne(LUNE),
  O: `<polygon points="${etoile(5)}"/>`,
  E: `<polygon points="${etoile(7, 0.62)}"/>`,
  U: POISSON,
  R: retourne(POISSON),
  L: `${petales(5)}<circle cx="32" cy="32" r="8" fill="#fff8ee"/>`,
  S: `${petales(8)}<circle cx="32" cy="32" r="8" fill="#fff8ee"/>`,
  I: `<circle cx="32" cy="32" r="13"/>${Array.from({ length: 8 }, (_, i) => `<rect x="30" y="4" width="4" height="11" rx="2" transform="rotate(${i * 45} 32 32)"/>`).join('')}`,
  N: '<path d="M32 5c20 14 20 36 2 52l-2 4-2-4C12 41 12 19 32 5z"/><path d="M32 20v36" stroke="#fff8ee" stroke-width="3" fill="none"/>',
};
const dessin = (lettre: string): string => `<svg viewBox="0 0 64 64" aria-hidden="true">${DESSINS[lettre] ?? ''}</svg>`;

/** Retrouver chaque lettre du message dans la clé. Vrai quand le mot est trouvé, faux si l'enfant sort. */
function messageSecret(f: HTMLElement): Promise<boolean> {
  const { mot, pieges, intro, consigne, rate, trouve } = texte.code;
  return new Promise((ok) => {
    const s = creer('section', 'exercice code-rose');
    const info = creer('div', 'code-info');
    const message = creer('div', 'code-message');
    const cases = [...mot].map((l) => {
      const c = creer('span', 'code-case');
      c.innerHTML = `${dessin(l)}<b></b>`;
      message.append(c);
      return c;
    });
    const cle = creer('div', 'code-cle');
    let i = 0;
    const suivre = (): void => cases.forEach((c, k) => c.classList.toggle('ici', k === i));
    const dire = (t: string): void => info.replaceChildren(texteALire(t));
    const sortir = bouton('bouton-secondaire', T.plusTard);
    sortir.addEventListener('click', () => {
      bruitage.touche();
      ok(i >= mot.length);
    });
    for (const l of [...new Set(mot + pieges)].sort()) {
      const b = bouton('code-touche', '');
      b.innerHTML = `${dessin(l)}<b>${l}</b>`;
      b.addEventListener('click', () => {
        if (i >= mot.length) return;
        if (l !== mot[i]) {
          bruitage.erreur();
          dire(rate);
          return;
        }
        bruitage.son('etoile', 0.5, 1 + i * 0.08);
        cases[i]!.querySelector('b')!.textContent = l;
        cases[i]!.classList.add('trouvee');
        i++;
        suivre();
        dire(consigne);
        if (i < mot.length) return;
        bruitage.reussite();
        confettis();
        dire(trouve);
        cle.remove();
        sortir.className = 'bouton-principal';
        sortir.textContent = T.oui;
      });
      cle.append(b);
    }
    dire(`${intro} ${consigne}`);
    suivre();
    s.append(creer('p', 'exercice-titre', T.messageSecret), info, message, cle, sortir);
    f.replaceChildren(s);
  });
}

/** Écrire le nom du trésor avec les jetons. Vrai quand le coffre s'ouvre, faux si l'enfant sort. */
let coffreRate = 0;
function motDuCoffre(f: HTMLElement, lettres: readonly string[], indices: readonly string[]): Promise<boolean> {
  const { mot } = texte;
  return new Promise((ok) => {
    const s = creer('section', 'exercice coffre-rose');
    const info = creer('div', 'code-info');
    const dire = (t: string): void => info.replaceChildren(texteALire(t));
    const cases = creer('div', 'coffre-cases');
    const reserve = creer('div', 'jetons-rose');
    const jetons = melanges(lettres).map((l, i) => ({ l, i }));
    /** Le jeton posé dans chaque case (son numéro). */
    let poses: Array<number | null> = [];
    let offertes = 0;
    const recommencer = (): void => {
      offertes = lettresOffertes(coffreRate, mot.length);
      poses = Array.from({ length: mot.length }, () => null);
      for (let k = 0; k < offertes; k++) poses[k] = jetons.find((x) => x.l === mot[k] && !poses.includes(x.i))?.i ?? null;
    };
    const dessiner = (): void => {
      cases.replaceChildren(
        ...poses.map((p, k) => {
          const b = bouton(`coffre-case${k < offertes ? ' offerte' : ''}`, '');
          if (p !== null) b.append(jeton(jetons[p]!.l));
          b.addEventListener('click', () => {
            if (p === null || k < offertes) return;
            bruitage.touche();
            poses[k] = null;
            dessiner();
          });
          return b;
        }),
      );
      reserve.replaceChildren(
        ...jetons.map((x) => {
          const b = bouton('jeton-bouton', '');
          b.append(jeton(x.l));
          b.disabled = poses.includes(x.i);
          b.addEventListener('click', () => {
            const libre = poses.indexOf(null);
            if (libre < 0) return;
            bruitage.son('boule', 0.4, 1.4) || bruitage.touche();
            poses[libre] = x.i;
            dessiner();
          });
          return b;
        }),
      );
      valider.disabled = poses.includes(null);
    };
    const valider = bouton('bouton-principal', T.valider);
    valider.addEventListener('click', () => {
      if (poses.map((p) => (p === null ? '' : jetons[p]!.l)).join('') === mot) {
        coffreRate = 0;
        ok(true);
        return;
      }
      coffreRate++;
      bruitage.erreur();
      cases.classList.remove('secouer');
      void cases.offsetWidth;
      cases.classList.add('secouer');
      recommencer();
      dire(offertes ? `${texte.coffre.rate} ${texte.coffre.aide}` : texte.coffre.rate);
      dessiner();
    });
    const sortir = bouton('bouton-secondaire', T.plusTard);
    sortir.addEventListener('click', () => {
      bruitage.touche();
      ok(false);
    });
    recommencer();
    dessiner();
    dire(texte.coffre.consigne);
    const actions = creer('div', 'exercice-actions');
    actions.append(valider, sortir);
    s.append(creer('p', 'exercice-titre', T.titre), info, cases, reserve, listeDIndices(indices), actions);
    f.replaceChildren(s);
  });
}

// --- L'installation ----------------------------------------------------------------------------------
export async function installerTortue(c: ContexteTortue): Promise<TortueVille> {
  const lire = (): EtatTortue => c.etat().tortue;
  const ecrire = (tortue: EtatTortue): void => {
    c.changer({ ...c.etat(), tortue });
    maj();
  };
  const affaires = await chargerAffaires(c.ombres);
  const petite = await creerTortue(longueurDe(lire().coeurs), c.ombres);
  const vieille = await creerTortue(1.5, c.ombres);
  vieille?.racine.traverse((o) => {
    // Une vieille carapace, un peu passée.
    if (o instanceof THREE.SkinnedMesh) {
      const m = (o.material as THREE.MeshStandardMaterial).clone();
      m.color.setHex(0xcfc3a2);
      o.material = m;
    }
  });
  const enclos = petite && new Enclos(affaires, petite, ENCLOS.x, ENCLOS.z);
  const poser = (nom: string, p: { x: number; z: number; cap?: number }, k = 1, y = c.sol(p.x, p.z)): THREE.Group => {
    const o = affaires.objet(nom);
    o.position.set(p.x, y, p.z);
    o.rotation.y = p.cap ?? 0;
    o.scale.setScalar(k);
    o.visible = false;
    c.ville.add(o);
    return o;
  };

  const lettreLa = (): boolean => !estAdoptee(lire()) && (lire().etape >= 0 || c.peutCommencer());
  // Dans la maison : un coin de papier dépasse du tapis ; plus tard, l'enclos.
  const papier = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf3e2b8, roughness: 0.95 }));
  papier.position.set(TAPIS.x, 0.032, TAPIS.z);
  papier.rotation.y = 0.5;
  papier.receiveShadow = true;
  c.ville.add(papier);
  if (enclos) c.ville.add(enclos.racine);
  const murs = [-0.95, 0, 0.95].map((x) => ({ x: ENCLOS.x + x, z: ENCLOS.z, r: 0.75 }));

  // Dans la ville : une boîte par énigme, le coffre et le tas de paille près du moulin.
  const boites = ETAPES.map((e) => {
    const p = c.places[e.lieu];
    return p ? poser('boite', p, 1.5) : null;
  });
  const { x: mx, z: mz, cap } = c.moulin;
  /** Un point devant le moulin : à tant de mètres devant, et à droite quand on le regarde. */
  const devantLeMoulin = (devant: number, droite: number): Lieu => ({ x: mx + Math.sin(cap) * devant + Math.cos(cap) * droite, z: mz + Math.cos(cap) * devant - Math.sin(cap) * droite, cap });
  const placeCoffre = devantLeMoulin(4.4, 1.35);
  const placePaille = devantLeMoulin(4.1, -1.6);
  const coffre = poser('coffre', placeCoffre, 1.25);
  const couvercle = affaires.objet('couvercle');
  coffre.add(couvercle);
  const charniere = couvercle.children[0]?.children[0] ?? null;
  const paille = poser('paille', placePaille, 1.25);
  paille.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    // Plus dorée : à l'ombre du moulin, sur la neige, elle virait au vert.
    const m = (o.material as THREE.MeshStandardMaterial).clone();
    m.color.setRGB(1.5, 1.22, 1.15);
    o.material = m;
  });
  if (vieille) {
    vieille.racine.position.set(placePaille.x, paille.position.y + 0.2, placePaille.z);
    vieille.racine.rotation.y = cap + 0.35;
    vieille.racine.visible = false;
    c.ville.add(vieille.racine);
  }
  const obstacleCoffre = { ...placeCoffre, r: 0.75 };
  const obstaclePaille = { ...placePaille, r: 1.15 };
  const obstacle = (o: { x: number; z: number; r: number }, la: boolean): void => {
    const i = c.obstacles.indexOf(o);
    if (la && i < 0) c.obstacles.push(o);
    else if (!la && i >= 0) c.obstacles.splice(i, 1);
  };

  let porte: string | null | undefined;
  let auMur: Cadre | null = null;
  let photoPosee = false;
  function accrocher(): void {
    if (!auMur) return;
    auMur.objet.visible = estAdoptee(lire());
    if (!auMur.objet.visible || photoPosee) return;
    photoPosee = true;
    void fetch(`${import.meta.env.BASE_URL}images/rose.webp`)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
      .then((i) => auMur?.montrer(i))
      .catch(() => (photoPosee = false));
  }
  /** Tout suit l'état. */
  function maj(): void {
    const e = lire();
    const adoptee = estAdoptee(e);
    accrocher();
    boites.forEach((b, i) => b && (b.visible = e.etape === i));
    coffre.visible = e.etape >= N;
    if (charniere) charniere.rotation.z = adoptee ? 1.9 : 0;
    paille.visible = e.etape >= N;
    if (vieille) {
      vieille.racine.visible = adoptee;
      vieille.enBoucle(c.hiver ? 'dormir' : 'attente', 1, 0);
    }
    obstacle(obstacleCoffre, e.etape >= N);
    obstacle(obstaclePaille, e.etape >= N);
    for (const m of murs) obstacle(m, adoptee);
    if (!enclos || !petite) return;
    enclos.racine.visible = adoptee;
    petite.racine.visible = adoptee;
    if (porte !== e.porte) {
      porte = e.porte;
      petite.porter(e.porte ? affaires.accessoire(e.porte) : null);
    }
  }
  /** Elle est dans son enclos, ou dehors avec l'enfant. */
  let dehors: boolean | null = null;
  function ranger(): void {
    if (!enclos || !petite || !estAdoptee(lire())) return;
    const avecMoi = lire().avecMoi;
    if (dehors === avecMoi) return;
    dehors = avecMoi;
    petite.longueur = longueurDe(lire().coeurs) * (avecMoi ? GRANDE_DEHORS : 1);
    if (avecMoi) {
      enclos.endormie = false;
      petite.arreter();
      petite.enBoucle('attente');
      const h = c.heros.position;
      c.ville.add(petite.racine);
      petite.racine.position.set(h.x - 0.8, c.sol(h.x, h.z), h.z + 0.6);
    } else enclos.accueillir(comblee(lire(), aujourdhui()));
  }

  async function ouvrir(faire: (f: HTMLElement) => Promise<void>): Promise<void> {
    c.occupe(true);
    const f = creer('div', 'exercice-fond rose-fond');
    document.body.append(f);
    await faire(f);
    f.remove();
    c.occupe(false);
    maj();
  }

  // --- Sous le tapis : la lettre, puis le carnet
  const enigme = (f: HTMLElement, t: string, i: number): Promise<number> => carte(f, T.enigme, t, [T.oui], [texteALire(ETAPES[i]!.enigme, 'exercice-texte texte-a-lire enigme-rose')]);
  async function sousLeTapis(f: HTMLElement): Promise<void> {
    const e = lire();
    if (e.etape < 0) {
      if ((await carte(f, T.tapis, T.decouverte, [T.ouvrir, T.plusTard])) !== 0) return;
      bruitage.son('page');
      ecrire(commencer(e));
      f.classList.add('papier-rose');
      await carte(f, T.titre, T.lettre, [T.bonjourRose]);
      f.classList.remove('papier-rose');
      bruitage.son('indice');
      await carte(f, T.titre, T.premierJeton, [T.oui], [rangeeDeJetons([texte.jetonDepart])]);
      await enigme(f, T.premiere, 0);
      return;
    }
    const { jetons, indices } = carnet(e, texte.jetonDepart, ETAPES);
    bruitage.son('page');
    if (e.etape < N) {
      await carte(f, T.carnet, ETAPES[e.etape]!.enigme, [T.oui], [rangeeDeJetons(jetons), listeDIndices(indices)]);
      return;
    }
    if ((await carte(f, T.carnet, texte.coffre.enigme, [T.oui, T.messageSecret], [rangeeDeJetons(jetons), listeDIndices(indices)])) === 1) await messageSecret(f);
  }

  // --- Une boîte bleue
  async function boite(f: HTMLElement, i: number): Promise<void> {
    const etape = ETAPES[i]!;
    const auPalais = etape.epreuve === 'palais';
    if (!peutChercher(lire(), aujourdhui())) return void (await carte(f, T.titre, T.demain, [T.oui]));
    const ferme = auPalais ? c.palaisFerme() : null;
    if (ferme) return void (await carte(f, T.titre, ferme, [T.oui]));
    const choix = await carte(f, T.titre, auPalais ? etape.trouvaille : `${etape.trouvaille} ${T.raconter}`, [auPalais ? T.traverser : T.essayer, T.plusTard]);
    if (choix !== 0) return;
    let ouverte: boolean;
    if (auPalais) {
      f.style.display = 'none';
      ouverte = await c.palais({ titre: T.jetonPalais, texte: T.jetonPalaisTexte });
      f.style.display = '';
    } else ouverte = await c.epreuve(f, etape.epreuve, etape.questions, T.titre, T.continuer);
    if (!ouverte) return void (await carte(f, T.titre, auPalais ? T.palaisPasFini : T.pasFini, [T.oui]));
    const apres = gagnerLeJeton(lire(), aujourdhui(), N);
    if (!apres) return;
    ecrire(apres);
    bruitage.son('indice');
    confettis();
    const gagne = creer('div', 'jeton-gagne');
    gagne.append(jeton(etape.jeton, 'grand'), texteALire(etape.indice, 'exercice-texte texte-a-lire indice-rose'));
    await carte(f, T.titre, auPalais ? T.gagnePalais : T.gagne, [T.oui], [gagne]);
    if (apres.etape < N) {
      await enigme(f, peutChercher(apres, aujourdhui()) ? T.suite : T.demainApres, apres.etape);
      return;
    }
    if (await messageSecret(f)) await carte(f, T.enigme, texte.coffre.enigme, [T.oui]);
  }

  // --- Le coffre et la rencontre
  async function auCoffre(f: HTMLElement): Promise<void> {
    const { jetons, indices } = carnet(lire(), texte.jetonDepart, ETAPES);
    if ((await carte(f, T.titre, texte.coffre.trouvaille, [T.regarder, T.plusTard], [rangeeDeJetons(jetons)])) !== 0) return;
    if (!(await motDuCoffre(f, jetons, indices))) return;
    await rencontre(f);
  }

  async function rencontre(f: HTMLElement): Promise<void> {
    if (!petite || !vieille || !enclos) return;
    f.classList.add('film-rose');
    f.replaceChildren();
    document.body.classList.add('au-manege');
    const enCours = new Set<(dt: number) => void>();
    const pendant = (duree: number, pas: (k: number) => void): Promise<void> =>
      new Promise((ok) => {
        let t = 0;
        const a = (dt: number): void => {
          t += dt;
          pas(Math.min(1, t / duree));
          if (t < duree) return;
          enCours.delete(a);
          ok();
        };
        enCours.add(a);
      });
    /** Un point près du moulin, à cette hauteur. */
    const ici = (devant: number, droite: number, y: number): THREE.Vector3 => ((p) => new THREE.Vector3(p.x, y, p.z))(devantLeMoulin(devant, droite));
    const plan = { oeil: ici(8.2, 1.9, 2.0), cible: ici(4.4, 1.3, 0.5) };
    const oeil = plan.oeil.clone();
    const cible = plan.cible.clone();
    /** coupe : la caméra y est tout de suite, comme au cinéma. */
    const cadrer = (o: THREE.Vector3, v: THREE.Vector3, coupe = false): void => {
      Object.assign(plan, { oeil: o, cible: v });
      if (!coupe) return;
      oeil.copy(o);
      cible.copy(v);
    };
    // L'enfant cacherait la vue : il revient à l'image quand la petite tortue marche vers lui.
    c.heros.visible = false;
    const haut = new THREE.Vector3();
    let pris = 0;
    c.filmer((dt, _t, camera) => {
      for (const a of [...enCours]) a(dt);
      petite.animer(dt);
      vieille.animer(dt);
      oeil.lerp(plan.oeil, Math.min(1, dt * 1.6));
      cible.lerp(plan.cible, Math.min(1, dt * 1.9));
      camera.fov = innerWidth > innerHeight ? 40 : 48;
      camera.updateProjectionMatrix();
      camera.position.copy(oeil);
      camera.lookAt(cible);
      // La scène reste au milieu de la place que laisse la légende, en bas.
      const legendeEnBas = f.classList.contains('film-rose') && f.querySelector('.exercice');
      const prise = legendeEnBas ? 1 - legendeEnBas.getBoundingClientRect().top / innerHeight : 0;
      pris += (prise * (innerWidth > innerHeight ? 0.8 : 0.3) - pris) * Math.min(1, dt * 3);
      camera.position.addScaledVector(haut.set(0, 1, 0).applyQuaternion(camera.quaternion), -pris * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * oeil.distanceTo(cible));
    });
    /** Une phrase en bas de l'image, et son bouton. */
    const legende = async (t: string, b: string, nom = ''): Promise<void> => {
      await carte(f, T.titre, '', [b], [texteALire(remplir(t, { tortue: nom }), undefined, true, true, aVoix(t))]);
      f.replaceChildren();
    };
    // 1. Le coffre s'ouvre.
    await pendant(0.7, () => {});
    bruitage.son('porte');
    await pendant(1.5, (k) => {
      if (charniere) charniere.rotation.z = 1.9 * (1 - (1 - k) ** 3);
    });
    bruitage.finDeManche();
    confettis(70);
    await pendant(0.6, () => {});
    f.classList.remove('film-rose');
    f.classList.add('papier-rose');
    await carte(f, T.photo, texte.coffre.ouvert, [T.regarder]);
    await carte(f, T.photo, texte.coffre.dernierMot, [T.continuer], [photoDeRose()]);
    f.replaceChildren();
    f.classList.remove('papier-rose');
    f.classList.add('film-rose');
    // 2. La vieille tortue, dans la paille ; elle ouvre un œil.
    const vp = vieille.racine;
    vp.visible = true;
    vieille.enBoucle('dormir', 1, 0);
    cadrer(ici(8.4, -1.2, 1.7), ici(4.1, -1.5, 0.45));
    await pendant(1.6, () => {});
    vieille.enBoucle('attente', 1, 0.8);
    await legende(texte.rencontre.vieille, T.continuer);
    // 3. Quelqu'un se cache derrière elle.
    const p = petite.racine;
    c.ville.add(p);
    p.visible = true;
    petite.porter(null);
    petite.longueur = longueurDe(0);
    const cachette = ici(4.5, -0.35, 0);
    p.position.set(cachette.x, c.sol(cachette.x, cachette.z), cachette.z);
    p.rotation.y = cap + 0.3;
    petite.enBoucle('rentree', 1, 0);
    cadrer(ici(6.9, -0.1, 0.8), ici(4.5, -0.5, 0.25));
    await pendant(1.4, () => {});
    await legende(texte.rencontre.petite, T.continuer);
    // 4. Elle vient.
    petite.enBoucle('attente', 1, 0.5);
    const enfant = ici(6.7, 0.75, 0);
    const la = ici(6.0, 0.25, 0);
    const versElle = Math.atan2(la.x - enfant.x, la.z - enfant.z);
    c.heros.position.set(enfant.x, c.sol(enfant.x, enfant.z), enfant.z);
    c.heros.rotation.y = versElle;
    c.heros.visible = true;
    cadrer(ici(8.9, -2.3, 1.15), ici(5.9, 0.35, 0.45), true);
    await pendant(0.8, () => {});
    await petite.aller(la.x, la.z, versElle + Math.PI, 0.9);
    cadrer(ici(8.8, -2.0, 1.05), ici(6.25, 0.35, 0.55));
    petite.geste('contente');
    bruitage.reussite();
    await legende(texte.rencontre.adopter, texte.rencontre.oui);
    petite.geste('contente');
    const nom = (await ecrirePrenom(texte.rencontre.nom)) ?? '';
    const apres = adopter(lire(), nom, aujourdhui(), N);
    if (apres) {
      porte = null;
      ecrire(apres);
    }
    petite.geste('contente');
    confettis(90);
    bruitage.son('applaudir', 0.5);
    await legende(texte.rencontre.suite, T.oui, nom);
    c.heros.visible = true;
    c.filmer(null);
    f.classList.remove('film-rose');
    document.body.classList.remove('au-manege');
    vieille.enBoucle(c.hiver ? 'dormir' : 'attente', 1, 1);
    c.apresUnChangement();
  }

  async function soins(): Promise<void> {
    if (!enclos) return;
    c.occupe(true);
    if (lire().avecMoi) {
      // On s'occupe d'elle chez elle ; elle repartira en promenade ensuite.
      dehors = false;
      petite!.longueur = longueurDe(lire().coeurs);
      enclos.accueillir(false);
    }
    c.heros.position.set(ENCLOS.x + 1.95, c.heros.position.y, ENCLOS.z - 0.1);
    c.heros.rotation.y = -Math.PI / 2;
    await ouvrirSoins(c, enclos);
    c.occupe(false);
    maj();
  }

  // --- Les boutons
  c.points.push(
    {
      get verbe() {
        return lire().etape < 0 ? T.regarder : T.lire;
      },
      get nom() {
        return lire().etape < 0 ? T.tapis : T.carnet;
      },
      x: TAPIS.x,
      z: TAPIS.z,
      rayon: 1.3,
      visible: () => c.dansLaMaison() && lettreLa(),
      action: () => void ouvrir(sousLeTapis),
    },
    { verbe: texte.soins.occuper, nom: '', x: ENCLOS.x + 1.95, z: ENCLOS.z - 0.1, rayon: 1.7, visible: () => c.dansLaMaison() && estAdoptee(lire()), action: () => void soins() },
    {
      verbe: T.regarder,
      nom: T.photo,
      x: PHOTO_ROSE.x + 0.75,
      z: PHOTO_ROSE.z,
      rayon: 1.1,
      visible: () => c.dansLaMaison() && estAdoptee(lire()),
      action: () =>
        void ouvrir(async (f) => {
          f.classList.add('papier-rose');
          await carte(f, T.photo, texte.coffre.dernierMot, [T.oui], [photoDeRose()]);
        }),
    },
    { verbe: T.regarder, nom: T.coffre, ...devantLeMoulin(5.6, 1.35), rayon: 2.4, visible: () => lire().etape === N, action: () => void ouvrir(auCoffre) },
    {
      verbe: c.hiver ? T.regarder : T.caresser,
      nom: T.vieilleTortue,
      ...devantLeMoulin(5.6, -1.5),
      rayon: 2.2,
      visible: () => estAdoptee(lire()),
      action: () => {
        if (c.hiver) return void ouvrir(async (f) => void (await carte(f, T.vieilleTortue, T.vieilleDort, [T.oui])));
        vieille?.geste('contente');
        bruitage.son('etoile', 0.4, 0.9);
      },
    },
  );
  ETAPES.forEach((e, i) => {
    const p = c.places[e.lieu];
    if (p) c.points.push({ verbe: T.regarder, nom: T.boite, x: p.x, z: p.z, rayon: 2.6, visible: () => lire().etape === i, action: () => void ouvrir((f) => boite(f, i)) });
  });

  maj();
  ranger();
  const nomme = (s: string): string => remplir(s, { tortue: lire().nom });
  return {
    animer(dt) {
      const e = lire();
      papier.visible = lettreLa();
      // Le pont est mesuré après l'installation : sa boîte monte alors sur les planches.
      const boiteEnVue = boites[e.etape];
      if (boiteEnVue) boiteEnVue.position.y = c.sol(boiteEnVue.position.x, boiteEnVue.position.z);
      if (!estAdoptee(e) || !petite || !enclos) return;
      // La première fois qu'elle entre dans la maison, elle découvre son enclos.
      if (c.dansLaMaison() && e.avecMoi && !e.soins.jour) {
        ecrire({ ...e, avecMoi: false, soins: { ...e.soins, jour: aujourdhui() } });
        c.annoncer(nomme(texte.rencontre.arrivee));
      }
      ranger();
      if (lire().avecMoi) {
        const h = c.heros;
        const a = h.rotation.y + 0.75;
        petite.suivre(h.position.x - Math.sin(a) * 1.25, h.position.z - Math.cos(a) * 1.25, dt);
        petite.racine.position.y = c.sol(petite.racine.position.x, petite.racine.position.z);
        petite.animer(dt);
      } else if (c.dansLaMaison()) enclos.animer(dt);
      if (vieille && !c.dansLaMaison() && Math.hypot(c.heros.position.x - mx, c.heros.position.z - mz) < 26) vieille.animer(dt);
    },
    quetes(pourLaCarte) {
      const e = lire();
      const q = (t: string, longue: boolean): QueteDeRose[] =>
        c.dansLaMaison() && !pourLaCarte
          ? [{ ...(estAdoptee(e) ? { x: ENCLOS.x, z: ENCLOS.z } : TAPIS), titre: T.titre, texte: t, longue, hauteur: 1.5 }]
          : [{ x: c.maison.x, z: c.maison.z, titre: T.titre, texte: t, longue, hauteur: 3.6 }];
      if (e.etape < 0) return lettreLa() ? q(T.quete, true) : [];
      if (!estAdoptee(e)) {
        // L'énigme se relit sur la carte ; le lieu, c'est à l'enfant de le trouver.
        if (!pourLaCarte || (e.etape < N && !peutChercher(e, aujourdhui()))) return [];
        return q(e.etape < N ? ETAPES[e.etape]!.enigme : texte.coffre.enigme, true);
      }
      if (!e.soins.jour) return q(T.carteRentrer, true);
      if (comblee(e, aujourdhui())) return [];
      return q(nomme(T.carteSoins), false).map((x) => ({ ...x, titre: e.nom }));
    },
    aller(etape, coeurs = 0) {
      const adoptee = etape > N;
      dehors = null;
      ecrire({ ...tortueNeuve(), etape, jour: '', ceJour: 0, nom: adoptee ? 'Pistache' : '', adoptee: adoptee ? aujourdhui() : '', coeurs, avecMoi: false, soins: { jour: adoptee ? aujourdhui() : '', faits: [], envie: false } });
      if (petite) petite.longueur = longueurDe(coeurs);
    },
    soins: () => void soins(),
    photoDeRose(cadre) {
      auMur = cadre;
      accrocher();
    },
  };
}
