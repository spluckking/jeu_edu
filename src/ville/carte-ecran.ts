// L'écran de la carte : on la glisse du doigt depuis n'importe où, on zoome à deux doigts (ou avec
// + et −, deux petits coups, la molette), et le nom des lieux est écrit dessus. Chaque quête a son
// repère sur la carte et sa ligne dans la liste : toucher l'un ou l'autre y emmène la carte et ouvre
// sa fiche. Les calculs sont dans vue-carte.ts, la photo de la ville dans carte.ts.

import T from '../../content/ville/carte.json';
import { bruitage } from '../son/bruitages.ts';
import { picto, type Picto } from '../ui/pictos.ts';
import { lieuProche, type LieuCarte, type Plan } from './carte.ts';
import { bouton, creer, teteDeMenu, texteALire } from './interface.ts';
import { borner, centrer, entreDeux, etiquettesVisibles, glisser, grouper, zoomEntier, zoomer, type Point, type Taille, type Vue, type Zoom } from './vue-carte.ts';

/** Une quête sur la carte : longue (la semaine, le chantier) ou du jour. */
export interface QueteCarte {
  x: number;
  z: number;
  titre: string;
  texte: string;
  longue: boolean;
  /** Ce qu'on y fait, en un dessin : sur son repère et dans la liste. */
  picto: Picto;
  /** À quelle hauteur poser son petit « ! » dans la ville (au-dessus d'une tête, d'un toit…). */
  hauteur: number;
}

/** Pixels d'écran par mètre : à l'ouverture (le quartier autour de l'enfant), et au plus près. */
const PRES = 7;
const TRES_PRES = 13;
/** En dessous de ce déplacement (en pixels), le doigt touche ; au-delà, il glisse. */
const SEUIL = 8;
/** Deux repères plus proches que ça (en pixels) se cacheraient : on les réunit. */
const ECART = 46;

/** Le repère rond d'une quête du jour, carré d'une quête longue, avec son dessin. */
export function signeDeQuete(q: { longue: boolean; picto: Picto }, classe = ''): HTMLElement {
  const s = creer('span', `signe-quete ${q.longue ? 'longue' : 'du-jour'} ${classe}`);
  s.append(picto(q.picto));
  return s;
}

