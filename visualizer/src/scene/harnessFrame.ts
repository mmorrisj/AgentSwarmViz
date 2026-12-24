/** Where a harness frame lies: a rounded rectangle on a level just below the agents it runs. Pure, so it can be tested. */
import type { HarnessLayout, Layout } from '../lessons/types';
import { harnessOf, parseStation } from '../timeline/stations';
import { sizes } from '../theme';
import type { Vec3 } from './geometry';

export interface Frame {
  /** The corners of the rectangle before rounding: least x and z, and greatest x and z. */
  min: readonly [number, number];
  max: readonly [number, number];
  /** The level it lies on. */
  y: number;
}

/**
 * The frame of a harness: the extent its layout gives, or else round the agents it runs.
 * It never changes size during a lesson.
 */
export function harnessFrame(layout: Layout, harness: Pick<HarnessLayout, 'around' | 'extent'>): Frame | null {
  const placed = layout.agents.filter((a) => harness.around.includes(a.id)).map((a) => a.position);
  const round = frameAround(placed);
  if (!round || !harness.extent) return round;
  return { min: harness.extent.min, max: harness.extent.max, y: round.y };
}

/** The frame of the harness with this id in the layout. */
export function frameOf(layout: Layout, id: string): Frame | null {
  const harness = layout.harnesses?.find((h) => h.id === id);
  return harness ? harnessFrame(layout, harness) : null;
}

/** The frame round agents standing at these points. */
export function frameAround(placed: readonly Vec3[]): Frame | null {
  if (placed.length === 0) return null;
  const pad = sizes.harness.pad;
  const xs = placed.map((p) => p[0]);
  const zs = placed.map((p) => p[2]);
  const y = Math.min(...placed.map((p) => p[1])) - sizes.harness.drop;
  return { min: [Math.min(...xs) - pad, Math.min(...zs) - pad], max: [Math.max(...xs) + pad, Math.max(...zs) + pad], y };
}

/** The outline as points, corners rounded, closed. */
export function frameOutline(frame: Frame): Vec3[] {
  const r = sizes.harness.corner;
  const n = sizes.harness.cornerSegments;
  const [x0, z0] = frame.min;
  const [x1, z1] = frame.max;
  // Each corner is a quarter circle round its centre, swept from `from` through a further right angle.
  // Going round: back right, front right, front left, back left (z grows towards the front).
  const corners: [number, number, number][] = [
    [x1 - r, z0 + r, -Math.PI / 2],
    [x1 - r, z1 - r, 0],
    [x0 + r, z1 - r, Math.PI / 2],
    [x0 + r, z0 + r, Math.PI],
  ];
  const points: Vec3[] = [];
  for (const [cx, cz, from] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = from + (i / n) * (Math.PI / 2);
      points.push([cx + r * Math.cos(a), frame.y, cz + r * Math.sin(a)]);
    }
  }
  points.push(points[0]);
  return points;
}

/** The centre of a harness's rings, on the floor plan, and their radius. */
export function ringOf(frame: Frame): { centre: readonly [number, number]; radius: number } {
  const halfW = (frame.max[0] - frame.min[0]) / 2;
  const halfD = (frame.max[1] - frame.min[1]) / 2;
  return { centre: [frame.min[0] + halfW, frame.min[1] + halfD], radius: Math.min(halfW, halfD) * sizes.harness.ringShare };
}

/** A point on a circle round the rings' centre at height `y`. Angle 0 points right; -90 degrees points to the back. */
export function onRing(frame: Frame, angle: number, radius: number, y: number): Vec3 {
  const { centre } = ringOf(frame);
  return [centre[0] + radius * Math.cos(angle), y, centre[1] + radius * Math.sin(angle)];
}

/** Where a ring's name sits: just outside it, at the front right, clear of the agents below and the tools behind. */
function ringLabelAt(frame: Frame, y: number): Vec3 {
  return onRing(frame, (sizes.harness.labelAngle * Math.PI) / 180, ringOf(frame).radius + sizes.harness.labelOut, y);
}

/** Where the harness's name sits: by the harness ring. */
export function frameLabelAnchor(frame: Frame): Vec3 {
  return ringLabelAt(frame, sizes.harness.slab);
}

/** Where the middle layer's name sits: by the tool ring. */
export function toolLayerLabelAnchor(frame: Frame): Vec3 {
  return ringLabelAt(frame, sizes.harness.tools);
}

/** The machine's ring: right under the tools, so each tool drops straight down to it. */
export function machineRadius(frame: Frame): number {
  return ringOf(frame).radius + sizes.harness.spoke;
}

