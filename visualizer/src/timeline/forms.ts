import type { TimelineEvent } from '../lessons/types';

/** Every visual form the legend can explain, in the order the legend lists them. */
export const FORMS = [
  'harness', 'agent', 'working', 'waiting', 'done', 'error', 'context', 'delegation', 'brief', 'result', 'summarising', 'compaction',
  'message', 'handoff', 'tool', 'skill', 'loop', 'access', 'gate', 'asked', 'refused', 'memory', 'conflict', 'failure', 'retry', 'cost',
] as const;
export type FormId = (typeof FORMS)[number];

/** The forms one event puts on screen for the first time it happens. */
function formsOf(e: TimelineEvent): FormId[] {
  switch (e.type) {
    case 'agent_spawned':
      return e.parent === undefined ? ['agent', 'context'] : ['agent', 'context', 'delegation'];
    case 'agent_status_changed':
      return e.status === 'idle' ? [] : [e.status];
    case 'agent_finished':
      return [e.ok === false ? 'error' : 'done'];
    case 'context_changed':
      return e.compacted ? ['context', 'compaction', 'cost'] : ['context', 'cost'];
    case 'brief_sent':
      return ['brief', 'cost'];
    case 'result_returned':
      return (e.rawTokens ?? 0) > e.tokens ? ['result', 'summarising', 'cost'] : ['result', 'cost'];
    case 'message_sent':
      return ['message', 'cost'];
    case 'handoff':
      return ['handoff'];
    case 'tool_call':
      if (!e.gate) return ['tool'];
      return e.gate === 'allowed' || e.gate === 'held' ? ['tool', 'gate'] : ['tool', 'gate', e.gate];
    case 'memory_write':
    case 'memory_read':
      return ['memory'];
    case 'conflict':
      return ['memory', 'conflict'];
    case 'failure':
      return ['failure', 'error'];
    case 'tool_failed':
      return e.atGate ? ['gate', 'refused'] : ['failure'];
    case 'retry':
      return ['retry', 'brief'];
    case 'harness_started':
      return ['harness'];
    case 'harness_stopped':
    case 'harness_folded':
      return [];
    case 'request_received':
      return ['brief', 'cost'];
    case 'answer_sent':
      return ['result'];
    case 'skill_loaded':
      return ['skill', 'cost'];
    case 'agent_turn':
      return ['loop'];
    case 'tools_granted':
      return ['access'];
  }
}

/** The forms that have appeared by time `t`, in legend order. The legend shows only these. */
export function formsSeen(events: readonly TimelineEvent[], t: number): FormId[] {
  const seen = new Set<FormId>();
  for (const e of events) if (e.t <= t) formsOf(e).forEach((form) => seen.add(form));
  return FORMS.filter((form) => seen.has(form));
}
