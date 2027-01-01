# Le carnet de la Gazette de MiniVille

Ce carnet garde l'histoire de MiniVille d'une semaine à l'autre : qui sont les personnages, ce qui
s'est passé, ce qui a été annoncé. On le relit avant d'écrire la semaine suivante, pour que tout
se suive (et pour pouvoir, plus tard, poser des questions de mémoire à l'enfant).

C'est de la fiction seulement : rien sur l'enfant ni sur sa famille (le dépôt est public). Ce que
l'enfant a lu, et ses réponses, restent sur la tablette (`etat.gazette.chronique` dans la
sauvegarde de la ville).

## Comment marche la Gazette

- Elle est posée sur la table de la maison. Chaque jour, le jeu commence dans la maison ; la porte
  reste fermée tant que la Gazette du jour n'est pas lue et son questionnaire réussi.
- Le premier jour de chaque semaine (à partir du lundi) : l'histoire de la semaine.
- Chaque jour : le chapitre de la grande quête, les quêtes pas encore finies, et la leçon du jour.
- Les devoirs du jour, tout en haut : les fiches travaillées ce jour-là à la fête et le
  jour où elles sont à rendre. La leçon du jour est celle qui va avec, s'il y en a une.
- Les nouvelles de MiniVille : un petit article par jour, écrit par le rêve et validé par le parent
  (`docs/reve-aventure.md`).
- Quand toutes les quêtes de la semaine sont finies : un questionnaire sur ce qui s'est passé (fabriqué à partir de ce que
  l'enfant a vraiment fait : l'attraction terminée, le prénom de son forain, les mots de la liste).
- La Gazette se lit seul : on ne peut pas toucher un mot pour l'entendre.
- Questionnaire : 3 questions tirées au hasard ; chaque réponse doit être juste ; après une erreur,
  l'enfant cherche lui-même la phrase qui donne la réponse et la touche (le passage s'allume après
  deux essais). Tout trouver du premier coup donne la prime du reporter.
- Le grand projet (la boulangerie) y apparaît comme étape du jour, sans être obligatoire.
- Textes : `content/ville/gazette.json` (une histoire par semaine de jeu, dans l'ordre). Une
  semaine sans histoire écrite montre seulement les quêtes.

## Les quêtes de la semaine

| Quête | Finie quand | Lieu montré sur la carte |
| --- | --- | --- |
| L'attraction de la fête en construction | le grand défi est réussi cette semaine | le forain de l'attraction |
| Les mots de la semaine | le concours d'écriture a eu lieu cette semaine | le tableau des mots |

## Les personnages

- **Toi** (le personnage de l'enfant) : arrivé à MiniVille la semaine 1 ; il habite la petite
  maison au toit orange, au nord de la place.
- **L'épicière** : tient l'épicerie, à côté de la place ; fruits frais, graines ; rachète les
  récoltes.
- **La postière** : trie le courrier à la poste.
- **Les cinq forains des stands** (chamboule-tout, confiserie, défis, horloge, pêche) : à la fête
  foraine, de l'autre côté du pont.
- **Le forain de la grande roue** : son prénom est choisi par l'enfant (Gustave, Firmin, Émile, ou
  un autre).
- **Le pépiniériste** : vend les jeunes arbres du verger, près de la grande route.
- **Le boulanger** : arrive quand la boulangerie est construite (grand projet).
- **Rose** : elle habitait la maison de l'enfant, il y a très longtemps. Partie vivre de l'autre côté de
  la mer, elle a laissé une lettre, des énigmes et sa tortue. On ne la rencontre pas.
- **La vieille tortue** : celle de Rose. Elle vit près du moulin et dort tout l'hiver dans la paille.
- **La petite tortue** : l'enfant choisit son nom et s'occupe d'elle, dans l'enclos de sa maison.
  Ne pas en parler dans la Gazette avant que l'enfant l'ait trouvée.

## Ce qui s'est passé

### Semaine 1 — « Bienvenue à MiniVille ! »

- L'enfant arrive à MiniVille et découvre sa maison au toit orange.
- La fontaine, le tableau des mots, l'épicière et ses fruits, la postière et le courrier.
- La fête foraine prépare une surprise (l'attraction en construction) ; les cinq forains ont
  besoin d'aide.
- Annoncé : « Chaque matin, ta Gazette te dira ce qu'il reste à faire. »

Aucune autre histoire de semaine n'est écrite : les semaines suivantes montrent la grande quête
(`content/ville/grandes-quetes.json`) et les quêtes du jour.

## Idées pour la suite (à faire valider)

- Une histoire par semaine qui suit l'attraction en construction et le grand projet.
- Des questions de mémoire sur les semaines passées (« Tu te souviens… »).
