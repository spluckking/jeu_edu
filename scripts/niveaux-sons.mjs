// Mesure le volume réel de chaque son de public/sons/ et écrit dans src/son/niveaux.json de combien
// le jeu doit le monter ou le baisser, pour que tous s'entendent pareil (les sons générés sortent
// avec des volumes très différents : le miaulement était mille fois plus fort que la touche).
//
//   node scripts/niveaux-sons.mjs        à relancer après chaque son ajouté (un test le vérifie)
//
// Mesure à la manière des LUFS : pondération K, blocs de 0,4 s, silences ignorés. Le décodage est
// fait par le Chromium de Playwright, comme sur la tablette.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const RACINE = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const SONS = join(RACINE, 'public', 'sons');
const SORTIE = join(RACINE, 'src', 'son', 'niveaux.json');

/** Le niveau visé (LUFS) : la musique, les ambiances, les pas (discrets), et les autres bruitages. */
const cible = (id) => (id.startsWith('musique-') ? -15 : id.startsWith('ambiance-') ? -27 : id.startsWith('bruitage-pas') ? -27 : -18);
/** Jamais plus de 24 dB en plus (on monterait le souffle), et jamais de saturation. */
const PLUS = 24;

/** Dans la page : le niveau (LUFS approché) et la crête du son. */
async function mesurer(base64) {
  const octets = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer;
  const son = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(octets);
  const c = new OfflineAudioContext(son.numberOfChannels, son.length, 44100);
  const source = c.createBufferSource();
  source.buffer = son;
  const aigus = c.createBiquadFilter();
  aigus.type = 'highshelf';
  aigus.frequency.value = 1500;
  aigus.gain.value = 4;
  const graves = c.createBiquadFilter();
  graves.type = 'highpass';
  graves.frequency.value = 38;
  graves.Q.value = 0.5;
  source.connect(aigus).connect(graves).connect(c.destination);
  source.start();
  const filtre = await c.startRendering();
  const bloc = Math.round(Math.min(0.4 * 44100, filtre.length));
  const energies = [];
  for (let i = 0; i + bloc <= filtre.length; i += Math.max(1, bloc >> 2)) {
    let e = 0;
    for (let v = 0; v < filtre.numberOfChannels; v++) {
      const d = filtre.getChannelData(v);
      let q = 0;
      for (let j = i; j < i + bloc; j++) q += d[j] * d[j];
      e += q / bloc;
    }
    energies.push((e * 2) / filtre.numberOfChannels);
  }
  const db = (e) => -0.691 + 10 * Math.log10(e + 1e-12);
  const moyenne = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  const audibles = energies.filter((e) => db(e) > -70);
  const seuil = db(moyenne(audibles)) - 10;
  let crete = 0;
  for (let v = 0; v < son.numberOfChannels; v++) for (const x of son.getChannelData(v)) crete = Math.max(crete, Math.abs(x));
  return { lufs: db(moyenne(audibles.filter((e) => db(e) > seuil))), crete };
}

const file = readdirSync(SONS).filter((f) => f.endsWith('.mp3'));
const niveaux = {};
const navigateur = await chromium.launch();
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    const page = await navigateur.newPage();
    for (let f = file.shift(); f; f = file.shift()) {
      const id = f.replace('.mp3', '');
      const { lufs, crete } = await page.evaluate(mesurer, readFileSync(join(SONS, f)).toString('base64'));
      const gain = 10 ** (Math.min(PLUS, cible(id) - lufs) / 20);
      niveaux[id] = Math.round(Math.min(gain, 1 / Math.max(crete, 0.001)) * 100) / 100;
      if (crete < 0.02) console.log(`${id} : presque muet (crête ${crete.toFixed(3)}), à refaire`);
    }
  }),
);
await navigateur.close();
writeFileSync(SORTIE, `${JSON.stringify(Object.fromEntries(Object.entries(niveaux).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2)}\n`);
console.log(`${Object.keys(niveaux).length} sons mesurés → src/son/niveaux.json`);
