import { captionFor } from './captions';
import type { RunEvent } from './runEvents';

/** One line of a run's step list, numbered by the events it covers, as the caption numbers them: what happened, when in the picture, and when it was recorded. */
export interface RunStep {
  first: number;
  last: number;
  text: string;
  /** When it plays, in seconds into the picture. */
  at: number;
  /** When it was recorded, in seconds after the run's first event. */
  recorded: number;
  /** Something failed or was refused at this step, so the list marks it. */
  wrong: boolean;
}

const isWrong = ({ body }: RunEvent) => body.type === 'tool_failed' || body.type === 'failure' || (body.type === 'agent_finished' && body.ok === false);

const tokens = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'token' : 'tokens'}`;

/** One sentence for events recorded at the same moment, which together are one step. */
function summarise(group: readonly RunEvent[], gated: boolean): string {
  const bodies = group.map((e) => e.body);
  const find = <T extends RunEvent['body']['type']>(type: T) => bodies.find((b) => b.type === type) as Extract<RunEvent['body'], { type: T }> | undefined;
  const harness = group.find((e) => e.body.type === 'harness_started')?.harness;
  const spawn = find('agent_spawned');
  const brief = find('brief_sent');
  const result = find('result_returned');
  const finished = find('agent_finished');
  if (harness) return `${harness.label} starts${spawn ? `, with ${spawn.agent} as its main agent` : ''}.`;
  if (spawn?.parent !== undefined && brief?.to === spawn.agent) return `${brief.from} starts ${spawn.agent} and sends it a brief of ${tokens(brief.tokens)}.`;
  if (result && finished?.agent === result.from) return `${result.from} sends ${result.to} its result, ${tokens(result.tokens)}, and finishes.`;
  // A change of status says little beside something that happened at the same moment.
  const said = group.filter((e) => e.body.type !== 'agent_status_changed' || e.body.resumed);
  return (said.length > 0 ? said : group.slice(0, 1)).map((e) => captionFor(e.body, e.orchestrator, gated)).join(' ');
}

/**
 * A run as numbered steps for the step list: events recorded at the same moment are one step, said
 * in one plain sentence. `times` are when each event plays (as from paceRun). Pure, and steady as a
 * run grows: steps already made never change, except that the last may gain events recorded at the
 * same moment.
 */
export function runSteps(events: readonly RunEvent[], times: readonly number[]): RunStep[] {
  const out: RunStep[] = [];
  const first = events[0]?.ts ?? 0;
  // A harness checks each call before it runs. It starts first, so this never changes as a run grows.
  const gated = events.some((e) => e.body.type === 'harness_started');
  let i = 0;
  while (i < events.length) {
    let j = i + 1;
    while (j < events.length && Math.abs(events[j].ts - events[i].ts) < 1e-6) j += 1;
    out.push({ first: i + 1, last: j, text: summarise(events.slice(i, j), gated), at: times[i], recorded: events[i].ts - first, wrong: events.slice(i, j).some(isWrong) });
    i = j;
  }
  return out;
}
