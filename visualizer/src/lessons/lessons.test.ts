import { describe, expect, it } from 'vitest';
import { FORMS, formsSeen, type FormId } from '../timeline/forms';
import { sceneAt } from '../timeline/sceneAt';
import { validateScript } from '../timeline/validate';
import { lessons } from './index';

const byId = (id: string) => {
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) throw new Error(`no lesson called ${id}`);
  return lesson;
};
const allForms = (id: string) => formsSeen(byId(id).events, Infinity);

describe('the lesson list', () => {
  it('holds lessons 0 to 3 in order, each with its own id', () => {
    expect(lessons.map((l) => l.id)).toEqual(['reading-the-picture', 'why-subagents', 'the-brief', 'context-isolation']);
    lessons.forEach((l, i) => expect(l.title.startsWith(`Lesson ${i}: `), l.title).toBe(true));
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

describe('one new idea per lesson', () => {
  const core: FormId[] = ['agent', 'working', 'waiting', 'done', 'context', 'delegation', 'brief', 'result', 'cost'];
  const newIn = (id: string, before: FormId[]) => allForms(id).filter((f) => !before.includes(f));

  it('lesson 0 teaches the core picture and nothing else', () => {
    expect(allForms('reading-the-picture')).toEqual(FORMS.filter((f) => core.includes(f)));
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

describe('what each lesson shows', () => {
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
