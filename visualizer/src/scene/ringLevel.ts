import { sizes } from '../theme';

export type RingLevel = 'ok' | 'nearlyFull' | 'overflow';

/** The rule for how full a context window counts as. `fill` is 0 to 1; above 1 is overflow. */
export function ringLevel(fill: number): RingLevel {
  if (fill > 1) return 'overflow';
  return fill >= sizes.ring.warnAt ? 'nearlyFull' : 'ok';
}
