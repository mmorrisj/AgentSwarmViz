import { describe, expect, it } from 'vitest';
// The same file the lab kit's own tests check its output against.
import contractText from '../../../labkit/tests/contract.jsonl?raw';
import claudeSessionText from '../../../labkit/sample/claude-session/run.jsonl?raw';
import type { TimelineEvent } from '../lessons/types';
import { view } from '../lessons/views';
import { sizes, timings } from '../theme';
import { sceneAt } from '../timeline/sceneAt';
import { calmScene } from '../timeline/reducedMotion';
import { validateScript } from '../timeline/validate';
import { captionFor } from './captions';
import { DEFAULT_BUDGET, frameAgents, layoutRun, slotOffset } from './layout';
import { paceRun } from './pace';
import { LESSON_ONLY, parseRunLine, type EventBody, type RunEvent } from './runEvents';
import { RECORDED_SESSION, RECORDED_SESSIONS, recordedSeconds } from './recordedSession';
import { runPhases } from './runPhases';
import { blurred, scriptFromRun } from './runScript';
import { emptyStream, runsFromResponse, streamReducer } from './stream';

const contract = contractText.trim().split('\n');

const at = (ts: number, body: EventBody, extra: Partial<RunEvent> = {}): RunEvent => ({ ts, body, ...extra });
const spawn = (ts: number, agent: string, parent?: string, extra: Partial<RunEvent> = {}) =>
  at(ts, parent === undefined ? { type: 'agent_spawned', agent } : { type: 'agent_spawned', agent, parent }, extra);

describe('parseRunLine', () => {
  it('reads every line the lab kit writes', () => {
    const parsed = contract.map(parseRunLine);
    expect(parsed.every((p) => p.ok)).toBe(true);
    const first = parsed[0];
    expect(first.ok && first.event).toEqual({ ts: 100, body: { type: 'agent_spawned', agent: 'lead' }, budget: 400, orchestrator: true });
    const result = parsed[5];
    expect(result.ok && result.event.body).toEqual({ type: 'result_returned', from: 'w1', to: 'lead', tokens: 2, rawTokens: 300 });
  });

  it('reports a line it cannot use, and never throws', () => {
    const bad = ['', 'not json', '[]', 'null', '{"type":"party","ts":1}', '{"type":"brief_sent","ts":1,"from":"a","to":"b"}', '{"type":"agent_spawned","agent":"a"}', '{"type":"agent_status_changed","ts":1,"agent":"a","status":"asleep"}', '{"type":"conflict","ts":1,"agents":["a"],"key":"k"}', '{"type":"toString","ts":1}'];
    for (const line of bad) {
      const parsed = parseRunLine(line);
      expect(parsed.ok, line).toBe(false);
      expect(!parsed.ok && parsed.problem.length > 0).toBe(true);
    }
  });

  it('keeps only the fields the timeline knows', () => {
    const parsed = parseRunLine('{"ts":1,"type":"failure","agent":"a","t":99,"duration":50,"extra":true}');
    expect(parsed.ok && parsed.event.body).toEqual({ type: 'failure', agent: 'a' });
  });
});

describe('paceRun', () => {
  const { stagger, maxGap, leadIn } = timings.live;

  it('spreads out events that were recorded in the same instant', () => {
    const times = paceRun([spawn(5, 'a'), spawn(5, 'b'), spawn(5.001, 'c')]);
    expect(times[0]).toBe(leadIn);
    expect(times[1] - times[0]).toBeCloseTo(stagger);
    expect(times[2] - times[1]).toBeCloseTo(stagger);
  });

  it('keeps a real gap that is easy to follow, and shortens a long wait', () => {
    const times = paceRun([spawn(0, 'a'), spawn(2, 'b'), spawn(600, 'c')]);
    expect(times[1] - times[0]).toBeCloseTo(2);
    expect(times[2] - times[1]).toBeCloseTo(maxGap);
  });

  it('does not let an agent answer before its brief has arrived', () => {
    const run = [spawn(0, 'lead'), spawn(0, 'w', 'lead'), at(0, { type: 'brief_sent', from: 'lead', to: 'w', tokens: 5 }), at(0, { type: 'result_returned', from: 'w', to: 'lead', tokens: 5 })];
    const times = paceRun(run);
    expect(times[3]).toBeGreaterThanOrEqual(times[2] + timings.travel.brief_sent);
  });

  it('lets an orchestrator send briefs close together, so a fan-out looks like one', () => {
    const run = [spawn(0, 'lead'), spawn(0, 'a', 'lead'), spawn(0, 'b', 'lead'), at(1, { type: 'brief_sent', from: 'lead', to: 'a', tokens: 5 }), at(1, { type: 'brief_sent', from: 'lead', to: 'b', tokens: 5 })];
    const times = paceRun(run);
    expect(times[4] - times[3]).toBeCloseTo(stagger);
  });

  it('never changes earlier times when a run grows', () => {
    const run = contract.map(parseRunLine).flatMap((p) => (p.ok ? [p.event] : []));
    const whole = paceRun(run);
    for (let n = 1; n <= run.length; n++) expect(paceRun(run.slice(0, n))).toEqual(whole.slice(0, n));
    for (let i = 1; i < whole.length; i++) expect(whole[i]).toBeGreaterThan(whole[i - 1]);
  });

  it('copes with a clock that went backwards', () => {
    const times = paceRun([spawn(10, 'a'), spawn(3, 'b')]);
    expect(times[1] - times[0]).toBeCloseTo(stagger);
  });
});

