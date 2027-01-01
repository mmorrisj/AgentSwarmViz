import { describe, expect, it } from 'vitest';
import { FORMS, formsSeen, type FormId } from '../timeline/forms';
import { gatedCall } from '../scene/gatedCall';
import { sceneAt } from '../timeline/sceneAt';
import { sizes } from '../theme';
import { validateScript } from '../timeline/validate';
import { lessons } from './index';

const byId = (id: string) => {
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) throw new Error(`no lesson called ${id}`);
  return lesson;
};
const allForms = (id: string) => formsSeen(byId(id).events, Infinity);

describe('the lesson list', () => {
  it('holds lesson 0, the introduction, then lessons 1 to 10, each with its own id', () => {
    expect(lessons.map((l) => l.id)).toEqual([
      'reading-the-picture', 'orchestrators-and-subagents', 'why-subagents', 'the-brief', 'context-isolation', 'fan-out-fan-in', 'pipeline-vs-orchestrator', 'peer-swarms',
      'shared-memory', 'failure-and-verification', 'cost', 'the-gate',
    ]);
    const numbered = lessons.filter((l) => !l.title.startsWith('Introduction'));
    numbered.forEach((l, i) => expect(l.title.startsWith(`Lesson ${i}: `), l.title).toBe(true));
    expect(lessons[1].title).toBe('Introduction: Harness, orchestrator and subagent');
  });
});

describe.each(lessons.map((l) => [l.id, l] as const))('lesson %s', (_, lesson) => {
  const endOf = (i: number) => lesson.steps[i + 1]?.at ?? lesson.duration;

  it('has no script problems', () => {
    expect(validateScript(lesson)).toEqual([]);
  });

  it('runs for 60 to 120 seconds in 5 to 10 steps', () => {
    expect(lesson.duration).toBeGreaterThanOrEqual(60);
    expect(lesson.duration).toBeLessThanOrEqual(120);
    expect(lesson.steps.length).toBeGreaterThanOrEqual(5);
    expect(lesson.steps.length).toBeLessThanOrEqual(10);
  });

  it('gives every step a camera view and at least 6 seconds on screen', () => {
    lesson.steps.forEach((step, i) => {
      expect(step.camera, step.id).toBeDefined();
      expect(endOf(i) - step.at, step.id).toBeGreaterThanOrEqual(6);
    });
  });

  it('leaves time to read each step: no more than 180 words a minute, notice included', () => {
    lesson.steps.forEach((step, i) => {
      const words = `${step.caption} ${step.notice ?? ''}`.trim().split(/\s+/).length;
      const minutes = (endOf(i) - step.at) / 60;
      expect(Math.round(words / minutes), `${step.id}: ${words} words`).toBeLessThanOrEqual(180);
    });
  });

  it('makes something happen in every step, so no caption describes a still picture', () => {
    lesson.steps.forEach((step, i) => {
      const during = lesson.events.filter((e) => e.t >= step.at && e.t < endOf(i));
      // The last step may be a still comparison of what has already happened.
      if (i < lesson.steps.length - 1) expect(during.length, step.id).toBeGreaterThan(0);
    });
  });

  it('only highlights agents that are on screen by the end of that step', () => {
    lesson.steps.forEach((step, i) => {
      const visible = sceneAt(lesson, endOf(i)).agents.map((a) => a.id);
      for (const id of step.highlight ?? []) expect(visible, `${step.id} highlights ${id}`).toContain(id);
    });
  });

  it('ends settled: nothing in flight and nobody still working or waiting', () => {
    const end = sceneAt(lesson, lesson.duration);
    expect(end.packets).toEqual([]);
    expect(end.effects).toEqual([]);
    expect(end.agents.filter((a) => a.status === 'working' || a.status === 'waiting').map((a) => a.id)).toEqual([]);
  });

  it('states a principle and a takeaway in one sentence each', () => {
    for (const text of [lesson.principle, lesson.takeaway]) expect(text.match(/[.!?](\s|$)/g)?.length, text).toBe(1);
  });
});

