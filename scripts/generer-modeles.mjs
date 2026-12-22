// Génère les modèles 3D de la ville avec l'API Tripo (image vers 3D), puis les allège pour la
// tablette, dans public/modeles/. La tablette n'appelle jamais Tripo : elle lit les fichiers GLB.
//
//   node scripts/generer-modeles.mjs                 tout ce qui manque
//   node scripts/generer-modeles.mjs --refaire ID    régénère ce modèle (nouvelle dépense)
//   node scripts/generer-modeles.mjs --solde         affiche le solde de crédits API
//   node scripts/generer-modeles.mjs --image ID…     dessine seulement les images de départ (à regarder avant la 3D)
//   node scripts/generer-modeles.mjs --seulement ID… génère ces modèles-là, huit à la fois
//
//   node scripts/generer-modeles.mjs --depuis FICHIER ID   reprend un modèle téléchargé de Tripo Studio
//   node scripts/generer-modeles.mjs --heros   refait les images des tenues (buste et corps entier)
//     (GLB à la racine du projet) : il est allégé et rangé dans public/modeles/ID.glb ;
//     une image (PNG, WebP) devient l'icône public/icones/ID.webp, avec son fond clair rendu
//     transparent (remplissage depuis les bords).
//
// Le genre « icone » n'a pas de 3D : son image est réduite en WebP 256 px dans public/icones/
// (images de l'interface : produits de l'épicerie…).
//
// Un modèle a soit une image de départ (« image »), soit une description (« prompt ») : l'image
// est alors dessinée par Tripo (GPT Image 2, 10 crédits) et gardée dans content/modeles/images/.
// Avec « depuis », elle est redessinée à partir de l'image d'un autre modèle (même personnage, autre
// tenue ; 10 crédits). « budget » : le nombre de triangles au plus, si celui du genre ne va pas.
//
// La liste est dans content/modeles/modeles.json. Chaque tâche Tripo réussie est notée dans
// content/modeles/taches.json : relancer le script ne repaie pas un modèle déjà fait.
// La clé est lue dans .env (TRIPO_API_KEY), jamais affichée ni écrite ailleurs.
//
// Coûts (crédits API, 1 crédit = 0,01 $) : image vers 3D texturé 30 ; squelette 25 ;
// 10 par animation.

import { allegerLesTextures } from './textures-modeles.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const RACINE = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const API = 'https://openapi.tripo3d.ai/v3';
const SORTIE = join(RACINE, 'public', 'modeles');
const BRUTS = join(RACINE, 'node_modules', '.cache', 'modeles');
const CATALOGUE = join(RACINE, 'content', 'modeles', 'modeles.json');
const TACHES = join(RACINE, 'content', 'modeles', 'taches.json');
const GLTF = join(RACINE, 'node_modules', '@gltf-transform', 'cli', 'bin', 'cli.js');
const ICONES = join(RACINE, 'public', 'icones');

/** Budget de triangles par genre de modèle (docs/VILLE.md). */
const BUDGET = { personnage: 10000, batiment: 15000, objet: 3000 };

