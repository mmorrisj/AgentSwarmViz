import { describe, expect, it } from 'vitest';
import type { TimelineEvent } from '../lessons/types';
import { timings } from '../theme';
import { toolTally } from './toolTally';

const call = (t: number, agent: string, tool: string): TimelineEvent => ({ t, type: 'tool_call', agent, tool });

const events: TimelineEvent[] = [
  { t: 0, type: 'agent_spawned', agent: 'main' },
  call(1, 'main', 'Read'),
  call(2, 'main', 'Bash'),
  call(3, 'helper', 'Bash'),
  call(4, 'main', 'Read'),
  call(5, 'main', 'Bash'),
  { t: 6, type: 'agent_status_changed', agent: 'main', status: 'idle' },
];

describe('toolTally', () => {
  it('counts only the calls made so far', () => {
    expect(toolTally(events, 0.5)).toEqual({ total: 0, failed: 0, denied: 0, rows: [] });
    const tally = toolTally(events, 2);
    expect(tally.total).toBe(2);
    expect(tally.rows.map((r) => [r.tool, r.count])).toEqual([['Read', 1], ['Bash', 1]]);
  });

  it('puts the most-used tool first, and a tie goes to the tool used first', () => {
    expect(toolTally(events, 4).rows.map((r) => r.tool)).toEqual(['Read', 'Bash']);
    expect(toolTally(events, 10).rows.map((r) => [r.tool, r.count])).toEqual([['Bash', 3], ['Read', 2]]);
  });

  it('splits each count by agent', () => {
    const bash = toolTally(events, 10).rows[0];
    expect(bash.byAgent).toEqual([{ agent: 'main', count: 2 }, { agent: 'helper', count: 1 }]);
  });

  it('lights a row just after its tool is called, and only then', () => {
    const now = toolTally(events, 5 + timings.tally.lit / 2);
    expect(now.rows.find((r) => r.tool === 'Bash')?.lit).toBe(true);
    expect(now.rows.find((r) => r.tool === 'Read')?.lit).toBe(false);
    expect(toolTally(events, 5 + timings.tally.lit + 0.01).rows.every((r) => !r.lit)).toBe(true);
  });

  it('lowers the counts again when the run goes back', () => {
    expect(toolTally(events, 10).total).toBe(5);
    expect(toolTally(events, 3).total).toBe(3);
  });

  it('counts failures and denials apart from the calls, only once they happen', () => {
    const run: TimelineEvent[] = [
      call(1, 'main', 'Bash'),
      { t: 2, type: 'tool_failed', agent: 'main', tool: 'Bash', why: 'error', code: 1 },
      call(3, 'main', 'Bash'),
      { t: 4, type: 'tool_failed', agent: 'main', tool: 'Bash', why: 'denied' },
      call(5, 'main', 'Read'),
    ];
    expect(toolTally(run, 1.5)).toMatchObject({ total: 1, failed: 0, denied: 0 });
    const end = toolTally(run, 10);
    expect(end).toMatchObject({ total: 3, failed: 1, denied: 1 });
    expect(end.rows.map((r) => [r.tool, r.count, r.failed, r.denied])).toEqual([['Bash', 2, 1, 1], ['Read', 1, 0, 0]]);
  });

  it('still shows a failure whose call was never recorded', () => {
    const row = toolTally([{ t: 1, type: 'tool_failed', agent: 'main', tool: 'Bash', why: 'error' }], 2).rows[0];
    expect(row).toMatchObject({ tool: 'Bash', count: 0, failed: 1 });
  });
});
