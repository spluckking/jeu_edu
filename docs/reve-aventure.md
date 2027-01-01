# Le rêve et l'aventure de la ville

Ce que la tablette dépose pour les grandes quêtes et les demandes des habitants, et ce que le rêve
renvoie. La consigne correspondante est l'étape 4 ter de `CONSIGNE.md`, dans le dépôt privé.

## Ce que la tablette dépose

`ville/aventure.json`, à chaque échange :

- `enCours` : l'identifiant de la grande quête en cours (vide s'il n'y en a pas) ;
- `chapitre` : le chapitre en cours, de 0 à 4, ou 5 pour la fin ;
- `finies` : les grandes quêtes terminées ;
- `quetesValidees`, `demandesValidees` : les propositions du rêve que le parent a validées ;
- `demandesFaites` : pour chaque demande faite, le dernier jour où elle l'a été ;
- `nouvellesValidees`, `nouvellesLues` : les nouvelles de la Gazette validées, et le jour où chacune a
  été lue ;
- `lecons` : les leçons déjà dans la Gazette (`id`, `matiere`, `titre`, `lue` : dernier jour, ou `null`) ;
- `sujet` : `{ "texte", "date" }`, le sujet que le parent propose pour la prochaine grande quête
  (texte vide : pas de sujet).

Les décisions du parent sont aussi dans `validations.json` : `"quete:<id>"` et `"demande:<id>"`,
avec `"validee"` ou `"refusee"`.

## Ce que le rêve renvoie

Dans `preparation.json`, deux champs facultatifs :

- `demandes` : au plus 8 demandes d'habitants, proposées pour la journée ;
- `quetes` : au plus 2 grandes quêtes (en pratique, une à la fois).

Rien n'est joué tant que le parent ne l'a pas validé dans l'espace parent (« Les propositions du
rêve »). Une proposition mal formée est ignorée par la tablette.

### Une demande

```json
{
  "id": "tarte-aux-poires-2026-11-24",
  "donneur": "epiciere",
  "destinataire": "epiciere",
  "fournit": [],
  "besoin": [{ "produit": "poire", "nombre": 3 }],
  "recompense": [200, 200],
  "texte": "Je voudrais faire une tarte aux poires…",
  "rappel": "Pour ma tarte, il me faut 3 poires.",
  "merci": "Merci ! Voilà 4 €."
}
```

- `id` : minuscules, chiffres et tirets (3 à 60), **jamais réutilisé**.
- Habitants (`donneur`, `destinataire`) : `epiciere`, `forain-chamboule`, `postiere`.
- Produits (`fournit`, `besoin`) : `pomme`, `poire`, `carotte`, `tomate`, `pain`, `lait`,
  `graines-carotte`, `graines-tomate`, `poisson`, `mure` (achetés à l'épicerie, cueillis au
  pommier ou au bois, pêchés), et les objets confiés `colis`, `lettre`, `crepes`. Au plus 4
  lignes, de 1 à 10 chacune.
- Ce que le donneur confie (`fournit`) est mis dans le sac de l'enfant quand il accepte ; ce qu'il
  faut donner (`besoin`) est ce que le destinataire attend.
- `colis`, `lettre` et `crepes` ne se trouvent nulle part dans la ville : si `besoin` en réclame,
  `fournit` les donne. En cas d'oubli, le jeu les fait confier par le donneur.
- `recompense` : des pièces de 100, 200 ou 500 centimes, au plus 4.
- `texte` (la demande), `rappel` (si l'enfant revient sans tout), `merci` (avec la somme donnée) :
  phrases courtes de niveau CE2, au plus 400 caractères chacune.

### Une grande quête

```json
{
  "id": "le-cerf-volant-perdu",
  "titre": "Le cerf-volant perdu",
  "chapitres": [
    {
      "titre": "…",
      "phrases": ["…", "…", "…"],
      "questions": [
        { "question": "…", "choix": ["bonne réponse", "autre", "autre"], "indice": 2 }
      ],
      "tache": { "donneur": "…", "destinataire": "…", "fournit": [], "besoin": [], "recompense": [200], "texte": "…", "rappel": "…", "merci": "…" }
    }
  ],
  "fin": {
    "titre": "…",
    "phrases": ["…", "…"],
    "reflexion": { "question": "…", "choix": ["la meilleure réponse", "autre", "autre"] },
    "morale": "…"
  }
}
```

- Exactement **5 chapitres**, un par jour : chacun 2 à 7 phrases courtes (CE2), un
  **rebondissement**, au moins 2 questions à 3 choix (la bonne réponse en premier, `indice` = rang
  de la phrase qui contient la réponse), et une **tâche** (même forme qu'une demande, sans `id`).
- La **fin** : 2 à 7 phrases, une question pour **réfléchir** (la meilleure réponse en premier),
  puis la **morale** en une phrase.
- Le chapitre suivant n'arrive que le lendemain du jour où la tâche est faite : l'histoire attend
  l'enfant.

## La Gazette

Le jeu écrit seul la rubrique des devoirs du jour (les fiches du plan, ou celles que le rêve a
choisies avec `devoirs`) et prend la leçon qui va avec. Le rêve ajoute deux champs facultatifs :

```json
{
  "lecon": "villes-france",
  "nouvelles": [
    {
      "id": "fontaine-gelee-2027-01-02",
      "titre": "La fontaine a gelé",
      "phrases": ["…", "…", "…"],
      "questions": [{ "question": "…", "choix": ["bonne réponse", "autre", "autre"], "indice": 1 }]
    }
  ]
}
```

- `lecon` : l'identifiant d'une leçon de la liste `lecons`, pour `<prochain>` seulement. Rien à valider :
  elle est déjà dans le jeu. Jamais une leçon nouvelle : le contenu scolaire vient du parent.
- `nouvelles` : au plus 7 en attente. Une nouvelle est un petit article sur la vie de MiniVille : 2 à 7
  phrases courtes (3 ou 4 de préférence), au moins 2 questions à 3 choix, la bonne réponse en premier, `indice`
  obligatoire (le rang de la phrase qui donne la réponse). `id` jamais réutilisé.
- Le parent valide chaque nouvelle (`"nouvelle:<id>"` dans `validations.json`). L'enfant en lit une par
  jour, dans l'ordre : elle ne doit donc pas dépendre d'une date.
- C'est de la fiction : rien sur l'enfant ni sur ses résultats, rien d'effrayant.
