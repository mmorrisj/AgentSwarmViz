import type { Layout } from '../lessons/types';
import { palette, shapes, sizes } from '../theme';
import type { AgentView, EffectView, PacketView, SceneState } from '../timeline/sceneState';
import { Agent } from './Agent';
import { agentRadius } from './agentSize';
import { Baton } from './Baton';
import { Conflict } from './Conflict';
import { ContextRing } from './ContextRing';
import { FailureShatter } from './FailureShatter';
import { describeAgent, describeBaton, describeEffect, describeHarness, describeMemory, describePacket, describeTether, describeToolCall } from '../ui/describe';
import { along, arcPoint, raise, trimSegment, type Vec3 } from './geometry';
import { Harness } from './Harness';
import { callerAt, frameOf, shelfItemAt, shelfToolFor } from './harnessFrame';
import { Loop } from './Loop';
import { Hover } from './Hover';
import { MemoryDisc, MemoryEntry, MemoryItem } from './MemoryDisc';
import { BriefPacket, PeerPacket, ResultPacket, SkillCard } from './Packet';
import { memoryCentre, resultRadius, toolPosition } from './sceneLayout';
import { harnessFocus, packetEnds, packetPosition } from './sceneLabels';
import { AccessLink, PeerArc, Tether } from './Tether';
import { Tool } from './Tool';

interface Props {
  scene: SceneState;
  layout: Layout;
}

interface SceneViewProps extends Props {
  /** How strongly each agent shows, 0 to 1. Used to dim what the current step is not about. */
  emphasis?: (agent: string) => number;
}

function Packet({ packet, scene, layout }: Props & { packet: PacketView }) {
  const ends = packetEnds(packet, scene, layout);
  if (!ends) return null;
  const position = packetPosition(packet, scene, layout);
  // In reduced motion a packet fades between its two ends, so it has no streak behind it.
  const still = packet.fade !== undefined;
  const opacity = packet.fade ?? 1;
  const from = still ? undefined : ends[0];
  switch (packet.kind) {
    case 'brief':
      return <BriefPacket position={position} from={from} opacity={opacity} />;
    case 'result':
      return <ResultPacket position={position} from={from} radius={resultRadius(packet.tokens)} opacity={opacity} />;
    case 'message':
      return (
        <>
          <PeerArc from={ends[0]} to={ends[1]} />
          <PeerPacket position={position} from={still ? undefined : arcPoint(ends[0], ends[1], sizes.tether.peerArcLift, Math.max(0, packet.progress - shapes.peerArc.trailBack))} opacity={opacity} />
        </>
      );
    case 'memory_write':
      return <MemoryItem position={position} direction="write" from={from} opacity={opacity} />;
    case 'memory_read':
      return <MemoryItem position={position} direction="read" from={from} opacity={opacity} />;
    case 'skill':
      return <SkillCard position={position} from={from} opacity={opacity} />;
  }
}

function Effect({ effect, agents, layout }: { effect: EffectView; agents: Map<string, AgentView>; layout: Layout }) {
  if (effect.kind === 'conflict') {
    const a = agents.get(effect.agents[0]);
    const b = agents.get(effect.agents[1]);
    if (!a || !b) return null;
    const [x, y, z] = memoryCentre(layout);
    const meet: Vec3 = [x, y + sizes.memory.height / 2 + shapes.conflict.lift, z + sizes.memory.radius * shapes.conflict.forward];
    // In reduced motion the clash is simply shown, with nothing flying in.
    return <Conflict position={meet} fromA={a.position} fromB={b.position} progress={effect.calm ? 1 : effect.progress} />;
  }

  // Failure: a result sets off towards the parent, then breaks apart on the way.
  const agent = agents.get(effect.agent);
  if (!agent) return null;
  const k = shapes.failure;
  const parent = effect.toward === null ? undefined : agents.get(effect.toward);
  const [start, end] = parent
    ? trimSegment(agent.position, parent.position, agentRadius(agent.orchestrator), agentRadius(parent.orchestrator))
    : [agent.position, raise(agent.position, k.lift / k.travelShare)];
  const breakPoint = along(start, end, k.travelShare);
  // In reduced motion the broken result is shown where it broke, and fades away.
  if (effect.calm) return <FailureShatter position={breakPoint} packetColour={palette.result} spread={k.calmSpread} opacity={1 - effect.progress} />;
  if (effect.progress < k.breakAt) {
    return <ResultPacket position={along(start, breakPoint, effect.progress / k.breakAt)} from={start} />;
  }
  const scattered = (effect.progress - k.breakAt) / (1 - k.breakAt);
  return <FailureShatter position={breakPoint} packetColour={palette.result} spread={scattered} opacity={1 - scattered} />;
}

/**
 * Draws one instant of a scene. It holds no lesson logic and no state of its
 * own: give it the same scene state and it draws the same picture.
 */
