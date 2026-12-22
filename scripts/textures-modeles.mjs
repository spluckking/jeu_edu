// Allège la mémoire que prennent les textures des modèles de la ville. Un fichier .glb est petit
// (ses images sont en WebP), mais une fois à l'écran chaque image de 1024 pixels occupe 5,6 Mo :
// tous les modèles ensemble en prenaient 900, et la tablette finissait par fermer le jeu.
//   - la texture « métal et rugosité » est remplacée par une valeur fixe (rien n'est en métal ici) ;
//   - le relief (normales) passe à 512 pixels, et disparaît des petits objets ;
//   - les petits objets passent à 512 pixels.
//
//   node scripts/textures-modeles.mjs            tous les modèles de public/modeles
//   node scripts/textures-modeles.mjs ID…        ceux-là
//
// Sans effet sur un modèle déjà allégé. generer-modeles.mjs l'applique à chaque nouveau modèle.

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import sharp from 'sharp';

const DOSSIER = join(fileURLToPath(new URL('..', import.meta.url)), 'public', 'modeles');
/** Moins de 2 mètres à l'écran, ou jamais vu de près. */
const PETITS =
  /^(pomme|mures|pousse|parcelle|carottes-mures|tomates-mures|canard|chat|ecureuil|lapin|rouge-gorge|ourson|rocher|souche|cloture|panneau-directions|barque|cadeaux|buisson|jeune-arbre|lampadaire|table-parasol|force-metre|chariot-.*|meuble-.*|interieur-.*)$/;

export async function allegerLesTextures(id) {
  const chemin = join(DOSSIER, `${id}.glb`);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(chemin);
  const petit = PETITS.test(id);
  let change = false;
  const reduire = async (t, taille, qualite) => {
    if (!t || Math.max(...(t.getSize() ?? [0])) <= taille) return;
    const image = await sharp(t.getImage()).resize(taille, taille, { fit: 'inside' }).webp({ quality: qualite }).toBuffer();
    t.setImage(image).setMimeType('image/webp');
    change = true;
  };
  for (const m of doc.getRoot().listMaterials()) {
    if (m.getMetallicRoughnessTexture()) {
      m.setMetallicRoughnessTexture(null).setRoughnessFactor(0.85).setMetallicFactor(0);
      change = true;
    }
    if (petit && m.getNormalTexture()) {
      m.setNormalTexture(null);
      change = true;
    }
    await reduire(m.getNormalTexture(), 512, 88);
    if (petit) await reduire(m.getBaseColorTexture(), 512, 88);
  }
  if (!change) return false;
  await doc.transform(prune());
  await io.write(chemin, doc);
  return true;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const demandes = process.argv.slice(2);
  const ids = demandes.length ? demandes : readdirSync(DOSSIER).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
  let n = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { for (let id = ids.shift(); id; id = ids.shift()) if (await allegerLesTextures(id)) n++; }));
  console.log(`${n} modèles allégés.`);
}
