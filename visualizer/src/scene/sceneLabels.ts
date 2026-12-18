/** Pure helpers that turn scene state into positions and labels. No drawing here. */
import type { Layout } from '../lessons/types';
import { shapes, sizes } from '../theme';
import { MEMORY } from '../timeline/sceneAt';
import type { PacketView, SceneState } from '../timeline/sceneState';
import { agentRadius } from './agentSize';
import { along, arcPoint, raise, trimSegment, type Vec3 } from './geometry';
import type { LabelObstacle, SceneLabel } from './labels/types';
import { callerAt, frameLabelAnchor, frameOf, inPortAt, outPortAt, screenAt, shelfSpots, stationAt } from './harnessFrame';
import { memoryPoint } from './sceneLayout';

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

/** Where a packet is right now. Messages between peers ride an arc; everything else goes straight. */
export function packetPosition(packet: PacketView, scene: SceneState, layout: Layout): Vec3 {
  const ends = packetEnds(packet, scene, layout);
  if (!ends) return [0, 0, 0];
  return packet.kind === 'message'
    ? arcPoint(ends[0], ends[1], sizes.tether.peerArcLift, packet.progress)
    : along(ends[0], ends[1], packet.progress);
}

/** How strongly a harness shows for the current step: it fades with its agents when the step is about another harness. */
export function harnessFocus(scene: SceneState, around: readonly string[], emphasis: (agent: string) => number): number {
  const present = scene.agents.filter((a) => around.includes(a.id));
  return present.length === 0 ? 1 : Math.max(...present.map((a) => emphasis(a.id)));
}

/** Name tags and retry counters for the scene as it is now. */
export function sceneLabels(scene: SceneState, layout: Layout, emphasis: (agent: string) => number = () => 1): SceneLabel[] {
  const labels: SceneLabel[] = [];
  for (const h of scene.harnesses) {
    const frame = frameOf(layout, h.id);
    if (!frame || h.show < shapes.nameAppearsAt) continue;
    const dim = h.show * harnessFocus(scene, h.around, emphasis);
    labels.push({ id: `harness-${h.id}`, kind: 'frame', anchor: frameLabelAnchor(frame), text: `Harness: ${h.label}`, dim });
    if (h.ports) {
      // Port names may move aside, like shelf names, so two harnesses side by side never stack theirs.
      labels.push({ id: `in-${h.id}`, kind: 'shelf', anchor: inPortAt(frame), text: 'Requests in', dim, offset: sizes.port.labelOffset });
      labels.push({ id: `out-${h.id}`, kind: 'shelf', anchor: outPortAt(frame), text: 'Answers out', dim, offset: sizes.port.labelOffset });
    }
    if (h.screen.length > 0) {
      // The caller's view of the conversation. Only the caller's requests and the answers reach it.
      const speaker = (who: 'caller' | 'agent') => (who === 'caller' ? h.caller?.name ?? 'caller' : scene.agents.find((a) => h.around.includes(a.id) && a.orchestrator)?.name ?? 'agent');
      labels.push({ id: `screen-${h.id}`, kind: 'screen', anchor: screenAt(frame), text: 'Screen', dim, lines: h.screen.map((line) => ({ who: speaker(line.who), text: line.text, shown: line.shown })) });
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
