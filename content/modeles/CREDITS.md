# D'où viennent les modèles, les images et les sons

- **Modèles 3D** (`public/modeles/`) : générés avec Tripo (API et Tripo Studio, abonnement payant du parent : modèles privés, usage libre), importés par `scripts/generer-modeles.mjs`.
- **Images de départ** (`content/modeles/images/`) : générées dans Tripo, sauf `maison-du-personnage.png` et `forain-chamboule.png`, faites avec Meshy (plan gratuit, licence CC BY 4.0 : « images générées avec Meshy, meshy.ai »).
- **Musiques et bruitages** (`public/sons/`) : générés avec ElevenLabs (compte du parent), par `scripts/generer-sons.mjs`.
- **Voix** (`public/voix/`) : Azure AI Speech, par `scripts/generer-voix.mjs`.
- **Police cursive** des mots de dictée : Playwrite France Moderne, licence OFL.
