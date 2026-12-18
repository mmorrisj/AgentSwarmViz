/**
 * The style tile: one authored, static arrangement that shows every visual
 * form at once. Positions follow the same meanings the lessons will use:
 * orchestrator in the centre, subagents on a ring around it, shared memory
 * below, tools on an outer orbit. Two peers sit apart, with no coordinator.
 */
import { sizes } from '../../theme';
import type { AgentState } from '../Agent';
import { agentRadius } from '../Agent';
import { along, arcPoint, onRing, raise, type Vec3 } from '../geometry';
import { frameAround } from '../harnessFrame';
import type { LabelObstacle, SceneLabel } from '../labels/types';

const CENTRE: Vec3 = [-2.4, 0, 0];
const SUBAGENT_RING = 4.9;
const TOOL_ORBIT = 6.6;
const MEMORY_DROP = 2.7;

export interface TileAgent {
  id: string;
  name: string;
  position: Vec3;
  state: AgentState;
  /** Context window use: 0 empty, 1 full, above 1 overflow. */
  fill: number;
  orchestrator?: boolean;
}

const orchestrator: TileAgent = { id: 'orchestrator', name: 'orchestrator', position: CENTRE, state: 'working', fill: 0.87, orchestrator: true };
const idle: TileAgent = { id: 'w1', name: 'worker-1', position: onRing(CENTRE, SUBAGENT_RING, 208), state: 'idle', fill: 0 };
const working: TileAgent = { id: 'w2', name: 'worker-2', position: onRing(CENTRE, SUBAGENT_RING, 150), state: 'working', fill: 0.4 };
const waiting: TileAgent = { id: 'w3', name: 'worker-3', position: onRing(CENTRE, SUBAGENT_RING, 262), state: 'waiting', fill: 0.55 };
const done: TileAgent = { id: 'w4', name: 'worker-4', position: onRing(CENTRE, SUBAGENT_RING, 322), state: 'done', fill: 0.3 };
const failed: TileAgent = { id: 'w5', name: 'worker-5', position: onRing(CENTRE, SUBAGENT_RING, 22), state: 'error', fill: 0.5 };
const peerA: TileAgent = { id: 'pa', name: 'peer-a', position: [5.0, 0, -2.6], state: 'working', fill: 0.35 };
const peerB: TileAgent = { id: 'pb', name: 'peer-b', position: [6.8, 0, 1.6], state: 'idle', fill: 1.3 };

const subagents = [idle, working, waiting, done, failed];
const memoryCentre = raise(CENTRE, -MEMORY_DROP);
const memoryTop = raise(memoryCentre, sizes.memory.height / 2);
/** A point on the disc, part of the way out towards an agent. */
const onDisc = (agent: TileAgent, share = 0.6): Vec3 => {
  const p = along(CENTRE, agent.position, (sizes.memory.radius * share) / SUBAGENT_RING);
  return [p[0], memoryTop[1], p[2]];
};

const toolPosition = onRing(CENTRE, TOOL_ORBIT, 172);
const writeFrom = CENTRE;
const writeAt = along(writeFrom, memoryTop, 0.72);
const readFrom = onDisc(working);
const readAt = along(readFrom, working.position, 0.3);
const conflictAt: Vec3 = [memoryTop[0], memoryTop[1] + 0.9, memoryTop[2] + sizes.memory.radius * 0.5];
const failureAt = along(CENTRE, failed.position, 0.42);
const retryAt = along(CENTRE, failed.position, 0.72);
const peerPacketAt = arcPoint(peerA.position, peerB.position, sizes.tether.peerArcLift, 0.55);

export const tile = {
  centre: CENTRE,
  toolOrbit: TOOL_ORBIT,
  agents: [orchestrator, ...subagents, peerA, peerB],
  tethers: subagents.map((s) => ({ from: orchestrator, to: s })),
  brief: { at: along(CENTRE, idle.position, 0.55), from: CENTRE },
  result: { at: along(working.position, CENTRE, 0.27), from: working.position },
  summarising: { from: along(done.position, CENTRE, 0.2), to: along(done.position, CENTRE, 0.72) },
  tool: { at: toolPosition, from: working },
  memory: memoryCentre,
  write: { at: writeAt, from: writeFrom },
  read: { at: readAt, from: readFrom },
  conflict: { at: conflictAt, fromA: working.position, fromB: failed.position },
  failure: { at: failureAt },
  retry: { at: retryAt, from: CENTRE },
  peers: { a: peerA, b: peerB, packetAt: peerPacketAt, packetFrom: arcPoint(peerA.position, peerB.position, sizes.tether.peerArcLift, 0.35) },
  baton: peerA,
  /** The two peers run inside one harness. */
  harness: frameAround([peerA.position, peerB.position])!,
  /** Sample figures for the token meter. Lessons will supply real ones. */
  tokens: [
    { name: 'orchestrator', tokens: 4200 },
    { name: 'worker-1', tokens: 0 },
    { name: 'worker-2', tokens: 1900 },
    { name: 'worker-3', tokens: 2600 },
    { name: 'worker-4', tokens: 1450 },
    { name: 'worker-5', tokens: 2330 },
  ],
} as const;

