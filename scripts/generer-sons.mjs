// Génère les musiques et les bruitages du jeu avec ElevenLabs, en MP3 dans public/sons/.
// Le jeu les joue hors ligne ; un fichier absent est remplacé par le son fabriqué dans le code,
// comme avant. La tablette n'appelle jamais ElevenLabs.
//
//   node scripts/generer-sons.mjs                 tout ce qui manque
//   node scripts/generer-sons.mjs --refaire ID…   régénère ces sons (par exemple musique-promenade)
//   node scripts/generer-sons.mjs --liste         affiche les sons et leurs descriptions
// Ensuite, toujours : node scripts/niveaux-sons.mjs (tous les sons au même volume)
//
// La clé est lue dans .env (ELEVENLABS_API_KEY), jamais dans le dépôt.
// Poids : une musique d'une minute à 96 kbit/s fait environ 720 ko, une ambiance de 20 s 240 ko, un
// bruitage 10 à 60 ko. Tout est gardé sur la tablette pour jouer hors ligne.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const SORTIE = join(RACINE, 'public', 'sons');
const FORMAT = 'mp3_44100_96';

/** Les morceaux : une minute chacun, sans voix, pensés pour boucler (le jeu fond la fin dans le début).
 *  Un morceau par lieu : la promenade, chaque stand de révision (calme, pour se concentrer),
 *  chaque jeu d'adresse (plus rythmé), et la pause respiration. */
