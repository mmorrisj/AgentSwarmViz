/**
 * Shared types for lesson scripts and lab runs. Both are the same thing: a
 * layout plus a list of timed events. Everything here is plain data that can
 * be written as JSON.
 */
export type Vec3 = readonly [number, number, number];

export type AgentStatus = 'idle' | 'working' | 'waiting' | 'done' | 'error';

export interface AgentLayout {
  id: string;
  name: string;
  position: Vec3;
  orchestrator?: boolean;
  /** How many tokens fit in this agent's context window. */
  contextBudget: number;
}

/** A harness: the program that runs some agents. Drawn as a frame round them. */
export interface HarnessLayout {
  id: string;
  /** What the program is, in a few words, such as "a coding assistant". */
  label: string;
  /** The agents it runs. The frame is drawn round where they stand. */
  around: readonly string[];
}

export interface Layout {
  agents: readonly AgentLayout[];
  /** Programs that run the agents. Each appears when a harness_started event says so. Lessons only. */
  harnesses?: readonly HarnessLayout[];
  /** How far below the centre shared memory sits, if not the usual distance. Lab runs use this to keep the disc clear of the ring of subagents. */
  memoryDrop?: number;
  /** Show the shared memory disc from the start. Otherwise it appears on first use. */
  memory?: boolean;
}

interface At {
  /** When the event starts, in seconds from the start of the script. */
  t: number;
}

interface Travels {
  /** How long the event takes, in seconds. Defaults per event type. */
  duration?: number;
}

export type TimelineEvent = At &
  (
    | { type: 'agent_spawned'; agent: string; parent?: string }
    | { type: 'agent_status_changed'; agent: string; status: 'idle' | 'working' | 'waiting' }
    | ({ type: 'brief_sent'; from: string; to: string; tokens: number } & Travels)
    | ({ type: 'result_returned'; from: string; to: string; tokens: number; /** Size before summarising. */ rawTokens?: number } & Travels)
    | ({ type: 'message_sent'; from: string; to: string; tokens: number } & Travels)
    | ({ type: 'handoff'; /** Omit for the first baton, which simply appears. */ from?: string; to: string } & Travels)
    | ({ type: 'tool_call'; agent: string; tool: string; /** Tokens the tool's answer adds to the agent's context. */ tokens?: number } & Travels)
    | { type: 'context_changed'; agent: string; /** Tokens added (or removed, if negative) by the agent's own work. */ delta: number }
    | ({ type: 'memory_write'; agent: string; key: string } & Travels)
    | ({ type: 'memory_read'; agent: string; key: string; tokens?: number } & Travels)
    | ({ type: 'conflict'; agents: readonly [string, string]; key: string } & Travels)
    | ({ type: 'failure'; agent: string } & Travels)
    | ({ type: 'retry'; agent: string; attempt: number; tokens?: number } & Travels)
    | { type: 'agent_finished'; agent: string; ok?: boolean }
    | { type: 'harness_started'; harness: string }
    | { type: 'harness_stopped'; harness: string }
  );

export type EventType = TimelineEvent['type'];

export interface Step {
  id: string;
  /** When this step begins, in seconds. */
  at: number;
  /** One or two plain sentences describing what is on screen now. */
  caption: string;
  /** Where the camera sits and looks during this step. */
  camera?: { position: Vec3; target: Vec3 };
  /** Agent ids this step is about. Everything else is dimmed. Empty or missing means nothing is dimmed. */
  highlight?: readonly string[];
  /** Optional "what to notice" callout. */
  notice?: string;
}

export interface LessonScript {
  id: string;
  title: string;
  /** The one principle, in one sentence. */
  principle: string;
  layout: Layout;
  events: readonly TimelineEvent[];
  steps: readonly Step[];
  /** Total length in seconds. */
  duration: number;
  takeaway: string;
  /** Lab folder this lesson points to, if any. */
  lab?: string;
}
