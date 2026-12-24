import { describe, expect, it } from 'vitest';
import { gatePoint } from '../scene/gatedCall';
import { gateRing, frameOf } from '../scene/harnessFrame';
import { ripplesAt } from '../scene/ripples';
import { sceneLabels } from '../scene/sceneLabels';
import { formsSeen } from '../timeline/forms';
import { sceneAt } from '../timeline/sceneAt';
import { parseRunLine } from './runEvents';
import { scriptFromRun } from './runScript';
import { toolTally } from './toolTally';

const line = (ts: number, body: object) => {
  const parsed = parseRunLine(JSON.stringify({ ts, ...body }));
  if (!parsed.ok) throw new Error(parsed.problem);
  return parsed.event;
};
const call = (ts: number, tool: string, agent = 'main') => line(ts, { type: 'tool_call', agent, tool });
const denied = (ts: number, tool: string, agent = 'main') => line(ts, { type: 'tool_failed', agent, tool, why: 'denied' });
const start = [
  line(1, { type: 'harness_started', harness: 'claude', label: 'Claude Code', caller: 'you', machine: 'this computer', tools: ['Read', 'Bash'] }),
  line(1, { type: 'agent_spawned', agent: 'main', orchestrator: true, budget: 500 }),
];
/** Bash is asked for at 3 s and refused at 7 s, while Read goes through. */
const run = [...start, call(3, 'Bash'), call(4, 'Read'), denied(7, 'Bash'), call(12, 'Bash')];

describe('the gate in a recorded session', () => {
  const script = scriptFromRun(run, 'real');
  const [first, read, no, again] = script.events.slice(2);
  const bash = (t: number) => sceneAt(script, t).toolCalls.filter((c) => c.tool === 'Bash');

  it('is drawn when the session names its harness, and not in a lab run', () => {
    expect(sceneAt(script, 2).harnesses[0].gate).toBeTruthy();
    expect(scriptFromRun([line(1, { type: 'agent_spawned', agent: 'solo' })], 'real').layout.harnesses).toBeUndefined();
  });

  it('holds a refused call at the gate until its refusal, and never shows its tool running', () => {
    for (let t = first.t + 0.05; t < no.t; t += 0.25) expect(bash(t), `${t}`).toMatchObject([{ gate: 'held' }]);
    expect(bash(no.t - 0.1)[0].progress).toBe(1);
    expect(bash(no.t + 0.5)).toMatchObject([{ gate: 'refused' }]);
    for (let t = first.t; t < again.t - 0.1; t += 0.1) {
      for (const r of ripplesAt(sceneAt(script, t), script.layout)) if (r.at) expect(sceneAt(script, t).toolCalls.some((c) => c.tool === 'Read')).toBe(true);
    }
  });

  it('draws the refusal at the gate, not as a tool that broke', () => {
    expect(sceneAt(script, no.t + 0.5).effects).toEqual([]);
    expect(formsSeen(script.events, no.t)).toEqual(expect.arrayContaining(['gate', 'refused']));
    expect(formsSeen(script.events, no.t)).not.toContain('failure');
  });

  it('does not claim that a call was allowed, because the recorder never says so', () => {
    expect(sceneAt(script, read.t + 0.2).toolCalls.find((c) => c.tool === 'Read')).not.toHaveProperty('gate');
    expect(bash(again.t + 0.2)[0]).not.toHaveProperty('gate');
  });

  it('changes no time, caption or count of what was already shown when the refusal arrives', () => {
    const before = scriptFromRun(run.slice(0, 4), 'real');
    expect(script.events.slice(0, 4).map((e) => e.t)).toEqual(before.events.map((e) => e.t));
    expect(script.steps.slice(0, 4)).toEqual(before.steps);
    expect(toolTally(script.events, no.t)).toMatchObject({ total: 2, denied: 1, failed: 0 });
  });

  it('holds only the call of the agent that was refused', () => {
    const two = scriptFromRun([...start, line(2, { type: 'agent_spawned', agent: 'Explore', parent: 'main' }), call(3, 'Bash', 'Explore'), call(3.5, 'Bash'), denied(5, 'Bash', 'Explore')], 'real');
    const at = sceneAt(two, two.events[4].t + 0.5).toolCalls;
    expect(at.find((c) => c.agent === 'Explore')).toHaveProperty('gate', 'held');
    expect(at.find((c) => c.agent === 'main')).not.toHaveProperty('gate');
  });

  it('works slowed down too', () => {
    const slow = scriptFromRun(run, 'watch');
    const stop = slow.events[4].t;
    expect(sceneAt(slow, stop - 0.1).toolCalls.find((c) => c.tool === 'Bash')).toHaveProperty('gate', 'held');
    expect(sceneAt(slow, stop + 0.5).toolCalls.find((c) => c.tool === 'Bash')).toHaveProperty('gate', 'refused');
  });

  it('names a refused tool that is not on the ring, at the gate', () => {
    const off = scriptFromRun([...start, call(3, 'WebSearch'), denied(6, 'WebSearch')], 'real');
    const tag = sceneLabels(sceneAt(off, off.events[3].t + 0.5), off.layout).find((l) => l.text === 'WebSearch')!;
    const ring = gateRing(frameOf(off.layout, 'claude')!);
    expect(tag.anchor[1]).toBeCloseTo(ring.y);
    expect(Math.hypot(tag.anchor[0] - ring.centre[0], tag.anchor[2] - ring.centre[1])).toBeCloseTo(ring.radius);
  });
});

it('every call passes the gate on its ring, wherever its agent stands', () => {
  const { layout } = scriptFromRun(run, 'real');
  const frame = frameOf(layout, 'claude')!;
  const ring = gateRing(frame);
  for (const tool of [[6, 2.6, 0], [0, 2.6, -6], [-3, 0, 2]] as const) {
    const at = gatePoint(frame, tool);
    expect(at[1]).toBe(ring.y);
    expect(Math.hypot(at[0] - ring.centre[0], at[2] - ring.centre[1])).toBeCloseTo(ring.radius);
  }
});
