import type { Layout, Step, TimelineEvent } from '../lessons/types';
import { view } from '../lessons/views';
import { timings } from '../theme';
import { agentsIn, durationOf } from '../timeline/sceneAt';
import { captionFor } from './captions';
import { frameAgents, layoutRun } from './layout';
import { paceRun, type Pace } from './pace';
import type { RunEvent } from './runEvents';

/** The events drawn as a pulse along their line in a run at real speed. */
const PULSED = new Set(['brief_sent', 'result_returned', 'message_sent']);

/** A run in the same form as a lesson, so the same timeline and renderer can draw it. */
export interface RunScript {
  layout: Layout;
  events: readonly TimelineEvent[];
  /** One step per event, captioned with what the event was. */
  steps: readonly Step[];
  duration: number;
  /** Events that named an agent which had not started, and so could not be drawn. */
  dropped: number;
}

/** Tokens an event adds to an agent's context window, for the "over budget" notice. */
function received(e: TimelineEvent): { agent: string; tokens: number } | null {
  switch (e.type) {
    case 'brief_sent':
    case 'result_returned':
    case 'message_sent':
      return { agent: e.to, tokens: e.tokens };
    case 'context_changed':
      return { agent: e.agent, tokens: e.delta };
    case 'tool_call':
    case 'memory_read':
    case 'retry':
      return { agent: e.agent, tokens: e.tokens ?? 0 };
    default:
      return null;
  }
}

/**
 * Turns the events of a run into a script. Pure, and steady as a run grows:
 * adding events to the end never changes the layout, times or captions of the
 * events already there.
 */
export function scriptFromRun(run: readonly RunEvent[], pace: Pace = 'watch'): RunScript {
  // An event can only be drawn once every agent it names has started.
  const started = new Set<string>();
  const usable = run.filter((event) => {
    const body = event.body;
    const names = agentsIn({ ...body, t: 0 } as TimelineEvent);
    if (body.type === 'agent_spawned') {
      if (started.has(body.agent) || (body.parent !== undefined && !started.has(body.parent))) return false;
      started.add(body.agent);
      return true;
    }
    return names.every((name) => started.has(name));
  });

  // At real speed, briefs, results and messages fire along their line, quickly enough to keep up.
  const layout = pace === 'real' ? { ...layoutRun(usable), pulses: true } : layoutRun(usable);
  const times = paceRun(usable, pace);
  const events = usable.map((event, i) => {
    const pulsed = pace === 'real' && PULSED.has(event.body.type);
    return ({ ...event.body, t: times[i], ...(pulsed ? { duration: timings.pulse.travel } : {}) }) as TimelineEvent;
  });

  const budgets = new Map(layout.agents.map((a) => [a.id, a.contextBudget]));
  const held = new Map<string, number>();
  let shown = 0;
  const steps: Step[] = events.map((event, i) => {
    if (event.type === 'agent_spawned') shown += 1;
    const step: Step = {
      id: `e${i}`,
      at: i === 0 ? 0 : event.t,
      caption: captionFor(usable[i].body, usable[i].orchestrator),
      // The camera steps back as the team grows, and only then.
      camera: frameAgents(layout.agents.slice(0, shown), view),
    };
    const gain = received(event);
    if (gain) {
      const before = held.get(gain.agent) ?? 0;
      const after = Math.max(0, before + gain.tokens);
      held.set(gain.agent, after);
      const budget = budgets.get(gain.agent) ?? Infinity;
      if (before <= budget && after > budget) {
        // Something that travels has not arrived yet when its step begins.
        step.notice =
          durationOf(event) > 0
            ? `When this arrives, ${gain.agent} holds ${after} tokens, which is more than its budget of ${budget}. Its ring overflows.`
            : `${gain.agent} now holds ${after} tokens, which is more than its budget of ${budget}. Its ring overflows.`;
      }
    }
    if (pace === 'real') {
      // A real session replayed at its own speed: say when this really happened.
      const when = `Recorded at +${(usable[i].ts - usable[0].ts).toFixed(3)} s.`;
      step.notice = step.notice ? `${when} ${step.notice}` : when;
    }
    return step;
  });

  const last = events[events.length - 1];
  return { layout, events, steps, duration: last ? last.t + timings.live.maxGap : 0, dropped: run.length - usable.length };
}
