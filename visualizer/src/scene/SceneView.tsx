import type { Layout } from '../lessons/types';
import { palette, shapes, sizes } from '../theme';
import type { AgentView, EffectView, PacketView, SceneState } from '../timeline/sceneState';
import { Agent } from './Agent';
import { agentRadius } from './agentSize';
import { Baton } from './Baton';
import { Conflict } from './Conflict';
import { ContextRing } from './ContextRing';
import { FailureShatter } from './FailureShatter';
import { along, arcPoint, raise, trimSegment, type Vec3 } from './geometry';
import { MemoryDisc, MemoryEntry, MemoryItem } from './MemoryDisc';
import { BriefPacket, PeerPacket, ResultPacket } from './Packet';
import { memoryCentre, resultRadius, toolPosition } from './sceneLayout';
import { packetEnds, packetPosition } from './sceneLabels';
import { PeerArc, Tether } from './Tether';
import { Tool } from './Tool';

interface Props {
  scene: SceneState;
  layout: Layout;
}

function Packet({ packet, scene, layout }: Props & { packet: PacketView }) {
  const ends = packetEnds(packet, scene, layout);
  if (!ends) return null;
  const position = packetPosition(packet, scene, layout);
  switch (packet.kind) {
    case 'brief':
      return <BriefPacket position={position} from={ends[0]} />;
    case 'result':
      return <ResultPacket position={position} from={ends[0]} radius={resultRadius(packet.tokens)} />;
    case 'message':
      return (
        <>
          <PeerArc from={ends[0]} to={ends[1]} />
          <PeerPacket position={position} from={arcPoint(ends[0], ends[1], sizes.tether.peerArcLift, Math.max(0, packet.progress - shapes.peerArc.trailBack))} />
        </>
      );
    case 'memory_write':
      return <MemoryItem position={position} direction="write" from={ends[0]} />;
    case 'memory_read':
      return <MemoryItem position={position} direction="read" from={ends[0]} />;
  }
}

function Effect({ effect, agents, layout }: { effect: EffectView; agents: Map<string, AgentView>; layout: Layout }) {
  if (effect.kind === 'conflict') {
    const a = agents.get(effect.agents[0]);
    const b = agents.get(effect.agents[1]);
    if (!a || !b) return null;
    const [x, y, z] = memoryCentre(layout);
    const meet: Vec3 = [x, y + sizes.memory.height / 2 + shapes.conflict.lift, z + sizes.memory.radius * shapes.conflict.forward];
    return <Conflict position={meet} fromA={a.position} fromB={b.position} progress={effect.progress} />;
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
export function SceneView({ scene, layout }: Props) {
  const agents = new Map(scene.agents.map((a) => [a.id, a]));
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
      {scene.agents.map((a) => (
        <group key={a.id}>
          <Agent position={a.position} state={a.status} orchestrator={a.orchestrator} appear={a.appear} />
          {a.appear === 1 && <ContextRing position={a.position} agentRadius={agentRadius(a.orchestrator)} fill={a.fill} />}
        </group>
      ))}

      {scene.tethers.map(({ parent, child }) => {
        const p = agents.get(parent);
        const c = agents.get(child);
        if (!p || !c || c.appear === 0) return null;
        // The tether grows out from the parent as the subagent appears.
        const reach = along(p.position, c.position, c.appear);
        return <Tether key={child} from={p.position} to={reach} fromRadius={agentRadius(p.orchestrator) * c.appear} toRadius={agentRadius(c.orchestrator) * c.appear} />;
      })}

      {scene.packets.map((packet) => (
        <Packet key={packet.id} packet={packet} scene={scene} layout={layout} />
      ))}

      {baton && <Baton position={baton.position} agentRadius={agentRadius(baton.orchestrator)} />}

      {scene.toolCalls.map((call) => {
        const agent = agents.get(call.agent);
        if (!agent) return null;
        const slot = scene.tools.indexOf(call.tool);
        return <Tool key={call.id} position={toolPosition(layout, agent.position, slot)} from={agent.position} fromRadius={agentRadius(agent.orchestrator)} />;
      })}

      {scene.memory.visible && <MemoryDisc position={disc} />}
      {scene.memory.entries.map((entry, slot) => (
        <MemoryEntry key={entry.key} disc={disc} slot={slot} conflicted={entry.conflicted} />
      ))}

      {scene.effects.map((effect) => (
        <Effect key={effect.id} effect={effect} agents={agents} layout={layout} />
      ))}
    </>
  );
}
