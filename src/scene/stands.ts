// Les cinq stands de révision de la fête, dans leur ordre habituel : la seule liste du jeu (les
// forains, le programme, les exercices du jour et la préparation du rêve la reprennent).

export const STANDS = ['chamboule', 'confiserie', 'chantier', 'horloge', 'peche'] as const;
export type IdStand = (typeof STANDS)[number];
