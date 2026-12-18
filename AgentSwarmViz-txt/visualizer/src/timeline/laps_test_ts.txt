import { describe, expect, it } from 'vitest';
import type { TimelineEvent } from '../lessons/types';
import { timings } from '../theme';
import { playedEvents, withActionLaps } from './laps';

const laps = (events: TimelineEvent[]) => withActionLaps(events).filter((e) => e.type === 'agent_turn');
const { lead } = timings.lap;

describe('laps before actions', () => {
  it('ends a lap at each thing an agent does', () => {
    const out = laps([
      { t: 0, type: 'agent_spawned', agent: 'a' },
      { t: 10, type: 'tool_call', agent: 'a', tool: 'read file' },
      { t: 20, type: 'result_returned', from: 'a', to: 'b', tokens: 10 },
    ]);
    expect(out).toEqual([
      { t: 10 - lead, type: 'agent_turn', agent: 'a', duration: expect.closeTo(lead) },
      { t: 20 - lead, type: 'agent_turn', agent: 'a', duration: expect.closeTo(lead) },
    ]);
  });

  it('gives actions close together one shared lap, and none before the agent exists', () => {
    const out = laps([
      { t: 0, type: 'agent_spawned', agent: 'a' },
      { t: 5, type: 'brief_sent', from: 'a', to: 'b', tokens: 10 },
      { t: 5, type: 'brief_sent', from: 'a', to: 'c', tokens: 10 },
      { t: 30, type: 'context_changed', agent: 'b', delta: 50 },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ agent: 'a', t: 5 - lead });
  });

  it('starts a lap no earlier than just after the agent appears', () => {
    const out = laps([
      { t: 4, type: 'agent_spawned', agent: 'a' },
      { t: 6, type: 'context_changed', agent: 'a', delta: 50 },
    ]);
    expect(out[0].t).toBeCloseTo(4 + timings.lap.afterSpawn);
  });

  it('keeps a script\'s own turns and adds none for that agent', () => {
    const own: TimelineEvent = { t: 1, type: 'agent_turn', agent: 'a', duration: 3 };
    const out = laps([{ t: 0, type: 'agent_spawned', agent: 'a' }, own, { t: 10, type: 'tool_call', agent: 'a', tool: 'x' }]);
    expect(out).toEqual([own]);
  });

  it('only adds laps when the layout asks, and gives the same list every time', () => {
    const events: TimelineEvent[] = [{ t: 0, type: 'agent_spawned', agent: 'a' }, { t: 9, type: 'tool_call', agent: 'a', tool: 'x' }];
    expect(playedEvents({ layout: {}, events })).toBe(events);
    const once = playedEvents({ layout: { actionLaps: true }, events });
    expect(playedEvents({ layout: { actionLaps: true }, events })).toBe(once);
    expect(once.some((e) => e.type === 'agent_turn')).toBe(true);
  });
});
