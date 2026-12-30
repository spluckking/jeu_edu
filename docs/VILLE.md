# La ville : conception

Ce que le jeu doit être, et ce qui est en place. Le vocabulaire est celui de `CONTEXT.md` ; les raisons sont dans `docs/adr/0002-la-ville.md`.

## Principes

- **Apprendre en agissant** : le savoir est l'action (payer, mesurer, lire pour savoir quoi faire), pas un quiz posé par-dessus.
- **Se rappeler plutôt que relire**, **espacer** les révisions, **mélanger** les types d'exercices.
- **Autonomie, compétence, lien aux autres** : l'enfant choisit, réussit, et se lie aux habitants.
- **L'erreur est une information**, jamais une sanction : pas de chrono montré (seule exception, demandée par le parent : le disque des 30 minutes avant le code du jour), pas de vie perdue, pas de tirage au sort pour une récompense.
- **Ne jamais punir l'absence**, ni récompenser dans le jeu les corvées de la maison.
- Le jeu ne remplace pas l'école : il suit ce que la classe étudie, sans dépasser le CE2.

## La journée

- La ville suit la **vraie date** : saisons et fêtes.
- Le jeu commence dans la maison : lire la **Gazette** et réussir son questionnaire ouvre la porte.
- La **séance du jour** (environ 15 minutes) : les devoirs reçus ce jour-là s'il y en a, puis la dictée, puis **2 demandes**. Elle a une fin nette et fêtée : choix d'un **lot**, boule du sapin en décembre. Ensuite, **jeu libre** sans limite ; le contrôle parental de la tablette fixe le temps.
- **Fête foraine : 3 exercices par jour, sauf le jour d'un dépôt.** Le jour où des devoirs arrivent, tous leurs exercices passent d'abord (un par stand au plus), chaque notion au moins une fois, et ils entrent dans la séance du jour. Quand les mêmes devoirs reviennent, chaque notion doit être réussie du premier coup (ou tentée 4 fois). Sinon, priorité aux devoirs de la semaine, puis aux points faibles ; les exercices bien réussis reviennent aussi, un cran plus difficiles.
- **Un atelier est fini quand toutes ses questions sont faites.** La question se dit d'abord, puis les réponses ouvrent. Une erreur montre la règle et ajoute une question de la même notion (par jour, au plus autant que de questions prévues). Sortir demande confirmation, garde les réponses et ne valide rien.
- Le **code du jour** (appli gardienne) arrive quand tout est fini : les mots, les demandes, tous les ateliers de la fête, l'étape du jour de la quête de Rose (2 énigmes au plus, puis le coffre), et 30 minutes de jeu à l'écran dans la journée. Un disque rouge montre le temps qui reste.
- **Dictée : tous les mots le jour où la liste arrive**, puis seulement ceux qui faiblissent, 8 au plus.

## Les lieux

| Lieu | Ce qu'on y fait | Ce qu'on apprend |
|---|---|---|
| Place | se retrouver, le tableau des mots, le sapin en décembre | mots de dictée |
| Maison de l'enfant | Gazette, meubles, armoire, photos | lecture suivie |
| Épicerie | acheter, vendre ses récoltes | monnaie, rendre la monnaie |
| Poste | trier et livrer le courrier | lecture, adresses, ordre alphabétique |
| Potager | planter, arroser, récolter | besoins des plantes, durées |
| Verger | planter un jeune arbre, arroser, cueillir, ranger en paniers égaux | cycle de l'arbre, partage (division) |
| Pépinière | acheter des jeunes arbres, lire leur étiquette | monnaie, lecture documentaire |
| Étang et bois | pêcher, cueillir | compter, grouper (multiplication), additionner des masses |
| Fête foraine | stands de révision et manèges | devoirs de la semaine ; détente |
| Boulangerie | grand projet, construite par l'enfant | — |

Les **lieux de piège** d'orthographe (mots en -tion, lettres doubles, m devant m, b, p, h muet, accents…) sont de vrais endroits de la carte : chaque mot de dictée y « habite ».

## Les quêtes

