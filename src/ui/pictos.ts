// Les pictogrammes de l'interface, dessinés au trait (24 × 24), à la couleur du texte. Ils aident à
// reconnaître un bouton sans remplacer son mot : l'enfant lit toujours le verbe.

const TRAITS = {
  parler: 'M4 4.5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8.5l-5 4v-4H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM7.5 10.5h.01M12 10.5h.01M16.5 10.5h.01',
  regarder: 'M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  entrer: 'M11 4h8.5v16H11M3 12h11M10 8l4 4-4 4',
  sortir: 'M13 4H4.5v16H13M9 12h12M17 8l4 4-4 4',
  monter: 'M12 20V5M5 12l7-7 7 7',
  jouer: 'M7.5 4.5l12 7.5-12 7.5z',
  lire: 'M12 6.5c-2-1.8-5.5-2.3-9-1.5v13c3.500-.8 7-.3 9 1.500 2-1.800 5.500-2.300 9-1.500V5c-3.500-.8-7-.3-9 1.500zM12 6.500v13',
  avancer: 'M4 12h15M13 6l6 6-6 6',
  cueillir: 'M12 8.500c-3-2.500-8-1-8 4s3.500 8.500 6 8.500c1 0 1-.8 2-.8s1 .8 2 .8c2.500 0 6-3.500 6-8.500s-5-6.500-8-4zM12 8.500c0-3 1-4.500 3.200-5.500',
  naviguer: 'M2.500 15h19L18 20.500H6zM12.500 15V3l6.500 9h-6.500M9.500 12H5l4.500-6z',
  ouvrir: 'M4 11h16v9H4zM4 11c0-4.500 3-6.500 8-6.500s8 2 8 6.500M12 13.500v3',
  pecher: 'M2.500 12c3-5.200 10-6 14.500-1.300L21.500 6.500v11L17 13.300C12.500 18 5.500 17.200 2.500 12zM7.500 11h.01',
  planter: 'M12 21v-9.500M12 12.500c0-4-3-6-8.500-6 0 4 3 6 8.500 6zM12 10.500c0-4 3-6 8.500-6 0 4-3 6-8.500 6z',
  arroser: 'M12 3c4 5 6.300 8 6.300 11.200a6.300 6.300 0 0 1-12.600 0C5.700 11 8 8 12 3z',
  trier: 'M3 5.500h18v13H3zM3.500 6.500l8.500 7 8.500-7',
  coeur: 'M12 20.500s-8.500-5.200-8.500-11.200a4.700 4.700 0 0 1 8.500-2.800 4.700 4.700 0 0 1 8.500 2.800c0 6-8.500 11.200-8.500 11.200z',
  etoile: 'M12 3l2.800 5.800 6.200.8-4.500 4.400 1.100 6.300-5.600-3.100-5.600 3.100 1.100-6.300L3 9.600l6.200-.8z',
  fermer: 'M6 6l12 12M18 6L6 18',
  ecouter: 'M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  musique: 'M9 18V5.500l11-2V16M9 18a2.700 2.700 0 1 1-5.400 0A2.700 2.700 0 0 1 9 18zM20 16a2.700 2.700 0 1 1-5.400 0 2.700 2.700 0 0 1 5.400 0z',
  cloche: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l2 2H4zM10 21h4',
  crayon: 'M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500',
  fait: 'M5 12.500l4.500 4.500L19 7.500',
  lieu: 'M12 21.500s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 7a2.600 2.600 0 1 0 0 5.200A2.600 2.600 0 0 0 12 7z',
  courir: 'M5 6l6 6-6 6M12 6l6 6-6 6',
  moins: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  moi: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4',
  plan: 'M3.500 6.500l5.500-2 6 2 5.500-2v13l-5.500 2-6-2-5.500 2zM9 4.500v13M15 6.500v13',
  fete: 'M12 2.500V5M12 5c-1.200 3-4.500 5-8.500 5.500h17C16.500 10 13.200 8 12 5zM5.500 10.500V20h13v-9.500M10 20v-4a2 2 0 0 1 4 0v4',
  marteau: 'M13 11l-8 8.500a1.800 1.800 0 0 1-2.600-2.600L11 9M9.500 6.500l4-3.500 7 7-3.500 4z',
  arbre: 'M12 21.500V12M12 16l3-2.500M12 3a5 5 0 0 0-4.800 6.500A4 4 0 0 0 8 17h8a4 4 0 0 0 .8-7.500A5 5 0 0 0 12 3z',
  tortue: 'M3.500 15.500a7 7 0 0 1 14 0zM17.500 13.500c.3-2.500 4-2.500 4 0 0 1.500-1.500 2-4 2M6.500 15.500v3M14.500 15.500v3M7.500 15.500l1.500-4h3l1.500 4',
} as const;
export type Picto = keyof typeof TRAITS;

const SVG = 'http://www.w3.org/2000/svg';
/** Un pictogramme, à la couleur du texte ; il ne se lit pas (le mot du bouton suffit). */
export function picto(nom: Picto, classe = 'picto'): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', classe);
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', TRAITS[nom]);
  s.append(p);
  return s;
}

/** Le début du verbe d'un bouton d'action, et son pictogramme. */
const VERBES: ReadonlyArray<readonly [RegExp, Picto]> = [
  [/^parl|^discut/i, 'parler'],
  [/^regard|^voir/i, 'regarder'],
  [/^entr/i, 'entrer'],
  [/^sort/i, 'sortir'],
  [/^mont/i, 'monter'],
  [/^jou/i, 'jouer'],
  [/^li[rs]/i, 'lire'],
  [/^travers/i, 'avancer'],
  [/^cueill|^ramass|^récolt/i, 'cueillir'],
  [/^embarqu/i, 'naviguer'],
  [/^ouvr/i, 'ouvrir'],
  [/^pêch/i, 'pecher'],
  [/^plant/i, 'planter'],
  [/^arros/i, 'arroser'],
  [/^tri/i, 'trier'],
  [/^caress|^s[’']occup/i, 'coeur'],
];
/** Le pictogramme d'un verbe ; une étoile pour un verbe qu'on ne connaît pas encore. */
export const pictoDuVerbe = (verbe: string): Picto => VERBES.find(([r]) => r.test(verbe))?.[1] ?? 'etoile';