describe('layoutRun', () => {
  it('puts the first two subagents front left and front right of their parent', () => {
    const { agents } = layoutRun([spawn(0, 'lead', undefined, { orchestrator: true, budget: 300 }), spawn(0, 'w1', 'lead'), spawn(0, 'w2', 'lead')]);
    const [lead, w1, w2] = agents;
    expect(lead).toEqual({ id: 'lead', name: 'lead', position: [0, 0, 0], contextBudget: 300, orchestrator: true });
    expect(w1.position[0]).toBeLessThan(0);
    expect(w2.position[0]).toBeCloseTo(-w1.position[0]);
    expect(w1.position[2]).toBeGreaterThan(0);
    expect(w2.position[2]).toBeCloseTo(w1.position[2]);
    expect(w1.contextBudget).toBe(DEFAULT_BUDGET);
  });

  it('never moves an agent when more join', () => {
    const run = [spawn(0, 'lead'), ...Array.from({ length: 14 }, (_, i) => spawn(0, `w${i}`, 'lead')), spawn(0, 'peer'), spawn(0, 'deep', 'w0')];
    const whole = layoutRun(run).agents;
    for (let n = 1; n <= run.length; n++) expect(layoutRun(run.slice(0, n)).agents).toEqual(whole.slice(0, n));
  });

  it('gives every agent its own place', () => {
    const run = [spawn(0, 'lead'), ...Array.from({ length: 18 }, (_, i) => spawn(0, `w${i}`, 'lead'))];
    const { agents } = layoutRun(run);
    for (const a of agents) {
      for (const b of agents) {
        if (a === b) continue;
        expect(Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]), `${a.id} and ${b.id}`).toBeGreaterThan(2.5);
      }
    }
  });

  it('stands agents with no parent in a row, left to right', () => {
    const { agents } = layoutRun([spawn(0, 'a'), spawn(0, 'b'), spawn(0, 'c')]);
    expect(agents.map((a) => a.position)).toEqual([[0, 0, 0], [sizes.live.rootSpacing, 0, 0], [2 * sizes.live.rootSpacing, 0, 0]]);
  });

  it('fills the first ring before starting a wider one', () => {
    const near = Math.hypot(...slotOffset(sizes.live.perRing - 1, 1));
    const far = Math.hypot(...slotOffset(sizes.live.perRing, 1));
    expect(near).toBeCloseTo(1);
    expect(far).toBeGreaterThan(1);
  });

  it('frames one agent closely and a wide team from further back', () => {
    const one = layoutRun([spawn(0, 'a')]).agents;
    const team = layoutRun([spawn(0, 'a'), spawn(0, 'b'), spawn(0, 'c'), spawn(0, 'd')]).agents;
    const close = frameAgents(one, view);
    const wide = frameAgents(team, view);
    expect(close.target[0]).toBe(0);
    expect(wide.target[0]).toBeCloseTo(1.5 * sizes.live.rootSpacing);
    expect(wide.position[2] - wide.target[2]).toBeGreaterThan(close.position[2] - close.target[2]);
    expect(frameAgents([], view)).toEqual(view(0, 0, sizes.live.camera.min));
  });
});

