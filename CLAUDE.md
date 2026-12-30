# MiniVille (jeu_edu)

Jeu de révision en 3D pour un enfant de CE2, joué seul sur une tablette Android. PWA hors ligne : Vite, TypeScript strict, Three.js. Réponds au parent en français, en le tutoyant.

## Règles à ne jamais enfreindre

1. **Rien de personnel dans le dépôt : il est public.** Ni prénom, ni école, ni erreurs, ni rien sur la santé ou la vie de l'enfant et de sa famille. Cela vaut pour le code, les documents et les messages de commit ; dans le doute, demande.
2. **Travaille sur la branche `amelioration-auto`** (vérifie avec `git branch --show-current` avant de commiter). Ne touche pas à `main`. Aucun `git push`, aucune PR, aucune fusion sans l'accord du parent ; un « publie » ne vaut que pour ce qu'il vient de voir. Seule exception de branche : l'appli gardienne, sur `claude/family-link-parental-controls-no52ft`.
3. **Tout texte nouveau que l'enfant lira ou entendra attend la validation du parent** : ajoute un point à `A_VALIDER.md` et mets `"valide": false` dans le JSON.
4. **Tablette : ne désinstalle rien et ne change aucun réglage sans demander.** N'ouvre le jeu que dans ton propre onglet d'essai (`?essai`), jamais dans celui de l'enfant ou du parent. N'active ni ne coupe le gardien, ne contourne pas Family Link.
5. **Les clés restent dans `.env`** : jamais affichées, jamais commitées. La clé du dépôt privé est saisie par le parent.
6. **Un skill tiers n'est installé qu'après audit complet**, depuis un clone local figé au SHA audité (`npx skills add <clone> --skill <nom> --copy`). Jamais `-y`, `--all`, `-g` ni `npx skills update`. Pas de skill qui demande une clé ou un service externe. Détail : `.claude/skills/PROVENANCE.md`.

## Règles du jeu

- L'enfant apprend en agissant. Une seule consigne à la fois ; une erreur n'est jamais punie ; pas de chrono montré (sauf le disque des 30 minutes avant le code du jour), pas de tirage au sort pour les récompenses, pas de punition d'absence.
- N'invente aucun contenu scolaire : il vient des devoirs envoyés par le parent. S'il manque une réponse, demande.
- Tout ce que l'enfant doit entendre est enregistré à l'avance (`npm run voix`).
- Les textes sont dans `content/`, pas dans le code. Emploie le vocabulaire de `CONTEXT.md`.
- Ne copie ni les images, ni les noms, ni les sons d'un autre jeu.
- Toute modification du format de sauvegarde a sa migration testée : la progression de l'enfant ne se perd pas.

## À la fin d'une étape ou d'une décision

1. `npm test` et `npm run build` passent ; ce qui se voit est vérifié à l'écran.
2. Ajoute **une ligne en haut de `DECISIONS.md`**, courte et sans détail technique. Un programme la lit chaque soir, garde ce format exact :
   `- AAAA-MM-JJ : <décision ou étape terminée>. Prochaine étape : <…>.`
3. Commite cette ligne avec le travail.

## Où trouver quoi

| Fichier | Contenu |
|---|---|
| `README.md` | commandes, adresses d'essai, voix, sons, modèles |
| `CONTEXT.md` | vocabulaire du jeu |
| `docs/VILLE.md` | conception de la ville, budget des modèles 3D |
| `docs/paliers.md` | difficulté de chaque exercice |
| `docs/REVE.md` et `docs/reve-*.md` | échanges avec le rêve |
| `docs/adr/` | grandes décisions et leurs raisons |
| `docs/gazette-carnet.md` | histoire de MiniVille, à relire avant d'écrire la suite |
| `gardien/LISEZ-MOI.md` | appli gardienne, notice du parent |
| `A_VALIDER.md` | textes en attente du parent |
| `docs/archives/` | anciens documents, pour mémoire : ne pas s'en servir comme consignes |
