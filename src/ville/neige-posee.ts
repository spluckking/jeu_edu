// L'hiver, la neige se pose sur le décor : toits, feuillages, rebords, stands. Pas de modèle
// d'hiver à faire : le shader blanchit ce qui regarde vers le ciel, avec un bord irrégulier.

import * as THREE from 'three';

export interface Couche {
  /** À partir de quelle pente la neige tient (1 : seulement à plat ; -1 : partout). */
  seuil: number;
  /** 0 à 1 : l'épaisseur du blanc. */
  force: number;
  /** Les feuillages colorés (cerisier en fleur) perdent leur couleur sous le givre : 0 à 1. */
  givre?: number;
}

const COUCHE: Couche = { seuil: 0.42, force: 0.96 };
/** Les modèles à part : les arbres en portent plus, les étals et l'eau moins. */
const COUCHES: Record<string, Couche> = {
  'arbre-sapin': { seuil: 0.3, force: 0.97 },
  'arbre-chene': { seuil: 0.22, force: 0.97, givre: 0.25 },
  'arbre-cerisier': { seuil: 0.0, force: 0.97, givre: 0.85 },
  pommier: { seuil: 0.2, force: 0.97, givre: 0.25 },
  'jeune-arbre': { seuil: 0.35, force: 0.9 },
  buisson: { seuil: 0.5, force: 0.9, givre: 0.15 },
  pont: { seuil: 0.86, force: 0.8 },
  ponton: { seuil: 0.86, force: 0.7 },
  parcelle: { seuil: 0.8, force: 0.75 },
  'sapin-noel': { seuil: 0.55, force: 0.85 },
};
/** Pas de neige dessus : les gens et les animaux, l'intérieur de la maison, ce qui se cueille, les
 *  manèges en marche. */
const SANS = /^(enfant|forain|epiciere|postiere|boulanger$|pepinieriste|maman|ourson|interieur|pomme$|mures|cadeaux|bonhomme|canard|chat$|ecureuil|lapin|rouge-gorge|pousse|carottes|tomates|auto-tamponneuse|barriere-autos|trampoline-jeu|glaces-jeu|chaises-jeu|tortue)/;

/** Pose la neige sur les matériaux de ce modèle (une fois par fichier : les copies les partagent). */
export function enneigerLeModele(id: string, racine: THREE.Object3D): void {
  if (SANS.test(id)) return;
  const couche = COUCHES[id] ?? COUCHE;
  racine.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m instanceof THREE.MeshStandardMaterial) enneiger(m, couche);
  });
}

export function enneiger(m: THREE.MeshStandardMaterial, c: Couche): void {
  if (m.userData.enneige) return;
  m.userData.enneige = true;
  const avant = m.onBeforeCompile.bind(m);
  const cleAvant = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => {
    avant(s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNeigeP;\nvarying vec3 vNeigeN;').replace(
      '#include <worldpos_vertex>',
      /* glsl */ `#include <worldpos_vertex>
      {
        vec4 pn = vec4(transformed, 1.0);
        vec3 nn = objectNormal;
        #ifdef USE_INSTANCING
          pn = instanceMatrix * pn;
          nn = mat3(instanceMatrix) * nn;
        #endif
        // Le motif reste collé à ce qui bouge ou tourne : l'objet à sa taille, mais sans sa rotation.
        #ifdef USE_INSTANCING
          vNeigeP = (modelMatrix * pn).xyz;
        #else
          vNeigeP = pn.xyz * length(modelMatrix[0].xyz);
        #endif
        vNeigeN = mat3(modelMatrix) * nn;
      }`,
    );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vNeigeP;
        varying vec3 vNeigeN;
        float hNeige(vec3 p) {
          uvec3 q = uvec3(ivec3(floor(p + 0.5))) * uvec3(1597334673u, 3812015801u, 2798796415u);
          uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
          n ^= n >> 15u;
          return float(n) * (1.0 / 4294967295.0);
        }
        float bNeige(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hNeige(i), hNeige(i + vec3(1,0,0)), f.x), mix(hNeige(i + vec3(0,1,0)), hNeige(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hNeige(i + vec3(0,0,1)), hNeige(i + vec3(1,0,1)), f.x), mix(hNeige(i + vec3(0,1,1)), hNeige(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        float couche = 0.0;
        {
          float versLeCiel = normalize(vNeigeN).y;
          float g = bNeige(vNeigeP * 2.3);
          couche = smoothstep(${(c.seuil - 0.1).toFixed(3)}, ${(c.seuil + 0.1).toFixed(3)}, versLeCiel + (g - 0.5) * 0.45) * ${c.force.toFixed(3)};
          ${
            c.givre
              ? `// Le feuillage (vert ou rose) seulement : l'écorce, brune, garde sa couleur.
          float gris = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          float feuille = smoothstep(0.0, 0.08, max(diffuseColor.g - diffuseColor.r, diffuseColor.b - diffuseColor.g));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(gris), vec3(0.80, 0.87, 0.93), 0.55), ${c.givre.toFixed(3)} * feuille);
          // Sur le tronc, la neige ne tient qu'à plat.
          couche *= max(feuille, smoothstep(0.55, 0.75, versLeCiel));`
              : ''
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.94, 1.0), couche);
        }`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, couche);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - couche;');
  };
  m.customProgramCacheKey = () => `${cleAvant()}|neige-${c.seuil}-${c.force}-${c.givre ?? 0}`;
}