/** Les gestes sur la carte, traduits en vues. */
function ecouterLesGestes(
  fenetre: HTMLElement,
  g: {
    vue(): Vue;
    zoom(): Zoom;
    poser(v: Vue): void;
    /** Le doigt se pose : la carte lancée s'arrête. */
    arreter(): void;
    /** Le doigt s'en va, à cette vitesse (pixels par milliseconde). */
    lancer(vitesse: Point): void;
    rapprocher(doigt: Point): void;
    toucher(doigt: Point): void;
  },
): void {
  const doigts = new Map<number, Point>();
  let glisse = false;
  let depart: Point = { x: 0, y: 0 };
  let traces: Array<Point & { t: number }> = [];
  let coup = { t: -1e9, x: 0, y: 0 };
  const ou = (e: MouseEvent): Point => {
    const r = fenetre.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  /** Les boutons et la fiche, posés sur la carte, gardent leurs propres gestes. */
  const surUneCommande = (e: Event): boolean => (e.target as Element).closest('.carte-fiche, .carte-outils') !== null;
  const saisir = (): void => {
    glisse = true;
    for (const id of doigts.keys()) fenetre.setPointerCapture(id);
    fenetre.classList.add('glisse');
  };

  fenetre.addEventListener('pointerdown', (e) => {
    if (!doigts.size) glisse = false;
    if (surUneCommande(e) || e.button > 0 || doigts.size >= 2) return;
    g.arreter();
    const p = ou(e);
    if (!doigts.size) depart = p;
    doigts.set(e.pointerId, p);
    traces = [];
    if (doigts.size === 2) saisir();
  });
  fenetre.addEventListener('pointermove', (e) => {
    const avant = doigts.get(e.pointerId);
    if (!avant) return;
    const p = ou(e);
    if (!glisse) {
      if (Math.hypot(p.x - depart.x, p.y - depart.y) < SEUIL) return;
      saisir();
    }
    const v = g.vue();
    const autre = [...doigts].find(([id]) => id !== e.pointerId)?.[1];
    doigts.set(e.pointerId, p);
    if (autre) {
      const milieu = (q: Point): Point => ({ x: (q.x + autre.x) / 2, y: (q.y + autre.y) / 2 });
      const ecart = (q: Point): number => Math.max(20, Math.hypot(q.x - autre.x, q.y - autre.y));
      const [m, n] = [milieu(avant), milieu(p)];
      const z = zoomer(v, ecart(p) / ecart(avant), m, g.zoom());
      g.poser({ k: z.k, x: z.x + n.x - m.x, y: z.y + n.y - m.y });
      return;
    }
    traces = [...traces.filter((t) => e.timeStamp - t.t < 90), { t: e.timeStamp, ...p }];
    g.poser({ k: v.k, x: v.x + p.x - avant.x, y: v.y + p.y - avant.y });
  });
  const lacher = (e: PointerEvent): void => {
    if (!doigts.delete(e.pointerId)) return;
    if (doigts.size) {
      // Un doigt reste : il continue de glisser, sans élan pris pendant le zoom.
      traces = [];
      return;
    }
    fenetre.classList.remove('glisse');
    const [a, b] = [traces[0], traces.at(-1)];
    if (e.type !== 'pointerup' || !glisse || !a || !b || b.t - a.t < 20 || e.timeStamp - b.t > 60) return;
    g.lancer({ x: (b.x - a.x) / (b.t - a.t), y: (b.y - a.y) / (b.t - a.t) });
  };
  fenetre.addEventListener('pointerup', lacher);
  fenetre.addEventListener('pointercancel', lacher);
  // La carte a glissé : ce n'était pas un toucher, même parti d'un repère. (detail 0 : le clavier.)
  fenetre.addEventListener(
    'click',
    (e) => {
      if (!glisse || e.detail === 0) return;
      e.stopPropagation();
      e.preventDefault();
    },
    true,
  );
  fenetre.addEventListener('click', (e) => {
    if (surUneCommande(e) || (e.target as Element).closest('.carte-quete')) return;
    const p = ou(e);
    if (e.timeStamp - coup.t < 320 && Math.hypot(p.x - coup.x, p.y - coup.y) < 40) {
      coup.t = -1e9;
      g.rapprocher(p);
      return;
    }
    coup = { t: e.timeStamp, ...p };
    g.toucher(p);
  });
  fenetre.addEventListener(
    'wheel',
    (e) => {
      if (surUneCommande(e)) return;
      e.preventDefault();
      g.arreter();
      g.poser(zoomer(g.vue(), Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.002), ou(e), g.zoom()));
    },
    { passive: false },
  );
}

/** quetes : tout ce que l'enfant peut faire maintenant.
 *  ici.portrait : le personnage en miniature (image), posé à sa place.
 *  deLoin : ouvrir sur toute la ville, la première quête déjà ouverte (depuis la Gazette).
 *  viser : partir de l'enfant et aller à cette quête (depuis « Séance du jour »). */
