# D'où viennent les modèles, les images et les sons

- **Modèles 3D** (`public/modeles/`) : générés avec Tripo (API et Tripo Studio, abonnement payant du parent : modèles privés, usage libre), importés par `scripts/generer-modeles.mjs`.
- **Modèles faits maison** : le tableau des mots, le mur des mots, les pièces des manèges, la tortue et ses affaires sont construits par nos scripts Blender (`scripts/blender/`), sans rien d'extérieur. Les animaux sont ceux de Tripo (originaux dans `scripts/blender/sources/`), à qui ces scripts ajoutent un squelette et des gestes.
- **Icônes de l'interface faites maison** : `public/icones/piece.svg`, `plan.svg`, `son.svg` et les pictogrammes des boutons (`src/ui/pictos.ts`), dessinés pour le jeu, sans rien d'extérieur.
- **Images de départ** (`content/modeles/images/`) : générées dans Tripo, sauf `maison-du-personnage.png` et `forain-chamboule.png`, faites avec Meshy (plan gratuit, licence CC BY 4.0 : « images générées avec Meshy, meshy.ai »).
- **Photo de Rose et de sa tortue** (`public/images/rose.webp`) : une image inventée, générée avec Gemini (Nano Banana). Elle ne montre personne de réel.
- **Musiques et bruitages** (`public/sons/`) : générés avec ElevenLabs (compte du parent), par `scripts/generer-sons.mjs`.
- **Voix** (`public/voix/`) : Azure AI Speech, par `scripts/generer-voix.mjs`.
- **Police cursive** des mots de dictée : Playwrite France Moderne, licence OFL.
