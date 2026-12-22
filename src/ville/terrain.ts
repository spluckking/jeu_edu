// Le sol de la ville : herbe ou neige, chemins de terre, plage et berges, terre battue de la fête.
// Un seul grand plan. Où passent les chemins est peint une fois dans une petite image (le
// « masque »), et le shader mélange les matières avec un bord irrégulier : pas de bout carré, pas
// de bord droit, pas de rubans posés l'un sur l'autre.

import * as THREE from 'three';
import { BRUIT_GLSL } from './gazon.ts';
import { BORDS, ETANG, FETE, LARGEUR_CHEMIN, LARGEUR_RIVIERE, LIEUX, lignes, type Point } from './monde.ts';

/** Ce que le masque couvre, en mètres (un peu plus que le monde), et sa taille en pixels. */
const MARGE = 12;
const ZONE = { x: BORDS.xMin - MARGE, z: BORDS.zMin - MARGE, l: BORDS.xMax - BORDS.xMin + 2 * MARGE, h: BORDS.zMax - BORDS.zMin + 2 * MARGE };
const PIXELS = 1536;
/** Les bords s'estompent sur cette largeur (mètres) ; le shader coupe au milieu, avec du grain. */
const FONDU = 1.6;
const COUCHES = 8;

/** Rouge : les chemins ; vert : le sable ; bleu : la terre battue de la fête. */
function peindreLeMasque(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = PIXELS;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#000';
  g.fillRect(0, 0, PIXELS, PIXELS);
  g.setTransform(PIXELS / ZONE.l, 0, 0, PIXELS / ZONE.h, (-ZONE.x * PIXELS) / ZONE.l, (-ZONE.z * PIXELS) / ZONE.h);
  // Plusieurs passes, de la plus large à la plus étroite, qui s'ajoutent : un dégradé doux au bord.
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  const part = Math.ceil(255 / COUCHES);
  const bord = (i: number): number => FONDU * (0.5 - (i + 0.5) / COUCHES);
  const trait = (l: readonly Point[], largeur: number, couleur: string): void => {
    for (let i = 0; i < COUCHES; i++) {
      g.strokeStyle = couleur;
      g.lineWidth = largeur + 2 * bord(i);
      g.beginPath();
      l.forEach((p, k) => (k ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)));
      g.stroke();
    }
  };
  const ovale = (x: number, z: number, rx: number, rz: number, couleur: string): void => {
    for (let i = 0; i < COUCHES; i++) {
      g.fillStyle = couleur;
      g.beginPath();
      g.ellipse(x, z, rx + bord(i), rz + bord(i), 0, 0, Math.PI * 2);
      g.fill();
    }
  };
  for (const l of lignes.chemins) trait(l, LARGEUR_CHEMIN, `rgb(${part},0,0)`);
  trait(lignes.riviere, LARGEUR_RIVIERE + 2.6, `rgb(0,${part},0)`);
  ovale(ETANG.x + 2.5, ETANG.z + 2, ETANG.rx + 5, ETANG.rz + 4, `rgb(0,${part},0)`);
  ovale(LIEUX.fete.x, LIEUX.fete.z, FETE.rx, FETE.rz, `rgb(0,0,${part})`);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

