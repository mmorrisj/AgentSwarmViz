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
  /** The shelf items of its harness this agent may use. Missing means all of them. */
  tools?: readonly string[];
}

/** Something on a harness's shelf: a tool the agent can run, or a skill whose instructions it can load. */
export interface ShelfItem {
  name: string;
  kind: 'tool' | 'skill';
}

/** A harness: the program that runs some agents. Drawn as a frame round them. */
/**
 * What the harness decides about one tool call at its gate: let it through, refuse it, or ask the
 * person first (who says yes). Runs only: `held` is a call that waits at the gate until a later
 * tool_failed event says it was refused.
 */
export type GateOutcome = 'allowed' | 'asked' | 'refused' | 'held';

export interface HarnessLayout {
  id: string;
  /** What the program is, in a few words, such as "a coding assistant". */
  label: string;
  /** The agents it runs. The frame is drawn round where they stand, unless `extent` says otherwise. */
  around: readonly string[];
  /** Tools and skills every agent it runs can reach, standing along the back of the frame. */
  shelf?: readonly ShelfItem[];
  /** Show the ports where requests come in and answers go out, at the caller's end of the harness. */
  ports?: boolean;
  /** Who sends this harness its requests and gets its answers: a person, or a schedule that starts it. Stands beside the ports. */
  caller?: { kind: 'person' | 'schedule'; name: string };
  /**
   * The machine the harness runs on, in a few words, such as "this computer: files and shell".
   * Drawn as a dashed ring under the agents, which the tools reach down to when the harness runs them.
   */
  machine?: string;
  /**
   * The gate: the point where the harness checks each tool call against its rules, in a few words.
   * Drawn as a ring between the agents and their tools. Every tool call then says what the gate decided.
   */
  gate?: string;
  /** The frame's corners on the floor, [x, z], when it should be larger than its agents need (to make room for a shelf). */
  extent?: { min: readonly [number, number]; max: readonly [number, number] };
  /** Draw the faint links from each agent up to the tools it may use (default true). Runs turn them off: what a real agent may use is not recorded. */
  access?: boolean;
}

export interface Layout {
  agents: readonly AgentLayout[];
  /** Programs that run the agents. Each appears when a harness_started event says so. Lessons only. */
  harnesses?: readonly HarnessLayout[];
  /** How far below the centre shared memory sits, if not the usual distance. Lab runs use this to keep the disc clear of the ring of subagents. */
  memoryDrop?: number;
  /** Draw one lap of the agent loop before each thing an agent does, without the script writing turns. */
  actionLaps?: boolean;
  /**
   * Draw briefs, results and messages as a quick pulse along their line, ending in the packet's shape,
   * instead of a packet travelling. Set for runs replayed at real speed, so the picture keeps up.
   */
  pulses?: boolean;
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

/** Why a tool call did not do its work. */
export type ToolFailure = 'error' | 'interrupted' | 'denied';

export type TimelineEvent = At &
  (
    | { type: 'agent_spawned'; agent: string; parent?: string }
    | { type: 'agent_status_changed'; agent: string; status: 'idle' | 'working' | 'waiting'; /** A resumed session: the agent picks up where it left off. */ resumed?: boolean }
    | ({ type: 'brief_sent'; from: string; to: string; tokens: number } & Travels)
    | ({ type: 'result_returned'; from: string; to: string; tokens: number; /** Size before summarising. */ rawTokens?: number } & Travels)
    | ({ type: 'message_sent'; from: string; to: string; tokens: number } & Travels)
    | ({ type: 'handoff'; /** Omit for the first baton, which simply appears. */ from?: string; to: string } & Travels)
    | ({ type: 'tool_call'; agent: string; tool: string; /** Tokens the tool's answer adds to the agent's context. For a refused call, what the reason adds. */ tokens?: number; /** What the gate decided. In a lesson: only, and always, for a harness that has a gate. In a run: only for a call that was refused. */ gate?: GateOutcome } & Travels)
    | { type: 'context_changed'; agent: string; /** Tokens added (or removed, if negative) by the agent's own work. */ delta: number; /** What a real harness reports the agent's context holds now, in real tokens. */ measured?: number; /** The harness compacted the conversation: summed up its history to free space, by itself (auto) or when asked (manual). */ compacted?: 'auto' | 'manual' }
    | ({ type: 'memory_write'; agent: string; key: string } & Travels)
    | ({ type: 'memory_read'; agent: string; key: string; tokens?: number } & Travels)
    | ({ type: 'conflict'; agents: readonly [string, string]; key: string } & Travels)
    | ({ type: 'failure'; agent: string; /** For a turn a real harness could not finish: the kind of API error, such as "rate_limit". */ error?: string } & Travels)
    /** A tool call did not work (error), was cut short (interrupted) or was not allowed to run (denied). The agent carries on. */
    | ({ type: 'tool_failed'; agent: string; tool: string; why: ToolFailure; /** A command's exit code. */ code?: number; /** The status a web page answered with, such as 404. */ http?: number; /** Runs only: the call was refused at the harness's gate, so that is where it is drawn. */ atGate?: true } & Travels)
    | ({ type: 'retry'; agent: string; attempt: number; tokens?: number } & Travels)
    | { type: 'agent_finished'; agent: string; ok?: boolean }
    | { type: 'harness_started'; harness: string }
    | { type: 'harness_stopped'; harness: string }
    /** The harness is drawn folded from now on: the frame and its stations fade, and the agents stay. */
    | { type: 'harness_folded'; harness: string }
    /** A request arrives at the harness's "requests in" port and travels to the agent. */
    | ({ type: 'request_received'; harness: string; agent: string; tokens: number; /** What the caller asks, typed out on the harness's screen. */ text?: string } & Travels)
    /** The agent's answer leaves through the harness's "answers out" port. */
    | ({ type: 'answer_sent'; harness: string; agent: string; tokens: number; /** The answer, streamed onto the harness's screen as it arrives. */ text?: string } & Travels)
    /** A skill's instructions travel from the shelf into the agent's context window. */
    | ({ type: 'skill_loaded'; agent: string; skill: string; tokens: number } & Travels)
    /** One lap of the agent loop: think, act, see what happened. */
    | ({ type: 'agent_turn'; agent: string } & Travels)
    /** The shelf items this agent may use light up, and the others stay dim, for the duration. */
    | ({ type: 'tools_granted'; agent: string } & Travels)
  );

export type EventType = TimelineEvent['type'];

/** A question asked once a step has played. The lesson waits, and the next step shows the answer. */
export interface Prediction {
  question: string;
  options: readonly string[];
  /** Which option comes true, counting from 0. */
  answer: number;
}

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
  /** Agent ids that fade out of sight during this step, with any harness that runs only them. */
  hide?: readonly string[];
  /** Optional "what to notice" callout. */
  notice?: string;
  /** The words before the notice, when it is not about the picture. Otherwise "What to notice". */
  noticeLabel?: string;
  /** Lessons only: ask what will happen next, at the end of this step. */
  predict?: Prediction;
  /** Short tags pinned to agents while this step shows, naming the part an agent plays, such as "searcher's caller". */
  tags?: readonly { agent: string; text: string }[];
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
