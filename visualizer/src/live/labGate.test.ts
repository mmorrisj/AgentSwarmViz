import { describe, expect, it } from 'vitest';
import contractText from '../../../labkit/tests/contract.jsonl?raw';
import { gatedCall } from '../scene/gatedCall';
import { formsSeen } from '../timeline/forms';
import { sceneAt } from '../timeline/sceneAt';
import { captionFor } from './captions';
import { openingPace, stillGoing } from './opening';
import { aboutRun } from './about';
import { parseRunLine, type RunEvent } from './runEvents';
import { scriptFromRun } from './runScript';

/** What lab 10 records: a harness with a gate that knows both what it allowed and what it refused. */
const lines = contractText.trim().split('\n').slice(-6);
const peer = '{"ts":101,"type":"agent_spawned","agent":"peer","budget":500}';
const run: RunEvent[] = [lines[0], peer, ...lines.slice(1)].map((l) => {
  const parsed = parseRunLine(l);
  if (!parsed.ok) throw new Error(parsed.problem);
  return parsed.event;
});

const event = (o: object): RunEvent => {
  const parsed = parseRunLine(JSON.stringify(o));
  if (!parsed.ok) throw new Error(parsed.problem);
  return parsed.event;
};

describe('a lab run with a gate', () => {
  const script = scriptFromRun(run);
  const [allowed, held, refused] = script.events.slice(3);

  it('draws the harness and names what its gate checks', () => {
    expect(sceneAt(script, 1.5).harnesses[0]).toMatchObject({ label: "Lab assistant", gate: 'my-rules.txt' });
  });

  it('lights the gate for a call that it says it allowed', () => {
    expect(sceneAt(script, allowed.t + 0.3).toolCalls).toMatchObject([{ tool: 'search', gate: 'allowed' }]);
    const lit = Array.from({ length: 60 }, (_, i) => sceneAt(script, allowed.t + i * 0.05).toolCalls[0]).filter((c) => c && gatedCall('allowed', c.progress, 0.5).mark === 'lit');
    expect(lit.length * 0.05, 'seconds the gate stays lit').toBeGreaterThan(0.3);
    expect(captionFor(run[3].body)).toBe('The gate allows this call, so peer uses the tool search.');
  });

  it('never says that a refused call used its tool', () => {
    const at = script.events.indexOf(held);
    expect(script.steps[at].caption).toBe('peer asks to use the tool delete.');
    expect(script.list.map((s) => s.text).join(' ')).not.toContain('peer uses the tool delete');
    expect(script.steps[at].notice).toBe('peer works by itself, with no subagents.');
  });

  it('gives no notice that only repeats the caption', () => {
    const last: RunEvent[] = [...run, event({ ts: 200, type: 'agent_finished', agent: 'peer' })];
    const { steps } = scriptFromRun(last);
    expect(steps[1]).toMatchObject({ caption: 'peer starts.' });
    expect(steps[1].notice).toBeUndefined();
    expect(steps[steps.length - 1]).toMatchObject({ caption: 'peer has finished.' });
    expect(steps[steps.length - 1].notice).toBeUndefined();
  });

  it('says that what the agent reads after a refusal is the reason', () => {
    const upTo = run.slice(0, run.findIndex((e) => e.body.type === 'tool_failed') + 1);
    const { steps } = scriptFromRun([...upTo, event({ ts: 150, type: 'context_changed', agent: 'peer', delta: 10 })]);
    expect(steps[steps.length - 1].notice).toBe('The reason for the refusal goes back to peer, which decides what to try next.');
  });

  it('holds and then refuses a call as a real session does', () => {
    expect(sceneAt(script, held.t + 0.3).toolCalls).toMatchObject([{ tool: 'delete', gate: 'held' }]);
    expect(sceneAt(script, refused.t + 0.3).toolCalls).toMatchObject([{ tool: 'delete', gate: 'refused' }]);
    expect(formsSeen(script.events, refused.t)).toEqual(expect.arrayContaining(['gate', 'refused']));
  });

  it('is not taken for a Claude Code session', () => {
    expect(stillGoing(run)).toBe(false);
    expect(openingPace(run)).toBe('watch');
    expect(aboutRun(run)).toContain('your own run');
  });

  it('believes no other word from a run about its gate', () => {
    expect(parseRunLine('{"ts":1,"type":"tool_call","agent":"a","tool":"x","gate":"asked"}').ok).toBe(false);
  });
});
