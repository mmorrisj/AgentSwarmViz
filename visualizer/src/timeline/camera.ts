import type { Step, Vec3 } from '../lessons/types';
import { timings } from '../theme';
import { easeInOut, progressAt } from './easing';

export interface CameraPose {
  position: Vec3;
  target: Vec3;
}

const mix = (a: Vec3, b: Vec3, p: number): Vec3 => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p];

/**
 * The authored camera view at time `t`. Each step may set a view; a step
 * without one keeps the view before it. When a step begins, the camera glides
 * from the old view to the new one, then holds. Pure: a function of time only.
 */
export function cameraAt(steps: readonly Step[], t: number, fallback: CameraPose): CameraPose {
  let previous = fallback;
  let current = fallback;
  let startedAt = 0;
  let first = true;
  for (const step of steps) {
    if (step.at > t) break;
    previous = first ? (step.camera ?? fallback) : current;
    current = step.camera ?? current;
    startedAt = step.at;
    first = false;
  }
  const p = easeInOut(progressAt(t, startedAt, timings.cameraMove));
  if (p === 1 || previous === current) return current;
  return { position: mix(previous.position, current.position, p), target: mix(previous.target, current.target, p) };
}
