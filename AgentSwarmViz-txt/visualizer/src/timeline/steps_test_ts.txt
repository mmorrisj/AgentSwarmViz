import { describe, expect, it } from 'vitest';
import { everyEvent } from '../lessons/everyEvent';
import { stepIndexAt } from './steps';

const { steps } = everyEvent; // start at 0, 9, 14.5, 19

describe('stepIndexAt', () => {
  it('is the last step that has started', () => {
    expect(stepIndexAt(steps, 0)).toBe(0);
    expect(stepIndexAt(steps, 8.99)).toBe(0);
    expect(stepIndexAt(steps, 9)).toBe(1);
    expect(stepIndexAt(steps, 27)).toBe(3);
  });

  it('is the first step before the start, and when there are no steps', () => {
    expect(stepIndexAt(steps, -1)).toBe(0);
    expect(stepIndexAt([], 5)).toBe(0);
  });
});
