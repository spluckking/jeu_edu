// La ville, tranche 0 (le socle) : la place, la maison du personnage, un forain animé, la
// promenade au joystick avec la caméra haute, un dialogue que l'enfant lit seul,
// et la sauvegarde de la position. Voir docs/VILLE.md.

import '../style.css';
// Andika, la police des lecteurs débutants (a, l, I bien distincts), comme dans l'ancienne fête.
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
// L'écriture cursive de l'école (Playwrite France Moderne, licence OFL) : les mots de la dictée.
import '@fontsource/playwrite-fr-moderne/latin-400.css';
import './ville.css';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import catalogue from '../../content/modeles/modeles.json';
import dialogues from '../../content/ville/dialogues.json';
import { creerCommandes } from '../controles/joystick.ts';
import { garderobeNeuve } from '../recompenses/recompenses.ts';
import { Atelier } from '../scene/atelier.ts';
import { choisirPalette } from '../scene/palette.ts';
import { Gestes } from './gestes.ts';
import { creerGestes, type NomDeGeste } from './poses.ts';
import { creerPersonne } from '../scene/personne.ts';
import { choisirQualite, eclairer, ombrer } from '../scene/qualite.ts';
import { CameraHaute, champPourLEcran } from '../scene/suivi.ts';
import { installerDictee, MODELES_DE_LA_DICTEE, type PointInteret } from './dictee-ville.ts';
import { annoncerLeCode, aUneQuete, donneursDuJour, elementsDuCode, etapesDeLaSeance, installerDemandes, majSeance, nomDe, parlerA, seanceDuJourEstFinie, sourceDesDevoirs, sourceDuCode, sourcesDeDemandes } from './demandes-ville.ts';
import { installerVitrine } from './vitrine-ville.ts';
import { installerOurson } from './ourson-ville.ts';
import tortueT from '../../content/ville/tortue.json';
import { queteDuJour } from './tortue.ts';
import { installerTortue, PHOTO_ROSE } from './tortue-ville.ts';
import oursonT from '../../content/ville/ourson.json';
import { aventureAujourdhui, aventurePourLaGazette, demandesVenues } from './aventure-ville.ts';
import posteT from '../../content/ville/poste.json';
import { envoisAventure, ouvrirPropositions, ouvrirSujet } from './propositions-ville.ts';
import { ouvrirStats } from './stats-vue.ts';
import { programme } from './programme.ts';
import { saluerHabitant } from './salut-habitants.ts';
import sacT from '../../content/ville/sac.json';
import type { Panier } from './commerce.ts';
import { carte, fermerLeMenuDuDessus, remplir } from './interface.ts';
import { menuSeance, menuSons } from './menus-ville.ts';
import menusT from '../../content/ville/menus.json';
import { CASES, casesPrises, nouveauJour, ranger } from './sac.ts';
import { installerEpicerie, rafraichirHud } from './epicerie-ville.ts';
import { ajouter as ajouterArgent } from './argent.ts';
import { noter as noterReponse } from '../stats/noter.ts';
import { installerJardin } from './jardin-ville.ts';
import { installerPepiniere } from './pepiniere-ville.ts';
import { installerVerger, vergerAttend, type ArbreVendu } from './verger-ville.ts';
import type { EtapeArbre } from './verger.ts';
import { installerPoste } from './poste-ville.ts';
import { devoirsPourLaGazette, ajouterDuTemps, appliquerReglagesDuJeu, avanceeAteliers, avanceeDevoirs, codeDejaMontre, epreuveDeRose, essaiGrandDefi, feteDuJour, installerFete, modifierLeJeu, noterCodeMontre, palaisDeRose, palaisFerme, PRENOMS_ATTRACTION, refaireLesExercicesDuJour, revisionCompleteDeLaGrammaire, revisionCompleteDuCorps, sauvegardeDuJeu, tempsDuJour, toutFini, ouvrirStand, standFini, tourDeManege } from './fete-ville.ts';
import { BONUS_CENTIMES, quandLecteurAttentif } from '../ui/attention.ts';
import { chantierOuvert, ETAPES, etapesVisibles } from './attraction.ts';
import attractions from '../../content/ville/attractions.json';
import { jourDe } from '../memoire/jours.ts';
import { memoire } from '../app/essai.ts';
import { ponctuationCollee } from './mots.ts';
import { estHiver, lireReglageHiver, REGLAGES_HIVER, type ReglageHiver } from './saison.ts';
import { creerNeige } from './neige.ts';
import { surveillerModeApp } from '../app/modeApp.ts';
import { surveillerMiseAJour } from '../app/miseAJour.ts';
import { bandeauEssai } from '../app/essai.ts';
import { suivreLeClavier } from '../ui/clavier.ts';
import { picto, pictoDuVerbe } from '../ui/pictos.ts';
import { ecrirePrenom } from '../ui/prenom.ts';
import { avecPrenom, retenirPrenomEcrit } from './prenom-ecrit.ts';
import { choisirPhoto, lirePhoto, type IdPhoto } from './photos.ts';
import { ecrituresDuSoir, statistiquesDictee, testerLesVoix } from './dictee-parent.ts';
import { concoursAFaire, corrigerEssai, demanderDicteeComplete, revisionDuJour } from '../dictee/etat.ts';
import { installerListeDeLaSemaine } from '../dictee/liste-semaine.ts';
import listeDicteeDuJeu from '../../content/ville/mots-dictee.txt?raw';
import { voirPhoto } from './photo-vue.ts';
import { ajouterALEchange, echanger, envoiPossible, envoyerEtAttendre, installerParent } from './parent-ville.ts';
import { apresEnvoi, aRevoirApres, effetsDuRetour, envoisDictee, lireRetourDictee } from './dictee-reve.ts';
import { CHEMIN_CORRECTIONS, correctionsAAppliquer, lireCorrections } from '../dictee/corrections.ts';
import { lireDuDepot } from '../reve/synchro.ts';
import { CHEMIN_DECISIONS, decisionsAAppliquer, lireDecisions } from '../reve/decisions-telephone.ts';
import { changerEcriture, toutesLesEcritures } from './ecritures.ts';
import gazetteT from '../../content/ville/gazette.json';
import { devoirsFinis } from './depot.ts';
import { nouvelleDuJour } from './nouvelles.ts';
import { articleDe, editionDuJour, leconDuJour, lundiDe, questionnaire, quetesDuJour as quetesDeLaGazette, reserve, type Quete } from './gazette.ts';
import { lireLaGazette } from './gazette-vue.ts';
import { lieuxDeLaCarte, photographierLaVille, type Plan } from './carte.ts';
import { ouvrirCarte, type QueteCarte } from './carte-ecran.ts';
import type { Picto } from '../ui/pictos.ts';
import carteT from '../../content/ville/carte.json';
import { peutTrier } from './poste.ts';
import { buissonsCharges, peutPecher } from './riviere.ts';
import { CADRE_FAMILLE, cadrePhoto, construirePiece, dedans, ENTREE_INTERIEUR, SORTIE_INTERIEUR, INTERIEUR, PANNEAU_PRENOM, resterDansLaPiece, tapis } from './maison-interieur.ts';
import { bruitage, demarrerSon } from '../son/bruitages.ts';
import { musique, type Piste } from '../son/musique.ts';
import type { IdStand } from '../scene/fete.ts';
import type { IdManege } from '../detente/objectifs.ts';
import { installerProjets } from './projets-ville.ts';
import projets from '../../content/ville/projets.json';
import { installerRiviere } from './riviere-ville.ts';
import type { Etape } from './jardin.ts';
import epicerie from '../../content/ville/epicerie.json';
import meubles from '../../content/ville/meubles.json';
import { chargerEtat, remplacerEtat, sauvegardeEnLectureSeule, sauverEtat, type EtatVille } from './etat.ts';
import { lireSauvegarde } from '../sauvegarde/stockage.ts';
import { semerGazon } from './gazon.ts';
import { creerOmbresDouces } from './ombres-douces.ts';
import { creerTerrain } from './terrain.ts';
import { modele, preparerLesModeles, precharger } from './modeles.ts';
import { enneiger, enneigerLeModele } from './neige-posee.ts';
import { creerTraces } from './traces.ts';
import { habillerPourLHiver } from './tenue-hiver.ts';
import { heureDe, lumiereDe, type Lumiere } from './moment.ts';
import { boucler } from './boucle.ts';
import { creerLampes } from './lampes.ts';
import { creerTransparence } from './transparence.ts';
import { MODELES_DU_DECOR, poserDecor } from './decor-ville.ts';
import { creerAnimaux, MODELES_ANIMAUX } from './animaux.ts';
import { installerNoel, MODELES_NOEL } from './noel-ville.ts';
import { periodeDesFetes } from './noel.ts';
import { installerQuai, resultatsDuGolem, type Quai } from './quai-ville.ts';
import golemT from '../../content/fete/golem-express.json';
import quaiT from '../../content/ville/quai.json';
import noelT from '../../content/ville/noel.json';
import vitrineT from '../../content/ville/vitrine.json';
import { BORDS, BUISSONS_MURES, dansLaFete, dansLEau, DECOR, devantLeStand, distanceALaRiviere, ETANG, FETE, FONTAINE, LIEUX, occupe as occupeMonde, PONT, RAYON_PLACE, surLePont } from './monde.ts';
import { dessinerMonde, guirlandes, placesDesArbres, planterArbres } from './monde-scene.ts';

/** Le forain du chamboule-tout, à la fête foraine, juste après le portail. */
const FORAIN = devantLeStand(FETE.stands.chamboule);
/** Le forain de la grande roue, et où viennent aider les forains qui ont fini leur journée. */
const FORAIN_ROUE = FETE.forainRoue;
const AIDES_ROUE = FETE.aidesRoue;

const adresse = new URLSearchParams(location.search);
/** Essais seulement : plan rapproché sur le héros (voir « ?essai » en bas). */
let grosPlan: { angle: number } | null = null;
/** Essais seulement : une caméra fixe (position, cible). */
let vueFixe: [number, number, number, number, number, number] | null = null;
// La qualité graphique choisie dans l'espace parent (« Standard » si la tablette peine) ; on la lit
// avant de construire la scène. Une sauvegarde illisible n'empêche rien : qualité haute.
const qualite = choisirQualite(adresse.get('qualite') ?? (await lireSauvegarde().then((s) => s.reglages.qualite).catch(() => undefined)) ?? 'haute');
const palette = choisirPalette('naturelle');
// L'hiver (du 21 décembre au 20 mars, ou selon le réglage du parent ; « ?hiver=toujours » pour
// essayer) : sol enneigé, flocons, lumière plus froide, pas qui crissent. Décidé au lancement.
const CLE_HIVER = memoire('jeu-edu-hiver');
const HIVER = estHiver(jourDe(new Date()), lireReglageHiver(adresse.get('hiver') ?? localStorage.getItem(CLE_HIVER)));
/** Le sapin est sur la place, du 1er décembre au 6 janvier (« ?noel » pour essayer). */
const FETES = periodeDesFetes(jourDe(new Date())) || adresse.has('noel');
const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

// --- Moteur, lumière, caméra -------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: el<HTMLCanvasElement>('scene'), antialias: true, powerPreference: 'high-performance' });
// La carte graphique a tout oublié (tablette longtemps en veille) : on relance la ville, tout est
// enregistré. Pas au milieu d'un exercice : dès qu'il est fini (voir la boucle).
let aRelancer = false;
renderer.domElement.addEventListener('webglcontextrestored', () => (aRelancer = true));
// Quand on quitte la page, la mémoire graphique est rendue tout de suite : sans ça, l'ancienne ville
// et la nouvelle y tenaient ensemble, et la tablette fermait Chrome. Même si Chrome garde la page en
// réserve pour le bouton « retour » (environ 500 Mo chacune) : si on y revient, la ville se relance.
addEventListener('pagehide', () => renderer.forceContextLoss());
addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
const scene = new THREE.Scene();
const COULEUR_CIEL = HIVER ? 0xdde6ef : palette.ciel.bas;
scene.background = new THREE.Color(COULEUR_CIEL);
const brume = new THREE.Fog(COULEUR_CIEL, HIVER ? 55 : 70, HIVER ? 150 : 170);
scene.fog = brume;
/** Fait quelque chose sans brume. Elle est repoussée très loin, pas enlevée : sans elle, les shaders
 *  sont d'autres shaders, et ceux du jeu resteraient à préparer en pleine promenade. */
function sansBrume<T>(faire: () => T): T {
  const { near, far } = brume;
  brume.near = 1e6;
  brume.far = 2e6;
  try {
    return faire();
  } finally {
    brume.near = near;
    brume.far = far;
  }
}
const ciel = HIVER ? new THREE.HemisphereLight(0xeef4ff, 0xe4ecf4, 2.0) : new THREE.HemisphereLight(0xeaf6ff, 0xdcefc6, 2.1);
const soleil = new THREE.DirectionalLight(HIVER ? 0xf2f5ff : 0xfff1dc, HIVER ? 1.45 : 1.7);
scene.add(ciel, soleil);
if (qualite === 'haute') eclairer(renderer, scene, soleil, ciel);
// La lumière suit l'heure (« ?heure=18 » pour essayer) : plein jour, doré, soir avec les lampes. En
// qualité standard, il fait toujours jour.
const heureChoisie = Number(adresse.get('heure') ?? Number.NaN);
const heureDuJeu = (): number => (Number.isNaN(heureChoisie) ? heureDe(new Date()) : heureChoisie);
const lumiereDuJeu = (heure = heureDuJeu()): Lumiere => lumiereDe(qualite === 'haute' ? heure : 12, new Date().getMonth(), HIVER);
// Les vraies lumières des lampes ne sont créées que s'il fait bientôt soir : elles coûtent un peu
// à chaque pixel, même éteintes.
const lampes = creerLampes(qualite === 'haute' && (lumiereDuJeu().lampes > 0 || lumiereDuJeu(heureDuJeu() + 2).lampes > 0));
scene.add(lampes.racine);
/** Règle la lumière. Dans la maison, il fait toujours clair et chaud. */
function eclairerLeMoment(dedansLaMaison: boolean): void {
  if (qualite !== 'haute') return lampes.regler(0);
  const l = dedansLaMaison ? { ...lumiereDe(12, 5, false), soleil: 0xffe2bd } : lumiereDuJeu();
  soleil.color.setHex(l.soleil);
  soleil.intensity = l.force;
  ciel.color.setHex(l.ciel);
  ciel.groundColor.setHex(l.terre);
  ciel.intensity = l.douce;
  (scene.background as THREE.Color).setHex(l.brume);
  brume.color.setHex(l.brume);
  lampes.regler(dedansLaMaison ? 0 : l.lampes);
}
soleil.target.position.set(0, 0, -4);
// L'ombre du soleil suit l'enfant, sur 60 m de côté autour de lui : moins de choses à dessiner dans
// l'ombre, des ombres plus nettes, et la fête (loin de la place) en a aussi.
const SOLEIL = soleil.position.clone().sub(soleil.target.position);
const OMBRE = 30;
if (qualite === 'haute') {
  const c = soleil.shadow.camera;
  c.left = c.bottom = -OMBRE;
  c.right = c.top = OMBRE;
  c.updateProjectionMatrix();
}
function soleilSur(x: number, z: number): void {
  // Calé sur les pixels de l'ombre, pour qu'elle ne scintille pas quand l'enfant avance.
  const pas = (2 * OMBRE) / soleil.shadow.mapSize.x;
  const cx = Math.round(x / pas) * pas;
  const cz = Math.round(z / pas) * pas;
  soleil.target.position.set(cx, 0, cz);
  soleil.position.set(cx + SOLEIL.x, SOLEIL.y, cz + SOLEIL.z);
  soleil.target.updateMatrixWorld();
}

const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 300);
const suivi = new CameraHaute();
// Résolution dynamique (comme dans l'ancienne fête) : elle baisse quand la tablette n'arrive plus à
// tenir environ 60 images par seconde (chaleur, batterie faible), et remonte ensuite, sans
// dépasser 1,5. Mesurée seulement quand la ville est dessinée (pas derrière un écran).
const RESOLUTION_MAX = Math.min(devicePixelRatio, 1.5);
let resolution = RESOLUTION_MAX;
let imagesMesurees = 0;
// Les premières secondes (shaders, textures) sont lentes pour tout le monde : on attend.
let debutMesure = performance.now() + 5000;
function ajusterResolution(maintenant: number): void {
  if (maintenant < debutMesure) return;
  imagesMesurees++;
  const ecoule = maintenant - debutMesure;
  if (ecoule < 2000) return;
  const ips = (imagesMesurees * 1000) / ecoule;
  imagesMesurees = 0;
  debutMesure = maintenant;
  if (ips < 5) return;
  let nouvelle = resolution;
  if (ips < 48) nouvelle = Math.max(0.75, resolution - 0.15);
  else if (ips > 58) nouvelle = Math.min(RESOLUTION_MAX, resolution + 0.1);
  if (Math.abs(nouvelle - resolution) > 0.01) {
    resolution = nouvelle;
    redimensionner();
  }
}
function redimensionner(): void {
  renderer.setPixelRatio(resolution);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', redimensionner);
redimensionner();

// --- Le sol : herbe, place pavée, allée vers la maison -------------------------------------------
const atelier = new Atelier();
const ville = new THREE.Group();
scene.add(ville);
/** Les bâtiments et les arbres qui cachent l'enfant deviennent transparents. */
const transparence = creerTransparence(renderer, scene, camera, ville);
ville.add(creerTerrain(280, HIVER));
if (HIVER)
  preparerLesModeles((id, g) => {
    enneigerLeModele(id, g.scene);
    if (id.startsWith('enfant')) habillerPourLHiver(g);
  });
const neige = HIVER ? creerNeige(qualite === 'haute' ? 2600 : 1300) : null;
if (neige) scene.add(neige.racine);
// La rivière et l'étang (le plan est dans monde.ts ; les chemins sont peints dans le sol).
const monde = dessinerMonde(HIVER);
ville.add(monde.racine);
const place = new THREE.CircleGeometry(RAYON_PLACE, 48).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
{
  const pos = place.getAttribute('position');
  const uv = place.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), -pos.getZ(i));
}
// L'hiver, la neige tient par plaques sur les pavés.
if (HIVER && atelier.matDalles instanceof THREE.MeshStandardMaterial) enneiger(atelier.matDalles, { seuil: 1.02, force: 0.9 });
ville.add(new THREE.Mesh(place, atelier.matDalles));
{
  // La bordure de la place : un cordon de pierres un peu bombé.
  const profil = [[-0.24, 0], [-0.2, 0.09], [-0.08, 0.13], [0.08, 0.13], [0.2, 0.09], [0.24, 0]].map(([x, y]) => new THREE.Vector2(RAYON_PLACE + x!, y!));
  const matBordure = new THREE.MeshStandardMaterial({ color: 0xcdbfa6, roughness: 0.95 });
  if (HIVER) enneiger(matBordure, { seuil: 0.95, force: 0.85 });
  ville.add(new THREE.Mesh(new THREE.LatheGeometry(profil, 96), matBordure));
}

