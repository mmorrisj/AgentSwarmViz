import { describe, expect, it } from 'vitest';
import { everyEvent } from '../lessons/everyEvent';
import { intro } from '../lessons/intro';
import { calmScene } from './reducedMotion';
import type { LessonScript, TimelineEvent } from '../lessons/types';
import { timings } from '../theme';
import { MEMORY, sceneAt } from './sceneAt';

const at = (t: number) => sceneAt(everyEvent, t);
const agent = (t: number, id: string) => at(t).agents.find((a) => a.id === id);
const FILL = timings.contextFill;

describe('agents', () => {
  it('are not shown before they are spawned', () => {
    expect(agent(0.5, 'w1')).toBeUndefined();
    expect(agent(0.5, 'orchestrator')).toBeDefined();
  });

  it('start idle, tethered to their parent', () => {
    expect(agent(1, 'w1')).toMatchObject({ status: 'idle', parent: 'orchestrator', contextUsed: 0 });
    expect(at(1).tethers).toContainEqual({ parent: 'orchestrator', child: 'w1' });
  });

  it('grow in over a short time when spawned, then stay', () => {
    expect(agent(1, 'w1')?.appear).toBe(0);
    const midway = agent(1 + timings.spawn / 2, 'w1')!.appear;
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(1);
    expect(agent(1 + timings.spawn, 'w1')?.appear).toBe(1);
  });

  it('change status only when an event says so', () => {
    expect(agent(3.9, 'w1')?.status).toBe('idle');
    expect(agent(4, 'w1')?.status).toBe('working');
    expect(agent(25, 'orchestrator')?.status).toBe('waiting');
  });

  it('finish as done, or as error when the event says it went wrong', () => {
    expect(agent(8.5, 'w1')?.status).toBe('done');
    expect(agent(26, 'w2')?.status).toBe('error');
  });
});

describe('briefs and context', () => {
  it('show a brief in flight, part of the way along', () => {
    const [packet, ...rest] = at(2.8).packets;
    expect(rest).toEqual([]);
    expect(packet).toMatchObject({ kind: 'brief', from: 'orchestrator', to: 'w1', tokens: 100, retry: 0 });
    expect(packet.progress).toBeGreaterThan(0);
    expect(packet.progress).toBeLessThan(1);
  });

  it('count no tokens until the brief arrives', () => {
    expect(agent(3.5, 'w1')?.contextUsed).toBe(0);
    expect(at(3.5).tokens).toEqual({ total: 0, byAgent: {} });
  });

  it('count tokens on arrival and remove the packet', () => {
    const s = at(3.6);
    expect(s.packets).toEqual([]);
    expect(s.tokens).toEqual({ total: 100, byAgent: { w1: 100 } });
  });

  it('fill the ring smoothly after arrival, then hold', () => {
    const midway = agent(3.6 + FILL / 2, 'w1')!.contextUsed;
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(100);
    expect(agent(3.6 + FILL, 'w1')).toMatchObject({ contextUsed: 100, fill: 0.2 });
  });

  it("add an agent's own work to its context and to the meter", () => {
    expect(agent(4.5 + FILL, 'w1')?.contextUsed).toBe(400);
    expect(at(4.5).tokens.byAgent.w1).toBe(400);
  });
});

describe('tool calls', () => {
  it('are active for their duration and name the tool', () => {
    const s = at(5.5);
    expect(s.tools).toEqual(['search']);
    expect(s.toolCalls).toHaveLength(1);
    expect(s.toolCalls[0]).toMatchObject({ agent: 'w1', tool: 'search' });
    expect(at(4.9).tools).toEqual([]);
  });

  it("add the tool's answer to the agent's context when the call ends", () => {
    expect(at(6).toolCalls).toEqual([]);
    expect(agent(6 + FILL, 'w1')?.contextUsed).toBe(450);
  });
});

describe('results', () => {
  it('shrink in flight when they are summarised', () => {
    const early = at(6.5).packets[0];
    const late = at(8.0).packets[0];
    expect(early).toMatchObject({ kind: 'result', from: 'w1', to: 'orchestrator', tokens: 400 });
    expect(late.tokens).toBeLessThan(early.tokens);
    expect(late.tokens).toBeGreaterThanOrEqual(40);
  });

  it('add only the summary to the parent', () => {
    expect(agent(8.1 + FILL, 'orchestrator')?.contextUsed).toBe(40);
    expect(at(8.1).tokens.byAgent.orchestrator).toBe(40);
  });
});

