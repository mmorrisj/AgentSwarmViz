import type { AgentStatus, GateOutcome, Layout, TimelineEvent } from '../lessons/types';
import { playedEvents } from './laps';
import { shapes, timings } from '../theme';
import { easeInOut, progressAt } from './easing';
import type { AgentView, BatonView, EffectView, GrantView, HarnessView, PacketKind, PacketView, SceneState, ScreenLine, ToolCallView, TurnView } from './sceneState';
import { allowedFor, harnessOf, inPort, outPort, shelfSpot } from './stations';

/** The name used for shared memory when it is one end of a packet's journey. */
export const MEMORY = '@memory';

type Travelling = Extract<TimelineEvent, { duration?: number }>;

export function durationOf(event: TimelineEvent): number {
  if (!(event.type in timings.travel)) return 0;
  const travelling = event as Travelling;
  // The first baton has nowhere to travel from: it simply appears.
  if (travelling.type === 'handoff' && travelling.from === undefined) return 0;
  const usual = travelling.type === 'tool_call' && travelling.gate === 'allowed' ? timings.allowedCall : timings.travel[travelling.type];
  return Math.max(0, travelling.duration ?? usual);
}

/** The working copy of the scene while events are applied to it. */
interface Draft {
  agents: Map<string, AgentView & { spawnedAt: number | null }>;
  baton: { holder: string; from: string | null; start: number; duration: number } | null;
  tools: string[];
  memoryUsed: boolean;
  entries: Map<string, { writer: string; conflicted: boolean }>;
  total: number;
  byAgent: Record<string, number>;
  /** When each harness started and stopped, if it has. */
  harnesses: Map<string, { started: number; stopped: number | null; folded: number | null }>;
}

/**
 * A point in time at which the scene changes for good: an event starting, or
 * a travelling event landing. Applying every moment up to `t`, in time order,
 * gives the lasting state at `t`.
 */
interface Moment {
  time: number;
  apply: (draft: Draft, t: number) => void;
}

/** Tokens reaching an agent: the meter ticks at once and the ring eases up. */
function receive(draft: Draft, agent: string, tokens: number, arrivedAt: number, t: number, fillTime: number = timings.contextFill): void {
  const a = draft.agents.get(agent);
  if (!a || tokens === 0) return;
  a.contextUsed += tokens * easeInOut(progressAt(t, arrivedAt, fillTime));
  if (tokens > 0) {
    draft.total += tokens;
    draft.byAgent[agent] = (draft.byAgent[agent] ?? 0) + tokens;
  }
}

function setStatus(draft: Draft, agent: string, status: AgentStatus): void {
  const a = draft.agents.get(agent);
  if (a) a.status = status;
}

