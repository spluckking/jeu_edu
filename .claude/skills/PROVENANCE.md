# Provenance des skills tiers

## Règles

- Copiés depuis un clone local figé au commit audité ; jamais mis à jour automatiquement. Pour une nouvelle version, on ré-audite le diff. Télémétrie coupée (`DISABLE_TELEMETRY=1`, `DO_NOT_TRACK=1`), puis `git diff --no-index` pour vérifier que la copie est identique.
- **Ne pas modifier ces fichiers** : ils doivent rester identiques à la version auditée.
- `ajouter-contenu` est le seul skill écrit pour ce projet.

## À ne pas suivre dans ces skills

- **Aucun CDN** : `threejs-fundamentals` (import maps), `threejs-loaders` (`cdn.example.com`) et `improve-codebase-architecture` (Tailwind et Mermaid) en proposent. Three.js vient de `node_modules` ; un rapport HTML se fait avec des styles et des SVG écrits à la main.
- **Aucun outil téléchargé à la volée** : `threejs-asset-pipeline` propose `npx @gltf-transform/cli` et `npx gltfjsx`. Le premier est déjà installé dans le projet et utilisé par `scripts/` ; ne pas lancer le second.
- `improve-codebase-architecture` parle de `GLOSSARY.md` : ici, c'est `CONTEXT.md`.

## Sources

| Source | Commit audité | Licence | Skills |
|---|---|---|---|
| github.com/cloudai-x/threejs-skills | `0e181866f095b5f06d005133876e926515390d95` (2026-10-19) | MIT | les 12 `threejs-*`, **sauf** `threejs-react-three-fiber` |
| github.com/gamedev-skills/awesome-gamedev-agent-skills | `c6ca6c41c839b68319ffc08430b99ab768debc32` (2026-11-12) | Apache 2.0 | `game-feel`, `game-ui-ux`, `audio-design` |
| github.com/mattpocock/skills | `fe3b143d813e0d9f0b22531e4e4c5f239745d643` (2026-11-30) | MIT | `improve-codebase-architecture` (dossier `skills/engineering/`), copié tel quel avec la licence du dépôt |

## Audit de `improve-codebase-architecture` (2026-12-02)

Trois fichiers texte lus en entier (`SKILL.md`, `HTML-REPORT.md`, `agents/openai.yaml`) : pas de script, pas d'envoi de données, pas d'accès hors du projet ni aux secrets, aucun caractère invisible. Il ne se lance que sur demande (`disable-model-invocation: true`). Il s'appuie sur `codebase-design`, `grilling` et `domain-modeling`, fournis par le greffon mattpocock-skills.

- `HTML-REPORT.md` charge Tailwind et Mermaid depuis un CDN (voir plus haut).
- Il ouvre le rapport dans le navigateur et lance un sous-agent de lecture du code ; il peut écrire le glossaire et, après accord, des décisions dans `docs/adr/`.

## Audit (2026-11-16)

Tous les fichiers ont été passés au crible : commandes, téléchargements, adresses, envoi de données, accès hors du projet, consignes qui pousseraient l'agent à agir sans demander. Les scripts ont été lus en entier.

- **Aucun skill retenu ne contient de script.** Ce sont des textes de méthode. Les liens pointent vers des documentations (Godot, Unity, Microsoft, W3C).

## Retirés ou écartés

- **Retirés le 23 décembre 2026**, d'accord avec le parent : `procedural-gen`, `save-systems` et `performance-optimization`. Ils visent surtout Godot, Unity et Roblox ; `threejs-performance` couvre le dernier.
- **Écarté** : `create-game-assets`. Il sert à produire des images de jeu (sprites) avec un skill de génération d'images absent ici. Il demande d'installer Pillow avec pip. Ses deux scripts Python, lus en entier, ne font qu'inspecter des images en local et sont inoffensifs. Il est inutile ici : les images viennent d'ailleurs.
