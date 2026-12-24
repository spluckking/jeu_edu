# MiniVille

Jeu de révision en 3D pour un enfant de CE2 : une petite ville où l'on apprend en agissant (acheter, trier le courrier, planter, lire la Gazette, écrire ses mots de dictée), avec une fête foraine dont les stands suivent les devoirs de la semaine. PWA hors ligne, publiée sur GitHub Pages.

Pile : Vite, TypeScript strict, Three.js, vite-plugin-pwa, Vitest, Playwright (captures).

Règles de travail (branche, validation des textes, vie privée) : `CLAUDE.md`.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement (visible sur le Wi-Fi : ouvrir l'adresse sur la tablette) |
| `npm run build` | Vérifie les types et construit `dist/` |
| `npm test` | Tests unitaires |
| `npm run voix` | Génère les voix (Azure) des phrases connues d'avance dans `public/voix/` |
| `npm run sons` | Génère musiques et bruitages (ElevenLabs) dans `public/sons/` |
| `npm run niveaux` | Met tous les sons au même volume (à lancer après chaque son ajouté) |
| `node scripts/blender/faire.mjs ID…` | Fabrique des modèles avec Blender, gratuit et sans compte (options au début du fichier) |
| `node scripts/textures-modeles.mjs` | Allège les textures des modèles 3D (à lancer après chaque modèle ajouté) |

## Pages

| Page | Rôle |
|---|---|
| `ville.html` | le jeu (`index.html` y renvoie) |
| `essais-fete.html` | les stands et manèges en essai |
| `parent.html` | la correction de la dictée depuis le téléphone du parent |

Adresses d'essai : `?fps` affiche les images par seconde ; `?essai` expose des commandes de test ; `?jour=AAAA-MM-JJ` simule un autre jour.

## Voix (Azure AI Speech)

1. Mettre dans `.env` (jamais commité) : `AZURE_SPEECH_KEY=…` et `AZURE_SPEECH_REGION=…`.
2. `npm run voix` génère ce qui manque (voix par défaut `fr-FR-DeniseNeural`). À relancer après chaque mot ou phrase ajouté.
3. `npm run voix -- --essai` compare trois voix dans `docs/voix-essais/` ; `npm run voix -- --voix fr-FR-HenriNeural` en change.

Une phrase sans enregistrement (prénom, phrase fabriquée par le jeu) est lue par la voix de la tablette, moins sûre : enregistrer tout ce qui peut l'être.

## Musiques et bruitages (ElevenLabs)

1. Mettre dans `.env` : `ELEVENLABS_API_KEY=…`, avec les permissions « Sound effects » et « Music generation ».
2. `npm run sons` génère ce qui manque ; `npm run sons -- --refaire musique-promenade` refait un morceau ; `npm run sons -- --liste` montre les descriptions.
3. Un fichier absent est remplacé par le son fabriqué dans le code.

## Documentation

| Fichier | Contenu |
|---|---|
| `CONTEXT.md` | vocabulaire du jeu |
| `DECISIONS.md` | journal des décisions, la plus récente en haut |
| `A_VALIDER.md` | textes en attente du parent |
| `docs/VILLE.md` | conception de la ville, budget des modèles 3D |
| `docs/paliers.md` | difficulté de chaque exercice |
| `docs/REVE.md`, `docs/reve-*.md` | le rêve et ses échanges avec la tablette |
| `docs/gazette-carnet.md` | l'histoire de MiniVille |
| `docs/adr/` | les grandes décisions et leurs raisons |
| `gardien/LISEZ-MOI.md` | l'appli gardienne, notice pour le parent |
| `content/modeles/CREDITS.md` | origine des modèles, images et sons |
| `docs/archives/` | anciens documents, pour mémoire |
