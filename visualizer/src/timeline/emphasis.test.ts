import { describe, expect, it } from 'vitest';
import type { Step } from '../lessons/types';
import { look, timings } from '../theme';
import { emphasisAt } from './emphasis';

const steps: Step[] = [
  { id: 'all', at: 0, caption: 'all' },
  { id: 'one', at: 10, caption: 'one', highlight: ['w1'] },
  { id: 'none', at: 20, caption: 'none', highlight: [] },
];
const FADE = timings.dimFade;

describe('emphasisAt', () => {
  it('shows everything at full strength when a step highlights nothing in particular', () => {
    expect(emphasisAt(steps, 5, 'w1')).toBe(1);
    expect(emphasisAt(steps, 5, 'w2')).toBe(1);
    expect(emphasisAt(steps, 25, 'w2')).toBe(1);
  });

  it('dims agents the step is not about, and keeps the ones it is about', () => {
    expect(emphasisAt(steps, 15, 'w1')).toBe(1);
    expect(emphasisAt(steps, 15, 'w2')).toBe(look.dim);
  });

  it('fades between steps rather than jumping', () => {
    const midway = emphasisAt(steps, 10 + FADE / 2, 'w2');
    expect(midway).toBeLessThan(1);
    expect(midway).toBeGreaterThan(look.dim);
    expect(emphasisAt(steps, 10 + FADE, 'w2')).toBe(look.dim);
  });

  it('is full strength when there are no steps', () => {
    expect(emphasisAt([], 3, 'w1')).toBe(1);
  });
});