describe('failure and retry', () => {
  it('mark the agent as in error and show the failure for its duration', () => {
    const s = at(11.5);
    expect(agent(11.5, 'w2')?.status).toBe('error');
    expect(s.effects).toHaveLength(1);
    expect(s.effects[0]).toMatchObject({ kind: 'failure', agent: 'w2', toward: 'orchestrator' });
    expect(at(12.2).effects).toEqual([]);
    expect(agent(12.2, 'w2')?.status).toBe('error');
  });

  it('replay the brief with a counter, then set the agent working', () => {
    expect(agent(13, 'w2')).toMatchObject({ status: 'idle', retries: 1 });
    expect(at(13).packets[0]).toMatchObject({ kind: 'brief', from: 'orchestrator', to: 'w2', retry: 1 });
    expect(agent(14.1 + FILL, 'w2')).toMatchObject({ status: 'working', contextUsed: 120 });
  });
});

describe('shared memory', () => {
  it('appears on first use', () => {
    expect(at(14.4).memory.visible).toBe(false);
    expect(at(14.5).memory.visible).toBe(true);
  });

  it('stores a write when it lands', () => {
    expect(at(15).packets[0]).toMatchObject({ kind: 'memory_write', from: 'w2', to: MEMORY });
    expect(at(15).memory.entries).toEqual([]);
    expect(at(15.7).memory.entries).toEqual([{ key: 'notes', writer: 'w2', conflicted: false }]);
  });

  it('adds what was read to the reader', () => {
    expect(at(16.5).packets[0]).toMatchObject({ kind: 'memory_read', from: MEMORY, to: 'orchestrator' });
    expect(agent(17.2 + FILL, 'orchestrator')?.contextUsed).toBe(60);
  });

  it('shows a conflict and leaves the entry marked', () => {
    expect(at(18).effects[0]).toMatchObject({ kind: 'conflict', agents: ['w1', 'w2'], key: 'notes' });
    expect(at(18.9).effects).toEqual([]);
    expect(at(18.9).memory.entries[0].conflicted).toBe(true);
  });

  it('keeps the write that lands last, not the one sent last', () => {
    const script: LessonScript = {
      ...everyEvent,
      events: [
        { t: 0, type: 'agent_spawned', agent: 'w1' },
        { t: 0, type: 'agent_spawned', agent: 'w2' },
        { t: 1, type: 'memory_write', agent: 'w1', key: 'k', duration: 5 },
        { t: 2, type: 'memory_write', agent: 'w2', key: 'k', duration: 1 },
      ],
    };
    expect(sceneAt(script, 4).memory.entries[0].writer).toBe('w2');
    expect(sceneAt(script, 7).memory.entries[0].writer).toBe('w1');
  });
});

describe('peers', () => {
  it('have no baton until the first handoff, which simply appears', () => {
    expect(at(19.4).baton).toBeNull();
    expect(at(19.5).baton).toEqual({ holder: 'pa', from: null, progress: 1 });
  });

  it('pass the baton so that exactly one agent holds it', () => {
    const moving = at(23.5).baton!;
    expect(moving).toMatchObject({ holder: 'pb', from: 'pa' });
    expect(moving.progress).toBeGreaterThan(0);
    expect(moving.progress).toBeLessThan(1);
    expect(at(24.2).baton).toEqual({ holder: 'pb', from: 'pa', progress: 1 });
  });

  it('send round messages to each other', () => {
    expect(at(21.5).packets[0]).toMatchObject({ kind: 'message', from: 'pa', to: 'pb', tokens: 30 });
    expect(at(22.4).tokens.byAgent.pb).toBe(30);
  });
});

