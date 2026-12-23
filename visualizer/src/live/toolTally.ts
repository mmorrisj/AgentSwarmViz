import type { TimelineEvent } from '../lessons/types';
import { timings } from '../theme';

export interface TallyRow {
  tool: string;
  count: number;
  /** How many of its calls failed or were interrupted, and how many were not allowed to run. */
  failed: number;
  denied: number;
  /** Calls to this tool by each agent, in the order the agents first used it. */
  byAgent: ReadonlyArray<{ agent: string; count: number }>;
  /** The tool was called within the last moment, so its row is lit. */
  lit: boolean;
}

export interface Tally {
  total: number;
  failed: number;
  denied: number;
  /** Most-used first; a tie goes to the tool used first. */
  rows: readonly TallyRow[];
}

/**
 * How many times each tool has been called by time `t`. It is worked out from the events alone,
 * so going back in the run lowers the counts again.
 */
export function toolTally(events: readonly TimelineEvent[], t: number): Tally {
  const tools = new Map<string, { count: number; failed: number; denied: number; first: number; last: number; agents: Map<string, number> }>();
  let total = 0;
  events.forEach((e, i) => {
    if ((e.type !== 'tool_call' && e.type !== 'tool_failed') || e.t > t + 1e-6) return;
    const row = tools.get(e.tool) ?? { count: 0, failed: 0, denied: 0, first: i, last: e.t, agents: new Map<string, number>() };
    tools.set(e.tool, row);
    if (e.type === 'tool_failed') {
      if (e.why === 'denied') row.denied += 1;
      else row.failed += 1;
      return;
    }
    total += 1;
    row.count += 1;
    row.last = Math.max(row.last, e.t);
    row.agents.set(e.agent, (row.agents.get(e.agent) ?? 0) + 1);
  });
  const rows = [...tools.entries()]
    .sort(([, a], [, b]) => b.count - a.count || a.first - b.first)
    .map(([tool, r]) => ({
      tool,
      count: r.count,
      failed: r.failed,
      denied: r.denied,
      byAgent: [...r.agents.entries()].map(([agent, count]) => ({ agent, count })),
      lit: t - r.last < timings.tally.lit,
    }));
  const sum = (key: 'failed' | 'denied') => rows.reduce((n, r) => n + r[key], 0);
  return { total, failed: sum('failed'), denied: sum('denied'), rows };
}
