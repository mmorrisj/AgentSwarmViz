import { look, palette, shapes, sizes } from '../theme';
import { raise, type Vec3 } from './geometry';
import { Glow } from './Glow';
import { Burst } from './Icons';
import { Trail } from './Tether';

/** Shared memory: a flat disc below the agents. */
export function MemoryDisc({ position }: { position: Vec3 }) {
  const m = sizes.memory;
  return (
    <group position={[...position]}>
      <mesh>
        <cylinderGeometry args={[m.radius, m.radius, m.height, m.segments]} />
        <Glow colour={palette.memory} strength={look.glow.quiet} opacity={look.opacity.memory} />
      </mesh>
      {Array.from({ length: m.grooves + 1 }, (_, i) => (
        <mesh key={i} position={[0, m.height / 2 + shapes.layer, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[(m.radius * (i + 1)) / (m.grooves + 1) - m.rimTube, (m.radius * (i + 1)) / (m.grooves + 1), m.segments]} />
          <meshBasicMaterial color={palette.memoryRim} transparent opacity={i === m.grooves ? 1 : look.opacity.ghost} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

interface MemoryItemProps {
  position: Vec3;
  /** Write: dropping into memory. Read: rising out of it. */
  direction: 'write' | 'read';
  /** Where the item started: the agent for a write, the disc for a read. */
  from?: Vec3;
  /** 1 = solid. Lower while it fades in or out in reduced motion. */
  opacity?: number;
}

/** One piece of memory in flight: a small coin with an arrow showing down (write) or up (read). */
export function MemoryItem({ position, direction, from, opacity = 1 }: MemoryItemProps) {
  const p = sizes.packet;
  const sign = direction === 'write' ? -1 : 1;
  return (
    <>
      {from && <Trail at={position} from={from} colour={palette.memoryRim} />}
      <mesh position={[...position]}>
        <cylinderGeometry args={[p.writeSize, p.writeSize, p.writeSize * shapes.coin.thickness, shapes.detail.coin]} />
        <Glow colour={palette.memoryRim} strength={look.glow.active} opacity={opacity} />
      </mesh>
      <mesh position={[...raise(position, sign * p.arrowGap)]} rotation={[sign < 0 ? Math.PI : 0, 0, 0]}>
        <coneGeometry args={[p.arrowRadius, p.arrowLength, shapes.detail.arrow]} />
        <Glow colour={palette.memoryRim} strength={look.glow.active} opacity={opacity} />
      </mesh>
    </>
  );
}

/**
 * Something stored in memory: a coin resting on the disc. `slot` spaces
 * entries out. A conflicted entry carries a small clash mark.
 */
export function MemoryEntry({ disc, slot, conflicted }: { disc: Vec3; slot: number; conflicted: boolean }) {
  const p = sizes.packet;
  const e = shapes.entry;
  const r = sizes.memory.radius * e.ringShare;
  const at: Vec3 = [disc[0] + r * Math.cos(slot * e.turn), disc[1] + sizes.memory.height / 2 + (p.writeSize * shapes.coin.thickness) / 2, disc[2] + r * Math.sin(slot * e.turn)];
  return (
    <>
      <mesh position={[...at]}>
        <cylinderGeometry args={[p.writeSize, p.writeSize, p.writeSize * shapes.coin.thickness, shapes.detail.coin]} />
        <Glow colour={palette.memoryRim} strength={look.glow.active} />
      </mesh>
      {conflicted && (
        <Burst position={raise(at, e.markLift)} radius={sizes.conflict.burstRadius * e.markScale} points={sizes.conflict.burstPoints} inner={sizes.conflict.burstInner} colour={palette.error} />
      )}
    </>
  );
}