describe('robustness', () => {
  it('ignores events about agents that are not in the layout', () => {
    const events: TimelineEvent[] = [
      { t: 0, type: 'agent_spawned', agent: 'ghost' },
      { t: 1, type: 'brief_sent', from: 'ghost', to: 'w1', tokens: 5 },
      { t: 1, type: 'failure', agent: 'ghost' },
    ];
    const s = sceneAt({ ...everyEvent, events }, 10);
    expect(s.agents).toEqual([]);
    expect(s.packets).toEqual([]);
    expect(s.effects).toEqual([]);
  });

  it('does not need events to be listed in time order', () => {
    const reversed = { ...everyEvent, events: [...everyEvent.events].reverse() };
    for (const t of [0, 3, 7.3, 13, 18, 23.5, 28]) expect(sceneAt(reversed, t)).toEqual(at(t));
  });

  it('copes with times before the start and after the end', () => {
    expect(at(-5).agents).toEqual([]);
    expect(at(999)).toEqual({ ...at(28), t: 999 });
  });

  it('shows a ring as over-full when context passes the budget', () => {
    const events: TimelineEvent[] = [
      { t: 0, type: 'agent_spawned', agent: 'w1' },
      { t: 1, type: 'context_changed', agent: 'w1', delta: 650 },
    ];
    expect(sceneAt({ ...everyEvent, events }, 5).agents[0].fill).toBe(1.3);
  });
});

describe('harnesses', () => {
  const frame = (t: number) => at(t).harnesses.find((h) => h.id === 'peers');
  const FADE = timings.harnessFade;

  it('are not shown until their program starts', () => {
    expect(frame(26)).toBeUndefined();
  });

  it('fade in as the program starts, and say what the program is', () => {
    const coming = frame(26.2 + FADE / 4)!;
    expect(coming).toMatchObject({ label: 'a test program', around: ['pa', 'pb'] });
    expect(coming.show).toBeGreaterThan(0);
    expect(coming.show).toBeLessThan(1);
  });

  it('fade out once the program stops, and are gone after the fade', () => {
    const events: TimelineEvent[] = [
      { t: 1, type: 'harness_started', harness: 'peers' },
      { t: 10, type: 'harness_stopped', harness: 'peers' },
    ];
    const show = (t: number) => sceneAt({ ...everyEvent, events }, t).harnesses.find((h) => h.id === 'peers')?.show ?? 0;
    expect(show(10)).toBe(1);
    expect(show(10 + FADE / 2)).toBeGreaterThan(0);
    expect(show(10 + FADE / 2)).toBeLessThan(1);
    expect(show(10 + FADE)).toBe(0);
  });

  it('stay fully shown while their program runs', () => {
    const running: LessonScript = { ...everyEvent, events: everyEvent.events.filter((e) => e.type !== 'harness_stopped') };
    expect(sceneAt(running, 26.2 + FADE).harnesses[0].show).toBe(1);
    expect(sceneAt(running, 100).harnesses[0].show).toBe(1);
  });

  it('ignore a harness the layout does not have', () => {
    const odd: LessonScript = { ...everyEvent, events: [...everyEvent.events, { t: 1, type: 'harness_started', harness: 'ghost' }] };
    expect(sceneAt(odd, 2).harnesses).toEqual([]);
  });

  it('take the agents they run with them when they stop, keeping the tokens those agents used', () => {
    const events: TimelineEvent[] = [
      { t: 0, type: 'harness_started', harness: 'peers' },
      { t: 1, type: 'agent_spawned', agent: 'pa' },
      { t: 1, type: 'agent_spawned', agent: 'orchestrator' },
      { t: 2, type: 'context_changed', agent: 'pa', delta: 100 },
      { t: 5, type: 'harness_stopped', harness: 'peers' },
    ];
    const scene = (t: number) => sceneAt({ ...everyEvent, events }, t);
    const pa = (t: number) => scene(t).agents.find((a) => a.id === 'pa');
    expect(pa(4)?.present).toBe(1);
    expect(pa(5 + FADE / 2)?.present).toBeGreaterThan(0);
    expect(pa(5 + FADE / 2)?.present).toBeLessThan(1);
    expect(pa(5 + FADE)).toBeUndefined();
    // An agent outside the harness stays, and the cost already spent stays counted.
    expect(scene(5 + FADE).agents.map((a) => a.id)).toEqual(['orchestrator']);
    expect(scene(5 + FADE).tokens.total).toBe(100);
  });
});