describe('what the lessons say about tokens and context windows', () => {
  const textOf = (id: string, step: string) => {
    const { caption, notice } = byId(id).steps.find((s) => s.id === step)!;
    return `${caption} ${notice ?? ''}`;
  };

  it('lesson 0 says a token is a little shorter than a word', () => {
    expect(textOf('reading-the-picture', 'context')).toContain('a token is a piece of text, usually a little shorter than a word');
  });

  it('lesson 1 names compaction, and what it loses', () => {
    expect(textOf('why-subagents', 'team')).toMatch(/compaction.*details are lost/);
  });

  it('lesson 9 says the meter counts each token once, but a real agent reads its context window again and again', () => {
    expect(textOf('cost', 'rule')).toMatch(/counts each token once.*reads its whole context window again/);
  });
});

describe('one new idea per lesson', () => {
  const core: FormId[] = ['agent', 'working', 'waiting', 'done', 'context', 'delegation', 'brief', 'result', 'cost'];
  const newIn = (id: string, before: FormId[]) => allForms(id).filter((f) => !before.includes(f));

  it('lesson 0 teaches the core picture and nothing else', () => {
    expect(allForms('reading-the-picture')).toEqual(FORMS.filter((f) => core.includes(f)));
  });

  it('the introduction draws the harness learners already know, and adds the allowed tools', () => {
    // Harness, tools, skills and the loop are recalled from earlier in the class, not taught here.
    expect(newIn('orchestrators-and-subagents', core)).toEqual(['harness', 'tool', 'skill', 'loop', 'access']);
  });

  it('the introduction tags the orchestrator as the subagents\' caller while their briefs arrive', () => {
    const intro = byId('orchestrators-and-subagents');
    const caller = intro.steps.find((s) => s.id === 'caller')!;
    expect(caller.tags).toContainEqual({ agent: 'main', text: 'their caller' });
    for (const to of ['searcher', 'tester']) {
      const brief = intro.events.find((e) => e.type === 'brief_sent' && e.to === to)!;
      expect(brief.t).toBeGreaterThanOrEqual(caller.at);
    }
  });

  it('draws a lap of the loop before each action in every lesson after the introduction, and not before it', () => {
    const [first, intro, ...rest] = lessons;
    expect(first.layout.actionLaps).toBeFalsy();
    expect(intro.layout.actionLaps).toBeFalsy();
    for (const lesson of rest) expect(lesson.layout.actionLaps, lesson.title).toBe(true);
  });

  it('the introduction gives every step a view of its own subject', () => {
    const intro = byId('orchestrators-and-subagents');
    const views = intro.steps.map((s) => JSON.stringify(s.camera));
    // Neighbouring steps about different things do not share a view.
    const loop = intro.steps.find((s) => s.id === 'loop')!;
    const recap = intro.steps.find((s) => s.id === 'recap')!;
    expect(loop.camera).not.toEqual(recap.camera);
    expect(new Set(views).size).toBeGreaterThanOrEqual(5);
  });

  it('lesson 1 adds only the error state, for the agent whose context overflowed', () => {
    expect(newIn('why-subagents', core)).toEqual(['error']);
    const lesson = byId('why-subagents');
    const solo = sceneAt(lesson, lesson.duration).agents.find((a) => a.id === 'solo');
    expect(solo?.fill).toBeGreaterThan(1);
    expect(solo?.status).toBe('error');
  });

  it('lesson 2 adds no new form: the brief is the whole subject', () => {
    expect(newIn('the-brief', [...core, 'error'])).toEqual([]);
  });

  it('lesson 3 adds summarising and tool calls, the two things that happen inside a private context', () => {
    expect(newIn('context-isolation', [...core, 'error'])).toEqual(['summarising', 'tool']);
  });
});

describe('one new idea per lesson, lessons 4 to 6', () => {
  const known: FormId[] = ['agent', 'working', 'waiting', 'done', 'error', 'context', 'delegation', 'brief', 'result', 'summarising', 'tool', 'cost'];
  const newIn = (id: string) => allForms(id).filter((f) => !known.includes(f));

  it('lessons 4 and 5 teach patterns, using only forms the learner already knows', () => {
    expect(newIn('fan-out-fan-in')).toEqual([]);
    expect(newIn('pipeline-vs-orchestrator')).toEqual([]);
  });

  it('lesson 6 adds the two forms peers need: the message and the baton', () => {
    expect(newIn('peer-swarms')).toEqual(['message', 'handoff']);
  });
});

