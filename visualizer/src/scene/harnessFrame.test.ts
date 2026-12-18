import { describe, expect, it } from 'vitest';
import type { Layout } from '../lessons/types';
import { intro } from '../lessons/intro';
import { sizes } from '../theme';
import { callerAt, frameAround, frameLabelAnchor, frameOf, frameOutline, inPortAt, outPortAt, ringOf, screenCentre, shelfAngles, shelfSpots, shelfToolFor, stationAt } from './harnessFrame';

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

  it('stacks the rings: the tool ring above the agents, the harness ring above it, its name just outside it', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
    const h = sizes.harness;
    const { centre, radius } = ringOf(frame);
    expect(h.slab).toBeGreaterThan(h.tools);
    const [lx, ly, lz] = frameLabelAnchor(frame);
    expect(ly).toBe(h.slab);
    expect(Math.hypot(lx - centre[0], lz - centre[1])).toBeCloseTo(radius + h.labelOut);
    expect(lz).toBeGreaterThan(centre[1]);
  });

  it('puts the caller above the screen at the centre of the harness ring, where requests start and answers end', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
    const [sx, sy] = screenCentre(frame);
    const [cx, cy] = callerAt(frame);
    expect(sx).toBeCloseTo(ringOf(frame).centre[0]);
    expect(cx).toBeCloseTo(sx);
    expect(cy).toBeGreaterThan(sy);
    expect(inPortAt(frame)).toEqual(callerAt(frame));
    expect(outPortAt(frame)).toEqual(callerAt(frame));
  });

  it('branches each tool and skill out from the tool ring on a spoke, spread round the back', () => {
    const frame = frameOf(agentLoop.layout, 'assistant')!;
    const { centre, radius } = ringOf(frame);
    const spots = shelfSpots(frame, 3);
    for (const [x, y, z] of spots) {
      expect(y).toBe(sizes.harness.tools);
      expect(Math.hypot(x - centre[0], z - centre[1])).toBeCloseTo(radius + sizes.harness.spoke);
    }
    // The middle one is straight behind; none is in front of the centre.
    expect(spots[1][0]).toBeCloseTo(centre[0]);
    expect(spots[1][2]).toBeLessThan(centre[1]);
    const angles = shelfAngles(4);
    expect(angles[1] - angles[0]).toBeCloseTo(angles[3] - angles[2]);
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
