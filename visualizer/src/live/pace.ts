import type { TimelineEvent } from '../lessons/types';
import { timings } from '../theme';
import { durationOf } from '../timeline/sceneAt';
import type { EventBody, RunEvent } from './runEvents';

/** Who has to be free before an event can start, and who it keeps busy until it lands. */
function partsOf(body: EventBody): { actors: string[]; busy: string[] } {
  switch (body.type) {
    case 'agent_spawned':
      return { actors: body.parent === undefined ? [] : [body.parent], busy: [body.agent] };
    case 'brief_sent':
    case 'result_returned':
    case 'message_sent':
      return { actors: [body.from], busy: [body.to] };
    case 'handoff':
      return { actors: [body.from ?? body.to], busy: [body.to] };
    case 'conflict':
      return { actors: [...body.agents], busy: [...body.agents] };
    case 'harness_started':
      return { actors: [], busy: [] };
    default:
      return { actors: [body.agent], busy: [body.agent] };
  }
}

/** How long an event keeps the agent at its far end busy. */
function lengthOf(body: EventBody): number {
  if (body.type === 'agent_spawned') return timings.spawn;
  return durationOf({ ...body, t: 0 } as TimelineEvent);
}

/**
 * When to show each event of a run, in seconds from the start of the picture.
 *
 * Real gaps are kept where they can be followed: at least `stagger` apart, so
 * a fast script does not flash past, and at most `maxGap`, so nobody watches
 * an empty scene. An agent never acts before what was sent to it has arrived.
 *
 * Each time depends only on the events before it, so a run that is still
 * growing never changes the times already shown.
 */
/**
 * How a run is timed: `watch` re-spaces events so each can be followed (the default for lab
 * runs); `real` keeps the recorded times exactly, for a recorded real session replayed at speed.
 */
export type Pace = 'watch' | 'real';

export function paceRun(events: readonly RunEvent[], pace: Pace = 'watch'): number[] {
  const { stagger, maxGap, leadIn } = timings.live;
  // Real time: when each event happened, from the first one. Nothing is re-spaced, so a packet may
  // still be drawn travelling when its receiver acts; in reality the hand-over is instant.
  if (pace === 'real') return events.map((event) => leadIn + Math.max(0, event.ts - (events[0]?.ts ?? event.ts)));
  const freeAt = new Map<string, number>();
  const times: number[] = [];
  events.forEach((event, i) => {
    const { actors, busy } = partsOf(event.body);
    let t: number = leadIn;
    if (i > 0) {
      const gap = event.ts - events[i - 1].ts;
      t = times[i - 1] + Math.min(maxGap, Math.max(stagger, Number.isFinite(gap) ? gap : stagger));
    }
    for (const actor of actors) t = Math.max(t, freeAt.get(actor) ?? 0);
    const end = t + lengthOf(event.body);
    for (const agent of busy) freeAt.set(agent, Math.max(freeAt.get(agent) ?? 0, end));
    times.push(t);
  });
  return times;
}