describe('captionFor', () => {
  const bodies: EventBody[] = [
    { type: 'agent_spawned', agent: 'a' },
    { type: 'agent_spawned', agent: 'a', parent: 'b' },
    { type: 'agent_status_changed', agent: 'a', status: 'idle' },
    { type: 'brief_sent', from: 'a', to: 'b', tokens: 1 },
    { type: 'result_returned', from: 'a', to: 'b', tokens: 3 },
    { type: 'result_returned', from: 'a', to: 'b', tokens: 3, rawTokens: 90 },
    { type: 'message_sent', from: 'a', to: 'b', tokens: 3 },
    { type: 'handoff', to: 'b' },
    { type: 'handoff', from: 'a', to: 'b' },
    { type: 'tool_call', agent: 'a', tool: 'search' },
    { type: 'context_changed', agent: 'a', delta: 40 },
    { type: 'context_changed', agent: 'a', delta: -40 },
    { type: 'memory_write', agent: 'a', key: 'plan' },
    { type: 'memory_read', agent: 'a', key: 'plan' },
    { type: 'conflict', agents: ['a', 'b'], key: 'plan' },
    { type: 'failure', agent: 'a' },
    { type: 'retry', agent: 'a', attempt: 2 },
    { type: 'agent_finished', agent: 'a' },
    { type: 'agent_finished', agent: 'a', ok: false },
  ];

  it('writes one or two plain sentences for every kind of event', () => {
    for (const body of bodies) {
      const caption = captionFor(body);
      expect(caption, body.type).toMatch(/^[a-z].*\.$/);
      expect(caption.split('. ').length, caption).toBeLessThanOrEqual(2);
      expect(caption).not.toMatch(/undefined|NaN/);
    }
  });

  it('says the numbers, with the right word for one', () => {
    expect(captionFor(bodies[3])).toBe('a sends a brief of 1 token to b.');
    expect(captionFor(bodies[5])).toBe('a sums up 90 tokens of work in 3 tokens and returns that to b.');
    expect(captionFor(bodies[0], true)).toContain('orchestrator');
  });
});

describe('scriptFromRun', () => {
  // The first eight lines are one small team from start to finish.
  const run = contract.slice(0, 8).map(parseRunLine).flatMap((p) => (p.ok ? [p.event] : []));
  const whole = contract.map(parseRunLine).flatMap((p) => (p.ok ? [p.event] : []));

  it('makes a script the timeline accepts and draws', () => {
    const script = scriptFromRun(run);
    expect(script.dropped).toBe(0);
    expect(script.steps).toHaveLength(run.length);
    expect(validateScript({ ...script, id: 'run', title: 'Run', principle: 'p.', takeaway: 't.' })).toEqual([]);
    const end = sceneAt(script, script.duration);
    expect(end.agents.map((a) => [a.id, a.status])).toEqual([['lead', 'error'], ['w1', 'done']]);
    expect(end.tokens.total).toBe(6 + 3 + 2);
    expect(end.packets).toEqual([]);
  });

  it('draws every kind of event the lab kit can record', () => {
    const script = scriptFromRun(whole);
    expect(script.dropped).toBe(0);
    // A lesson says what its gate decides about every call. A run says only what was recorded (see gate.test.ts).
    expect(validateScript({ ...script, id: 'run', title: 'Run', principle: 'p.', takeaway: 't.' }).filter((problem) => !/so say what it decides|only for recorded runs/.test(problem))).toEqual([]);
    const end = sceneAt(script, script.duration);
    expect(end.baton?.holder).toBe('peer');
    expect(end.memory).toEqual({ visible: true, entries: [{ key: 'findings', writer: 'w1', conflicted: true }] });
    expect(end.tools).toEqual(['search', 'delete']);
    expect(end.agents.find((a) => a.id === 'w1')?.retries).toBe(2);
    expect(script.steps.map((step) => step.caption)).toContain('w1 and peer both write the note findings at the same moment, and their writes collide.');
  });

  it('leaves room at the end for the last event to finish', () => {
    const script = scriptFromRun(run);
    const last = script.events[script.events.length - 1];
    expect(script.duration).toBeCloseTo(last.t + timings.live.maxGap);
    // Only events a lab run can record matter here; lesson-only ones never appear in a run.
    const labTravel = Object.entries(timings.travel).filter(([type]) => !(LESSON_ONLY as readonly string[]).includes(type));
    expect(timings.live.maxGap).toBeGreaterThan(Math.max(...labTravel.map(([, seconds]) => seconds)));
  });

  it('draws a lap of the loop before an action, as the lessons do', () => {
    const script = scriptFromRun([spawn(0, 'a'), at(5, { type: 'tool_call', agent: 'a', tool: 'search' })]);
    const call = script.events.find((e) => e.type === 'tool_call')!;
    expect(sceneAt(script, call.t - 0.5).turns.map((turn) => turn.agent)).toEqual(['a']);
    expect(sceneAt(script, call.t + 0.5).turns).toEqual([]);
  });

  it('is empty for an empty run', () => {
    expect(scriptFromRun([])).toEqual({ layout: { agents: [], memoryDrop: sizes.live.memoryDrop, actionLaps: true }, events: [], steps: [], duration: 0, dropped: 0, list: [], phases: [] });
  });

  it('stays the same for the events already shown when a run grows', () => {
    const whole = scriptFromRun(run);
    for (let n = 1; n <= run.length; n++) {
      const part = scriptFromRun(run.slice(0, n));
      expect(part.events).toEqual(whole.events.slice(0, n));
      expect(part.steps).toEqual(whole.steps.slice(0, n));
    }
  });

  it('drops events about agents that never started, and counts them', () => {
    const script = scriptFromRun([spawn(0, 'a'), at(1, { type: 'failure', agent: 'ghost' }), spawn(2, 'a'), spawn(3, 'b', 'ghost'), at(4, { type: 'failure', agent: 'a' })]);
    expect(script.events.map((e: TimelineEvent) => e.type)).toEqual(['agent_spawned', 'failure']);
    expect(script.dropped).toBe(3);
  });

  it('points out the moment an agent goes over its budget, once', () => {
    const script = scriptFromRun([
      spawn(0, 'a', undefined, { budget: 100 }),
      at(1, { type: 'context_changed', agent: 'a', delta: 80 }),
      at(2, { type: 'context_changed', agent: 'a', delta: 80 }),
      at(3, { type: 'context_changed', agent: 'a', delta: 80 }),
    ]);
    expect(script.steps.map((s) => s.notice !== undefined)).toEqual([false, false, true, false]);
    expect(script.steps[2].notice).toBe('a now holds 160 tokens, which is more than its budget of 100. Its ring overflows.');
  });

  it('does not say a result has arrived while it is still on its way', () => {
    const script = scriptFromRun([spawn(0, 'lead', undefined, { budget: 10 }), spawn(0, 'w', 'lead'), at(1, { type: 'result_returned', from: 'w', to: 'lead', tokens: 50 })]);
    expect(script.steps[2].notice).toBe('When this arrives, lead holds 50 tokens, which is more than its budget of 10. Its ring overflows.');
  });

  it('moves the camera only when the team grows', () => {
    const script = scriptFromRun(run);
    expect(script.steps[0].camera).not.toEqual(script.steps[1].camera);
    for (let i = 2; i < script.steps.length; i++) expect(script.steps[i].camera).toEqual(script.steps[1].camera);
  });
});

