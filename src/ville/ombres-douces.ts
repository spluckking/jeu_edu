// Une ombre douce au pied de ce qui est posé par terre (maisons, arbres, bancs, habitants) : sans
// elle, les objets ont l'air de flotter, surtout sur la neige. Un seul dessin pour toute la ville.

import * as THREE from 'three';

export function creerOmbresDouces(pieds: ReadonlyArray<{ x: number; z: number; r: number }>, hiver: boolean): THREE.InstancedMesh {
  const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({
    color: hiver ? 0x5b6f9c : 0x24381c,
    transparent: true,
    depthWrite: false,
    // Juste au-dessus du sol et des chemins, sans scintiller.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRond;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRond = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRond;')
      .replace('#include <map_fragment>', `float bord = 1.0 - smoothstep(0.35, 1.0, length(vRond));\ndiffuseColor.a *= bord * bord * ${hiver ? '0.42' : '0.36'};`);
  };
  m.customProgramCacheKey = () => `ombres-douces-${hiver}`;
  const o = new THREE.InstancedMesh(g, m, pieds.length);
  const place = new THREE.Matrix4();
  pieds.forEach((p, i) => o.setMatrixAt(i, place.makeScale(p.r * 1.55, 1, p.r * 1.55).setPosition(p.x, 0.035, p.z)));
  o.name = 'ombres-douces';
  o.renderOrder = 1;
  return o;
}
