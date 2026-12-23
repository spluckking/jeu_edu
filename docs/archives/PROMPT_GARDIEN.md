> **Archive.** Prompt de départ de l'appli gardienne (9 décembre 2026), réalisé. La notice à jour est `gardien/LISEZ-MOI.md`.

# Prompt à lancer sur le PC portable (tablette branchée en USB)

Ouvrir Claude Code dans le dossier `jeu_edu` du PC, brancher la tablette, puis coller tout ce qui suit la ligne.

---

Je veux une appli Android « gardienne » pour la tablette de l'enfant, qui complète Family Link. Family Link reste installé et actif. Tu travailles dans ce dépôt `jeu_edu`, sur la branche `claude/family-link-parental-controls-no52ft` (crée-la depuis `main` si elle n'existe pas), et tu ouvres une pull request en brouillon à la fin. Réponds-moi toujours en français.

## Avant de coder

1. Lis `README.md`, `CONTEXT.md` (le vocabulaire du jeu : respecte-le, y compris les mots à éviter), `DECISIONS.md` et l'en-tête de `A_VALIDER.md`. Tout texte que l'enfant lira doit passer par `A_VALIDER.md` comme d'habitude.
2. Vérifie l'outillage du PC et dis-moi ce qui manque avant d'installer quoi que ce soit : JDK 17, Android SDK (ou Android Studio), `adb`. Propose l'installation la plus légère.
3. Vérifie que `adb devices` voit la tablette. Si ce n'est pas le cas, guide-moi pas à pas : options pour les développeurs et débogage USB sur la tablette. Sur un compte enfant supervisé, Family Link peut bloquer les options pour les développeurs et l'installation d'applis hors Play Store : dis-moi où l'autoriser dans Family Link si c'est le cas.
4. Relève la version d'Android de la tablette et la liste des applis installées (`adb shell pm list packages -3`), pour que je choisisse lesquelles verrouiller.

## L'appli gardienne

Dossier `gardien/` à la racine du dépôt, en Kotlin, projet Gradle autonome (rien ne doit changer pour la construction du jeu avec Vite ni pour la publication sur GitHub Pages). Interface simple, gros boutons, en français.

### Blocage

- Un service d'accessibilité repère l'appli au premier plan. Si elle est verrouillée, il affiche aussitôt un écran de blocage plein écran (et renvoie à l'accueil si l'enfant insiste).
- L'écran de blocage dit gentiment pourquoi l'appli attend et comment l'ouvrir (« Termine ta séance du jour dans la fête foraine », « Disponible à 17 h », bouton « Demander à papa/maman »). Aucun ton punitif.
- Le Play Store (`com.android.vending`) est toujours bloqué, sauf déverrouillage parent.
- Les Paramètres d'Android sont bloqués aussi, sauf déverrouillage parent, pour que l'enfant ne puisse pas couper le service d'accessibilité. Ajoute un administrateur de l'appareil pour empêcher la désinstallation sans le code parent.
- Le jeu jeu_edu (la PWA installée depuis Chrome), le téléphone et les applis que je marque « toujours permises » ne sont jamais bloqués. Attention : la PWA tourne dans Chrome ou en WebAPK : vérifie sur la tablette sous quel nom de paquet elle apparaît et ne la bloque jamais.

### Les trois façons de débloquer (réglables appli par appli)

1. **Horaire** : plages par jour de la semaine (ex. mercredi 14 h – 16 h, samedi 10 h – 12 h).
2. **Demande** : l'enfant appuie sur « Demander », je tape le code parent sur la tablette et je choisis une durée (15, 30 ou 60 min). Pas de serveur, pas de validation à distance pour l'instant.
3. **Séance du jour finie dans jeu_edu** : les applis de ce groupe se débloquent jusqu'à minuit le jour où la séance du jour est finie.
   - Côté jeu : la séance est finie quand `seanceFinie()` (`src/ville/demandes.ts`) le dit. À la fin de la séance, ajoute dans l'écran de fin un bouton qui ouvre l'appli gardienne par un lien (`intent://…` avec repli propre si l'appli n'est pas installée), avec la date et une signature.
   - Signature : HMAC-SHA256 de `jeu_edu|seance|AAAA-MM-JJ` avec une clé partagée, tronquée. Le gardien refuse une date qui n'est pas aujourd'hui et une signature fausse.
   - Le dépôt et le site GitHub Pages sont publics : la clé ne doit jamais être dans le code ni dans le dépôt. Le gardien génère la clé et l'affiche (code court lisible ou QR code) dans ses réglages parent ; je la saisis dans l'espace parent du jeu (`src/parent/espace.ts`), derrière le code parent existant. Elle est gardée dans la sauvegarde de la tablette, mais pas dans le fichier exporté (comme la clé du dépôt privé).
   - Si la clé n'est pas réglée, le jeu n'affiche pas le bouton et rien ne change pour l'enfant.

### Réglages parent dans le gardien

- Code parent (à créer au premier lancement), demandé pour tout réglage, pour ouvrir le Play Store ou les Paramètres, et pour désactiver le gardien.
- Liste des applis installées, chacune avec : toujours permise / horaire / séance du jour / sur demande seulement / toujours bloquée (plusieurs modes peuvent se cumuler : l'appli est ouverte dès qu'un mode l'autorise).
- Un bouton « Tout débloquer pendant 1 h » et un bouton « Suspendre le gardien ».

## Construction, tests et essais

- Tests unitaires (JUnit) pour la logique de décision (horaires, durées, signature, changement de jour), et tests Vitest côté jeu pour la signature. Le même vecteur de test doit donner la même signature des deux côtés.
- Ajoute un workflow GitHub Actions qui construit l'APK uniquement quand `gardien/` change, et le dépose en artefact.
- Installe l'APK sur la tablette avec `adb install -r`, active le service d'accessibilité (dis-moi exactement où taper), puis teste avec moi chaque cas : appli bloquée, plage horaire, demande avec code, séance du jour finie (utilise `?essai` et `?jour=` du jeu pour simuler), Play Store, Paramètres, redémarrage de la tablette, changement de jour.
- Fais des captures d'écran de la tablette (`adb exec-out screencap -p`) aux étapes importantes et montre-les-moi.

## À la fin

- Une notice `gardien/LISEZ-MOI.md` pour un parent : installation, réglages, que faire si l'enfant a contourné le blocage, comment désinstaller.
- Ajoute les nouveaux mots au besoin dans `CONTEXT.md`, une ligne dans `DECISIONS.md`, et les textes de l'enfant dans `A_VALIDER.md`.
- Commit, push sur la branche, pull request en brouillon, et un résumé de ce qui marche et de ce qui reste à faire.
