// Les gestes d'un modèle à squelette (animaux, habitants, héros) : un geste de fond en boucle, et des
// petits gestes joués une fois par-dessus, avec un fondu entre les deux.

import * as THREE from 'three';

export class Gestes {
  readonly melangeur: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private fond: THREE.AnimationAction | null = null;
  private courant: THREE.AnimationAction | null = null;

  constructor(racine: THREE.Object3D, clips: readonly THREE.AnimationClip[]) {
    this.melangeur = new THREE.AnimationMixer(racine);
    for (const c of clips) this.actions.set(c.name, this.melangeur.clipAction(c));
    // Un geste fini laisse la place au geste de fond.
    this.melangeur.addEventListener('finished', (e) => {
      if (e.action === this.courant && this.fond) this.passerA(this.fond, 0.3);
    });
  }

  a(nom: string): boolean {
    return this.actions.has(nom);
  }

  private passerA(a: THREE.AnimationAction, fondu: number): void {
    if (a === this.courant) return;
    a.reset().play();
    if (this.courant) a.crossFadeFrom(this.courant, fondu, false);
    this.courant = a;
  }

  /** Le geste de fond, en boucle. */
  boucle(nom: string, fondu = 0.25, allure = 1): void {
    const a = this.actions.get(nom);
    if (!a) return;
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.timeScale = allure;
    this.fond = a;
    this.passerA(a, fondu);
  }

  /** Change l'allure d'un geste, sans le relancer. */
  allure(nom: string, k: number): void {
    const a = this.actions.get(nom);
    if (a) a.timeScale = k;
  }

  /** Un geste joué une fois, en « duree » secondes (par défaut : la sienne), puis retour au fond. */
  unefois(nom: string, duree = 0, fondu = 0.15): void {
    const a = this.actions.get(nom);
    if (!a) return;
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.timeScale = duree ? a.getClip().duration / duree : 1;
    // Le même geste deux fois de suite (deux bonds) : il repart du début, sans fondu.
    if (a === this.courant) a.reset().play();
    else this.passerA(a, fondu);
  }

  /** Vrai tant qu'un geste joué une fois n'est pas fini. */
  occupe(): boolean {
    return this.courant !== null && this.courant !== this.fond;
  }

  avancer(dt: number): void {
    this.melangeur.update(dt);
  }
}
