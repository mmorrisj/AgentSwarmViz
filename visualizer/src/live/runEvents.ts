import type { TimelineEvent } from '../lessons/types';

/** Events that only lessons use. A run never records them. (A run recorded from a real harness may record the harness, its requests and its answers.) */
export const LESSON_ONLY = ['harness_stopped', 'harness_folded', 'skill_loaded', 'agent_turn', 'tools_granted'] as const;

/** The tools that start a subagent. "Task" is the name Claude Code used before version 2.1.63. */
export const AGENT_TOOLS = ['Agent', 'Task'] as const;

/** What a run says about the harness it was recorded in, on its harness_started line. */
export interface RunHarness {
  label: string;
  /** Who calls it, such as "you". */
  caller: string;
  machine?: string;
  /** What its gate checks each call against, such as a rules file. */
  gate?: string;
  /** The tools on its tool ring, in order. Fixed for the run, so none ever moves. */
  tools: string[];
}
type LessonOnly = (typeof LESSON_ONLY)[number];

/** The events the lab kit can record. */
type LabEvent = Exclude<TimelineEvent, { type: LessonOnly }>;
type LabEventType = LabEvent['type'];

/** A timeline event before the viewer has decided when to show it. */
export type EventBody = LabEvent extends infer E ? (E extends { t: number } ? Omit<E, 't' | 'duration'> : never) : never;

/**
 * Whether a run was recorded from Claude Code. A lab can draw a harness of its own (lab 10 does), and
 * names it "lab" where the bridge writes "claude".
 */
export const fromClaudeCode = (events: readonly RunEvent[]): boolean => events.some((e) => e.body.type === 'harness_started' && e.body.harness === 'claude');

/** One line of a run file: what happened, and the clock time when it was recorded. */
export interface RunEvent {
  /** Seconds, by the lab machine's clock. Only the gaps between events are used. */
  ts: number;
  body: EventBody;
  /**
   * How many tokens fit in the agent's context window: for agent_spawned, and for context_changed when a
   * real harness reports the window's real size.
   */
  budget?: number;
  orchestrator?: boolean;
  /** For harness_started: the stack to draw. */
  harness?: RunHarness;
}

/**
 * Lines that are only for `swarm report`, such as how long a tool took. There is nothing to draw, and
 * nothing wrong with them.
 */
export const REPORT_ONLY = ['tool_finished'] as const;

export type Parsed = { ok: true; event: RunEvent } | { ok: false; problem: string; /** Left out on purpose, so not a problem to tell the learner about. */ quiet?: true };

type Kind = 'agent' | 'agent?' | 'count' | 'count?' | 'number' | 'text' | 'status' | 'flag?' | 'pair' | 'trigger?' | 'text?' | 'why' | 'allowed?';

/** The fields each event type carries. The lab kit writes exactly these names. */
const FIELDS: Record<LabEventType, Record<string, Kind>> = {
  agent_spawned: { agent: 'agent', parent: 'agent?' },
  agent_status_changed: { agent: 'agent', status: 'status', resumed: 'flag?' },
  brief_sent: { from: 'agent', to: 'agent', tokens: 'count' },
  result_returned: { from: 'agent', to: 'agent', tokens: 'count', rawTokens: 'count?' },
  message_sent: { from: 'agent', to: 'agent', tokens: 'count' },
  handoff: { from: 'agent?', to: 'agent' },
  tool_call: { agent: 'agent', tool: 'text', tokens: 'count?', gate: 'allowed?' },
  context_changed: { agent: 'agent', delta: 'number', measured: 'count?', compacted: 'trigger?' },
  memory_write: { agent: 'agent', key: 'text' },
  memory_read: { agent: 'agent', key: 'text', tokens: 'count?' },
  conflict: { agents: 'pair', key: 'text' },
  failure: { agent: 'agent', error: 'text?' },
  tool_failed: { agent: 'agent', tool: 'text', why: 'why', code: 'count?', http: 'count?' },
  retry: { agent: 'agent', attempt: 'count', tokens: 'count?' },
  agent_finished: { agent: 'agent', ok: 'flag?' },
  harness_started: { harness: 'text' },
  request_received: { harness: 'text', agent: 'agent', tokens: 'count' },
  answer_sent: { harness: 'text', agent: 'agent', tokens: 'count' },
};

const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isCount = (v: unknown) => isNumber(v) && v >= 0;

const CHECKS: Record<Kind, (v: unknown) => boolean> = {
  agent: isText,
  'agent?': (v) => v === undefined || isText(v),
  count: isCount,
  'count?': (v) => v === undefined || isCount(v),
  number: isNumber,
  text: isText,
  status: (v) => v === 'idle' || v === 'working' || v === 'waiting',
  'flag?': (v) => v === undefined || typeof v === 'boolean',
  pair: (v) => Array.isArray(v) && v.length === 2 && v.every(isText),
  'text?': (v) => v === undefined || isText(v),
  why: (v) => v === 'error' || v === 'interrupted' || v === 'denied',
  // A refusal comes as a tool_failed line of its own, so this is the only thing a call can say of its gate.
  'allowed?': (v) => v === undefined || v === 'allowed',
  'trigger?': (v) => v === undefined || v === 'auto' || v === 'manual',
};

/** Reads one line of a run file. A line that cannot be used is reported, never thrown. */
export function parseRunLine(line: string): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return { ok: false, problem: 'This line is not valid JSON.' };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, problem: 'This line is not an event.' };
  const record = raw as Record<string, unknown>;
  const type = record.type;
  if (REPORT_ONLY.some((t) => t === type)) return { ok: false, problem: 'This line is only for swarm report.', quiet: true };
  if (typeof type !== 'string' || !Object.hasOwn(FIELDS, type)) return { ok: false, problem: `"${String(type)}" is not a kind of event.` };
  if (!isNumber(record.ts)) return { ok: false, problem: 'The event has no time ("ts").' };

  const body: Record<string, unknown> = { type };
  for (const [field, kind] of Object.entries(FIELDS[type as LabEventType])) {
    if (!CHECKS[kind](record[field])) return { ok: false, problem: `The "${field}" of this ${type} event is missing or wrong.` };
    if (record[field] !== undefined) body[field] = record[field];
  }

  const event: RunEvent = { ts: record.ts, body: body as EventBody };
  if ((type === 'agent_spawned' || type === 'context_changed') && isNumber(record.budget) && record.budget > 0) event.budget = record.budget;
  if (type === 'agent_spawned') {
    if (record.orchestrator === true) event.orchestrator = true;
  }
  if (type === 'harness_started') {
    const tools = Array.isArray(record.tools) ? record.tools.filter(isText) : [];
    if (isText(record.label) && isText(record.caller) && tools.length > 0) {
      event.harness = { label: record.label, caller: record.caller, tools, ...(isText(record.machine) ? { machine: record.machine } : {}), ...(isText(record.gate) ? { gate: record.gate } : {}) };
    }
  }
  return { ok: true, event };
}
