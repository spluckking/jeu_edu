// Fabrique les modèles faits avec Blender (gratuit, sans compte ni crédits), puis les allège et les
// range dans public/modeles/. Blender n'ouvre pas sa fenêtre.
//
//   node scripts/blender/faire.mjs ID…           fabrique ces modèles
//   node scripts/blender/faire.mjs --essai ID…   sans toucher à public/modeles (voir l'image .png
//                                                à côté du .brut.glb, dans node_modules/.cache/modeles)
//   … --rapide : cuisson brouillon ; … --planche : une image de chaque geste des animaux
//
// Chaque identifiant est une fonction d'un des scripts Python de ce dossier. Les scripts différents
// tournent en même temps (deux au plus : la mémoire de la carte graphique du PC est petite).

import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample, weld } from '@gltf-transform/functions';

const ICI = dirname(fileURLToPath(import.meta.url));
const RACINE = join(ICI, '..', '..');
const BRUTS = join(RACINE, 'node_modules', '.cache', 'modeles');
const SORTIE = join(RACINE, 'public', 'modeles');

/** Blender : le chemin donné par BLENDER, ou la version la plus récente installée. */
function blender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const base = 'C:/Program Files/Blender Foundation';
  const v = existsSync(base) ? readdirSync(base).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).at(-1) : null;
  if (!v) throw new Error('Blender est introuvable : installe-le, ou donne son chemin dans BLENDER.');
  return join(base, v, 'blender.exe');
}

/** Dans quel script est chaque modèle : « def tableau_mots( » donne « tableau-mots ». */
const scripts = new Map();
for (const f of readdirSync(ICI).filter((f) => f.endsWith('.py') && !/^(atelier|squelette)/.test(f)))
  for (const [, nom] of readFileSync(join(ICI, f), 'utf8').matchAll(/^MODELES\[['"]([\w-]+)['"]\]/gm)) scripts.set(nom, f);

const essai = process.argv.includes('--essai');
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const inconnus = ids.filter((id) => !scripts.has(id));
if (!ids.length || inconnus.length) {
  console.log(`${inconnus.length ? `Inconnu : ${inconnus.join(', ')}. ` : ''}Modèles : ${[...scripts.keys()].join(', ')}`);
  process.exit(1);
}

const lancer = (id) =>
  new Promise((ok, non) => {
    execFile(blender(), ['-b', '--factory-startup', '--python-exit-code', '1', '-P', join(ICI, scripts.get(id)), '--', id, ...process.argv.filter((a) => a === '--planche' || a === '--rapide')], { maxBuffer: 5e7, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }, (e, sortie, erreurs) => {
      if (e) return non(new Error(`${id} : ${(erreurs + sortie).split('\n').filter((l) => /Error|error|line \d+/.test(l)).slice(-12).join('\n')}`));
      console.log(sortie.match(/^(MODELE|TEMPS) .*/gm)?.join(' | '));
      ok();
    });
  });

// Les petites images dessinées par un script (« vignette » dans tortue.py) vont avec les icônes.
const VIGNETTES = join(BRUTS, 'icones');
rmSync(VIGNETTES, { recursive: true, force: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const file = [...ids];
await Promise.all(
  [0, 1].map(async () => {
    for (let id = file.shift(); id; id = file.shift()) {
      // --exporter : reprend la dernière cuisson, sans relancer Blender.
      if (!process.argv.includes('--exporter')) await lancer(id);
      if (essai) continue;
      const doc = await io.read(join(BRUTS, `${id}.brut.glb`));
      await doc.transform(dedup({ keepUniqueNames: true }), weld(), resample(), prune({ keepAttributes: false }), quantize());
      const chemin = join(SORTIE, `${id}.glb`);
      await io.write(chemin, doc);
      console.log(`  ${id}.glb : ${Math.round(statSync(chemin).size / 1024)} Ko`);
    }
  }),
);
if (!essai && existsSync(VIGNETTES))
  for (const f of readdirSync(VIGNETTES)) await sharp(join(VIGNETTES, f)).webp({ quality: 86 }).toFile(join(RACINE, 'public', 'icones', f.replace('.png', '.webp')));