describe('streamReducer', () => {
  it('gathers events and counts lines it could not read', () => {
    let s = streamReducer(emptyStream, { type: 'opened' });
    s = streamReducer(s, { type: 'lines', lines: [contract[0], 'broken', contract[1]] });
    expect(s.state).toBe('live');
    expect(s.events).toHaveLength(2);
    expect(s.skipped).toBe(1);
    expect(s.generation).toBe(0);
  });

  it('starts clean when the run starts again or the connection comes back', () => {
    let s = streamReducer(emptyStream, { type: 'opened' });
    s = streamReducer(s, { type: 'lines', lines: [contract[0]] });
    const again = streamReducer(s, { type: 'reset' });
    expect(again.events).toEqual([]);
    expect(again.generation).toBe(1);
    const lost = streamReducer(s, { type: 'lost' });
    expect(lost.state).toBe('lost');
    expect(lost.events).toHaveLength(1);
    const back = streamReducer(lost, { type: 'opened' });
    expect(back.events).toEqual([]);
    expect(back.generation).toBe(1);
  });
});

describe('runsFromResponse', () => {
  it('reads the list of runs and leaves out anything odd', () => {
    expect(runsFromResponse([{ name: 'lab-1', events: 4, modified: 10, current: true }, { name: '../x' }, 7, null, { name: 'b' }])).toEqual([
      { name: 'lab-1', events: 4, modified: 10, current: true },
      { name: 'b', events: 0, modified: 0, current: false },
    ]);
    expect(runsFromResponse({ problem: 'no' })).toEqual([]);
    expect(runsFromResponse('<html>')).toEqual([]);
  });
});

describe('lines that are only for swarm report', () => {
  it('are left out without being called broken', () => {
    const s = streamReducer(emptyStream, { type: 'lines', lines: [contract[0], '{"ts":2,"type":"tool_finished","agent":"main","tool":"Bash","ms":850}', 'broken'] });
    expect([s.events.length, s.skipped]).toEqual([1, 1]);
  });
});

