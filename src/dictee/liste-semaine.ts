// La liste de dictée de la semaine arrive avec le jeu (content/ville/mots-dictee.txt, sa première
// partie, avant « # Les anciens mots ») : MiniVille remplace Dictée-Blocs, le parent n'a plus rien
// à coller. Une liste n'est installée qu'une fois : si le parent la corrige ensuite dans l'espace
// parent, sa correction reste. Pur (le texte est passé en paramètre) ; testé dans
// liste-semaine.test.ts.

import { changerListe, lireListe, type EtatDictee } from './etat.ts';
import type { Jour } from './leitner.ts';

/** La première partie du fichier : le titre de la semaine et ses mots. */
export function partieDeLaSemaine(fichier: string): string {
  const lignes = fichier.replace(/\r\n/g, '\n').split('\n');
  const fin = lignes.findIndex((l, i) => i > 0 && /^\s*#\s*Les anciens mots/i.test(l));
  return (fin < 0 ? lignes : lignes.slice(0, fin)).join('\n').trim();
}

/** Installe la liste de la semaine si elle est nouvelle ; sinon rend l'état tel quel. */
export function installerListeDeLaSemaine(e: EtatDictee, fichier: string, jour: Jour): EtatDictee {
  const texte = partieDeLaSemaine(fichier);
  const { titre, mots } = lireListe(texte);
  if (!titre || !mots.length || e.listeInstallee === titre) return e;
  return { ...changerListe(e, texte, jour), listeInstallee: titre };
}