export const MUSIQUES = [
  {
    id: 'musique-ville',
    ambiance: 'calme et souriante, promenade dans la petite ville',
    tempo: 92,
    prompt:
      'Calm, warm and smiling music for walking around a cosy little village in a children’s life-sim game. Acoustic guitar fingerpicking, soft piano, light glockenspiel touches, gentle upright bass, brushed percussion, a few birdsong-like flute notes. Peaceful and sunny, never sleepy. 92 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-promenade',
    ambiance: 'joyeuse et douillette, promenade dans la fête',
    tempo: 104,
    prompt:
      'Cheerful, cozy modern pop for a colourful fairground in a children’s game. Ukulele strums, glockenspiel lead melody, soft hand claps, light kick and shaker, warm round bass, a playful whistled hook. Bright and happy but gentle, never hectic. 104 BPM, C major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-chamboule',
    ambiance: 'espiègle et concentrée, chamboule-tout (tables)',
    tempo: 88,
    prompt:
      'Playful but focused music for a child practising times tables at a fairground tin-can stall. Light pizzicato strings, soft marimba, gentle woodblock pulse, warm bass. Calm enough to think, a little mischievous. 88 BPM, D major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-confiserie',
    ambiance: 'douce comme une boîte à musique, confiserie (dictée)',
    tempo: 78,
    prompt:
      'Sweet, gentle music for a candy shop in a children’s spelling game. Music box melody, celesta, soft felt piano, light vibraphone, warm pads, very soft brushes. Calm and cosy, nothing distracting. 78 BPM, F major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-chantier',
    ambiance: 'bricoleuse, chantier (défis)',
    tempo: 92,
    prompt:
      'Cheerful workshop music for a children’s puzzle game on a toy construction site. Marimba and xylophone patterns, soft toy percussion like little hammers and blocks, plucked bass, light claps. Curious and motivating, never loud. 92 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-horloge',
    ambiance: 'mécanique et tendre, horloge (heure)',
    tempo: 84,
    prompt:
      'Gentle clockwork music for a children’s clock-reading game. Ticking woodblock pulse, pizzicato strings, music box, soft harp, warm low clarinet. Precise and calm, like a friendly clock shop. 84 BPM, A major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-peche',
    ambiance: 'aquatique et paisible, pêche aux canards (homophones)',
    tempo: 86,
    prompt:
      'Relaxed water-side music for a duck-fishing stall in a children’s game. Ukulele, steel drum, soft bubbles of marimba, gentle shaker, round bass. Sunny and peaceful. 86 BPM, E major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-autos',
    ambiance: 'pétillante et rythmée, autos tamponneuses',
    tempo: 124,
    prompt:
      'Energetic, bouncy funk-pop for a bumper car ride in a children’s game. Funky clean guitar, slap synth bass, toy horns, hand claps, cowbell, bright synth lead. Exciting and fun, never aggressive. 124 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-trampoline',
    ambiance: 'rebondissante, trampoline',
    tempo: 116,
    prompt:
      'Springy, joyful pop for a trampoline game for kids. Bouncy synth bass, plucky synths, glockenspiel hooks, playful boing-like accents, light drums with claps. Light-hearted and airy. 116 BPM, C major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-glaces',
    ambiance: 'mystérieuse et rigolote, palais des glaces',
    tempo: 100,
    prompt:
      'Playful, slightly mysterious music for a hall of mirrors maze in a children’s game. Celesta, vibraphone, soft theremin-like synth, pizzicato strings, light brushed drums. Curious and magical, never scary. 100 BPM, D minor turning to D major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-pause',
    ambiance: 'très calme, pour la pause respiration',
    tempo: 60,
    prompt:
      'Very calm ambient music for a child’s breathing exercise. Soft warm pads, sparse kalimba notes, distant gentle wind chimes, slow swells of about five seconds. No drums, no beat. Peaceful and reassuring. Around 60 BPM feel. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  // Les saisons, le soir et les quartiers (ajoutés le 22 décembre 2026).
  {
    id: 'musique-ville-hiver',
    ambiance: 'douillette et enneigée, la ville en hiver',
    tempo: 88,
    prompt:
      'Cosy winter version of a smiling little village theme for a children’s life-sim game. Soft felt piano, celesta and glockenspiel like falling snowflakes, warm fingerpicked acoustic guitar, light shaker, gentle upright bass, a touch of warm strings. Tender and cheerful, like walking in fresh snow with a scarf on. 88 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-ville-soir',
    ambiance: 'paisible, la ville quand les lampes s’allument',
    tempo: 74,
    prompt:
      'Peaceful evening music for a cosy little village when the street lamps light up, in a children’s life-sim game. Warm electric piano, soft nylon guitar, mellow vibraphone, brushed drums barely there, round bass, a gentle clarinet melody. Calm, reassuring, a little dreamy, never sad. 74 BPM, D major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-noel',
    ambiance: 'fête de fin d’année, autour du sapin de la place',
    tempo: 100,
    prompt:
      'Original festive holiday music for a village square with a big decorated tree, in a children’s game. Sleigh bells, celesta and glockenspiel melody, pizzicato strings, warm accordion, soft hand bells, light upright bass. Joyful, magical and cosy. An original tune, not an existing carol. 100 BPM, C major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-maison',
    ambiance: 'toute douce, à l’intérieur de la maison',
    tempo: 72,
    prompt:
      'Very cosy indoor music for a child’s own little house in a life-sim game. Soft upright piano, ukulele picked slowly, music box touches, warm low cello notes, no drums. Feels like a blanket and hot chocolate. 72 BPM, F major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-etang',
    ambiance: 'paisible, au bord de l’étang et de la rivière',
    tempo: 80,
    prompt:
      'Tranquil lakeside music for fishing at a pond in a children’s life-sim game. Harp, soft marimba like water drops, breathy flute melody, warm acoustic guitar, very light shaker. Patient, sunny and peaceful. 80 BPM, A major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-bois',
    ambiance: 'curieuse et légère, dans le bois',
    tempo: 90,
    prompt:
      'Curious, gentle forest walk music for a children’s game. Bassoon and clarinet playing a playful little melody, pizzicato strings, kalimba, soft hand percussion, light flute answers. A friendly forest full of small animals, never scary. 90 BPM, E minor brightening to G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-fete-soir',
    ambiance: 'scintillante, la fête foraine illuminée',
    tempo: 98,
    prompt:
      'Warm, sparkling evening fairground music for a children’s game: the lights are on, the big wheel turns slowly. Soft carousel organ, glockenspiel, waltz-like accordion, light brushed drums, round bass, twinkling bells. Magical and happy, gentle. 98 BPM, B flat major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-roue',
    ambiance: 'aérienne, le tour de grande roue',
    tempo: 76,
    prompt:
      'Uplifting, airy music for a ride at the top of a big wheel above a little town, in a children’s game. Harp arpeggios, soft strings slowly rising, celesta, gentle French horn melody, light cymbal swells. Wonder and wide open sky, tender. 76 BPM, E flat major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  // Le manège des chaises, et d’autres morceaux pour les mêmes lieux : le jeu les enchaîne
  // (src/son/musique.ts, VERSIONS), pour ne plus entendre la même minute en boucle.
  {
    id: 'musique-chaises',
    ambiance: 'aérienne et tournoyante, chaises volantes',
    tempo: 108,
    prompt:
      'Light, whirling waltz-pop for a flying chairs ride high in the sky, in a children’s game. Accordion and glockenspiel melody, airy strings, plucked bass, soft tambourine, a feeling of floating and turning. Joyful and free, never hectic. 108 BPM, D major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-ville-2',
    ambiance: 'la promenade en ville, deuxième morceau',
    tempo: 92,
    prompt:
      'Second piece of the same cosy little village soundtrack for a children’s life-sim game. Ukulele and soft clarinet melody, felt piano, light glockenspiel, upright bass, brushed percussion. A new tune, curious and sunny, like meeting neighbours in the street. 92 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-ville-3',
    ambiance: 'la promenade en ville, troisième morceau',
    tempo: 92,
    prompt:
      'Third piece of the same cosy little village soundtrack for a children’s life-sim game. Warm marimba and acoustic guitar, whistled-style flute melody, soft pizzicato strings, light shaker. A new tune, relaxed and playful, like an afternoon with nothing to hurry for. 92 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-ville-hiver-2',
    ambiance: 'la ville en hiver, deuxième morceau',
    tempo: 88,
    prompt:
      'Second piece of a cosy snowy village soundtrack for a children’s life-sim game. Harp and celesta melody, warm clarinet answers, soft felt piano, gentle brushed drums, upright bass. A new tune, playful like a snowball rolling down a hill, tender and warm. 88 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-ville-hiver-3',
    ambiance: 'la ville en hiver, troisième morceau',
    tempo: 88,
    prompt:
      'Third piece of a cosy snowy village soundtrack for a children’s life-sim game. Nylon guitar, soft music box, warm cello line, light sleigh-like shaker, vibraphone. A new tune, quiet and smiling, like looking at snowflakes through a window. 88 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-ville-soir-2',
    ambiance: 'la ville le soir, deuxième morceau',
    tempo: 74,
    prompt:
      'Second piece of a peaceful evening village soundtrack for a children’s life-sim game. Mellow Rhodes piano, soft flute melody, fingerpicked nylon guitar, warm pads, barely any percussion. A new tune, reassuring, like lit windows and a starry sky. 74 BPM, D major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-noel-2',
    ambiance: 'autour du sapin, deuxième morceau',
    tempo: 100,
    prompt:
      'Second original holiday piece for a village square with a big decorated tree, in a children’s game. Hand bells and pizzicato strings, warm clarinet and accordion melody, sleigh bells, toy piano. Joyful and cosy. An original tune, not an existing carol. 100 BPM, C major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-promenade-2',
    ambiance: 'la fête foraine, deuxième morceau',
    tempo: 104,
    prompt:
      'Second piece of a cheerful cosy fairground soundtrack for a children’s game. Toy accordion and marimba lead, ukulele strums, soft hand claps, round bass, light snare brushes. A new tune, bright and dancing but gentle. 104 BPM, C major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-promenade-3',
    ambiance: 'la fête foraine, troisième morceau',
    tempo: 104,
    prompt:
      'Third piece of a cheerful cosy fairground soundtrack for a children’s game. Soft brass, glockenspiel, plucky guitar, light swing feel, walking bass, tambourine. A new tune, like a small friendly parade between the stalls. 104 BPM, C major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-fete-soir-2',
    ambiance: 'la fête illuminée, deuxième morceau',
    tempo: 98,
    prompt:
      'Second piece of a warm sparkling evening fairground soundtrack for a children’s game. Vibraphone and soft carousel organ, mellow accordion, twinkling celesta, round bass, light brushes. A new tune, magical and gentle, coloured lights everywhere. 98 BPM, B flat major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-chamboule-2',
    ambiance: 'chamboule-tout, deuxième morceau',
    tempo: 88,
    prompt:
      'Second focused piece for a child practising times tables at a fairground stall. Soft marimba ostinato, clarinet short phrases, pizzicato bass, gentle woodblock. A new tune, calm enough to think, lightly mischievous, nothing distracting. 88 BPM, D major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-confiserie-2',
    ambiance: 'confiserie, deuxième morceau',
    tempo: 78,
    prompt:
      'Second gentle piece for a candy shop in a children’s spelling game. Felt piano and harp, soft vibraphone, warm pads, a tiny music box answer. A new tune, calm and cosy, nothing distracting. 78 BPM, F major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-chantier-2',
    ambiance: 'chantier, deuxième morceau',
    tempo: 92,
    prompt:
      'Second piece for a children’s puzzle game on a toy construction site. Kalimba and marimba patterns, plucked guitar, soft wooden block percussion, round bass. A new tune, curious and motivating, never loud. 92 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-horloge-2',
    ambiance: 'horloge, deuxième morceau',
    tempo: 84,
    prompt:
      'Second piece for a children’s clock-reading game in a friendly clock shop. Soft harpsichord-like plucks, music box, gentle ticking woodblock, bassoon and flute short phrases. A new tune, precise and calm. 84 BPM, A major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-peche-2',
    ambiance: 'pêche aux canards, deuxième morceau',
    tempo: 86,
    prompt:
      'Second relaxed water-side piece for a duck-fishing stall in a children’s game. Marimba like water drops, slide guitar very soft, ukulele, light shaker, round bass. A new tune, sunny and peaceful. 86 BPM, E major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-maison-2',
    ambiance: 'la maison, deuxième morceau',
    tempo: 72,
    prompt:
      'Second very cosy indoor piece for a child’s own little house in a life-sim game. Fingerpicked nylon guitar, soft felt piano, warm clarinet, no drums. A new tune, like a rainy afternoon with a good book. 72 BPM, F major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-etang-2',
    ambiance: 'l’étang, deuxième morceau',
    tempo: 80,
    prompt:
      'Second tranquil lakeside piece for fishing in a children’s life-sim game. Kalimba, soft harp, warm clarinet melody, acoustic guitar, hardly any percussion. A new tune, patient and peaceful, reflections on the water. 80 BPM, A major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-bois-2',
    ambiance: 'le bois, deuxième morceau',
    tempo: 90,
    prompt:
      'Second curious gentle forest piece for a children’s game. Flute and oboe playing hide and seek, pizzicato strings, marimba, soft hand percussion. A new tune, friendly forest, never scary. 90 BPM, E minor brightening to G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
  {
    id: 'musique-autos-2',
    ambiance: 'autos tamponneuses, deuxième morceau',
    tempo: 124,
    prompt:
      'Second bouncy piece for a bumper car ride in a children’s game. Playful brass stabs, funky bass, clean guitar, hand claps, toy piano lead. A new tune, exciting and fun, never aggressive. 124 BPM, G major. Instrumental, no vocals. Seamless loop: the ending flows straight back into the beginning.',
  },
];

export const BRUITAGES = [
  { id: 'bruitage-touche', duree: 0.5, prompt: 'Soft cute bubbly pop click for a children’s game button. Very short, clean, gentle.' },
  { id: 'bruitage-ouverture', duree: 1.2, prompt: 'Cheerful short magical opening chime for a children’s game: quick harp glissando and soft bells. Light and happy.' },
  { id: 'bruitage-reussite', duree: 1.3, prompt: 'Bright sparkly success sound for a children’s learning game: a little cartoon pop followed by a twinkling chime. Joyful, short, not too loud.' },
  { id: 'bruitage-erreur', duree: 0.8, prompt: 'Gentle soft two-note marimba boop going down, friendly and kind, for a child’s wrong answer. Not negative, not a buzzer, very soft.' },
  { id: 'bruitage-fin', duree: 2.5, prompt: 'Short joyful celebration fanfare for a children’s game: toy trumpet, glockenspiel and a soft confetti pop. Happy and warm, ends cleanly.' },
  { id: 'bruitage-ticket', duree: 0.7, prompt: 'Cute light sparkle sound of collecting a fairground ticket, like a soft coin twinkle, children’s game.' },
  { id: 'bruitage-pas', duree: 0.5, prompt: 'A single soft cartoon footstep on grass, light and cute, children’s game.' },
  { id: 'bruitage-porte', duree: 2.5, prompt: 'Welcome to the fair: a small happy crowd cheering softly and a carnival bell ringing twice. Cheerful and short.' },
  { id: 'bruitage-habiller', duree: 0.8, prompt: 'Soft cloth swish followed by a cute little pop, like putting on a hat, cartoon.' },
  { id: 'bruitage-indice', duree: 1, prompt: 'Gentle magical hint sparkle, soft harp and twinkle, children’s game.' },
  { id: 'bruitage-construction', duree: 1.5, prompt: 'Cartoon little hammer taps and a satisfying wooden click, building a toy piece.' },
  { id: 'bruitage-page', duree: 0.8, prompt: 'Soft paper page turn of a storybook.' },
  { id: 'bruitage-tamponneuse', duree: 0.7, prompt: 'Cartoon bumper car soft rubber bonk, playful and bouncy.' },
  { id: 'bruitage-etoile', duree: 0.8, prompt: 'Collecting a star in a children’s game: bright cute twinkle ding.' },
  { id: 'bruitage-boing', duree: 0.8, prompt: 'Cartoon trampoline boing, springy and bouncy, playful.' },
  { id: 'bruitage-boing-rate', duree: 0.7, prompt: 'A loose cartoon spring wobbling once: a round, soft, funny low doing. Close and clear.' },
  { id: 'bruitage-mur', duree: 0.8, prompt: 'A crystal glass tapped once with a small spoon: one bright, clean, ringing ting. Close and clear.' },
  { id: 'bruitage-reussite-chamboule', duree: 1.4, prompt: 'A soft ball throw then light tin cans tumbling down, cartoon fairground game, joyful.' },
  { id: 'bruitage-reussite-peche', duree: 1.2, prompt: 'A cute rubber duck squeak and a small water splash, cartoon.' },
  { id: 'bruitage-reussite-confiserie', duree: 1.2, prompt: 'Candy wrapper crinkle and a sweet sparkly chime, cute.' },
  { id: 'bruitage-reussite-horloge', duree: 1.3, prompt: 'Cute cuckoo clock chime ding, cheerful and short.' },
  { id: 'bruitage-reussite-chantier', duree: 1.3, prompt: 'Cartoon toy hammer hit followed by a bright success ding.' },
  { id: 'ambiance-ville', duree: 20, prompt: 'Peaceful countryside village ambience: birds singing, a light breeze in the leaves, very distant church bell once, calm and loopable. No music, no voices.' },
  { id: 'bruitage-fete-cloche', duree: 2.5, prompt: 'Fairground high striker: a wooden mallet thump, a puck sliding up and a bright bell ding, then a few people cheering softly far away.' },
  { id: 'bruitage-fete-rires', duree: 3, prompt: 'Children laughing happily on a fairground ride, a little distant, joyful and short.' },
  { id: 'bruitage-fete-popcorn', duree: 3, prompt: 'Popcorn popping in a fairground popcorn machine, light and crackly, a little distant.' },
  { id: 'bruitage-fete-orgue', duree: 5, prompt: 'A short cheerful phrase of a fairground carousel band organ, a little distant, ends softly.' },
  // L'hiver, la vitrine, le verger et les ambiances d'endroit (ajoutés le 14 décembre 2026).
  { id: 'bruitage-pas-neige', duree: 0.5, prompt: 'A single soft footstep crunching in fresh powder snow, close, light and gentle, children’s game. One step only.' },
  { id: 'bruitage-arrosoir', duree: 1.5, prompt: 'A small watering can pouring water onto soil and leaves, gentle splashing trickle, short and soft.' },
  { id: 'bruitage-plantation', duree: 1.2, prompt: 'A small garden trowel digging into soft soil twice, then a gentle pat of earth, cartoon-cute and soft.' },
  { id: 'bruitage-cueillette', duree: 1, prompt: 'Pulling an apple off a tree branch: leaves shake, the stem snaps with a pop. Close and clear, cartoon.' },
  { id: 'ambiance-riviere', duree: 20, prompt: 'A calm little river flowing gently over pebbles, soft babbling water, close and peaceful, even and loopable. No birds, no music, no voices.' },
  { id: 'ambiance-oiseaux', duree: 20, prompt: 'Songbirds singing happily in an orchard on a calm sunny morning, a few different birds near and far, soft rustling leaves, even and loopable. No music, no voices.' },
  { id: 'ambiance-fete', duree: 20, prompt: 'Distant cheerful fairground ambience: soft crowd murmur, children laughing far away, a very faint carousel organ, birds. Calm, even, loopable.' },
  // Les bêtes, le sapin, les achats, la pêche et les nouveaux endroits (ajoutés le 22 décembre 2026).
  { id: 'bruitage-ronron', duree: 3, prompt: 'A small friendly cat purring softly, close up, cozy, no music.' },
  { id: 'bruitage-miaou', duree: 1, prompt: 'One short, soft, friendly meow of a small cat. Cute, gentle, no music.' },
  { id: 'bruitage-canard', duree: 1.2, prompt: 'Two short cute duck quacks on a pond, light and funny, slightly distant. No music.' },
  { id: 'bruitage-envol', duree: 1, prompt: 'A small bird taking off: a quick soft flutter of tiny wings going away. No music.' },
  { id: 'bruitage-rouge-gorge', duree: 2.5, prompt: 'A single European robin singing a short, clear, delicate phrase in crisp winter air. No music.' },
  { id: 'bruitage-pas-pierre', duree: 0.5, prompt: 'One footstep of a hard-soled shoe on a stone pavement. Close and clear. One step only.' },
  { id: 'bruitage-pas-bois', duree: 0.5, prompt: 'A single light child footstep on wooden planks, soft hollow knock. One step only.' },
  { id: 'bruitage-boule', duree: 1.5, prompt: 'Hanging a glass ornament on a Christmas tree: a tiny delicate clink followed by a soft magical shimmer of small bells.' },
  { id: 'bruitage-pieces', duree: 0.8, prompt: 'A few coins gently placed on a wooden shop counter, light and pleasant.' },
  { id: 'bruitage-caisse', duree: 1.2, prompt: 'A cute toy cash register: one soft cha-ching with a little bell, cheerful and short.' },
  { id: 'bruitage-plouf', duree: 0.9, prompt: 'A small fishing float dropping into calm water: one soft cute plop.' },
  { id: 'bruitage-poisson', duree: 1.4, prompt: 'A small fish pulled out of the water: a light splash, then a cute wiggle and droplets. Cartoon, cheerful.' },
  { id: 'bruitage-lettre', duree: 0.9, prompt: 'A letter pushed through a metal mailbox slot: paper slides, then the metal flap clacks shut. Close and clear.' },
  { id: 'bruitage-porte-maison', duree: 1.2, prompt: 'A wooden cottage door: the latch clicks, then the door creaks open briefly. Close and clear.' },
  { id: 'ambiance-fontaine', duree: 20, prompt: 'A small stone fountain on a village square, clear water trickling and splashing lightly, close, even and loopable. No birds, no music, no voices.' },
  { id: 'ambiance-hiver', duree: 20, prompt: 'A quiet snowy village in winter: very soft muffled wind, hushed air, one distant bird now and then. Calm, even and loopable. No music, no voices.' },
  { id: 'ambiance-soir', duree: 20, prompt: 'A calm warm evening in the countryside: gentle crickets, a soft owl far away once, a light breeze. Reassuring, even and loopable. No music, no voices.' },
  { id: 'ambiance-bois', duree: 20, prompt: 'A friendly forest: leaves rustling softly, a woodpecker far away once, small birds, a twig cracking lightly. Calm, even and loopable. No music, no voices.' },
  { id: 'ambiance-feu', duree: 20, prompt: 'A cosy small fireplace crackling softly indoors, warm and gentle, even and loopable. No music, no voices.' },
  { id: 'ambiance-moulin', duree: 20, prompt: 'An old wooden windmill turning slowly: soft rhythmic creaks and the gentle whoosh of canvas sails, light breeze. Calm, even and loopable. No music, no voices.' },
  { id: 'ambiance-etang', duree: 20, prompt: 'A quiet pond: tiny waves lapping on a wooden pontoon, a few soft frogs far away, light breeze in the reeds. Calm, even and loopable. No music, no voices.' },
  // Des variantes, tirées à tour de rôle par src/son/bruitages.ts (VARIANTES) : deux pas de suite ne
  // font jamais tout à fait le même bruit.
  { id: 'bruitage-pas-2', duree: 0.5, prompt: 'A single soft cartoon footstep on grass, a little lighter, cute, children’s game. One step only.' },
  { id: 'bruitage-pas-neige-2', duree: 0.5, prompt: 'A single soft footstep crunching in fresh powder snow, a little lighter, close and gentle. One step only.' },
  { id: 'bruitage-pas-pierre-2', duree: 0.5, prompt: 'A single light child footstep on old cobblestones, soft shoe, a little lighter. One step only.' },
  { id: 'bruitage-pas-bois-2', duree: 0.5, prompt: 'A single light child footstep on wooden planks, soft hollow knock, a little lighter. One step only.' },
  { id: 'bruitage-pas-3', duree: 0.5, prompt: 'A single soft cartoon footstep on grass, a little lower and rounder, cute, children’s game. One step only.' },
  { id: 'bruitage-pas-neige-3', duree: 0.5, prompt: 'A single soft footstep crunching in fresh powder snow, a little lower and rounder, close and gentle. One step only.' },
  { id: 'bruitage-pas-pierre-3', duree: 0.5, prompt: 'A single light child footstep on old cobblestones, soft shoe, a little lower and rounder. One step only.' },
  { id: 'bruitage-pas-bois-3', duree: 0.5, prompt: 'A single light child footstep on wooden planks, soft hollow knock, a little lower and rounder. One step only.' },
  { id: 'bruitage-pas-4', duree: 0.5, prompt: 'A single soft cartoon footstep on grass, quick and dry, cute, children’s game. One step only.' },
  { id: 'bruitage-pas-neige-4', duree: 0.5, prompt: 'A single soft footstep crunching in fresh powder snow, quick and dry, close and gentle. One step only.' },
  { id: 'bruitage-pas-pierre-4', duree: 0.5, prompt: 'A single light child footstep on old cobblestones, soft shoe, quick and dry. One step only.' },
  { id: 'bruitage-pas-bois-4', duree: 0.5, prompt: 'A single light child footstep on wooden planks, soft hollow knock, quick and dry. One step only.' },
  { id: 'bruitage-reussite-2', duree: 1.3, prompt: 'Bright sparkly success sound for a children’s learning game: two rising glockenspiel notes and a soft shimmer. Joyful, short, not too loud.' },
  { id: 'bruitage-reussite-3', duree: 1.3, prompt: 'Bright success sound for a children’s learning game: a happy little marimba run ending on a bell. Joyful, short, not too loud.' },
  { id: 'bruitage-reussite-chamboule-2', duree: 1.4, prompt: 'A soft ball hits a pyramid of light tin cans that clatter down, then one last can rolling. Cartoon fairground, joyful.' },
  { id: 'bruitage-reussite-peche-2', duree: 1.2, prompt: 'A rubber duck lifted out of the water: a small splash, droplets and two tiny squeaks. Cartoon, cute.' },
  { id: 'bruitage-reussite-confiserie-2', duree: 1.2, prompt: 'A candy dropping into a glass jar with a soft clink, then a sweet little chime. Cute.' },
  { id: 'bruitage-reussite-horloge-2', duree: 1.3, prompt: 'A cheerful little desk clock bell: ding ding, bright and happy. Close and clear.' },
  { id: 'bruitage-reussite-chantier-2', duree: 1.3, prompt: 'A toy wooden block snapping into place, then a bright cheerful ding. Cartoon.' },
  { id: 'bruitage-tamponneuse-2', duree: 0.7, prompt: 'Cartoon bumper cars soft rubber thud with a tiny squeak, playful.' },
  { id: 'bruitage-tamponneuse-3', duree: 0.7, prompt: 'Cartoon bumper car bouncy bump, round and rubbery, a little lower, playful.' },
  { id: 'bruitage-boing-2', duree: 0.8, prompt: 'Cartoon trampoline boing, springy, a bit higher and brighter, playful.' },
  { id: 'bruitage-boing-3', duree: 0.8, prompt: 'Cartoon trampoline boing, deep and stretchy then bright, playful.' },
  { id: 'bruitage-miaou-2', duree: 1, prompt: 'One short curious meow of a small friendly cat, rising like a question. Cute, no music.' },
  { id: 'bruitage-miaou-3', duree: 0.8, prompt: 'One tiny trilled chirp-meow of a happy small cat greeting someone. Cute, no music.' },
  { id: 'bruitage-canard-2', duree: 1.2, prompt: 'One cute duck quack then a softer second one, on a pond, light and funny. No music.' },
  { id: 'bruitage-canard-3', duree: 1.4, prompt: 'Three tiny quick duck quacks, chatty and funny, slightly distant. No music.' },
  { id: 'bruitage-rouge-gorge-2', duree: 2.5, prompt: 'A single European robin singing another short, thin, rippling phrase in crisp winter air. No music.' },
  { id: 'bruitage-rouge-gorge-3', duree: 2.2, prompt: 'A single European robin: a few light ticking calls then a short clear trill. Winter air. No music.' },
  { id: 'bruitage-fete-rires-2', duree: 3, prompt: 'A few children giggling and saying wheee on a carousel, distant, joyful and short.' },
  { id: 'bruitage-fete-cloche-2', duree: 2, prompt: 'A small fairground ride bell rings three times before the ride starts, a little distant, cheerful.' },
  { id: 'bruitage-cueillette-2', duree: 1, prompt: 'Picking a fruit: leaves shaking lightly, a small twig snap and a soft pop. Cute and short.' },
  { id: 'bruitage-arrosoir-2', duree: 1.6, prompt: 'Watering plants with a small watering can: light rain-like sprinkle on leaves, short and soft.' },
  { id: 'bruitage-plouf-2', duree: 0.9, prompt: 'A small fishing float dropping into calm water: one light plip with a tiny ripple.' },
  { id: 'bruitage-ballon', duree: 0.6, prompt: 'A colourful toy balloon popping softly, cartoon and cute, with a tiny sparkle. Not a loud bang.' },
  { id: 'bruitage-applaudir', duree: 2.5, prompt: 'A small friendly group of villagers clapping their hands happily, warm and short, a little distant. No voices.' },
  { id: 'bruitage-saut-neige', duree: 0.9, prompt: 'A small lump of snow sliding off a branch and landing softly in fresh snow. Gentle, short.' },
];

function lireEnv() {
  const env = {};
  const chemin = join(RACINE, '.env');
  if (!existsSync(chemin)) return env;
  for (const ligne of readFileSync(chemin, 'utf8').split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

/** Les crédits dépensés pendant ce lancement (ElevenLabs les annonce à chaque réponse). */
let depense = 0;

async function demander(cle, chemin, corps) {
  for (let essai = 0; essai < 4; essai++) {
    const r = await fetch(`https://api.elevenlabs.io${chemin}?output_format=${FORMAT}`, {
      method: 'POST',
      headers: { 'xi-api-key': cle, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify(corps),
    });
    if (r.ok) {
      const cout = Number(r.headers.get('character-cost') ?? 0);
      depense += cout;
      return { mp3: Buffer.from(await r.arrayBuffer()), cout };
    }
    if (r.status === 429 || r.status >= 500) {
      await new Promise((ok) => setTimeout(ok, 5000 * (essai + 1)));
      continue;
    }
    throw new Error(`ElevenLabs a répondu ${r.status} : ${(await r.text()).slice(0, 300)}`);
  }
  throw new Error('ElevenLabs ne répond pas.');
}

const args = process.argv.slice(2);
if (args.includes('--liste')) {
  for (const m of MUSIQUES) console.log(`${m.id} (${m.ambiance}, ${m.tempo} BPM, 60 s)\n  ${m.prompt}\n`);
  for (const b of BRUITAGES) console.log(`${b.id} (${b.duree} s)\n  ${b.prompt}\n`);
  process.exit(0);
}
const refaire = args.includes('--refaire') ? args.slice(args.indexOf('--refaire') + 1) : null;
const env = lireEnv();
if (!env.ELEVENLABS_API_KEY) {
  console.error('Il manque ELEVENLABS_API_KEY dans .env');
  process.exit(1);
}
mkdirSync(SORTIE, { recursive: true });
const aFaire = (id) => (refaire ? refaire.includes(id) : !existsSync(join(SORTIE, `${id}.mp3`)));

/** Un son : la demande, le fichier, et ce qu'il a coûté. Un raté n'arrête pas les autres. */
async function produire(id, chemin, corps) {
  try {
    const { mp3, cout } = await demander(env.ELEVENLABS_API_KEY, chemin, corps);
    writeFileSync(join(SORTIE, `${id}.mp3`), mp3);
    console.log(id, `${Math.round(mp3.length / 1024)} ko${cout ? `, ${cout} crédits` : ''}`);
  } catch (e) {
    console.error(id, e.message);
    process.exitCode = 1;
  }
}
const file = [
  ...BRUITAGES.filter((x) => aFaire(x.id)).map((b) => () => produire(b.id, '/v1/sound-generation', { text: b.prompt, duration_seconds: b.duree, prompt_influence: 0.6 })),
  ...MUSIQUES.filter((x) => aFaire(x.id)).map((m) => () => produire(m.id, '/v1/music', { prompt: m.prompt, music_length_ms: 60000, model_id: 'music_v1', force_instrumental: true })),
];
// Trois demandes à la fois : ElevenLabs refuse au-delà d'un petit nombre.
await Promise.all([0, 1, 2].map(async () => { for (let f = file.shift(); f; f = file.shift()) await f(); }));
console.log(`Terminé. ${depense} crédits pour les bruitages (la musique n'annonce pas les siens).`);