export function ouvrirCarte(
  plan: Plan,
  lieux: readonly LieuCarte[],
  ici: { x: number; z: number; portrait: string | null },
  quetes: readonly QueteCarte[] = [],
  options: { deLoin?: boolean; viser?: QueteCarte } = {},
): Promise<void> {
  return new Promise((fini) => {
    const sansMouvement = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const image: Taille = { l: plan.toile.width, h: plan.toile.height };
    const surImage = (p: { x: number; z: number }): Point => plan.versCarte(p.x, p.z);
    const placeMoi = surImage(ici);
    const placesQuetes = quetes.map(surImage);
    const placesLieux = lieux.map(surImage);

    // --- Ce qu'on voit ------------------------------------------------------------------------
    const fond = creer('div', 'carte-fond');
    const boite = creer('div', `carte-boite${quetes.length ? '' : ' sans-quete'}`);
    const fenetre = creer('div', 'carte-vue');
    fenetre.style.backgroundColor = plan.bord;
    // La photo change de taille avec le zoom ; les repères et les noms, dans leur propre calque, non.
    const photo = creer('div', 'carte-photo');
    plan.contours.className = 'carte-contours';
    for (const t of [plan.toile, plan.contours]) Object.assign(t.style, { width: `${image.l}px`, height: `${image.h}px` });
    photo.append(plan.toile, plan.contours);
    const calque = creer('div', 'carte-calque');

    const moi = creer('span', `carte-moi${ici.portrait ? ' portrait' : ''}`);
    if (ici.portrait) moi.append(Object.assign(creer('img'), { src: ici.portrait, alt: '', draggable: false }));
    const nomMoi = creer('span', 'carte-nom moi', T.ici);
    const noms = lieux.map((l) => creer('span', 'carte-nom', l.nom));
    const reperes = quetes.map((q) => {
      const b = bouton(`carte-quete ${q.longue ? 'longue' : 'du-jour'}`, '');
      b.append(signeDeQuete(q, 'carte-epingle'), creer('span', 'carte-compte'));
      return b;
    });
    calque.append(...noms, nomMoi, moi, ...reperes);

    const fiche = creer('div', 'carte-fiche');
    fiche.hidden = true;

    const outil = (classe: string, dessin: Picto, texte: string, nom: string, action: () => void): HTMLButtonElement => {
      const b = bouton(classe, '');
      b.append(picto(dessin));
      if (texte) b.append(creer('span', '', texte));
      else b.setAttribute('aria-label', nom);
      b.addEventListener('click', () => {
        bruitage.touche();
        action();
      });
      return b;
    };
    const milieu = (): Point => ({ x: libre().l / 2, y: libre().h / 2 });
    const plus = outil('carte-zoom', 'plus', '', T.plus, () => aller(zoomer(v, 1.7, milieu(), zoom), 240));
    const moins = outil('carte-zoom', 'moins', '', T.moins, () => aller(zoomer(v, 1 / 1.7, milieu(), zoom), 240));
    const zooms = creer('div', 'carte-outils carte-zooms');
    zooms.append(plus, moins);
    const reperer = creer('div', 'carte-reperer');
    reperer.append(
      outil('carte-pastille', 'moi', T.dePres, '', () => {
        fermerLaFiche(false);
        aller(centrer(placeMoi, PRES / plan.ppm, taille));
      }),
      outil('carte-pastille', 'plan', T.deLoin, '', () => {
        fermerLaFiche(false);
        aller(centrer({ x: image.l / 2, y: image.h / 2 }, zoom.min, taille));
      }),
    );
    fenetre.append(photo, calque, zooms, fiche);

    // --- La liste de ce qu'il y a à faire -------------------------------------------------------
    const panneau = creer('section', 'carte-panneau');
    const lignes = quetes.map((q, i) => {
      const b = bouton('carte-ligne', '');
      b.append(signeDeQuete(q), creer('span', 'carte-ligne-titre', q.titre));
      b.addEventListener('click', () => {
        bruitage.touche();
        ouvrirLaQuete(i);
      });
      return b;
    });
    panneau.append(texteALire(T.aide, 'carte-aide texte-a-lire', false));
    for (const [longue, nom] of [[true, T.longues], [false, T.duJourPluriel]] as const) {
      const siennes = lignes.filter((_, i) => quetes[i]!.longue === longue);
      if (!siennes.length) continue;
      const titre = creer('p', `carte-sorte${longue ? ' longue' : ''}`, nom);
      titre.append(creer('span', 'carte-sorte-compte', String(siennes.length)));
      const grille = creer('div', 'carte-lignes');
      grille.append(...siennes);
      panneau.append(titre, grille);
    }

    // --- La vue -------------------------------------------------------------------------------
    let taille: Taille = { l: 1, h: 1 };
    const zoom: Zoom = { min: 0.01, max: TRES_PRES / plan.ppm };
    let v: Vue = { k: 1, x: 0, y: 0 };
    let kDessine = NaN;
    /** Le dessin déjà demandé pour la prochaine image, s'il y en a un. */
    let dessinPrevu = 0;
    let animation = 0;
    let choisie = -1;
    let lieuChoisi = -1;
    /** Ce que la fiche cache, en bas de la carte. */
    let cache = 0;
    let groupes: number[][] = [];
    /** La partie de la carte que la fiche ne cache pas. */
    const libre = (): Taille => ({ l: taille.l, h: Math.max(80, taille.h - cache) });

    /** Les repères et les noms, à refaire quand le zoom ou le choix change. */
    const poserLesReperes = (): void => {
      const { k } = v;
      const deplacer = (e: HTMLElement, p: Point): void => {
        e.style.transform = `translate(${p.x * k}px, ${p.y * k}px)`;
      };
      // La quête choisie passe devant : son dessin reste visible quand elle est dans un groupe.
      const ordre = quetes.map((_, i) => i).sort((a, b) => Number(b === choisie) - Number(a === choisie));
      groupes = grouper(ordre.map((i) => ({ x: placesQuetes[i]!.x * k, y: placesQuetes[i]!.y * k })), ECART).map((g) => g.map((j) => ordre[j]!));
      reperes.forEach((r, i) => {
        const g = groupes.find(([premier]) => premier === i);
        r.hidden = !g;
        if (!g) return;
        deplacer(r, placesQuetes[i]!);
        r.classList.toggle('choisie', i === choisie);
        r.querySelector('.carte-compte')!.textContent = g.length > 1 ? String(g.length) : '';
        r.setAttribute('aria-label', g.map((j) => quetes[j]!.titre).join(', '));
      });
      deplacer(moi, placeMoi);
      const obstacles = [
        ...groupes.map(([i]) => ({ x: placesQuetes[i!]!.x * k, y: placesQuetes[i!]!.y * k - 32, l: 46, h: 62 })),
        { x: placeMoi.x * k, y: placeMoi.y * k - 26, l: 44, h: 58 },
      ];
      // Les noms, du plus utile au moins utile : celui qu'on a touché, « Tu es ici », les lieux où il
      // y a une quête, puis les autres.
      const aUneQuete = (i: number): boolean => quetes.some((q) => Math.hypot(q.x - lieux[i]!.x, q.z - lieux[i]!.z) < 8);
      const rang = lieux.map((_, i) => i).sort((a, b) => Number(b === lieuChoisi) - Number(a === lieuChoisi) || Number(aUneQuete(b)) - Number(aUneQuete(a)));
      const tous = [{ e: nomMoi, p: placeMoi, i: -2 }, ...rang.map((i) => ({ e: noms[i]!, p: placesLieux[i]!, i }))];
      if (lieuChoisi >= 0) tous.splice(0, 2, tous[1]!, tous[0]!);
      const vus = etiquettesVisibles(tous.map(({ e, p }) => ({ x: p.x * k, y: p.y * k + 8 + e.offsetHeight / 2, l: e.offsetWidth, h: e.offsetHeight })), obstacles);
      tous.forEach(({ e, p, i }, j) => {
        deplacer(e, p);
        e.classList.toggle('choisi', i === lieuChoisi);
        e.classList.toggle('cache', !vus[j] && i !== lieuChoisi);
      });
      plus.disabled = k >= zoom.max * 0.999;
      moins.disabled = k <= zoom.min * 1.001;
    };
    const dessiner = (): void => {
      dessinPrevu = 0;
      photo.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
      calque.style.transform = `translate(${v.x}px, ${v.y}px)`;
      if (v.k === kDessine) return;
      kDessine = v.k;
      poserLesReperes();
    };
    const poser = (n: Vue): void => {
      v = borner(n, image, libre(), zoom);
      dessinPrevu ||= requestAnimationFrame(dessiner);
    };
    const arreter = (): void => {
      cancelAnimationFrame(animation);
      animation = 0;
    };
    /** Emmène la carte à cette vue, en douceur. */
    function aller(but: Vue, duree = 520): void {
      arreter();
      const b = borner(but, image, libre(), zoom);
      if (sansMouvement) {
        poser(b);
        return;
      }
      const a = v;
      const t0 = performance.now();
      const pas = (t: number): void => {
        const p = Math.max(0, Math.min(1, (t - t0) / duree));
        v = p < 1 ? entreDeux(a, b, 1 - (1 - p) ** 3, taille) : b;
        dessiner();
        animation = p < 1 ? requestAnimationFrame(pas) : 0;
      };
      animation = requestAnimationFrame(pas);
    }
    /** Le choix a changé : les repères se redessinent même si le zoom n'a pas bougé. */
    const refaire = (): void => {
      kDessine = NaN;
      dessinPrevu ||= requestAnimationFrame(dessiner);
      lignes.forEach((l, i) => {
        l.classList.toggle('choisie', i === choisie);
        if (i === choisie) l.setAttribute('aria-current', 'true');
        else l.removeAttribute('aria-current');
      });
    };

    // --- La fiche -----------------------------------------------------------------------------
    function fermerLaFiche(revenir = true): void {
      fiche.hidden = true;
      cache = 0;
      choisie = -1;
      refaire();
      if (revenir) aller(v, 240);
    }
    const remplirLaFiche = (contenu: HTMLElement[], longue: boolean): void => {
      const x = bouton('carte-fiche-fermer', '');
      x.append(picto('fermer'));
      x.setAttribute('aria-label', T.fermerFiche);
      x.addEventListener('click', () => {
        bruitage.touche();
        fermerLaFiche();
      });
      fiche.classList.toggle('longue', longue);
      fiche.replaceChildren(x, ...contenu);
      fiche.hidden = false;
      fiche.scrollTop = 0;
      cache = fiche.offsetHeight + 16;
      lieuChoisi = -1;
    };
    /** Ouvre la fiche d'une quête, et y emmène la carte. */
    function ouvrirLaQuete(i: number, k = Math.max(v.k, PRES / plan.ppm), duree?: number): void {
      const q = quetes[i];
      if (!q) return;
      choisie = i;
      remplirLaFiche([creer('p', 'carte-fiche-sorte', q.longue ? T.longue : T.duJour), creer('p', 'carte-fiche-titre', q.titre), texteALire(q.texte, 'carte-fiche-texte texte-a-lire', false)], q.longue);
      refaire();
      lignes[i]!.scrollIntoView({ block: 'nearest', behavior: sansMouvement ? 'auto' : 'smooth' });
      const p = placesQuetes[i]!;
      aller(centrer({ x: p.x, y: p.y - 26 / k }, k, libre()), duree);
    }
    /** Plusieurs quêtes au même endroit : leurs noms, à choisir. */
    const ouvrirLeGroupe = (g: readonly number[]): void => {
      const premiere = quetes[g[0]!]!;
      choisie = -1;
      const choix = creer('div', 'carte-lignes');
      for (const i of g) {
        const b = bouton('carte-ligne', '');
        b.append(signeDeQuete(quetes[i]!), creer('span', 'carte-ligne-titre', quetes[i]!.titre));
        b.addEventListener('click', () => {
          bruitage.touche();
          ouvrirLaQuete(i);
        });
        choix.append(b);
      }
      const lieu = lieuProche(lieux, premiere.x, premiere.z, 30);
      remplirLaFiche([...(lieu ? [creer('p', 'carte-fiche-titre', lieu.nom)] : []), choix], false);
      refaire();
      aller(centrer(placesQuetes[g[0]!]!, v.k, libre()));
    };
    reperes.forEach((r, i) =>
      r.addEventListener('click', () => {
        bruitage.touche();
        const g = groupes.find(([premier]) => premier === i) ?? [i];
        if (g.length > 1) ouvrirLeGroupe(g);
        else ouvrirLaQuete(i);
      }),
    );

    // --- Les gestes ---------------------------------------------------------------------------
    ecouterLesGestes(fenetre, {
      vue: () => v,
      zoom: () => zoom,
      poser,
      arreter,
      lancer(vitesse) {
        if (sansMouvement || Math.hypot(vitesse.x, vitesse.y) < 0.15) return;
        let avant = performance.now();
        const pas = (t: number): void => {
          const g = glisser(v, vitesse, Math.max(0, Math.min(40, t - avant)));
          avant = t;
          vitesse = g.vitesse;
          v = borner(g.vue, image, libre(), zoom);
          dessiner();
          animation = Math.hypot(vitesse.x, vitesse.y) > 0.02 ? requestAnimationFrame(pas) : 0;
        };
        animation = requestAnimationFrame(pas);
      },
      rapprocher(doigt) {
        aller(zoomer(v, 1.9, doigt, zoom), 260);
      },
      toucher(doigt) {
        const m = plan.versMonde((doigt.x - v.x) / v.k, (doigt.y - v.y) / v.k);
        const l = lieuProche(lieux, m.x, m.z, Math.max(9, 34 / (v.k * plan.ppm)));
        const i = l ? lieux.indexOf(l) : -1;
        if (i === lieuChoisi) return;
        if (i >= 0) bruitage.touche();
        lieuChoisi = i;
        refaire();
      },
    });

    // --- L'ouverture --------------------------------------------------------------------------
    const mesurer = (): void => {
      taille = { l: fenetre.offsetWidth, h: fenetre.offsetHeight };
      zoom.min = zoomEntier(image, taille);
      zoom.max = Math.max(zoom.min, TRES_PRES / plan.ppm);
      if (!fiche.hidden) cache = fiche.offsetHeight + 16;
    };
    // La tablette tourne : on garde le même endroit au milieu (ou toute la ville).
    const taillesSuivies = new ResizeObserver(() => {
      if (fenetre.offsetWidth === taille.l && fenetre.offsetHeight === taille.h) return;
      const entiere = v.k <= zoom.min * 1.001;
      const c = { x: (taille.l / 2 - v.x) / v.k, y: (taille.h / 2 - v.y) / v.k };
      mesurer();
      arreter();
      poser(centrer(c, entiere ? zoom.min : v.k, taille));
    });
    const tete = teteDeMenu(T.titre, () => {
      arreter();
      cancelAnimationFrame(dessinPrevu);
      taillesSuivies.disconnect();
      fond.remove();
      fini();
    });
    // Dans le bandeau du titre : posés sur la carte, ces deux boutons cachaient des quêtes.
    tete.querySelector('.exercice-titre')!.after(reperer);
    boite.append(tete, ...(quetes.length ? [panneau] : []), fenetre);
    fond.append(boite);
    document.body.append(fond);
    mesurer();
    v = borner(options.deLoin ? { k: zoom.min, x: 0, y: 0 } : centrer(placeMoi, PRES / plan.ppm, taille), image, taille, zoom);
    dessiner();
    taillesSuivies.observe(fenetre);
    const { viser } = options;
    if (viser) ouvrirLaQuete(quetes.findIndex((q) => q.titre === viser.titre && q.x === viser.x && q.z === viser.z), undefined, 900);
    else if (options.deLoin) ouvrirLaQuete(0, zoom.min);
  });
}