function cle() {
  const env = existsSync(join(RACINE, '.env')) ? readFileSync(join(RACINE, '.env'), 'utf8') : '';
  const ligne = env.split(/\r?\n/).find((l) => l.startsWith('TRIPO_API_KEY='));
  const valeur = ligne?.slice('TRIPO_API_KEY='.length).trim().replace(/^['"]|['"]$/g, '');
  if (!valeur) throw new Error('TRIPO_API_KEY manque dans .env');
  return valeur;
}
// La clé n'est demandée que pour parler à l'API (pas pour reprendre un fichier de Studio).
const CLE = process.argv.includes('--depuis') || process.argv.includes('--heros') ? '' : cle();
const entetes = { Authorization: `Bearer ${CLE}` };

async function appel(chemin, options = {}) {
  let r;
  // Trop de tâches en même temps (429) : on attend son tour, comme l'API le demande. Tripo ne dessine
  // qu'une image à la fois, et fait dix modèles à la fois.
  for (let essai = 0; essai < 60; essai++) {
    r = await fetch(`${API}${chemin}`, { ...options, headers: { ...entetes, ...(options.headers ?? {}) } });
    if (r.status !== 429) break;
    const attente = Number(r.headers.get('Retry-After')) || 10;
    await new Promise((ok) => setTimeout(ok, Math.min(60, Math.max(5, attente)) * 1000));
  }
  const corps = await r.json().catch(() => ({}));
  if (!r.ok || corps.code !== 0) throw new Error(`${chemin} : ${r.status} ${JSON.stringify(corps).slice(0, 300)}`);
  return corps.data;
}

const solde = async () => appel('/account/balance');

async function envoyerImage(fichier) {
  const forme = new FormData();
  forme.append('file', new Blob([readFileSync(fichier)], { type: 'image/png' }), basename(fichier));
  return (await appel('/files', { method: 'POST', body: forme })).file_token;
}

async function tache(chemin, corps) {
  const d = await appel(chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  return d.task_id;
}

/** Attend la fin d'une tâche ; renvoie sa sortie. */
async function attendre(id, nom) {
  const debut = Date.now();
  for (;;) {
    const t = await appel(`/tasks/${id}`);
    if (t.status === 'success') {
      console.log(`  ${nom} : fini (${t.credits_consumed ?? '?'} crédits)`);
      return t.output;
    }
    if (['failed', 'cancelled', 'banned', 'expired'].includes(t.status)) throw new Error(`${nom} : ${t.status} ${t.error_message ?? ''}`);
    if (Date.now() - debut > 15 * 60 * 1000) throw new Error(`${nom} : trop long (${t.status})`);
    if (process.stdout.isTTY) process.stdout.write(`\r  ${nom} : ${t.status} ${t.progress ?? 0} %   `);
    await new Promise((r) => setTimeout(r, 5000));
  }
}

async function telecharger(url, fichier) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`téléchargement : ${r.status}`);
  writeFileSync(fichier, Buffer.from(await r.arrayBuffer()));
}

/** Textures en 1024 pixels au plus, au format WebP : le modèle tient en environ 1 Mo. */
function alleger(entree, sortie) {
  const intermediaire = `${sortie}.tmp.glb`;
  execFileSync(process.execPath, [GLTF, 'resize', entree, intermediaire, '--width', '1024', '--height', '1024'], { stdio: 'ignore' });
  execFileSync(process.execPath, [GLTF, 'webp', intermediaire, sortie, '--quality', '85'], { stdio: 'ignore' });
  execFileSync(process.execPath, ['-e', `require('fs').unlinkSync(${JSON.stringify(intermediaire)})`]);
}

/** Rend transparent le fond uni d'une image : tout ce qui touche les bords et ressemble à la
 *  couleur du coin, de proche en proche. Les bords de l'objet gardent un léger fondu. Les poches de
 *  fond enfermées dans l'objet (entre les queues de deux cerises…) partent aussi, si elles sont
 *  assez grandes pour ne pas être un reflet. */
function detourer(px, l, h, net = 25, doux = 60) {
  const fond = [px[0], px[1], px[2]];
  const ecart = (i) => Math.abs(px[i] - fond[0]) + Math.abs(px[i + 1] - fond[1]) + Math.abs(px[i + 2] - fond[2]);
  const vu = new Uint8Array(l * h);
  const voisins = (k, f) => {
    const x = k % l;
    const y = (k - x) / l;
    if (x > 0) f(k - 1);
    if (x < l - 1) f(k + 1);
    if (y > 0) f(k - l);
    if (y < h - 1) f(k + l);
  };
  const remplir = (pile) => {
    while (pile.length) {
      const k = pile.pop();
      if (vu[k]) continue;
      vu[k] = 1;
      const e = ecart(k * 4);
      if (e > doux) continue;
      px[k * 4 + 3] = e < net ? 0 : Math.round(((e - net) / (doux - net)) * 255);
      voisins(k, (v) => pile.push(v));
    }
  };
  const bords = [];
  for (let x = 0; x < l; x++) bords.push(x, (h - 1) * l + x);
  for (let y = 0; y < h; y++) bords.push(y * l, y * l + l - 1);
  remplir(bords);
  // Les poches enfermées : des zones de pur fond (écart < 15) d'au moins 0,5 % de l'image.
  const pris = new Uint8Array(l * h);
  for (let k0 = 0; k0 < l * h; k0++) {
    if (vu[k0] || pris[k0] || ecart(k0 * 4) >= 15) continue;
    const zone = [];
    const pile = [k0];
    pris[k0] = 1;
    while (pile.length) {
      const k = pile.pop();
      zone.push(k);
      voisins(k, (v) => {
        if (!vu[v] && !pris[v] && ecart(v * 4) < 15) {
          pris[v] = 1;
          pile.push(v);
        }
      });
    }
    if (zone.length >= l * h * 0.005) remplir(zone);
  }
}

const lireTaches = () => (existsSync(TACHES) ? JSON.parse(readFileSync(TACHES, 'utf8')) : {});
/** Note une tâche réussie. Le fichier est relu à chaque fois : plusieurs modèles se font en même temps. */
function noterTache(id, tache) {
  const t = lireTaches();
  t[id] = { ...(t[id] ?? {}), ...tache };
  writeFileSync(TACHES, `${JSON.stringify(t, null, 2)}\n`);
}

/** Fait ce travail pour chaque élément, quelques-uns à la fois ; un échec n'arrête pas les autres. */
async function plusieurs(liste, travail, ensemble = 4) {
  const file = [...liste];
  const rates = [];
  const ouvrier = async () => {
    for (let x = file.shift(); x; x = file.shift()) {
      try {
        await travail(x);
      } catch (e) {
        rates.push(x.id);
        console.error(`${x.id} : raté. ${e.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: ensemble }, ouvrier));
  if (rates.length) process.exitCode = 1;
}

/** Dessine l'image de départ d'après la description du modèle (si elle n'existe pas encore). */
async function imageDeDepart(m) {
  const fichier = join(RACINE, 'content', 'modeles', 'images', `${m.id}.png`);
  if (existsSync(fichier)) return fichier;
  const id = m.depuis
    ? await tache('/generation/image-to-image', {
        model: 'chat_image_2.5_sunburst',
        input: await envoyerImage(join(RACINE, 'content', 'modeles', 'images', `${m.depuis}.png`)),
        prompt: m.prompt,
        size: '1024x1024',
        output_format: 'png',
      })
    : await tache('/generation/text-to-image', { model: 'chat_image_2', prompt: m.prompt, quality: 'medium', output_format: 'png' });
  const sortie = await attendre(id, `${m.id}, image`);
  const url = sortie?.image_url ?? sortie?.generated_image_url ?? sortie?.url ?? (Array.isArray(sortie?.image_urls) ? sortie.image_urls[0] : undefined);
  if (!url) throw new Error(`${m.id} : pas d'image dans la réponse ${JSON.stringify(sortie).slice(0, 200)}`);
  await telecharger(url, fichier);
  console.log(`  → content/modeles/images/${m.id}.png`);
  return fichier;
}

/** L'image, réduite et sans son fond, dans public/icones. */
async function ecrireIcone(source, id) {
  const { default: sharp } = await import('sharp');
  mkdirSync(ICONES, { recursive: true });
  const { data, info } = await sharp(source).resize(256, 256).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  detourer(data, info.width, info.height);
  await sharp(data, { raw: info }).webp({ quality: 85, alphaQuality: 90 }).toFile(join(ICONES, `${id}.webp`));
  console.log(`${id} → public/icones/${id}.webp`);
}

/** Les images d'une tenue du héros, tirées de son dessin en pied : le buste (l'armoire, la vitrine) et
 *  le corps entier (corps-<id>, les manèges). Détourées en grand, avec une tolérance étroite : le
 *  pompon et les chaussettes sont presque de la couleur du fond. */
async function imagesDuHeros(id) {
  const { default: sharp } = await import('sharp');
  const { data, info } = await sharp(join(RACINE, 'content', 'modeles', 'images', `${id}.png`)).resize(1024, 1024).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  detourer(data, info.width, info.height, 14, 34);
  const l = info.width;
  let [x0, y0, x1, y1] = [l, l, 0, 0];
  for (let k = 0; k < l * l; k++) {
    if (data[k * 4 + 3] < 128) continue;
    const x = k % l;
    const y = (k - x) / l;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const milieu = (x0 + x1) / 2;
  const carre = async (haut, cote, taille, nom) => {
    const gauche = Math.round(milieu - cote / 2);
    const marge = 400;
    const image = await sharp(data, { raw: info }).extend({ top: marge, bottom: marge, left: marge, right: marge, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    await sharp(image).extract({ left: gauche + marge, top: Math.round(haut) + marge, width: Math.round(cote), height: Math.round(cote) }).resize(taille, taille).webp({ quality: 85, alphaQuality: 90 }).toFile(join(ICONES, `${nom}.webp`));
    console.log(`${id} → public/icones/${nom}.webp`);
  };
  const h = y1 - y0;
  await carre(y0 - h * 0.01, h * 0.63, 256, id);
  await carre(y0 - h * 0.02, h * 1.04, 384, `corps-${id}`);
}

async function icone(m, refaire, source) {
  const fini = join(ICONES, `${m.id}.webp`);
  if (!refaire && existsSync(fini)) {
    console.log(`${m.id} : déjà là`);
    return;
  }
  console.log(`${m.id} (icône)`);
  await ecrireIcone(source ?? (await imageDeDepart(m)), m.id);
}

async function produire(m, refaire) {
  if (m.genre === 'icone') return icone(m, refaire);
  const deja = refaire ? {} : (lireTaches()[m.id] ?? {});
  const fini = join(SORTIE, `${m.id}.glb`);
  if (!refaire && existsSync(fini)) {
    console.log(`${m.id} : déjà là`);
    return;
  }
  console.log(`${m.id} (${m.genre})`);
  // 1. La géométrie et la texture, à partir de l'image de départ.
  let idModele = deja.modele;
  if (!idModele) {
    const jeton = await envoyerImage(m.image ? join(RACINE, m.image) : await imageDeDepart(m));
    idModele = await tache('/generation/image-to-model', {
      input: jeton,
      model: 'v3.1-20260211',
      texture: true,
      pbr: true,
      face_limit: m.budget ?? BUDGET[m.genre] ?? 10000,
    });
    noterTache(m.id, { modele: idModele });
  }
  let sortie = await attendre(idModele, `${m.id}, modèle`);
  // 2. Pour un personnage : squelette, puis animations.
  if (m.animations?.length) {
    let idRig = deja.squelette;
    if (!idRig) {
      const verif = await attendre(await tache('/animations/rig-check', { input: idModele }), `${m.id}, vérification du squelette`);
      if (verif?.riggable === false) throw new Error(`${m.id} : Tripo ne peut pas lui faire de squelette`);
      idRig = await tache('/animations/rig', { input: idModele, model: 'v3.0-20260909', rig_type: 'biped', out_format: 'glb' });
      noterTache(m.id, { squelette: idRig });
    }
    await attendre(idRig, `${m.id}, squelette`);
    let idAnim = deja.animations;
    if (!idAnim) {
      idAnim = await tache('/animations/retarget', { input: idRig, animations: m.animations, out_format: 'glb', animate_in_place: true });
      noterTache(m.id, { animations: idAnim });
    }
    sortie = await attendre(idAnim, `${m.id}, animations`);
  }
  const url = sortie?.model_url ?? sortie?.pbr_model_url ?? sortie?.model;
  if (!url) throw new Error(`${m.id} : pas de modèle dans la réponse ${JSON.stringify(sortie).slice(0, 200)}`);
  const brut = join(BRUTS, `${m.id}.glb`);
  await telecharger(url, brut);
  alleger(brut, fini);
  await allegerLesTextures(m.id);
  console.log(`  → public/modeles/${m.id}.glb`);
  // « icone » : l'image de départ sert aussi d'image dans l'interface (lots, panier…).
  if (m.icone) await icone({ ...m, id: m.id }, true, m.image ? join(RACINE, m.image) : join(RACINE, 'content', 'modeles', 'images', `${m.id}.png`));
}

const args = process.argv.slice(2);
mkdirSync(SORTIE, { recursive: true });
mkdirSync(BRUTS, { recursive: true });
if (args.includes('--depuis')) {
  const [fichier, id] = args.slice(args.indexOf('--depuis') + 1);
  if (!fichier || !id || !existsSync(fichier)) throw new Error('usage : --depuis FICHIER ID (fichier introuvable ?)');
  if (/.glb$/i.test(fichier)) {
    const brut = join(BRUTS, `${id}.glb`);
    writeFileSync(brut, readFileSync(fichier));
    alleger(brut, join(SORTIE, `${id}.glb`));
    await allegerLesTextures(id);
    console.log(`${id} → public/modeles/${id}.glb`);
  } else {
    await ecrireIcone(fichier, id);
  }
} else if (args.includes('--heros')) {
  for (const m of JSON.parse(readFileSync(CATALOGUE, 'utf8')).modeles.filter((x) => x.id === 'enfant' || x.tenue)) await imagesDuHeros(m.id);
} else if (args.includes('--solde')) {
  console.log(await solde());
} else if (args.includes('--image')) {
  const { modeles } = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
  const demandes = args.slice(args.indexOf('--image') + 1);
  const liste = modeles.filter((x) => demandes.includes(x.id) && x.prompt);
  if (liste.length !== demandes.length) throw new Error('modèle inconnu, ou sans description');
  await plusieurs(liste, imageDeDepart, 1);
} else {
  const { modeles } = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
  const refaire = args[args.indexOf('--refaire') + 1];
  const seulement = args.includes('--seulement') ? args.slice(args.indexOf('--seulement') + 1) : null;
  const liste = args.includes('--refaire') ? modeles.filter((m) => m.id === refaire) : seulement ? modeles.filter((m) => seulement.includes(m.id)) : modeles;
  console.log('Solde avant :', (await solde()).balance, 'crédits');
  // Les modèles faits dans Studio ne passent pas par l'API.
  await plusieurs(liste.filter((x) => !x.studio), (m) => produire(m, args.includes('--refaire')), 8);
  console.log('Solde après :', (await solde()).balance, 'crédits');
}
