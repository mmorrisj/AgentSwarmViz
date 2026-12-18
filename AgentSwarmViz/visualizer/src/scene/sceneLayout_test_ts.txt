import { describe, expect, it } from 'vitest';
import type { Layout } from '../lessons/types';
import { sizes } from '../theme';
import { centreOf, memoryCentre, memoryPoint, resultRadius, toolPosition } from './sceneLayout';

const layout: Layout = {
  agents: [
    { id: 'o', name: 'o', position: [1, 0, 0], orchestrator: true, contextBudget: 100 },
    { id: 'a', name: 'a', position: [5, 0, 0], contextBudget: 100 },
    { id: 'b', name: 'b', position: [1, 0, 4], contextBudget: 100 },
  ],
};
const peersOnly: Layout = { agents: layout.agents.slice(1) };
const close = (got: readonly number[], want: readonly number[]) => got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 6));

describe('centreOf', () => {
  it('is the orchestrator when there is one', () => {
    expect(centreOf(layout)).toEqual([1, 0, 0]);
  });
  it('is the middle of the agents when there is no orchestrator', () => {
    close(centreOf(peersOnly), [3, 0, 2]);
  });
  it('is the origin for an empty layout', () => {
    expect(centreOf({ agents: [] })).toEqual([0, 0, 0]);
  });
});

describe('shared memory', () => {
  it('sits directly below the centre', () => {
    close(memoryCentre(layout), [1, -sizes.memory.drop, 0]);
  });
  it('receives each agent on the side of the disc nearest that agent', () => {
    const p = memoryPoint(layout, [5, 0, 0]);
    expect(p[0]).toBeGreaterThan(1);
    expect(p[0]).toBeLessThanOrEqual(1 + sizes.memory.radius);
    expect(p[2]).toBeCloseTo(0, 6);
    expect(p[1]).toBeGreaterThan(-sizes.memory.drop);
  });
  it('receives the centre agent in the middle of the disc', () => {
    const p = memoryPoint(layout, [1, 0, 0]);
    close([p[0], p[2]], [1, 0]);
  });
});

describe('toolPosition', () => {
  it('puts a tool just outside the agent that calls it, on the far side from the centre', () => {
    const p = toolPosition(layout, [5, 0, 0], 0);
    const distance = Math.hypot(p[0] - 1, p[2] - 0);
    expect(distance).toBeCloseTo(4 + sizes.tool.reach, 6);
    expect(p[0]).toBeGreaterThan(5);
  });
  it('gives each tool its own place', () => {
    const places = [0, 1, 2, 3].map((slot) => toolPosition(layout, [5, 0, 0], slot).join(','));
    expect(new Set(places).size).toBe(4);
  });
  it('still places a tool when the centre agent itself calls it', () => {
    const p = toolPosition(layout, [1, 0, 0], 0);
    expect(Math.hypot(p[0] - 1, p[2])).toBeCloseTo(sizes.tool.reach, 6);
  });
});

describe('resultRadius', () => {
  it('is the small size for a short result and the large size for a long one', () => {
    expect(resultRadius(0)).toBe(sizes.packet.resultRadius);
    expect(resultRadius(sizes.packet.largeAtTokens)).toBe(sizes.packet.resultLargeRadius);
    expect(resultRadius(sizes.packet.largeAtTokens * 10)).toBe(sizes.packet.resultLargeRadius);
  });
  it('grows with the amount returned', () => {
    expect(resultRadius(200)).toBeGreaterThan(resultRadius(50));
  });
});
