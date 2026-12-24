import type { Layout, Vec3 } from '../lessons/types';
import { shapes, sizes } from '../theme';
import type { SceneState } from '../timeline/sceneState';
import { parseStation } from '../timeline/stations';
import { shelfToolFor } from './harnessFrame';
import { packetRoute } from './sceneLabels';

/** A ring of a harness being hit: its height, and how far through the ripple it is (0 to 1). */
export interface Ripple {
  harness: string;
  y: number;
  u: number;
  /** For a call to a tool: where the tool stands, so it can burst. */
  at?: Vec3;
}

const length = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** How far through a ripple that starts at `hit` (a share of an event's progress) the event is, or null outside it. */
function phase(progress: number, hit: number, share: number = shapes.ripple.share): number | null {
  const u = (progress - hit) / share;
  return u >= 0 && u < 1 ? u : null;
}

/**
 * The rings being hit right now. A call to a tool on the tool ring hits it as the call reaches the
 * tool; a request or answer hits the harness ring as it passes the screen at its centre. Nothing
 * ripples in reduced motion. Pure, so it can be tested.
 */
export function ripplesAt(scene: SceneState, layout: Layout): Ripple[] {
  const out: Ripple[] = [];
  const h = sizes.harness;
  for (const call of scene.toolCalls) {
    // A refused call never reaches its tool.
    if (call.calm || call.gate === 'refused' || call.gate === 'held') continue;
    const harness = scene.harnesses.find((x) => x.around.includes(call.agent));
    const at = harness && shelfToolFor(layout, call.agent, call.tool);
    if (!harness || !at) continue;
    const u = call.gate === 'asked' ? phase(call.progress, shapes.gate.ask.tool, shapes.gate.ask.ripple) : phase(call.progress, shapes.toolRound.up);
    if (u !== null) out.push({ harness: harness.id, y: h.tools, u, at });
  }
  for (const packet of scene.packets) {
    if (packet.fade !== undefined) continue;
    const station = parseStation(packet.from) ?? parseStation(packet.to);
    if (!station || station.kind === 'shelf') continue;
    const route = packetRoute(packet, scene, layout);
    if (!route || route.length < 3) continue;
    // The screen is the corner of the route; at real speed the pulse's front reaches it sooner.
    const share = length(route[0], route[1]) / (length(route[0], route[1]) + length(route[1], route[2]));
    const u = phase(packet.progress, layout.pulses ? share * shapes.pulse.sweep : share);
    if (u !== null) out.push({ harness: station.harness, y: h.slab, u });
  }
  return out;
}
