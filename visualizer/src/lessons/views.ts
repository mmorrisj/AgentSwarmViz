import type { Vec3 } from './types';

/** How high the camera sits for each unit of distance. One slope for every lesson, so the angle never changes. */
const SLOPE = 0.52;
/** Agents are looked at slightly above their centres, which leaves room for name tags below. */
const LOOK_HEIGHT = 0.5;

/**
 * A camera view aimed at the point (x, z) on the floor from `distance` away.
 * Lessons choose what to look at and how close; the angle is always the same.
 */
export function view(x: number, z: number, distance: number): { position: Vec3; target: Vec3 } {
  return { position: [x, LOOK_HEIGHT + SLOPE * distance, z + distance], target: [x, LOOK_HEIGHT, z] };
}
