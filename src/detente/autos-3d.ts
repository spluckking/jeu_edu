// Les autos tamponneuses en 3D : la piste brillante, ses barrières, l'auto de l'enfant et celles de
// trois habitants, les étoiles en figure, les plaques à flèches. Les règles sont dans regles-autos.ts.

import * as THREE from 'three';
import T from '../../content/ville/maneges.json';
import { bruitage } from '../son/bruitages.ts';
import { modele } from '../ville/modeles.ts';
import { PisteAutos } from './regles-autos.ts';
import { duModele, enSerie, formeEtoile, lueur, matiereEtoile, montee, ombrer, perso, repeindre, toutCadrer, type Manege3D, type Partie, type Scene3D } from './scene-manege.ts';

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

/** Une plaque qui lance : trois chevrons, qui défilent vers l'avant (+z). */
function chevrons(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1fb6c9';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#fff6c4';
  g.lineWidth = 15;
  g.lineCap = g.lineJoin = 'round';
  for (const y of [-42, 0, 42, 84, 126]) {
    g.beginPath();
    g.moveTo(26, y + 12);
    g.lineTo(64, y + 34);
    g.lineTo(102, y + 12);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

export async function autos3D(s: Scene3D, partie: Partie): Promise<Manege3D> {
  const { scene, camera } = s;
  // La piste suit la forme de l'écran : debout ou couché, elle le remplit.
  const debout = innerHeight > innerWidth;
  const [L, P] = debout ? [12, 14] : [16, 12];
  const jeu = new PisteAutos(L, P, Math.random, partie.niveau);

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

  const doree = matiereEtoile();
  const petite = formeEtoile(0.4);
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
      // Les étoiles qu'elle a prises, au-dessus d'elle.
      const butin = [0, 1, 2].map(() => {
        const e = new THREE.Mesh(petite, doree);
        e.visible = false;
        o.add(e);
        return e;
      });
      scene.add(o);
      return { o, penche, qui, butin };
    }),
  );

  // Une petite réserve d'étoiles, réutilisée ; chacune a sa lueur au sol.
  const forme = formeEtoile(0.56);
  const etoiles = Array.from({ length: 14 }, () => {
    const o = new THREE.Mesh(forme, doree);
    const halo = lueur(0xffd65a, 1.7);
    o.castShadow = true;
    o.visible = halo.visible = false;
    scene.add(o, halo);
    return { o, halo };
  });
  const matPlaque = new THREE.MeshStandardMaterial({ map: chevrons(), emissive: 0x2fd6ea, emissiveIntensity: 0.25, roughness: 0.5 });
  const formePlaque = new THREE.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2).rotateY(Math.PI);
  const plaques = [0, 1].map(() => {
    const m = new THREE.Mesh(formePlaque, matPlaque);
    m.position.y = 0.075;
    m.receiveShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  // Là où le doigt a touché : un anneau qui se referme.
  const but = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  but.position.y = 0.09;
  scene.add(but);
  // Un cercle clair sous l'auto de l'enfant : il se repère d'un coup d'œil.
  const mienne = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.62, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
  mienne.position.y = 0.085;
  scene.add(mienne);

  let prises = 0;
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
        v.set(e.x, 1.1, e.z);
        if (e.quoi === 'choc') {
          bruitage.son('tamponneuse', 0.8);
          s.eclats.jaillir(v, [0xfff2b0, 0xffffff, 0xffd447], 10, 3.6);
          tremble = 1;
        } else if (e.quoi === 'etoile') {
          prises++;
          bruitage.son('etoile', 0.7, montee(e.suite));
          s.eclats.jaillir(v, [0xffd447, 0xffb02e, 0xfff2b0], 12, 4.2, 0.28);
          partie.compte();
          if (prises % 25 === 0) partie.message(`Bravo, ${prises} étoiles !`);
        } else if (e.quoi === 'volee') partie.nouveau(T.autos.volee);
        else if (e.quoi === 'lachee') s.eclats.jaillir(v, [0xffd447, 0xffffff, 0x9ad8ff], 20, 5, 0.3);
        else if (e.quoi === 'turbo') {
          bruitage.son('envol', 0.6);
          s.eclats.jaillir(v, [0x7ff0ff, 0xffffff], 12, 3.4);
        } else {
          bruitage.finDeManche();
          s.eclats.jaillir(v, [0xffd447, 0xff7a8a, 0x7fd3ff, 0x9be36a], 34, 6, 0.32);
          corps[0]!.qui?.gestes.unefois('joie', 1.1);
          partie.message(T.autos.figure);
        }
      }
      plaques.forEach((m, i) => {
        const p = jeu.plaques[i];
        m.visible = p !== undefined;
        if (!p) return;
        partie.nouveau(T.autos.turbo);
        m.position.x = p.x;
        m.position.z = p.z;
        m.rotation.y = p.cap;
      });
      matPlaque.map!.offset.y = (t * 0.55) % 1;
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
        c.butin.forEach((e, k) => {
          e.visible = k < a.butin;
          const tour = t * 2.4 + (k * Math.PI * 2) / Math.max(1, a.butin);
          e.position.set(a.butin > 1 ? Math.sin(tour) * 0.6 : 0, 3.1 + Math.sin(t * 3 + k) * 0.08, a.butin > 1 ? Math.cos(tour) * 0.6 : 0);
          e.rotation.y = Math.sin(t * 2.4 + k) * 0.6 - a.cap;
        });
      });
      etoiles.forEach(({ o, halo }, i) => {
        const e = jeu.etoiles[i];
        o.visible = halo.visible = e !== undefined;
        if (!e) return;
        // Lâchée par une auto, elle fait un petit bond avant de se poser.
        o.position.set(e.x, 1.1 + Math.sin(t * 2.6 + e.id) * 0.12 + Math.sin(Math.min(1, e.vol / 0.45) * Math.PI) * 1.2, e.z);
        o.rotation.set(-0.5, Math.sin(t * 1.9 + e.id * 0.6) * 0.75, 0);
        halo.position.copy(o.position);
      });
      const m = but.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, m.opacity - dt * 1.1);
      but.scale.setScalar(0.8 + m.opacity * 0.7);
      // La caméra accompagne un peu l'auto de l'enfant.
      tremble = Math.max(0, tremble - dt * 4);
      const moi = jeu.autos[0]!;
      mienne.position.x = moi.x;
      mienne.position.z = moi.z;
      camera.position.set(base.x + moi.x * 0.07 + Math.sin(t * 70) * tremble * 0.06, base.y, base.z + moi.z * 0.05);
    },
  };
}