const nameAnchor = (a: TileAgent): Vec3 =>
  raise(a.position, -(agentRadius(a.orchestrator) * sizes.ring.radiusFactor + sizes.agent.nameDrop));
const ringEdge = (a: TileAgent, side: -1 | 1): Vec3 => [
  a.position[0] + side * agentRadius(a.orchestrator) * sizes.ring.radiusFactor,
  a.position[1],
  a.position[2],
];
const top = (a: TileAgent): Vec3 => raise(a.position, agentRadius(a.orchestrator));

const note = (id: string, anchor: Vec3, text: string, hint: string, offset: readonly [number, number]): SceneLabel => ({
  id,
  kind: 'note',
  anchor,
  text,
  hint,
  offset,
});

export const tileLabels: SceneLabel[] = [
  ...tile.agents.map((a): SceneLabel => ({ id: `name-${a.id}`, kind: 'name', anchor: nameAnchor(a), text: a.name })),
  { id: 'retry-badge', kind: 'badge', anchor: raise(retryAt, 0.45), text: '2' },

  note('orchestrator', top(orchestrator), 'Orchestrator', 'the larger agent', [140, -73]),
  note('ring-warn', ringEdge(orchestrator, 1), 'Context ring: nearly full', 'amber, past the mark', [152, -21]),
  note('idle', top(idle), 'Agent: idle', 'dim and still', [-150, -70]),
  note('ring-empty', ringEdge(idle, -1), 'Context ring: empty', 'a fresh start', [-123, -29]),
  note('working', top(working), 'Agent: working', 'slow inner swirl', [-35, -101]),
  note('ring-ok', ringEdge(working, -1), 'Context ring', 'fills clockwise', [-131, 74]),
  note('waiting', top(waiting), 'Agent: waiting', 'thin outline pulse', [-40, -95]),
  note('done', top(done), 'Agent: done', 'check mark', [57, -100]),
  note('error', top(failed), 'Agent: error', 'jagged flicker, warning icon', [162, -64]),
  note('tether', along(CENTRE, working.position, 0.5), 'Delegation', 'a tether from parent to subagent', [-65, -25]),
  note('brief', tile.brief.at, 'Brief', 'a document travelling down', [5, -78]),
  note('result', tile.result.at, 'Result', 'a block travelling back up', [5, 55]),
  note('summarising', along(tile.summarising.from, tile.summarising.to, 0.5), 'Summarising', 'a large result shrinks to a small one', [189, -131]),
  note('tool', toolPosition, 'Tool call', 'a short beam to an angular solid', [-35, 53]),
  note('memory', [memoryCentre[0] - sizes.memory.radius * 0.5, memoryTop[1], memoryCentre[2] + sizes.memory.radius * 0.7], 'Shared memory', 'a flat disc below the agents', [-40, 110]),
  note('write', writeAt, 'Memory write', 'drops into the disc', [-108, 15]),
  note('read', readAt, 'Memory read', 'rises from the disc', [-61, 76]),
  note('conflict', conflictAt, 'Conflict', 'two writes collide', [130, 120]),
  note('failure', failureAt, 'Failure', 'the packet shatters', [41, 79]),
  note('retry', retryAt, 'Retry', 'same path again, with a counter', [-38, 113]),
  note('peer-message', peerPacketAt, 'Message between peers', 'a round packet on an arc', [150, -90]),
  note('baton', raise(peerA.position, 0), 'Baton', 'shows who is in charge now', [40, -150]),
  note('harness', [tile.harness.max[0], tile.harness.y, tile.harness.max[1]], 'Harness', 'a frame round the agents a program runs', [-40, 70]),
  note('ring-overflow', ringEdge(peerB, 1), 'Context ring: overflow', 'red, spills outside the ring', [60, -120]),
];

export const tileObstacles: LabelObstacle[] = tile.agents.map((a) => ({
  id: a.id,
  centre: a.position,
  radius: agentRadius(a.orchestrator) * sizes.ring.radiusFactor + sizes.ring.width,
}));