/** Ce qui arrête le personnage : des cercles (x, z, rayon). */
const obstacles: Array<{ x: number; z: number; r: number }> = [
  { x: 0, z: 0, r: FONTAINE.diametre / 2 + 0.1 },
  { x: LIEUX.epicerie.x, z: LIEUX.epicerie.z, r: 3.4 },
  { x: LIEUX.epiciere.x, z: LIEUX.epiciere.z, r: 0.6 },
  { x: LIEUX.pommier.x, z: LIEUX.pommier.z, r: 1.1 },
  { x: LIEUX.poste.x, z: LIEUX.poste.z, r: 3.2 },
  { x: LIEUX.postiere.x, z: LIEUX.postiere.z, r: 0.6 },
  { x: LIEUX.boulangerie.x, z: LIEUX.boulangerie.z, r: 3 },
  { x: LIEUX.pepiniere.x, z: LIEUX.pepiniere.z, r: 3.2 },
  { x: LIEUX.pepinieriste.x, z: LIEUX.pepinieriste.z, r: 0.6 },
  ...BUISSONS_MURES.map((b) => ({ x: b.x, z: b.z, r: 0.9 })),
];
/** Autour des lieux, ni herbe haute ni arbres (rayon en mètres). */
const ABORDS = [
  { ...LIEUX.maison, r: 7 },
  { ...LIEUX.potager, r: 4.5 },
  { ...LIEUX.pommier, r: 2.6 },
  { ...LIEUX.epicerie, r: 5 },
  { ...LIEUX.poste, r: 5 },
  { ...LIEUX.boulangerie, r: 5 },
  { ...LIEUX.verger, r: 5.5 },
  { ...LIEUX.pepiniere, r: 5.5 },
  { ...LIEUX.tableau, r: 1.8 },
  { ...LIEUX.murDesMots, r: 3 },
  { ...LIEUX.tour, r: 6.5 },
  { ...LIEUX.ponton, r: 3 },
  { ...LIEUX.portailFete, r: 5 },
  { ...LIEUX.fete, r: Math.max(FETE.rx, FETE.rz) + 1 },
  ...BUISSONS_MURES.map((b) => ({ ...b, r: 2.2 })),
  { ...DECOR.maisonBleue, r: 5.5 },
  { ...DECOR.maisonJaune, r: 5 },
  { ...DECOR.moulin, r: 5 },
  { ...DECOR.panneau, r: 1.2 },
  { ...DECOR.chat, r: 1.6 },
  ...[...DECOR.rochers, ...DECOR.souches, ...DECOR.clotures, ...DECOR.lanternes].map((d) => ({ x: d.x, z: d.z, r: 1.7 })),
];

// --- Les modèles Tripo ------------------------------------------------------------------------
/** Tripo exporte ses modèles face à +x : ce quart de tour les remet face à +z (vers la caméra). */
const FACE_TRIPO = -Math.PI / 2;
/** Les stands et le décor de la fête, faits d'après une image de trois quarts, ont leur devant
 *  ailleurs : ce quart de tour de plus les remet face à la caméra. */
const FACE_DECOR = Math.PI / 2;
/** Même chose pour certains forains (mesuré sur chaque modèle, vu des quatre côtés). */
const FACE_FORAINS: Record<string, number> = { confiserie: Math.PI / 2, chantier: Math.PI / 2, horloge: Math.PI / 2, peche: Math.PI / 2 };

/** Met un modèle à la bonne taille et le pose au sol. cap : 0 = face à la caméra. */
function poser(o: THREE.Object3D, axe: 'x' | 'y', voulu: number, x: number, z: number, cap: number): void {
  const taille = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  o.scale.setScalar(voulu / Math.max(1e-6, taille[axe]));
  o.position.set(x, 0, z);
  o.rotation.y = cap + FACE_TRIPO;
  o.updateMatrixWorld(true);
  o.position.y -= new THREE.Box3().setFromObject(o).min.y;
}

/** La hauteur du tablier, mesurée sur le modèle du pont, d'un bout à l'autre (ouest → est). */
let profilPont: number[] = [];
/** La hauteur du sol sous l'enfant : sur le pont, celle du tablier, lue dans le profil. */
function sol(x: number, z: number): number {
  if (!surLePont(x, z) || profilPont.length < 2) return 0.06;
  const t = ((x - LIEUX.pont.x) / PONT.longueur + 0.5) * (profilPont.length - 1);
  const i = Math.max(0, Math.min(profilPont.length - 2, Math.floor(t)));
  const f = Math.max(0, Math.min(1, t - i));
  return profilPont[i]! * (1 - f) + profilPont[i + 1]! * f;
}

/** Mesure le dessus du tablier tous les 25 cm, avec des rayons lancés vers le bas au milieu du pont.
 *  Aux deux bouts, là où le modèle s'arrête, une petite rampe part du sol. Puis on lisse, pour que
 *  l'enfant monte sans à-coups (les planches laissent de petits creux). */
function mesurerPont(pont: THREE.Object3D): number[] {
  pont.updateMatrixWorld(true);
  const rayon = new THREE.Raycaster();
  const bas = new THREE.Vector3(0, -1, 0);
  const n = Math.round(PONT.longueur / 0.25);
  const brut: Array<number | null> = [];
  for (let i = 0; i <= n; i++) {
    const x = LIEUX.pont.x - PONT.longueur / 2 + (i / n) * PONT.longueur;
    let h: number | null = null;
    for (const dz of [-0.4, 0, 0.4]) {
      rayon.set(new THREE.Vector3(x, 30, LIEUX.pont.z + dz), bas);
      const touche = rayon.intersectObject(pont, true)[0];
      if (touche) h = Math.max(h ?? 0, touche.point.y + 0.02);
    }
    brut.push(h);
  }
  // Les rampes : du sol, au bout du passage, jusqu'au premier point du tablier.
  const premier = brut.findIndex((h) => h !== null);
  const dernier = brut.length - 1 - [...brut].reverse().findIndex((h) => h !== null);
  const plein = brut.map((h, i) => {
    if (h !== null) return h;
    if (premier < 0) return 0.06;
    const [bout, haut] = i < premier ? [premier, brut[premier]!] : [dernier, brut[dernier]!];
    const loin = i < premier ? premier : brut.length - 1 - dernier;
    const t = loin > 0 ? 1 - Math.abs(i - bout) / loin : 1;
    return 0.06 + (haut - 0.06) * t;
  });
  return plein.map((_, i) => {
    let somme = 0;
    let poids = 0;
    for (let k = -3; k <= 3; k++) {
      const v = plein[i + k];
      if (v === undefined) continue;
      somme += v * (4 - Math.abs(k));
      poids += 4 - Math.abs(k);
    }
    return somme / poids;
  });
}

/** Comme poser, mais le modèle est centré sur sa place et mesuré par sa plus grande longueur au
 *  sol (pour ceux dont l'origine n'est pas au milieu : pont, portail). */
function poserCentre(o: THREE.Object3D, longueur: number, x: number, z: number, cap: number): void {
  const t = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  o.scale.setScalar(longueur / Math.max(1e-6, t.x, t.z));
  o.rotation.y = cap + FACE_TRIPO;
  o.position.set(0, 0, 0);
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o);
  const c = b.getCenter(new THREE.Vector3());
  o.position.set(x - c.x, -b.min.y, z - c.z);
}

/** Les gens de la ville : ils se tournent vers l'enfant quand il s'approche et le saluent, puis
 *  reprennent leur pose. salut : quand il pourra de nouveau être salué. */
interface Gens {
  o: THREE.Object3D;
  face: number;
  repos: number;
  gestes: Gestes;
  pres: boolean;
  salut: number;
}
const gens: Gens[] = [];
/** Au-delà, personne ne bouge : on ne le verrait pas. */
const VUE_DES_GENS = 48;
/** Pose un habitant devant chez lui, avec son animation d'attente. face : le quart de tour propre à
 *  ce modèle. Rend l'objet, ou null si le modèle manque. */
