import { describe, expect, it } from 'vitest';
import { formsSeen } from '../timeline/forms';
import { sceneAt } from '../timeline/sceneAt';
import { validateScript } from '../timeline/validate';
import { placeholder } from './placeholder';

describe('the placeholder lesson', () => {
  it('has no script problems', () => {
    expect(validateScript(placeholder)).toEqual([]);
  });

  it('gives every step its own camera view', () => {
    for (const step of placeholder.steps) expect(step.camera, step.id).toBeDefined();
  });

  it('only highlights agents that are on screen by the end of that step', () => {
    placeholder.steps.forEach((step, i) => {
      const end = placeholder.steps[i + 1]?.at ?? placeholder.duration;
      const visible = sceneAt(placeholder, end).agents.map((a) => a.id);
      for (const id of step.highlight ?? []) expect(visible, `${step.id} highlights ${id}`).toContain(id);
    });
  });

  it('ends with everything settled: nothing in flight and no agent still working', () => {
    const end = sceneAt(placeholder, placeholder.duration);
    expect(end.packets).toEqual([]);
    expect(end.effects).toEqual([]);
    expect(end.agents.filter((a) => a.status === 'working')).toEqual([]);
  });

  it('introduces the forms its captions talk about, in the step that talks about them', () => {
    const seenBy = (stepId: string) => {
      const i = placeholder.steps.findIndex((s) => s.id === stepId);
      return formsSeen(placeholder.events, (placeholder.steps[i + 1]?.at ?? placeholder.duration) - 0.01);
    };
    expect(seenBy('one-agent')).toEqual(['agent', 'working', 'context', 'cost']);
    expect(seenBy('brief')).toEqual(expect.arrayContaining(['delegation', 'brief']));
    expect(seenBy('summary')).toEqual(expect.arrayContaining(['result', 'summarising', 'done']));
    expect(seenBy('retry')).toEqual(expect.arrayContaining(['failure', 'retry']));
  });
});
