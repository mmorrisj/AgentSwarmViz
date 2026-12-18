/**
 * Where things sit that the script does not place itself. These rules give
 * position its meaning: shared memory is below the centre, and a tool sits
 * just outside the agent that calls it.
 */
import type { Layout } from '../lessons/types';
import { sizes } from '../theme';
import type { Vec3 } from './geometry';

/** The middle of the arrangement: the orchestrator if there is one, otherwise the middle of the agents. */
export function centreOf(layout: Layout): Vec3 {
  const orchestrator = layout.agents.find((a) => a.orchestrator);
  if (orchestrator) return orchestrator.position;
  const n = layout.agents.length;
  if (n === 0) return [0, 0, 0];
  const sum = layout.agents.reduce((acc, a) => [acc[0] + a.position[0], acc[1] + a.position[1], acc[2] + a.position[2]], [0, 0, 0]);
  return [sum[0] / n, sum[1] / n, sum[2] / n];
}

export function memoryCentre(layout: Layout): Vec3 {
  const [x, y, z] = centreOf(layout);
  return [x, y - (layout.memoryDrop ?? sizes.memory.drop), z];
}

/** The spot on top of the disc where an agent's writes land and its reads lift off: on the agent's side. */
export function memoryPoint(layout: Layout, agent: Vec3): Vec3 {
  const [cx, cy, cz] = memoryCentre(layout);
  const dx = agent[0] - cx;
  const dz = agent[2] - cz;
  const distance = Math.hypot(dx, dz);
  const out = distance === 0 ? 0 : (sizes.memory.radius * sizes.memory.landing) / distance;
  return [cx + dx * out, cy + sizes.memory.height / 2, cz + dz * out];
}

/**
 * Where a tool sits while `agent` calls it. `slot` is the tool's number
 * (0 for the first tool used, 1 for the second, and so on); tools fan out to
 * either side so they never share a place.
 */
export function toolPosition(layout: Layout, agent: Vec3, slot: number): Vec3 {
  const [cx, , cz] = centreOf(layout);
  const dx = agent[0] - cx;
  const dz = agent[2] - cz;
  const distance = Math.hypot(dx, dz);
  const base = distance === 0 ? (sizes.tool.centreAngle * Math.PI) / 180 : Math.atan2(dz, dx);
  // Slots alternate sides: 0 is straight out, then +1 step, -1 step, +2 steps...
  const side = slot % 2 === 1 ? 1 : -1;
  const fan = ((Math.ceil(slot / 2) * side * sizes.tool.fanStep) * Math.PI) / 180;
  const r = distance + sizes.tool.reach;
  return [cx + r * Math.cos(base + fan), agent[1], cz + r * Math.sin(base + fan)];
}

/** How big a result packet is drawn. Bigger means more was returned. */
export function resultRadius(tokens: number): number {
  const { resultRadius: small, resultLargeRadius: large, largeAtTokens } = sizes.packet;
  const share = Math.min(1, Math.max(0, tokens / largeAtTokens));
  // Square root, so the block's face area (what the eye compares) grows in step with the tokens.
  return small + (large - small) * Math.sqrt(share);
}
