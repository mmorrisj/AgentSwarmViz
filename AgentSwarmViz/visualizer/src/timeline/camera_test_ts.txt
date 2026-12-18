import { describe, expect, it } from 'vitest';
import type { Step } from '../lessons/types';
import { timings } from '../theme';
import { cameraAt, type CameraPose } from './camera';

const fallback: CameraPose = { position: [0, 10, 20], target: [0, 0, 0] };
const near: CameraPose = { position: [0, 5, 10], target: [0, 0, 0] };
const left: CameraPose = { position: [-4, 5, 10], target: [-4, 0, 0] };
const steps: Step[] = [
  { id: 'a', at: 0, caption: 'a', camera: near },
  { id: 'b', at: 10, caption: 'b', camera: left },
  { id: 'c', at: 20, caption: 'c' },
];
const MOVE = timings.cameraMove;

describe('cameraAt', () => {
  it('starts at the first step\'s view with no move', () => {
    expect(cameraAt(steps, 0, fallback)).toEqual(near);
  });

  it('holds the view until the next step begins', () => {
    expect(cameraAt(steps, 9.99, fallback)).toEqual(near);
  });

  it('glides to the new view when a step begins, then holds', () => {
    const midway = cameraAt(steps, 10 + MOVE / 2, fallback);
    expect(midway.position[0]).toBeCloseTo(-2, 6);
    expect(midway.target[0]).toBeCloseTo(-2, 6);
    expect(cameraAt(steps, 10 + MOVE, fallback)).toEqual(left);
    expect(cameraAt(steps, 19, fallback)).toEqual(left);
  });

  it('keeps the previous view for a step that does not set one', () => {
    expect(cameraAt(steps, 25, fallback)).toEqual(left);
  });

  it('uses the fallback when no step has set a view yet, or there are no steps', () => {
    expect(cameraAt([{ id: 'x', at: 0, caption: 'x' }], 3, fallback)).toEqual(fallback);
    expect(cameraAt([], 3, fallback)).toEqual(fallback);
  });

  it('gives the same view however the time was reached', () => {
    const t = 10 + MOVE / 3;
    const first = cameraAt(steps, t, fallback);
    cameraAt(steps, 25, fallback);
    cameraAt(steps, 0, fallback);
    expect(cameraAt(steps, t, fallback)).toEqual(first);
  });
});
