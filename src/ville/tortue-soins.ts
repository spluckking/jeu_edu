// S'occuper de la petite tortue, dans son enclos : la nourrir (son envie du jour est une devinette),
// lui donner le bain, brosser sa carapace, jouer à la balle. L'écran, c'est l'enclos vu de près ; la
// carte du haut dit une seule chose à la fois, et l'enfant fait tout avec son doigt. Les règles (cœurs,
// taille, accessoires) sont dans tortue.ts, les textes dans content/ville/tortue.json.

import * as THREE from 'three';
import texte from '../../content/ville/tortue.json';
import { Eclats } from '../detente/scene-manege.ts';
import { aujourdhui } from '../dictee/leitner.ts';
import { ecartEnJours } from '../memoire/jours.ts';
import { bruitage } from '../son/bruitages.ts';
import { confettis } from '../ui/confettis.ts';
import type { EtatVille } from './etat.ts';
import { bouton, creer, icone, remplir, texteALire } from './interface.ts';
import { MUSEAU, Tortue3D, type Affaires } from './tortue-3d.ts';
import { accessoireAChoisir, aVoix, comblee, comblerLEnvie, donnerAccessoire, envieDuJour, longueurDe, prochainSeuil, soigner, SOINS, soinsDuJour, tailleDe, type EtatTortue, type Soin } from './tortue.ts';

const S = texte.soins;

// --- L'enclos -------------------------------------------------------------------------------------

/** Où sont les choses, depuis le milieu de l'enclos (z vers la caméra). */
const CABANE = { x: -0.86, z: -0.44 };
const BASSINE = { x: 0.6, z: -0.38 };
const GAMELLE = { x: 0.42, z: 0.42 };
/** Là où la tortue peut aller. */
const LIBRE = { x: 1.22, zMin: 0.16, zMax: 0.68 };
const SOL = 0.075;

export class Enclos {
  readonly racine = new THREE.Group();
  readonly gamelle: THREE.Group;
  readonly ballon: THREE.Group;
  readonly brosse: THREE.Group;
  readonly pissenlit: THREE.Group;
  /** Quand elle ira se promener d'elle-même. */
  private prochain = 3;
  /** Un soin est en cours : elle ne se promène pas. */
  occupee = false;
  endormie = false;

  constructor(
    readonly affaires: Affaires,
    readonly tortue: Tortue3D,
    readonly x: number,
    readonly z: number,
  ) {
    const poser = (nom: string, px: number, pz: number, py = SOL, k = 1): THREE.Group => {
      const o = affaires.objet(nom);
      o.position.set(px, py, pz);
      o.scale.setScalar(k);
      this.racine.add(o);
      return o;
    };
    poser('enclos', 0, 0, 0);
    poser('cabane', CABANE.x, CABANE.z, SOL - 0.02, 0.88);
    poser('bassine', BASSINE.x, BASSINE.z, SOL, 0.85);
    poser('eau', BASSINE.x, BASSINE.z, SOL, 0.85);
    this.gamelle = poser('gamelle', GAMELLE.x, GAMELLE.z);
    this.ballon = poser('ballon', 0.9, 0.5);
    this.brosse = poser('brosse', 0, 0);
    this.pissenlit = poser('pissenlit', GAMELLE.x, GAMELLE.z);
    for (const o of [this.gamelle, this.ballon, this.brosse, this.pissenlit]) o.visible = false;
    this.racine.position.set(x, 0.02, z);
  }

  /** La tortue est ici (elle n'est pas en promenade avec l'enfant). */
  accueillir(dort: boolean): void {
    this.racine.add(this.tortue.racine);
    this.tortue.arreter();
    this.endormie = dort;
    this.tortue.enBoucle(dort ? 'dormir' : 'attente', 1, 0);
    this.tortue.racine.position.set(dort ? CABANE.x : -0.1, SOL + (dort ? 0.03 : 0), dort ? CABANE.z + 0.06 : 0.42);
    this.tortue.racine.rotation.y = dort ? 0 : 0.5;
  }

  /** Un point de l'enclos où elle peut aller. */
  borner(x: number, z: number, marge = 0): { x: number; z: number } {
    return { x: Math.max(-LIBRE.x + marge, Math.min(LIBRE.x - marge, x)), z: Math.max(LIBRE.zMin, Math.min(LIBRE.zMax, z)) };
  }

