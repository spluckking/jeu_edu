// De petites particules calculées par la carte graphique (aucun calcul par image côté programme) :
// l'eau qui jaillit de la fontaine, la fumée des cheminées.

import * as THREE from 'three';

interface Reglage {
  nombre: number;
  /** Diamètre d'une particule, en mètres (vu par la caméra de la ville). */
  taille: number;
  couleur: number;
  opacite: number;
  /** Place la particule. À sa disposition : aGrain (4 nombres de 0 à 1, propres à chacune), uTemps.
   *  À remplir : transformed, vVoile (0 : invisible, 1 : pleine), grosseur (1 : normale). */
  mouvement: string;
}

/** Three.js calcule la taille des points sans tenir compte du champ de la caméra : à 34°, il faut les
 *  grossir d'autant (1 / tan(17°)). */
export const ECHELLE_POINTS = 1 / Math.tan((34 * Math.PI) / 360);

let disque: THREE.CanvasTexture | null = null;
function doux(): THREE.CanvasTexture {
  if (disque) return disque;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const d = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  d.addColorStop(0, 'rgba(255,255,255,1)');
  d.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 32, 32);
  disque = new THREE.CanvasTexture(c);
  return disque;
}

function particules(r: Reglage, temps: { value: number }, rayon: number): THREE.Points {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(r.nombre * 3), 3));
  // Une suite bien répartie plutôt qu'un tirage : pas de paquets.
  const grains = Float32Array.from({ length: r.nombre * 4 }, (_, i) => (((i >> 2) + 1) * [0.618034, 0.754878, 0.56984, 0.819173][i & 3]!) % 1);
  g.setAttribute('aGrain', new THREE.BufferAttribute(grains, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, rayon / 2, 0), rayon);
  const m = new THREE.PointsMaterial({ map: doux(), color: r.couleur, size: r.taille * ECHELLE_POINTS, transparent: true, opacity: r.opacite, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTemps = temps;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aGrain;\nuniform float uTemps;\nvarying float vVoile;')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(0.0);\nfloat grosseur = 1.0;\n${r.mouvement}`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * grosseur;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vVoile;')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a *= vVoile;\n#include <alphatest_fragment>');
  };
  m.customProgramCacheKey = () => `particules-${r.mouvement.length}-${r.nombre}`;
  return new THREE.Points(g, m);
}

/** L'eau d'une fontaine de ce diamètre : un bouillon au sommet, puis des filets qui tombent de la
 *  vasque dans le bassin. */
export function eauQuiJaillit(diametre: number, temps: { value: number }, nombre = 260): THREE.Points {
  const d = diametre.toFixed(2);
  return particules(
    {
      nombre,
      taille: 0.13,
      couleur: 0xeaf9ff,
      opacite: 0.8,
      mouvement: /* glsl */ `
        float vie = fract(uTemps * (0.75 + aGrain.w * 0.15) + aGrain.y);
        if (aGrain.x < 0.22) {
          // Le bouillon : l'eau monte et retombe dans la vasque.
          float a = aGrain.z * 6.2832;
          float r = vie * 0.09 * ${d};
          transformed = vec3(cos(a) * r, ${d} * (0.60 + 0.62 * vie - 0.62 * vie * vie), sin(a) * r);
          vVoile = smoothstep(0.0, 0.1, vie) * smoothstep(1.0, 0.8, vie);
        } else {
          // Douze filets, qui s'écartent un peu en tombant.
          float a = (floor(aGrain.z * 12.0) + 0.5 + (aGrain.w - 0.5) * 0.18) * 0.5236;
          float r = ${d} * (0.165 + 0.115 * vie);
          transformed = vec3(cos(a) * r, ${d} * (0.645 + 0.02 * vie - 0.495 * vie * vie), sin(a) * r);
          vVoile = smoothstep(0.0, 0.06, vie) * smoothstep(1.0, 0.92, vie);
          grosseur = 0.8 + vie * 0.6;
        }`,
    },
    temps,
    diametre,
  );
}

/** La fumée d'une cheminée : quelques bouffées qui montent, grossissent et s'effacent. */
export function fumee(temps: { value: number }): THREE.Points {
  return particules(
    {
      nombre: 14,
      taille: 0.42,
      couleur: 0xf4f6fa,
      opacite: 0.55,
      mouvement: /* glsl */ `
        float vie = fract(uTemps * 0.16 + aGrain.x);
        float vent = vie * vie * 1.5;
        transformed = vec3(vent + sin(uTemps * 0.7 + aGrain.y * 6.3) * 0.16 * vie, vie * 2.9, (aGrain.z - 0.5) * 0.5 * vie);
        grosseur = 0.5 + vie * 1.9;
        vVoile = smoothstep(0.0, 0.12, vie) * (1.0 - vie);`,
    },
    temps,
    4,
  );
}
