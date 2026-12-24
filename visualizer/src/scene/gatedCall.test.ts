import { describe, expect, it } from 'vitest';
import { lesson10 } from '../lessons/lesson10';
import type { GateOutcome } from '../lessons/types';
import { shapes, sizes } from '../theme';
import { calmScene } from '../timeline/reducedMotion';
import { sceneAt } from '../timeline/sceneAt';
import { gatedCall, gatePoint } from './gatedCall';
import { along } from './geometry';
import { frameOf, gateRing, ringOf, shelfToolFor } from './harnessFrame';
import { ripplesAt } from './ripples';

const { layout } = lesson10;
const main = layout.agents[0];
/** The whole of one call, in small steps. The gate is half way up. */
const whole = (outcome: GateOutcome) => Array.from({ length: 200 }, (_, i) => gatedCall(outcome, i / 200, 0.5));

describe('where the gate is', () => {
  it('lies between the agent and its tools, inside the tool ring', () => {
    const frame = frameOf(layout, 'assistant')!;
    const ring = gateRing(frame);
    expect(ring.y).toBeGreaterThan(0);
    expect(ring.y).toBeLessThan(sizes.harness.tools);
    expect(ring.radius).toBeLessThan(ringOf(frame).radius);
  });

  it('is crossed by the straight line to every tool, on the ring itself, when the agent stands at its centre', () => {
    const frame = frameOf(layout, 'assistant')!;
    const ring = gateRing(frame);
    for (const item of layout.harnesses![0].shelf!) {
      const tool = shelfToolFor(layout, 'main', item.name)!;
      const at = along(main.position, tool, ring.y / tool[1]);
      gatePoint(frame, tool).forEach((v, i) => expect(v, item.name).toBeCloseTo(at[i]));
      expect(Math.hypot(at[0] - ring.centre[0], at[2] - ring.centre[1]), item.name).toBeCloseTo(ring.radius);
    }
  });
});

describe('a call at the gate', () => {
  it('allowed: goes straight through, the gate lights as it passes, and the tool runs', () => {
    const calls = whole('allowed');
    expect(calls.some((c) => c.mark === 'lit')).toBe(true);
    expect(calls.some((c) => c.running)).toBe(true);
    expect(calls.some((c) => c.question !== null || c.reason !== null)).toBe(false);
    const lit = calls.find((c) => c.mark === 'lit')!;
    expect(lit.call).toBeCloseTo(0.5, 1);
  });

  it('refused: never gets past the gate, never runs the tool, and sends the reason back', () => {
    const calls = whole('refused');
    for (const c of calls) {
      expect(c.running).toBe(false);
      expect(c.result).toBeNull();
      expect(c.reach).toBe('gate');
      expect(c.call ?? 0).toBeLessThanOrEqual(0.5);
    }
    expect(calls.some((c) => c.mark === 'refused')).toBe(true);
    expect(calls.at(-1)!.reason).toBeGreaterThan(0.9);
  });

  it('asked: waits at the gate until the answer is back, and only then runs the tool', () => {
    const calls = whole('asked');
    const asked = calls.findIndex((c) => c.question !== null);
    const answered = calls.findIndex((c) => c.answer !== null);
    const ran = calls.findIndex((c) => c.running);
    expect(asked).toBeGreaterThan(0);
    expect(answered).toBeGreaterThan(asked);
    expect(ran).toBeGreaterThan(answered);
    for (const c of calls.slice(asked, answered)) expect(c).toMatchObject({ mark: 'waiting', reach: 'gate', call: 0.5 });
  });

  it('never moves backwards or jumps on its way up', () => {
    for (const outcome of ['allowed', 'asked', 'refused'] as const) {
      const ups = whole(outcome).flatMap((c) => (c.call === null ? [] : [c.call]));
      ups.slice(1).forEach((u, i) => {
        expect(u).toBeGreaterThanOrEqual(ups[i]);
        expect(u - ups[i], outcome).toBeLessThan(0.1);
      });
    }
  });
});

describe('ripples with a gate', () => {
  const callOf = (gate: GateOutcome) => {
    const e = lesson10.events.find((x) => x.type === 'tool_call' && x.gate === gate);
    if (e?.type !== 'tool_call') throw new Error(`no ${gate} call`);
    return e;
  };
  const during = (gate: GateOutcome) => {
    const e = callOf(gate);
    return Array.from({ length: 100 }, (_, i) => sceneAt(lesson10, e.t + (e.duration! * i) / 100)).map((scene) => ripplesAt(scene, layout).filter((r) => r.at));
  };

  it('a refused call bursts no tool, because no tool ran', () => {
    expect(during('refused').flat()).toEqual([]);
  });

  it('an asked call bursts its tool only once it has been let through', () => {
    const first = during('asked').findIndex((r) => r.length > 0) / 100;
    expect(first).toBeGreaterThanOrEqual(shapes.gate.ask.tool);
    // The burst fades out completely, instead of being cut off by the end of the call.
    expect(shapes.gate.ask.tool + shapes.gate.ask.ripple).toBeLessThanOrEqual(1);
  });

  it('keeps the outcome in reduced motion', () => {
    const e = callOf('refused');
    expect(calmScene(sceneAt(lesson10, e.t + 1)).toolCalls[0]).toMatchObject({ gate: 'refused', calm: true });
  });
});
