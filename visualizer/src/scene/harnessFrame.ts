/** Where a harness frame lies: a rounded rectangle on a level just below the agents it runs. Pure, so it can be tested. */
import type { Layout } from '../lessons/types';
import { sizes } from '../theme';
import type { Vec3 } from './geometry';

export interface Frame {
  /** The corners of the rectangle before rounding: least x and z, and greatest x and z. */
  min: readonly [number, number];
  max: readonly [number, number];
  /** The level it lies on. */
  y: number;
}

/** The frame round the given agents, from where the layout puts them. It never changes size during a lesson. */
export function harnessFrame(layout: Layout, around: readonly string[]): Frame | null {
  return frameAround(layout.agents.filter((a) => around.includes(a.id)).map((a) => a.position));
}

/** The frame round agents standing at these points. */
export function frameAround(placed: readonly Vec3[]): Frame | null {
  if (placed.length === 0) return null;
  const pad = sizes.harness.pad;
  const xs = placed.map((p) => p[0]);
  const zs = placed.map((p) => p[2]);
  const y = Math.min(...placed.map((p) => p[1])) - sizes.harness.drop;
  return { min: [Math.min(...xs) - pad, Math.min(...zs) - pad], max: [Math.max(...xs) + pad, Math.max(...zs) + pad], y };
}

/** The outline as points, corners rounded, closed. */
export function frameOutline(frame: Frame): Vec3[] {
  const r = sizes.harness.corner;
  const n = sizes.harness.cornerSegments;
  const [x0, z0] = frame.min;
  const [x1, z1] = frame.max;
  // Each corner is a quarter circle round its centre, swept from `from` through a further right angle.
  // Going round: back right, front right, front left, back left (z grows towards the front).
  const corners: [number, number, number][] = [
    [x1 - r, z0 + r, -Math.PI / 2],
    [x1 - r, z1 - r, 0],
    [x0 + r, z1 - r, Math.PI / 2],
    [x0 + r, z0 + r, Math.PI],
  ];
  const points: Vec3[] = [];
  for (const [cx, cz, from] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = from + (i / n) * (Math.PI / 2);
      points.push([cx + r * Math.cos(a), frame.y, cz + r * Math.sin(a)]);
    }
  }
  points.push(points[0]);
  return points;
}

/** Where the harness's name sits: the middle of the frame's front edge. */
export function frameLabelAnchor(frame: Frame): Vec3 {
  return [(frame.min[0] + frame.max[0]) / 2, frame.y, frame.max[1]];
}
