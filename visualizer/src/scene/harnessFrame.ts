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

/** A point on the slab's top face, `share` of the way along it from the caller's end. */
function onSlab(frame: Frame, share: number): Vec3 {
  // Used for the harness's name; the screen stands on the caller's end instead.
  return [frame.min[0] + (frame.max[0] - frame.min[0]) * share, sizes.harness.slab + sizes.harness.slabThickness / 2, (frame.min[1] + frame.max[1]) / 2];
}

/** Where the harness's name sits: on the slab's top face, away from the caller's end. */
export function frameLabelAnchor(frame: Frame): Vec3 {
  return onSlab(frame, sizes.harness.nameAlong);
}

/**
 * The caller's screen: a monitor standing on the slab at the caller's end, its centre and how far it
 * is turned (radians about the vertical) from facing the viewer towards facing the caller.
 */
export function monitorAt(frame: Frame): { centre: Vec3; turn: number } {
  const s = sizes.screen;
  const top = sizes.harness.slab + sizes.harness.slabThickness / 2;
  const centre: Vec3 = [frame.min[0] + s.inset, top + s.stand + s.height / 2, (frame.min[1] + frame.max[1]) / 2];
  return { centre, turn: (-s.turn * Math.PI) / 180 };
}

/** The "requests in" port: on the slab's left end, the caller's end, towards the back. */
export function inPortAt(frame: Frame): Vec3 {
  return [frame.min[0], sizes.harness.slab, (frame.min[1] + frame.max[1]) / 2 - sizes.port.spread];
}

/** The "answers out" port: on the same end as "requests in", towards the front, so answers go back to the caller. */
export function outPortAt(frame: Frame): Vec3 {
  return [frame.min[0], sizes.harness.slab, (frame.min[1] + frame.max[1]) / 2 + sizes.port.spread];
}

/** Where the caller stands: just outside the ports, level with the slab. */
export function callerAt(frame: Frame): Vec3 {
  return [frame.min[0] - sizes.caller.gap, sizes.harness.slab, (frame.min[1] + frame.max[1]) / 2];
}

/** Where each tool and skill stands: in a row across the middle of the tool layer, above the agents. */
export function shelfSpots(frame: Frame, count: number): Vec3[] {
  const inset = sizes.shelf.inset;
  const x0 = frame.min[0] + inset;
  const width = frame.max[0] - inset - x0;
  const z = (frame.min[1] + frame.max[1]) / 2 + sizes.shelf.back;
  return Array.from({ length: count }, (_, i) => [x0 + ((i + 0.5) * width) / count, sizes.harness.tools + sizes.shelf.lift, z] as Vec3);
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
