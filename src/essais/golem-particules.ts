// Les petites choses qui volent dans le Golem Express : l'écume de la roue, les étincelles d'un
// cercle, les étoiles d'un minerai attrapé, la neige ou les braises du lieu. Un seul nuage de points,
// de taille fixe : pendant la course, rien n'est créé ni détruit.

import * as THREE from 'three';

const MAX = 480;

export interface Particules {
  objet: THREE.Points;
  /** Fait naître un grain : place, vitesse (m/s), durée (s), taille (m), couleur ; « lumiere » : 1
   *  brille, 0 couvre ; « poids » : la chute (m/s²) ; « etoile » : une étoile au lieu d'un rond. */
  naitre(x: number, y: number, z: number, vx: number, vy: number, vz: number, duree: number, taille: number, couleur: THREE.Color, lumiere: number, poids: number, etoile: boolean): void;
  image(dt: number, hauteurEcran: number, fov: number): void;
  liberer(): void;
}

export function creerParticules(): Particules {
  const position = new Float32Array(MAX * 3).fill(-9999);
  const couleurs = new Float32Array(MAX * 3);
  const infos = new Float32Array(MAX * 4); // taille, opacité, lumière, étoile
  const vitesse = new Float32Array(MAX * 3);
  const vie = new Float32Array(MAX * 4); // âge, durée, taille de départ, poids
  let suivant = 0;
  const geo = new THREE.BufferGeometry();
  const aPosition = new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage);
  const aCouleur = new THREE.BufferAttribute(couleurs, 3).setUsage(THREE.DynamicDrawUsage);
  const aInfos = new THREE.BufferAttribute(infos, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPosition);
  geo.setAttribute('couleur', aCouleur);
  geo.setAttribute('infos', aInfos);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uEchelle: { value: 600 } },
    vertexShader: `
      attribute vec3 couleur;
      attribute vec4 infos;
      uniform float uEchelle;
      varying vec3 vCouleur;
      varying vec3 vInfos;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(160.0, infos.x * uEchelle / max(0.1, -mv.z));
        vCouleur = couleur;
        vInfos = infos.yzw;
      }`,
    fragmentShader: `
      varying vec3 vCouleur;
      varying vec3 vInfos;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float rond = smoothstep(1.0, 0.25, length(p));
        float s = sqrt(abs(p.x)) + sqrt(abs(p.y));
        float etoile = smoothstep(1.02, 0.72, s);
        float a = mix(rond, etoile, vInfos.z) * vInfos.x;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vCouleur * a, a * (1.0 - vInfos.y));
      }`,
    transparent: true,
    depthWrite: false,
    // Couleur déjà multipliée par l'opacité : les grains qui brillent et ceux qui couvrent se
    // dessinent d'un seul coup.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const objet = new THREE.Points(geo, mat);
  objet.frustumCulled = false;
  objet.renderOrder = 5;
  const sRVB = new THREE.Color();
  return {
    objet,
    naitre(x, y, z, vx, vy, vz, duree, taille, couleur, lumiere, poids, etoile) {
      const i = suivant;
      suivant = (suivant + 1) % MAX;
      position[i * 3] = x;
      position[i * 3 + 1] = y;
      position[i * 3 + 2] = z;
      vitesse[i * 3] = vx;
      vitesse[i * 3 + 1] = vy;
      vitesse[i * 3 + 2] = vz;
      // Le nuage écrit droit à l'écran : la couleur se donne déjà en sRVB.
      sRVB.copy(couleur).convertLinearToSRGB();
      couleurs[i * 3] = sRVB.r;
      couleurs[i * 3 + 1] = sRVB.g;
      couleurs[i * 3 + 2] = sRVB.b;
      vie[i * 4] = 0;
      vie[i * 4 + 1] = duree;
      vie[i * 4 + 2] = taille;
      vie[i * 4 + 3] = poids;
      infos[i * 4 + 2] = lumiere;
      infos[i * 4 + 3] = etoile ? 1 : 0;
    },
    image(dt, hauteurEcran, fov) {
      mat.uniforms.uEchelle!.value = hauteurEcran / (2 * Math.tan((fov * Math.PI) / 360));
      for (let i = 0; i < MAX; i++) {
        const duree = vie[i * 4 + 1]!;
        if (duree <= 0) continue;
        const age = (vie[i * 4]! += dt);
        if (age >= duree) {
          vie[i * 4 + 1] = 0;
          infos[i * 4 + 1] = 0;
          position[i * 3 + 1] = -9999;
          continue;
        }
        vitesse[i * 3 + 1]! -= vie[i * 4 + 3]! * dt;
        position[i * 3]! += vitesse[i * 3]! * dt;
        position[i * 3 + 1]! += vitesse[i * 3 + 1]! * dt;
        position[i * 3 + 2]! += vitesse[i * 3 + 2]! * dt;
        const k = age / duree;
        infos[i * 4] = vie[i * 4 + 2]! * (1 - 0.5 * k);
        // Naît vite, s'efface doucement.
        infos[i * 4 + 1] = Math.min(1, k * 8) * (1 - k * k);
      }
      aPosition.needsUpdate = true;
      aCouleur.needsUpdate = true;
      aInfos.needsUpdate = true;
    },
    liberer() {
      geo.dispose();
      mat.dispose();
    },
  };
}
