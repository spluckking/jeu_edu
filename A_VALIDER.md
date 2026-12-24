# À valider

Les textes que l'enfant lit ou entend et que le parent n'a pas encore validés.

**Comment s'en servir**

- Un nouveau texte = un nouveau point, avec le numéro suivant (**prochain numéro : 58**), l'endroit où il s'affiche et la phrase exacte.
- Une fois validé, le point passe tel quel dans `docs/archives/textes-valides.md`, et `"valide"` passe à `true` dans le JSON.
- Les numéros ne changent jamais : `DECISIONS.md` et le code les citent.

**En attente** : les points 31, 33, 41, 57 et 58 ci-dessous. Les textes des points 31, 33 et 41 sont déjà dans le jeu.

**Anciens points sans validation écrite**, gardés dans l'archive : 9 (noms des cadeaux des manèges) et 11 (noms des lieux de piège, phrases du concours d'écriture). Ces textes sont encore dans le jeu.

31. **Ville : la grande aventure, les quêtes du jour et les propositions du rêve** (`content/ville/grandes-quetes.json`, `content/ville/demandes.json`, `content/ville/gazette.json`, `content/ville/propositions.json`, `docs/reve-aventure.md`) : demandé par le parent, **fait dans le programme**. **À valider** :
   - les **trois grandes quêtes** de `content/ville/grandes-quetes.json` (5 chapitres chacune, une tâche par chapitre, une question pour réfléchir et une morale) : « Le colis sans adresse » (morale : « Seul, on cherche longtemps ; ensemble, chacun apporte un indice et on trouve. »), « La rivière qui chante » (« Ce n’est pas grave de se tromper : chercher ensemble, c’est déjà gagner. »), « Le golem du pont » (« Avant d’accuser quelqu’un, on cherche la vérité ; et quand on s’est trompé, on dit pardon. ») ;
   - les **12 nouvelles demandes** de `content/ville/demandes.json` (marquées `"valide": false`) : chocolat de la postière, tarte aux pommes, lettre pour le forain, colis de l’épicière, soupe de légumes, confiture de mûres, poisson du forain, goûter de la postière, crêpes pour le forain, jus de pommes, lettre de l’épicière, salade de la postière ;
   - la Gazette : « La grande aventure », « Chapitre 2 sur 5 : Toc, toc ! », « La fin : … », « La morale de l’histoire : … », « Les quêtes du jour », « Aujourd’hui, c’est l’étape 3 sur 5 du chantier. », « Les mots du jour », « Aujourd’hui, 6 mots t’attendent au tableau des mots. » (« 1 mot t’attend »), « Le mot du jour : « maison ». », « Pas de mots à revoir aujourd’hui : bravo ! », « Combien de mots t’attendent aujourd’hui ? », « Quel est le mot du jour ? », « Où trouves-tu les mots du jour ? », « Les annonces du jour », « L’épicière a besoin de toi. », « Qui a besoin de toi aujourd’hui ? » (pièges : le pompier, la maîtresse, le jardinier) ;
   - l’espace parent (`content/ville/propositions.json`) : « Les propositions du rêve », « Le sujet de la prochaine grande quête » et leurs textes ;
   - la consigne pour le rêve (`docs/reve-aventure.md`, section « Texte à ajouter à la consigne ») : **ajoutée à `CONSIGNE.md` du dépôt privé avec l’accord du parent** (étape 4 ter).
   Pour mémoire : un chapitre par jour, le suivant le lendemain du jour où la tâche est faite (un jour manqué ne fait rien perdre) ; la tâche du chapitre s’ajoute aux 2 demandes du jour ; la postière peut maintenant confier des quêtes ; les demandes et les quêtes du rêve ne sont jouées qu’après ta validation ; le sujet que tu proposes part au rêve à l’échange suivant. Plus tard : un peu d’anglais.