async function poserHabitant(id: string, hauteur: number, place: { x: number; z: number; cap: number }, face = 0): Promise<THREE.Object3D | null> {
  const g = await modele(id);
  if (!g) return null;
  const o = g.scene;
  poser(o, 'y', hauteur, place.x, place.z, place.cap + face);
  ville.add(o);
  if (qualite === 'haute') ombrer(o);
  const attente = g.animations.find((a) => /idle/i.test(a.name)) ?? g.animations[0];
  const clips = attente ? [Object.assign(attente.clone(), { name: 'attente' }), ...creerGestes(o, attente, ['saluer', 'applaudir'])] : [];
  const gestes = new Gestes(o, clips);
  gens.push({ o, face: FACE_TRIPO + face, repos: o.rotation.y, gestes, pres: false, salut: 0 });
  gestes.boucle('attente', 0);
  // Chacun commence à un autre moment : ils ne respirent pas tous ensemble.
  if (attente) gestes.avancer((gens.length * 0.73) % attente.duration);
  return o;
}
/** Tourne de a vers b par le plus court chemin. */
const versAngle = (a: number, b: number, part: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * part;
function animerLesGens(dt: number, maintenant: number): void {
  const h = heros.racine.position;
  for (const g of gens) {
    const dx = h.x - g.o.position.x;
    const dz = h.z - g.o.position.z;
    const loin = Math.hypot(dx, dz);
    if (loin > VUE_DES_GENS) continue;
    const pres = loin < 4.5;
    // Il arrive : un signe de la main, pas à chaque passage.
    if (pres && !g.pres && maintenant > g.salut) {
      g.salut = maintenant + 40000;
      g.gestes.unefois('saluer', 0, 0.25);
    }
    g.pres = pres;
    g.o.rotation.y = versAngle(g.o.rotation.y, pres ? Math.atan2(dx, dz) + g.face : g.repos, 1 - Math.exp(-dt * 5));
    g.gestes.avancer(dt);
  }
}
/** Une réussite (des confettis) : il saute de joie, et ceux qui sont tout près applaudissent. Si un
 *  écran couvre la ville, c'est pour quand elle revient. */
let aFeter = 0;
addEventListener('confettis', () => (aFeter = performance.now() + 60000));
function feter(maintenant: number): void {
  if (!aFeter) return;
  if (maintenant < aFeter) {
    heros.geste?.('joie');
    for (const g of gens) if (g.pres) g.gestes.unefois('applaudir', 0, 0.25);
  }
  aFeter = 0;
}

// L'épicerie, au bord de la place, face au centre ; l'épicière devant ; le pommier de l'autre côté.
const EPICERIE = LIEUX.epicerie;
const EPICIERE = LIEUX.epiciere;
const POMMIER = LIEUX.pommier;
const pommesArbre: THREE.Object3D[] = [];
let pommesVisibles = 0;
function montrerPommes(n: number): void {
  pommesVisibles = n;
  pommesArbre.forEach((p, i) => (p.visible = i < n));
}
/** Les forains des stands : leur modèle, et le sens où ils regardent devant leur stand. */
const forainsDesStands = new Map<string, { o: THREE.Object3D; cap: number; face: number }>();
interface Habitant {
  id: string;
  nom: string;
  racine: THREE.Object3D;
  dialogue: string;
}
const habitants: Habitant[] = [];
/** Tout ce dont on peut s'approcher pour agir : habitants, tableau, lieux de piège… */
const points: PointInteret[] = [];

async function peupler(): Promise<void> {
  await dictee.pret;
  const maison = await modele('maison-du-personnage');
  if (maison) {
    poser(maison.scene, 'x', 7.5, LIEUX.maison.x, LIEUX.maison.z, LIEUX.maison.cap);
    ville.add(maison.scene);
    transparence.ajouter(maison.scene);
    obstacles.push({ x: LIEUX.maison.x, z: LIEUX.maison.z, r: 3.6 });
  }
  const o = await poserHabitant('forain-chamboule', 2.2, FORAIN);
  if (o) {
    obstacles.push({ x: FORAIN.x, z: FORAIN.z, r: 0.7 });
    const h: Habitant = { id: 'forain-chamboule', nom: 'Le forain', racine: o, dialogue: 'forain-accueil' };
    habitants.push(h);
    forainsDesStands.set('chamboule', { o, cap: FORAIN.cap, face: 0 });
    points.push({
      verbe: 'Parler',
      nom: h.nom,
      x: o.position.x,
      z: o.position.z,
      // Parler : son accueil, puis son stand ; sa demande du jour a son propre bouton.
      action: () => {
        if (!etat.lus.includes(h.dialogue)) ouvrirDialogue(h);
        else ouvrirStand('chamboule');
      },
      quete: { visible: () => aUneQuete(h.id), action: () => void parlerA(h.id) },
    });
  }
  // L'épicerie, son épicière devant l'étal, et le pommier (tranche 1B).
  const boutique = await modele('epicerie');
  if (boutique) {
    poser(boutique.scene, 'x', 6.5, EPICERIE.x, EPICERIE.z, EPICERIE.cap);
    ville.add(boutique.scene);
    transparence.ajouter(boutique.scene);
  }
  await poserHabitant('epiciere', 2, EPICIERE);
  const arbre = await modele('pommier');
  if (arbre) {
    poser(arbre.scene, 'y', 4.2, POMMIER.x, POMMIER.z, 0.4);
    ville.add(arbre.scene);
    transparence.ajouter(arbre.scene);
    const pomme = await modele('pomme');
    if (pomme) {
      // Trois pommes accrochées au bord du feuillage, côté promenade.
      const b = new THREE.Box3().setFromObject(arbre.scene);
      const t = b.getSize(new THREE.Vector3());
      for (const [a, h] of [[0.2, 0.55], [1.3, 0.68], [-0.9, 0.62]] as const) {
        const p = pomme.scene.clone();
        poser(p, 'y', 0.48, POMMIER.x + Math.sin(a) * t.x * 0.44, POMMIER.z + Math.cos(a) * t.z * 0.44, a);
        p.position.y = b.min.y + t.y * h;
        ville.add(p);
        pommesArbre.push(p);
      }
      montrerPommes(pommesVisibles);
    }
  }
  for (const id of etat.meubles) await poserMeuble(id);
  await poserPaysage();
  const decor = await poserDecor({ ville, obstacles, hiver: HIVER, temps: monde.temps, lampes, transparence, poser });
  animations.push((t, dt) => decor.animer(t, dt));
  await poserFete();
  await poserPotager();
  await poserVerger();
  await poserPepiniere();
  await poserRiviere();
  await poserPoste();
  if (qualite === 'haute') ombrer(ville);
  // Une lampe devant chaque porte.
  for (const [l, d] of [
    [LIEUX.maison, 4.1],
    [LIEUX.epicerie, 3.4],
    [LIEUX.poste, 3],
    [LIEUX.pepiniere, 3.2],
    [DECOR.maisonBleue, 3.3],
    [DECOR.maisonJaune, 3.2],
  ] as const)
    lampes.ajouter({ x: l.x + Math.sin(l.cap) * d, y: 2.3, z: l.z + Math.cos(l.cap) * d, sol: 3 });
  await peuplerLaNature();
}

/** Les bêtes, le chat qu'on caresse, le panneau du carrefour (il ouvre la carte), le sapin des fêtes. */
async function peuplerLaNature(): Promise<void> {
  const ombre = (o: THREE.Object3D): void => {
    if (qualite === 'haute') ombrer(o);
  };
  if (FETES)
    animations.push(
      (
        (n) => (t: number) =>
          n.animer(t, lumiereDuJeu().lampes)
      )(
        await installerNoel(ville, {
          points,
          obstacles,
          etat: () => etat,
          changer: (e) => lieuDeLaVille.changer(e),
          occupe: (oui) => occuper(oui),
          seanceFinie: seanceDuJourEstFinie,
          poser,
          ombres: ombre,
          transparence,
          sapin: DECOR.sapin,
          cadeaux: DECOR.cadeaux,
          bonhomme: HIVER ? DECOR.bonhomme : null,
        }),
      ),
    );
  const q = await installerQuai(ville, {
    points,
    obstacles,
    lampes,
    occupe: (oui) => occuper(oui),
    seanceFinie: seanceDuJourEstFinie,
    libre: () => villePrete && !occupe && !enDialogue && !ecranParDessus && !tourDeRoue && !dansLaMaison && !document.querySelector(ECRANS_PAR_DESSUS),
    enCourse: (oui) => void (sonDuGolem = oui),
    poser,
    ombres: ombre,
  });
  quai = q;
  animations.push((t) => q.animer(t, heros.racine.position));
  const betes = await creerAnimaux(obstacles, DECOR.chat, ombre);
  ville.add(betes.racine);
  animations.push((t, dt) => betes.animer(t, dt, heros.racine.position));
  const minet = betes.chat;
  if (minet) {
    obstacles.push({ x: minet.x, z: minet.z, r: 0.35 });
    points.push({ verbe: noelT.textes.caresser, nom: noelT.textes.chat, x: minet.x, z: minet.z, rayon: 2.8, action: () => minet.caresser() });
  }
  points.push({ verbe: vitrineT.textes.regarder, nom: carteT.titre, x: DECOR.panneau.x, z: DECOR.panneau.z, rayon: 2.8, action: () => void ouvrirLaCarte() });
}
/** Le quai du Golem Express (quai-ville.ts), une fois posé ; et pendant la course, ses sons à lui. */
let quai: Quai | null = null;
let sonDuGolem = false;
/** Ce qui bouge tout seul dans la ville, à chaque image. */
const animations: Array<(t: number, dt: number) => void> = [];

// Le potager, à droite de la maison : quatre parcelles en carré. Chaque parcelle a sa caisse de
// terre, et par-dessus ce qui pousse (pousse, puis légume mûr), échangé quand ça change.
const POTAGER = LIEUX.potager;
const PLACES_PARCELLES = [
  { x: POTAGER.x - 1.25, z: POTAGER.z + 1.25 },
  { x: POTAGER.x + 1.25, z: POTAGER.z + 1.25 },
  { x: POTAGER.x - 1.25, z: POTAGER.z - 1.25 },
  { x: POTAGER.x + 1.25, z: POTAGER.z - 1.25 },
];
const plantes: Array<THREE.Object3D | null> = PLACES_PARCELLES.map(() => null);
const voulues: Array<string | null> = PLACES_PARCELLES.map(() => null);
async function dessinerParcelle(i: number, e: Etape, modeleMur: string | null): Promise<void> {
  const id = e === 'libre' ? null : e === 'mure' ? modeleMur : e === 'pousse' ? 'pousse' : null;
  voulues[i] = id;
  const avant = plantes[i];
  if (avant && avant.userData.id === id) return;
  const g = id ? await modele(id) : null;
  if (voulues[i] !== id) return;
  plantes[i]?.removeFromParent();
  plantes[i] = null;
  const place = PLACES_PARCELLES[i];
  if (!g || !place) return;
  const o = g.scene;
  o.userData.id = id;
  poser(o, 'x', e === 'mure' ? 1.3 : 0.9, place.x, place.z, 0);
  o.position.y += 0.18;
  ville.add(o);
  plantes[i] = o;
  if (qualite === 'haute') ombrer(o);
}
async function poserPotager(): Promise<void> {
  const caisse = await modele('parcelle');
  if (!caisse) return;
  for (const place of PLACES_PARCELLES) {
    const o = caisse.scene.clone();
    poser(o, 'x', 2, place.x, place.z, 0);
    ville.add(o);
  }
}

// Le verger, à gauche de la maison : quatre emplacements de terre. Chaque arbre change de modèle
// en grandissant (jeune arbre, arbuste, fleurs) ; quand il porte ses fruits, on les accroche au
// feuillage (le modèle du fruit s'il existe, sinon son image).
const VERGER = LIEUX.verger;
const PLACES_VERGER = [
  { x: VERGER.x - 2.4, z: VERGER.z + 2.4 },
  { x: VERGER.x + 2.4, z: VERGER.z + 2.4 },
  { x: VERGER.x - 2.4, z: VERGER.z - 2.4 },
  { x: VERGER.x + 2.4, z: VERGER.z - 2.4 },
];
for (const p of PLACES_VERGER) obstacles.push({ x: p.x, z: p.z, r: 0.6 });
const arbresVerger: Array<THREE.Object3D | null> = PLACES_VERGER.map(() => null);
const arbresVoulus: Array<string | null> = PLACES_VERGER.map(() => null);
const imagesFruits = new Map<string, THREE.SpriteMaterial>();
/** Les fruits sur l'arbre : de quel côté (angle) et à quelle hauteur (part de la hauteur de l'arbre). */
const FRUITS_SUR_ARBRE = [
  [0.2, 0.55],
  [1.3, 0.68],
  [-0.9, 0.62],
  [2.5, 0.6],
  [-2.2, 0.7],
  [0.8, 0.8],
] as const;
/** Les modèles d'une étape (le premier qui existe) et la hauteur de l'arbre. */
function modelesDeLEtape(e: EtapeArbre, a: ArbreVendu | null): { ids: string[]; hauteur: number } | null {
  switch (e) {
    case 'libre':
      return null;
    case 'jeune':
      return { ids: ['jeune-arbre', 'pousse'], hauteur: 1.3 };
    case 'arbuste':
      return { ids: ['jeune-arbre', 'pommier'], hauteur: 2.3 };
    case 'fleurs':
      return { ids: ['arbre-cerisier'], hauteur: 3.4 };
    case 'fruits':
      return { ids: [a?.modele ?? 'pommier', 'pommier'], hauteur: 3.4 };
  }
}
async function premierModele(ids: readonly string[]): Promise<GLTF | null> {
  for (const id of ids) {
    const g = await modele(id);
    if (g) return g;
  }
  return null;
}
function imageDuFruit(fruit: string): THREE.SpriteMaterial {
  let m = imagesFruits.get(fruit);
  if (!m) {
    m = new THREE.SpriteMaterial({ map: new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}icones/icone-${fruit}.webp`), transparent: true });
    m.map!.colorSpace = THREE.SRGBColorSpace;
    imagesFruits.set(fruit, m);
  }
  return m;
}
async function dessinerArbre(i: number, e: EtapeArbre, a: ArbreVendu | null): Promise<void> {
  const cle = e === 'libre' ? null : `${e}:${a?.id ?? ''}`;
  arbresVoulus[i] = cle;
  if ((arbresVerger[i]?.userData.cle ?? null) === cle) return;
  const m = modelesDeLEtape(e, a);
  const g = m ? await premierModele(m.ids) : null;
  const fruit3d = e === 'fruits' && a ? await modele(a.fruit) : null;
  if (arbresVoulus[i] !== cle) return;
  arbresVerger[i]?.removeFromParent();
  arbresVerger[i] = null;
  const place = PLACES_VERGER[i];
  if (!g || !m || !place) return;
  const groupe = new THREE.Group();
  const arbre = g.scene;
  poser(arbre, 'y', m.hauteur, place.x, place.z, i * 1.3);
  groupe.add(arbre);
  if (e === 'fruits' && a) {
    const b = new THREE.Box3().setFromObject(arbre);
    const t = b.getSize(new THREE.Vector3());
    for (const [angle, h] of FRUITS_SUR_ARBRE) {
      const x = place.x + Math.sin(angle) * t.x * 0.42;
      const z = place.z + Math.cos(angle) * t.z * 0.42;
      const y = b.min.y + t.y * h;
      if (fruit3d) {
        const o = fruit3d.scene.clone();
        poser(o, 'y', 0.42, x, z, angle);
        o.position.y = y;
        groupe.add(o);
      } else {
        const o = new THREE.Sprite(imageDuFruit(a.fruit));
        o.scale.setScalar(0.5);
        o.position.set(x, y, z);
        groupe.add(o);
      }
    }
  }
  groupe.userData.cle = cle;
  ville.add(groupe);
  transparence.ajouter(groupe);
  arbresVerger[i] = groupe;
  if (qualite === 'haute') ombrer(groupe);
}
/** Les emplacements : un rond de terre retournée, qu'il y ait un arbre ou pas. */
function poserVerger(): Promise<void> {
  const forme = new THREE.CircleGeometry(0.95, 28);
  const bords = forme.getAttribute('position');
  // Un bord un peu irrégulier : c'est de la terre retournée à la bêche.
  for (let i = 1; i < bords.count; i++) {
    const k = 1 + 0.07 * Math.sin(i * 2.1) + 0.05 * Math.sin(i * 0.9 + 1);
    if (i < bords.count - 1) bords.setXY(i, bords.getX(i) * k, bords.getY(i) * k);
    else bords.setXY(i, bords.getX(1), bords.getY(1));
  }
  const matTerre = new THREE.MeshStandardMaterial({ color: 0x8a6243, roughness: 1 });
  if (HIVER) enneiger(matTerre, { seuil: 1.0, force: 0.85 });
  const terre = new THREE.Mesh(forme, matTerre);
  terre.rotation.x = -Math.PI / 2;
  terre.receiveShadow = true;
  for (const p of PLACES_VERGER) {
    const o = terre.clone();
    o.position.set(p.x, 0.035, p.z);
    ville.add(o);
  }
  return Promise.resolve();
}

// La pépinière, à l'est, au bout du petit chemin qui part de la grande route ; le pépiniériste devant.
const PEPINIERE = LIEUX.pepiniere;
const PEPINIERISTE = LIEUX.pepinieriste;
async function poserPepiniere(): Promise<void> {
  const b = await modele('pepiniere');
  if (b) {
    poser(b.scene, 'x', 6.5, PEPINIERE.x, PEPINIERE.z, PEPINIERE.cap);
    ville.add(b.scene);
    transparence.ajouter(b.scene);
    if (qualite === 'haute') ombrer(b.scene);
  }
  await poserHabitant('pepinieriste', 2, PEPINIERISTE);
}

// La rivière et le bois : le ponton au bord du ruisseau, sous le pont ; trois buissons de mûres à
// l'ouest de la place. Sur chaque buisson, autant de grappes que de mûres à cueillir ce jour-là.
const PONTON = LIEUX.ponton;
const grappes: THREE.Object3D[][] = BUISSONS_MURES.map(() => []);
const grappesVoulues: number[] = BUISSONS_MURES.map(() => 0);
function montrerMures(i: number, n: number): void {
  grappesVoulues[i] = n;
  grappes[i]?.forEach((g, k) => (g.visible = k < n));
}
async function poserRiviere(): Promise<void> {
  const ponton = await modele('ponton');
  if (ponton) {
    poser(ponton.scene, 'x', 3.2, PONTON.x, PONTON.z, PONTON.cap);
    ville.add(ponton.scene);
  }
  const buisson = await modele('buisson');
  const mures = await modele('mures');
  BUISSONS_MURES.forEach((b, i) => {
    if (!buisson) return;
    const o = buisson.scene.clone();
    poser(o, 'y', 1.6, b.x, b.z, i * 1.3);
    ville.add(o);
    if (!mures) return;
    // Cinq places de grappes autour du buisson, côté promenade ; on en montre autant que de mûres.
    const boite = new THREE.Box3().setFromObject(o);
    const t = boite.getSize(new THREE.Vector3());
    for (let k = 0; k < 5; k++) {
      const a = -0.2 + k * 0.55;
      const g = mures.scene.clone();
      poser(g, 'y', 0.32, b.x + Math.sin(a) * t.x * 0.47, b.z + Math.cos(a) * t.z * 0.47, a);
      g.position.y = boite.min.y + t.y * (0.35 + (k % 2) * 0.25);
      ville.add(g);
      grappes[i]?.push(g);
    }
    montrerMures(i, grappesVoulues[i] ?? 0);
  });
}

// La poste, à l'ouest de la place, face à l'épicerie ; la postière devant sa porte.
const POSTE = LIEUX.poste;
const POSTIERE = LIEUX.postiere;
async function poserPoste(): Promise<void> {
  const batiment = await modele('poste');
  if (batiment) {
    poser(batiment.scene, 'x', 6, POSTE.x, POSTE.z, POSTE.cap);
    ville.add(batiment.scene);
    transparence.ajouter(batiment.scene);
  }
  await poserHabitant('postiere', 2.1, POSTIERE);
}

// Les grands projets : chaque lieu a sa place ; on y voit le chantier, puis le bâtiment construit
// et son habitant devant la porte.
const LIEUX_PROJETS: Record<string, { x: number; z: number; cap: number }> = { boulangerie: LIEUX.boulangerie };
let chantier: THREE.Object3D | null = null;
async function montrerChantier(id: string | null): Promise<void> {
  chantier?.removeFromParent();
  chantier = null;
  const lieu = id ? LIEUX_PROJETS[id] : undefined;
  const g = lieu ? await modele('chantier') : null;
  if (!g || !lieu) return;
  chantier = g.scene;
  poser(chantier, 'x', 5.5, lieu.x, lieu.z, lieu.cap);
  ville.add(chantier);
  transparence.ajouter(chantier);
  if (qualite === 'haute') ombrer(chantier);
}
async function montrerLieu(id: string): Promise<void> {
  const lieu = LIEUX_PROJETS[id];
  const p = projets.projets.find((x) => x.id === id);
  if (!lieu || !p) return;
  const batiment = await modele(p.modele);
  if (batiment) {
    // La vitrine du modèle est à l'arrière : un demi-tour la met face à la caméra.
    poser(batiment.scene, 'x', 6, lieu.x, lieu.z, Math.PI + lieu.cap);
    ville.add(batiment.scene);
    transparence.ajouter(batiment.scene);
    if (qualite === 'haute') ombrer(batiment.scene);
  }
  const devant = { x: lieu.x + 2.4, z: lieu.z + 3.6, cap: -0.3 };
  if (await poserHabitant(p.habitant.modele, 2.1, devant)) obstacles.push({ x: devant.x, z: devant.z, r: 0.6 });
}
function annoncerEnVille(texte: string): void {
  const b = Object.assign(document.createElement('p'), { className: 'bulle-ville', textContent: texte });
  document.body.append(b);
  setTimeout(() => b.remove(), 4000);
}

// Le paysage : les arbres en bosquets, le pont sur la rivière, le portail de la fête foraine.
async function poserPaysage(): Promise<void> {
  const places = placesDesArbres(ABORDS);
  const sortes: Array<[string, number]> = [
    ['arbre-chene', 6.2],
    ['arbre-sapin', 7.5],
    ['arbre-cerisier', 4.6],
  ];
  for (const [i, [id, hauteur]] of sortes.entries()) {
    const g = await modele(id);
    const ici = places.filter((p) => p.sorte === i);
    if (g && ici.length) {
      const bois = planterArbres(g, hauteur, ici);
      ville.add(bois);
      transparence.ajouterArbres(bois);
    }
    for (const p of ici) obstacles.push({ x: p.x, z: p.z, r: 0.7 * p.taille });
  }
  const pont = await modele('pont');
  if (pont) {
    poserCentre(pont.scene, 9.5, LIEUX.pont.x, LIEUX.pont.z, LIEUX.pont.cap);
    // Le modèle est très bombé (2,4 m) : aplati de moitié, on le monte et le descend sans peine.
    pont.scene.scale.y *= 0.5;
    pont.scene.updateMatrixWorld(true);
    pont.scene.position.y -= new THREE.Box3().setFromObject(pont.scene).min.y;
    // Le tablier, mesuré sur le modèle : l'enfant monte et descend en traversant.
    profilPont = mesurerPont(pont.scene);
    ville.add(pont.scene);
  }
  const tour = await modele('tour-des-lettres');
  if (tour) {
    poser(tour.scene, 'y', 7, LIEUX.tour.x, LIEUX.tour.z, LIEUX.tour.cap);
    ville.add(tour.scene);
    transparence.ajouter(tour.scene);
  }
  const portail = await modele('portail-fete');
  if (portail) {
    poserCentre(portail.scene, 7.5, LIEUX.portailFete.x, LIEUX.portailFete.z, LIEUX.portailFete.cap);
    ville.add(portail.scene);
    transparence.ajouter(portail.scene);
  }
}

// La fête foraine : les stands et leurs forains, les manèges, la grande roue.
async function poserFete(): Promise<void> {
  for (const [id, s] of Object.entries(FETE.stands)) {
    const stand = await modele(`stand-${id}`);
    if (stand) {
      poserCentre(stand.scene, 5, s.x, s.z, s.cap + FACE_DECOR);
      ville.add(stand.scene);
      transparence.ajouter(stand.scene);
    }
    obstacles.push({ x: s.x, z: s.z, r: 2.3 });
    if (id === 'chamboule') continue;
    const p = devantLeStand(s);
    const face = FACE_FORAINS[id] ?? 0;
    const o = await poserHabitant(`forain-${id}`, 2.1, p, face);
    if (o) forainsDesStands.set(id, { o, cap: p.cap, face });
  }
  const tailles: Record<string, [string, number]> = { autos: ['autos-tamponneuses', 9], trampoline: ['trampoline', 6.5], glaces: ['palais-glaces', 7], chaises: ['chaises-volantes', 8.5] };
  for (const [id, m] of Object.entries(FETE.maneges)) {
    const [fichier, longueur] = tailles[id] ?? ['', 0];
    const g = await modele(fichier);
    if (g) {
      poserCentre(g.scene, longueur, m.x, m.z, m.cap);
      ville.add(g.scene);
      transparence.ajouter(g.scene);
    }
    obstacles.push({ x: m.x, z: m.z, r: longueur / 2.4 });
  }
  for (const d of FETE.deco) {
    const g = await modele(d.modele);
    if (g) {
      poserCentre(g.scene, d.longueur, d.x, d.z, d.cap + FACE_DECOR);
      ville.add(g.scene);
      transparence.ajouter(g.scene);
    }
    obstacles.push({ x: d.x, z: d.z, r: d.r });
  }
  // Les lampadaires de l'allée, et les fanions tendus entre eux : en travers de l'allée, et le
  // long de chaque côté.
  const lampe = await modele('lampadaire');
  const HAUT = 3.7;
  for (const l of FETE.lampadaires) {
    if (lampe) {
      const o = lampe.scene.clone();
      poser(o, 'y', 4.3, l.x, l.z, 0);
      ville.add(o);
    }
    obstacles.push({ x: l.x, z: l.z, r: 0.35 });
    lampes.ajouter({ x: l.x, y: 4, z: l.z, sol: 4 });
  }
  const L = FETE.lampadaires.map((l) => new THREE.Vector3(l.x, HAUT, l.z));
  const fils: Array<[THREE.Vector3, THREE.Vector3]> = [];
  for (let i = 0; i + 1 < L.length; i += 2) fils.push([L[i]!, L[i + 1]!]);
  for (let i = 0; i + 2 < L.length; i++) fils.push([L[i]!, L[i + 2]!]);
  ville.add(guirlandes(fils));
  const roue = await modele('grande-roue');
  if (roue) {
    poserCentre(roue.scene, 12, FETE.roue.x, FETE.roue.z, FETE.roue.cap);
    ville.add(roue.scene);
    transparence.ajouter(roue.scene);
    // En construction, la roue sort de terre : tout ce qui dépasse la hauteur du chantier est
    // coupé (un plan de coupe, ombres comprises).
    renderer.localClippingEnabled = true;
    roue.scene.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      const liste = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of liste) {
        mat.clippingPlanes = [coupeRoue];
        mat.clipShadows = true;
      }
    });
    const b = new THREE.Box3().setFromObject(roue.scene);
    boiteRoue.copy(b);
  }
  obstacles.push({ x: FETE.roue.x, z: FETE.roue.z, r: 4 });
  await poserHabitant('forain-roue', 2.1, FORAIN_ROUE, Math.PI / 2);
  obstacles.push({ x: FORAIN_ROUE.x, z: FORAIN_ROUE.z, r: 0.6 });
  majFete();
  if (qualite === 'haute') ombrer(ville);
}

// --- La grande roue : chantier, forains qui viennent aider, tour de roue ------------------------
const coupeRoue = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);
const boiteRoue = new THREE.Box3();
/** La part de la roue construite (0 à 1), et celle vers laquelle elle monte doucement. */
let partRoue = 1;
let partVoulue = 1;
const roueConstruite = (): boolean => etat.attraction.construites.includes('grande-roue');
const aujourdhuiVille = (): string => jourDe(new Date());

/** Replace les forains (à leur stand, ou à la roue s'ils ont fini) et règle la hauteur du chantier. */
function majFete(festif = false): void {
  const jour = aujourdhuiVille();
  const chantier = etat.attraction.enCours === 'grande-roue' && chantierOuvert(etat.attraction, jour);
  partVoulue = roueConstruite() || !chantier ? 1 : 0.3 + (0.55 * etapesVisibles(etat.attraction, jour)) / ETAPES;
  if (!festif) partRoue = partVoulue;
  let rang = 0;
  for (const [id, { o, cap, face }] of forainsDesStands) {
    const s = FETE.stands[id as keyof typeof FETE.stands];
    const aide = chantier && standFini(id as keyof typeof FETE.stands);
    const p = aide ? (AIDES_ROUE[rang++] ?? devantLeStand(s)) : devantLeStand(s);
    o.position.x = p.x;
    o.position.z = p.z;
    o.rotation.y = (aide ? p.cap : cap) + FACE_TRIPO + face;
    const quelquun = gens.find((g) => g.o === o);
    if (quelquun) quelquun.repos = o.rotation.y;
    // Le bouton « Parler » du forain du chamboule le suit.
    if (id === 'chamboule') {
      const point = points.find((x) => x.nom === 'Le forain' && x.verbe === 'Parler');
      if (point) Object.assign(point, { x: p.x, z: p.z });
    }
  }
  // Un forain a peut-être fini des devoirs du jour : la séance le montre.
  majSeance();
}
function animerRoue(dt: number): void {
  if (boiteRoue.isEmpty()) return;
  if (partRoue < partVoulue) partRoue = Math.min(partVoulue, partRoue + dt / 3);
  // 1 : rien n'est coupé.
  coupeRoue.constant = partRoue >= 1 ? 1000 : boiteRoue.min.y + (boiteRoue.max.y - boiteRoue.min.y) * partRoue;
}

/** Un tour de grande roue : la caméra monte avec une nacelle et fait le tour, face à la ville. */
let tourDeRoue: { debut: number; fini: () => void } | null = null;
const DUREE_TOUR = 28;
function faireUnTour(): Promise<void> {
  occupe = true;
  commandes.actives = false;
  ui.interagir.hidden = true;
  const descendre = document.body.appendChild(Object.assign(document.createElement('button'), { className: 'bouton-secondaire descendre-roue', type: 'button', textContent: 'Descendre' }));
  return new Promise((ok) => {
    const fini = (): void => {
      tourDeRoue = null;
      descendre.remove();
      occupe = false;
      commandes.actives = true;
      ok();
    };
    descendre.addEventListener('click', fini);
    musique.demarrer('roue');
    tourDeRoue = { debut: horloge.getElapsed(), fini };
  });
}
/** « Réduire les animations » (réglage de la tablette) : pas de tour qui fait tourner la caméra,
 *  mais une vue fixe du haut de la roue, plus courte. */
const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)');
function cameraDuTour(t: number): void {
  if (!tourDeRoue || boiteRoue.isEmpty()) return;
  const duree = mouvementReduit.matches ? 10 : DUREE_TOUR;
  const ecoule = (t - tourDeRoue.debut) / duree;
  if (ecoule >= 1) return tourDeRoue.fini();
  const u = mouvementReduit.matches ? 0.5 : ecoule;
  const taille = boiteRoue.getSize(new THREE.Vector3());
  const centre = boiteRoue.getCenter(new THREE.Vector3());
  const r = taille.y * 0.42;
  // La roue tourne dans le plan où elle est la plus large.
  const a = u * Math.PI * 2;
  const horizontal = taille.x > taille.z ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
  const p = centre.clone().addScaledVector(horizontal, Math.sin(a) * r);
  p.y = centre.y - Math.cos(a) * r + 0.5;
  // Un peu devant la roue, côté ville, pour ne pas voir l'intérieur de la nacelle ; on regarde la
  // ville (la place est en 0, 0).
  const versVille = new THREE.Vector3(-centre.x, 0, -centre.z).normalize();
  const devant = taille.x > taille.z ? new THREE.Vector3(0, 0, Math.sign(versVille.z) || 1) : new THREE.Vector3(Math.sign(versVille.x) || 1, 0, 0);
  p.addScaledVector(devant, 1.6);
  camera.position.copy(p);
  camera.lookAt(p.x + versVille.x * 40, p.y * 0.35, p.z + versVille.z * 40);
}

// Les meubles gagnés, devant la maison, de part et d'autre de l'allée.
const PLACES_MEUBLES = [
  { x: -3.6, z: 6, cap: 0.5 },
  { x: 3.6, z: 6, cap: -0.5 },
  { x: -5.8, z: 3.6, cap: 1.2 },
  { x: 5.8, z: 3.6, cap: -1.2 },
  { x: -3.2, z: 8.8, cap: 0.3 },
  { x: 3.2, z: 8.8, cap: -0.3 },
].map((p) => ({ x: LIEUX.maison.x + p.x, z: LIEUX.maison.z + p.z, cap: p.cap }));
async function poserMeuble(id: string): Promise<void> {
  const rang = etat.meubles.indexOf(id);
  const place = PLACES_MEUBLES[rang];
  const m = meubles.meubles.find((x) => x.id === id);
  const g = await modele(id);
  if (!place || !m || !g) return;
  poser(g.scene, 'y', m.hauteur, place.x, place.z, place.cap);
  ville.add(g.scene);
  obstacles.push({ x: place.x, z: place.z, r: 0.7 });
  if (qualite === 'haute') ombrer(g.scene);
}

// --- Le personnage de l'enfant ------------------------------------------------------------------
interface Heros {
  racine: THREE.Object3D;
  /** pas : 0 arrêté, 1 à fond. */
  animer(temps: number, pas: number, salut: number): void;
  /** Change de tenue (un autre modèle du héros), sans bouger. */
  habiller?(g: GLTF): void;
  /** Un petit geste joué une fois, s'il est arrêté. */
  geste?(nom: NomDeGeste, duree?: number): void;
}

/** Chaque tenue complète est un modèle Tripo (content/modeles/modeles.json, champ « tenue »).
 *  On prend celui dont la tenue correspond le mieux à ce que l'enfant porte ; sinon « enfant ».
 *  Ce qu'il porte vient de la garde-robe de la sauvegarde de la fête (les lots gagnés) ; avant
 *  qu'elle soit lue, la tenue de départ. « ?essai&porte=chapeau-casquette,objet-sac » pour essayer. */
function modeleDeLaTenue(porteActuel: Readonly<Record<string, string>> = garderobeNeuve().porte, secours = true): string {
  const porte: Record<string, string> = { ...porteActuel };
  const essai = adresse.has('essai') ? adresse.get('porte') : null;
  if (essai !== null) {
    for (const champ of Object.keys(porte)) if (champ !== 'haut' && champ !== 'chaussures') porte[champ] = 'rien';
    for (const id of essai.split(',')) {
      const champ = id.split('-')[0] ?? '';
      if (champ in porte) porte[champ] = id;
    }
  }
  // Le chapeau se voit le plus : on garde les modèles qui ont le même (« enfant » n'en a pas), puis
  // celui qui a le plus de choses en commun avec ce que l'enfant porte. Un chapeau gagné dans le jeu
  // d'avant qui n'a pas encore de modèle : la tenue de départ.
  const heros = (catalogue.modeles as Array<{ id: string; tenue?: Record<string, string> }>).filter((m) => m.id === 'enfant' || m.tenue);
  const memeChapeau = heros.filter((m) => (m.tenue?.chapeau ?? 'rien') === (porte.chapeau ?? 'rien'));
  if (!memeChapeau.length) return secours ? modeleDeLaTenue(garderobeNeuve().porte, false) : 'enfant';
  const communs = (m: { tenue?: Record<string, string> }): number => Object.entries(m.tenue ?? {}).filter(([champ, id]) => porte[champ] === id).length;
  return memeChapeau.reduce((a, b) => (communs(b) > communs(a) ? b : a)).id;
}

/** Le personnage modélisé par Tripo : il attend, marche ou court selon la poussée du joystick. */
function herosTripo(g: GLTF): Heros {
  const racine = new THREE.Group();
  ville.add(racine);
  let corps = new THREE.Object3D();
  let gestes = new Gestes(corps, []);
  let enCours = '';
  const habiller = (h: GLTF): void => {
    gestes.melangeur.stopAllAction();
    racine.remove(corps);
    corps = h.scene;
    const clips: THREE.AnimationClip[] = [];
    const clip = (nom: string, motif: RegExp, retoucher = (c: THREE.AnimationClip): THREE.AnimationClip => c.clone()): void => {
      const c = h.animations.find((x) => motif.test(x.name));
      if (c) clips.push(Object.assign(retoucher(c), { name: nom }));
    };
    clip('attente', /idle/i);
    clip('marche', /walk/i);
    clip('course', /run/i, boucler);
    clips.push(...creerGestes(corps, clips[0], ['joie', 'ramasser', 'saluer']));
    poser(corps, 'y', 1.75, 0, 0, 0);
    if (qualite === 'haute') ombrer(corps);
    racine.add(corps);
    gestes = new Gestes(corps, clips);
    enCours = 'attente';
    gestes.boucle('attente', 0);
  };
  habiller(g);
  let avant = 0;
  return {
    racine,
    habiller,
    geste(nom, duree) {
      if (enCours === 'attente') gestes.unefois(nom, duree);
    },
    animer(temps, pas) {
      const dt = Math.min(0.1, Math.max(0, temps - avant));
      avant = temps;
      // Entre marche et course, un peu de marge : un pouce qui tremble ne fait pas changer sans arrêt.
      const seuil = enCours === 'course' ? 0.7 : 0.8;
      const voulue = pas < 0.08 ? 'attente' : pas <= seuil || !gestes.a('course') ? 'marche' : 'course';
      if (voulue !== enCours) {
        enCours = voulue;
        gestes.boucle(voulue, 0.25);
      }
      // Les pieds suivent la vitesse : pas de glissade quand on avance doucement.
      gestes.allure('marche', 0.6 + pas * 0.7);
      gestes.avancer(dt);
    },
  };
}

// Tout ce que la ville montre au départ est demandé d'un coup, le personnage d'abord ; la barre de
// l'écran d'attente avance avec les modèles reçus.
let tenueDuHeros = modeleDeLaTenue();
const barreAttente = document.querySelector<HTMLElement>('#attente .attente-barre span');
void precharger(
  [
    tenueDuHeros,
    ...['maison-du-personnage', 'epicerie', 'epiciere', 'poste', 'postiere', 'pepiniere', 'pepinieriste', 'pommier', 'pomme', 'parcelle', 'ponton', 'buisson', 'mures'],
    ...['arbre-chene', 'arbre-sapin', 'arbre-cerisier', 'pont', 'maman-ourse', 'ourson'],
    ...['portail-fete', 'grande-roue', 'forain-roue', 'lampadaire', 'autos-tamponneuses', 'trampoline', 'palais-glaces', 'chaises-volantes'],
    ...Object.keys(FETE.stands).flatMap((id) => [`stand-${id}`, `forain-${id}`]),
    ...FETE.deco.map((d) => d.modele),
    ...['interieur-lit', 'interieur-armoire', 'interieur-table', 'tour-des-lettres', 'tortue', 'tortue-objets'],
    ...MODELES_DU_DECOR,
    ...MODELES_DE_LA_DICTEE,
    ...MODELES_ANIMAUX,
    ...(FETES ? MODELES_NOEL : []),
  ],
  (fait, total) => {
    if (barreAttente) barreAttente.style.scale = `${fait / total} 1`;
  },
);
const glbEnfant = (await modele(tenueDuHeros)) ?? (await modele('enfant'));
const heros: Heros = glbEnfant
  ? herosTripo(glbEnfant)
  : creerPersonne(atelier, ville, {
      maillot: 'maillot',
      pantalon: 0xc79a6b,
      cheveux: 0xe08a3c,
      tenue: 0,
      objets: true,
      accessoires: garderobeNeuve().porte,
      peau: 0xfadcc6,
    });
const etat = await chargerEtat();
// La partie n'a pas pu être lue : le jeu tourne quand même, mais n'enregistre rien (pour ne pas
// écraser la vraie partie), et un bandeau le dit.
if (sauvegardeEnLectureSeule()) {
  const b = document.createElement('p');
  b.className = 'bandeau-essai bandeau-lecture-seule';
  b.textContent = 'Ta partie n’a pas pu être chargée : rien n’est enregistré. Demande à un adulte de fermer puis rouvrir le jeu.';
  document.body.append(b);
}
// La liste de dictée de la semaine arrive avec le jeu (MiniVille remplace Dictée-Blocs).
{
  const installee = installerListeDeLaSemaine(etat.dictee, listeDicteeDuJeu, aujourdhuiVille());
  if (installee !== etat.dictee) {
    etat.dictee = installee;
    void sauverEtat(etat);
  }
}
heros.racine.position.set(etat.position.x, 0.06, etat.position.z);
retenirPrenomEcrit(etat.prenom);
/** L'enfant est dans sa maison (il y était peut-être en quittant le jeu). */
let dansLaMaison = dedans(etat.position.x, etat.position.z);
heros.racine.rotation.y = etat.position.cap;

let animerHerbe: (t: number) => void = () => {};
if (qualite === 'haute') {
  const libre = (x: number, z: number): boolean => !occupeMonde(x, z, ABORDS);
  const herbe = semerGazon(libre, HIVER ? 3500 : 20000, { x: 42, zMin: -45, zMax: 40 }, HIVER);
  const loin = semerGazon((x, z) => (Math.abs(x) > 42 || z < -45 || z > 40) && libre(x, z), HIVER ? 1500 : 9000, { x: BORDS.xMax, zMin: BORDS.zMin, zMax: BORDS.zMax }, HIVER);
  herbe.racine.add(loin.racine);
  ville.add(herbe.racine);
  animerHerbe = (t) => {
    herbe.animer(t);
    loin.animer(t);
  };
}

// --- Le dialogue : l'enfant lit seul, sans voix -----------------------------------------------
const ui = {
  interagir: el<HTMLButtonElement>('interagir'),
  interagirMot: document.querySelector<HTMLSpanElement>('#interagir .interagir-mot') as HTMLSpanElement,
  interagirTexte: el<HTMLSpanElement>('interagir-texte'),
  interagirPicto: document.querySelector<HTMLSpanElement>('#interagir .interagir-picto') as HTMLSpanElement,
  dialogue: el<HTMLElement>('dialogue'),
  nom: el<HTMLParagraphElement>('dialogue-nom'),
  texte: el<HTMLParagraphElement>('dialogue-texte'),
  fermer: el<HTMLButtonElement>('dialogue-fermer'),
};
const commandes = creerCommandes(el('zone-joystick'), el('joystick'), el('zone-regard'));
commandes.actives = true;

let proche: PointInteret | null = null;
let enDialogue: Habitant | null = null;
let occupe = false;

function ouvrirDialogue(h: Habitant): void {
  const d = dialogues.dialogues.find((x) => x.id === h.dialogue);
  if (!d) return;
  enDialogue = h;
  commandes.actives = false;
  ui.interagir.hidden = true;
  ui.nom.textContent = h.nom;
  ui.texte.textContent = ponctuationCollee(avecPrenom(d.texte));
  ui.dialogue.hidden = false;
}

ui.fermer.addEventListener('click', () => {
  if (enDialogue && !etat.lus.includes(enDialogue.dialogue)) etat.lus.push(enDialogue.dialogue);
  enDialogue = null;
  ui.dialogue.hidden = true;
  commandes.actives = true;
  void sauverEtat(etat);
});
// « Parler » : si l'habitant a une quête pour l'enfant (une demande, une lettre), on choisit
// ensuite entre « Quête » et « Discuter » ; sinon, on discute tout de suite.
const choixParler = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'choix-parler', hidden: true }));
const boutonQuete = Object.assign(document.createElement('button'), { type: 'button', className: 'interagir-quete' });
boutonQuete.innerHTML = '<span class="interagir-quete-signe" aria-hidden="true">!</span><span class="interagir-mot">Quête</span>';
const boutonDiscuter = Object.assign(document.createElement('button'), { type: 'button', className: 'interagir-discuter' });
boutonDiscuter.append(picto('parler'), Object.assign(document.createElement('span'), { className: 'interagir-mot', textContent: 'Discuter' }));
choixParler.append(boutonQuete, boutonDiscuter);
let choixPour: PointInteret | null = null;
ui.interagir.addEventListener('click', () => {
  // Un habitant dit bonjour (sa voix enregistrée), avant le choix ou la conversation.
  if (proche) saluerHabitant(proche.nom);
  // Un verbe de cueillette ou de jardin : il se penche.
  if (proche && /cueill|ramass|récolt|plant|arros/i.test(proche.verbe)) heros.geste?.('ramasser');
  if (proche?.quete?.visible()) {
    bruitage.touche();
    choixPour = proche;
    choixParler.hidden = false;
    ui.interagir.hidden = true;
    return;
  }
  proche?.action();
});
boutonQuete.addEventListener('click', () => {
  bruitage.touche();
  choixParler.hidden = true;
  choixPour?.quete?.action();
});
boutonDiscuter.addEventListener('click', () => {
  bruitage.touche();
  choixParler.hidden = true;
  choixPour?.action();
});

// Le branchement commun des lieux de la ville : ils lisent l'état, le changent (enregistré aussitôt),
// et occupent l'enfant (les commandes se coupent) le temps d'une activité.
function occuper(oui: boolean): void {
  occupe = oui;
  commandes.actives = !oui;
  ui.interagir.hidden = true;
}
const lieuDeLaVille = {
  etat: (): EtatVille => etat,
  changer: (e: EtatVille): void => {
    Object.assign(etat, e);
    void sauverEtat(etat);
  },
  occupe: occuper,
};

const dictee = installerDictee({
  ville,
  obstacles,
  points,
  dictee: () => etat.dictee,
  changer: (d) => {
    etat.dictee = d;
    void sauverEtat(etat);
    majSeance();
  },
  occupe: occuper,
  pose: (o) => transparence.ajouter(o),
  // Les écritures partent tout de suite, sans attendre la fin de la séance.
  apres: () => void echanger(),
});

// Les devoirs envoyés aujourd'hui (la fête foraine) : la première étape de la séance, ce jour-là.
sourceDesDevoirs(avanceeDevoirs);
installerDemandes({
  ...lieuDeLaVille,
  noms: { 'forain-chamboule': 'Le forain', epiciere: epicerie.textes.nom, postiere: posteT.textes.nom },
  poserMeuble: (id) => void poserMeuble(id),
  apresUnChangement: rafraichirHud,
  envoiPossible,
  envoyer: () => envoyerEtAttendre(),
  ouvrirSeance: () => void ouvrirLaSeance(),
});

installerJardin({
  points,
  ...lieuDeLaVille,
  apresUnChangement: rafraichirHud,
  places: PLACES_PARCELLES,
  dessiner: (i, e, mur) => void dessinerParcelle(i, e, mur),
});

installerVerger({
  points,
  ...lieuDeLaVille,
  apresUnChangement: rafraichirHud,
  places: PLACES_VERGER,
  dessiner: (i, e, a) => void dessinerArbre(i, e, a),
});

installerPepiniere({ points, ...lieuDeLaVille, pepinieriste: PEPINIERISTE });

/** Refait le petit visage de la barre du haut (branché une fois la ville prête). */
let refaireLePortrait: (() => void) | null = null;
/** Le héros met la tenue de sa garde-robe (celle de la sauvegarde de la fête, une fois lue). */
async function rhabiller(): Promise<void> {
  const id = modeleDeLaTenue((sauvegardeDuJeu() as ReturnType<typeof sauvegardeDuJeu> | undefined)?.garderobe.porte);
  if (id === tenueDuHeros || !heros.habiller) return;
  const g = await modele(id);
  if (!g) return;
  tenueDuHeros = id;
  heros.habiller(g);
  refaireLePortrait?.();
}
// --- L'ourson perdu : maman ourse à l'orée du bois, l'ourson (endormi au bord de l'étang, puis qui
// suit l'enfant, puis près de sa maman), et des empreintes là où la trace en cours mène.
const PLACES_OURSON: Record<string, { x: number; z: number }> = {
  poste: { x: -19.6, z: 4.7 },
  epicerie: { x: 25.4, z: 10.5 },
  pont: { x: LIEUX.pont.x, z: LIEUX.pont.z },
  pommier: { x: LIEUX.pommier.x + 2.4, z: LIEUX.pommier.z + 1.8 },
  ponton: { x: LIEUX.ponton.x, z: LIEUX.ponton.z },
};
const TRACES_OURSON = oursonT.etapes.length;
const glbMaman = await modele('maman-ourse');
if (glbMaman) {
  poser(glbMaman.scene, 'y', 1.9, LIEUX.ourse.x, LIEUX.ourse.z, LIEUX.ourse.cap);
  if (qualite === 'haute') ombrer(glbMaman.scene);
  ville.add(glbMaman.scene);
  obstacles.push({ x: LIEUX.ourse.x, z: LIEUX.ourse.z, r: 0.9 });
}
const corpsOurson = (await modele('ourson'))?.scene ?? null;
let basOurson = 0;
if (corpsOurson) {
  poser(corpsOurson, 'y', 0.8, 0, 0, 0);
  basOurson = corpsOurson.position.y;
  if (qualite === 'haute') ombrer(corpsOurson);
  ville.add(corpsOurson);
}
/** Des empreintes de pattes qui mènent au lieu de la trace en cours. */
const empreintes = new THREE.Group();
{
  const patte = new THREE.CircleGeometry(0.09, 10).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x5a3b24, transparent: true, opacity: 0.55, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(patte, mat);
    p.scale.set(1, 1, 1.35);
    p.position.set(i % 2 ? 0.16 : -0.16, 0, -i * 0.42);
    empreintes.add(p);
  }
  empreintes.visible = false;
  ville.add(empreintes);
}
function majOurson(): void {
  const o = etat.ourson;
  const lieu = oursonT.etapes[o.etape]?.lieu;
  const cible = lieu ? PLACES_OURSON[lieu] : undefined;
  empreintes.visible = !!cible && lieu !== 'ponton';
  if (cible) {
    // Elles arrivent sur le lieu en venant de la place.
    const a = Math.atan2(cible.x, cible.z);
    empreintes.position.set(cible.x, sol(cible.x, cible.z) + 0.03, cible.z);
    empreintes.rotation.y = a;
  }
  if (!corpsOurson) return;
  corpsOurson.visible = o.etape >= TRACES_OURSON - 1;
  if (o.etape === TRACES_OURSON - 1) {
    corpsOurson.position.set(PLACES_OURSON.ponton!.x, corpsOurson.position.y, PLACES_OURSON.ponton!.z);
    corpsOurson.rotation.y = LIEUX.ponton.cap + FACE_TRIPO;
  } else if (o.etape > TRACES_OURSON) {
    corpsOurson.position.set(LIEUX.ourse.x + 1.4, corpsOurson.position.y, LIEUX.ourse.z + 0.6);
    corpsOurson.rotation.y = LIEUX.ourse.cap + FACE_TRIPO;
  }
}
/** L'ourson retrouvé suit l'enfant, un peu derrière lui (pas dans la maison). */
function suivreOurson(dt: number): void {
  if (!corpsOurson || etat.ourson.etape !== TRACES_OURSON) return;
  corpsOurson.visible = !dansLaMaison;
  if (dansLaMaison) return;
  const h = heros.racine;
  const vx = h.position.x - Math.sin(h.rotation.y) * 1.6 - corpsOurson.position.x;
  const vz = h.position.z - Math.cos(h.rotation.y) * 1.6 - corpsOurson.position.z;
  const d = Math.hypot(vx, vz);
  // Trop loin (l'enfant est entré dans la maison, ou a pris la carte) : il le rejoint d'un coup.
  const k = d > 12 ? 1 : Math.min(1, dt * 3);
  corpsOurson.position.x += vx * k;
  corpsOurson.position.z += vz * k;
  corpsOurson.position.y = basOurson + sol(corpsOurson.position.x, corpsOurson.position.z);
  if (d > 0.15) corpsOurson.rotation.y = Math.atan2(vx, vz) + FACE_TRIPO;
}
majOurson();
installerOurson({
  points,
  ...lieuDeLaVille,
  apresUnChangement: rafraichirHud,
  maman: LIEUX.ourse,
  places: PLACES_OURSON,
  majScene: majOurson,
});

// --- Le trésor de Rose : la quête, puis la petite tortue (tortue-ville.ts) ---------------------------
/** Une petite scène filmée : la caméra va où on lui dit, et la ville continue de vivre derrière. */
function filmer(image: ((dt: number, t: number, camera: THREE.PerspectiveCamera) => void) | null): void {
  auManege = image && ((dt, t) => {
    heros.animer(t, 0, 0);
    if (!dansLaMaison) {
      neige?.animer(dt, t, camera.position);
      monde.animer(t);
      animerHerbe(t);
      for (const a of animations) a(t, dt);
    }
    if (neige) neige.racine.visible = !dansLaMaison;
    image(dt, t, camera);
    transparence.suivre(null, camera.position, dt);
    if (qualite === 'haute') {
      soleilSur(heros.racine.position.x, heros.racine.position.z);
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
  });
  // La caméra revient d'un coup derrière l'enfant.
  if (!image) camera.position.copy(suivi.pose(heros.racine, 0).position);
}
const tortue = await installerTortue({
  ville,
  points,
  obstacles,
  ...lieuDeLaVille,
  apresUnChangement: rafraichirHud,
  hiver: HIVER,
  ombres: (o) => {
    if (qualite === 'haute') ombrer(o);
  },
  dansLaMaison: () => dansLaMaison,
  heros: heros.racine,
  sol: (x, z) => (dedans(x, z) ? 0.02 : sol(x, z)),
  filmer,
  places: {
    pommier: { x: LIEUX.pommier.x - 0.9, z: LIEUX.pommier.z + 2.1, cap: -0.3 },
    pont: { x: LIEUX.pont.x + 1.1, z: LIEUX.pont.z - 0.7, cap: 0.3 },
    tour: { ...devantLeStand({ x: LIEUX.tour.x, z: LIEUX.tour.z, cap: LIEUX.tour.cap + 0.6 }, 3), cap: LIEUX.tour.cap },
    epicerie: { x: 27.2, z: 11.2, cap: -0.3 },
    palais: { ...devantLeStand({ ...FETE.maneges.glaces, cap: FETE.maneges.glaces.cap + 0.35 }, 5), cap: FETE.maneges.glaces.cap },
  },
  moulin: DECOR.moulin,
  maison: LIEUX.maison,
  epreuve: epreuveDeRose,
  palais: palaisDeRose,
  palaisFerme,
  // Une seule chose à la fois : la lettre n'apparaît qu'après la Gazette du jour.
  peutCommencer: () => gazetteLue() || adresse.has('essai'),
  nomAliment: (id) => nomDe(id).nom,
  annoncer: annoncerEnVille,
});

installerVitrine({
  points,
  ...lieuDeLaVille,
  garderobe: () => (sauvegardeDuJeu() as ReturnType<typeof sauvegardeDuJeu> | undefined)?.garderobe ?? garderobeNeuve(),
  changerGarderobe: (g) => modifierLeJeu((s) => void (s.garderobe = g)),
  seanceFinie: seanceDuJourEstFinie,
  poserMeuble: (id) => void poserMeuble(id),
  rhabiller: () => void rhabiller(),
  vitrine: devantLeStand(FETE.vitrine, 2.4),
  armoire: { x: INTERIEUR.x + 2.9, z: INTERIEUR.z - 1.5 },
  dansLaMaison: () => dansLaMaison,
});

installerRiviere({
  points,
  ...lieuDeLaVille,
  apresUnChangement: rafraichirHud,
  ponton: PONTON,
  buissons: BUISSONS_MURES,
  muresSurBuisson: montrerMures,
});

installerPoste({
  points,
  ...lieuDeLaVille,
  apresUnChangement: rafraichirHud,
  postiere: POSTIERE,
});

installerProjets({
  points,
  ...lieuDeLaVille,
  apresUnChangement: rafraichirHud,
  lieux: LIEUX_PROJETS,
  montrerChantier: (id) => void montrerChantier(id),
  montrerLieu: (id) => void montrerLieu(id),
  annoncer: annoncerEnVille,
});

// La fête foraine : pas d'euros ; l'attraction en construction (voir attraction.ts). Le chantier
// commence à la première visite.
{
  const jour = aujourdhuiVille();
  if (etat.attraction.enCours && !etat.attraction.debut) {
    etat.attraction = { ...etat.attraction, debut: jour };
    void sauverEtat(etat);
  }
}
points.push({
  verbe: 'Monter',
  nom: 'La grande roue',
  x: FETE.roue.x,
  z: FETE.roue.z + 6.5,
  visible: roueConstruite,
  action: () => void faireUnTour(),
});
const feteInstallee = installerFete({
  points,
  occupe: occuper,
  forainAttraction: FORAIN_ROUE,
  plateau: {
    moteur: renderer,
    hiver: HIVER,
    haute: qualite === 'haute',
    reflets: scene.environment,
    heros: () => modele(tenueDuHeros),
    prendre: (image) => {
      auManege = image;
      // La ville revient avec son ombre à elle.
      renderer.shadowMap.needsUpdate = true;
    },
  },
  etat: () => etat.attraction,
  changer: (e) => {
    etat.attraction = e;
    void sauverEtat(etat);
  },
  majFete,
  suivante: (id) => {
    const i = attractions.attractions.findIndex((a) => a.id === id);
    return attractions.attractions[i + 1]?.id ?? null;
  },
  stands: Object.fromEntries(Object.entries(FETE.stands).map(([id, s]) => [id, devantLeStand(s)])) as unknown as Record<IdStand, { x: number; z: number }>,
  maneges: Object.fromEntries(Object.entries(FETE.maneges).map(([id, m]) => [id, devantLeStand(m, id === 'autos' || id === 'chaises' ? 5.6 : 4.6)])) as unknown as Record<IdManege, { x: number; z: number }>,
});
// La sauvegarde du jeu d'avant est lue : ses réglages (volumes, voix), l'espace parent (appui long
// sur le cadenas), et l'échange du jour avec le dépôt privé du rêve, comme le faisait le jeu d'avant.
// La dictée part avec l'échange du rêve (l'état, les écritures) ; au retour, ce que le rêve a lu.
ajouterALEchange({
  envois: async () => [...(await envoisDictee(etat.dictee)), envoisAventure(etat)],
  apres: async (chemins, brut) => {
    await apresEnvoi(chemins, jourDe(new Date()));
    // Les quêtes et demandes validées ou refusées sur le téléphone du parent.
    const decisions = decisionsAAppliquer(lireDecisions(await lireDuDepot(CHEMIN_DECISIONS)), sauvegardeDuJeu().validations);
    for (const [cle, d] of decisions) {
      modifierLeJeu((sv) => {
        sv.validations[cle] = d.oui ? 'validee' : 'refusee';
      });
      if (d.oui && cle.startsWith('quete:')) etat.quetesRecues = [...etat.quetesRecues, d.brut];
      if (d.oui && cle.startsWith('demande:')) etat.demandesRecues = [...etat.demandesRecues, d.brut];
      if (d.oui && cle.startsWith('nouvelle:')) etat.nouvellesRecues = [...etat.nouvellesRecues, d.brut];
    }
    if (decisions.length) void sauverEtat(etat);
    // Les corrections faites par le parent sur son téléphone (parent.html), avant ce que le rêve a lu.
    const corrections = correctionsAAppliquer(lireCorrections(await lireDuDepot(CHEMIN_CORRECTIONS)), await toutesLesEcritures());
    for (const { x, c } of corrections) {
      await changerEcriture(x.id, { parent: c.juste, parentQuand: c.quand });
      etat.dictee = aRevoirApres(corrigerEssai(etat.dictee, x.mot, x.id, c.juste, 'parent'), x, c.juste);
    }
    if (corrections.length) void sauverEtat(etat);
    const retour = lireRetourDictee(brut);
    if (!retour || (retour.jour && retour.jour === etat.dictee.retourLu)) return;
    const { marques, corriger } = effetsDuRetour(retour, new Map((await toutesLesEcritures()).map((x) => [x.id, x])));
    for (const m of marques) await changerEcriture(m.id, { reve: m.reve, ...(m.lu ? { lu: m.lu } : {}) });
    etat.dictee = corriger(etat.dictee);
    void sauverEtat(etat);
  },
});
// Le bonus du lecteur attentif (src/ui/attention.ts) : des pièces dans le porte-monnaie.
quandLecteurAttentif(() => {
  etat.porteMonnaie = ajouterArgent(etat.porteMonnaie, [BONUS_CENTIMES]);
  rafraichirHud();
  void sauverEtat(etat);
});
void feteInstallee.then(() => {
  appliquerReglagesDuJeu();
  void rhabiller();
  // La fête connaît maintenant les devoirs reçus aujourd'hui : la séance les montre.
  majSeance();
  installerParent(
    () => !occupe && !enDialogue,
    [
      { titre: 'Les mots de la semaine', groupe: 'La dictée', ouvrir: () => dictee.ouvrirLaListe() },
      { titre: 'Statistiques de la dictée', groupe: 'La dictée', ouvrir: () => statistiquesDictee(etat.dictee) },
      {
        titre: 'Les écritures à vérifier',
        groupe: 'La dictée',
        ouvrir: () =>
          ecrituresDuSoir((x, juste) => {
            etat.dictee = aRevoirApres(corrigerEssai(etat.dictee, x.mot, x.id, juste, 'parent'), x, juste);
            void sauverEtat(etat);
            // Tes corrections partent au dépôt dès que l'écran se ferme : le rêve de la nuit les voit.
          }).then(() => void echanger()),
      },
      {
        // Avant l'évaluation de sciences : toute la leçon du corps, tout de suite, sur cette tablette.
        // L'espace parent se ferme avant : l'enfant ne le retrouve pas à la fin.
        titre: 'Révision complète du corps',
        groupe: 'Révisions et journée',
        pourEnfant: true,
        ouvrir: () => revisionCompleteDuCorps(),
      },
      {
        // Les types et formes de phrases, la forme négative, la ponctuation (évaluation de grammaire).
        titre: 'Révision complète de la grammaire',
        groupe: 'Révisions et journée',
        pourEnfant: true,
        ouvrir: () => revisionCompleteDeLaGrammaire(),
      },
      {
        // Tous les mots de la semaine, sans aide, au tableau des mots (le concours d'écriture).
        titre: 'Refaire la dictée de toute la semaine',
        groupe: 'La dictée',
        ouvrir: () => {
          const n = etat.dictee.mots.length;
          if (!n) return void alert('Il n’y a pas encore de liste de mots cette semaine.');
          if (!confirm(`Refaire la dictée de toute la semaine ? Les ${n} mots, sans aide, au tableau des mots. À la fin, il reprend ceux qui manquent.`)) return;
          etat.dictee = demanderDicteeComplete(etat.dictee, aujourdhuiVille());
          majSeance();
          return sauverEtat(etat);
        },
      },
      {
        // La Gazette à relire et les exercices de la fête à refaire ; ce qui a été gagné reste.
        titre: 'Refaire la journée d’aujourd’hui',
        groupe: 'Révisions et journée',
        ouvrir: () => {
          if (!confirm('Refaire la journée ? La Gazette sera à relire et les exercices de la fête à refaire. L’argent gagné reste, et la prime du reporter ne se regagne pas.')) return;
          refaireLesExercicesDuJour();
          if (etat.gazette.valideLe === aujourdhuiVille()) etat.gazette.valideLe = '';
          // Le jeu redémarre dans la maison, devant la Gazette.
          return sauverEtat(etat).then(() => location.reload());
        },
      },
      { titre: 'Tester les voix', groupe: 'Photos et réglages de la ville', ouvrir: () => testerLesVoix(etat.dictee.mots.map((m) => m.w)) },
      { titre: 'L’hiver dans la ville', groupe: 'Photos et réglages de la ville', ouvrir: reglerHiver },
      { titre: 'Les statistiques', groupe: 'Résultats et histoire', ouvrir: () => ouvrirStats(sauvegardeDuJeu().journal, aujourdhuiVille(), programme, feteDuJour(), sauvegardeDuJeu().preparation?.jour === aujourdhuiVille() ? sauvegardeDuJeu().preparation?.devoirs : []) },
      { titre: 'Les propositions du rêve (quêtes, demandes)', groupe: 'Résultats et histoire', ouvrir: () => ouvrirPropositions({ etat: () => etat, sauver: () => void sauverEtat(etat), jour: aujourdhuiVille() }) },
      { titre: 'Le sujet de la prochaine grande quête', groupe: 'Résultats et histoire', ouvrir: () => ouvrirSujet({ etat: () => etat, sauver: () => void sauverEtat(etat), jour: aujourdhuiVille() }) },
      { titre: 'La photo de l’enfant', groupe: 'Photos et réglages de la ville', ouvrir: () => void choisirPhoto('enfant').then((b) => b && mettreDansLeCadre('enfant', b)) },
      { titre: 'La photo de famille', groupe: 'Photos et réglages de la ville', ouvrir: () => void choisirPhoto('famille').then((b) => b && mettreDansLeCadre('famille', b)) },
      // Les résultats de l'enfant au Golem Express, le temps de jeu par jour et le sens du pilotage.
      { titre: golemT.parent.titre, groupe: 'Résultats et histoire', ouvrir: () => resultatsDuGolem() },
      // Les jeux en essai (stands, manèges, Golem Express) : une page à part, qui ramène à la ville.
      { titre: 'Les essais de la fête (Golem Express…)', groupe: 'Photos et réglages de la ville', ouvrir: () => location.assign(`${import.meta.env.BASE_URL}essais-fete.html`) },
    ],
    // La copie de secours garde aussi la ville (dictée, argent, projets, prénom…).
    { lire: () => structuredClone(etat), remplacer: remplacerEtat },
  );
  // La préparation du rêve peut changer les exercices du jour (voir exercicesFete) : les forains
  // se replacent ensuite.
  void echanger().then(
    () => majFete(),
    () => undefined,
  );
  // Quand l'enfant quitte le jeu (tablette en veille, autre appli), le journal et les écritures
  // partent tout de suite : le parent peut les corriger le soir même depuis son téléphone, et le
  // rêve les voit (avant : seulement à la prochaine ouverture du jeu).
  let dernierDepart = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden' || performance.now() - dernierDepart < 30_000) return;
    dernierDepart = performance.now();
    void echanger();
  });
  // Et toutes les 10 minutes pendant qu'il joue : s'il ferme l'appli d'un coup, le plus gros est déjà parti.
  setInterval(() => {
    if (document.visibilityState === 'visible') void echanger();
  }, 10 * 60_000);
});

installerEpicerie({
  points,
  ...lieuDeLaVille,
  epiciere: EPICIERE,
  pommier: POMMIER,
  pommesSurLArbre: montrerPommes,
  jeter: (produit, n) => poserParTerre(produit, n, true),
});
majSeance();

// --- Le sac à dos et le sol (sac.ts) ------------------------------------------------------------
// Chaque jour, au premier lancement : les objets de quête d'hier quittent le sac (et les lettres
// pas livrées sont oubliées), et ce qui était par terre a disparu.
{
  const jour = jourDe(new Date());
  if (etat.sacJour !== jour) {
    const r = nouveauJour(etat.panier, etat.sol, jour);
    etat.panier = r.sac;
    etat.sol = r.sol;
    if (etat.poste.tri !== jour) etat.poste = { ...etat.poste, aLivrer: [] };
    etat.sacJour = jour;
    void sauverEtat(etat);
  }
}
/** Les objets par terre, dans la ville : l'image de l'objet posée au sol, son ombre, et « Ramasser ». */
const objetsAuSol = new Map<string, { sprite: THREE.Sprite; ombre: THREE.InstancedMesh; anneau: THREE.Mesh; point: PointInteret }>();
const imagesAuSol = new Map<string, THREE.SpriteMaterial>();
function imageAuSol(produit: string): THREE.SpriteMaterial {
  let m = imagesAuSol.get(produit);
  if (!m) {
    const image = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}icones/icone-${produit}.webp`, (t) => {
      videsDessous.set(produit, videDessous(t.image as CanvasImageSource));
      for (const o of etat.sol) if (o.produit === produit) objetsAuSol.get(o.id)?.sprite.center.setY(videsDessous.get(produit)!);
    });
    image.colorSpace = THREE.SRGBColorSpace;
    // Sans profondeur : le vide autour du dessin ne cache ni l'ombre, ni l'objet d'à côté.
    m = new THREE.SpriteMaterial({ map: image, transparent: true, depthWrite: false });
    imagesAuSol.set(produit, m);
  }
  return m;
}
/** L'anneau doré au sol, sous ce qui se ramasse : il brille doucement, sans rien cacher. */
const ANNEAU = new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2);
const MAT_ANNEAU = new THREE.MeshBasicMaterial({ map: textureAnneau(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
function textureAnneau(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const d = c.getContext('2d')!;
  const g = d.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 205, 70, 0.3)');
  g.addColorStop(0.55, 'rgba(255, 200, 50, 0.4)');
  g.addColorStop(0.7, 'rgba(255, 178, 20, 1)');
  g.addColorStop(0.78, 'rgba(255, 178, 20, 0.95)');
  g.addColorStop(1, 'rgba(255, 190, 40, 0)');
  d.fillStyle = g;
  d.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Une respiration lente (4 secondes) ; fixe si la tablette demande moins de mouvement. */
function animerLesAnneaux(t: number): void {
  if (!objetsAuSol.size) return;
  const k = mouvementReduit.matches ? 0.5 : 0.5 + 0.5 * Math.sin((t * Math.PI) / 2);
  MAT_ANNEAU.opacity = 0.45 + 0.35 * k;
  for (const { anneau } of objetsAuSol.values()) anneau.scale.setScalar(0.94 + 0.1 * k);
}
/** Le vide sous le dessin (part de la hauteur de l'image) : pour que l'objet touche le sol. */
const videsDessous = new Map<string, number>();
function videDessous(image: CanvasImageSource): number {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const d = c.getContext('2d', { willReadFrequently: true });
  if (!d) return 0;
  d.drawImage(image, 0, 0, n, n);
  const pixels = d.getImageData(0, 0, n, n).data;
  for (let i = pixels.length - 1; i > 0; i -= 4) if (pixels[i]! > 128) return (n - 1 - Math.floor(i / 4 / n)) / n;
  return 0;
}
function effacerDuSol(id: string): void {
  const x = objetsAuSol.get(id);
  if (!x) return;
  x.sprite.removeFromParent();
  x.ombre.removeFromParent();
  x.anneau.removeFromParent();
  x.ombre.geometry.dispose();
  (x.ombre.material as THREE.Material).dispose();
  x.ombre.dispose();
  const i = points.indexOf(x.point);
  if (i >= 0) points.splice(i, 1);
  objetsAuSol.delete(id);
}
function dessinerLeSol(): void {
  const presents = new Set(etat.sol.map((o) => o.id));
  for (const id of [...objetsAuSol.keys()]) if (!presents.has(id)) effacerDuSol(id);
  for (const o of etat.sol) {
    if (objetsAuSol.has(o.id)) continue;
    const sprite = new THREE.Sprite(imageAuSol(o.produit));
    sprite.scale.setScalar(0.8);
    // Le bas du dessin touche le sol.
    sprite.center.set(0.5, videsDessous.get(o.produit) ?? 0.16);
    sprite.position.set(o.x, 0.05, o.z);
    // Dessiné après son ombre.
    sprite.renderOrder = 2;
    const ombre = creerOmbresDouces([{ x: o.x, z: o.z, r: 0.26 }], HIVER);
    const anneau = new THREE.Mesh(ANNEAU, MAT_ANNEAU);
    anneau.position.set(o.x, 0.04, o.z);
    ville.add(anneau, ombre, sprite);
    const nom = o.nombre > 1 ? nomDe(o.produit).pluriel : nomDe(o.produit).nom;
    const point: PointInteret = { verbe: sacT.ramasser, nom: `${o.nombre} ${nom}`, x: o.x, z: o.z, rayon: 1.6, action: () => ramasser(o.id) };
    points.push(point);
    objetsAuSol.set(o.id, { sprite, ombre, anneau, point });
  }
}
/** Pose des objets par terre, aux pieds de l'enfant (jetés : on les retire du sac d'abord). */
function poserParTerre(produit: string, n: number, duSac: boolean): void {
  if (n <= 0) return;
  if (duSac) {
    const reste = (etat.panier[produit] ?? 0) - n;
    const panier = { ...etat.panier };
    if (reste > 0) panier[produit] = reste;
    else delete panier[produit];
    etat.panier = panier;
    dernierSac = panier;
  }
  const p = dansLaMaison ? PORTE_MAISON : heros.racine.position;
  // Autour de l'enfant, la place la plus éloignée des objets déjà là : ils ne se cachent pas.
  const places = Array.from({ length: 8 }, (_, i) => ({ x: p.x + Math.cos((i * Math.PI) / 4) * 1.25, z: p.z + Math.sin((i * Math.PI) / 4) * 1.25 }));
  const libre = (q: { x: number; z: number }): number => Math.min(9, ...etat.sol.map((o) => Math.hypot(o.x - q.x, o.z - q.z)));
  const place = places.reduce((m, q) => (libre(q) > libre(m) + 0.01 ? q : m));
  etat.sol = [...etat.sol, { id: `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`, produit, nombre: n, x: place.x, z: place.z, jour: jourDe(new Date()) }];
  void sauverEtat(etat);
  dessinerLeSol();
  rafraichirHud();
}
/** Ramasser : ce qui rentre dans le sac ; le reste reste par terre. */
function ramasser(id: string): void {
  const o = etat.sol.find((x) => x.id === id);
  if (!o) return;
  const r = ranger(etat.panier, o.produit, o.nombre);
  if (r.reste === o.nombre) {
    annoncerEnVille(sacT.toujoursPlein);
    return;
  }
  bruitage.touche();
  etat.panier = r.sac;
  dernierSac = r.sac;
  etat.sol = r.reste ? etat.sol.map((x) => (x.id === id ? { ...x, nombre: r.reste } : x)) : etat.sol.filter((x) => x.id !== id);
  void sauverEtat(etat);
  rafraichirHud();
  // Le point « Ramasser » change de nom (ou disparaît) : on le refait.
  effacerDuSol(id);
  dessinerLeSol();
}
/** Le sac qui débordait : ce qui vient d'y être ajouté en trop est posé par terre, avec un message.
 *  (Vérifié souvent dans la boucle : aucun lieu qui donne des objets n'a besoin d'y penser.) */
let dernierSac: Panier = { ...etat.panier };
function verifierLeSac(): void {
  if (casesPrises(etat.panier) <= CASES) {
    dernierSac = etat.panier;
    return;
  }
  const ajoutes = Object.entries(etat.panier).filter(([p, n]) => n > (dernierSac[p] ?? 0));
  const tombes: Array<[string, number]> = [];
  let sac: Panier = { ...dernierSac };
  // On remet d'abord ce qui rentre, sorte par sorte ; le reste tombe.
  for (const [p, n] of ajoutes) {
    const r = ranger(sac, p, n - (dernierSac[p] ?? 0));
    sac = r.sac;
    if (r.reste) tombes.push([p, r.reste]);
  }
  // Ce qui a été retiré pendant ce temps (donné, vendu) reste retiré.
  for (const [p, n] of Object.entries(etat.panier)) if (n < (sac[p] ?? 0)) sac[p] = n;
  // … y compris une sorte retirée en entier (sa clé a disparu du sac) : avant, elle revenait.
  for (const p of Object.keys(sac)) if (!(p in etat.panier)) delete sac[p];
  etat.panier = sac;
  dernierSac = sac;
  for (const [p, n] of tombes) poserParTerre(p, n, false);
  if (tombes.length) {
    const objets = tombes.map(([p, n]) => `${n} ${n > 1 ? nomDe(p).pluriel : nomDe(p).nom}`).join(', ');
    const pluriel = tombes.length > 1 || (tombes[0]?.[1] ?? 0) > 1;
    annoncerEnVille(remplir(pluriel ? sacT.pleinPluriel : sacT.plein, { objets: objets.charAt(0).toUpperCase() + objets.slice(1) }));
  }
}
dessinerLeSol();

// --- La promenade ------------------------------------------------------------------------------
const VITESSE = 4.2;
const VITESSE_COURSE = 7.5;
// Le bouton « Courir » : on court tant qu'on le garde appuyé (un doigt sur le joystick, l'autre
// sur le bouton) ; on marche dès qu'on le lâche. Sur ordinateur, Maj enfoncée fait courir aussi.
const boutonCourir = el<HTMLButtonElement>('courir');
let course = false;
let majEnfoncee = false;
const appuyerCourir = (oui: boolean): void => {
  course = oui;
  boutonCourir.setAttribute('aria-pressed', String(oui));
};
boutonCourir.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  boutonCourir.setPointerCapture(e.pointerId);
  appuyerCourir(true);
});
for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) boutonCourir.addEventListener(fin, () => appuyerCourir(false));
boutonCourir.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key === 'Shift') majEnfoncee = true;
});
addEventListener('keyup', (e) => {
  if (e.key === 'Shift') majEnfoncee = false;
});
/** Sa vitesse du moment : elle monte et retombe en un instant, sans à-coup. */
const elan = { x: 0, z: 0 };
/** Avance l'enfant ; rend son allure pour l'animation (0 : arrêté, moins de 0,75 : marche, plus : course). */
function promenade(dt: number): number {
  const vite = course || majEnfoncee;
  boutonCourir.hidden = occupe || enDialogue !== null || tourDeRoue !== null;
  const h = heros.racine;
  const avantX = h.position.x;
  const avantZ = h.position.z;
  const force = Math.min(1, Math.hypot(commandes.x, commandes.y));
  let vx = 0;
  let vz = 0;
  if (force > 0) {
    const { avant, droite } = suivi.axes();
    const n = Math.max(1, Math.hypot(commandes.x, commandes.y));
    const v = vite ? VITESSE_COURSE : VITESSE;
    vx = ((droite.x * commandes.x + avant.x * commandes.y) / n) * v;
    vz = ((droite.z * commandes.x + avant.z * commandes.y) / n) * v;
    // Il se tourne vite, mais pas d'un coup : un demi-tour se voit.
    h.rotation.y = versAngle(h.rotation.y, Math.atan2(vx, vz), 1 - Math.exp(-dt * 16));
  }
  const reprise = 1 - Math.exp(-dt * 14);
  elan.x += (vx - elan.x) * reprise;
  elan.z += (vz - elan.z) * reprise;
  if (force === 0 && Math.hypot(elan.x, elan.z) < 0.15) elan.x = elan.z = 0;
  h.position.x += elan.x * dt;
  h.position.z += elan.z * dt;
  // On ne traverse ni la fontaine, ni la maison, ni les habitants ; et on reste en ville.
  for (const o of obstacles) {
    const dx = h.position.x - o.x;
    const dz = h.position.z - o.z;
    const d = Math.hypot(dx, dz);
    const min = o.r + 0.45;
    if (d < min && d > 1e-6) {
      h.position.x = o.x + (dx / d) * min;
      h.position.z = o.z + (dz / d) * min;
    }
  }
  // Dans la maison : on reste entre les murs.
  if (dansLaMaison) resterDansLaPiece(h.position);
  // Pas dans l'eau (sauf sur le pont), et pas au-delà des bords du monde.
  else if (dansLEau(h.position.x, h.position.z)) {
    // Il longe la berge au lieu de rester bloqué : on garde ce qui, du pas, ne va pas dans l'eau.
    if (!dansLEau(h.position.x, avantZ)) h.position.z = avantZ;
    else if (!dansLEau(avantX, h.position.z)) h.position.x = avantX;
    else {
      h.position.x = avantX;
      h.position.z = avantZ;
    }
  }
  if (!dansLaMaison) {
    h.position.x = Math.max(BORDS.xMin, Math.min(BORDS.xMax, h.position.x));
    h.position.z = Math.max(BORDS.zMin, Math.min(BORDS.zMax, h.position.z));
  }
  h.position.y = sol(h.position.x, h.position.z);
  // Quelque chose tout près (un habitant, le tableau…) : le bouton apparaît.
  let meilleur: PointInteret | null = null;
  let distance = 3.4;
  if (!enDialogue && !occupe) {
    for (const p of points) {
      if (p.visible && !p.visible()) continue;
      const d = Math.hypot(p.x - h.position.x, p.z - h.position.z);
      if (d < distance && d < (p.rayon ?? 3.4)) {
        distance = d;
        meilleur = p;
      }
    }
  }
  proche = meilleur;
  ui.interagir.hidden = !proche;
  if (proche) {
    // Réécrit seulement s'il change : à chaque image, le navigateur referait la mise en page.
    if (ui.interagirMot.textContent !== proche.verbe) {
      ui.interagirMot.textContent = proche.verbe;
      ui.interagirPicto.replaceChildren(picto(pictoDuVerbe(proche.verbe)));
    }
    if (ui.interagirTexte.textContent !== proche.nom) ui.interagirTexte.textContent = proche.nom;
  }
  // Le choix « Quête » / « Discuter » reste tant qu'on est devant le même habitant.
  if (!choixParler.hidden) {
    if (proche !== choixPour || occupe || enDialogue) choixParler.hidden = true;
    else ui.interagir.hidden = true;
  }
  // En marchant, l'animation de marche même joystick à fond ; la course seulement avec le bouton.
  const allure = Math.min(1, Math.hypot(elan.x, elan.z) / (vite ? VITESSE_COURSE : VITESSE));
  return vite ? allure : Math.min(allure, 0.7);
}

