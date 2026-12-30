import type { Layout, Step, TimelineEvent } from '../lessons/types';
import { STACK_LIFT, view } from '../lessons/views';
import { sizes, timings } from '../theme';
import { agentsIn, durationOf } from '../timeline/sceneAt';
import { captionFor } from './captions';
import { frameAgents, layoutRun } from './layout';
import { paceRun, type Pace } from './pace';
import { runPhases } from './runPhases';
import { runSteps, type RunStep } from './runSteps';
import type { EventBody, RunEvent } from './runEvents';

/** Stand-in text of `words` words, at most `max` characters, for the screen to draw as bars. */
export function blurred(words: number, max: number): string {
  const lengths = [4, 2, 6, 3, 5, 7, 3, 4];
  const out: string[] = [];
  let used = 0;
  for (let i = 0; i < Math.max(1, words); i++) {
    const word = 'x'.repeat(lengths[i % lengths.length]);
    if (used + word.length + (out.length ? 1 : 0) > max) break;
    out.push(word);
    used += word.length + (out.length > 1 ? 1 : 0);
  }
  return out.join(' ');
}

/** Approaches named only where a sentence beside them explains the name, which a run with no harness does not have. */
const NEEDS_EXPLAINING = new Set(['Planning', 'Waiting', 'Working alone', 'Delegated', 'Combine']);

/** The events drawn as a pulse along their line in a run at real speed. */
const PULSED = new Set(['brief_sent', 'result_returned', 'message_sent', 'request_received', 'answer_sent']);

/** A run in the same form as a lesson, so the same timeline and renderer can draw it. */
export interface RunScript {
  layout: Layout;
  events: readonly TimelineEvent[];
  /** One step per event, captioned with what the event was. */
  steps: readonly Step[];
  duration: number;
  /** Events that named an agent which had not started, and so could not be drawn. */
  dropped: number;
  /** The run as numbered steps, for the step list beside the picture. */
  list: readonly RunStep[];
  /** The approach at each step (Fan-out, In parallel, Fan-in...), named beside the step number. */
  phases: readonly string[];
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
 * Which call each refusal belongs to: from the index of a tool call to the index of the event that says
 * it was not allowed. A call is recorded before it is checked, so its refusal comes later. It is the
 * agent's latest call to that tool that is not yet matched. A refusal with no call maps from itself.
 */
export function refusedCalls(bodies: readonly EventBody[]): Map<number, number> {
  const out = new Map<number, number>();
  const open = new Map<string, number[]>();
  bodies.forEach((body, i) => {
    if (body.type !== 'tool_call' && body.type !== 'tool_failed') return;
    const key = JSON.stringify([body.agent, body.tool]);
    const calls = open.get(key) ?? [];
    open.set(key, calls);
    if (body.type === 'tool_call') calls.push(i);
    // Any failure ends a call, so a later refusal is never matched to one that is already over.
    else {
      const call = calls.pop();
      if (body.why === 'denied') out.set(call ?? i, i);
    }
  });
  return out;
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
  const gated = layout.harnesses?.some((h) => h.gate) ?? false;
  const refusals = gated ? refusedCalls(usable.map((e) => e.body)) : new Map<number, number>();
  const refused = new Set(refusals.values());
  const events = usable.map((event, i) => {
    const pulsed = pace === 'real' && PULSED.has(event.body.type);
    // The screen shows a request or answer as bars of the right length: a run keeps no words.
    const screen = event.body.type === 'request_received' || event.body.type === 'answer_sent'
      ? { text: blurred(event.body.tokens, event.body.type === 'request_received' ? sizes.live.requestChars : sizes.live.answerChars) }
      : {};
    const no = refusals.get(i);
    const gate = refused.has(i) ? { atGate: true } : no !== undefined ? { gate: 'held', duration: times[no] - times[i] } : {};
    return ({ ...event.body, t: times[i], ...screen, ...gate, ...(pulsed ? { duration: timings.pulse.travel } : {}) }) as TimelineEvent;
  });
  // With a harness, the camera rises and stands back far enough to show the whole stack.
  const frame = layout.harnesses?.length
    ? (x: number, z: number, distance: number) => view(x, z, Math.max(distance, sizes.live.stackDistance), STACK_LIFT)
    : view;

  const budgets = new Map(layout.agents.map((a) => [a.id, a.contextBudget]));
  const held = new Map<string, number>();
  let shown = 0;
  const phases = runPhases(usable.map((e) => e.body));
  const steps: Step[] = events.map((event, i) => {
    if (event.type === 'agent_spawned') shown += 1;
    const step: Step = {
      id: `e${i}`,
      at: i === 0 ? 0 : event.t,
      caption: captionFor(usable[i].body, usable[i].orchestrator, gated),
      // The camera steps back as the team grows, and only then.
      camera: frameAgents(layout.agents.slice(0, shown), frame),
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
    // What to notice: anything urgent first (a ring overflowing); then, for a session recorded from a
    // real harness, the approach it is taking at this moment; then, at real speed, when it happened.
    // A lab run keeps its notices for what matters there: its approach is named beside the step number.
    const approach = layout.harnesses?.length ? phases[i].explain : '';
    const when = pace === 'real' ? `Recorded at +${(usable[i].ts - usable[0].ts).toFixed(3)} s.` : '';
    const notice = [step.notice, approach, when].filter(Boolean).join(' ');
    if (notice) step.notice = notice;
    return step;
  });

  const last = events[events.length - 1];
  return { layout, events, steps, duration: last ? last.t + timings.live.maxGap : 0, dropped: run.length - usable.length, list: runSteps(usable, times), phases: phases.map((p) => (layout.harnesses?.length || !NEEDS_EXPLAINING.has(p.label) ? p.label : '')) };
}
