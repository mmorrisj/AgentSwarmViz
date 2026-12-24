/** The gate: where a tool call meets it, and what the call is doing at each moment. Pure, so it can be tested. */
import type { GateOutcome } from '../lessons/types';
import { shapes } from '../theme';
import type { Vec3 } from './geometry';
import { gateRing, onRing, type Frame } from './harnessFrame';

/**
 * Where a call to a tool passes the gate: on its ring, in the direction of the tool. From an agent at
 * the centre of the harness that lies on the straight line to the tool; from any other agent the call
 * turns there, so every call visibly goes through the gate.
 */
export function gatePoint(frame: Frame, tool: Vec3): Vec3 {
  const { centre, radius, y } = gateRing(frame);
  return onRing(frame, Math.atan2(tool[2] - centre[1], tool[0] - centre[0]), radius, y);
}

export interface GatedCall {
  /** How far the call has come on its way up to the tool, 0 to 1, or null once it is there or was refused. */
  call: number | null;
  /** How far the beam reaches: a call that has not been let through is not joined to its tool. */
  reach: 'gate' | 'tool';
  running: boolean;
  /** The tool's result on its way back down, 0 to 1. */
  result: number | null;
  /** The reason for a refusal, on its way from the gate back to the agent, 0 to 1. */
  reason: number | null;
  /** The question on its way from the gate to the person, and their answer on its way back, 0 to 1. */
  question: number | null;
  answer: number | null;
  /** What the gate shows: lit as a call passes, waiting for a person, just approved by one, or refused. */
  mark: 'lit' | 'waiting' | 'approved' | 'refused' | null;
}

const NOTHING: GatedCall = { call: null, reach: 'tool', running: false, result: null, reason: null, question: null, answer: null, mark: null };

/** How far `p` is from `a` to `b`, 0 to 1. */
const share = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));

/**
 * One call at `progress` (0 to 1) of its whole time. `gate` is how far up the way to the tool the
 * gate stands, 0 to 1.
 */
export function gatedCall(outcome: GateOutcome, progress: number, gate: number): GatedCall {
  if (outcome === 'allowed') {
    const { up, run } = shapes.toolRound;
    const passes = up * gate;
    const mark = progress >= passes && progress < passes + shapes.gate.lit ? 'lit' : null;
    if (progress < up) return { ...NOTHING, call: progress / up, mark };
    if (progress < up + run) return { ...NOTHING, running: true, mark };
    return { ...NOTHING, result: share(progress, up + run, 1), mark };
  }
  if (outcome === 'held') return { ...NOTHING, reach: 'gate', call: progress * gate };
  if (outcome === 'refused') {
    const k = shapes.gate.refuse;
    const stopped: GatedCall = { ...NOTHING, reach: 'gate' };
    if (progress < k.gate) return { ...stopped, call: (progress / k.gate) * gate };
    if (progress < k.held) return { ...stopped, call: gate, mark: 'refused' };
    return { ...stopped, reason: share(progress, k.held, 1), mark: 'refused' };
  }
  const k = shapes.gate.ask;
  if (progress < k.gate) return { ...NOTHING, reach: 'gate', call: (progress / k.gate) * gate };
  if (progress < k.answered) {
    const held: GatedCall = { ...NOTHING, reach: 'gate', call: gate, mark: 'waiting' };
    if (progress < k.decided) return { ...held, question: share(progress, k.gate, k.asked) };
    return { ...held, answer: share(progress, k.decided, k.answered) };
  }
  const mark = progress < k.answered + k.lit ? 'approved' : null;
  if (progress < k.tool) return { ...NOTHING, call: gate + (1 - gate) * share(progress, k.answered, k.tool), mark };
  if (progress < k.run) return { ...NOTHING, running: true, mark };
  return { ...NOTHING, result: share(progress, k.run, 1), mark };
}
