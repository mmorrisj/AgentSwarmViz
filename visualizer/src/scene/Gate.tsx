import { Line } from '@react-three/drei';
import type { GateOutcome } from '../lessons/types';
import { look, palette, shapes, sizes } from '../theme';
import { gatedCall, gatePoint, type GatedCall } from './gatedCall';
import { along, distance, raise, trimSegment, type Vec3 } from './geometry';
import { callerAt, gateRing, onRing, screenCentre, type Frame } from './harnessFrame';
import { CheckIcon, NoEntryIcon, QuestionIcon } from './Icons';
import { ResultPacket } from './Packet';
import { alongRoute } from './sceneLabels';
import { CallPacket, RunningTool } from './Tool';

const asPoints = (points: readonly Vec3[]) => points.map((p) => [...p] as [number, number, number]);

/** The two heights of the gate's thin rings. */
const levels = (y: number) => [y - sizes.gate.band / 2, y + sizes.gate.band / 2];

/** The gate of a harness: two thin rings, one just above the other, between the agents and their tools. */
export function Gate({ frame, show }: { frame: Frame; show: number }) {
  const { radius, y } = gateRing(frame);
  const n = sizes.harness.ringSegments;
  return (
    <>
      {levels(y).map((level) => (
        <Line
          key={level}
          points={asPoints(Array.from({ length: n + 1 }, (_, i) => onRing(frame, (i / n) * Math.PI * 2, radius, level)))}
          color={palette.harness}
          lineWidth={sizes.gate.width}
          transparent
          opacity={look.opacity.harnessLine * show}
        />
      ))}
    </>
  );
}

const MARK_COLOUR = { lit: palette.white, approved: palette.result, waiting: palette.warn, refused: palette.error } as const;

/** The part of the gate a call has reached, lit. Solid tubes, so it shows the same with and without bloom. */
function LitArc({ frame, at, colour }: { frame: Frame; at: Vec3; colour: string }) {
  const { centre, radius, y } = gateRing(frame);
  const arc = (shapes.gate.arc * Math.PI) / 180;
  const angle = Math.atan2(at[2] - centre[1], at[0] - centre[0]);
  return (
    <>
      {levels(y).map((level) => (
        // Laid flat, a torus runs the other way round from the floor plan's angles.
        <mesh key={level} position={[centre[0], level, centre[1]]} rotation={[-Math.PI / 2, 0, -angle - arc / 2]}>
          <torusGeometry args={[radius, sizes.gate.lit, shapes.ripple.noBloom.tubeSides, shapes.gate.arcSegments, arc]} />
          <meshBasicMaterial color={colour} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

function Mark({ mark, at }: { mark: GatedCall['mark']; at: Vec3 }) {
  const position = raise(at, sizes.gate.signLift);
  if (mark === 'waiting') return <QuestionIcon position={position} />;
  if (mark === 'approved') return <CheckIcon position={position} size={sizes.gate.sign} />;
  if (mark === 'refused') return <NoEntryIcon position={position} />;
  return null;
}

interface GatedRoundProps {
  gate: GateOutcome;
  /** Where the tool stands. */
  position: Vec3;
  from: Vec3;
  fromRadius: number;
  frame: Frame;
  progress: number;
  calm?: boolean;
  machine?: Vec3;
}

/**
 * A tool call on a harness with a gate. The call goes up to the gate first.
 * Let through, it carries on to the tool as any call does. Refused, it stops
 * there and the reason goes back to the agent. Asked about, it waits while a
 * question goes up to the person, by way of their screen, and the answer
 * comes back. In reduced motion nothing travels: the beam, the lit gate and
 * the sign show what is happening.
 */
export function GatedRound({ gate, position, from, fromRadius, frame, progress, calm = false, machine }: GatedRoundProps) {
  const k = shapes.toolRound;
  const crossing = gatePoint(frame, position);
  // By way of the gate. From an agent at the centre of the harness this is one straight line.
  const [a] = trimSegment(from, crossing, fromRadius, 0);
  const [, b] = trimSegment(crossing, position, 0, sizes.tool.size);
  const up = [a, crossing, b];
  const now = gatedCall(gate, progress, distance(a, crossing) / (distance(a, crossing) + distance(crossing, b)));
  const toPerson = [crossing, screenCentre(frame), callerAt(frame)];
  const beam = { color: palette.toolBeam, lineWidth: sizes.tool.beamWidth, transparent: true, opacity: look.opacity.toolBeam };
  return (
    <>
      <Line points={asPoints(now.reach === 'gate' ? [a, crossing] : up)} {...beam} />
      {now.mark && <LitArc frame={frame} at={crossing} colour={MARK_COLOUR[now.mark]} />}
      <Mark mark={now.mark} at={crossing} />
      {now.running && <RunningTool position={position} machine={machine} />}

      {now.mark === 'waiting' && <Line points={asPoints(toPerson)} color={palette.warn} lineWidth={sizes.tether.width} transparent opacity={look.opacity.tether} />}
      {!calm && now.question !== null && <QuestionIcon position={alongRoute(toPerson, now.question)} size={sizes.gate.question} />}
      {!calm && now.answer !== null && <CheckIcon position={alongRoute(toPerson, 1 - now.answer)} size={sizes.gate.question} />}

      {!calm && now.call !== null && <CallPacket position={alongRoute(up, now.call)} />}
      {!calm && now.result !== null && <ResultPacket position={alongRoute(up, 1 - now.result)} from={now.result > shapes.trail.routeBack ? alongRoute(up, 1 - now.result + shapes.trail.routeBack) : b} radius={sizes.packet.resultRadius * k.resultScale} />}
      {!calm && now.reason !== null && <ResultPacket position={along(crossing, a, now.reason)} from={crossing} radius={sizes.packet.resultRadius * k.resultScale} colour={palette.error} />}
    </>
  );
}
