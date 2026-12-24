/** Pure helpers that turn scene state into positions and labels. No drawing here. */
import type { Layout } from '../lessons/types';
import { shapes, sizes } from '../theme';
import { MEMORY } from '../timeline/sceneAt';
import type { PacketView, SceneState } from '../timeline/sceneState';
import { agentRadius } from './agentSize';
import { along, arcPoint, raise, trimSegment, type Vec3 } from './geometry';
import type { LabelObstacle, SceneLabel } from './labels/types';
import { callerAt, frameLabelAnchor, frameOf, gateLabelAnchor, machineLabelAnchor, screenCentre, shelfSpots, shelfToolFor, stationAt, toolLayerLabelAnchor } from './harnessFrame';
import { gatePoint } from './gatedCall';
import { parseStation } from '../timeline/stations';
import { memoryPoint, toolPosition } from './sceneLayout';

const ringReach = (orchestrator: boolean) => agentRadius(orchestrator) * sizes.ring.radiusFactor;

/** The two ends of a packet's journey, stopping at the surface of each agent rather than its middle. */
export function packetEnds(packet: PacketView, scene: SceneState, layout: Layout): [Vec3, Vec3] | null {
  const find = (id: string) => scene.agents.find((a) => a.id === id);
  const fromStation = stationAt(layout, packet.from);
  const toStation = stationAt(layout, packet.to);
  if (fromStation || toStation) {
    const agent = find(fromStation ? packet.to : packet.from);
    if (!agent) return null;
    const station = (fromStation ?? toStation)!;
    const [surface] = trimSegment(agent.position, station, agentRadius(agent.orchestrator), 0);
    return fromStation ? [station, surface] : [surface, station];
  }
  if (packet.from === MEMORY || packet.to === MEMORY) {
    const agent = find(packet.from === MEMORY ? packet.to : packet.from);
    if (!agent) return null;
    const disc = memoryPoint(layout, agent.position);
    const [surface] = trimSegment(agent.position, disc, agentRadius(agent.orchestrator), 0);
    return packet.from === MEMORY ? [disc, surface] : [surface, disc];
  }
  const from = find(packet.from);
  const to = find(packet.to);
  if (!from || !to) return null;
  return trimSegment(from.position, to.position, agentRadius(from.orchestrator), agentRadius(to.orchestrator));
}

/**
 * The route a packet travels, as points to pass through. A request or an answer goes by way of the
 * caller's screen: caller, screen, agent (or back). Everything else goes straight from end to end.
 */
export function packetRoute(packet: PacketView, scene: SceneState, layout: Layout): Vec3[] | null {
  const ends = packetEnds(packet, scene, layout);
  if (!ends) return null;
  const station = parseStation(packet.from) ?? parseStation(packet.to);
  const frame = station && station.kind !== 'shelf' ? frameOf(layout, station.harness) : null;
  if (!frame) return ends;
  const screen = screenCentre(frame);
  const agent = scene.agents.find((a) => a.id === (parseStation(packet.from) ? packet.to : packet.from));
  if (!agent) return ends;
  const [surface] = trimSegment(agent.position, screen, agentRadius(agent.orchestrator), 0);
  return parseStation(packet.from) ? [ends[0], screen, surface] : [surface, screen, ends[1]];
}

/** A point `share` of the way along a route, by distance. */
export function alongRoute(route: readonly Vec3[], share: number): Vec3 {
  const legs = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1], p[2] - route[i][2]));
  const total = legs.reduce((a, b) => a + b, 0);
  let left = Math.max(0, Math.min(1, share)) * total;
  for (let i = 0; i < legs.length; i++) {
    if (left <= legs[i] || i === legs.length - 1) return along(route[i], route[i + 1], legs[i] === 0 ? 1 : Math.min(1, left / legs[i]));
    left -= legs[i];
  }
  return route[route.length - 1];
}

/** Where a packet is right now. Messages between peers ride an arc; everything else follows its route. */
export function packetPosition(packet: PacketView, scene: SceneState, layout: Layout): Vec3 {
  const route = packetRoute(packet, scene, layout);
  if (!route) return [0, 0, 0];
  return packet.kind === 'message'
    ? arcPoint(route[0], route[route.length - 1], sizes.tether.peerArcLift, packet.progress)
    : alongRoute(route, packet.progress);
}

/** How strongly a harness shows for the current step: it fades with its agents when the step is about another harness. */
export function harnessFocus(scene: SceneState, around: readonly string[], emphasis: (agent: string) => number): number {
  const present = scene.agents.filter((a) => around.includes(a.id));
  return present.length === 0 ? 1 : Math.max(...present.map((a) => emphasis(a.id)));
}

/**
 * A short name for a tool, to show beside it: a connector's tool (`mcp__server__tool`) as "tool (server)",
 * and anything long cut to fit.
 */
export function toolTag(tool: string): string {
  const parts = tool.startsWith('mcp__') ? tool.slice(5).split('__') : [];
  const name = parts.length >= 2 ? `${parts.slice(1).join('__')} (${parts[0]})` : tool;
  const most = sizes.tool.tagChars;
  return name.length > most ? `${name.slice(0, most - 1)}…` : name;
}