export function SceneView({ scene, layout, emphasis = () => 1 }: SceneViewProps) {
  const agents = new Map(scene.agents.map((a) => [a.id, a]));
  const nameOf = (id: string) => agents.get(id)?.name ?? id;
  const disc = memoryCentre(layout);

  const batonAt = (): { position: Vec3; orchestrator: boolean } | null => {
    if (!scene.baton) return null;
    const holder = agents.get(scene.baton.holder);
    if (!holder) return null;
    const from = scene.baton.from === null ? undefined : agents.get(scene.baton.from);
    const position = from ? arcPoint(from.position, holder.position, sizes.tether.peerArcLift, scene.baton.progress) : holder.position;
    return { position, orchestrator: holder.orchestrator };
  };
  const baton = batonAt();

  return (
    <>
      {scene.harnesses.map((h) => {
        const frame = frameOf(layout, h.id);
        if (!frame) return null;
        const grant = scene.grants.find((g) => g.harness === h.id);
        return (
          <Hover key={h.id} info={describeHarness(h.label)}>
            <Harness frame={frame} show={h.show * harnessFocus(scene, h.around, emphasis)} shelf={h.shelf} caller={h.caller} screen={h.screen} lit={grant && { items: grant.allowed, strength: grant.strength }} />
          </Hover>
        );
      })}

      {/* The caller's link: from the caller down to the agent it calls, drawn like the link from a parent to its subagent. */}
      {scene.harnesses.map((h) => {
        const frame = frameOf(layout, h.id);
        const agent = scene.agents.find((a) => h.around.includes(a.id) && a.orchestrator);
        if (!frame || !h.caller || !agent || agent.appear === 0) return null;
        const from = callerAt(frame);
        return (
          <Hover key={`caller-${h.id}`} info={describeTether(h.caller.name, agent.name)}>
            <Tether from={from} to={along(from, agent.position, agent.appear)} fromRadius={sizes.caller.body} toRadius={agentRadius(agent.orchestrator) * agent.appear} dim={h.show * harnessFocus(scene, h.around, emphasis) * agent.present} />
          </Hover>
        );
      })}

      {/* While an agent's tools are granted, links reach up from it to each tool and skill it may use. */}
      {scene.grants.flatMap((g) => {
        const agent = agents.get(g.agent);
        if (!agent) return [];
        return g.allowed.map((item) => {
          const spot = shelfItemAt(layout, g.harness, item);
          return spot && <AccessLink key={`${g.id}-${item}`} from={agent.position} to={spot} fromRadius={agentRadius(agent.orchestrator)} strength={g.strength} />;
        });
      })}

      {scene.turns.map((turn) => {
        const agent = agents.get(turn.agent);
        if (!agent) return null;
        return <Loop key={turn.id} centre={agent.position} radius={agentRadius(agent.orchestrator) * sizes.ring.radiusFactor} progress={turn.progress} calm={turn.calm} />;
      })}

      {scene.agents.map((a) => (
        <Hover key={a.id} info={describeAgent(a)}>
          <Agent position={a.position} state={a.status} orchestrator={a.orchestrator} appear={a.appear} dim={emphasis(a.id) * a.present} />
          {a.appear === 1 && <ContextRing position={a.position} agentRadius={agentRadius(a.orchestrator)} fill={a.fill} dim={emphasis(a.id) * a.present} />}
        </Hover>
      ))}

      {scene.tethers.map(({ parent, child }) => {
        const p = agents.get(parent);
        const c = agents.get(child);
        if (!p || !c || c.appear === 0) return null;
        // The tether grows out from the parent as the subagent appears.
        const reach = along(p.position, c.position, c.appear);
        return (
          <Hover key={child} info={describeTether(p.name, c.name)}>
            <Tether from={p.position} to={reach} fromRadius={agentRadius(p.orchestrator) * c.appear} toRadius={agentRadius(c.orchestrator) * c.appear} dim={Math.min(emphasis(parent) * p.present, emphasis(child) * c.present)} />
          </Hover>
        );
      })}

      {scene.packets.map((packet) => (
        <Hover key={packet.id} info={describePacket(packet, nameOf)}>
          <Packet packet={packet} scene={scene} layout={layout} />
        </Hover>
      ))}

      {baton && scene.baton && (
        <Hover info={describeBaton(nameOf(scene.baton.holder))}>
          <Baton position={baton.position} agentRadius={agentRadius(baton.orchestrator)} />
        </Hover>
      )}

      {scene.toolCalls.map((call) => {
        const agent = agents.get(call.agent);
        if (!agent) return null;
        const slot = scene.tools.indexOf(call.tool);
        // A tool on the shelf of the agent's harness is reached where it stands, whichever agent calls it.
        const position = shelfToolFor(layout, agent.id, call.tool) ?? toolPosition(layout, agent.position, slot);
        return (
          <Hover key={call.id} info={describeToolCall(agent.name, call.tool)}>
            <Tool position={position} from={agent.position} fromRadius={agentRadius(agent.orchestrator)} />
          </Hover>
        );
      })}

      {scene.memory.visible && (
        <Hover info={describeMemory(scene.memory)}>
          <MemoryDisc position={disc} />
          {scene.memory.entries.map((entry, slot) => (
            <MemoryEntry key={entry.key} disc={disc} slot={slot} conflicted={entry.conflicted} />
          ))}
        </Hover>
      )}

      {scene.effects.map((effect) => (
        <Hover key={effect.id} info={describeEffect(effect.kind)}>
          <Effect effect={effect} agents={agents} layout={layout} />
        </Hover>
      ))}
    </>
  );
}
