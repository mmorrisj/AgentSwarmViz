import type { AgentStatus, Vec3 } from '../lessons/types';

/** Everything the renderer needs to draw one instant. Plain data, no behaviour. */
export interface SceneState {
  t: number;
  /** Agents that have been spawned, in layout order. */
  agents: AgentView[];
  tethers: TetherView[];
  /** Packets in flight right now. */
  packets: PacketView[];
  /** Who holds the baton. Null until the first handoff. */
  baton: BatonView | null;
  /** Tool names used so far, in order of first use. */
  tools: string[];
  toolCalls: ToolCallView[];
  memory: MemoryView;
  /** Short-lived happenings: a failure or a conflict, while it plays. */
  effects: EffectView[];
  tokens: TokenView;
  /** Programs running agents right now, or fading out after stopping. */
  harnesses: HarnessView[];
}

export interface HarnessView {
  id: string;
  label: string;
  /** The agents it runs, by id. */
  around: readonly string[];
  /** How solid the frame is, 0 to 1: it fades in as the program starts and out as it stops. Already eased. */
  show: number;
}

export interface AgentView {
  id: string;
  name: string;
  position: Vec3;
  orchestrator: boolean;
  parent: string | null;
  status: AgentStatus;
  /** Tokens in the context window now. Eases up after tokens arrive. */
  contextUsed: number;
  contextBudget: number;
  /** contextUsed / contextBudget. Above 1 means overflow. */
  fill: number;
  /** 0 at the moment of spawning, rising to 1 as the agent grows in. Already eased. */
  appear: number;
  /** How many times this agent has been retried. Shown as a counter badge. */
  retries: number;
  /** 1 while it exists. When the harness running it stops, it fades towards 0 with the frame, and is then gone. Already eased. */
  present: number;
}

export interface TetherView {
  parent: string;
  child: string;
}

export type PacketKind = 'brief' | 'result' | 'message' | 'memory_write' | 'memory_read';

export interface PacketView {
  /** Stable for the life of the packet, so the renderer can track it between frames. */
  id: string;
  kind: PacketKind;
  /** An agent id, or MEMORY. */
  from: string;
  to: string;
  /** 0 at the sender, 1 at the receiver. Already eased. */
  progress: number;
  /** How much it carries right now. A summarised result shrinks in flight. */
  tokens: number;
  /** True for a result that is coming back smaller than it started. */
  summarising: boolean;
  /** 0 for a first attempt, otherwise the retry number. */
  retry: number;
  /** Only in reduced motion: how solid the packet is drawn, 0 to 1, as it fades out of one place and into the next. */
  fade?: number;
}

export interface BatonView {
  holder: string;
  /** Who it came from, or null if it simply appeared. */
  from: string | null;
  /** 1 once it has landed on the holder. Already eased. */
  progress: number;
}

export interface ToolCallView {
  id: string;
  agent: string;
  tool: string;
  progress: number;
}

export interface MemoryView {
  visible: boolean;
  entries: { key: string; writer: string; conflicted: boolean }[];
}

/** `calm` is set in reduced motion: the effect is drawn still, fading away, with nothing flying. */
export type EffectView =
  | { id: string; kind: 'failure'; calm?: boolean; agent: string; /** The parent the lost packet was heading for, if any. */ toward: string | null; progress: number }
  | { id: string; kind: 'conflict'; calm?: boolean; agents: readonly [string, string]; key: string; progress: number };

export interface TokenView {
  total: number;
  byAgent: Record<string, number>;
}
