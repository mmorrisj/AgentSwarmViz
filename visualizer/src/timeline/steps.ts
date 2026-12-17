import type { Step } from '../lessons/types';

/** Which step is showing at time `t`: the last one that has started. */
export function stepIndexAt(steps: readonly Step[], t: number): number {
  let index = 0;
  steps.forEach((step, i) => {
    if (step.at <= t) index = i;
  });
  return index;
}
