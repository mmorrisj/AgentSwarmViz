import { timings } from '../theme';
import { backlog } from './catchUp';
import type { Pace } from './pace';
import type { RunEvent } from './runEvents';

/**
 * How a run opens. A Claude Code session that is still going opens in real time at its newest event,
 * because the learner wants to see what it is doing now. Everything else opens slowed down, from the
 * start: a lab script is over in a moment, and a finished session is there to be studied.
 */

/** Whether this is a session recorded from a real harness that has not ended. A resumed session is going again. */
export function stillGoing(events: readonly RunEvent[]): boolean {
  if (!events.some((e) => e.body.type === 'harness_started')) return false;
  let main: string | undefined;
  let going = true;
  for (const { body } of events) {
    if (main === undefined && body.type === 'agent_spawned' && body.parent === undefined) main = body.agent;
    else if (body.type === 'agent_finished' && body.agent === main) going = false;
    else if (body.type === 'agent_status_changed' && body.agent === main) going = true;
  }
  return going;
}

export const openingPace = (events: readonly RunEvent[]): Pace => (stillGoing(events) ? 'real' : 'watch');

/**
 * Where to start in a session that is still going: just before its newest event. Null when that is
 * so near that it is better to play up to it, as when the page was open before the session began.
 */
export function joinAt(events: readonly RunEvent[], eventTimes: readonly number[], time: number): number | null {
  if (!stillGoing(events) || backlog(eventTimes, time) <= timings.live.catchUp.start) return null;
  return eventTimes[eventTimes.length - 1] - timings.live.leadIn;
}
