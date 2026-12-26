import type { AgentLayout, HarnessLayout, Layout, Vec3 } from '../lessons/types';
import { sizes } from '../theme';
import type { RunEvent } from './runEvents';

/** What an agent's context window holds when the run does not say. Matches the lab kit's default. */
export const DEFAULT_BUDGET = 500;

/**
 * The place of the k-th subagent around its parent. Places are fixed: the
 * first is front left, the second front right, then out round the sides, and
 * a new ring starts when one is full. Adding a subagent never moves the others.
 */
export function slotOffset(k: number, radius: number): [number, number] {
  const { perRing, slotAngle, ringStep } = sizes.live;
  const ring = Math.floor(k / perRing);
  const place = k % perRing;
  const side = place % 2 === 0 ? -1 : 1;
  const degrees = side * (Math.floor(place / 2) + 0.5) * slotAngle;
  const angle = (degrees * Math.PI) / 180;
  const r = radius * (1 + ring * ringStep);
  // Angle 0 points to the front, towards the viewer.
  return [Math.sin(angle) * r, Math.cos(angle) * r];
}

const round = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Where each agent of a run stands, by rule: agents with no parent in a row
 * from left to right, and subagents on a ring around whoever started them.
 * The same positional meanings as the lessons, with no hand placement.
 */
export function layoutRun(events: readonly RunEvent[]): Layout {
  const { rootSpacing, ringRadius, innerRingScale } = sizes.live;
  const agents: AgentLayout[] = [];
  const placed = new Map<string, { position: Vec3; depth: number; children: number }>();
  let roots = 0;

  for (const event of events) {
    const body = event.body;
    if (body.type !== 'agent_spawned' || placed.has(body.agent)) continue;
    const parent = body.parent === undefined ? undefined : placed.get(body.parent);
    let position: Vec3;
    let depth = 0;
    if (parent) {
      const [dx, dz] = slotOffset(parent.children, parent.depth === 0 ? ringRadius : ringRadius * innerRingScale);
      parent.children += 1;
      depth = parent.depth + 1;
      position = [round(parent.position[0] + dx), 0, round(parent.position[2] + dz)];
    } else {
      position = [roots * rootSpacing, 0, 0];
      roots += 1;
    }
    placed.set(body.agent, { position, depth, children: 0 });
    agents.push({
      id: body.agent,
      name: body.agent,
      position,
      contextBudget: event.budget ?? DEFAULT_BUDGET,
      ...(event.orchestrator ? { orchestrator: true } : {}),
    });
  }
  // A real harness may report an agent's real window later in the run: the ring is drawn to that scale throughout.
  for (const { body, budget } of events) {
    if (body.type !== 'context_changed' || budget === undefined) continue;
    const agent = agents.find((a) => a.id === body.agent);
    if (agent) agent.contextBudget = budget;
  }
  // Laps of the loop before each action, worked out from the run's events, as in the lessons.
  const harness = runHarness(events, agents);
  return { agents, memoryDrop: sizes.live.memoryDrop, actionLaps: true, ...(harness ? { harnesses: [harness] } : {}) };
}

/**
 * A run recorded from a real harness draws its stack, as the introduction does: the caller and screen
 * on top, the harness ring, the tool ring with its tools, the agents and the machine. The frame is
 * fixed round the first agent, so it never grows or moves as subagents join. No access links: what a
 * real agent may use is not recorded.
 */
function runHarness(events: readonly RunEvent[], agents: readonly AgentLayout[]): HarnessLayout | null {
  const start = events.find((e) => e.body.type === 'harness_started' && e.harness);
  if (!start || start.body.type !== 'harness_started' || !start.harness || agents.length === 0) return null;
  const [cx, , cz] = agents[0].position;
  const reach = sizes.live.harnessReach;
  return {
    id: start.body.harness,
    label: start.harness.label,
    around: agents.map((a) => a.id),
    shelf: start.harness.tools.map((name) => ({ name, kind: 'tool' as const })),
    ports: true,
    caller: { kind: 'person', name: start.harness.caller },
    ...(start.harness.machine ? { machine: start.harness.machine } : {}),
    // Claude Code checks every call against the person's permission rules and mode before it runs.
    // A lab's harness names its own rules.
    gate: start.harness.gate ?? 'your permissions',
    extent: { min: [cx - reach, cz - reach], max: [cx + reach, cz + reach] },
    access: false,
  };
}

/** A camera view that fits the given agents, at the same angle the lessons use. */
export function frameAgents(agents: readonly AgentLayout[], view: (x: number, z: number, distance: number) => { position: Vec3; target: Vec3 }) {
  const { min, base, perWidth, perDepth } = sizes.live.camera;
  if (agents.length === 0) return view(0, 0, min);
  const xs = agents.map((a) => a.position[0]);
  const zs = agents.map((a) => a.position[2]);
  const width = Math.max(...xs) - Math.min(...xs);
  const depth = Math.max(...zs) - Math.min(...zs);
  const distance = Math.max(min, base + perWidth * width, base + perDepth * depth);
  return view(round((Math.max(...xs) + Math.min(...xs)) / 2), round((Math.max(...zs) + Math.min(...zs)) / 2), round(distance));
}