/** The lasting changes one event makes, as a start moment and (if it travels) an arrival moment. */
function momentsFor(e: TimelineEvent): Moment[] {
  const start = e.t;
  const end = e.t + durationOf(e);
  switch (e.type) {
    case 'agent_spawned':
      return [{ time: start, apply: (d) => {
        const a = d.agents.get(e.agent);
        if (!a) return;
        a.spawnedAt = start;
        a.parent = e.parent ?? null;
      } }];
    case 'agent_status_changed':
      return [{ time: start, apply: (d) => setStatus(d, e.agent, e.status) }];
    case 'agent_finished':
      return [{ time: start, apply: (d) => setStatus(d, e.agent, e.ok === false ? 'error' : 'done') }];
    case 'context_changed':
      // A compaction drains slowly, while the ring squeezes; anything else fills at the usual pace.
      return [{ time: start, apply: (d, t) => receive(d, e.agent, e.delta, start, t, e.compacted ? timings.compact : timings.contextFill) }];
    case 'brief_sent':
    case 'result_returned':
    case 'message_sent':
      return [{ time: end, apply: (d, t) => receive(d, e.to, e.tokens, end, t) }];
    case 'tool_call':
      return [
        { time: start, apply: (d) => { if (!d.tools.includes(e.tool)) d.tools.push(e.tool); } },
        { time: end, apply: (d, t) => receive(d, e.agent, e.tokens ?? 0, end, t) },
      ];
    case 'tool_failed':
      return [{ time: start, apply: (d) => { if (!d.tools.includes(e.tool)) d.tools.push(e.tool); } }];
    case 'handoff':
      return [{ time: start, apply: (d) => { d.baton = { holder: e.to, from: e.from ?? null, start, duration: end - start }; } }];
    case 'memory_write':
      return [
        { time: start, apply: (d) => { d.memoryUsed = true; } },
        { time: end, apply: (d) => { d.entries.set(e.key, { writer: e.agent, conflicted: false }); } },
      ];
    case 'memory_read':
      return [
        { time: start, apply: (d) => { d.memoryUsed = true; } },
        { time: end, apply: (d, t) => receive(d, e.agent, e.tokens ?? 0, end, t) },
      ];
    case 'conflict':
      return [
        { time: start, apply: (d) => { d.memoryUsed = true; } },
        { time: end, apply: (d) => {
          const entry = d.entries.get(e.key);
          if (entry) entry.conflicted = true;
          else d.entries.set(e.key, { writer: e.agents[1], conflicted: true });
        } },
      ];
    case 'failure':
      return [{ time: start, apply: (d) => setStatus(d, e.agent, 'error') }];
    case 'retry':
      return [
        { time: start, apply: (d) => {
          const a = d.agents.get(e.agent);
          if (!a) return;
          a.status = 'idle';
          a.retries = e.attempt;
        } },
        { time: end, apply: (d, t) => {
          setStatus(d, e.agent, 'working');
          receive(d, e.agent, e.tokens ?? 0, end, t);
        } },
      ];
    case 'harness_started':
      return [{ time: start, apply: (d) => { d.harnesses.set(e.harness, { started: start, stopped: null, folded: null }); } }];
    case 'harness_stopped':
      return [{ time: start, apply: (d) => {
        const h = d.harnesses.get(e.harness);
        if (h) h.stopped = start;
      } }];
    case 'harness_folded':
      return [{ time: start, apply: (d) => {
        const h = d.harnesses.get(e.harness);
        if (h) h.folded = start;
      } }];
    case 'request_received':
    case 'skill_loaded':
      return [{ time: end, apply: (d, t) => receive(d, e.agent, e.tokens, end, t) }];
    case 'answer_sent':
    case 'agent_turn':
    case 'tools_granted':
      return [];
  }
}

/** Which agents an event is about. Used to drop events that name unknown agents. */
export function agentsIn(e: TimelineEvent): string[] {
  switch (e.type) {
    case 'agent_spawned':
      return e.parent === undefined ? [e.agent] : [e.agent, e.parent];
    case 'brief_sent':
    case 'result_returned':
    case 'message_sent':
      return [e.from, e.to];
    case 'handoff':
      return e.from === undefined ? [e.to] : [e.from, e.to];
    case 'conflict':
      return [...e.agents];
    case 'harness_started':
    case 'harness_stopped':
    case 'harness_folded':
      return [];
    default:
      return [e.agent];
  }
}

interface Compiled {
  layout: Layout;
  /** Usable events in time order, each with a stable id. */
  events: { id: string; event: TimelineEvent }[];
  moments: Moment[];
}

// Sorting and expanding events is the same work every frame, so it is kept per
// script. This is only a cache: the result never depends on earlier calls.
const compiledFor = new WeakMap<readonly TimelineEvent[], Compiled>();

function compile(layout: Layout, events: readonly TimelineEvent[]): Compiled {
  const cached = compiledFor.get(events);
  if (cached && cached.layout === layout) return cached;

  const known = new Set(layout.agents.map((a) => a.id));
  const usable = events
    .map((event, index) => ({ event, index }))
    .filter(({ event }) => agentsIn(event).every((id) => known.has(id)))
    // Time order; events at the same time keep the order they were written in.
    .sort((a, b) => a.event.t - b.event.t || a.index - b.index)
    // Ids come from the sorted position, so they do not depend on how the list was ordered.
    .map(({ event }, position) => ({ id: `e${position}`, event }));
  const moments = usable
    .flatMap(({ event }, order) => momentsFor(event).map((m) => ({ ...m, order })))
    .sort((a, b) => a.time - b.time || a.order - b.order);

  const compiled = { layout, events: usable, moments };
  compiledFor.set(events, compiled);
  return compiled;
}

const PACKET_KIND: Partial<Record<TimelineEvent['type'], PacketKind>> = {
  brief_sent: 'brief',
  retry: 'brief',
  result_returned: 'result',
  message_sent: 'message',
  memory_write: 'memory_write',
  memory_read: 'memory_read',
  request_received: 'brief',
  answer_sent: 'result',
  skill_loaded: 'skill',
};

/**
 * How far a tool call has come. A call that stops at the gate keeps plain time instead of one long
 * ease. A held call goes up in the usual time of a call, then stays where it is.
 */