describe('what each lesson shows', () => {
  it('lesson 4: the briefs go out together and the results come back one by one', () => {
    const lesson = byId('fan-out-fan-in');
    const briefs = lesson.events.filter((e) => e.type === 'brief_sent');
    const results = lesson.events.filter((e) => e.type === 'result_returned');
    expect(briefs).toHaveLength(4);
    expect(new Set(briefs.map((b) => b.t)).size).toBe(1);
    expect(new Set(results.map((r) => r.t)).size).toBe(4);
    // While they work, all four subagents are working at the same moment.
    const mid = sceneAt(lesson, results[0].t - 0.5).agents.filter((a) => a.status === 'working');
    expect(mid.map((a) => a.id).sort()).toEqual(['w1', 'w2', 'w3', 'w4']);
  });

  it('lesson 5: the pipeline has nobody in charge, and the orchestrator picks its second subagent only after the first result', () => {
    const lesson = byId('pipeline-vs-orchestrator');
    const spawns = lesson.events.filter((e) => e.type === 'agent_spawned');
    for (const id of ['s1', 's2', 's3']) expect(spawns.find((e) => e.agent === id)?.parent, id).toBeUndefined();
    expect(lesson.layout.agents.filter((a) => a.orchestrator).map((a) => a.id)).toEqual(['lead']);
    const firstResult = lesson.events.find((e) => e.type === 'result_returned' && e.to === 'lead');
    const second = spawns.find((e) => e.agent === 'w2');
    if (!firstResult || !second) throw new Error('missing events');
    expect(second.t).toBeGreaterThan(firstResult.t + 1.6);
  });

  it('lesson 6: no orchestrator, no parents, and the baton ends where the work ends', () => {
    const lesson = byId('peer-swarms');
    expect(lesson.layout.agents.filter((a) => a.orchestrator)).toEqual([]);
    for (const e of lesson.events) if (e.type === 'agent_spawned') expect(e.parent).toBeUndefined();
    expect(lesson.events.some((e) => e.type === 'brief_sent' || e.type === 'result_returned')).toBe(false);
    expect(lesson.events.filter((e) => e.type === 'handoff').length).toBeGreaterThanOrEqual(3);
    expect(sceneAt(lesson, lesson.duration).baton?.holder).toBe('tester');
  });

  it('lesson 1: with subagents, the orchestrator ends far below its limit', () => {
    const lesson = byId('why-subagents');
    const lead = sceneAt(lesson, lesson.duration).agents.find((a) => a.id === 'lead');
    expect(lead?.fill).toBeLessThan(0.4);
  });

  it('lesson 2: the thin brief leaves the subagent knowing far less than the full brief does', () => {
    const lesson = byId('the-brief');
    const briefs = lesson.events.filter((e) => e.type === 'brief_sent');
    expect(briefs.map((b) => b.to)).toEqual(['guesser', 'informed']);
    expect(briefs[1].tokens).toBeGreaterThanOrEqual(briefs[0].tokens * 8);
    const results = lesson.events.filter((e) => e.type === 'result_returned');
    expect(results[0].tokens).toBeGreaterThan(results[1].tokens * 4);
  });

  it('lesson 3: the subagent fills its own ring while the orchestrator only gains the summary', () => {
    const lesson = byId('context-isolation');
    const result = lesson.events.find((e) => e.type === 'result_returned');
    if (result?.type !== 'result_returned') throw new Error('no result');
    const before = sceneAt(lesson, result.t - 0.01).agents;
    const after = sceneAt(lesson, result.t + 5).agents;
    const used = (list: typeof before, id: string) => list.find((a) => a.id === id)?.contextUsed ?? 0;
    expect(before.find((a) => a.id === 'first')?.fill).toBeGreaterThan(0.8);
    expect(used(after, 'lead') - used(before, 'lead')).toBe(result.tokens);
  });
});

