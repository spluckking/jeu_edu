# Le gardien : notice pour le parent

Le gardien est une petite appli Android qui complète Family Link sur la tablette de l'enfant. Family Link reste installé et actif : le gardien ajoute seulement des règles appli par appli, et un lien avec MiniVille (une appli peut s'ouvrir quand la séance du jour est finie).

Ce que fait le gardien :

- il voit quelle appli s'ouvre (service d'accessibilité) et, si elle n'est pas permise en ce moment, il revient à l'accueil et affiche un écran d'attente, sans ton punitif ;
- le Play Store et les Paramètres d'Android sont toujours fermés sans le code parent (sinon l'enfant pourrait couper le gardien) ;
- le jeu (la PWA MiniVille), l'accueil, le clavier, le téléphone, Family Link et les fenêtres du système ne sont jamais bloqués.

Il ne lit pas le contenu des écrans, n'envoie rien sur Internet et n'a besoin d'aucun serveur.

## Installation (une fois, avec le PC)

Sur la tablette :

1. **Options pour les développeurs** : Paramètres → À propos de la tablette → toucher 7 fois « Version de HyperOS ». Si le menu est grisé, ouvrir Family Link sur le téléphone du parent : profil de l'enfant → Commandes → Paramètres de l'appareil → autoriser les options pour les développeurs.
2. Paramètres → Paramètres supplémentaires → Options pour les développeurs : activer **Débogage USB** et **Installer via USB** (Xiaomi demande parfois d'être connecté à un compte Xiaomi pour ce second réglage). Sans « Installer via USB », l'installation échoue avec `INSTALL_FAILED_USER_RESTRICTED`.
3. Brancher la tablette au PC et accepter « Autoriser le débogage USB ».

Sur le PC, dans le dossier `jeu_edu/gardien` :

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"; .\gradlew.bat assembleDebug
```

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r app\build\outputs\apk\debug\app-debug.apk
```

L'APK est aussi construit par GitHub Actions (workflow « Gardien », artefact `gardien-apk`) à chaque changement du dossier `gardien/`.

## Premier lancement

1. Ouvrir l'appli **Gardien** sur la tablette et choisir un **code parent** (4 à 8 chiffres). Il est demandé pour tout réglage, pour ouvrir le Play Store ou les Paramètres, et pour désactiver le gardien.
2. Dans les réglages parent, toucher **Ouvrir les réglages d'accessibilité**, puis : Applications téléchargées (ou « Services installés ») → **Gardien** → activer → Autoriser. Revenir au gardien : la ligne doit dire « Service d'accessibilité actif ».
3. Toucher **Autoriser l'accès aux données d'utilisation**, puis activer Gardien dans la liste. Sans cela, une appli forcée très vite peut parfois rester ouverte : Android oublie alors de prévenir le service d'accessibilité.
4. Toucher **Activer la protection**, puis **Activer cette application d'administration**. Le gardien ne peut plus être désinstallé sans passer par ses réglages.
5. Sur HyperOS, pour que le gardien ne soit pas arrêté en arrière-plan : Paramètres → Applications → Gardien → **Économiseur de batterie : Aucune restriction**, et **Démarrage automatique** activé. Si l'écran d'attente ne s'affiche pas (l'appli bloquée revient juste à l'accueil), autoriser aussi **Afficher les fenêtres pop-up en arrière-plan** (Autorisations → Autres autorisations).

Tant que les réglages parent sont ouverts, la tablette est entièrement débloquée (Paramètres compris), pendant 15 minutes au plus. **Fermer les réglages** referme tout.

## Régler les applis

Pour chaque appli, cocher une ou plusieurs façons de l'ouvrir. L'appli s'ouvre dès qu'**une** d'elles le permet :

| Case | Ce qu'elle fait |
|---|---|
| Toujours permise | Jamais bloquée. |
| Horaire | Ouverte pendant les plages écrites, par exemple `mer 14h-16h, sam 10h-12h30`. |
| Séance du jour | Ouverte jusqu'à minuit le jour où la séance du jour est finie dans le jeu. |
| Sur demande | L'enfant touche « Demander à papa ou maman » ; le parent tape son code et choisit 15 min, 30 min ou 1 h. |
| Toujours bloquée | Fermée ; seul le code parent (sur demande) l'ouvre pour un moment. |

Une appli sans aucune case cochée n'est **pas surveillée**. Les nouvelles applis ne sont donc pas bloquées tant qu'on ne les a pas réglées ; comme le Play Store est fermé sans le code, l'enfant ne peut pas en installer seul.

Deux boutons pour les jours particuliers : **Tout débloquer pendant 1 h** (sauf Paramètres et Play Store) et **Suspendre le gardien** (plus rien n'est bloqué jusqu'à « Reprendre »).

## Le lien avec le jeu (séance du jour)

1. Dans les réglages du gardien, section **Code pour le jeu**, noter le code de 16 caractères (par exemple `ABCD-EFGH-JKLM-NPQR`).
2. Dans le jeu : espace parent → section **Appli gardienne** → recopier le code → Enregistrer.
3. Quand tout est fini (les mots, les demandes, tous les ateliers de la fête, l'étape du jour de la quête de Rose) et que le jeu est resté 30 minutes à l'écran dans la journée, le jeu montre un bouton **Ouvrir mes applis** (dans une carte, puis à côté de la pastille « Séance du jour » en haut de l'écran jusqu'au soir). Avant, un disque rouge montre le temps qui reste, et la séance du jour dit ce qu'il reste à finir. Il ouvre le gardien, qui vérifie la date et la signature puis ouvre les applis cochées « Séance du jour » jusqu'à minuit.

Le code n'est jamais dans le dépôt ni sur le site (ils sont publics) : il reste sur la tablette, à part de la sauvegarde du jeu (il n'est pas dans la copie de secours). Sans code dans le jeu, le bouton n'apparaît pas et rien ne change pour l'enfant. **Nouveau code** dans le gardien rend l'ancien inutilisable : il faut alors le recopier dans le jeu.

Un bouton d'un autre jour est refusé, comme un bouton fabriqué sans le code.

### Le code du jour

À côté du bouton, le jeu affiche **« Ton code du jour : 123 456 »**. Sur l'écran d'attente d'une appli cochée « Séance du jour », le bouton **« J'ai mon code du jour »** permet de le taper : c'est la solution de secours si le bouton du jeu ne marche pas. Le code change chaque jour à minuit ; après 5 codes faux, il faut attendre 10 minutes.

Le **rêve** envoie aussi ce code au parent à chaque passage, en première ligne de sa réponse, même les jours sans jeu. Pour cela, le dépôt privé du rêve contient `gardien/cle.txt` (le code pour le jeu) et `docs/code-du-jour.mjs`. Après **Nouveau code** dans le gardien, il faut aussi remplacer `gardien/cle.txt` dans le dépôt privé, sinon le code envoyé sera faux.

Pour calculer le code d'un jour à la main sur le PC (avec une copie de la clé dans un fichier hors du dépôt public) :

```powershell
node scripts\code-du-jour.mjs C:\chemin\vers\cle.txt 2026-12-10
```

## Si l'enfant a contourné le blocage

À vérifier dans les réglages du gardien :

- **« Le gardien a été arrêté »** : sur Xiaomi, vider les applis récentes ou forcer l'arrêt tue le gardien, et Android ne relance pas son service tout seul. Le gardien ne se montre plus dans les applis récentes pour l'éviter. Pour le relancer : réglages d'accessibilité → Gardien → désactiver puis réactiver (ou réinstaller l'APK depuis le PC).
- **« Service d'accessibilité inactif »** : le service a été coupé ou arrêté par le système. Le réactiver (étape 2 du premier lancement), puis vérifier l'économiseur de batterie (étape 5). Si cela revient souvent, demander à Family Link de verrouiller les Paramètres.
- **Une appli s'ouvre alors qu'elle devrait attendre** : vérifier ses cases et son horaire, vérifier que « Tout débloquer » et « Suspendre » sont arrêtés, et que l'heure de la tablette est juste (l'enfant ne peut pas la changer sans les Paramètres).
- **Le code parent a été vu** : Code parent → Changer le code parent.
- **Le code du jeu a été recopié ailleurs** : Code pour le jeu → Nouveau code, puis le recopier dans le jeu.