describe('a recorded real Claude Code session', () => {
  const parsed = claudeSessionText.trim().split('\n').map(parseRunLine);
  const run = parsed.flatMap((p) => (p.ok ? [p.event] : []));

  it('is written in the run format, every line of it', () => {
    // How long a tool took is for swarm report: left out of the picture, but not a broken line.
    expect(parsed.filter((p) => !p.ok && !p.quiet)).toEqual([]);
  });

  it('plays at the times it was recorded with pace=real, and is re-spaced without it', () => {
    const real = scriptFromRun(run, 'real');
    const first = run[0].ts;
    real.events.forEach((event, i) => expect(event.t).toBeCloseTo(timings.live.leadIn + run[i].ts - first, 6));
    const watched = scriptFromRun(run);
    expect(watched.events[watched.events.length - 1].t).toBeGreaterThan(real.events[real.events.length - 1].t);
  });

  it('fires briefs, results and messages along their line at real speed, and only then', () => {
    const real = scriptFromRun(run, 'real');
    expect(real.layout.pulses).toBe(true);
    const sent = real.events.filter((e) => e.type === 'brief_sent' || e.type === 'result_returned');
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.every((e) => 'duration' in e && e.duration === timings.pulse.travel)).toBe(true);
    const watched = scriptFromRun(run);
    expect(watched.layout.pulses).toBeUndefined();
    expect(watched.events.some((e) => 'duration' in e && e.duration !== undefined)).toBe(false);
  });

  it('says on every step when it really happened', () => {
    const steps = scriptFromRun(run, 'real').steps;
    expect(steps[0].notice).toBe('The harness starts and waits for a request. Recorded at +0.000 s.');
    expect(steps.every((step) => /(^| )Recorded at \+\d+\.\d{3} s\.$/.test(step.notice ?? ''))).toBe(true);
    expect(scriptFromRun(run).steps.some((step) => step.notice?.includes('Recorded at'))).toBe(false);
  });

  it('shows both subagents at work under the main agent at the same time', () => {
    const script = scriptFromRun(run, 'real');
    const scene = sceneAt(script, timings.live.leadIn + 5);
    const working = scene.agents.filter((a) => a.status === 'working').map((a) => a.id);
    expect(working.sort()).toEqual(['code-counter', 'doc-reader']);
    expect(scene.tethers).toEqual(expect.arrayContaining([{ parent: 'main', child: 'code-counter' }, { parent: 'main', child: 'doc-reader' }]));
  });

  it('draws the whole harness stack round it, fixed in place, with the tools in a set order', () => {
    const { layout } = scriptFromRun(run, 'real');
    const harness = layout.harnesses?.[0];
    expect(harness).toMatchObject({ id: 'claude', label: 'Claude Code', caller: { kind: 'person', name: 'you' }, machine: 'this computer', access: false, ports: true });
    expect(harness?.shelf?.map((item) => item.name)).toEqual(['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash', 'WebFetch', 'WebSearch', 'Agent']);
    expect(harness?.around).toEqual(['main', 'code-counter', 'doc-reader']);
    // The frame is the same however many agents have joined.
    const early = scriptFromRun(run.slice(0, 3), 'real').layout.harnesses?.[0];
    expect(early?.extent).toEqual(harness?.extent);
  });

  it('brings the request in through the screen and sends each reply out, shown as bars, not words', () => {
    const script = scriptFromRun(run, 'real');
    const request = script.events.find((e) => e.type === 'request_received');
    expect(request && 'text' in request && request.text).toBe(blurred(66, sizes.live.requestChars));
    const screen = sceneAt(script, script.duration).harnesses[0].screen;
    expect(screen.map((line) => line.who)).toEqual(['caller', 'agent', 'agent', 'agent']);
    expect(screen.every((line) => /^x+( x+)*$/.test(line.text))).toBe(true);
  });

  it('lifts the camera to show the stack', () => {
    const lifted = scriptFromRun(run, 'real').steps[1].camera!;
    const flat = scriptFromRun(run.filter((e) => e.body.type !== 'harness_started'), 'real').steps[0].camera!;
    expect(lifted.target[1]).toBeGreaterThan(flat.target[1]);
  });
});

describe('blurred screen text', () => {
  it('has the right number of words, up to its limit, and never more characters than allowed', () => {
    expect(blurred(3, 100).split(' ')).toHaveLength(3);
    expect(blurred(500, 44).length).toBeLessThanOrEqual(44);
    expect(blurred(0, 44).length).toBeGreaterThan(0);
  });
});

describe('a harness line in a run file', () => {
  it('carries the stack to draw', () => {
    const parsed = parseRunLine('{"ts":1,"type":"harness_started","harness":"claude","label":"Claude Code","caller":"you","machine":"this computer","tools":["Read","Bash"]}');
    expect(parsed).toEqual({ ok: true, event: { ts: 1, body: { type: 'harness_started', harness: 'claude' }, harness: { label: 'Claude Code', caller: 'you', machine: 'this computer', tools: ['Read', 'Bash'] } } });
  });

  it('is still a lesson-only event when it is a lap of the loop or a grant', () => {
    expect(parseRunLine('{"ts":1,"type":"agent_turn","agent":"a"}').ok).toBe(false);
  });
});

describe('the recorded session built into the viewer', () => {
  it('is the whole sample, every line there is to draw, about 13 seconds long', () => {
    const drawn = claudeSessionText.trim().split('\n').filter((line) => !line.includes('"type":"tool_finished"'));
    expect(RECORDED_SESSION.events).toHaveLength(drawn.length);
    expect(recordedSeconds(RECORDED_SESSION.events)).toBeCloseTo(12.956, 3);
  });

  it('plays with every layer at real speed, needing no lab kit', () => {
    const script = scriptFromRun(RECORDED_SESSION.events, 'real');
    expect(script.layout.harnesses).toHaveLength(1);
    expect(script.layout.pulses).toBe(true);
    expect(script.dropped).toBe(0);
  });
});