function gateProgress(gate: GateOutcome | undefined, eased: number, since: number, duration: number): number {
  if (gate === 'held') return progressAt(since, 0, timings.travel.tool_call);
  return gate === 'asked' || gate === 'refused' ? progressAt(since, 0, duration) : eased;
}

/** The packet an event shows while it is in flight, if it shows one. */
function packetFor(id: string, e: TimelineEvent, p: number, parentOf: (agent: string) => string | null, layout: Layout): PacketView | null {
  const kind = PACKET_KIND[e.type];
  if (!kind) return null;
  const base = { id, kind, progress: p, retry: 0, summarising: false };
  switch (e.type) {
    case 'brief_sent':
    case 'message_sent':
      return { ...base, from: e.from, to: e.to, tokens: e.tokens };
    case 'result_returned': {
      const raw = Math.max(e.rawTokens ?? e.tokens, e.tokens);
      return { ...base, from: e.from, to: e.to, tokens: raw + (e.tokens - raw) * p, summarising: raw > e.tokens };
    }
    case 'retry': {
      const parent = parentOf(e.agent);
      return parent ? { ...base, from: parent, to: e.agent, tokens: e.tokens ?? 0, retry: e.attempt } : null;
    }
    case 'memory_write':
      return { ...base, from: e.agent, to: MEMORY, tokens: 0 };
    case 'memory_read':
      return { ...base, from: MEMORY, to: e.agent, tokens: e.tokens ?? 0 };
    case 'request_received':
      return { ...base, from: inPort(e.harness), to: e.agent, tokens: e.tokens };
    case 'answer_sent':
      return { ...base, from: e.agent, to: outPort(e.harness), tokens: e.tokens };
    case 'skill_loaded': {
      const harness = harnessOf(layout, e.agent);
      return harness ? { ...base, from: shelfSpot(harness.id, e.skill), to: e.agent, tokens: e.tokens } : null;
    }
    default:
      return null;
  }
}

/**
 * What a harness's screen shows at time `t`. A request is typed out from the
 * moment it is sent; an answer streams in from the moment it reaches the
 * "answers out" port. Both are plain functions of time.
 */
function screenAt(events: readonly { event: TimelineEvent }[], harness: string, t: number): ScreenLine[] {
  const lines: ScreenLine[] = [];
  for (const { event: e } of events) {
    if (e.t > t) break;
    if ((e.type !== 'request_received' && e.type !== 'answer_sent') || e.harness !== harness || !e.text) continue;
    const typed = e.type === 'request_received';
    const from = typed ? e.t : e.t + durationOf(e);
    const rate = typed ? timings.screen.typing : timings.screen.streaming;
    const shown = Math.min(e.text.length, Math.max(0, Math.floor((t - from) * rate)));
    if (typed || shown > 0) lines.push({ who: typed ? 'caller' : 'agent', text: e.text, shown });
  }
  return lines;
}

/** How far an agent's ring is squeezed at `t`: up and back down over a compaction of its conversation. */
function squeezeAt(events: readonly { event: TimelineEvent }[], agent: string, t: number): number {
  let most = 0;
  for (const { event: e } of events) {
    if (e.type !== 'context_changed' || !e.compacted || e.agent !== agent || t < e.t || t >= e.t + timings.compact) continue;
    most = Math.max(most, Math.sin(Math.PI * progressAt(t, e.t, timings.compact)));
  }
  return most;
}

/**
 * The whole scene at time `t`.
 *
 * Pure: the answer depends only on the script and `t`, never on what was
 * asked before. That is what makes play, seek and scrub agree exactly.
 */
