// Les autos tamponneuses en 3D : la piste brillante, ses barrières, l'auto de l'enfant et celles de
// trois habitants. Les règles sont dans regles.ts.

import * as THREE from 'three';
import { bruitage } from '../son/bruitages.ts';
import { modele } from '../ville/modeles.ts';
import { PisteAutos } from './regles.ts';
import { duModele, enSerie, formeEtoile, lueur, matiereEtoile, ombrer, perso, repeindre, toutCadrer, type Manege3D, type Scene3D } from './scene-manege.ts';

const COULEURS = [0xff4f5e, 0x3fb4f5, 0xffc02e, 0x62c944];
const CONDUCTEURS = ['epiciere', 'boulanger', 'postiere'];

/** Le sol de la piste : des plaques, des lignes, une grande étoile. */
function solDeLaPiste(l: number, p: number): THREE.Texture {
  const k = 48;
  const c = document.createElement('canvas');
  c.width = l * k;
  c.height = p * k;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a5590';
  g.fillRect(0, 0, c.width, c.height);
  for (let x = 0; x < l; x++)
    for (let y = 0; y < p; y++) {
      g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.055)' : 'rgba(10,8,40,0.08)';
      g.fillRect(x * k, y * k, k, k);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(x * k + 5, y * k + 5, 3, 3);
      g.fillRect(x * k + k - 8, y * k + k - 8, 3, 3);
    }
  g.strokeStyle = 'rgba(255, 226, 150, 0.85)';
  g.lineWidth = 7;
  g.beginPath();
  g.roundRect(k * 0.9, k * 0.9, c.width - k * 1.8, c.height - k * 1.8, k * 1.4);
  g.stroke();
  g.fillStyle = 'rgba(255, 214, 110, 0.3)';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = k * (i % 2 ? 1.25 : 2.5);
    g.lineTo(c.width / 2 + Math.cos(a) * r, c.height / 2 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export async function autos3D(s: Scene3D, message: (t: string) => void, compte: () => void): Promise<Manege3D> {
  const { scene, camera } = s;
  // La piste suit la forme de l'écran : debout ou couché, elle le remplit.
  const debout = innerHeight > innerWidth;
  const [L, P] = debout ? [12, 14] : [16, 12];
  const jeu = new PisteAutos(L, P, Math.random);

  const sol = new THREE.Mesh(new THREE.PlaneGeometry(L, P).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: solDeLaPiste(L, P), roughness: 0.38, metalness: 0.15 }));
  sol.position.y = 0.05;
  sol.receiveShadow = true;
  scene.add(sol);

  const bord = await modele('barriere-autos');
  if (bord) {
    const module = bord.scene.getObjectByName('module');
    const poteau = bord.scene.getObjectByName('poteau');
    const places: THREE.Matrix4[] = [];
    const teintes: number[] = [];
    const coin: THREE.Matrix4[] = [];
    // L'avant des modules est vers +x ; ils regardent la piste.
    const cote = (n: number, x: number, z: number, dx: number, dz: number, cap: number): void => {
      for (let i = 0; i < n; i++) {
        const d = (i + 0.5) * 2 - n;
        places.push(new THREE.Matrix4().makeRotationY(cap).setPosition(x + dx * d, 0, z + dz * d));
        teintes.push(i % 2 ? 0xffffff : 0xf0584e);
      }
    };
    const e = 0.2;
    cote(L / 2, 0, -P / 2 - e, 1, 0, -Math.PI / 2);
    cote(L / 2, 0, P / 2 + e, 1, 0, Math.PI / 2);
    const cotes = Math.floor(P / 2);
    cote(cotes, -L / 2 - e, 0, 0, 1, 0);
    cote(cotes, L / 2 + e, 0, 0, 1, Math.PI);
    for (const x of [-1, 1]) for (const z of [-1, 1]) coin.push(new THREE.Matrix4().makeTranslation(x * (L / 2 + 0.25), 0, z * (P / 2 + 0.25)));
    coin.push(new THREE.Matrix4().makeTranslation(-L / 6, 0, -P / 2 - 0.35), new THREE.Matrix4().makeTranslation(L / 6, 0, -P / 2 - 0.35));
    if (module) scene.add(enSerie(module, places, 'toile', teintes));
    if (poteau) scene.add(enSerie(poteau, coin));
  }

  const corps = await Promise.all(
    jeu.autos.map(async (_, i) => {
      const o = new THREE.Group();
      const penche = new THREE.Group();
      o.add(penche);
      const g = await modele('auto-tamponneuse');
      if (g) {
        g.scene.rotation.y = -Math.PI / 2;
        repeindre(g.scene, 'laque', COULEURS[i]!);
        ombrer(g.scene);
        penche.add(duModele(g.scene));
      }
      const qui = await perso(i === 0 ? s.plateau.heros() : modele(CONDUCTEURS[i - 1]!), i === 0 ? 1.75 : 1.85, ['conduire', 'joie']);
      if (qui) {
        qui.gestes.boucle('conduire', 0);
        qui.gestes.avancer(i * 0.6);
        // Assis au fond du siège.
        qui.o.position.set(0, 0.9 - qui.bassin(), -0.38);
        penche.add(duModele(qui.o));
      }
      scene.add(o);
      return { o, penche, qui };
    }),
  );

  const etoile = new THREE.Mesh(formeEtoile(0.62), matiereEtoile());
  etoile.castShadow = true;
  const halo = lueur(0xffd65a, 3.2);
  scene.add(etoile, halo);
  // Là où le doigt a touché : un anneau qui se referme.
  const but = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  but.position.y = 0.09;
  scene.add(but);

  let etoiles = 0;
  const plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
  const v = new THREE.Vector3();
  const base = new THREE.Vector3();
  const coins = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [0, 1.6].map((y) => new THREE.Vector3(x * (L / 2 + 0.7), y, z * (P / 2 + 0.7)))));
  const cadrer = (): void => {
    toutCadrer(camera, coins, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, debout ? 1.35 : 0.95, 1), s.marges());
    base.copy(camera.position);
  };
  let tremble = 0;
  return {
    cadrer,
    doigt(appui, rayon) {
      if (!appui || !rayon.ray.intersectPlane(plan, v)) return;
      jeu.viser(v.x, v.z);
      but.position.x = Math.max(-L / 2, Math.min(L / 2, v.x));
      but.position.z = Math.max(-P / 2, Math.min(P / 2, v.z));
      (but.material as THREE.MeshBasicMaterial).opacity = 0.9;
    },
    animer(dt, t) {
      for (const e of jeu.maj(dt)) {
        if (e.quoi === 'choc') {
          bruitage.son('tamponneuse', 0.8);
          s.eclats.jaillir(v.set(e.x, 0.8, e.z), [0xfff2b0, 0xffffff, 0xffd447], 10, 3.6);
          tremble = 1;
        } else {
          etoiles++;
          bruitage.son('etoile');
          s.eclats.jaillir(v.set(e.x, 1.3, e.z), [0xffd447, 0xffb02e, 0xfff2b0], 18, 4.4, 0.3);
          corps[0]!.qui?.gestes.unefois('joie', 1.1);
          compte();
          message(etoiles % 10 === 0 ? `Bravo, ${etoiles} étoiles !` : `Étoiles : ${etoiles}`);
        }
      }
      jeu.autos.forEach((a, i) => {
        const c = corps[i]!;
        c.o.position.set(a.x, 0.05, a.z);
        c.o.rotation.y = a.cap;
        // Elle se penche dans les virages et quand elle freine, et tangue après un choc.
        const avant = a.vx * Math.sin(a.cap) + a.vz * Math.cos(a.cap);
        const cote = a.vx * Math.cos(a.cap) - a.vz * Math.sin(a.cap);
        c.penche.rotation.set(-avant * 0.008 + Math.sin(a.secousse * 16) * a.secousse * 0.1, 0, cote * 0.022 + Math.cos(a.secousse * 13) * a.secousse * 0.08);
        c.penche.position.y = Math.abs(Math.sin(t * 17 + i)) * Math.min(1, Math.abs(avant) / 4) * 0.02;
        c.qui?.gestes.avancer(dt);
      });
      etoile.position.set(jeu.etoile.x, 1.25 + Math.sin(t * 2.6) * 0.14, jeu.etoile.z);
      etoile.rotation.y = t * 1.8;
      halo.position.copy(etoile.position);
      const m = but.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, m.opacity - dt * 1.1);
      but.scale.setScalar(0.8 + m.opacity * 0.7);
      // La caméra accompagne un peu l'auto de l'enfant.
      tremble = Math.max(0, tremble - dt * 4);
      const moi = jeu.autos[0]!;
      camera.position.set(base.x + moi.x * 0.07 + Math.sin(t * 70) * tremble * 0.05, base.y, base.z + moi.z * 0.05);
    },
  };
}
