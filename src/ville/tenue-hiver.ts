// L'hiver, le personnage s'habille chaudement, quelle que soit sa tenue : pantalon, manches longues,
// moufles et écharpe. Pas de nouveau modèle : là où la peau des jambes, des bras et des mains se
// voit, le shader met du tissu ; l'écharpe est attachée au cou.

import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

const PANTALON = new THREE.Color(0x35558c);
const MANCHES = new THREE.Color(0xf1e3cb);
const MOUFLES = new THREE.Color(0xd8443c);
const ECHARPE = [new THREE.Color(0xd8443c), new THREE.Color(0xfff3dc)] as const;

const vec3 = (c: THREE.Color): string => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;

/** À quelle partie du corps tient cet os : jambe, bras, main, ou rien. */
function partie(nom: string): 0 | 1 | 2 | null {
  if (/Hand|Finger|Thumb|Index|Middle|Ring|Pinky/i.test(nom)) return 2;
  if (/arm/i.test(nom)) return 1;
  if (/Thigh|Calf|Hip|Pelvis|Leg/i.test(nom)) return 0;
  return null;
}

/** Une écharpe : un boudin autour du cou, et un pan qui pend devant. Le cou est en (0, 0, 0). */
function echarpe(rx: number, rz: number, haut: number, avant: THREE.Vector3): THREE.Mesh {
  const morceaux: THREE.BufferGeometry[] = [];
  const e = haut * 0.036;
  const tour = new THREE.TorusGeometry(1, 1, 9, 40);
  const p = tour.getAttribute('position');
  for (let i = 0; i <= 9; i++)
    for (let k = 0; k <= 40; k++) {
      const [a, b] = [(k / 40) * Math.PI * 2, (i / 9) * Math.PI * 2];
      const plis = 1 + 0.12 * Math.sin(a * 5 + b * 2);
      const r = e * plis * Math.cos(b) * 0.85;
      p.setXYZ(i * 41 + k, Math.cos(a) * (rx + r), Math.sin(b) * e * 1.35 * plis, Math.sin(a) * (rz + r));
    }
  morceaux.push(tour);
  // Le pan, large, qui suit le torse.
  const pan = new THREE.BoxGeometry(haut * 0.062, haut * 0.15, e * 0.6, 2, 10, 1);
  const cote = new THREE.Vector3(0, 1, 0).cross(avant);
  pan.applyMatrix4(new THREE.Matrix4().makeBasis(cote, new THREE.Vector3(0, 1, 0), avant));
  const loin = Math.abs(avant.x) > 0.5 ? rx : rz;
  pan.translate(avant.x * (loin + e * 0.95) + cote.x * haut * 0.045, -haut * 0.075, avant.z * (loin + e * 0.95) + cote.z * haut * 0.045);
  morceaux.push(pan);
  const g = new THREE.BufferGeometry();
  const [pos, coul, idx]: [number[], number[], number[]] = [[], [], []];
  for (const [n, m] of morceaux.entries()) {
    const q = m.getAttribute('position');
    const base = pos.length / 3;
    for (let i = 0; i < q.count; i++) {
      pos.push(q.getX(i), q.getY(i), q.getZ(i));
      // Des rayures : autour du cou d'après l'angle, sur le pan d'après la hauteur.
      const rang = n ? Math.floor((-q.getY(i) / haut) * 46) : Math.floor(((i % 41) / 41) * 14);
      const c = ECHARPE[((rang % 2) + 2) % 2]!;
      coul.push(c.r, c.g, c.b);
    }
    for (const i of m.getIndex()!.array) idx.push(base + i);
    m.dispose();
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(coul, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  o.name = 'echarpe';
  return o;
}

/** À faire une fois, à l'arrivée du modèle : toutes ses copies seront habillées. */
export function habillerPourLHiver(g: GLTF): void {
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh) || o.geometry.getAttribute('aTissu')) return;
    const os = o.skeleton.bones;
    const parties = os.map((b) => partie(b.name));
    const [ji, jp] = [o.geometry.getAttribute('skinIndex'), o.geometry.getAttribute('skinWeight')];
    const tissu = new Float32Array(ji.count * 3);
    for (let i = 0; i < ji.count; i++)
      for (let k = 0; k < 4; k++) {
        const p = parties[ji.getComponent(i, k)];
        if (p !== null && p !== undefined) tissu[i * 3 + p]! += jp.getComponent(i, k);
      }
    o.geometry.setAttribute('aTissu', new THREE.BufferAttribute(tissu, 3));
    const m = o.material as THREE.MeshStandardMaterial;
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTissu;\nvarying vec3 vTissu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTissu = aTissu;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTissu;').replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        {
          vec3 c = pow(diffuseColor.rgb, vec3(1.0 / 2.2));
          float clair = dot(c, vec3(0.3, 0.55, 0.15));
          // La peau, et le tissu beige des shorts : clair, chaud, pas trop vif. Ni le rouge, ni le cuir.
          float chaud = smoothstep(0.30, 0.40, clair) * smoothstep(0.52, 0.60, c.g / max(c.r, 0.01)) * smoothstep(0.03, 0.12, c.r - c.b);
          // Les ombres peintes restent : le tissu garde le relief du modèle.
          float relief = clamp(clair / 0.68, 0.45, 1.12);
          relief *= relief;
          diffuseColor.rgb = mix(diffuseColor.rgb, ${vec3(PANTALON)} * relief, chaud * smoothstep(0.2, 0.45, vTissu.x));
          diffuseColor.rgb = mix(diffuseColor.rgb, ${vec3(MANCHES)} * relief, chaud * smoothstep(0.35, 0.6, vTissu.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, ${vec3(MOUFLES)} * relief, smoothstep(0.4, 0.55, vTissu.z));
        }`,
      );
    };
    m.customProgramCacheKey = () => 'tenue-hiver';

    // L'écharpe : au creux du cou, à la mesure du corps à cet endroit.
    const cou = os.find((b) => /^NeckTwist01$|Neck$/.test(b.name));
    if (!cou) return;
    const boite = new THREE.Box3().setFromObject(o);
    const haut = boite.max.y - boite.min.y;
    const c = cou.getWorldPosition(new THREE.Vector3());
    const v = new THREE.Vector3();
    let [xMin, xMax, zMin, zMax] = [Infinity, -Infinity, Infinity, -Infinity];
    const place = o.geometry.getAttribute('position');
    const duTorse = new Set(os.flatMap((b, i) => (/Neck|Spine|Clavicle/.test(b.name) ? [i] : [])));
    for (let i = 0; i < place.count; i++) {
      if (!duTorse.has(ji.getX(i))) continue;
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      // Près de l'axe du corps : le cou, pas les épaules.
      if (Math.abs(v.y - c.y) > haut * 0.018 || Math.hypot(v.x - c.x, v.z - c.z) > haut * 0.085) continue;
      xMin = Math.min(xMin, v.x);
      xMax = Math.max(xMax, v.x);
      zMin = Math.min(zMin, v.z);
      zMax = Math.max(zMax, v.z);
    }
    if (xMax < xMin) return;
    const e = echarpe(Math.max(haut * 0.05, (xMax - xMin) / 2), Math.max(haut * 0.05, (zMax - zMin) / 2), haut, new THREE.Vector3(1, 0, 0));
    e.position.set((xMin + xMax) / 2, c.y, (zMin + zMax) / 2);
    e.updateMatrixWorld(true);
    // Attachée à l'os du cou, sans bouger de là.
    cou.attach(e);
  });
}