// La musique suit l'endroit : la ville, ou la fête dès qu'on approche du portail. On ne la change
// pas pendant un exercice (le stand a la sienne). À la fête, de temps en temps, un bruit lointain.
let prochainControle = 0;
let prochainBruit = 0;
let prochainChant = 0;
const BRUITS_FETE = ['fete-cloche', 'fete-rires', 'fete-popcorn', 'fete-orgue'] as const;
/** L'eau près de la rivière, les oiseaux près du verger et dans le bois des mûres : plus fort
 *  quand on approche ; rien dans la maison ni derrière un écran. */
function ambiancesDeLEndroit(): void {
  // Pendant la course du Golem Express, c'est elle qui fait couler la rivière.
  if (sonDuGolem) return;
  const p = heros.racine.position;
  const ici = !occupe && !tourDeRoue && !dansLaMaison && !ecranParDessus;
  const proche = (d: number, pres: number, loin: number): number => (ici ? 1 - Math.min(1, Math.max(0, (d - pres) / (loin - pres))) : 0);
  musique.endroit('ambiance-riviere', proche(distanceALaRiviere(p.x, p.z), 5, 24));
  const verger = Math.hypot(p.x - LIEUX.verger.x, p.z - LIEUX.verger.z);
  const bois = Math.min(...BUISSONS_MURES.map((b) => Math.hypot(p.x - b.x, p.z - b.z)));
  // L'hiver, les oiseaux se font plus discrets.
  musique.endroit('ambiance-oiseaux', proche(verger, 6, 26) * (HIVER ? 0.5 : 1));
  musique.endroit('ambiance-bois', proche(bois, 8, 28));
  musique.endroit('ambiance-fontaine', proche(Math.hypot(p.x, p.z), 3, 14));
  musique.endroit('ambiance-moulin', proche(Math.hypot(p.x - DECOR.moulin.x, p.z - DECOR.moulin.z), 4, 16));
  musique.endroit('ambiance-etang', proche(Math.hypot(p.x - ETANG.x, (p.z - ETANG.z) * 1.4), 14, 28));
  // L'hiver, dans la maison, un feu crépite.
  musique.endroit('ambiance-feu', HIVER && dansLaMaison && !occupe && !ecranParDessus ? 0.8 : 0);
}
/** Le morceau de l'endroit : la maison, la fête, l'étang, le bois, la place pendant les fêtes ; et
 *  ailleurs en ville, selon l'heure et la saison. */
