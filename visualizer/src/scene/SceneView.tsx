import type { Layout } from '../lessons/types';
import { look, palette, shapes, sizes } from '../theme';
import type { AgentView, EffectView, PacketView, SceneState } from '../timeline/sceneState';
import { Agent } from './Agent';
import { agentRadius } from './agentSize';
import { Baton } from './Baton';
import { Conflict } from './Conflict';
import { ContextRing } from './ContextRing';
import { FailureShatter } from './FailureShatter';
import { describeAgent, describeBaton, describeEffect, describeGate, describeHarness, describeMemory, describePacket, describeTether, describeToolCall } from '../ui/describe';
import { along, arcPoint, arcPoints, raise, trimSegment, type Vec3 } from './geometry';
import { Gate, GatedRound } from './Gate';
import { gatePoint } from './gatedCall';
import { Harness } from './Harness';
import { callerAt, frameOf, machineUnder, screenCentre, shelfItemAt, shelfToolFor } from './harnessFrame';
import { allowedFor } from '../timeline/stations';
import { Loop } from './Loop';
import { Hover } from './Hover';
import { MemoryDisc, MemoryEntry, MemoryItem } from './MemoryDisc';
import { BriefPacket, PeerPacket, ResultPacket, SkillCard } from './Packet';
import { isPulsed, Pulse } from './Pulse';
import { ripplesAt } from './ripples';
import { memoryCentre, resultRadius, toolPosition } from './sceneLayout';
import { alongRoute, harnessFocus, packetEnds, packetPosition, packetRoute } from './sceneLabels';
import { AccessLink, PeerArc, Tether } from './Tether';
import { Tool, ToolRound } from './Tool';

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
  // The streak points back along the route, so a packet turning a corner still trails the way it came.
  const route = packetRoute(packet, scene, layout) ?? ends;
  // A run at real speed: the line fires instead. A message's line is its arc, so the pulse follows that.
  if (layout.pulses && isPulsed(packet.kind)) {
    const line = packet.kind === 'message' ? arcPoints(ends[0], ends[1], sizes.tether.peerArcLift, shapes.detail.peerArc) : route;
    return <Pulse kind={packet.kind} route={line} fade={packet.fade} progress={packet.progress} resultRadius={resultRadius(packet.tokens)} />;
  }
  const from = still ? undefined : route.length > 2 ? alongRoute(route, Math.max(0, packet.progress - shapes.trail.routeBack)) : ends[0];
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

