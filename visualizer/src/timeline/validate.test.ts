import { describe, expect, it } from 'vitest';
import { everyEvent } from '../lessons/everyEvent';
import { intro } from '../lessons/intro';
import { lesson10 } from '../lessons/lesson10';
import type { LessonScript, TimelineEvent } from '../lessons/types';
import { validateScript } from './validate';

const withChanges = (changes: Partial<LessonScript>): LessonScript => ({ ...everyEvent, ...changes });
const problems = (changes: Partial<LessonScript>) => validateScript(withChanges(changes)).join('\n');

describe('validateScript', () => {
  it('finds nothing wrong with the every-event script', () => {
    expect(validateScript(everyEvent)).toEqual([]);
  });

  it('names the event and the agent when an event uses an agent the layout does not have', () => {
    const text = problems({ events: [{ t: 2, type: 'agent_spawned', agent: 'ghost' }] });
    expect(text).toContain('Event 1 (agent_spawned at 2s)');
    expect(text).toContain('"ghost"');
    expect(text).toContain('layout');
  });

  it('reports an agent used before it is spawned', () => {
    const text = problems({
      events: [
        { t: 0, type: 'agent_spawned', agent: 'orchestrator' },
        { t: 1, type: 'brief_sent', from: 'orchestrator', to: 'w1', tokens: 10 },
        { t: 5, type: 'agent_spawned', agent: 'w1', parent: 'orchestrator' },
      ],
    });
    expect(text).toContain('Event 2 (brief_sent at 1s)');
    expect(text).toContain('"w1"');
    expect(text).toContain('before it is spawned');
  });

  it('reports events that start before zero or finish after the script ends', () => {
    expect(problems({ events: [{ t: -1, type: 'agent_spawned', agent: 'w1' }] })).toContain('starts before 0');
    const late = problems({
      duration: 3,
      steps: [everyEvent.steps[0]],
      events: [
        { t: 0, type: 'agent_spawned', agent: 'orchestrator' },
        { t: 0, type: 'agent_spawned', agent: 'w1', parent: 'orchestrator' },
        { t: 2, type: 'brief_sent', from: 'orchestrator', to: 'w1', tokens: 10 },
      ],
    });
    expect(late).toContain('finishes at 3.6s');
    expect(late).toContain('duration');
  });

  it('reports a baton handed over by an agent that does not hold it', () => {
    const text = problems({
      events: [
        { t: 0, type: 'agent_spawned', agent: 'pa' },
        { t: 0, type: 'agent_spawned', agent: 'pb' },
        { t: 1, type: 'handoff', to: 'pa' },
        { t: 3, type: 'handoff', from: 'pb', to: 'pa' },
      ],
    });
    expect(text).toContain('Event 4 (handoff at 3s)');
    expect(text).toContain('"pb" does not hold the baton');
  });

  it('reports a retry for an agent with no parent to send the brief again', () => {
    const text = problems({
      events: [
        { t: 0, type: 'agent_spawned', agent: 'w1' },
        { t: 1, type: 'retry', agent: 'w1', attempt: 1 },
      ],
    });
    expect(text).toContain('no parent');
  });

  it('reports two agents with the same id', () => {
    const layout = { agents: [...everyEvent.layout.agents, everyEvent.layout.agents[1]] };
    expect(problems({ layout })).toContain('more than one agent with the id "w1"');
  });

  it('checks that steps exist, start at zero, run in order and have captions', () => {
    expect(problems({ steps: [] })).toContain('no steps');
    const [first, second, third] = everyEvent.steps;
    expect(problems({ steps: [{ ...first, at: 2 }] })).toContain('first step must start at 0');
    expect(problems({ steps: [first, third, second] })).toContain('starts before the step in front of it');
    expect(problems({ steps: [first, { ...second, at: 99 }] })).toContain('after the script ends');
    expect(problems({ steps: [{ ...first, caption: '  ' }] })).toContain('no caption');
  });

  it('reports a caption longer than two sentences', () => {
    const long = { ...everyEvent.steps[0], caption: 'One thing happens. Then another. Then a third.' };
    expect(problems({ steps: [long] })).toContain('caption has 3 sentences');
    const fine = { ...everyEvent.steps[0], caption: 'One thing happens, e.g. this. Then another!' };
    expect(problems({ steps: [fine] })).not.toContain('sentences');
  });

  it('reports a step that hides an agent the layout does not have', () => {
    const text = problems({ steps: [{ ...everyEvent.steps[0], hide: ['nobody'] }] });
    expect(text).toContain('hides an agent called "nobody"');
  });

  it('reports a step that highlights an agent the layout does not have', () => {
    const text = problems({ steps: [{ ...everyEvent.steps[0], highlight: ['nobody'] }] });
    expect(text).toContain('Step 1 ("delegate")');
    expect(text).toContain('"nobody"');
  });

  it('reports a harness the layout does not have, or one drawn round unknown agents', () => {
    expect(problems({ events: [...everyEvent.events, { t: 1, type: 'harness_started', harness: 'ghost' }] })).toContain('no harness with that id');
    expect(problems({ layout: { ...everyEvent.layout, harnesses: [{ id: 'peers', label: 'x', around: ['nobody'] }] } })).toContain('"nobody"');
  });

  it('reports a harness that stops before it starts, or starts twice', () => {
    const base = everyEvent.events.filter((e) => e.type !== 'harness_started' && e.type !== 'harness_stopped');
    expect(problems({ events: [...base, { t: 3, type: 'harness_stopped', harness: 'peers' }] })).toContain('stops before it has started');
    expect(problems({ events: [...base, { t: 3, type: 'harness_started', harness: 'peers' }, { t: 4, type: 'harness_started', harness: 'peers' }] })).toContain('already running');
  });

  describe('inside a harness', () => {
    const withEvent = (extra: TimelineEvent) => validateScript({ ...intro, events: [...intro.events, extra] }).join('\n');

    it('finds nothing wrong with the introduction', () => {
      expect(validateScript(intro)).toEqual([]);
    });

    it('reports a step that tags an agent the layout does not have', () => {
      const steps = intro.steps.map((s, i) => (i === 0 ? { ...s, tags: [{ agent: 'ghost', text: 'boo' }] } : s));
      expect(validateScript({ ...intro, steps }).join('\n')).toContain('tags an agent called "ghost"');
    });

    it('reports a tool that is not on the shelf, or that the agent may not use', () => {
      expect(withEvent({ t: 26, type: 'tool_call', agent: 'searcher', tool: 'make coffee' })).toContain('no tool called "make coffee"');
      expect(withEvent({ t: 26, type: 'tool_call', agent: 'searcher', tool: 'start subagent' })).toContain('not allowed to use the tool "start subagent"');
    });

    it('reports a skill the agent may not load', () => {
      expect(withEvent({ t: 26, type: 'skill_loaded', agent: 'searcher', skill: 'code review', tokens: 10 })).toContain('not allowed to use the skill');
    });

    it('reports a request to a harness without ports, and an agent listing tools its shelf lacks', () => {
      const noPorts = { ...intro.layout, harnesses: intro.layout.harnesses!.map((h) => ({ ...h, ports: false })) };
      expect(validateScript({ ...intro, layout: noPorts }).join('\n')).toContain('has no ports');
      const odd = { ...intro.layout, agents: intro.layout.agents.map((a) => (a.id === 'w1' ? { ...a, tools: ['run tests'] } : a)) };
      expect(validateScript({ ...intro, layout: odd }).join('\n')).toContain('may use "run tests"');
    });
  });
});

describe('the gate', () => {
  const gated = (change: (e: TimelineEvent) => TimelineEvent, layout = lesson10.layout) =>
    validateScript({ ...lesson10, layout, events: lesson10.events.map((e) => (e.type === 'tool_call' ? change(e) : e)) }).join('\n');
  const without = (part: 'gate' | 'caller') => ({ ...lesson10.layout, harnesses: lesson10.layout.harnesses!.map((h) => ({ ...h, [part]: undefined })) });

  it('must say what happens to every call when the harness has a gate', () => {
    expect(gated((e) => ({ ...e, gate: undefined }) as TimelineEvent)).toContain('has a gate');
  });

  it('cannot decide on a call when the harness has no gate', () => {
    expect(gated((e) => e, without('gate'))).toContain('has no gate');
  });

  it('can only ask when there is a person to ask', () => {
    expect(gated((e) => e, without('caller'))).toContain('no person');
  });
});
