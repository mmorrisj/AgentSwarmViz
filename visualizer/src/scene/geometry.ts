/** Small pure helpers for placing things. Positions are [x, y, z] in scene units. */
import type { Vec3 } from '../lessons/types';

export type { Vec3 };

export function along(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/** The segment a-b shortened by `ra` at the start and `rb` at the end. */
export function trimSegment(a: Vec3, b: Vec3, ra: number, rb: number): [Vec3, Vec3] {
  const d = distance(a, b) || 1;
  return [along(a, b, ra / d), along(a, b, 1 - rb / d)];
}

/** A point `back` units behind `at`, on the line coming from `from`. */
export function behind(at: Vec3, from: Vec3, back: number): Vec3 {
  const d = distance(at, from) || 1;
  return along(at, from, Math.min(1, back / d));
}

/** A point on the arc from a to b that rises `lift` at its middle. */
export function arcPoint(a: Vec3, b: Vec3, lift: number, t: number): Vec3 {
  const [x, y, z] = along(a, b, t);
  return [x, y + lift * 4 * t * (1 - t), z];
}

export function arcPoints(a: Vec3, b: Vec3, lift: number, count: number): Vec3[] {
  return Array.from({ length: count + 1 }, (_, i) => arcPoint(a, b, lift, i / count));
}

/** A point on a flat ring around `centre`. Angles are in degrees, 0 = right, 90 = towards the viewer. */
export function onRing(centre: Vec3, radius: number, angleDeg: number): Vec3 {
  const a = (angleDeg * Math.PI) / 180;
  return [centre[0] + radius * Math.cos(a), centre[1], centre[2] + radius * Math.sin(a)];
}

export function raise(p: Vec3, dy: number): Vec3 {
  return [p[0], p[1] + dy, p[2]];
}
