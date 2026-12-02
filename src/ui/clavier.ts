// Le clavier de la tablette : quand il s'ouvre, Chrome garde la même hauteur de page et le clavier
// recouvre le bas de l'écran (le bouton « C'est son prénom » disparaissait dessous). On suit la
// partie réellement visible (visualViewport) : sa hauteur et son décalage deviennent des
// variables CSS, et la classe « clavier-ouvert » est posée sur <html> quand il reste peu de place.

export function suivreLeClavier(): void {
  const vv = window.visualViewport;
  if (!vv) return;
  const racine = document.documentElement;
  const maj = (): void => {
    racine.style.setProperty('--hauteur-visible', `${vv.height}px`);
    racine.style.setProperty('--haut-visible', `${vv.offsetTop}px`);
    racine.classList.toggle('clavier-ouvert', vv.height < window.innerHeight * 0.75);
  };
  vv.addEventListener('resize', maj);
  vv.addEventListener('scroll', maj);
  maj();
}
