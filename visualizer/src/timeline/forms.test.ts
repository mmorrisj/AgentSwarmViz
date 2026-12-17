import { describe, expect, it } from 'vitest';
import { everyEvent } from '../lessons/everyEvent';
import { formsSeen } from './forms';

const seen = (t: number) => formsSeen(everyEvent.events, t);

describe('formsSeen', () => {
  it('is empty before anything happens', () => {
    expect(formsSeen(everyEvent.events, -1)).toEqual([]);
  });

  it('starts with the agent and its context ring', () => {
    expect(seen(0.5)).toEqual(['agent', 'context']);
  });

  it('adds each form when its first event starts, and never removes one', () => {
    expect(seen(1)).toContain('delegation');
    expect(seen(1.9)).not.toContain('brief');
    expect(seen(2)).toContain('brief');
    expect(seen(4)).toContain('working');
    expect(seen(5)).toContain('tool');
    expect(seen(6.5)).toEqual(expect.arrayContaining(['result', 'summarising']));
    expect(seen(8.5)).toContain('done');
    expect(seen(11)).toEqual(expect.arrayContaining(['failure', 'error']));
    expect(seen(12.5)).toContain('retry');
    expect(seen(14.5)).toContain('memory');
    expect(seen(17.5)).toContain('conflict');
    expect(seen(19.5)).toContain('handoff');
    expect(seen(21)).toContain('message');
    expect(seen(25)).toContain('waiting');
    expect(seen(28)).toEqual(expect.arrayContaining(seen(12)));
  });

  it('adds the token meter once tokens are first counted', () => {
    expect(seen(1.9)).not.toContain('cost');
    expect(seen(2)).toContain('cost');
  });

  it('lists forms in one fixed order, whatever order they appeared in', () => {
    const all = seen(28);
    expect(all.indexOf('agent')).toBeLessThan(all.indexOf('brief'));
    expect(all.indexOf('brief')).toBeLessThan(all.indexOf('memory'));
    expect(new Set(all).size).toBe(all.length);
  });

  it('only counts a result as summarising when it comes back smaller', () => {
    expect(formsSeen([{ t: 0, type: 'result_returned', from: 'a', to: 'b', tokens: 50 }], 1)).not.toContain('summarising');
  });
});