describe('inside a harness', () => {
  const at = (t: number) => sceneAt(intro, t);
  const used = (scene: ReturnType<typeof at>, id: string) => scene.agents.find((a) => a.id === id)?.contextUsed ?? 0;

  it('brings a request in from the "requests in" port, and counts it once it arrives', () => {
    expect(at(4.5).packets[0]).toMatchObject({ kind: 'brief', from: '@in:assistant', to: 'main', tokens: 60 });
    expect(used(at(3), 'main')).toBe(0);
    expect(used(at(7), 'main')).toBe(60);
  });

  it('sends the answer out through the "answers out" port, without adding it to anyone', () => {
    expect(at(73.5).packets[0]).toMatchObject({ kind: 'result', from: 'main', to: '@out:assistant' });
    expect(at(76).tokens.total).toBe(at(72.4).tokens.total);
  });

  it('carries a skill from the shelf into the context window', () => {
    expect(at(70).packets[0]).toMatchObject({ kind: 'skill', from: '@shelf:assistant:code review', to: 'main', tokens: 120 });
    expect(used(at(72.4), 'main') - used(at(68.9), 'main')).toBe(120);
  });

  it('goes once round the loop for each turn, and only while the turn lasts', () => {
    expect(at(12.4).turns).toEqual([]);
    const early = at(13).turns[0].progress;
    const late = at(18).turns[0].progress;
    expect(early).toBeGreaterThan(0);
    expect(late).toBeGreaterThan(early);
    expect(at(20).turns).toEqual([]);
  });

  it('runs both subagents\' loops at the same time, each with its own tool call', () => {
    const scene = at(47);
    expect(scene.turns.map((turn) => turn.agent).sort()).toEqual(['searcher', 'tester']);
    expect(scene.toolCalls.map((call) => `${call.agent}:${call.tool}`).sort()).toEqual(['searcher:read file', 'tester:run tests']);
  });

  it('shows a tool call as a round trip, with its result counted only once it is back', () => {
    const call = (t: number) => at(t).toolCalls.find((c) => c.agent === 'main');
    expect(call(14.5)!.progress).toBeLessThan(call(16.5)!.progress);
    expect(used(at(16.9), 'main')).toBe(60);
    expect(used(at(20), 'main')).toBeCloseTo(180);
    expect(calmScene(at(15)).toolCalls[0].calm).toBe(true);
  });

  it('folds the harness away and keeps its agents', () => {
    expect(at(109).harnesses.map((h) => h.id)).toEqual(['assistant']);
    expect(at(120).harnesses).toEqual([]);
    expect(at(120).agents.map((a) => a.id)).toEqual(['main', 'searcher', 'tester']);
  });

  it('lights only the tools a subagent may use, strongest in the middle of the grant', () => {
    const grant = at(43.5).grants.find((g) => g.agent === 'searcher')!;
    expect(grant).toMatchObject({ harness: 'assistant', allowed: ['read file'] });
    expect(grant.strength).toBe(1);
    expect(at(44).grants.find((g) => g.agent === 'tester')).toMatchObject({ allowed: ['read file', 'run tests'] });
    expect(at(41.5).grants.find((g) => g.agent === 'searcher')?.strength ?? 0).toBe(0);
    expect(at(46.5).grants).toEqual([]);
  });

  it('shows a reduced-motion lap as the track alone, with nothing going round', () => {
    expect(calmScene(at(13)).turns[0].calm).toBe(true);
  });

  it("types the person's request onto the screen, and streams the answer in once it arrives", () => {
    const screen = (t: number) => at(t).harnesses.find((h) => h.id === 'assistant')!.screen;
    expect(screen(3)).toEqual([]);
    const typing = screen(4)[0];
    expect(typing.who).toBe('caller');
    expect(typing.shown).toBeGreaterThan(0);
    expect(typing.shown).toBeLessThan(typing.text.length);
    expect(screen(13)[0].shown).toBe(typing.text.length);
    // The answer appears only once it reaches the port, then streams.
    expect(screen(74)).toHaveLength(1);
    const streaming = screen(75.2)[1];
    expect(streaming.who).toBe('agent');
    expect(streaming.shown).toBeLessThan(streaming.text.length);
    expect(screen(82)[1].shown).toBe(streaming.text.length);
    // A subagent's work never reaches the screen.
    expect(screen(52.5).map((line) => line.who)).toEqual(['caller']);
  });

  it('names the machine each harness runs on, which its tools reach down to', () => {
    expect(at(4).harnesses.find((h) => h.id === 'assistant')?.machine).toBe('this computer: files and shell');
  });

  it('shows screen text whole in reduced motion', () => {
    const line = calmScene(at(4)).harnesses[0].screen[0];
    expect(line.shown).toBe(line.text.length);
  });
});