export function creerTerrain(taille: number, hiver: boolean): THREE.Mesh {
  const masque = peindreLeMasque();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  if (hiver) mat.defines = { HIVER: '' };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMasque = { value: masque };
    shader.uniforms.uZone = { value: new THREE.Vector4(ZONE.x, ZONE.z, ZONE.l, ZONE.h) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSol;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSol = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vSol;
uniform sampler2D uMasque;
uniform vec4 uZone;
${BRUIT_GLSL}
// La hauteur (fictive) du sol : de douces bosses, pour que la lumière glisse dessus.
float bosses(vec2 p) { return bruit(p * 0.42) * 0.75 + bruit(p * 1.15 + 5.0) * 0.25; }
`,
      )
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        /* glsl */ `
        vec3 q = texture2D(uMasque, (vSol - uZone.xy) / uZone.zw).rgb;
        float g1 = bruit(vSol * 1.3);
        float g2 = bruit(vSol * 4.1 + 9.0);
        float grain = g1 * 0.65 + g2 * 0.35 - 0.5;
        float chemin = smoothstep(0.36, 0.6, q.r + grain * 0.42);
        float sable = smoothstep(0.36, 0.6, q.g + grain * 0.3);
        float battue = smoothstep(0.36, 0.6, q.b + grain * 0.5);
        float terre = max(chemin, battue);
        vec3 couleur = vertDuSol(vSol);
        // La terre : un brun clair, plus clair au milieu du passage, avec de petits cailloux.
        float usure = bruit(vSol * 0.55 + 3.0);
        vec3 cTerre = mix(vec3(0.76, 0.63, 0.44), vec3(0.89, 0.79, 0.61), clamp(usure * 0.7 + q.r * 0.35 + (g2 - 0.5) * 0.3, 0.0, 1.0));
        vec2 k = floor(vSol * 3.6);
        vec2 kc = fract(vSol * 3.6) - 0.5 - (vec2(hachage(k), hachage(k + 7.0)) - 0.5) * 0.6;
        float caillou = step(0.86, hachage(k + 31.0)) * smoothstep(0.17, 0.11, length(kc * vec2(1.0, 1.35)));
        cTerre = mix(cTerre, vec3(0.93, 0.88, 0.78), caillou * 0.75);
        vec3 cSable = mix(vec3(0.90, 0.80, 0.58), vec3(0.97, 0.90, 0.72), g1 * 0.6 + g2 * 0.4);
        #ifdef HIVER
          // La neige tassée du chemin laisse voir la terre par plaques ; elle fait un petit talus au bord.
          float plaques = smoothstep(0.30, 0.72, usure * 0.55 + g1 * 0.3 + g2 * 0.15);
          vec3 cTassee = vec3(0.86, 0.88, 0.93);
          cTerre = mix(cTassee, cTerre * vec3(0.94, 0.93, 0.95), 0.30 + 0.45 * plaques);
          cSable = mix(vec3(0.90, 0.92, 0.95), cSable, 0.35 + 0.4 * plaques);
        #endif
        cTerre = pow(cTerre, vec3(2.2));
        cSable = pow(cSable, vec3(2.2));
        // Un liseré d'ombre là où l'herbe (ou la neige) surplombe le chemin.
        float lisere = smoothstep(0.10, 0.42, max(q.r, q.b) + grain * 0.42) * (1.0 - terre);
        couleur *= 1.0 - 0.16 * lisere;
        couleur = mix(couleur, cSable, sable);
        couleur = mix(couleur, cTerre, terre);
        vec4 diffuseColor = vec4( diffuse * couleur, opacity );
        #ifdef HIVER
          // Des cristaux qui brillent, ici et là, selon l'endroit d'où on regarde.
          float poudre = (1.0 - terre) * (1.0 - sable);
          vec2 e = floor(vSol * 13.0);
          float cristal = step(0.985, hachage(e)) * smoothstep(0.42, 0.1, length(fract(vSol * 13.0) - 0.5));
          float clin = pow(0.5 + 0.5 * sin(hachage(e + 53.0) * 60.0 + (cameraPosition.x + cameraPosition.z) * 1.7), 6.0);
          float eclat = cristal * clin * poudre;
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          #ifdef HIVER
            float relief = mix(0.34, 0.12, max(terre, sable));
          #else
            float relief = 0.16;
          #endif
          float h0 = bosses(vSol);
          vec3 nMonde = normalize(vec3((h0 - bosses(vSol + vec2(0.35, 0.0))) * relief / 0.35, 1.0, (h0 - bosses(vSol + vec2(0.0, 0.35))) * relief / 0.35));
          normal = normalize((viewMatrix * vec4(nMonde, 0.0)).xyz);
        }`,
      );
    if (hiver) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * eclat * 1.6;');
  };
  mat.customProgramCacheKey = () => `ville-terrain-${hiver}`;
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(taille, taille).rotateX(-Math.PI / 2), mat);
  sol.receiveShadow = true;
  return sol;
}