/** The point on the machine's ring straight under a point on the tool ring. */
export function machineUnder(point: Vec3): Vec3 {
  return [point[0], sizes.harness.machine, point[2]];
}

/** The gate's ring, half way out to the tools: a call from the middle of the harness to any tool passes through it. */
export function gateRing(frame: Frame): { centre: readonly [number, number]; radius: number; y: number } {
  const { centre, radius } = ringOf(frame);
  return { centre, radius: ((radius + sizes.harness.spoke) * sizes.gate.y) / sizes.harness.tools, y: sizes.gate.y };
}

/** Where the gate's name sits: outside its ring, at the same angle as the other rings' names. */
export function gateLabelAnchor(frame: Frame): Vec3 {
  return onRing(frame, (sizes.harness.labelAngle * Math.PI) / 180, gateRing(frame).radius + sizes.harness.labelOut, sizes.gate.y);
}

/** Where the machine's name sits: outside its ring, at the same angle as the other rings' names. */
export function machineLabelAnchor(frame: Frame): Vec3 {
  return onRing(frame, (sizes.harness.labelAngle * Math.PI) / 180, machineRadius(frame) + sizes.harness.labelOut, sizes.harness.machine);
}

/** The caller's screen: a flat panel at the centre of the harness ring, as its corners [x, z] and its height. */
export function screenArea(frame: Frame): { min: readonly [number, number]; max: readonly [number, number]; y: number } {
  const s = sizes.screen;
  const [cx, cz] = ringOf(frame).centre;
  return { min: [cx - s.width / 2, cz - s.depth / 2], max: [cx + s.width / 2, cz + s.depth / 2], y: sizes.harness.slab + s.lift };
}

/** The middle of the caller's screen: where the caller's link meets the harness. */
export function screenCentre(frame: Frame): Vec3 {
  const area = screenArea(frame);
  return [(area.min[0] + area.max[0]) / 2, area.y, (area.min[1] + area.max[1]) / 2];
}

/**
 * Where requests start and answers end: at the caller. They travel along the link from the caller
 * down to the agent it calls, as a brief travels along the link from an orchestrator to a subagent.
 */
export function inPortAt(frame: Frame): Vec3 {
  return callerAt(frame);
}

/** Where answers end: back at the caller, along the same link. */
export function outPortAt(frame: Frame): Vec3 {
  return callerAt(frame);
}

/** Where the caller stands: at the top of the stack, above the screen, looking down at it. */
export function callerAt(frame: Frame): Vec3 {
  const [cx, , cz] = screenCentre(frame);
  return [cx, sizes.harness.slab + sizes.caller.above, cz - sizes.caller.back];
}

/**
 * The angle (radians) of each tool or skill round the tool ring. They spread round the back of the
 * ring, so none hangs in front of the agents below.
 */
export function shelfAngles(count: number): number[] {
  const span = (sizes.harness.arc * Math.PI) / 180;
  if (count === 1) return [-Math.PI / 2];
  return Array.from({ length: count }, (_, i) => -Math.PI / 2 + (i / (count - 1) - 0.5) * span);
}

/** Where each tool and skill stands: on a short spoke branching out from the tool ring. */
export function shelfSpots(frame: Frame, count: number): Vec3[] {
  const reach = ringOf(frame).radius + sizes.harness.spoke;
  return shelfAngles(count).map((a) => onRing(frame, a, reach, sizes.harness.tools));
}

/** Where a shelf item stands, by harness id and item name. */
export function shelfItemAt(layout: Layout, harness: string, item: string): Vec3 | null {
  const h = layout.harnesses?.find((x) => x.id === harness);
  const frame = h && harnessFrame(layout, h);
  const i = h?.shelf?.findIndex((s) => s.name === item) ?? -1;
  return frame && i >= 0 ? shelfSpots(frame, h!.shelf!.length)[i] : null;
}

/** Where a station named in a packet (a port or a shelf item) is, or null if the id is not a station. */
export function stationAt(layout: Layout, id: string): Vec3 | null {
  const station = parseStation(id);
  if (!station) return null;
  if (station.kind === 'shelf') return shelfItemAt(layout, station.harness, station.item);
  const frame = frameOf(layout, station.harness);
  if (!frame) return null;
  return station.kind === 'in' ? inPortAt(frame) : outPortAt(frame);
}

/** Where a tool an agent calls stands, if it is on the shelf of the agent's harness. */
export function shelfToolFor(layout: Layout, agent: string, tool: string): Vec3 | null {
  const harness = harnessOf(layout, agent);
  return harness ? shelfItemAt(layout, harness.id, tool) : null;
}