  animer(dt: number): void {
    this.tortue.animer(dt);
    if (this.occupee || this.endormie || this.tortue.enMarche) return;
    this.prochain -= dt;
    if (this.prochain > 0) return;
    this.prochain = 4 + Math.random() * 6;
    const m = this.tortue.longueur * 0.6;
    const b = this.borner((Math.random() * 2 - 1) * LIBRE.x, LIBRE.zMin + Math.random() * (LIBRE.zMax - LIBRE.zMin), m);
    void this.tortue.aller(b.x, b.z, (Math.random() - 0.5) * 1.6, 0.8);
  }
}

// --- L'écran --------------------------------------------------------------------------------------

export interface ContexteSoins {
  etat(): EtatVille;
  changer(e: EtatVille): void;
  apresUnChangement(): void;
  /** La caméra regarde l'enclos : à chaque image, à la place de la ville ; null : la ville revient. */
  filmer(image: ((dt: number, t: number, camera: THREE.PerspectiveCamera) => void) | null): void;
  ombres(o: THREE.Object3D): void;
  /** Le nom d'un aliment (« une carotte »). */
  nomAliment(id: string): string;
}

const ICONES: Record<Soin, string> = { manger: 'soin-manger', bain: 'soin-bain', brosse: 'soin-brosse', jeu: 'soin-jeu' };
const COEUR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.5 2.5 12 2.5 8.3A5.2 5.2 0 0 1 12 5.6a5.2 5.2 0 0 1 9.5 2.7C21.5 12 19 15.5 12 21z"/></svg>';

