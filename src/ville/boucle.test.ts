import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { boucler } from './boucle.ts';

const TOUR = 0.7;
/** Une jambe et un bras qui se balancent, une foulée toutes les 0,7 s, coupés n'importe où. */
function course(duree: number): THREE.AnimationClip {
  const temps = Array.from({ length: Math.round(duree * 30) + 1 }, (_, i) => i / 30);
  const piste = (nom: string, phase: number): THREE.KeyframeTrack =>
    new THREE.QuaternionKeyframeTrack(
      `${nom}.quaternion`,
      temps,
      temps.flatMap((t) => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin((t / TOUR) * 2 * Math.PI + phase), 0, 0.3 * Math.cos((t / TOUR) * 2 * Math.PI + phase))).toArray()),
    );
  const bassin = new THREE.VectorKeyframeTrack('bassin.position', temps, temps.flatMap((t) => [0, Math.abs(Math.sin((t / TOUR) * 2 * Math.PI)) * 0.05, 0]));
  return new THREE.AnimationClip('run', temps.at(-1)!, [piste('jambe', 0), piste('bras', Math.PI), bassin]);
}
const pose = (c: THREE.AnimationClip, t: number): number[] =>
  c.tracks.flatMap((p) => [...(p as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant().evaluate(t) as Iterable<number>]);
const distance = (a: number[], b: number[]): number => Math.hypot(...a.map((x, i) => x - b[i]!));

describe('une animation qui boucle', () => {
  it('garde une foulée entière, sans saut au raccord', () => {
    const avant = course(1.2667);
    const apres = boucler(avant);
    expect(distance(pose(avant, 0), pose(avant, avant.duration))).toBeGreaterThan(0.4);
    expect(distance(pose(apres, 0), pose(apres, apres.duration))).toBeLessThan(0.01);
    expect(Math.abs(apres.duration - TOUR)).toBeLessThan(0.05);
    expect(apres.tracks.map((p) => p.name)).toEqual(avant.tracks.map((p) => p.name));
  });

  it('ne fait pas d’à-coup non plus dans la foulée', () => {
    const c = boucler(course(1.2667));
    const pas = Array.from({ length: Math.round(c.duration * 60) }, (_, i) => distance(pose(c, i / 60), pose(c, (i + 1) / 60)));
    expect(Math.max(...pas)).toBeLessThan(2.5 * (pas.reduce((a, b) => a + b, 0) / pas.length));
  });

  it('laisse telle quelle une animation qui boucle déjà', () => {
    const c = course(TOUR * 2);
    expect(boucler(c)).toBe(c);
  });
});
