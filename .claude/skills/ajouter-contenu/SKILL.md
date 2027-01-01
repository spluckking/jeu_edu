---
name: ajouter-contenu
description: Ajoute au jeu un contenu à réviser (liste de mots, tables, devoirs du jour, leçon) déposé ou envoyé en photo par le parent. À utiliser quand le parent tape /ajouter-contenu, dit qu'il a déposé une photo ou une liste, ou envoie des devoirs.
---

# Ajouter un contenu

## Règles

1. **Rien n'est écrit avant la validation explicite du parent.** Tu proposes, il valide, tu écris.
2. **N'invente rien** : un mot illisible ou ambigu, une réponse absente de la source, se demandent.
3. **Rien de personnel** : le dépôt est public. Pas de prénom, d'école ni d'erreurs de l'enfant ; un titre décrit le contenu, pas l'enfant. Une photo n'est jamais commitée.
4. **Pas de texte de livre recopié** : un résumé et des questions seulement.
5. L'historique d'un élément existant ne se perd pas : ne change jamais un identifiant, n'écrase jamais un pack.
6. Aucun commit ni push sans l'accord du parent.

## Où va quoi

| Ce que le parent apporte | Où l'écrire |
|---|---|
| Des devoirs à rendre un autre jour, une évaluation | des **fiches** dans `content/ville/programme.json` |
| Des devoirs à faire tout de suite | un **dépôt** dans `content/ville/programme.json` |
| La liste de dictée de la semaine | le début de `content/ville/mots-dictee.txt` ; l'ancienne liste passe sous « # Les anciens mots » |
| Un chapitre de livre | la Gazette : `content/ville/lecons.json`, avec `"livre": true`, jamais obligatoire |
| Une leçon à lire | la leçon du jour : `content/ville/lecons.json`, avec `"fiches": ["<id>"]` si elle va avec des devoirs (elle sort alors ces jours-là) |
| Des mots ou des tables à réviser en plus | un pack : `content/packs/<id>.json` |
| Autre chose | signale-le : aucun exercice ne le prend encore |

## Étapes

1. Lis ce qui est dans `content/inbox/` (sauf `LISEZ-MOI.md`) ou les photos envoyées.
2. Montre ta proposition en clair : où ça va, la liste des éléments, les doublons avec l'existant, et chaque phrase nouvelle que l'enfant verra.
3. Une fois validé, écris les fichiers. Une phrase nouvelle pas encore validée devient un point de `A_VALIDER.md`.
4. Lance `npm test` (il vérifie les contenus), et `npm run voix` si des mots ou des phrases doivent être entendus.
5. Ajoute une ligne en haut de `DECISIONS.md`, et demande s'il faut supprimer le fichier déposé.

## Les fiches de devoirs

Une entrée de `fiches` par leçon : `{ "id", "pour", "depuis", "titre", "annonce", "exercice", "notions", "evaluation", "valide" }`.

- `pour` : le jour où c'est à rendre, ou celui de l'évaluation (`"evaluation": true`). `depuis` : le jour de l'envoi.
- `annonce` : ce que dit le forain (« Au programme : le nom. »). C'est un texte lu par l'enfant.
- `valide` : `false` tant qu'un texte nouveau attend le parent ; la fiche est alors ignorée.
- Rien d'autre à dater : `src/ville/plan-devoirs.ts` étale les fiches chaque jour, d'après ce qui a été joué, à côté de celles déjà là. Garde les anciennes fiches : leurs dates suffisent à les arrêter.
- Montre au parent la suite prévue (`suitePrevue`), et dis-le si les fiches ne tiennent pas dans les jours qui restent.

## Le dépôt de devoirs

Une entrée de `depots`, datée du jour de l'envoi : `{ "jour": "AAAA-MM-JJ", "titre": "…", "exercices": ["formes"], "focus": ["formes.angle", …] }`.

- **Le jour où la tablette le reçoit**, tous ses exercices passent d'abord à la fête, chaque notion (`focus`) a sa question, et ils entrent dans la séance du jour (`src/ville/depot.ts`).
- **Les mêmes devoirs renvoyés** un autre jour : un nouveau dépôt, avec les mêmes exercices et notions. Le jeu y reconnaît une révision : chaque notion doit être réussie du premier coup.
- **Exercices** : ceux des stands (`STAND_HABITUEL` dans `fete-du-jour.ts`, `ATELIERS`). **Notions** : des sortes d'atelier (`formes.angle`) ou des paires d'homophones (`homophones.a`).

## Le pack

- Modèles : `content/packs/exemple-mots.json` et `exemple-tables-3-4.json`. Identifiant en minuscules et tirets, par exemple `mots-semaine-2026-11-16`.
- **Mots** : un élément par mot, exactement comme sur la source (accents, genre, nombre), avec une phrase courte de niveau CE2 qui en donne le sens à l'oral.
- **Calcul** : multiplications de 0 à 12 ; 6 × 7 et 7 × 6 sont le même élément.
- Un pack est prioritaire de son arrivée sur la tablette jusqu'au jeudi soir suivant.