33. **La Gazette : lire pour de vrai** (`content/ville/gazette.json`, `src/ville/gazette-vue.ts`) : demandé par le parent (réponses au hasard sans lire), **fait dans le programme**. Après une mauvaise réponse, les réponses se bloquent : il faut toucher dans le journal la phrase qui donne la réponse (après deux phrases fausses, le passage qui la contient s’allume). Les réponses justes du premier coup donnent la prime du reporter, seulement au premier questionnaire du jour : 2 € pour 3 sur 3, 1 € pour 2 sur 3. Pas de minuteur. La chronique note « Du premier coup : 2 sur 3. ». **À valider**, les textes :
   - « Ce n’est pas ça. Cherche dans le journal la phrase qui donne la réponse, et touche-la. » (remplace « Ce n’est pas ça. Relis la phrase qui brille, puis réessaie. ») ;
   - « Ce n’est pas ça. Réfléchis encore, puis réessaie. » (la question pour réfléchir, à la fin d’une aventure : pas de phrase à chercher) ;
   - « Ce n’est pas cette phrase. Cherche encore ! », « Un indice : elle est dans le passage qui brille. », « Bien trouvé ! Relis-la, puis réponds. » ;
   - à la fin : « Du premier coup : 2 sur 3. », « Prime du reporter : 2 € ! Tu as très bien lu. », « Demain, trouve tout du premier coup : la prime du reporter t’attend ! », « La prime du reporter se gagne au premier questionnaire du jour. À demain ! ».

41. **Lire avant de répondre, et refaire la journée** (`src/memoire/attention.ts`, `src/ui/attention.ts`, `src/essais/stand-vue.ts`, `src/ville/fete-ville.ts`, `src/ville/gazette-vue.ts`) : demandé par le parent le 6 décembre 2026, principe validé. Une réponse fausse donnée en moins de 1 s + 0,25 s par mot de la question compte « au hasard » ; deux d'affilée, les réponses se cachent le temps de relire (3 s au moins, 0,4 s par mot). Dans les ateliers, une réponse au hasard ne compte pas et ajoute une question (au plus autant que la partie). 5 réponses justes du premier coup d'affilée : 50 centimes. La Gazette ouvre ses questions après un temps de lecture (3 mots par seconde, 2 minutes au plus). Espace parent : « Refaire la journée d'aujourd'hui » (Gazette à relire, exercices de la fête à refaire ; l'argent gagné reste, la prime du reporter ne se regagne pas ; les révisions de mots et de tables, la dictée et les demandes ne changent pas). Textes déjà montrés au parent : « Lis bien la question avant de répondre. », le bonus « Bravo, lecteur attentif ! 5 bonnes réponses du premier coup : tu gagnes 50 centimes. ». **À valider**, les autres : « Tu as répondu trop vite : une question de plus. », « Lis d’abord le journal… », et la confirmation du parent « Refaire la journée ? La Gazette sera à relire et les exercices de la fête à refaire. L’argent gagné reste, et la prime du reporter ne se regagne pas. ».

57. **Les menus « Séance du jour » et « Les sons »** (`content/ville/menus.json`) : interface plus soignée demandée par le parent le 24 décembre 2026, **fait dans le programme**. Les titres et les phrases des quêtes sont ceux de la carte, déjà dans le jeu. **À valider**, les textes nouveaux :
   - en touchant « Séance du jour », en haut de l'écran : « Voici ce que tu peux faire aujourd’hui. », le bouton « Voir » (il montre l'endroit sur la carte), et quand tout est fini : « Bravo, tu as tout fini pour aujourd’hui ! Tu peux te promener comme tu veux. » ;
   - en touchant le haut-parleur, à côté de la carte : « Les sons », « La musique », « Les bruits », « Oui », « Non », « Les voix restent toujours là pour t’aider. » ;
   - la croix qui ferme un menu : « Fermer » (dit seulement par un lecteur d'écran).
58. **La nouvelle carte** (`content/ville/carte.json`) : carte refaite à la demande du parent le 24 décembre 2026, **fait dans le programme**. Les noms des lieux, les quêtes et les boutons « Autour de moi » et « Toute la ville » ne changent pas. **À valider**, les textes nouveaux :
   - la consigne : « Touche une quête pour voir où aller. » (à la place de « Glisse ton doigt sur la carte pour lire le nom des lieux. » : les noms sont maintenant écrits sur la carte) ;
   - les deux titres de la liste : « Quêtes longues », « Quêtes du jour » ;
   - dits seulement par un lecteur d'écran : « Voir de plus près », « Voir de plus loin », « Fermer la quête ».