describe('the step list of a run', () => {
  const run = RECORDED_SESSION.events;
  const list = scriptFromRun(run, 'real').list;

  it('makes one numbered step of the events recorded at the same moment', () => {
    expect(list.map((s) => s.first)).toEqual([...list.map((s) => s.first)].sort((a, b) => a - b));
    expect(list.length).toBeLessThan(run.length);
    expect(list[0].text).toBe('Claude Code starts, with main as its main agent.');
  });

  it('says a subagent starting and its brief in one sentence, and a result with its finish', () => {
    expect(list.map((s) => s.text)).toContain('main starts code-counter and sends it a brief of 35 tokens.');
    expect(list.map((s) => s.text)).toContain('doc-reader sends main its result, 60 tokens, and finishes.');
  });

  it('keeps when each step was recorded and when it plays', () => {
    const start = list.find((s) => s.text.startsWith('main starts code-counter'))!;
    expect(start.recorded).toBeCloseTo(2.181, 3);
    expect(start.at).toBeCloseTo(timings.live.leadIn + 2.181, 3);
    const times = list.map((s) => s.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('does not change the steps already made as a run grows', () => {
    const early = scriptFromRun(run.slice(0, 12), 'real').list;
    expect(list.slice(0, early.length - 1)).toEqual(early.slice(0, -1));
  });
});

describe('the approach a run is taking', () => {
  const fanout = RECORDED_SESSIONS.find((s) => s.name === 'claude-fanout')!;
  const labels = (events: readonly RunEvent[]) => runPhases(events.map((e) => e.body)).map((p) => p.label);
  const order = (seen: readonly string[]) => seen.filter((label, i) => label !== seen[i - 1]);

  it('goes from the request through fan-out, work in parallel and fan-in to the answer', () => {
    const seen = order(labels(fanout.events));
    for (const label of ['Request', 'Fan-out', 'In parallel', 'Fan-in', 'Answer']) expect(seen).toContain(label);
    expect(seen.indexOf('Fan-out')).toBeLessThan(seen.indexOf('Fan-in'));
    expect(seen.lastIndexOf('Fan-in')).toBeLessThan(seen.lastIndexOf('Answer'));
  });

  it('counts the subagents as they fan out and as they report back', () => {
    const explained = runPhases(fanout.events.map((e) => e.body)).map((p) => p.explain);
    expect(explained).toContain('main hands part of the job to a subagent (4 subagents so far).');
    expect(explained).toContain('Results come back to main as each subagent finishes (4 of 4 subagents).');
    expect(explained).toContain('check-delta is done. Every subagent has now reported back.');
  });

  it('names an agent working with no subagents as working alone, and a single subagent as delegated', () => {
    const at = (ts: number, body: EventBody): RunEvent => ({ ts, body });
    const seen = labels([
      at(0, { type: 'agent_spawned', agent: 'a' }),
      at(1, { type: 'tool_call', agent: 'a', tool: 'Read' }),
      at(2, { type: 'agent_spawned', agent: 'b', parent: 'a' }),
      at(3, { type: 'tool_call', agent: 'b', tool: 'Read' }),
      at(4, { type: 'result_returned', from: 'b', to: 'a', tokens: 5 }),
      at(5, { type: 'agent_finished', agent: 'b' }),
      at(6, { type: 'tool_call', agent: 'a', tool: 'Read' }),
    ]);
    expect(seen).toEqual(['Start', 'Working alone', 'Fan-out', 'Delegated', 'Fan-in', 'Fan-in', 'Combine']);
  });

  it('names the approach beside each step, and explains it only for a session recorded from a harness', () => {
    const real = scriptFromRun(fanout.events, 'watch');
    expect(real.phases).toHaveLength(real.steps.length);
    expect(real.steps.some((s) => s.notice?.includes('work at the same time'))).toBe(true);
    const lab = scriptFromRun(contract.map(parseRunLine).flatMap((p) => (p.ok ? [p.event] : [])));
    expect(lab.phases.length).toBe(lab.steps.length);
    expect(lab.steps.some((s) => s.notice?.includes('work at the same time'))).toBe(false);
  });

  it('gives a run with no harness only the names that need no explaining', () => {
    const at = (ts: number, body: EventBody): RunEvent => ({ ts, body });
    const lab = scriptFromRun([
      at(0, { type: 'agent_spawned', agent: 'a' }),
      at(1, { type: 'agent_status_changed', agent: 'a', status: 'working' }),
      at(2, { type: 'agent_spawned', agent: 'b', parent: 'a' }),
      at(3, { type: 'tool_call', agent: 'b', tool: 'Read' }),
      at(4, { type: 'result_returned', from: 'b', to: 'a', tokens: 5 }),
      at(5, { type: 'agent_finished', agent: 'b' }),
      at(6, { type: 'agent_status_changed', agent: 'a', status: 'idle' }),
    ]);
    expect(lab.phases).toEqual(['Start', '', 'Fan-out', '', 'Fan-in', 'Fan-in', '']);
    expect(scriptFromRun(fanout.events).phases).toContain('Planning');
  });

  it('says a lab run works in parallel only while two subagents are working, not merely started', () => {
    const at = (ts: number, body: EventBody): RunEvent => ({ ts, body });
    const working = (agent: string): EventBody => ({ type: 'agent_status_changed', agent, status: 'working' });
    const team = [at(0, { type: 'agent_spawned', agent: 'lead' }), ...['a', 'b'].map((agent, i) => at(1 + i, { type: 'agent_spawned', agent, parent: 'lead' }))];
    const done = (agent: string): EventBody => ({ type: 'agent_finished', agent });
    const serial = scriptFromRun([...team, at(3, { type: 'agent_status_changed', agent: 'lead', status: 'waiting' }), at(4, working('a')), at(5, done('a')), at(6, working('b')), at(7, done('b'))]);
    expect(serial.phases).not.toContain('In parallel');
    const together = scriptFromRun([...team, at(4, working('a')), at(5, working('b')), at(6, done('a')), at(7, done('b'))]);
    expect(together.phases[4]).toBe('In parallel');
  });

  it('says a lab run is done only when every agent has finished and none with an error', () => {
    const at = (ts: number, body: EventBody): RunEvent => ({ ts, body });
    const line = [at(0, { type: 'agent_spawned', agent: 'a' }), at(1, { type: 'agent_spawned', agent: 'b' }), at(2, { type: 'result_returned', from: 'a', to: 'b', tokens: 5 }), at(3, { type: 'agent_finished', agent: 'a' })];
    expect(scriptFromRun([...line, at(4, { type: 'agent_finished', agent: 'b' })]).phases).toEqual(['Start', 'Start', '', '', 'Done']);
    expect(scriptFromRun([...line, at(4, { type: 'agent_finished', agent: 'b', ok: false })]).phases[4]).toBe('');
  });

  it('numbers the lines of the step list as the caption numbers the events', () => {
    const { list, steps } = scriptFromRun(fanout.events);
    expect(list[0].first).toBe(1);
    list.slice(1).forEach((line, i) => expect(line.first).toBe(list[i].last + 1));
    expect(list[list.length - 1].last).toBe(steps.length);
  });

  it('builds the fan-out session in, with every line, the stack and four subagents', () => {
    expect(fanout.events.length).toBe(43);
    const script = scriptFromRun(fanout.events, 'real');
    expect(script.layout.harnesses).toHaveLength(1);
    expect(script.layout.agents.map((a) => a.id)).toEqual(['main', 'check-alpha', 'check-beta', 'check-gamma', 'check-delta']);
    expect(RECORDED_SESSIONS.every((s) => s.task.length > 0 && s.address === `?view=${s.name}`)).toBe(true);
  });
});


describe('a live Claude Code session in real tokens', () => {
  const C = 'claude';
  const session = [
    at(0, { type: 'harness_started', harness: C }, { harness: { label: 'Claude Code', caller: 'you', tools: ['Read', 'Agent'] } }),
    spawn(0, 'main', undefined, { budget: DEFAULT_BUDGET, orchestrator: true }),
    at(1, { type: 'request_received', harness: C, agent: 'main', tokens: 30 }),
    at(1, { type: 'agent_status_changed', agent: 'main', status: 'working' }),
    at(2, { type: 'context_changed', agent: 'main', delta: 31970, measured: 32000 }, { budget: 1000000 }),
    at(2, { type: 'tool_call', agent: 'main', tool: 'Read' }),
    at(3, { type: 'answer_sent', harness: C, agent: 'main', tokens: 8 }),
    at(3, { type: 'agent_status_changed', agent: 'main', status: 'idle' }),
    at(4, { type: 'agent_finished', agent: 'main' }),
    at(5, { type: 'agent_status_changed', agent: 'main', status: 'idle', resumed: true }),
    at(6, { type: 'request_received', harness: C, agent: 'main', tokens: 4 }),
    at(6, { type: 'agent_status_changed', agent: 'main', status: 'working' }),
    at(7, { type: 'tool_call', agent: 'main', tool: 'Read' }),
  ];

  it('reads the real total, the real window and a resume from the run file', () => {
    const line = parseRunLine('{"ts":2,"type":"context_changed","agent":"main","delta":31970,"measured":32000,"budget":1000000}');
    expect(line).toEqual({ ok: true, event: session[4] });
    const resumed = parseRunLine('{"ts":5,"type":"agent_status_changed","agent":"main","status":"idle","resumed":true}');
    expect(resumed.ok && resumed.event.body).toEqual(session[9].body);
    expect(parseRunLine('{"ts":2,"type":"context_changed","agent":"main","delta":1,"measured":-4}').ok).toBe(false);
  });

  it('draws the ring to the window Claude Code reports, from the start', () => {
    expect(layoutRun(session).agents[0].contextBudget).toBe(1000000);
    expect(layoutRun(session.slice(0, 4)).agents[0].contextBudget).toBe(DEFAULT_BUDGET);
  });

  it('says where the real numbers come from, and that a session was resumed', () => {
    expect(captionFor(session[4].body)).toBe(
      "Claude Code reports that main's context now holds 32,000 tokens: its instructions, its tools, what it has read and the conversation so far.",
    );
    expect(captionFor(session[9].body)).toBe('The session is resumed: main picks up where it left off, with its context as it was.');
    const steps = scriptFromRun(session, 'real').list.map((s) => s.text);
    expect(steps).toContain('The session is resumed: main picks up where it left off, with its context as it was.');
  });

  it('waits after an answer, resumes, and starts each request afresh', () => {
    const seen = runPhases(session.map((e) => e.body)).map((p) => p.label);
    expect(seen.slice(6)).toEqual(['Answer', 'Waiting', 'Done', 'Resume', 'Request', 'Planning', 'Working alone']);
    // A follow-up after a fan-out works alone again, rather than "combining" the earlier subagents.
    const follow = runPhases([
      { type: 'agent_spawned', agent: 'main' },
      { type: 'request_received', harness: C, agent: 'main', tokens: 3 },
      { type: 'agent_spawned', agent: 'b', parent: 'main' },
      { type: 'result_returned', from: 'b', to: 'main', tokens: 5 },
      { type: 'agent_finished', agent: 'b' },
      { type: 'request_received', harness: C, agent: 'main', tokens: 3 },
      { type: 'tool_call', agent: 'main', tool: 'Read' },
    ]).map((p) => p.label);
    expect(follow.slice(-1)).toEqual(['Working alone']);
  });
});

describe('a compaction in a live Claude Code session', () => {
  const C = 'claude';
  const run = [
    at(0, { type: 'harness_started', harness: C }, { harness: { label: 'Claude Code', caller: 'you', tools: ['Read'] } }),
    spawn(0, 'main', undefined, { orchestrator: true }),
    at(1, { type: 'context_changed', agent: 'main', delta: 400000, measured: 400000 }, { budget: 1000000 }),
    at(2, { type: 'agent_status_changed', agent: 'main', status: 'working' }),
    at(7, { type: 'context_changed', agent: 'main', delta: -362000, measured: 38000, compacted: 'manual' }),
    at(7, { type: 'agent_status_changed', agent: 'main', status: 'idle' }),
  ];
  const script = scriptFromRun(run, 'real');
  const compactAt = script.events[4].t;

  it('reads how the compaction started, and refuses anything else', () => {
    const line = parseRunLine('{"ts":7,"type":"context_changed","agent":"main","delta":-362000,"measured":38000,"compacted":"manual"}');
    expect(line.ok && line.event.body).toEqual(run[4].body);
    expect(parseRunLine('{"ts":7,"type":"context_changed","agent":"main","delta":0,"compacted":"sometimes"}').ok).toBe(false);
  });

  it('says what happened, why, and the sizes before and after', () => {
    expect(captionFor(run[4].body)).toBe(
      "Claude Code compacts main's conversation because it was asked to (/compact): it sums up the history to free space, so main now holds 38,000 tokens instead of 400,000 tokens.",
    );
    expect(captionFor({ type: 'context_changed', agent: 'main', delta: 0, compacted: 'auto' })).toBe(
      "Claude Code compacts main's conversation by itself, as the context window filled up: it sums up the history to free space.",
    );
    expect(runPhases(run.map((e) => e.body))[4].label).toBe('Compact');
  });

  it('squeezes the ring while it drains to the new size, slowly enough to see', () => {
    const main = (t: number) => sceneAt(script, t).agents.find((a) => a.id === 'main')!;
    expect(main(compactAt - 0.1).squeeze ?? 0).toBe(0);
    const middle = main(compactAt + timings.compact / 2);
    expect(middle.squeeze).toBeCloseTo(1, 5);
    expect(middle.contextUsed).toBeGreaterThan(38000);
    expect(middle.contextUsed).toBeLessThan(400000);
    const after = main(compactAt + timings.compact + 0.01);
    expect(after.squeeze ?? 0).toBe(0);
    expect(after.contextUsed).toBeCloseTo(38000, 0);
  });

  it('keeps still in reduced motion: the ring drains without squeezing', () => {
    const calm = calmScene(sceneAt(script, compactAt + timings.compact / 2));
    expect(calm.agents.every((a) => !a.squeeze)).toBe(true);
  });
});
