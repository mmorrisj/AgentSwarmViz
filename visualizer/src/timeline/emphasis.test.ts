import { describe, expect, it } from 'vitest';
import type { Step } from '../lessons/types';
import { look, timings } from '../theme';
import { intro } from '../lessons/intro';
import { sceneLabels } from '../scene/sceneLabels';
import { emphasisAt, withoutHidden } from './emphasis';
import { sceneAt } from './sceneAt';

const steps: Step[] = [
  { id: 'all', at: 0, caption: 'all' },
  { id: 'one', at: 10, caption: 'one', highlight: ['w1'] },
  { id: 'none', at: 20, caption: 'none', highlight: [] },
];
const FADE = timings.dimFade;

describe('emphasisAt', () => {
  it('shows everything at full strength when a step highlights nothing in particular', () => {
    expect(emphasisAt(steps, 5, 'w1')).toBe(1);
    expect(emphasisAt(steps, 5, 'w2')).toBe(1);
    expect(emphasisAt(steps, 25, 'w2')).toBe(1);
  });

  it('dims agents the step is not about, and keeps the ones it is about', () => {
    expect(emphasisAt(steps, 15, 'w1')).toBe(1);
    expect(emphasisAt(steps, 15, 'w2')).toBe(look.dim);
  });

  it('fades between steps rather than jumping', () => {
    const midway = emphasisAt(steps, 10 + FADE / 2, 'w2');
    expect(midway).toBeLessThan(1);
    expect(midway).toBeGreaterThan(look.dim);
    expect(emphasisAt(steps, 10 + FADE, 'w2')).toBe(look.dim);
  });

  it('takes an agent out of sight while a step hides it, and brings it back', () => {
    const hiding: Step[] = [steps[0], { id: 'other', at: 10, caption: 'other', hide: ['w1'] }, { ...steps[2] }];
    expect(emphasisAt(hiding, 15, 'w1')).toBe(0);
    expect(emphasisAt(hiding, 15, 'w2')).toBe(1);
    expect(emphasisAt(hiding, 25, 'w1')).toBe(1);
  });

  it('is full strength when there are no steps', () => {
    expect(emphasisAt([], 3, 'w1')).toBe(1);
  });
});

describe('withoutHidden', () => {
  const step = intro.steps.find((s) => s.id === 'own-program')!;
  // Late enough in the step that the second team has started.
  const t = step.at + 12;
  const emphasis = (agent: string) => emphasisAt(intro.steps, t, agent);
  const whole = sceneAt(intro, t);

  it('takes out the hidden agents, their harness and every tag that belongs to them', () => {
    const seen = withoutHidden(whole, emphasis);
    expect(whole.harnesses).toHaveLength(2);
    expect(seen.harnesses).toHaveLength(1);
    expect(seen.agents.map((a) => a.id)).toEqual(['lead', 'w1', 'w2']);
    // A tag at no strength would still leave its leader line behind.
    expect(sceneLabels(seen, intro.layout, emphasis).filter((l) => l.dim === 0)).toEqual([]);
  });

  it('keeps what they spent, and returns the same scene when nothing is hidden', () => {
    expect(withoutHidden(whole, emphasis).tokens).toBe(whole.tokens);
    expect(withoutHidden(whole, () => 1)).toBe(whole);
  });
});