Limites connues :

- une PWA autre que le jeu (installée depuis Chrome) s'affiche dans Chrome : le gardien la reconnaît d'après la dernière PWA ouverte, ce qui peut se tromper si plusieurs PWA sont ouvertes à la suite ;
- l'appli « Sécurité » de Xiaomi n'est pas bloquée (elle sert aussi aux fenêtres d'autorisation du système) : un enfant très curieux pourrait y forcer l'arrêt du gardien. Vérifier alors dans les réglages du gardien que le service est toujours actif ; Family Link peut aussi bloquer cette appli.

## En cas de problème : désactiver sans le code

Si le code parent est perdu ou si le gardien bloque ce qu'il ne devrait pas, brancher la tablette au PC (débogage USB) et couper le service d'accessibilité :

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" shell settings delete secure enabled_accessibility_services
```

(Cette commande coupe tous les services d'accessibilité ; les réactiver ensuite dans les Paramètres si d'autres étaient utilisés.)

## Désinstaller

1. Ouvrir le gardien, taper le code parent.
2. Toucher **Retirer la protection (pour désinstaller)**.
3. Pendant que les réglages sont ouverts, désinstaller le gardien comme une autre appli (appui long sur l'icône → Désinstaller), ou depuis le PC :

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" uninstall fr.famille.gardien
```

4. Dans le jeu : espace parent → Appli gardienne → **Oublier le code**.
