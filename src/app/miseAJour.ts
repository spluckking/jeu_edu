// Mise à jour du jeu : quand une nouvelle version est téléchargée, elle s'installe dès que l'enfant
// n'est plus dans un exercice ni un dialogue. Un écran couvre alors le jeu : on ne peut plus jouer
// à l'ancienne version (pas de « Plus tard »). Jamais de rechargement pendant un exercice.
// Le jeu cherche une nouvelle version au lancement, au retour sur l'appli et toutes les 30 minutes ;
// l'espace parent peut aussi la chercher tout de suite (chercherMiseAJour).

import { registerSW } from 'virtual:pwa-register';

const INTERVALLE = 30 * 60 * 1000;
/** Le temps de lire le message avant que le jeu se recharge tout seul. */
const DELAI_AUTO = 4000;

let enregistrement: ServiceWorkerRegistration | undefined;
let installer: ((recharger?: boolean) => Promise<void>) | undefined;

/** Installe la version en attente et recharge le jeu. Le rechargement vient d'ordinaire du
 *  service worker ; s'il ne vient pas (page pas encore pilotée par lui), on recharge nous-mêmes. */
function installerEtRecharger(): Promise<void> {
  window.setTimeout(() => location.reload(), 3000);
  return installer?.(true) ?? Promise.resolve();
}

function ecranDeMiseAJour(): void {
  if (document.querySelector('.mise-a-jour')) return;
  const ecran = document.createElement('div');
  ecran.className = 'mise-a-jour';
  ecran.setAttribute('role', 'alertdialog');
  ecran.setAttribute('aria-modal', 'true');
  const carte = document.createElement('div');
  carte.className = 'mise-a-jour-carte';
  const texte = document.createElement('p');
  texte.textContent = 'Une nouvelle version du jeu est arrivée !';
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'bouton-principal';
  bouton.textContent = 'Mettre à jour';
  const lancer = (): void => {
    if (bouton.disabled) return;
    bouton.disabled = true;
    bouton.textContent = 'Mise à jour…';
    void installerEtRecharger();
  };
  bouton.addEventListener('click', lancer);
  carte.append(texte, bouton);
  ecran.append(carte);
  document.body.append(ecran);
  window.setTimeout(lancer, DELAI_AUTO);
}

export function surveillerMiseAJour(peutMontrer: () => boolean): void {
  installer = registerSW({
    immediate: true,
    onNeedRefresh() {
      const montrer = (): void => {
        if (!peutMontrer()) {
          window.setTimeout(montrer, 3000);
          return;
        }
        ecranDeMiseAJour();
      };
      montrer();
    },
    onRegisteredSW(_url, r) {
      if (!r) return;
      enregistrement = r;
      const chercher = (): void => {
        if (navigator.onLine) void r.update().catch(() => undefined);
      };
      window.setInterval(chercher, INTERVALLE);
      // L'appli reste souvent ouverte en arrière-plan : on cherche aussi à chaque retour dessus.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') chercher();
      });
    },
  });
}

/** Attend qu'une version en cours de téléchargement soit prête (ou abandonnée). */
function attendreInstallation(sw: ServiceWorker): Promise<boolean> {
  return new Promise((fin) => {
    if (sw.state === 'installed') return fin(true);
    sw.addEventListener('statechange', () => {
      if (sw.state === 'installed') fin(true);
      else if (sw.state === 'redundant') fin(false);
    });
  });
}

/** Pour l'espace parent : cherche une nouvelle version et l'installe tout de suite (le jeu se
 *  recharge). Renvoie un message si rien n'est installé. */
export async function chercherMiseAJour(): Promise<string> {
  const r = enregistrement;
  if (!r || !installer) return 'La mise à jour n’est possible que dans le jeu installé.';
  if (!navigator.onLine) return 'Pas de réseau : impossible de chercher une mise à jour.';
  if (!r.waiting) {
    try {
      await r.update();
    } catch {
      return 'Le site du jeu ne répond pas : réessaie plus tard.';
    }
    const nouvelle = r.installing ?? r.waiting;
    if (!nouvelle || !(await attendreInstallation(nouvelle))) return 'Le jeu est déjà à jour.';
  }
  await installerEtRecharger();
  return 'Mise à jour en cours, le jeu va redémarrer…';
}