describe('lessons 7 to 9', () => {
  const known: FormId[] = ['agent', 'working', 'waiting', 'done', 'error', 'context', 'delegation', 'brief', 'result', 'summarising', 'message', 'handoff', 'tool', 'cost'];
  const newIn = (id: string) => allForms(id).filter((f) => !known.includes(f));
  const total = (id: string, agents: string[]) => {
    const lesson = byId(id);
    const { byAgent } = sceneAt(lesson, lesson.duration).tokens;
    return agents.reduce((sum, a) => sum + (byAgent[a] ?? 0), 0);
  };

  it('lesson 7 adds shared memory and the conflict, and nothing else', () => {
    expect(newIn('shared-memory')).toEqual(['memory', 'conflict']);
  });

  it('lesson 7: a note is read by an agent that did not write it, and the conflict is put right by the end', () => {
    const lesson = byId('shared-memory');
    const write = lesson.events.find((e) => e.type === 'memory_write');
    const read = lesson.events.find((e) => e.type === 'memory_read');
    if (write?.type !== 'memory_write' || read?.type !== 'memory_read') throw new Error('missing events');
    expect(read.key).toBe(write.key);
    expect(read.agent).not.toBe(write.agent);
    expect(read.t).toBeGreaterThan(write.t);
    const conflict = lesson.events.find((e) => e.type === 'conflict');
    if (conflict?.type !== 'conflict') throw new Error('no conflict');
    expect(sceneAt(lesson, conflict.t + 3).memory.entries.some((n) => n.conflicted)).toBe(true);
    expect(sceneAt(lesson, lesson.duration).memory.entries.some((n) => n.conflicted)).toBe(false);
  });

  it('lesson 8 adds the failure and the retry', () => {
    expect(newIn('failure-and-verification')).toEqual(['failure', 'retry']);
  });

  it('lesson 8: the visible failure is retried, and the hidden one is only caught by the checker', () => {
    const lesson = byId('failure-and-verification');
    const failure = lesson.events.find((e) => e.type === 'failure');
    const retries = lesson.events.filter((e) => e.type === 'retry');
    if (failure?.type !== 'failure' || retries[0]?.type !== 'retry' || retries[1]?.type !== 'retry') throw new Error('missing events');
    expect(retries[0].agent).toBe(failure.agent);
    expect(retries[0].t).toBeGreaterThan(failure.t);
    // The second retry is for the other subagent, and only happens after the checker has reported.
    const verdict = lesson.events.find((e) => e.type === 'result_returned' && e.from === 'checker');
    expect(retries[1].agent).not.toBe(failure.agent);
    expect(retries[1].t).toBeGreaterThan((verdict?.t ?? Infinity) + 1.6);
    expect(sceneAt(lesson, lesson.duration).agents.filter((a) => a.status !== 'done').map((a) => a.id)).toEqual([]);
  });

  it('lesson 9 adds no new form, and the team really does cost several times what one agent does', () => {
    expect(newIn('cost')).toEqual([]);
    const solo = total('cost', ['solo']);
    const team = total('cost', ['lead', 'w1', 'w2']);
    expect(solo).toBeGreaterThan(0);
    expect(team / solo).toBeGreaterThanOrEqual(4);
  });

  it('lesson 9: the check starts only after the fix has come back, because it depends on it', () => {
    const { events } = byId('cost');
    const fixed = events.find((e) => e.type === 'agent_finished' && e.agent === 'w1');
    const checker = events.find((e) => e.type === 'agent_spawned' && e.agent === 'w2');
    if (!fixed || !checker) throw new Error('missing events');
    expect(checker.t).toBeGreaterThan(fixed.t);
  });

  it('lesson 9 says the numbers the meter will show', () => {
    const lesson = byId('cost');
    const solo = total('cost', ['solo']);
    const all = sceneAt(lesson, lesson.duration).tokens.total;
    const text = lesson.steps.map((s) => `${s.caption} ${s.notice ?? ''}`).join(' ');
    expect(text).toContain(`${solo} tokens`);
    expect(text).toContain(`${all - solo} tokens`);
  });
});

