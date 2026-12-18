import { describe, expect, it } from 'vitest';
import { intro } from '../lessons/intro';
import { sizes } from '../theme';
import { frameLabelAnchor, frameOutline, harnessFrame } from './harnessFrame';

describe('a harness frame', () => {
  const frame = harnessFrame(intro.layout, ['main', 'searcher', 'reviewer'])!;

  it('reaches the same distance past every agent it runs, on a level just below them', () => {
    const pad = sizes.harness.pad;
    expect(frame.min).toEqual([-7.2 - pad, -0.5 - pad]);
    expect(frame.max).toEqual([-2.8 + pad, 2.4 + pad]);
    expect(frame.y).toBe(-sizes.harness.drop);
  });

  it('is a closed outline that never strays outside its rectangle, so its corners round inwards', () => {
    const points = frameOutline(frame);
    expect(points[0]).toEqual(points[points.length - 1]);
    const tiny = 1e-9;
    for (const [x, y, z] of points) {
      expect(x).toBeGreaterThanOrEqual(frame.min[0] - tiny);
      expect(x).toBeLessThanOrEqual(frame.max[0] + tiny);
      expect(z).toBeGreaterThanOrEqual(frame.min[1] - tiny);
      expect(z).toBeLessThanOrEqual(frame.max[1] + tiny);
      expect(y).toBe(frame.y);
    }
  });

  it('puts the harness name in the middle of the front edge', () => {
    expect(frameLabelAnchor(frame)).toEqual([(frame.min[0] + frame.max[0]) / 2, frame.y, frame.max[1]]);
  });

  it('has no frame when it runs no agent the layout knows', () => {
    expect(harnessFrame(intro.layout, ['nobody'])).toBeNull();
  });
});