function Effect({ effect, agents, layout, tools }: { effect: EffectView; agents: Map<string, AgentView>; layout: Layout; tools: readonly string[] }) {
  if (effect.kind === 'conflict') {
    const a = agents.get(effect.agents[0]);
    const b = agents.get(effect.agents[1]);
    if (!a || !b) return null;
    const [x, y, z] = memoryCentre(layout);
    const meet: Vec3 = [x, y + sizes.memory.height / 2 + shapes.conflict.lift, z + sizes.memory.radius * shapes.conflict.forward];
    // In reduced motion the clash is simply shown, with nothing flying in.
    return <Conflict position={meet} fromA={a.position} fromB={b.position} progress={effect.calm ? 1 : effect.progress} />;
  }

  // A tool call that failed: the tool's call breaks apart where the tool stands.
  if (effect.kind === 'tool_failed') {
    const caller = agents.get(effect.agent);
    if (!caller) return null;
    const at = shelfToolFor(layout, caller.id, effect.tool) ?? toolPosition(layout, caller.position, tools.indexOf(effect.tool));
    const k = shapes.toolFailure;
    return (
      <group position={[...at]} scale={k.scale}>
        <FailureShatter
          position={[0, 0, 0]}
          packetColour={palette.error}
          spread={effect.calm ? k.calmSpread : k.from + (1 - k.from) * effect.progress}
          opacity={Math.min(1, (1 - effect.progress) / (1 - k.fadeFrom))}
        />
      </group>
    );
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

  const ripples = ripplesAt(scene, layout);
  return (
    <>
      {scene.harnesses.map((h) => {
        const frame = frameOf(layout, h.id);
        if (!frame) return null;
        const grant = scene.grants.find((g) => g.harness === h.id);
        return (
          <Hover key={h.id} info={describeHarness(h.label)}>
            <Harness frame={frame} show={h.show * harnessFocus(scene, h.around, emphasis)} shelf={h.shelf} caller={h.caller} screen={h.screen} machine={h.machine !== undefined} lit={grant && { items: grant.allowed, strength: grant.strength }} ripples={ripples.filter((r) => r.harness === h.id)} />
          </Hover>
        );
      })}

      {/*
        The caller's route, drawn like the link from a parent to its subagent: from the caller to its
        screen on the harness, and from there down to the agent it talks to. Requests and answers travel it.
      */}
      {scene.harnesses.map((h) => {
        const frame = frameOf(layout, h.id);
        if (!frame || !h.caller) return null;
        const focus = h.show * harnessFocus(scene, h.around, emphasis);
        const caller = callerAt(frame);
        const screen = screenCentre(frame);
        const agent = scene.agents.find((a) => h.around.includes(a.id) && a.orchestrator);
        return (
          <Hover key={`caller-${h.id}`} info={describeTether(h.caller.name, agent?.name ?? h.label)}>
            <Tether from={caller} to={screen} fromRadius={sizes.caller.body} toRadius={0} dim={focus} />
            {agent && agent.appear > 0 && (
              <Tether from={screen} to={along(screen, agent.position, agent.appear)} fromRadius={0} toRadius={agentRadius(agent.orchestrator) * agent.appear} dim={focus * agent.present} />
            )}
          </Hover>
        );
      })}

      {/*
        Access: faint dashed links from each agent up to the tools and skills it may use. They brighten
        while a subagent's tools are being granted.
      */}
      {scene.harnesses.filter((h) => layout.harnesses?.find((x) => x.id === h.id)?.access !== false).flatMap((h) =>
        scene.agents
          .filter((a) => h.around.includes(a.id) && a.appear === 1)
          .flatMap((a) => {
            const grant = scene.grants.find((g) => g.agent === a.id)?.strength ?? 0;
            const strength = Math.max(look.opacity.accessIdle, grant) * h.show * harnessFocus(scene, h.around, emphasis) * a.present;
            return allowedFor(layout, a.id).map((item) => {
              const spot = shelfItemAt(layout, h.id, item);
              return spot && <AccessLink key={`${a.id}-${item}`} from={a.position} to={spot} fromRadius={agentRadius(a.orchestrator)} strength={strength} />;
            });
          }),
      )}

      {scene.harnesses.map((h) => {
        const frame = frameOf(layout, h.id);
        return frame && h.gate ? (
          <Hover key={`gate-${h.id}`} info={describeGate(h.gate)}>
            <Gate frame={frame} show={h.show * harnessFocus(scene, h.around, emphasis)} />
          </Hover>
        ) : null;
      })}

      {scene.turns.map((turn) => {
        const agent = agents.get(turn.agent);
        if (!agent) return null;
        return <Loop key={turn.id} centre={agent.position} radius={agentRadius(agent.orchestrator) * sizes.ring.radiusFactor} progress={turn.progress} calm={turn.calm} />;
      })}

      {scene.agents.map((a) => (
        <Hover key={a.id} info={describeAgent(a)}>
          <Agent position={a.position} state={a.status} orchestrator={a.orchestrator} appear={a.appear} dim={emphasis(a.id) * a.present} />
          {a.appear === 1 && <ContextRing position={a.position} agentRadius={agentRadius(a.orchestrator)} fill={a.fill} dim={emphasis(a.id) * a.present} squeeze={a.squeeze} />}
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
        // A tool on the shelf of the agent's harness is reached where it stands, whichever agent calls it,
        // and the call is shown as a round trip: up to the tool, the tool runs, the result comes back down.
        const onShelf = shelfToolFor(layout, agent.id, call.tool);
        // Where the harness runs it: on the machine straight below, if the lesson draws one.
        const harness = scene.harnesses.find((h) => h.around.includes(agent.id));
        const machine = onShelf && harness?.machine !== undefined ? machineUnder(onShelf) : undefined;
        const frame = harness && frameOf(layout, harness.id);
        return (
          <Hover key={call.id} info={describeToolCall(agent.name, call.tool, call.gate)}>
            {call.gate && frame ? (
              <GatedRound
                gate={call.gate}
                position={onShelf ?? toolPosition(layout, agent.position, slot)}
                from={agent.position}
                fromRadius={agentRadius(agent.orchestrator)}
                frame={frame}
                progress={call.progress}
                calm={call.calm}
                machine={machine}
              />
            ) : onShelf ? (
              <ToolRound position={onShelf} from={agent.position} fromRadius={agentRadius(agent.orchestrator)} progress={call.progress} calm={call.calm} machine={machine} via={harness?.gate && frame ? gatePoint(frame, onShelf) : undefined} />
            ) : (
              <Tool position={toolPosition(layout, agent.position, slot)} from={agent.position} fromRadius={agentRadius(agent.orchestrator)} />
            )}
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
          <Effect effect={effect} agents={agents} layout={layout} tools={scene.tools} />
        </Hover>
      ))}
    </>
  );
}