export function sceneAt(script: { layout: Layout; events: readonly TimelineEvent[] }, t: number): SceneState {
  const { events, moments } = compile(script.layout, playedEvents(script));
  const layout = script.layout;

  const draft: Draft = {
    agents: new Map(
      script.layout.agents.map((a) => [
        a.id,
        { id: a.id, name: a.name, position: a.position, orchestrator: a.orchestrator ?? false, parent: null, status: 'idle', contextUsed: 0, contextBudget: a.contextBudget, fill: 0, appear: 0, retries: 0, present: 1, spawnedAt: null },
      ]),
    ),
    baton: null,
    tools: [],
    memoryUsed: script.layout.memory ?? false,
    entries: new Map(),
    total: 0,
    byAgent: {},
    harnesses: new Map(),
  };

  for (const moment of moments) {
    if (moment.time > t) break;
    moment.apply(draft, t);
  }

  const packets: PacketView[] = [];
  const toolCalls: ToolCallView[] = [];
  const effects: EffectView[] = [];
  const turns: TurnView[] = [];
  const grants: GrantView[] = [];
  const parentOf = (agent: string) => draft.agents.get(agent)?.parent ?? null;
  for (const { id, event: e } of events) {
    if (e.t > t) break;
    const duration = durationOf(e);
    if (duration === 0 || t >= e.t + duration) continue;
    const p = easeInOut(progressAt(t, e.t, duration));
    const packet = packetFor(id, e, p, parentOf, layout);
    if (packet) packets.push(packet);
    else if (e.type === 'agent_turn') turns.push({ id, agent: e.agent, progress: p });
    else if (e.type === 'tools_granted') {
      const harness = harnessOf(layout, e.agent);
      // Lit quickly, held, then let go: strongest in the middle of the grant.
      const strength = Math.min(1, 4 * p, 4 * (1 - p));
      if (harness) grants.push({ id, agent: e.agent, harness: harness.id, allowed: allowedFor(layout, e.agent), strength });
    }
    else if (e.type === 'tool_call') toolCalls.push({ id, agent: e.agent, tool: e.tool, progress: gateProgress(e.gate, p, t - e.t, duration), ...(e.gate && { gate: e.gate }) });
    // Refused at the gate, where the call is already waiting: the sign, then the reason going back.
    else if (e.type === 'tool_failed' && e.atGate) toolCalls.push({ id, agent: e.agent, tool: e.tool, gate: 'refused', progress: shapes.gate.refuse.gate + (1 - shapes.gate.refuse.gate) * progressAt(t, e.t, duration) });
    else if (e.type === 'failure') effects.push({ id, kind: 'failure', agent: e.agent, toward: parentOf(e.agent), progress: p });
    else if (e.type === 'tool_failed') effects.push({ id, kind: 'tool_failed', agent: e.agent, tool: e.tool, why: e.why, progress: p });
    else if (e.type === 'conflict') effects.push({ id, kind: 'conflict', agents: e.agents, key: e.key, progress: p });
  }

  // When a harness stops, the agents it ran fade out with its frame: the team exists only while its program runs.
  const leaving = (agent: string): number => {
    let present = 1;
    for (const h of script.layout.harnesses ?? []) {
      const run = draft.harnesses.get(h.id);
      if (run?.stopped == null || !h.around.includes(agent)) continue;
      present = Math.min(present, 1 - easeInOut(progressAt(t, run.stopped, timings.harnessFade)));
    }
    return present;
  };
  const agents = [...draft.agents.values()]
    .filter((a) => a.spawnedAt !== null)
    .map(({ spawnedAt, ...a }) => ({
      ...a,
      fill: a.contextBudget > 0 ? a.contextUsed / a.contextBudget : 0,
      appear: easeInOut(progressAt(t, spawnedAt!, timings.spawn)),
      present: leaving(a.id),
      squeeze: squeezeAt(events, a.id, t),
    }))
    .filter((a) => a.present > 0);
  const baton: BatonView | null = draft.baton && {
    holder: draft.baton.holder,
    from: draft.baton.from,
    progress: easeInOut(progressAt(t, draft.baton.start, draft.baton.duration)),
  };

  // A harness fades in as its program starts and out as it stops. Only its opacity changes: it never moves.
  const harnesses: HarnessView[] = [];
  for (const h of script.layout.harnesses ?? []) {
    const run = draft.harnesses.get(h.id);
    if (!run) continue;
    const coming = easeInOut(progressAt(t, run.started, timings.harnessFade));
    const going = (at: number | null) => (at === null ? 0 : easeInOut(progressAt(t, at, timings.harnessFade)));
    const show = Math.min(coming, 1 - going(run.stopped), 1 - going(run.folded));
    if (show > 0) harnesses.push({ id: h.id, label: h.label, around: h.around, shelf: h.shelf ?? [], ports: h.ports ?? false, caller: h.caller, machine: h.machine, gate: h.gate, screen: screenAt(events, h.id, t), show });
  }

  return {
    t,
    agents,
    tethers: agents.filter((a) => a.parent !== null).map((a) => ({ parent: a.parent!, child: a.id })),
    packets,
    baton,
    tools: draft.tools,
    toolCalls,
    memory: { visible: draft.memoryUsed, entries: [...draft.entries].map(([key, entry]) => ({ key, ...entry })) },
    effects,
    tokens: { total: draft.total, byAgent: draft.byAgent },
    harnesses,
    turns,
    grants,
  };
}