/** S'occuper d'elle ; se résout quand l'enfant dit au revoir. */
export async function ouvrirSoins(c: ContexteSoins, enclos: Enclos): Promise<void> {
  const { tortue } = enclos;
  const jour = aujourdhui();
  const lire = (): EtatTortue => c.etat().tortue;
  const ecrire = (t: EtatTortue): void => {
    c.changer({ ...c.etat(), tortue: t });
    c.apresUnChangement();
  };
  const phrase = (s: string, plus: Record<string, string | number> = {}): string => remplir(s, { tortue: lire().nom, ...plus });

  // --- La carte du haut et les boutons du bas
  const fond = creer('div', 'tortue-fond');
  const haut = creer('section', 'tortue-carte');
  const tete = creer('div', 'tortue-tete');
  const nom = creer('p', 'tortue-nom');
  const compte = creer('p', 'tortue-coeurs');
  const jauge = creer('div', 'tortue-jauge');
  const niveau = creer('span');
  jauge.append(niveau);
  tete.append(nom, compte, jauge);
  const mots = creer('div', 'tortue-mots');
  haut.append(tete, mots);
  const bas = creer('div', 'tortue-boutons');
  fond.append(haut, bas);
  document.body.append(fond);
  document.body.classList.add('au-manege');

  const aLire = (t: string): HTMLElement => texteALire(phrase(t), undefined, true, true, aVoix(t));
  const dire = (t: string): void => mots.replaceChildren(aLire(t));
  const boutons = new Map<Soin, HTMLButtonElement>();
  const boutonRond = (id: string, libelle: string): HTMLButtonElement => {
    const b = bouton('tortue-bouton', '');
    b.append(icone(id, ''), creer('span', '', libelle));
    return b;
  };
  for (const s of SOINS) {
    const b = boutonRond(ICONES[s], S[s]);
    boutons.set(s, b);
    b.addEventListener('click', () => {
      if (occupe) return;
      bruitage.touche();
      void faire(s);
    });
  }
  const habiller = bouton('tortue-bouton', '');
  const emmener = bouton('bouton-secondaire tortue-petit', '');
  const partir = bouton('bouton-principal tortue-petit', S.partir);
  const cote = creer('div', 'tortue-cote');
  cote.append(emmener, partir);
  bas.append(...boutons.values(), habiller, cote);

  /** Les chiffres et les boutons suivent l'état. */
  const majBoutons = (): void => {
    const t = lire();
    const faits = soinsDuJour(t, jour).faits;
    nom.textContent = t.nom;
    compte.innerHTML = `${COEUR}<span>${t.coeurs}</span>`;
    const but = prochainSeuil(t, texte.coeurs);
    const avant = texte.coeurs[t.accessoires.length - 1] ?? 0;
    jauge.hidden = but === null;
    jauge.title = but === null ? phrase(S.tousLesAccessoires, { n: t.coeurs }) : phrase(S.prochain, { n: t.coeurs, but });
    if (but !== null) niveau.style.width = `${Math.min(100, Math.round(((t.coeurs - avant) / Math.max(1, but - avant)) * 100))}%`;
    for (const [s, b] of boutons) {
      b.classList.toggle('fait', faits.includes(s));
      b.disabled = occupe;
    }
    habiller.replaceChildren(icone(`tortue-${t.porte ?? t.accessoires[0] ?? 'noeud'}`, ''), creer('span', '', S.habiller));
    habiller.hidden = t.accessoires.length === 0;
    habiller.disabled = emmener.disabled = partir.disabled = occupe;
    emmener.textContent = t.avecMoi ? S.resteIci : S.avecMoi;
  };

  // --- La caméra, les petites animations et le doigt
  let occupe = false;
  let ouvert = true;
  const eclats = new Eclats(70, new THREE.SphereGeometry(0.5, 8, 6));
  enclos.racine.add(eclats.racine);
  const vise = { x: 0, z: 0.3, largeur: 2.6 };
  const vu = { x: 0, z: 0.1, largeur: 3.4 };
  let laCamera: THREE.PerspectiveCamera | null = null;
  /** La part de l'écran prise par la carte du haut et par les boutons du bas. */
  let [hautPris, basPris, images] = [0.2, 0.2, 0];
  const enCours = new Set<(dt: number) => void>();
  /** Fait bouger quelque chose pendant ce temps (k : de 0 à 1). */
  const pendant = (duree: number, f: (k: number) => void): Promise<void> =>
    new Promise((ok) => {
      let t = 0;
      const pas = (dt: number): void => {
        t += dt;
        f(Math.min(1, t / duree));
        if (t < duree) return;
        enCours.delete(pas);
        ok();
      };
      enCours.add(pas);
    });
  const attendre = (duree: number): Promise<void> => pendant(duree, () => {});
  /** Où le doigt se pose ou glisse, le temps d'un soin. */
  let auDoigt: ((e: { x: number; y: number; dx: number; dy: number; pose: boolean }) => void) | null = null;
  const monde = new THREE.Vector3();
  /** Ce point de l'enclos, à l'écran (en pixels). */
  const aLEcran = (p: THREE.Vector3): { x: number; y: number } => {
    monde.copy(p);
    if (laCamera) monde.project(laCamera);
    return { x: ((monde.x + 1) / 2) * innerWidth, y: ((1 - monde.y) / 2) * innerHeight };
  };
  const rayon = new THREE.Raycaster();
  const viser = (x: number, y: number): THREE.Ray => {
    if (laCamera) rayon.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), laCamera);
    return rayon.ray;
  };
  /** Des cœurs qui montent de sa tête. */
  const envoyerDesCoeurs = (n: number): void => {
    const p = aLEcran(tortue.ouEstLaTete());
    for (let i = 0; i < n; i++) {
      const s = creer('span', 'tortue-coeur');
      s.innerHTML = COEUR;
      s.style.left = `${p.x + (i - (n - 1) / 2) * 34}px`;
      s.style.top = `${p.y - 30}px`;
      s.style.animationDelay = `${i * 0.12}s`;
      fond.append(s);
      setTimeout(() => s.remove(), 1900 + i * 120);
    }
  };
  const image = (dt: number, _t: number, camera: THREE.PerspectiveCamera): void => {
    laCamera = camera;
    for (const f of [...enCours]) f(dt);
    enclos.animer(dt);
    eclats.animer(dt);
    if (!occupe && !enclos.endormie) {
      // On la suit doucement du regard.
      vise.x = tortue.racine.position.x * 0.75;
      vise.z = 0.3;
      vise.largeur = 1.1 + tortue.longueur * 1.6;
    }
    const k = Math.min(1, dt * 3);
    vu.x += (vise.x - vu.x) * k;
    vu.z += (vise.z - vu.z) * k;
    vu.largeur += (vise.largeur - vu.largeur) * k;
    if (images++ % 12 === 0) {
      hautPris = (haut.getBoundingClientRect().bottom + 8) / innerHeight;
      basPris = 1 - (bas.getBoundingClientRect().top - 8) / innerHeight;
    }
    camera.fov = 30;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(15));
    const loin = Math.max(vu.largeur / (2 * tan * camera.aspect), (vu.largeur * 0.5) / (2 * tan * Math.max(0.3, 1 - hautPris - basPris)));
    const cible = new THREE.Vector3(enclos.x + vu.x, 0.16 + tortue.longueur * 0.12, enclos.z + vu.z);
    camera.position.copy(cible).addScaledVector(new THREE.Vector3(0, 0.62, 1).normalize(), loin);
    camera.lookAt(cible);
    // Le milieu de la place qui reste entre la carte et les boutons, et non celui de l'écran.
    camera.position.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), -(basPris - hautPris) * tan * loin);
    camera.updateMatrixWorld(true);
  };

  let dernier = { x: 0, y: 0 };
  const doigt = (e: PointerEvent, pose: boolean): void => {
    if ((e.target as HTMLElement).closest('button, .tortue-carte')) return;
    const [dx, dy] = pose ? [0, 0] : [e.clientX - dernier.x, e.clientY - dernier.y];
    dernier = { x: e.clientX, y: e.clientY };
    if (auDoigt) return auDoigt({ x: e.clientX, y: e.clientY, dx, dy, pose });
    if (pose && !occupe) caresser(e.clientX, e.clientY);
  };
  fond.addEventListener('pointerdown', (e) => doigt(e, true));
  fond.addEventListener('pointermove', (e) => {
    if (e.buttons > 0) doigt(e, false);
  });

  // --- Les gestes de l'enfant
  let derniereCaresse = 0;
  function caresser(x: number, y: number): void {
    const p = aLEcran(tortue.ouEstLaTete());
    const milieu = aLEcran(new THREE.Vector3(0, tortue.longueur * 0.25, 0).add(tortue.racine.getWorldPosition(new THREE.Vector3())));
    const large = Math.max(90, (tortue.longueur / vu.largeur) * innerWidth * 0.6);
    if (Math.min(Math.hypot(p.x - x, p.y - y), Math.hypot(milieu.x - x, milieu.y - y)) > large || performance.now() - derniereCaresse < 700) return;
    derniereCaresse = performance.now();
    if (enclos.endormie) return void reveiller();
    tortue.arreter();
    tortue.geste('contente');
    bruitage.son('etoile', 0.35, 1.3);
    envoyerDesCoeurs(1);
  }
  async function reveiller(): Promise<void> {
    enclos.endormie = false;
    tortue.enBoucle('attente');
    tortue.racine.position.y = SOL;
    await tortue.aller(-0.35, 0.36, 0.2);
  }

  /** Les cœurs gagnés, la taille, l'accessoire à choisir. */
  async function apresUnSoin(avant: EtatTortue, coeurs: number): Promise<void> {
    if (coeurs) {
      bruitage.reussite();
      envoyerDesCoeurs(coeurs);
    }
    tortue.grandir(longueurDe(lire().coeurs));
    majBoutons();
    await attendre(1.7);
    const [t0, t1] = [tailleDe(avant.coeurs, texte.tailles), tailleDe(lire().coeurs, texte.tailles)];
    if (t0 !== t1) {
      confettis(60);
      bruitage.finDeManche();
      dire(S.grandi.replace('{taille}', t1.nom));
      await attendre(4);
    }
    while (ouvert && accessoireAChoisir(lire(), texte.coeurs)) await choisirUnAccessoire();
  }

  async function dansUnPanneau<T>(faire: (f: HTMLElement) => Promise<T>): Promise<T> {
    const f = creer('div', 'exercice-fond');
    document.body.append(f);
    const r = await faire(f);
    f.remove();
    return r;
  }
  /** Des images à toucher, avec leur nom ; rend celle qui est choisie (null : plus tard). */
  function choisirUneImage(f: HTMLElement, titre: string, dessus: HTMLElement[], choix: ReadonlyArray<{ id: string; nom: string; image: HTMLElement; absent?: string }>, plusTard = false): Promise<string | null> {
    return new Promise((ok) => {
      const s = creer('section', 'exercice');
      const info = creer('p', 'exercice-texte tortue-info');
      const grille = creer('div', 'tortue-choix');
      for (const x of choix) {
        const b = bouton('tortue-image', '');
        b.append(x.image, creer('span', '', x.nom));
        b.classList.toggle('absent', Boolean(x.absent));
        b.addEventListener('click', () => {
          bruitage.touche();
          if (x.absent) info.textContent = x.absent;
          else ok(x.id);
        });
        grille.append(b);
      }
      s.append(creer('p', 'exercice-titre', titre), ...dessus, grille, info);
      if (plusTard) {
        const b = bouton('bouton-secondaire', texte.textes.plusTard);
        b.addEventListener('click', () => {
          bruitage.touche();
          ok(null);
        });
        s.append(b);
      }
      f.replaceChildren(s);
    });
  }

  async function choisirUnAccessoire(): Promise<void> {
    bruitage.finDeManche();
    const id = await dansUnPanneau((f) =>
      choisirUneImage(
        f,
        lire().nom,
        [aLire(S.accessoire)],
        texte.accessoires.filter((a) => !lire().accessoires.includes(a.id)).map((a) => ({ ...a, image: icone(`tortue-${a.id}`, '') })),
      ),
    );
    if (!id) return;
    ecrire(donnerAccessoire(lire(), id));
    essayer(id);
  }
  function essayer(id: string | null): void {
    tortue.porter(id ? enclos.affaires.accessoire(id) : null);
    bruitage.son('habiller');
    tortue.geste('contente');
    majBoutons();
  }
  habiller.addEventListener('click', () => {
    if (occupe) return;
    bruitage.touche();
    void (async () => {
      const id = await dansUnPanneau((f) =>
        choisirUneImage(f, phrase(S.choisirTenue), [], [
          ...texte.accessoires.filter((a) => lire().accessoires.includes(a.id)).map((a) => ({ ...a, image: icone(`tortue-${a.id}`, '') })),
          { id: '', nom: S.rien, image: creer('span', 'tortue-sans') },
        ]),
      );
      ecrire({ ...lire(), porte: id || null });
      if (enclos.endormie) await reveiller();
      essayer(id || null);
    })();
  });

  async function nourrir(): Promise<{ coeurs: number; fin: string } | null> {
    const envie = envieDuJour(lire(), jour, texte.envies);
    const panier = c.etat().panier;
    const id = await dansUnPanneau((f) =>
      choisirUneImage(
        f,
        phrase(S.envie),
        [texteALire(envie.texte, 'exercice-texte texte-a-lire tortue-envie'), creer('p', 'exercice-texte', S.choisir)],
        texte.envies.map((e) => {
          const gratuit = e.aliment === 'pissenlit';
          const n = panier[e.aliment] ?? 0;
          return { id: e.aliment, nom: gratuit ? S.pissenlit : c.nomAliment(e.aliment), image: icone(e.aliment), ...(gratuit || n > 0 ? {} : { absent: S.rienDansLeSac }) };
        }),
        true,
      ),
    );
    // Plus tard : l'enfant va peut-être chercher ce qu'elle veut dans la ville.
    if (!id) return null;
    if (id !== 'pissenlit') {
      const reste = { ...c.etat().panier };
      const n = (reste[id] ?? 1) - 1;
      if (n > 0) reste[id] = n;
      else delete reste[id];
      c.changer({ ...c.etat(), panier: reste });
    }
    // Servi dans la gamelle : elle vient, et elle mange.
    dire(S.servi);
    enclos.gamelle.visible = true;
    bruitage.son('cueillette');
    const plat = id === 'pissenlit' ? enclos.pissenlit : platDe(id);
    plat.position.set(GAMELLE.x, SOL + 0.03, GAMELLE.z);
    plat.visible = true;
    const taille = plat.scale.x;
    Object.assign(vise, { x: GAMELLE.x - tortue.longueur * 0.3, z: 0.42, largeur: tortue.longueur * 3 });
    await tortue.aller(GAMELLE.x - MUSEAU * tortue.longueur - 0.02, GAMELLE.z, Math.PI / 2, 1.3);
    tortue.enBoucle('manger');
    let bouchees = 0;
    await pendant(4.4, (k) => {
      plat.scale.setScalar(Math.max(0.001, taille * (1 - k)));
      if (k * 6 > bouchees) {
        bouchees++;
        bruitage.son('cueillette', 0.35, 1.25);
      }
    });
    plat.visible = false;
    plat.scale.setScalar(taille);
    if (id !== 'pissenlit') plat.removeFromParent();
    tortue.enBoucle('attente');
    tortue.geste('contente');
    const deja = soinsDuJour(lire(), jour).envie;
    const r = soigner(lire(), 'manger', jour);
    if (id !== envie.aliment) {
      ecrire(r.etat);
      return { coeurs: r.coeurs, fin: deja ? S.servi : S.presque };
    }
    const e = comblerLEnvie(r.etat, jour);
    ecrire(e.etat);
    return { coeurs: r.coeurs + e.coeurs, fin: S.miam };
  }
  /** L'aliment dans la gamelle : son image, face à la caméra. */
  function platDe(id: string): THREE.Group {
    const g = new THREE.Group();
    const m = new THREE.SpriteMaterial({ map: new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}icones/icone-${id}.webp`), transparent: true });
    const s = new THREE.Sprite(m);
    s.scale.setScalar(0.2);
    s.position.y = 0.09;
    g.add(s);
    enclos.racine.add(g);
    return g;
  }

  /** Un petit saut, d'ici à là. */
  async function sauter(x: number, y: number, z: number, cap: number): Promise<void> {
    const r = tortue.racine;
    const [de, tour] = [r.position.clone(), r.rotation.y];
    await pendant(0.55, (k) => {
      r.position.set(de.x + (x - de.x) * k, de.y + (y - de.y) * k + Math.sin(k * Math.PI) * 0.2, de.z + (z - de.z) * k);
      r.rotation.y = tour + Math.atan2(Math.sin(cap - tour), Math.cos(cap - tour)) * k;
    });
  }

  async function laver(): Promise<{ coeurs: number; fin: string } | null> {
    Object.assign(vise, { x: BASSINE.x, z: BASSINE.z + 0.15, largeur: 1.5 });
    await tortue.aller(BASSINE.x, 0.22, Math.PI, 1.4);
    await sauter(BASSINE.x, SOL + 0.05, BASSINE.z, 0);
    const gouttes = (n: number, force: number): void => {
      const ou = new THREE.Vector3(BASSINE.x, SOL + 0.16, BASSINE.z);
      for (let i = 0; i < 3; i++) eclats.jaillir(ou.clone().add(new THREE.Vector3((i - 1) * 0.2, 0, 0.12)), [0x7fd0ec, 0xc6f0fa, 0xffffff], n, force, 0.045);
    };
    gouttes(7, 1.4);
    bruitage.son('plouf', 0.5, 1.2);
    dire(S.consigneBain);
    tortue.enBoucle('bain');
    await new Promise<void>((ok) => {
      let n = 0;
      let quand = 0;
      auDoigt = ({ x, y, pose }) => {
        const p = aLEcran(tortue.racine.getWorldPosition(new THREE.Vector3()));
        if (!pose || performance.now() - quand < 220 || Math.hypot(p.x - x, p.y - y) > innerWidth * 0.32) return;
        quand = performance.now();
        n++;
        gouttes(8, 1.6);
        bruitage.son('plouf', 0.5, 1 + n * 0.05);
        if (n % 3 === 0) envoyerDesCoeurs(1);
        if (n >= 7) ok();
      };
    });
    auDoigt = null;
    await sauter(BASSINE.x - 0.1, SOL, 0.4, 0.2);
    gouttes(5, 1);
    tortue.enBoucle('attente');
    tortue.geste('contente');
    return conclure('bain', S.finBain);
  }

  async function brosser(): Promise<{ coeurs: number; fin: string } | null> {
    Object.assign(vise, { x: 0, z: 0.42, largeur: tortue.longueur * 2.3 });
    await tortue.aller(0, 0.42, Math.PI / 2, 1.4);
    // Les taches de boue, sur le côté de la carapace qu'on voit.
    const boue = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 1 });
    const L = tortue.longueur;
    const taches = [
      [-0.6, 0.5, 0.62],
      [-0.12, 0.86, 0.5],
      [0.36, 0.56, 0.74],
      [0.66, 0.32, 0.66],
      [-0.8, 0.16, 0.58],
      [0.0, 0.3, 0.95],
      [0.32, 0.9, 0.28],
    ].map(([a, b, d], i) => {
      const n = new THREE.Vector3(a, b, d).normalize();
      const o = new THREE.Mesh(tacheDeBoue(i), boue);
      // La carapace est un œuf : 0,33 de sa longueur devant, 0,3 au-dessus, 0,27 sur le côté.
      o.position.set(-n.z * 0.27, 0.165 + n.y * 0.3, n.x * 0.333);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-n.z / 0.27, n.y / 0.3, n.x / 0.333).normalize());
      const r = 0.055 + (i % 3) * 0.012;
      o.scale.set(r, r, r * 0.5);
      return { o, r, reste: 1 };
    });
    const surElle = new THREE.Group();
    surElle.scale.setScalar(L / tortue.racine.scale.x);
    surElle.add(...taches.map((t) => t.o));
    tortue.racine.add(surElle);
    const { brosse } = enclos;
    brosse.scale.setScalar(L * 0.75);
    brosse.rotation.set(1.05, 0, -0.35);
    dire(S.consigneBrosse);
    await new Promise<void>((ok) => {
      let bruit = 0;
      auDoigt = ({ x, y, dx, dy }) => {
        const ray = viser(x, y);
        const milieu = tortue.racine.getWorldPosition(new THREE.Vector3());
        milieu.y += L * 0.25;
        const loin = Math.max(0.5, milieu.distanceTo(ray.origin) - L * 0.36);
        brosse.position.copy(ray.origin).addScaledVector(ray.direction, loin).sub(enclos.racine.position);
        brosse.visible = true;
        const course = Math.hypot(dx, dy);
        const portee = (L / vu.largeur) * innerWidth * 0.13;
        let frotte = false;
        for (const t of taches) {
          if (t.reste <= 0) continue;
          const p = aLEcran(t.o.getWorldPosition(new THREE.Vector3()));
          if (Math.hypot(p.x - x, p.y - y) > portee) continue;
          frotte = true;
          t.reste -= course / (portee * 4.5);
          const k = Math.max(0.001, 0.35 + 0.65 * t.reste);
          t.o.scale.set(t.r * k, t.r * k, t.r * 0.5 * k);
          if (t.reste > 0) continue;
          t.o.visible = false;
          bruitage.son('etoile', 0.5, 1 + taches.filter((z) => z.reste <= 0).length * 0.07);
          eclats.jaillir(t.o.getWorldPosition(new THREE.Vector3()).sub(enclos.racine.position), [0xffffff, 0xffe08a], 6, 0.9, 0.03);
        }
        if (frotte && course > 2 && performance.now() - bruit > 260) {
          bruit = performance.now();
          bruitage.son('pas-neige', 0.35, 1.5);
        }
        if (taches.every((t) => t.reste <= 0)) ok();
      };
    });
    auDoigt = null;
    brosse.visible = false;
    surElle.removeFromParent();
    boue.dispose();
    for (const t of taches) t.o.geometry.dispose();
    tortue.geste('contente');
    return conclure('brosse', S.finBrosse);
  }

  async function jouer(): Promise<{ coeurs: number; fin: string } | null> {
    const { ballon } = enclos;
    const R = 0.115 * 0.7;
    ballon.scale.setScalar(0.7);
    ballon.visible = true;
    ballon.position.set(0.55, SOL + R, 0.42);
    Object.assign(vise, { x: 0.05, z: 0.3, largeur: 2.7 });
    dire(S.consigneJeu);
    const axe = new THREE.Vector3();
    /** La balle roule jusque-là, en ralentissant. */
    const rouler = (vers: { x: number; z: number }, duree: number): Promise<void> => {
      const de = ballon.position.clone();
      const [vx, vz] = [vers.x - de.x, vers.z - de.z];
      axe.set(vz, 0, -vx).normalize();
      let avant = 0;
      return pendant(duree, (k) => {
        const u = 1 - (1 - k) ** 2.4;
        ballon.position.set(de.x + vx * u, SOL + R, de.z + vz * u);
        ballon.rotateOnWorldAxis(axe, ((u - avant) * Math.hypot(vx, vz)) / R);
        avant = u;
      });
    };
    const lancer: { vers: { x: number; z: number } | null; prevenir: () => void } = { vers: null, prevenir: () => {} };
    auDoigt = ({ x, y, pose }) => {
      if (!pose) return;
      const ray = viser(x, y);
      if (ray.direction.y > -0.05) return;
      const d = (SOL - ray.origin.y) / ray.direction.y;
      const p = ray.origin.clone().addScaledVector(ray.direction, d).sub(enclos.racine.position);
      lancer.vers = enclos.borner(p.x, p.z);
      lancer.prevenir();
      tortue.arreter();
    };
    for (let n = 0; n < 5; ) {
      if (!lancer.vers) await new Promise<void>((ok) => (lancer.prevenir = ok));
      const but = lancer.vers;
      lancer.vers = null;
      if (!but) continue;
      bruitage.son('ballon', 0.4, 1.2);
      await rouler(but, 0.55);
      // Elle court après, et lui donne un coup de tête.
      const b = ballon.position;
      const r = tortue.racine.position;
      const a = Math.atan2(b.x - r.x, b.z - r.z);
      const loin = tortue.longueur * 0.6 + R;
      const devant = { x: b.x - Math.sin(a) * loin, z: b.z - Math.cos(a) * loin };
      await tortue.aller(devant.x, devant.z, a, 2.4);
      if (lancer.vers) continue;
      tortue.geste('pousser');
      await attendre(0.42);
      bruitage.son('boing', 0.4, 1.3);
      n++;
      envoyerDesCoeurs(1);
      let suite = enclos.borner(b.x + Math.sin(a) * 0.5, b.z + Math.cos(a) * 0.5);
      // Contre le bord, elle la renvoie vers le milieu.
      if (Math.hypot(suite.x - b.x, suite.z - b.z) < 0.2) suite = enclos.borner(b.x * 0.35, 0.42);
      await rouler(suite, 0.7);
    }
    auDoigt = null;
    tortue.geste('contente');
    ballon.visible = false;
    return conclure('jeu', S.finJeu);
  }

  function conclure(soin: Soin, fin: string): { coeurs: number; fin: string } {
    const r = soigner(lire(), soin, jour);
    ecrire(r.etat);
    return { coeurs: r.coeurs, fin };
  }

  /** Un soin, du début à la fin ; le dernier du jour : elle bâille et va dormir. */
  async function faire(s: Soin): Promise<void> {
    occupe = enclos.occupee = true;
    majBoutons();
    const avant = lire();
    const dejaComblee = comblee(avant, jour);
    if (enclos.endormie) await reveiller();
    const r = await { manger: nourrir, bain: laver, brosse: brosser, jeu: jouer }[s]();
    if (r) {
      dire(r.fin);
      await apresUnSoin(avant, r.coeurs);
    }
    enclos.gamelle.visible = false;
    if (comblee(lire(), jour) && !dejaComblee) {
      confettis(50);
      dire(S.tout);
      tortue.geste('bailler');
      await attendre(2);
      Object.assign(vise, { x: -0.55, z: 0, largeur: 2.2 });
      await tortue.aller(CABANE.x, 0.3, Math.PI);
      await tortue.aller(CABANE.x, CABANE.z + 0.06, 0);
      tortue.racine.position.y = SOL + 0.03;
      enclos.endormie = true;
      tortue.enBoucle('dormir', 1, 0.6);
    }
    occupe = enclos.occupee = false;
    majBoutons();
  }

  // --- L'arrivée, et le départ
  const t = lire();
  const depuis = t.soins.jour ? ecartEnJours(t.soins.jour, jour) : 0;
  majBoutons();
  dire(depuis > 1 ? S.retour : S.accueil);
  enclos.occupee = false;
  c.filmer(image);
  if (!enclos.endormie) {
    void tortue.aller(0, 0.45, 0, 1.4).then(() => {
      if (occupe || !ouvert) return;
      tortue.geste('contente');
      envoyerDesCoeurs(2);
    });
  }
  await new Promise<void>((ok) => {
    emmener.addEventListener('click', () => {
      if (occupe) return;
      bruitage.touche();
      const avecMoi = !lire().avecMoi;
      ecrire({ ...lire(), avecMoi });
      dire(avecMoi ? S.emmene : S.rentre);
      if (avecMoi) tortue.geste('contente');
      majBoutons();
    });
    partir.addEventListener('click', () => {
      if (occupe) return;
      bruitage.touche();
      ok();
    });
  });
  ouvert = false;
  c.filmer(null);
  eclats.racine.removeFromParent();
  eclats.racine.dispose();
  fond.remove();
  document.body.classList.remove('au-manege');
}

/** Une tache de boue : une galette au bord irrégulier, un peu bombée. */
function tacheDeBoue(graine: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 14, 8);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i));
    const k = 1 + 0.16 * Math.sin(a * 3 + graine) + 0.1 * Math.sin(a * 5 + graine * 2);
    p.setXY(i, p.getX(i) * k, p.getY(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
