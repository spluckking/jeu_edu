// Les petits outils de texte, sans écran : on peut les utiliser (et les tester) partout.

/** Remplace {cle} par sa valeur (rien si elle manque). */
export const remplir = (texte: string, valeurs: Record<string, string | number>): string => texte.replace(/\{(\w+)\}/g, (_, k: string) => String(valeurs[k] ?? ''));
