// Le découpage d'une consigne en mots touchables (l'enfant peut en toucher un pour l'entendre), et la
// ponctuation bien placée pour tous les textes. Pur, sans navigateur.

export interface Morceau {
  texte: string;
  /** Vrai pour un mot (qu'on peut toucher), faux pour l'espace et la ponctuation entre deux mots. */
  mot: boolean;
}

/** Un mot : des lettres ou chiffres, avec apostrophes et traits d'union à l'intérieur (« aujourd'hui », « grand-père »). */
const MORCEAUX = /([\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*)|([^\p{L}\p{N}]+)/gu;

/** Un « ? » ou un « ! » ne passe jamais seul à la ligne : l'espace d'avant devient insécable. */
export const ponctuationCollee = (texte: string): string => texte.replace(/ (?=[?!:;»€])/g, '\u00a0').replace(/« /g, '«\u00a0');

export function decouper(texte: string): Morceau[] {
  const morceaux: Morceau[] = [];
  for (const m of ponctuationCollee(texte).matchAll(MORCEAUX)) {
    if (m[1]) morceaux.push({ texte: m[1], mot: true });
    else if (m[2]) morceaux.push({ texte: m[2], mot: false });
  }
  return morceaux;
}

/** Ce qu'on fait entendre d'un mot touché : « l'heure » se dit « l'heure », sans la ponctuation autour. */
export function aEntendre(mot: string): string {
  return mot.replace(/’/g, "'");
}