function morceauDIci(): Piste {
  if (dansLaMaison) return 'maison';
  const p = heros.racine.position;
  const soir = lumiereDuJeu().lampes > 0.5;
  if (dansLaFete(p.x, p.z, 9)) return soir ? 'fete-soir' : 'promenade';
  if (Math.hypot(p.x - ETANG.x, p.z - ETANG.z) < 24) return 'etang';
  if (p.x < -32 && Math.abs(p.z + 6) < 26) return 'bois';
  if (FETES && Math.hypot(p.x, p.z) < 16) return 'noel';
  return soir ? 'ville-soir' : HIVER ? 'ville-hiver' : 'ville';
}
let morceauAttendu: Piste | null = null;
function sonDeLEndroit(maintenant: number): void {
  if (maintenant < prochainControle) return;
  prochainControle = maintenant + 1500;
  ambiancesDeLEndroit();
  if (occupe || tourDeRoue) return;
  const p = heros.racine.position;
  const aLaFete = !dansLaMaison && dansLaFete(p.x, p.z, 9);
  // Le morceau change seulement s'il reste le bon à deux contrôles de suite : longer une limite ne
  // le fait pas aller et venir. (Au début, ou après un exercice, il démarre tout de suite.)
  const voulue = morceauDIci();
  if (musique.actuelle() !== voulue && (!musique.actuelle() || morceauAttendu === voulue || dansLaMaison)) musique.demarrer(voulue);
  morceauAttendu = voulue;
  if (!aLaFete) {
    // En ville, l'hiver, un rouge-gorge chante de temps en temps, ou un peu de neige tombe d'une branche.
    if (HIVER && !dansLaMaison && maintenant > prochainChant) {
      if (prochainChant) bruitage.son(Math.random() < 0.65 ? 'rouge-gorge' : 'saut-neige', 0.22);
      prochainChant = maintenant + 25000 + Math.random() * 30000;
    }
    return;
  }
  if (!prochainBruit) prochainBruit = maintenant + 6000;
  if (maintenant > prochainBruit) {
    prochainBruit = maintenant + 14000 + Math.random() * 20000;
    bruitage.son(BRUITS_FETE[Math.floor(Math.random() * BRUITS_FETE.length)] ?? 'fete-rires', 0.35);
  }
}

