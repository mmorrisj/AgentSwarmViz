import { describe, expect, it } from 'vitest';
import { calmScene } from '../timeline/reducedMotion';
import { sceneAt } from '../timeline/sceneAt';
import { formsSeen } from '../timeline/forms';
import { sceneLabels } from '../scene/sceneLabels';
import { captionFor } from './captions';
import { parseRunLine, type RunEvent } from './runEvents';
import { scriptFromRun } from './runScript';

const lines = [
  '{"ts":1,"type":"harness_started","harness":"claude","label":"Claude Code","caller":"you","machine":"this computer","tools":["Read","Bash"]}',
  '{"ts":1,"type":"agent_spawned","agent":"main","orchestrator":true,"budget":500}',
  '{"ts":2,"type":"agent_status_changed","agent":"main","status":"working"}',
  '{"ts":3,"type":"tool_call","agent":"main","tool":"Bash"}',
  '{"ts":4,"type":"tool_failed","agent":"main","tool":"Bash","why":"error","code":1}',
  '{"ts":7,"type":"failure","agent":"main","error":"rate_limit"}',
  '{"ts":12,"type":"agent_status_changed","agent":"main","status":"working"}',
];
const read = (line: string): RunEvent => {
  const parsed = parseRunLine(line);
  if (!parsed.ok) throw new Error(parsed.problem);
  return parsed.event;
};
const run = lines.map(read);

describe('errors in a recorded session', () => {
  it('reads what the bridge writes, and refuses a reason it does not know', () => {
    expect(run[4].body).toEqual({ type: 'tool_failed', agent: 'main', tool: 'Bash', why: 'error', code: 1 });
    expect(run[5].body).toEqual({ type: 'failure', agent: 'main', error: 'rate_limit' });
    expect(parseRunLine('{"ts":4,"type":"tool_failed","agent":"main","tool":"Bash","why":"moonlight"}').ok).toBe(false);
  });

  it('says in plain words what went wrong', () => {
    const say = (line: string) => captionFor(read(line).body);
    expect(say(lines[4])).toBe('Bash fails for main with exit code 1. main sees the error and decides what to do next.');
    expect(say('{"ts":4,"type":"tool_failed","agent":"main","tool":"Read","why":"error"}')).toMatch(/^Read fails for main\. /);
    expect(say('{"ts":4,"type":"tool_failed","agent":"main","tool":"Read","why":"interrupted"}')).toBe('Read is interrupted before it finishes its work for main.');
    expect(say('{"ts":4,"type":"tool_failed","agent":"main","tool":"Bash","why":"denied"}')).toBe('main is not allowed to use Bash this time, so the call does not run.');
    expect(say(lines[5])).toBe("main's turn ends early: a usage or rate limit was reached.");
    expect(say('{"ts":4,"type":"failure","agent":"main","error":"something_new"}')).toBe("main's turn ends early: something went wrong that Claude Code could not name.");
    expect(say('{"ts":4,"type":"failure","agent":"w1"}')).toBe('w1 fails.');
  });

  it('says what a page error means', () => {
    const say = (http: number) => captionFor(read(`{"ts":4,"type":"tool_failed","agent":"main","tool":"WebFetch","why":"error","http":${http}}`).body);
    expect(say(404)).toBe('WebFetch fails for main: the page was not found (404). main sees the error and decides what to do next.');
    expect(say(403)).toContain(': the site refused access (403). ');
    expect(say(429)).toContain(': the site is getting too many requests (429). ');
    expect(say(503)).toContain(': the site had a problem of its own (503). ');
    expect(say(418)).toContain(': the site answered with an error (418). ');
  });

  it('shows the failure at the tool for a moment, and leaves the agent working', () => {
    for (const pace of ['real', 'watch'] as const) {
      const script = scriptFromRun(run, pace);
      const failed = script.events.find((e) => e.type === 'tool_failed')!;
      const scene = sceneAt(script, failed.t + 0.3);
      expect(scene.effects).toMatchObject([{ kind: 'tool_failed', agent: 'main', tool: 'Bash', why: 'error' }]);
      expect(scene.agents[0].status).toBe('working');
      expect(calmScene(scene).effects[0].calm).toBe(true);
      expect(sceneAt(script, failed.t + 2.5).effects.filter((e) => e.kind === 'tool_failed')).toEqual([]);
    }
  });

  it('names a failed tool that is not on the ring, while its pieces show', () => {
    const off = [...lines.slice(0, 3), '{"ts":3,"type":"tool_call","agent":"main","tool":"ToolSearch"}', '{"ts":5,"type":"tool_failed","agent":"main","tool":"ToolSearch","why":"error"}'];
    const script = scriptFromRun(off.map(read), 'real');
    const named = (t: number) => sceneLabels(sceneAt(script, t), script.layout).filter((l) => l.text === 'ToolSearch').length;
    const failed = script.events.at(-1)!.t;
    expect([named(failed - 0.5), named(failed + 0.5), named(failed + 2.5)]).toEqual([0, 1, 0]);
  });

  it('puts the agent in error when its turn fails, until it works again', () => {
    const script = scriptFromRun(run, 'real');
    const at = (type: string) => script.events.filter((e) => e.type === type).at(-1)!.t;
    expect(sceneAt(script, at('failure') + 0.1).agents[0].status).toBe('error');
    expect(sceneAt(script, at('agent_status_changed') + 0.1).agents[0].status).toBe('working');
  });

  it('marks the steps where something went wrong, and names the moment', () => {
    const script = scriptFromRun(run, 'real');
    expect(script.list.map((step) => step.wrong)).toEqual([false, false, false, true, true, false]);
    expect(script.phases[4]).toBe('Tool failed');
    expect(script.phases[5]).toBe('Turn failed');
  });

  it('adds failure to the legend once a tool has failed', () => {
    const script = scriptFromRun(run, 'real');
    const t = script.events[4].t;
    expect(formsSeen(script.events, t - 0.01)).not.toContain('failure');
    expect(formsSeen(script.events, t)).toContain('failure');
  });
});
