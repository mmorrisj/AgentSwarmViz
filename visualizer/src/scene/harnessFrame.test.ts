import { describe, expect, it } from 'vitest';
import { agentLoop } from '../lessons/agentLoop';
import { intro } from '../lessons/intro';
import { sizes } from '../theme';
import { frameAround, frameLabelAnchor, frameOf, frameOutline, inPortAt, outPortAt, shelfSpots, shelfToolFor, stationAt } from './harnessFrame';

describe('a harness frame', () => {
  it('reaches the same distance past every agent it runs, on a level just below them', () => {
    const pad = sizes.harness.pad;
    const frame = frameAround([[-7, 0, -0.5], [-3, 0, 2.5]])!;
    expect(frame.min).toEqual([-7 - pad, -0.5 - pad]);
    expect(frame.max).toEqual([-3 + pad, 2.5 + pad]);
    expect(frame.y).toBe(-sizes.harness.drop);
  });

  it('uses the extent the layout gives, to make room for a shelf', () => {
    expect(frameOf(agentLoop.layout, 'assistant')).toMatchObject({ min: [-6, -2.6], max: [6, 5.4] });
  });

  it('is a closed outline that never strays outside its rectangle, so its corners round inwards', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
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

  it('puts the harness name in the middle of the front edge, and the ports in the middle of the sides', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
    expect(frameLabelAnchor(frame)).toEqual([0, frame.y, 5.4]);
    expect(inPortAt(frame)[0]).toBe(-6);
    expect(inPortAt(frame)[2]).toBeCloseTo(1.4);
    expect(outPortAt(frame)[0]).toBe(6);
    expect(outPortAt(frame)[2]).toBeCloseTo(1.4);
  });

  it('spaces the shelf evenly along the back, inside the frame, in the order the layout lists it', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
    const spots = shelfSpots(frame, 3);
    expect(spots.map((s) => s[2])).toEqual([0, 1, 2].map(() => frame.min[1] + sizes.shelf.back));
    expect(spots[1][0] - spots[0][0]).toBeCloseTo(spots[2][0] - spots[1][0]);
    expect(spots[0][0]).toBeGreaterThan(frame.min[0]);
    expect(spots[2][0]).toBeLessThan(frame.max[0]);
  });

  it('sends every agent in a harness to the same place for the same tool', () => {
    expect(shelfToolFor(intro.layout, 'main', 'read file')).toEqual(shelfToolFor(intro.layout, 'searcher', 'read file'));
    expect(shelfToolFor(intro.layout, 'main', 'read file')).toEqual(stationAt(intro.layout, '@shelf:assistant:read file'));
    // Another harness has its own shelf, in its own place.
    expect(shelfToolFor(intro.layout, 'w1', 'read file')).not.toEqual(shelfToolFor(intro.layout, 'main', 'read file'));
    expect(shelfToolFor(intro.layout, 'main', 'no such tool')).toBeNull();
  });

  it('knows a station only by a station id', () => {
    expect(stationAt(intro.layout, 'main')).toBeNull();
    expect(stationAt(intro.layout, '@in:nowhere')).toBeNull();
  });
});