describe('lesson 10: the gate', () => {
  const lesson = byId('the-gate');
  const calls = lesson.events.filter((e) => e.type === 'tool_call');

  it('adds the gate and its outcomes, on top of forms the earlier lessons used', () => {
    const before = lessons.filter((l) => l !== lesson).flatMap((l) => allForms(l.id));
    expect(allForms('the-gate').filter((f) => !before.includes(f))).toEqual(['gate', 'asked', 'refused']);
  });

  it('shows allowed, refused and asked, then one open door, and ends with the job done a safer way', () => {
    expect(calls.map((c) => c.gate)).toEqual(['allowed', 'refused', 'asked', 'allowed']);
    const [, refused, asked] = calls;
    expect(asked.tool).not.toBe(refused.tool);
    expect(sceneAt(lesson, lesson.duration).agents[0].status).toBe('done');
  });

  it('puts the reason for the refusal into the agent\'s context window', () => {
    const refused = calls[1];
    const used = (t: number) => sceneAt(lesson, t).agents[0].contextUsed;
    expect(refused.tokens).toBeGreaterThan(0);
    expect(used(refused.t + refused.duration! + 1) - used(refused.t)).toBe(refused.tokens);
  });

  it('shows the agent waiting for exactly as long as the person is being asked', () => {
    const asked = calls[2];
    for (let t = asked.t; t < asked.t + asked.duration!; t += 0.1) {
      const scene = sceneAt(lesson, t);
      const { mark } = gatedCall('asked', scene.toolCalls[0].progress, 0.5);
      // Within a tenth of a second, which is as finely as the script writes its times.
      const near = [0.1, -0.1].map((d) => gatedCall('asked', (t + d - asked.t) / asked.duration!, 0.5).mark);
      if (near.every((m) => m === mark)) expect(scene.agents[0].status, `${t}`).toBe(mark === 'waiting' ? 'waiting' : 'working');
    }
  });

  it('says what a gate does not do: it is not the only protection', () => {
    const text = lesson.steps.map((s) => `${s.caption} ${s.notice ?? ''}`).join(' ');
    expect(text).toMatch(/sandbox/);
    expect(text).toMatch(/account/);
  });
});

describe('lesson 1', () => {
  it('quotes the token totals that its meter shows', () => {
    const lesson = byId('why-subagents');
    const { solo, ...team } = sceneAt(lesson, lesson.duration).tokens.byAgent;
    const total = Object.values(team).reduce((n, t) => n + t, 0);
    expect(lesson.steps[lesson.steps.length - 1].notice).toContain(`The team used ${total.toLocaleString('en-US')} tokens and the agent alone used ${solo.toLocaleString('en-US')}.`);
  });
});

describe('lesson 7', () => {
  it('says that the note which two agents clash over is a new one', () => {
    const lesson = byId('shared-memory');
    const clash = lesson.events.find((e) => e.type === 'conflict')!;
    const before = lesson.events.filter((e) => e.type === 'memory_write' && e.t < clash.t).map((e) => (e as { key: string }).key);
    expect(before).not.toContain((clash as { key: string }).key);
    expect(lesson.steps.find((s) => s.id === 'conflict')!.caption).toContain('a new note');
  });
});

describe('what the lessons say about the rings', () => {
  it("lesson 5: the orchestrator's ring is plainly the fullest when the caption says so", () => {
    const lesson = byId('pipeline-vs-orchestrator');
    const fill = sceneAt(lesson, lesson.duration).agents.map((a) => ({ id: a.id, share: a.fill }));
    const lead = fill.find((a) => a.id === 'lead')!.share;
    for (const a of fill.filter((f) => f.id !== 'lead')) expect(lead - a.share).toBeGreaterThan(0.15);
    expect(lead).toBeLessThan(sizes.ring.warnAt);
  });
});

describe('questions in lessons', () => {
  it('offer two to four different answers, and are followed by the step that shows which is right', () => {
    const asked = lessons.flatMap((l) => l.steps.map((step, i) => ({ step, last: i === l.steps.length - 1, id: `${l.id}/${step.id}` }))).filter((a) => a.step.predict);
    // Each lesson stops once, and the same place in the list is never the safe guess.
    expect(asked.map((a) => a.id)).toEqual([
      'reading-the-picture/delegation', 'orchestrators-and-subagents/parallel', 'why-subagents/filling', 'the-brief/blank', 'context-isolation/summary',
      'fan-out-fan-in/fan-in', 'pipeline-vs-orchestrator/orchestrator', 'peer-swarms/handoff', 'shared-memory/read', 'failure-and-verification/retry',
      'cost/fix', 'the-gate/allowed',
    ]);
    const places = asked.map((a) => a.step.predict!.answer);
    for (const place of [0, 1, 2]) expect(places.filter((p) => p === place).length).toBe(4);
    for (const { step, last, id } of asked) {
      const { options, answer } = step.predict!;
      expect(last, id).toBe(false);
      expect(options.length, id).toBeGreaterThanOrEqual(2);
      expect(options.length, id).toBeLessThanOrEqual(4);
      expect(new Set(options).size, id).toBe(options.length);
      expect(options[answer], id).toBeDefined();
    }
  });
});