/** Le réglage de l'hiver, dans l'espace parent : automatique, toujours ou jamais ; le jeu redémarre. */
async function reglerHiver(): Promise<void> {
  const f = document.createElement('div');
  f.className = 'exercice-fond';
  document.body.append(f);
  const avant = lireReglageHiver(localStorage.getItem(CLE_HIVER));
  const noms: Record<ReglageHiver, string> = { auto: 'Automatique (du 21 décembre au 20 mars)', toujours: 'Toujours l’hiver', jamais: 'Jamais d’hiver' };
  const i = await carte(
    f,
    'L’hiver dans la ville',
    `En ce moment : ${noms[avant]}. L’hiver, la neige couvre la ville, des flocons tombent et les pas crissent. Le jeu redémarre après un changement.`,
    REGLAGES_HIVER.map((r) => noms[r]),
  );
  f.remove();
  const choisi = REGLAGES_HIVER[i] ?? avant;
  if (choisi === avant) return;
  localStorage.setItem(CLE_HIVER, choisi);
  location.reload();
}

// Le bruit des pas : un tous les 80 cm parcourus, selon le sol (herbe, neige qui crisse, pavés,
// planches). L'hiver, chaque pas laisse sa trace.
const traces = HIVER ? creerTraces() : null;
if (traces) ville.add(traces.racine);
let dernierPas: { x: number; z: number } | null = null;
let parcouru = 0;
function bruitDesPas(): void {
  const p = heros.racine.position;
  if (dernierPas) parcouru += Math.hypot(p.x - dernierPas.x, p.z - dernierPas.z);
  dernierPas = { x: p.x, z: p.z };
  if (occupe) {
    parcouru = 0;
    return;
  }
  // Un saut (téléportation, entrée dans la maison) ne fait pas de pas.
  if (parcouru > 3) parcouru = 0;
  if (parcouru < 0.8) return;
  parcouru = 0;
  const surLesPlanches = dansLaMaison || surLePont(p.x, p.z);
  if (surLesPlanches) bruitage.pas('bois', 0.2);
  else if (Math.hypot(p.x, p.z) < RAYON_PLACE) bruitage.pas('pierre', 0.16);
  else if (HIVER) bruitage.pasDansLaNeige(0.22 + Math.random() * 0.08);
  else bruitage.pas('herbe', 0.14);
  if (traces && !surLesPlanches && Math.hypot(p.x, p.z) > RAYON_PLACE) traces.marquer(p.x, 0.045, p.z, heros.racine.rotation.y);
}

// La position est gardée de temps en temps, et quand l'enfant quitte l'écran.
let dernierEnregistrement = 0;
function retenirPosition(maintenant: number, forcer = false): void {
  if (!forcer && maintenant - dernierEnregistrement < 3000) return;
  dernierEnregistrement = maintenant;
  const p = heros.racine.position;
  etat.position = { x: p.x, z: p.z, cap: heros.racine.rotation.y };
  void sauverEtat(etat);
}
addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') retenirPosition(performance.now(), true);
});