1. **Demandes** des habitants : une mini-histoire que l'enfant lit lui-même, puis une action. **L'action prouve la compréhension** (rapporter 3 pommes), sans QCM. En cas d'erreur, l'habitant montre l'écart et laisse réessayer.
2. **Grande quête** : une histoire en 5 chapitres dans la Gazette, un par jour, avec une tâche en ville.
3. **Grand projet** : réunir des récoltes, des euros et des coups de main pour construire un lieu, en une semaine environ.
4. **Attraction en construction** à la fête : elle monte chaque jour, et le grand défi du vendredi la termine.

## Lire et entendre

- L'enfant **lit seul** tous les textes : histoires, énigmes, demandes, lettres, dialogues, messages, aides après une erreur. Aucune voix, ni pour la phrase ni pour un mot (choisi par le parent le 26 décembre 2026, pour qu'il lise le plus possible).
- Sont dits à voix haute, avec une voix par personnage : les **salutations**, les **mots de dictée**, et les **consignes d'exercice qui reviennent souvent**, quand l'enfant touche le bouton « écouter » ou un mot : la question d'un atelier ou d'un stand, payer et rendre la monnaie, trier et ranger le courrier, peser les poissons, ranger les fruits, payer un chantier. Dans le code : `consigneAEcouter` ; tout le reste passe par `texteALire`, muet.

## La dictée

- **Écriture au stylet** : le mot est montré, caché, dit avec sa phrase, puis écrit. L'enfant compare avec le mot juste et dit lui-même s'il a réussi.
- **Jamais de fausse orthographe proposée au choix.** Le lendemain d'une faute, il revoit sa propre écriture à côté du mot juste.
- **Mémoire de chaque mot** : modèle FSRS (difficulté, stabilité en jours). Le mot revient quand ses chances baissent, un peu plus tôt à l'approche de la dictée.
- **Correction** : le parent (tablette ou téléphone) passe avant le rêve, qui passe avant l'enfant. Détail : `docs/reve-dictee.md`.
- **La veille de la dictée** : le **concours d'écriture** au tableau des mots, sans aide ; les mots ratés sont repris aussitôt.
- **Ensuite** : chaque mot revient de moins en moins souvent ; su pour toujours, il est gravé sur le **mur des mots**.
- La liste arrive avec le jeu (`content/ville/mots-dictee.txt`) ; lancer `npm run voix` à chaque changement.

## L'économie

- Une seule monnaie : de **vrais euros et centimes**, avec des prix qui suivent le niveau.
- On gagne en aidant les habitants, en vendant ses récoltes et en lisant bien ; on paie soi-même et on vérifie la monnaie rendue.
- **Pas d'argent sans fin** : l'épicière achète 5 récoltes par jour au plus, et tout met du temps à repousser. La fête foraine est gratuite et ne rapporte rien.
- Le **lot** est choisi, jamais tiré au sort. La **vitrine des lots** ouvre le mercredi et le samedi.

## Les modèles 3D

- Des **humains** façon jouet, quelques animaux ; rien qui copie l'apparence d'Animal Crossing.
- **Budget** (repris par `scripts/generer-modeles.mjs`) : 10 000 triangles par personnage, 15 000 par bâtiment, 3 000 par petit objet ; textures en WebP, 1024 pixels au plus.
- **Ajouter un modèle** : exporter un GLB à la racine du projet, puis `node scripts/generer-modeles.mjs --depuis FICHIER ID`, puis `node scripts/textures-modeles.mjs`. Les crédits Tripo sont épuisés (décembre 2026) : un nouveau modèle demande une autre source ou du dessin en code.
- **Les tenues du héros** sont des modèles complets, un par tenue (champ `tenue` de `content/modeles/modeles.json`).

## Contraintes techniques

- Jouable sans réseau. Le seul échange est celui du rêve (`docs/adr/0001-reve-du-soir-par-le-reseau.md`). Aucun script ni police chargés depuis un CDN.
- Sauvegarde dans IndexedDB, avec migrations testées.
- L'interface (textes, dialogues, exercices) est en HTML par-dessus la scène 3D.
- Les textes sont dans `content/`, jamais dans le code, pour que le rêve puisse en proposer et le parent les valider.

