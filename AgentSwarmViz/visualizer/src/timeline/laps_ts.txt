import type { TimelineEvent } from '../lessons/types';
import { timings } from '../theme';

/**
 * The agent and the moment one event ends a lap of that agent's loop: something the
 * agent does (calls a tool, sends a brief, a result or a message, hands over the
 * baton) or takes in from its own work (its context grows). Anything else ends no lap.
 */
function lapEnd(e: TimelineEvent): string | null {
  switch (e.type) {
    case 'tool_call':
      return e.agent;
    case 'brief_sent':
    case 'result_returned':
    case 'message_sent':
      return e.from;
    case 'handoff':
      return e.from ?? null;
    case 'context_changed':
      return e.delta > 0 ? e.agent : null;
    default:
      return null;
  }
}

/**
 * The script's events with one lap of the agent loop added before each action, so
 * the loop is drawn wherever an agent does something, without the script saying so.
 * A lap starts a fixed lead before its action, but never before the agent exists or
 * before its previous lap ended; actions too close together share one lap. A script
 * that writes its own turns for an agent keeps them, and gets no derived laps for it.
 */
export function withActionLaps(events: readonly TimelineEvent[]): TimelineEvent[] {
  const { lead, shortest, afterSpawn } = timings.lap;
  const written = new Set(events.flatMap((e) => (e.type === 'agent_turn' ? [e.agent] : [])));
  const born = new Map<string, number>();
  const lastEnd = new Map<string, number>();
  const laps: TimelineEvent[] = [];
  const ordered = [...events].sort((a, b) => a.t - b.t);
  for (const e of ordered) {
    if (e.type === 'agent_spawned' && !born.has(e.agent)) born.set(e.agent, e.t);
    const agent = lapEnd(e);
    if (agent === null || written.has(agent) || !born.has(agent)) continue;
    const start = Math.max(e.t - lead, born.get(agent)! + afterSpawn, lastEnd.get(agent) ?? -Infinity);
    if (e.t - start < shortest) continue;
    laps.push({ t: start, type: 'agent_turn', agent, duration: e.t - start });
    lastEnd.set(agent, e.t);
  }
  return [...events, ...laps];
}

const derived = new WeakMap<readonly TimelineEvent[], TimelineEvent[]>();

/**
 * The events a script plays: its own, plus a lap before each action when its layout
 * asks for them. Kept per script so the scene's own cache holds between frames.
 */
export function playedEvents(script: { layout: { actionLaps?: boolean }; events: readonly TimelineEvent[] }): readonly TimelineEvent[] {
  if (!script.layout.actionLaps) return script.events;
  let out = derived.get(script.events);
  if (!out) {
    out = withActionLaps(script.events);
    derived.set(script.events, out);
  }
  return out;
}