// « ?fps » : compteur d'images par seconde, pour mesurer sur la tablette.
const boiteFps = adresse.has('fps') ? document.body.appendChild(Object.assign(document.createElement('p'), { className: 'compteur-fps' })) : null;
let images = 0;
let debutFps = performance.now();
function compterLesImages(): void {
  if (!boiteFps) return;
  images++;
  const ecoule = performance.now() - debutFps;
  if (ecoule <= 1000) return;
  boiteFps.textContent = `${Math.round((images * 1000) / ecoule)} i/s · ${renderer.info.render.calls} appels · ${Math.round(renderer.info.render.triangles / 1000)} k triangles · résolution ${resolution.toFixed(2)}`;
  document.body.dataset.ips = String((images * 1000) / ecoule);
  images = 0;
  debutFps = performance.now();
}

const horloge = new THREE.Timer();
/** Les petits « ! » des quêtes : branchés une fois la ville prête (voir animerMarques). */
let animerLesMarques: ((t: number, maintenant: number) => void) | null = null;
/** Les écrans qui couvrent la ville (exercices, stands, carte, Gazette, espace parent, manèges…) :
 *  derrière eux, la ville ne bouge pas, donc on ne la redessine pas (la tablette chauffe moins, et
 *  le stylet répond mieux). L'image d'avant reste affichée. */
const ECRANS_PAR_DESSUS = '.exercice-fond, .detente-fond, .carte-fond, .gazette-fond, .parent-fond, .photo-fond, .vitrine-fond, .pause-fond, .stand-ville:not([hidden])';
let ecranParDessus = false;
/** Le manège ouvert, qui dessine à la place de la ville. */
let auManege: ((dt: number, t: number) => void) | null = null;
let villePrete = false;
let imagesDepuisVerification = 0;
let imageNumero = 0;
renderer.setAnimationLoop((maintenant) => {
  // L'heure de l'image à l'écran, et non celle où le calcul commence, qui varie d'une image à
  // l'autre : le personnage et le décor tremblaient un peu en avançant.
  horloge.update(maintenant);
  const dt = Math.min(0.05, Math.max(0, horloge.getDelta()));
  const t = horloge.getElapsed();
  // Quelques fois par seconde suffisent pour savoir si un écran couvre la ville.
  if (++imagesDepuisVerification >= 10) {
    imagesDepuisVerification = 0;
    ecranParDessus = document.querySelector(ECRANS_PAR_DESSUS) !== null;
  }
  if (aRelancer && !occupe && !ecranParDessus) {
    aRelancer = false;
    retenirPosition(performance.now(), true);
    location.reload();
    return;
  }
  // Pendant le chargement, l'écran d'attente cache la ville : inutile de la dessiner.
  if (!villePrete) return;
  if (auManege) {
    // Un manège de la fête prend tout l'écran (voir detente/jeux.ts) : la ville attend derrière.
    ajusterResolution(performance.now());
    auManege(dt, t);
    compterLesImages();
    return;
  }
  if (ecranParDessus) {
    sonDeLEndroit(performance.now());
    // La mesure de la fluidité reprendra au retour dans la ville.
    debutMesure = performance.now() + 1500;
    imagesMesurees = 0;
    return;
  }
  imageNumero++;
  ajusterResolution(performance.now());
  const pas = promenade(dt);
  heros.animer(t, pas, 0);
  if (neige) {
    neige.racine.visible = !dansLaMaison;
    if (!dansLaMaison) neige.animer(dt, t, heros.racine.position);
  }
  bruitDesPas();
  suivreOurson(dt);
  tortue.animer(dt);
  animerLesGens(dt, performance.now());
  feter(performance.now());
  monde.animer(t);
  animerHerbe(t);
  animerRoue(dt);
  if (!dansLaMaison) for (const a of animations) a(t, dt);
  const pose = suivi.pose(heros.racine, dt);
  camera.position.copy(pose.position);
  camera.lookAt(pose.cible);
  if (vueFixe) {
    camera.position.set(vueFixe[0], vueFixe[1], vueFixe[2]);
    camera.lookAt(vueFixe[3], vueFixe[4], vueFixe[5]);
  }
  if (grosPlan) {
    // Essais seulement : la caméra face au héros, à hauteur de tête.
    const h = heros.racine;
    const a = h.rotation.y + grosPlan.angle;
    camera.position.set(h.position.x + Math.sin(a) * 3.2, 1.6, h.position.z + Math.cos(a) * 3.2);
    camera.lookAt(h.position.x, 1.05, h.position.z);
  }
  cameraDuTour(t);
  transparence.suivre(dansLaMaison || tourDeRoue ? null : heros.racine.position, camera.position, dt);
  const champ = champPourLEcran(pose.champ, camera.aspect);
  if (Math.abs(camera.fov - champ) > 0.05) {
    camera.fov = champ;
    camera.updateProjectionMatrix();
  }
  // L'ombre suit l'enfant (voir soleilSur). À chaque image quand il avance : une sur trois, son
  // ombre restait en arrière puis le rattrapait. À l'arrêt, une sur trois suffit (la carte d'ombre
  // redessine toute la scène).
  if (qualite === 'haute' && (pas > 0 || imageNumero % 3 === 0)) {
    soleilSur(heros.racine.position.x, heros.racine.position.z);
    renderer.shadowMap.needsUpdate = true;
  }
  renderer.render(scene, camera);
  if (pas > 0) retenirPosition(performance.now());
  sonDeLEndroit(performance.now());
  // Le jour qui baisse : la lumière est revue toutes les vingt secondes.
  if (Math.floor(t / 20) !== Math.floor((t - dt) / 20)) eclairerLeMoment(dansLaMaison);
  lampes.suivre(heros.racine.position.x, heros.racine.position.z, dt);
  if (Math.floor(t * 3) !== Math.floor((t - dt) * 3)) verifierLeSac();
  animerLesMarques?.(t, performance.now());
  animerLesAnneaux(t);
  compterLesImages();
});

await peupler();
suivreLeClavier();
// Une nouvelle journée : sur Android, l'appli reste souvent ouverte en arrière-plan d'un jour à
// l'autre. Quand elle revient au premier plan un autre jour, on relance le jeu (tout est déjà
// enregistré) : le sac se vide, la Gazette est proposée, la nouvelle liste arrive, la fête tire
// ses exercices du jour.
const jourDuLancement = aujourdhuiVille();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && aujourdhuiVille() !== jourDuLancement) location.reload();
});
// Le geste « retour » d'Android (glisser le pouce depuis le bord, là où est le joystick) ne doit
// pas fermer le jeu : une étape d'historique est gardée devant la ville. Chrome ignore les étapes
// ajoutées sans geste de l'enfant : on la remet donc à chaque toucher, si un « retour » l'a consommée.
addEventListener(
  'pointerdown',
  () => {
    if ((history.state as { miniville?: boolean } | null)?.miniville !== true) history.pushState({ miniville: true }, '');
  },
  { capture: true },
);
// Le même geste ferme le menu ouvert (le sac, la carte, la séance du jour…).
addEventListener('popstate', () => void fermerLeMenuDuDessus());

