// Les lampes de la ville, le soir : un halo autour de chaque ampoule, un rond de lumière au sol, et
// deux vraies lumières qui vont se placer aux lampes les plus proches de l'enfant (deux seulement :
// chaque lumière coûte à toute la scène).

import * as THREE from 'three';

export interface Lampe {
  x: number;
  y: number;
  z: number;
  /** Le rayon du rond de lumière au sol (0 : pas de rond, par exemple une fenêtre). */
  sol: number;
}

function halo(dur: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  d.addColorStop(0, `rgba(255,255,255,${dur})`);
  d.addColorStop(0.25, `rgba(255,255,255,${dur * 0.45})`);
  d.addColorStop(0.6, `rgba(255,255,255,${dur * 0.12})`);
  d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export interface Lampes {
  racine: THREE.Group;
  ajouter(...l: Lampe[]): void;
  /** force : 0 éteintes, 1 allumées. */
  regler(force: number): void;
  suivre(x: number, z: number, dt: number): void;
}

export function creerLampes(vraies: boolean): Lampes {
  const racine = new THREE.Group();
  const matHalo = new THREE.SpriteMaterial({ map: halo(0.9), color: 0xffc870, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  const matSol = new THREE.MeshBasicMaterial({ map: halo(0.55), color: 0xffb45e, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const rond = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const liste: Lampe[] = [];
  // À part des halos : une lumière cachée puis montrée ferait refaire tous les shaders de la ville
  // (une longue saccade). Celles-ci restent là, à zéro le jour.
  const halos = new THREE.Group();
  racine.add(halos);
  const lumieres = vraies ? [0, 1].map(() => new THREE.PointLight(0xffb866, 0, 11, 1.6)) : [];
  for (const l of lumieres) racine.add(l);
  let force = 0;
  return {
    racine,
    ajouter(...lampes) {
      for (const l of lampes) {
        liste.push(l);
        const s = new THREE.Sprite(matHalo);
        s.position.set(l.x, l.y, l.z);
        s.scale.setScalar(l.sol ? 2.6 : 1.7);
        halos.add(s);
        if (!l.sol) continue;
        const o = new THREE.Mesh(rond, matSol);
        o.position.set(l.x, 0.05, l.z);
        o.scale.setScalar(l.sol);
        halos.add(o);
      }
    },
    regler(f) {
      force = f;
      halos.visible = f > 0.01;
      matHalo.opacity = f;
      matSol.opacity = f * 0.55;
      if (!f) for (const l of lumieres) l.intensity = 0;
    },
    suivre(x, z, dt) {
      if (!force || !lumieres.length) return;
      const proches = liste.filter((l) => l.sol).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      const k = 1 - Math.exp(-dt * 4);
      for (const o of lumieres) {
        // Une lumière s'éteint avant de changer de lampe, puis se rallume : pas de saut visible.
        const voulue = proches.find((l) => l === o.userData.lampe && proches.indexOf(l) < 2) ?? proches.find((l, r) => r < 2 && !lumieres.some((u) => u !== o && u.userData.lampe === l));
        if (!voulue) continue;
        if (o.userData.lampe !== voulue) {
          o.intensity *= 1 - k;
          if (o.intensity > 0.4) continue;
          o.userData.lampe = voulue;
          o.position.set(voulue.x, Math.max(1.6, voulue.y - 0.2), voulue.z + 0.35);
        }
        o.intensity += (16 * force - o.intensity) * k;
      }
    },
  };
}