## Prévu, pas encore fait

- **Lieux** (grands projets) : recettes de la boulangerie (grammes, litres, fractions), musée, bibliothèque, mairie, caserne, centre de tri.
- **Vie de la ville** : amitié avec les habitants, anniversaire de l'enfant, habitant anglophone, défis au tableau d'affichage.
- **Pause calme** au milieu de la séance (elle existait dans l'ancienne fête, retirée le 2 décembre 2026).

## Les manèges de la fête (24 décembre 2026)

En 3D, en plein écran, dessinés par le moteur de la ville (`src/detente/scene-manege.ts`). Les règles
sont à part et testées à chaque niveau par un joueur simulé (`regles-*.ts`, `regles.test.ts`).

| Manège | Ce qu'on fait | Ce qui se corse, du niveau 1 à 12 |
|---|---|---|
| autos | ramasser les étoiles posées en figure | les autres autos en prennent (il faut les tamponner), vont plus vite ; plaques à flèches |
| trampoline | toucher au bon moment, puis glisser comme les flèches | jusqu'à 4 flèches par saut, 4 sens, moment plus court |
| glaces | trouver l'étoile | plus grand, plusieurs chemins, clés, sol qui glisse, portes et bouton |
| chaises | suivre des files de ballons | traits plus tordus, plus vite, nuages à éviter |

Rien n'est retiré, pas de chrono montré. Un palais sans issue ou avec un piège est écarté avant
d'être montré ; un indice s'allume après 16 secondes sans se rapprocher. Pour essayer une
difficulté : `essai.manege('glaces', 9)` dans la console de `ville.html?essai`.

## Tenue d'hiver, gestes, mémoire (24 décembre 2026)

- `tenue-hiver.ts` habille les six tenues du personnage au chargement, sans nouveau modèle.
- `poses.ts` fabrique les gestes à partir de la pose d'attente ; `gestes.ts` les joue. Les confettis
  déclenchent la joie du personnage et les applaudissements des habitants proches.
- Les personnages regardent vers +x. Un modèle exporté de travers s'ajoute à `DE_COTE` (`modeles.ts`).
- La tablette ferme Chrome au-delà de 1,5 Go de mémoire graphique. La ville en prend environ 0,8 Go,
  0,9 Go avec les manèges ; elle la rend dès qu'on quitte la page.

## Le trésor de Rose et la petite tortue (24 décembre 2026)

Règles : `src/ville/tortue.ts` (testées). Quête et rencontre : `tortue-ville.ts`. Soins : `tortue-soins.ts`.
Textes : `content/ville/tortue.json`. Modèles : `scripts/blender/tortue.py`.

| Étape | Où | Ce que fait l'enfant |
|---|---|---|
| lettre | sous le tapis de la maison | lire, garder le premier jeton |
| 1 à 4 | pommier, pont, tour des lettres doubles, épicerie | deviner le lieu, puis 3 questions d'un atelier (fractions, mesures, phrases, monnaie) à son palier |
| 5 | palais des glaces | traverser le palais (ouvert quand les forains ont fini) |
| message | carnet de Rose | décoder MOULIN, un dessin par lettre |
| coffre | moulin | écrire TORTUE avec les jetons, à l'aide des indices |

- Deux boîtes par jour au plus. Le jeu ne nomme jamais le lieu : l'énigme se relit sur la carte et dans
  le carnet.
- La petite tortue : quatre soins et une envie par jour donnent des cœurs ; avec eux, elle grandit et
  reçoit des accessoires choisis par l'enfant. Un soin refait le même jour reste permis, sans cœur.
- Une absence ne lui fait rien : ni faim, ni maladie, ni cœur perdu. Elle est contente de revoir l'enfant.
- Ses textes se lisent seul. Leurs voix enregistrées (`aVoix`, « ta tortue » à la place du nom choisi) sont gardées, mais le jeu ne les joue plus.
- Essais : `essai.tortue(0 à 6, cœurs)` et `essai.soins()` dans la console de `ville.html?essai`.
