// L'eau de la rivière et de l'étang : plus claire au bord, plus profonde au milieu, un filet
// d'écume le long des berges, des reflets qui glissent (dans le sens du courant pour la rivière).
// L'hiver, une fine glace s'accroche aux bords. Tout est calculé dans le shader.

import * as THREE from 'three';
import { BRUIT_GLSL } from './gazon.ts';
import { ETANG, LARGEUR_RIVIERE } from './monde.ts';

/** genre : comment lire la distance au bord dans les coordonnées de texture du maillage. */
export function materiauEau(temps: { value: number }, genre: 'riviere' | 'etang' | 'bassin', hiver: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0, transparent: true });
  m.defines = { [`EAU_${genre.toUpperCase()}`]: '', ...(hiver && genre !== 'bassin' ? { HIVER: '' } : {}), USE_UV: '' };
  m.onBeforeCompile = (s) => {
    s.uniforms.uTemps = temps;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vEau;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvEau = (modelMatrix * vec4(transformed, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTemps;\nvarying vec2 vEau;\n${BRUIT_GLSL}`)
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        /* glsl */ `
        #ifdef EAU_RIVIERE
          float bord = min(vUv.x, 1.0 - vUv.x) * ${LARGEUR_RIVIERE.toFixed(1)};
          // Le courant descend la rivière.
          vec2 e1 = vec2(vUv.x * 7.0, vUv.y * 5.0 - uTemps * 0.55);
          vec2 e2 = vec2(vUv.x * 11.0 + 4.0, vUv.y * 8.0 - uTemps * 0.95);
        #elif defined(EAU_ETANG)
          float bord = (1.0 - length(vUv - 0.5) * 2.0) * ${Math.min(ETANG.rx, ETANG.rz).toFixed(1)};
          vec2 e1 = vEau * 0.85 + vec2(uTemps * 0.10, uTemps * 0.07);
          vec2 e2 = vEau * 1.45 - vec2(uTemps * 0.12, -uTemps * 0.09);
        #else
          float bord = 1.2;
          vec2 e1 = vEau * 2.6 + vec2(uTemps * 0.5, uTemps * 0.3);
          vec2 e2 = vEau * 3.7 - vec2(uTemps * 0.4, -uTemps * 0.6);
        #endif
        float n1 = bruit(e1);
        float n2 = bruit(e2);
        float n3 = bruit(vEau * 1.7 + 20.0);
        float fond = smoothstep(0.0, 3.4, bord + (n1 - 0.5) * 0.9);
        vec3 couleur = mix(vec3(0.60, 0.87, 0.89), vec3(0.26, 0.62, 0.80), fond);
        // Les reflets : de fines lignes claires là où deux ondes se croisent.
        float ride = smoothstep(0.055, 0.0, abs(n1 - n2)) * smoothstep(0.25, 0.7, n1 + n2 * 0.4);
        couleur = mix(couleur, vec3(0.93, 0.99, 1.0), ride * 0.55);
        #ifndef EAU_BASSIN
          // L'écume : un filet au ras de la berge, et un second qui va et vient.
          float vague = 0.55 + 0.22 * sin(uTemps * 0.9 + n3 * 9.0);
          float ecume = smoothstep(0.24, 0.10, bord + (n2 - 0.5) * 0.22) + smoothstep(0.09, 0.02, abs(bord - vague + (n2 - 0.5) * 0.3)) * 0.6;
          couleur = mix(couleur, vec3(0.97, 1.0, 1.0), clamp(ecume, 0.0, 1.0) * 0.85);
        #endif
        float alpha = 0.94;
        float glace = 0.0;
        #if defined(HIVER) && !defined(EAU_BASSIN)
          // La glace : large par endroits, absente à d'autres ; l'eau reste libre au milieu.
          float large = 0.5 + 1.5 * bruit(vEau * 0.16 + 2.0);
          glace = smoothstep(0.10, -0.06, bord - large + (n3 - 0.5) * 0.9 + (bruit(vEau * 4.0) - 0.5) * 0.25);
          float fissure = smoothstep(0.03, 0.0, abs(bruit(vEau * 0.9 + 40.0) - 0.5));
          vec3 cGlace = mix(vec3(0.80, 0.90, 0.96), vec3(0.95, 0.98, 1.0), n3) + fissure * 0.1;
          couleur = mix(couleur, cGlace, glace * 0.94);
        #endif
        vec4 diffuseColor = vec4( diffuse * pow(couleur, vec3(2.2)), alpha );`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.55, glace);')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          float pente = 0.22 * (1.0 - glace);
          vec3 nMonde = normalize(vec3((n1 - 0.5) * pente, 1.0, (n2 - 0.5) * pente));
          normal = normalize((viewMatrix * vec4(nMonde, 0.0)).xyz);
        }`,
      );
  };
  m.customProgramCacheKey = () => `ville-eau-${genre}-${hiver}`;
  return m;
}
