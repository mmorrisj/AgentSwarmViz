import type { Step } from '../lessons/types';
import { look, timings } from '../theme';
import { easeInOut, progressAt } from './easing';
import { stepIndexAt } from './steps';

/** Full strength if the step is about this agent, or about nothing in particular. Otherwise dimmed. */
function strengthIn(step: Step | undefined, agent: string): number {
  const highlight = step?.highlight ?? [];
  return highlight.length === 0 || highlight.includes(agent) ? 1 : look.dim;
}

/**
 * How strongly an agent shows at time `t`: 1 for full, down to look.dim when
 * the current step is about other agents. Fades when the step changes.
 */
export function emphasisAt(steps: readonly Step[], t: number, agent: string): number {
  if (steps.length === 0) return 1;
  const index = stepIndexAt(steps, t);
  const now = strengthIn(steps[index], agent);
  const before = index === 0 ? now : strengthIn(steps[index - 1], agent);
  const p = easeInOut(progressAt(t, steps[index].at, timings.dimFade));
  // Once the fade is over, return the exact value rather than one with rounding noise.
  return p === 1 ? now : before + (now - before) * p;
}
