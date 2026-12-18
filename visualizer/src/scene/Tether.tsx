import { Line } from '@react-three/drei';
import { look, palette, shapes, sizes } from '../theme';
import { arcPoints, behind, trimSegment, type Vec3 } from './geometry';

const asPoints = (points: readonly Vec3[]) => points.map((p) => [...p] as [number, number, number]);

/** Delegation: a thin line that stays in place from parent to subagent. */
export function Tether({ from, to, fromRadius, toRadius, dim = 1 }: { from: Vec3; to: Vec3; fromRadius: number; toRadius: number; dim?: number }) {
  const ends = trimSegment(from, to, fromRadius, toRadius);
  return <Line points={asPoints(ends)} color={palette.agent} lineWidth={sizes.tether.width} transparent opacity={look.opacity.tether * dim} />;
}

/** The curved path a message takes between two peers. Dashed: it is a route, not a lasting link. */
export function PeerArc({ from, to }: { from: Vec3; to: Vec3 }) {
  return (
    <Line
      points={asPoints(arcPoints(from, to, sizes.tether.peerArcLift, shapes.detail.peerArc))}
      color={palette.peer}
      lineWidth={sizes.tether.peerArcWidth}
      dashed
      dashSize={shapes.peerArc.dash}
      gapSize={shapes.peerArc.gap}
      transparent
      opacity={look.opacity.tether}
    />
  );
}

/** A short streak behind a packet, showing which way it is travelling. */
export function Trail({ at, from, colour, length = sizes.packet.trailLength }: { at: Vec3; from: Vec3; colour: string; length?: number }) {
  return <Line points={asPoints([behind(at, from, length), at])} color={colour} lineWidth={sizes.tether.width * shapes.trail.widthFactor} transparent opacity={look.opacity.trail} />;
}

/** Access: a dashed link from an agent up to a tool or skill it may use. Shown while its tools are granted. */
export function AccessLink({ from, to, fromRadius, strength }: { from: Vec3; to: Vec3; fromRadius: number; strength: number }) {
  const ends = trimSegment(from, to, fromRadius, 0);
  return (
    <Line
      points={asPoints(ends)}
      color={palette.harness}
      lineWidth={sizes.access.width}
      dashed
      dashSize={sizes.access.dash}
      gapSize={sizes.access.gap}
      transparent
      opacity={look.opacity.tether * strength}
    />
  );
}
