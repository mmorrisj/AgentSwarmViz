import { Billboard } from '@react-three/drei';
import { palette, shapes, sizes } from '../theme';
import type { Vec3 } from './geometry';

export type RingLevel = 'ok' | 'nearlyFull' | 'overflow';

/** The rule for how full a context window counts as. `fill` is 0 to 1; above 1 is overflow. */
export function ringLevel(fill: number): RingLevel {
  if (fill > 1) return 'overflow';
  return fill >= sizes.ring.warnAt ? 'nearlyFull' : 'ok';
}

const LEVEL_COLOUR: Record<RingLevel, string> = {
  ok: palette.agent,
  nearlyFull: palette.warn,
  overflow: palette.error,
};

const TOP = Math.PI / 2;
const TURN = Math.PI * 2;

interface ContextRingProps {
  position: Vec3;
  agentRadius: number;
  fill: number;
}

/**
 * Context window: a ring that always faces the viewer and fills clockwise
 * from the top. A tick marks "nearly full". Overflow spills onto a dashed
 * outer arc, so the three levels differ by shape as well as colour.
 */
export function ContextRing({ position, agentRadius, fill }: ContextRingProps) {
  const r = sizes.ring;
  const radius = agentRadius * r.radiusFactor;
  const level = ringLevel(fill);
  const colour = LEVEL_COLOUR[level];
  const filled = Math.min(Math.max(fill, 0), 1) * TURN;
  const tickAngle = TOP - r.warnAt * TURN;

  const overflow = Math.min(Math.max(fill - 1, 0), r.maxOverflow) * TURN;
  const dashCount = Math.max(1, Math.round((overflow / TURN) * r.overflowDash * shapes.ring.dashesPerStep));
  const dashSpan = overflow / dashCount;
  const outer = radius + r.width + r.overflowGap;

  return (
    <Billboard position={[...position]}>
      <mesh>
        <ringGeometry args={[radius - r.trackWidth / 2, radius + r.trackWidth / 2, r.segments]} />
        <meshBasicMaterial color={palette.ringTrack} toneMapped={false} />
      </mesh>
      <mesh position={[radius * Math.cos(tickAngle), radius * Math.sin(tickAngle), 0]} rotation={[0, 0, tickAngle]}>
        <planeGeometry args={[r.tickLength, r.tickWidth]} />
        <meshBasicMaterial color={palette.memoryRim} toneMapped={false} />
      </mesh>
      {filled > 0 && (
        <mesh position={[0, 0, shapes.layer]}>
          <ringGeometry args={[radius - r.width / 2, radius + r.width / 2, r.segments, 1, TOP - filled, filled]} />
          <meshBasicMaterial color={colour} toneMapped={false} />
        </mesh>
      )}
      {level === 'overflow' &&
        Array.from({ length: dashCount }, (_, i) => (
          <mesh key={i} position={[0, 0, shapes.layer]}>
            <ringGeometry args={[outer - r.width / 2, outer + r.width / 2, shapes.detail.overflowDash, 1, TOP - (i + 1) * dashSpan, dashSpan * shapes.ring.dashFill]} />
            <meshBasicMaterial color={colour} toneMapped={false} />
          </mesh>
        ))}
    </Billboard>
  );
}
