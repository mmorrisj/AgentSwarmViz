import { describe, expect, it } from 'vitest';
import type { Layout } from '../lessons/types';
import { intro } from '../lessons/intro';
import { sizes } from '../theme';
import { callerAt, frameAround, frameLabelAnchor, frameOf, frameOutline, inPortAt, outPortAt, shelfSpots, shelfToolFor, stationAt } from './harnessFrame';

// A harness with room for a shelf of three, round one agent.
const agentLoop: { layout: Layout } = {
  layout: {
    agents: [{ id: 'agent', name: 'agent', position: [0, 0, 2.4], contextBudget: 1000 }],
    harnesses: [
      {
        id: 'assistant',
        label: 'a coding assistant',
        around: ['agent'],
        ports: true,
        shelf: [
          { name: 'read file', kind: 'tool' },
          { name: 'run tests', kind: 'tool' },
          { name: 'code review', kind: 'skill' },
        ],
        extent: { min: [-6, -2.6], max: [6, 5.4] },
      },
    ],
  },
};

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

  it('stacks the layers: tools above the agents, the harness slab on top with its name on its top face, away from the caller', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
    const h = sizes.harness;
    const [lx, ly, lz] = frameLabelAnchor(frame);
    expect([lx, ly]).toEqual([-6 + 12 * h.nameAlong, h.slab + h.slabThickness / 2]);
    expect(lz).toBeCloseTo(1.4);
    for (const spot of shelfSpots(frame, 3)) expect(spot[1]).toBe(h.tools + sizes.shelf.lift);
    expect(h.slab).toBeGreaterThan(h.tools + sizes.shelf.lift);
  });

  it('puts the caller at the top of the stack, above the screen, and the ports on the slab beside it', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
    const top = sizes.harness.slab + sizes.harness.slabThickness / 2;
    const [ix, iy, iz] = inPortAt(frame);
    const [ox, oy, oz] = outPortAt(frame);
    expect(ix).toBe(ox);
    expect(iy).toBeGreaterThan(top);
    expect(oy).toBe(iy);
    expect(oz - iz).toBeCloseTo(2 * sizes.port.spread);
    const [cx, cy] = callerAt(frame);
    expect(cy).toBeGreaterThan(iy);
    expect(cx).toBeGreaterThan(ix);
    expect(cx).toBeLessThan(frame.max[0]);
  });

  it('spaces the tools and skills evenly in a row across the tool layer, in the order the layout lists them', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
    const spots = shelfSpots(frame, 3);
    expect(new Set(spots.map((s) => s[2])).size).toBe(1);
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
