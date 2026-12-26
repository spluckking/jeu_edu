# Le rêve et la dictée

Ce que la tablette dépose pour la dictée dans le dépôt privé du rêve, et ce que le rêve doit
renvoyer. La consigne correspondante est l'étape 4 bis de `CONSIGNE.md`, dans le dépôt privé.

## Ce que la tablette dépose

- `dictee/etat.json` : la liste de la semaine (`mots`, `titre`, `jourDictee`), la mémoire de
  chaque mot (`fiches` : difficulté `d` de 1 à 10, stabilité `s` en jours, dernier jour revu,
  derniers essais avec leur note sur 4, le temps et qui a jugé), les concours d'écriture, les
  mots sus pour toujours et les mots prioritaires actuels.
- `dictee/ecritures/AAAA-MM-JJ.json` : les écritures du jour (une par mot écrit) : `id`, `mot`,
  `sorte` (`revision`, `concours`, `reprise`), temps (`ms`), ce qu'en ont dit l'enfant
  (`enfant`), le parent (`parent`) et le rêve (`reve`) — `true` juste, `false` faux, `null` pas
  encore jugé — et le chemin de l'image.
- `dictee/ecritures/AAAA-MM-JJ/<id>.png` : l'image de chaque écriture (encre bleue sur fond
  blanc, sans les lignes du cahier, recadrée).

- `dictee/corrections.json` : les corrections du parent faites **depuis son téléphone**
  (`parent.html`), id de l'écriture → `{ "mot", "juste", "quand" }`. Écrit par la page du
  téléphone, lu par la tablette à chaque échange (l'avis du parent passe avant celui du rêve ; la
  correction la plus récente compte, téléphone ou tablette). Le rêve ne relit pas ces écritures.

La tablette dépose tout cela à l'ouverture du jeu, et aussi dès que l'enfant le quitte (tablette
en veille, autre appli) : le parent peut corriger le soir même depuis son téléphone.

## Le rêve : quand il passe

Pendant les semaines d'école : à 14 h le lendemain (à minuit le samedi et le dimanche). Le parent a la
soirée et le matin pour corriger, et la séance d'après l'école tient compte de ses corrections.
Pendant les vacances (choisi par le parent le 26 décembre 2026) : à 22 h le jour même. Une correction
faite après 22 h compte quand même sur la tablette ; le rêve en tient compte le lendemain soir.

## Ce que le rêve renvoie

Dans `preparation.json`, un champ `dictee` :

```json
{
  "jour": "2026-11-22",
  "dictee": {
    "lectures": [
      { "id": "2026-11-21-…", "mot": "le bateau", "juste": false, "lu": "batô" }
    ],
    "prioritaires": ["bateau", "chapeau"]
  }
}
```

- `lectures` : une entrée par écriture que ni le parent ni le rêve n'ont encore relue (`parent` et
  `reve` à `null`) : `juste` si le mot
  est écrit exactement (accents compris ; le déterminant n'est pas à écrire), `lu` : ce qui est
  écrit, lettre par lettre, quand c'est faux (ou illisible : `"?"`).
- `prioritaires` : au plus 20 mots (de la liste ou anciens) à revoir en priorité le lendemain.

La tablette applique ces lectures une seule fois par préparation (le `jour`). Une lecture ne
remplace jamais l'avis du parent. Si l'enfant s'était dit juste et que le rêve lit une faute, il
revoit son écriture d'hier à côté du mot juste.

## À reporter dans `CONSIGNE.md` (constaté le 23 décembre 2026)

La consigne du dépôt privé ne parle pas encore des corrections faites depuis le téléphone. À ajouter
par le parent, ou avec son accord, à l'étape 4 bis :

> Ne relis pas non plus une écriture présente dans `dictee/corrections.json` : le parent l'a corrigée
> depuis son téléphone, son avis compte. Un mot qu'il y a marqué faux compte comme raté pour choisir
> `dictee.prioritaires`.

Sans cet ajout, rien ne casse : la tablette fait toujours passer l'avis du parent en premier. Le rêve
relit seulement des écritures pour rien.