// --- La maison : on y entre par la porte, en fondu ; on ressort par le paillasson ---------------
/** La porte de la maison, côté ville. */
const PORTE_MAISON = devantLeStand(LIEUX.maison, 4.6);
function fondu(pendant: () => void): Promise<void> {
  const voile = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'fondu' }));
  return new Promise((ok) => {
    requestAnimationFrame(() => voile.classList.add('noir'));
    setTimeout(() => {
      pendant();
      voile.classList.remove('noir');
      setTimeout(() => {
        voile.remove();
        ok();
      }, 380);
    }, 380);
  });
}
function allerA(x: number, z: number, cap: number, maison: boolean): void {
  if (!bruitage.son('porte-maison', 0.5)) bruitage.touche();
  void fondu(() => {
    dansLaMaison = maison;
    elan.x = elan.z = 0;
    eclairerLeMoment(maison);
    heros.racine.position.set(x, 0.06, z);
    heros.racine.rotation.y = cap;
    // La caméra arrive d'un coup, sans glisser depuis l'ancien endroit.
    const pose = suivi.pose(heros.racine, 0);
    camera.position.copy(pose.position);
    retenirPosition(performance.now(), true);
  });
}
/** Les cadres photo de la maison ; leurs photos sont lues sur la tablette. */
let cadres: ReturnType<typeof construirePiece>['cadres'] | null = null;
async function mettreDansLeCadre(id: IdPhoto, photo: Blob | null): Promise<void> {
  if (!cadres) return;
  try {
    const image = photo ? await createImageBitmap(photo) : null;
    cadres[id].montrer(image);
    image?.close();
  } catch {
    cadres[id].montrer(null);
  }
}
function regarderPhoto(id: IdPhoto): void {
  const avant = commandes.actives;
  commandes.actives = false;
  void voirPhoto({
    id,
    ...(id === 'enfant' ? { prenom: etat.prenom, changerPrenom: () => choisirPrenom().then(() => etat.prenom) } : {}),
  }).then(() => {
    commandes.actives = avant;
  });
}
async function poserInterieur(): Promise<void> {
  const piece = construirePiece();
  ville.add(piece.piece);
  cadres = piece.cadres;
  // La photo de Rose et de sa tortue, au mur de gauche, une fois le trésor trouvé.
  const rose = cadrePhoto(1.24, 0.93);
  rose.objet.position.set(PHOTO_ROSE.x, 1.55, PHOTO_ROSE.z);
  rose.objet.rotation.y = Math.PI / 2;
  ville.add(rose.objet);
  tortue.photoDeRose(rose);
  for (const id of ['enfant', 'famille'] as const) void lirePhoto(id).then((b) => mettreDansLeCadre(id, b));
  const meubles: Array<{ id: string; longueur: number; x: number; z: number; cap: number; r: number }> = [
    { id: 'interieur-lit', longueur: 2.3, x: -2.9, z: -1.7, cap: 0, r: 1.1 },
    { id: 'interieur-armoire', longueur: 1.6, x: 2.9, z: -2.75, cap: 0, r: 0.9 },
    { id: 'interieur-table', longueur: 1.8, x: 2.4, z: 0.4, cap: 0, r: 1 },
  ];
  for (const m of meubles) {
    const g = await modele(m.id);
    const x = INTERIEUR.x + m.x;
    const z = INTERIEUR.z + m.z;
    if (g) {
      poserCentre(g.scene, m.longueur, x, z, m.cap + (FACE_MEUBLES[m.id] ?? 0));
      if (qualite === 'haute') ombrer(g.scene);
      ville.add(g.scene);
    }
    obstacles.push({ x, z, r: m.r });
    if (g && m.id === 'interieur-table') poserLaGazette(g.scene);
  }
  try {
    const image = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}modeles/interieur-tapis.webp`);
    const t = tapis(image, 1.5, 1.1);
    t.position.set(INTERIEUR.x - 0.4, 0.035, INTERIEUR.z - 0.2);
    ville.add(t);
  } catch {
    // Pas de tapis : la pièce reste jolie sans.
  }
}
/** La Gazette posée à plat sur le plateau de la table : on cherche le plateau en lançant des
 *  rayons vers le bas (la hauteur la plus fréquente entre 50 cm et 1,1 m). */
function poserLaGazette(table: THREE.Object3D): void {
  table.updateMatrixWorld(true);
  const boite = new THREE.Box3().setFromObject(table);
  const rayon = new THREE.Raycaster();
  const touches: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++)
    for (let k = 0; k <= 12; k++) {
      const x = boite.min.x + ((boite.max.x - boite.min.x) * i) / 12;
      const z = boite.min.z + ((boite.max.z - boite.min.z) * k) / 12;
      rayon.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
      const t = rayon.intersectObject(table, true)[0];
      if (t && t.point.y > 0.5 && t.point.y < 1.1) touches.push(t.point);
    }
  if (!touches.length) return;
  const compte = new Map<number, THREE.Vector3[]>();
  for (const p of touches) {
    const h = Math.round(p.y * 20);
    compte.set(h, [...(compte.get(h) ?? []), p]);
  }
  const plateau = [...compte.values()].sort((a, b) => b.length - a.length)[0]!;
  const centre = plateau.reduce((c, p) => c.add(p), new THREE.Vector3()).divideScalar(plateau.length);
  const toile = document.createElement('canvas');
  toile.width = 256;
  toile.height = 180;
  const d = toile.getContext('2d')!;
  d.fillStyle = '#fbf6e9';
  d.fillRect(0, 0, 256, 180);
  d.fillStyle = '#2e2620';
  d.font = 'bold 22px Georgia, serif';
  d.textAlign = 'center';
  d.fillText('La Gazette', 128, 30);
  d.fillRect(14, 40, 228, 3);
  d.fillStyle = '#9a8c7a';
  for (let l = 0; l < 9; l++) {
    d.fillRect(16, 56 + l * 13, 104, 6);
    d.fillRect(136, 56 + l * 13, 104, 6);
  }
  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  const journal = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }));
  journal.position.set(centre.x, centre.y + 0.012, centre.z);
  journal.rotation.y = 0.25;
  ville.add(journal);
  PLACE_GAZETTE.x = centre.x;
  PLACE_GAZETTE.z = centre.z;
}
const PLACE_GAZETTE = { x: INTERIEUR.x + 2.4, z: INTERIEUR.z + 0.4 };

/** Les modèles Tripo de meubles n'ont pas tous leur devant du même côté. */
const FACE_MEUBLES: Record<string, number> = { 'interieur-armoire': Math.PI / 2 };
points.push(
  { verbe: 'Entrer', nom: 'Ta maison', x: PORTE_MAISON.x, z: PORTE_MAISON.z, visible: () => !dansLaMaison, action: () => allerA(ENTREE_INTERIEUR.x, ENTREE_INTERIEUR.z, Math.PI, true) },
  {
    verbe: 'Sortir',
    nom: '',
    x: SORTIE_INTERIEUR.x,
    z: SORTIE_INTERIEUR.z,
    rayon: 1.4,
    visible: () => dansLaMaison,
    action: () => (gazetteLue() ? allerA(PORTE_MAISON.x, PORTE_MAISON.z + 1, 0, false) : annoncerEnVille(gazetteT.textes.fermee)),
  },
  {
    verbe: gazetteT.textes.lire,
    nom: gazetteT.textes.journal,
    get x() {
      return PLACE_GAZETTE.x;
    },
    get z() {
      return PLACE_GAZETTE.z;
    },
    rayon: 2,
    visible: () => dansLaMaison,
    action: () => void ouvrirLaGazette(),
  },
  { verbe: 'Regarder', nom: 'Ta photo', x: PANNEAU_PRENOM.x, z: PANNEAU_PRENOM.z, rayon: 1.6, visible: () => dansLaMaison, action: () => regarderPhoto('enfant') },
  { verbe: 'Regarder', nom: 'Ta famille', x: CADRE_FAMILLE.x, z: CADRE_FAMILLE.z, rayon: 1.8, visible: () => dansLaMaison, action: () => regarderPhoto('famille') },
);

await poserInterieur();

// --- La Gazette de MiniVille : chaque jour, on la lit dans la maison avant de sortir ----------
const gazetteLue = (): boolean => etat.gazette.valideLe === aujourdhuiVille();
// La tâche du chapitre du jour (grande aventure) et les demandes du rêve rejoignent les demandes.
sourcesDeDemandes(() => demandesVenues(etat, aujourdhuiVille()));
majSeance();
if (aventureAujourdhui(etat, aujourdhuiVille()).change) void sauverEtat(etat);

/** Les quêtes du jour. */
function quetesDuJour(): Quete[] {
  const jour = aujourdhuiVille();
  const q = revisionDuJour(etat.dictee, jour).quotidien;
  const devoirs = devoirsPourLaGazette();
  return quetesDeLaGazette({
    jour: aujourdhuiVille(),
    attraction: etat.attraction,
    nomsAttractions: Object.fromEntries(attractions.attractions.map((a) => [a.id, a.nom])),
    prenomsProposes: PRENOMS_ATTRACTION,
    dictee: etat.dictee,
    motsDuJour: { mots: q.mots, fini: q.fini },
    annonces: donneursDuJour(),
    devoirs: { duJour: devoirs.fiches, autres: devoirs.autres, finis: devoirsFinis(avanceeDevoirs()) },
    hasard: Math.random,
  });
}
async function ouvrirLaGazette(): Promise<void> {
  const jour = aujourdhuiVille();
  const { quete, change } = aventureAujourdhui(etat, jour);
  if (change) void sauverEtat(etat);
  const aventure = aventurePourLaGazette(etat, quete);
  const quetes = quetesDuJour();
  const prep = sauvegardeDuJeu().preparation;
  const lecon = leconDuJour(etat.gazette.lecons, jour, devoirsPourLaGazette().fiches.map((f) => f.id), prep?.jour === jour ? prep.lecon : undefined);
  const nouvelle = nouvelleDuJour(etat.nouvellesRecues, etat.gazette.nouvelles, jour);
  const edition = editionDuJour(etat.gazette, quetes, jour, etat.prenom, aventure ?? undefined, lecon ?? undefined, nouvelle ? articleDe(nouvelle) : undefined);
  const lundi = lundiDe(jour);
  const premiere = etat.gazette.premiere || lundi;
  const semaine = Math.round((Date.parse(lundi) - Date.parse(premiere)) / (7 * 86400000)) + 1;
  const questions = questionnaire(edition, Math.random);
  const avant = commandes.actives;
  commandes.actives = false;
  occupe = true;
  const ok = await lireLaGazette({
    edition,
    questions,
    reserve: reserve(edition, questions, Math.random),
    date: new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
    semaine,
    visiter: () => ouvrirLaCarte(true),
    // Les statistiques : la compétence de chaque question (leçon, aventure, histoire, quêtes).
    noter: (q, juste, reponse, duree) => {
      const sansAccent = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const competence =
        lecon && lecon.questions.includes(q)
          ? `lecons.${sansAccent(lecon.matiere)}.${lecon.id}`
          : aventure?.questions.includes(q)
            ? 'lecture.aventure'
            : edition.nouvelle?.questions.includes(q) || (edition.type === 'histoire' && edition.histoire.questions.includes(q))
              ? 'lecture.histoire'
              : 'lecture.quetes';
      noterReponse({ stand: 'gazette', competence, element: q.question.slice(0, 80), reponse, reussi: juste, aide: false, duree });
    },
    // La prime du reporter : seulement au premier questionnaire du jour.
    primeOuverte: etat.gazette.essaiLe !== jour,
    commence: () => {
      if (etat.gazette.essaiLe === jour) return;
      etat.gazette.essaiLe = jour;
      void sauverEtat(etat);
    },
  });
  occupe = false;
  commandes.actives = avant;
  if (!ok) return;
  if (ok.prime.length) {
    etat.porteMonnaie = ajouterArgent(etat.porteMonnaie, ok.prime);
    rafraichirHud();
  }
  const g = etat.gazette;
  g.premiere = premiere;
  g.valideLe = jour;
  if (edition.type === 'histoire') g.histoiresLues = [...new Set([...g.histoiresLues, lundi])];
  if (nouvelle) g.nouvelles = { ...g.nouvelles, [nouvelle.id]: jour };
  if (lecon) g.lecons = { ...g.lecons, [lecon.id]: jour };
  // La fin de l'aventure lue (et sa morale) : la suivante commencera demain.
  if (aventure?.morale) etat.grandeQuete = { ...etat.grandeQuete, finLue: true };
  const resume =
    edition.type === 'histoire'
      ? `Semaine ${semaine} : histoire « ${edition.histoire.titre} » lue.`
      : edition.type === 'quetes'
        ? `Quêtes en cours : ${edition.quetes.map((q) => q.titre).join(', ')}.`
        : `Bilan de la semaine : ${edition.quetes.map((q) => q.titre).join(', ')} finies.`;
  const resumeAventure = aventure ? ` ${aventure.titre}, ${aventure.sousTitre.charAt(0).toLocaleLowerCase('fr')}${aventure.sousTitre.slice(1)}.` : '';
  const lecture = ok.total ? ` Du premier coup : ${ok.premierCoup} sur ${ok.total}.` : '';
  g.chronique = [...g.chronique, { jour, texte: resume + resumeAventure + lecture }].slice(-200);
  void sauverEtat(etat);
}
// Chaque jour, le jeu commence dans la maison, et la porte reste fermée jusqu'à la Gazette lue.
if (!gazetteLue() && (!adresse.has('essai') || adresse.has('maison'))) {
  dansLaMaison = true;
  heros.racine.position.set(ENTREE_INTERIEUR.x, 0.06, ENTREE_INTERIEUR.z);
  heros.racine.rotation.y = Math.PI;
  setTimeout(() => annoncerEnVille(gazetteT.textes.fermee), 1500);
}

// --- La carte : un bouton en haut à droite ; la ville vue du ciel, prise dans la scène -----------
let planDeLaVille: Plan | null = null;
let portrait: string | null = null;
/** Le personnage en miniature pour la carte : photographié seul, de face, sur un fond magenta qu'on
 *  rend ensuite transparent. */
function portraitDuHeros(): string | null {
  const CALQUE = 7;
  const h = heros.racine;
  h.traverse((o) => o.layers.enable(CALQUE));
  soleil.layers.enable(CALQUE);
  ciel.layers.enable(CALQUE);
  const toile = renderer.domElement;
  const cam = new THREE.PerspectiveCamera(26, toile.width / toile.height, 0.1, 50);
  cam.layers.set(CALQUE);
  const a = h.rotation.y;
  cam.position.set(h.position.x + Math.sin(a) * 5, h.position.y + 2.4, h.position.z + Math.cos(a) * 5);
  cam.lookAt(h.position.x, h.position.y + 0.95, h.position.z);
  const fond = scene.background;
  scene.background = new THREE.Color(0xff00ff);
  scene.fog = null;
  renderer.render(scene, cam);
  scene.background = fond;
  scene.fog = brume;
  h.traverse((o) => o.layers.disable(CALQUE));
  soleil.layers.disable(CALQUE);
  ciel.layers.disable(CALQUE);
  // Le carré du milieu de l'écran, réduit, sans le magenta.
  const cote = Math.min(toile.width, toile.height) * 0.62;
  const sortie = Object.assign(document.createElement('canvas'), { width: 160, height: 160 });
  const g = sortie.getContext('2d');
  g?.drawImage(toile, (toile.width - cote) / 2, (toile.height - cote) / 2, cote, cote, 0, 0, 160, 160);
  // On remet la ville à l'écran : derrière la carte, elle ne se redessine pas, et le magenta restait.
  renderer.render(scene, camera);
  if (!g) return null;
  const image = g.getImageData(0, 0, 160, 160);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] ?? 0;
    const v = px[i + 1] ?? 0;
    const b = px[i + 2] ?? 0;
    // Plus le pixel est magenta, plus il est transparent (les bords restent doux).
    const magenta = Math.min(r, b) - v;
    if (magenta > 60) px[i + 3] = Math.max(0, 255 - (magenta - 60) * 3);
  }
  g.putImageData(image, 0, 0);
  return sortie.toDataURL('image/png');
}
const boutonCarte = document.body.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'bouton-carte', ariaLabel: 'Carte' }));
boutonCarte.innerHTML = `<img src="${import.meta.env.BASE_URL}icones/plan.svg" alt="" width="34" height="34" /><span>Carte</span>`;
boutonCarte.addEventListener('click', () => {
  if (occupe || enDialogue) return;
  bruitage.touche();
  void ouvrirLaCarte();
});
const boutonSons = document.body.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'bouton-sons', ariaLabel: menusT.sons.titre }));
boutonSons.innerHTML = `<img src="${import.meta.env.BASE_URL}icones/son.svg" alt="" width="34" height="34" />`;
boutonSons.addEventListener('click', () => {
  if (occupe || enDialogue) return;
  bruitage.touche();
  occuper(true);
  void menuSons().then(() => occuper(false));
});
/** « Séance du jour », en haut de l'écran : ce qui reste à faire ; « Voir » le montre sur la carte. */
async function ouvrirLaSeance(): Promise<void> {
  if (occupe || enDialogue) return;
  occuper(true);
  const viser = await menuSeance(etapesDeLaSeance(), quetesPourLaCarte(), await elementsDuCode());
  occuper(false);
  if (viser) await ouvrirLaCarte(false, viser);
}
/** Toutes les quêtes à montrer sur la carte : les longues (celles de la semaine, le chantier) et
 *  celles du jour (demandes des habitants, courrier, pêche, mûres, potager, révision, stands). */
const PICTO_LONGUES: Partial<Record<string, Picto>> = { attraction: 'fete', mots: 'crayon', annonces: 'parler' };
function quetesPourLaCarte(pourLaCarte = true): QueteCarte[] {
  const Q = carteT.quetes;
  const jour = aujourdhuiVille();
  const liste: QueteCarte[] = quetesDuJour()
    // Les devoirs ont déjà les repères des stands de la fête.
    .filter((q) => !q.faite && q.id !== 'devoirs')
    .map((q): QueteCarte => ({ ...(q.lieu === 'fete' ? FORAIN_ROUE : LIEUX.tableau), titre: q.titre, texte: q.phrases.join(' '), longue: true, picto: PICTO_LONGUES[q.id] ?? 'etoile', hauteur: q.lieu === 'fete' ? 2.7 : 3.2 }));
  const lieuChantier = etat.projets.enCours ? LIEUX_PROJETS[etat.projets.enCours] : undefined;
  if (lieuChantier && !etat.projets.termine) liste.push({ ...lieuChantier, ...Q.chantier, longue: true, picto: 'marteau', hauteur: 5 });
  const duJour = (lieu: { x: number; z: number }, q: { titre: string; texte: string }, picto: Picto, hauteur = 2.6): void => {
    liste.push({ x: lieu.x, z: lieu.z, titre: q.titre, texte: q.texte, longue: false, picto, hauteur });
  };
  const habitants: Array<{ id: string; nom: string; lieu: { x: number; z: number }; elle: boolean }> = [
    { id: 'epiciere', nom: 'L’épicière', lieu: EPICIERE, elle: true },
    { id: 'forain-chamboule', nom: 'Le forain', lieu: FORAIN, elle: false },
    { id: 'postiere', nom: posteT.textes.nom, lieu: POSTIERE, elle: true },
  ];
  for (const h of habitants) {
    if (!aUneQuete(h.id)) continue;
    const q = h.elle ? Q.demandeF : Q.demande;
    duJour(h.lieu, { titre: q.titre, texte: q.texte.replace('{nom}', h.nom) }, 'coeur');
  }
  if (peutTrier(etat.poste, jour)) duJour(POSTIERE, Q.courrier, 'trier');
  if (peutPecher(etat.riviere, jour)) duJour(LIEUX.ponton, Q.peche, 'pecher', 1.6);
  if (buissonsCharges(etat.riviere, jour).length) duJour(BUISSONS_MURES[0] ?? LIEUX.ponton, Q.mures, 'cueillir', 1.8);
  if (etat.parcelles.some((p) => p.graine && !p.arrosages.includes(jour))) duJour(LIEUX.potager, Q.potager, 'planter', 1.6);
  if (vergerAttend(etat, jour)) duJour(LIEUX.verger, Q.verger, 'arbre', 1.6);
  const q = etat.dictee.quotidien;
  if (etat.dictee.mots.length && (!(q.jour === jour && q.fini) || concoursAFaire(etat.dictee, jour))) duJour(LIEUX.tableau, Q.revision, 'crayon', 3.2);
  // Sur la carte, un seul repère pour la fête ; dans la ville, un au-dessus de chaque forain à aider.
  if (!toutFini()) {
    if (pourLaCarte) duJour(LIEUX.fete, Q.stands, 'jouer');
    else for (const id of Object.keys(FETE.stands) as IdStand[]) if (!standFini(id)) duJour(devantLeStand(FETE.stands[id]), Q.stands, 'jouer');
  }
  if (quai?.ouvert()) duJour(FETE.quai.embarquer, quaiT.carte, 'naviguer', 3.1);
  liste.push(...tortue.quetes(pourLaCarte).map((x): QueteCarte => ({ ...x, picto: 'tortue' })));
  return liste;
}

// Dans la ville, un petit « ! » flotte au-dessus de chaque quête, de la même couleur que sur la
// carte (orange : quête longue ; bleu : quête du jour). La liste est revue chaque seconde.
function textureDeMarque(couleur: string): THREE.CanvasTexture {
  const t = document.createElement('canvas');
  t.width = t.height = 96;
  const g = t.getContext('2d')!;
  g.fillStyle = 'white';
  g.beginPath();
  g.arc(48, 48, 44, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = couleur;
  g.beginPath();
  g.arc(48, 48, 36, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'white';
  g.font = 'bold 58px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('!', 48, 52);
  const x = new THREE.CanvasTexture(t);
  x.colorSpace = THREE.SRGBColorSpace;
  return x;
}
const MARQUE_LONGUE = new THREE.SpriteMaterial({ map: textureDeMarque('#f0703c'), fog: true });
const MARQUE_DU_JOUR = new THREE.SpriteMaterial({ map: textureDeMarque('#3b8fd9'), fog: true });
const marques: THREE.Sprite[] = [];
let marquesPosees: QueteCarte[] = [];
let prochainesMarques = 0;
animerLesMarques = animerMarques;
function animerMarques(t: number, maintenant: number): void {
  if (maintenant > prochainesMarques) {
    prochainesMarques = maintenant + 1000;
    marquesPosees = quetesPourLaCarte(false);
    while (marques.length < marquesPosees.length) {
      const s = new THREE.Sprite(MARQUE_DU_JOUR);
      s.scale.setScalar(0.55);
      ville.add(s);
      marques.push(s);
    }
    marques.forEach((s, i) => {
      const q = marquesPosees[i];
      s.visible = Boolean(q);
      if (q) s.material = q.longue ? MARQUE_LONGUE : MARQUE_DU_JOUR;
    });
  }
  marquesPosees.forEach((q, i) => {
    const s = marques[i];
    if (s) s.position.set(q.x, q.hauteur + Math.sin(t * 2.4 + i) * 0.08, q.z);
  });
}

/** La ville photographiée sans brouillard ni personnage (sa miniature le remplace), une fois par
 *  partie : elle ne change guère en une séance. La photo gèle l'écran près d'une seconde sur la
 *  tablette : elle est prise au chargement du jeu, pas à la première ouverture de la carte. */
function preparerLePlan(lieux = lieuxDeLaCarte(etat.projets.construits.includes('boulangerie'))): Plan {
  const visible = heros.racine.visible;
  transparence.toutRemettre();
  heros.racine.visible = false;
  planDeLaVille = sansBrume(() => photographierLaVille(renderer, scene, lieux));
  heros.racine.visible = visible;
  return planDeLaVille;
}

/** Ouvre la carte, avec un repère sur chaque quête de la semaine pas encore finie ; deLoin : sur
 *  toute la ville (depuis la Gazette) ; viser : sur cette quête (depuis la séance du jour). */
function ouvrirLaCarte(deLoin = false, viser?: QueteCarte): Promise<void> {
  const avant = commandes.actives;
  commandes.actives = false;
  const p = dansLaMaison ? LIEUX.maison : heros.racine.position;
  const lieux = lieuxDeLaCarte(etat.projets.construits.includes('boulangerie'));
  // Le personnage en miniature (il peut avoir changé de tenue) ; dans la maison, il n'y en a pas
  // de photo à faire hors de la ville : on garde la dernière.
  if (!dansLaMaison || !portrait) portrait = portraitDuHeros();
  montrerLePortrait();
  const plan = planDeLaVille ?? preparerLePlan(lieux);
  return ouvrirCarte(plan, lieux, { x: p.x, z: p.z, portrait }, quetesPourLaCarte(), { deLoin, viser }).then(() => {
    commandes.actives = avant;
  });
}

// Le prénom du personnage : demandé à la première arrivée, affiché en haut de l'écran ; il se
// change dans la maison.
const pastillePrenom = Object.assign(document.createElement('p'), { className: 'hud-prenom' });
const visage = Object.assign(document.createElement('span'), { className: 'hud-visage', hidden: true });
const prenomAffiche = Object.assign(document.createElement('span'), { className: 'hud-prenom-mot', textContent: etat.prenom });
pastillePrenom.append(visage, prenomAffiche);
/** Le visage du personnage à côté de son prénom, avec la tenue qu'il porte. */
function montrerLePortrait(): void {
  if (!portrait) return;
  visage.style.backgroundImage = `url(${portrait})`;
  visage.hidden = false;
}
(document.querySelector('.hud-ville') ?? document.body).prepend(pastillePrenom);
async function choisirPrenom(): Promise<void> {
  const avant = commandes.actives;
  commandes.actives = false;
  const prenom = await ecrirePrenom('Comment s’appelle ton personnage ?', etat.prenom || undefined);
  commandes.actives = avant;
  if (!prenom) return;
  etat.prenom = prenom;
  retenirPrenomEcrit(prenom);
  prenomAffiche.textContent = prenom;
  void sauverEtat(etat);
}
/** Prépare tout ce qui servira en promenade : ce qui se cache derrière un bâtiment, ce qui n'est pas
 *  encore visible, et l'ombre de toute la ville (chaque sorte d'objet a la sienne). Un shader
 *  préparé en marchant fait perdre plusieurs images. */
function preparerLaPromenade(): void {
  renderer.compile(scene, camera);
  const cote = Math.max(BORDS.xMax, -BORDS.xMin, BORDS.zMax, -BORDS.zMin);
  const c = soleil.shadow.camera;
  const etendre = (demi: number): void => {
    c.left = c.bottom = -demi;
    c.right = c.top = demi;
    c.updateProjectionMatrix();
  };
  if (qualite === 'haute') {
    etendre(cote * 1.5);
    soleilSur(0, 0);
    renderer.shadowMap.needsUpdate = true;
  }
  // Toute la ville, vue de très haut.
  const deHaut = new THREE.PerspectiveCamera(60, 1, 1, cote * 6);
  deHaut.position.set(0, cote * 2.6, 1);
  deHaut.lookAt(0, 0, 0);
  transparence.toutPreparer(() => renderer.render(scene, deHaut));
  if (qualite === 'haute') etendre(OMBRE);
}
// Tout est posé : une ombre douce au pied de chaque chose.
if (qualite === 'haute') ville.add(creerOmbresDouces(obstacles, HIVER));
// La photo de la carte, pendant le chargement (voir preparerLePlan). Elle dessine toute la ville :
// les shaders et les textures sont prêts pour la première image.
eclairerLeMoment(true);
// La carte des ombres d'abord : sans elle, les shaders qui la lisent refusent de dessiner.
soleilSur(heros.racine.position.x, heros.racine.position.z);
renderer.shadowMap.needsUpdate = true;
preparerLePlan();
preparerLaPromenade();
refaireLePortrait = () => {
  portrait = portraitDuHeros() ?? portrait;
  montrerLePortrait();
};
refaireLePortrait();
soleilSur(heros.racine.position.x, heros.racine.position.z);
renderer.shadowMap.needsUpdate = true;
villePrete = true;
eclairerLeMoment(dansLaMaison);
debutMesure = performance.now() + 5000;
document.body.dataset.pret = '1';
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    const attente = document.getElementById('attente');
    attente?.classList.add('fini');
    setTimeout(() => attente?.remove(), 600);
  }),
);
if (!etat.prenom && !adresse.has('essai')) void choisirPrenom();

// Le code du jour (code-du-jour.ts) : tout fini, et 30 minutes de jeu dans la journée. Le temps
// compte quand le jeu est à l'écran ; en veille ou derrière une autre appli, il s'arrête.
sourceDuCode({
  ateliers: avanceeAteliers,
  rose: () => queteDuJour(etat.tortue, aujourdhuiVille(), tortueT.etapes.length),
  secondes: tempsDuJour,
  dejaMontre: codeDejaMontre,
  noterMontre: noterCodeMontre,
});
majSeance();
{
  let avant = performance.now();
  setInterval(() => {
    const t = performance.now();
    // Une seconde sautée (tablette ralentie) compte, pas une veille.
    if (document.visibilityState === 'visible') ajouterDuTemps(Math.min(3, (t - avant) / 1000));
    avant = t;
    if (!occupe && !enDialogue) void annoncerLeCode();
  }, 1000);
  document.addEventListener('visibilitychange', () => {
    avant = performance.now();
    if (document.visibilityState === 'hidden') ajouterDuTemps(0, true);
  });
}

// L'appli MiniVille s'ouvre ici : plein écran au premier toucher, et mise à jour proposée
// seulement quand l'enfant se promène (jamais pendant un exercice ou un dialogue).
surveillerModeApp();
bandeauEssai();
// Le son ne peut démarrer qu'après un toucher (règle des navigateurs).
addEventListener('pointerdown', demarrerSon, { capture: true });
if (import.meta.env.PROD) surveillerMiseAJour(() => !occupe && !enDialogue);

// « ?essai » : placer le personnage d'un coup (essais et captures).
if (adresse.has('essai')) {
  Object.assign(window, {
    essai: {
      placer(x: number, z: number): void {
        // Sans ça, un personnage parti de sa maison restait entre ses murs, où qu'on le pose.
        dansLaMaison = dedans(x, z);
        eclairerLeMoment(dansLaMaison);
        heros.racine.position.set(x, 0.06, z);
      },
      /** Plan rapproché sur le héros, vu sous cet angle (0 : de face), ou null pour revenir. */
      gros(angle: number | null): void {
        grosPlan = angle === null ? null : { angle };
      },
      vue(...v: number[]): void {
        vueFixe = v.length === 6 ? (v as [number, number, number, number, number, number]) : null;
      },
      grandDefi: essaiGrandDefi,
      /** Les lieux où l'on peut agir : un menu s'ouvre d'un coup, sans y marcher (captures). */
      points,
      tour: () => void faireUnTour(),
      prenom: () => void choisirPrenom(),
      gazette: () => void ouvrirLaGazette(),
      liste: () => dictee.ouvrirLaListe(),
      stand: (id: IdStand) => ouvrirStand(id),
      manege: (id: IdManege, niveau?: number) => void tourDeManege(id, niveau),
      /** L'état de la ville (celui de l'essai, jamais enregistré avec la vraie partie). */
      etat,
      /** Le moteur et la scène, pour mesurer la fluidité et la mémoire. */
      moteur: { renderer, scene, camera },
      /** Le trésor de Rose : va à cette étape (6 : la petite tortue est adoptée), puis « S'occuper ». */
      tortue: (etape: number, coeurs?: number) => tortue.aller(etape, coeurs),
      soins: () => tortue.soins(),
      donner: (produit: string, n: number) => {
        etat.panier = { ...etat.panier, [produit]: (etat.panier[produit] ?? 0) + n };
      },
    },
  });
}
