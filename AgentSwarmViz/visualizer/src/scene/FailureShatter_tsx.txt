import { look, palette, shapes, sizes } from '../theme';
import type { Vec3 } from './geometry';
import { Glow } from './Glow';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Failure: the packet has shattered. Shards spread from where it broke, in a
 * fixed pattern (no randomness, so every replay looks the same). Half keep
 * the packet's own colour so you can tell what broke; half are red.
 */
export function FailureShatter({ position, packetColour, spread: amount = 1, opacity = 1 }: { position: Vec3; packetColour: string; /** 0 = just broken, 1 = fully scattered. */ spread?: number; opacity?: number }) {
  const p = sizes.packet;
  const sh = shapes.shard;
  return (
    <group position={[...position]}>
      {Array.from({ length: p.shardCount }, (_, i) => {
        const angle = i * GOLDEN_ANGLE;
        const spread = amount * p.shardSpread * (sh.innerSpread + ((1 - sh.innerSpread) * (i + 1)) / p.shardCount);
        const height = amount * ((i % sh.heightSteps) - 1) * p.shardSpread * sh.heightSpread;
        return (
          <mesh key={i} position={[spread * Math.cos(angle), height, spread * Math.sin(angle)]} rotation={[angle, angle * sh.spin, 0]}>
            <tetrahedronGeometry args={[p.shardSize * (1 + (i % 2) * sh.sizeStep), 0]} />
            <Glow colour={i % 2 === 0 ? palette.error : packetColour} strength={look.glow.packet} opacity={opacity} />
          </mesh>
        );
      })}
    </group>
  );
}