/** Name tags and retry counters for the scene as it is now. */
export function sceneLabels(scene: SceneState, layout: Layout, emphasis: (agent: string) => number = () => 1): SceneLabel[] {
  const labels: SceneLabel[] = [];
  for (const h of scene.harnesses) {
    const frame = frameOf(layout, h.id);
    if (!frame || h.show < shapes.nameAppearsAt) continue;
    const dim = h.show * harnessFocus(scene, h.around, emphasis);
    labels.push({ id: `harness-${h.id}`, kind: 'frame', anchor: frameLabelAnchor(frame), text: `Harness: ${h.label}`, dim });
    if (h.shelf.length > 0) {
      // Names the tool ring, at its front.
      labels.push({ id: `layer-${h.id}`, kind: 'frame', anchor: toolLayerLabelAnchor(frame), text: 'Tools and skills', dim });
    }
    if (h.gate) {
      labels.push({ id: `gate-${h.id}`, kind: 'frame', anchor: gateLabelAnchor(frame), text: `Gate: ${h.gate}`, dim });
    }
    if (h.machine) {
      labels.push({ id: `machine-${h.id}`, kind: 'frame', anchor: machineLabelAnchor(frame), text: `Machine: ${h.machine}`, dim });
    }
    if (h.caller) {
      labels.push({ id: `caller-${h.id}`, kind: 'name', anchor: raise(callerAt(frame), -(sizes.caller.bodyHeight / 2 + sizes.agent.nameDrop)), text: h.caller.name, dim });
    }
    const spots = shelfSpots(frame, h.shelf.length);
    h.shelf.forEach((item, i) => {
      labels.push({ id: `shelf-${h.id}-${item.name}`, kind: 'shelf', anchor: spots[i], text: item.name, dim, offset: sizes.shelf.labelOffset });
    });
  }
  for (const a of scene.agents) {
    if (a.appear < shapes.nameAppearsAt) continue;
    labels.push({ id: `name-${a.id}`, kind: 'name', anchor: raise(a.position, -(ringReach(a.orchestrator) + sizes.agent.nameDrop)), text: a.name, dim: emphasis(a.id) * a.present });
  }
  // A tool that is not on its harness's ring (a connector, a skill, a tool the stack does not list)
  // is named while it is used or has just failed, so its beam never points at something nameless.
  const failing = scene.effects.flatMap((e) => (e.kind === 'tool_failed' && !scene.toolCalls.some((c) => c.agent === e.agent && c.tool === e.tool) ? [e] : []));
  for (const call of [...scene.toolCalls, ...failing]) {
    const agent = scene.agents.find((a) => a.id === call.agent);
    if (!agent || !scene.harnesses.some((h) => h.around.includes(agent.id)) || shelfToolFor(layout, agent.id, call.tool)) continue;
    const frame = frameOf(layout, scene.harnesses.find((h) => h.around.includes(agent.id))!.id);
    const beside = toolPosition(layout, agent.position, scene.tools.indexOf(call.tool));
    // A call stopped at the gate never reaches its tool, so its name sits where it stopped.
    const at = 'gate' in call && call.gate && frame ? gatePoint(frame, beside) : beside;
    labels.push({ id: `tool-${call.id}`, kind: 'shelf', anchor: at, text: toolTag(call.tool), dim: emphasis(agent.id), offset: sizes.shelf.labelOffset });
  }
  for (const a of scene.agents) {
    if (a.retries === 0) continue;
    // While the replayed brief is travelling the counter rides on it; afterwards it rests on the agent.
    const flying = scene.packets.find((p) => p.retry > 0 && p.to === a.id);
    const corner = ringReach(a.orchestrator) * shapes.badge.agentCorner;
    const anchor: Vec3 = flying
      ? raise(packetPosition(flying, scene, layout), shapes.badge.packetLift)
      : [a.position[0] - corner, a.position[1] + corner, a.position[2]];
    labels.push({ id: `retry-${a.id}`, kind: 'badge', anchor, text: String(a.retries) });
  }
  return labels;
}

/** Agents and their rings, so that notes are kept off them. */
export function sceneObstacles(scene: SceneState): LabelObstacle[] {
  return scene.agents.map((a) => ({ id: a.id, centre: a.position, radius: ringReach(a.orchestrator) + sizes.ring.width }));
}

/** The current step's tags, each pinned above its agent like a note. Only agents on screen get one. */
export function stepTags(scene: SceneState, tags: readonly { agent: string; text: string }[] = []): SceneLabel[] {
  return tags.flatMap((tag) => {
    const agent = scene.agents.find((a) => a.id === tag.agent);
    if (!agent || agent.appear < shapes.nameAppearsAt) return [];
    return [{ id: `tag-${tag.agent}`, kind: 'note' as const, anchor: raise(agent.position, ringReach(agent.orchestrator)), text: tag.text, offset: sizes.label.tagOffset, dim: agent.present }];
  });
}
