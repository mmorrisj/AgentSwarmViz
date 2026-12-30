import { AGENT_TOOLS } from './runEvents';
import type { EventBody } from './runEvents';

/** The approach a run is taking at one moment: a short name, and one plain sentence about it. The sentence is empty where it would only repeat the caption. */
export interface Phase {
  label: string;
  explain: string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The approach at each event of a run, worked out from what has happened so far: planning, working
 * alone, fan-out (starting subagents), work in parallel or delegated, fan-in (results coming back),
 * combining, and the answer. Pure, and steady as a run grows: an event's phase depends only on the
 * events up to it.
 */
export function runPhases(bodies: readonly EventBody[]): Phase[] {
  const parentOf = new Map<string, string>();
  // Counted for the current request only: a follow-up starts its own approach.
  let spawned = new Set<string>();
  let finished = new Set<string>();
  let roots = 0;
  const rootsLeft = new Set<string>();
  // In a lab run each agent says when it starts work. A harness does not say, so there every subagent counts.
  const working = new Set<string>();
  let harness = false;
  let results = 0;
  return bodies.map((body, i) => {
    if (body.type === 'harness_started') harness = true;
    if (body.type === 'agent_status_changed') working[body.status === 'working' ? 'add' : 'delete'](body.agent);
    if (body.type === 'agent_finished') {
      working.delete(body.agent);
      rootsLeft.delete(body.agent);
    }
    if (body.type === 'request_received') {
      spawned = new Set([...spawned].filter((a) => !finished.has(a)));
      finished = new Set();
      results = 0;
    }
    if (body.type === 'agent_spawned') {
      if (body.parent === undefined) {
        roots += 1;
        rootsLeft.add(body.agent);
      }
      else {
        parentOf.set(body.agent, body.parent);
        spawned.add(body.agent);
      }
    }
    if (body.type === 'agent_finished' && spawned.has(body.agent)) finished.add(body.agent);
    if (body.type === 'result_returned' && spawned.has(body.from)) results += 1;
    const started = spawned.size;
    const active = started - finished.size;
    const atOnce = harness ? active : [...spawned].filter((a) => working.has(a)).length;
    switch (body.type) {
      case 'harness_started':
        return { label: 'Start', explain: 'The harness starts and waits for a request.' };
      case 'request_received':
        return { label: 'Request', explain: `The task arrives at ${body.agent} from the screen.` };
      case 'answer_sent':
        return started > 0 && active === 0
          ? { label: 'Answer', explain: `${body.agent} combines what its subagents found and answers on the screen.` }
          : { label: 'Answer', explain: `${body.agent} answers on the screen.` };
      case 'result_returned':
        // Passed on to the next in a line, not back to the agent that asked for it.
        if (!spawned.has(body.from)) return { label: '', explain: '' };
        return { label: 'Fan-in', explain: `Results come back to ${body.to} as each subagent finishes (${results} of ${plural(started, 'subagent')}).` };
      case 'context_changed':
        if (body.compacted) return { label: 'Compact', explain: `The conversation is summed up to free space in ${body.agent}'s context window. Older detail is replaced by a summary.` };
        {
          const before = bodies[i - 1];
          if (before?.type === 'tool_failed' && before.why === 'denied' && before.agent === body.agent && body.delta > 0 && body.measured === undefined) {
            return { label: 'Not allowed', explain: `The reason for the refusal goes back to ${body.agent}, which decides what to try next.` };
          }
        }
        break;
      case 'agent_status_changed':
        if (body.resumed) return { label: 'Resume', explain: `The session is resumed, so ${body.agent} carries on from where it was.` };
        if (body.status !== 'working' && parentOf.get(body.agent) === undefined && active === 0) {
          return { label: 'Waiting', explain: `${body.agent} has answered and waits for the next request.` };
        }
        break;
      case 'agent_finished':
        if (parentOf.has(body.agent)) return { label: 'Fan-in', explain: `${body.agent} is done. ${active === 0 ? 'Every subagent has now reported back.' : `${plural(active, 'subagent')} still working.`}` };
        return { label: rootsLeft.size === 0 && body.ok !== false ? 'Done' : '', explain: '' };
      case 'agent_spawned':
        if (body.parent === undefined) return roots > 1 ? { label: 'Start', explain: `${body.agent} starts as another agent of its own.` } : { label: 'Start', explain: '' };
        return { label: 'Fan-out', explain: `${body.parent} hands part of the job to a subagent (${plural(started, 'subagent')} so far).` };
      case 'brief_sent':
        return { label: 'Fan-out', explain: `${body.from} tells ${body.to} what to do in a brief.` };
      case 'tool_failed':
        return body.why === 'denied'
          ? { label: 'Not allowed', explain: 'The harness checks each call before it runs, and refused this one.' }
          : { label: 'Tool failed', explain: 'A failed tool does not stop the agent: the error goes back to it like any other result.' };
      case 'failure':
        if (body.error !== undefined) return { label: 'Turn failed', explain: 'An error between the harness and the model ended the turn. The agent stops here until the next request.' };
        break;
      case 'tool_call':
        if ((AGENT_TOOLS as readonly string[]).includes(body.tool)) return { label: 'Fan-out', explain: `${body.agent} calls the Agent tool to start a subagent.` };
        break;
      default:
        break;
    }
    if (atOnce >= 2) return { label: 'In parallel', explain: `${plural(active, 'subagent')} work at the same time, each with its own context window.` };
    if (active > 0) return { label: 'Delegated', explain: 'A subagent works on its part of the job.' };
    if (started > 0) return { label: 'Combine', explain: 'Every subagent has reported back, so the results can be combined.' };
    if (body.type === 'tool_call') return { label: 'Working alone', explain: `${body.agent} works by itself, with no subagents.` };
    return { label: 'Planning', explain: 'The agent works out how to do the job.' };
  });
}
