import { look, palette, sizes } from '../theme';
import type { Vec3 } from './geometry';
import { Glow } from './Glow';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Failure: the packet has shattered. Shards spread from where it broke, in a
 * fixed pattern (no randomness, so every replay looks the same). Half keep
 * the packet's own colour so you can tell what broke; half are red.
 */
export function FailureShatter({ position, packetColour }: { position: Vec3; packetColour: string }) {
  const p = sizes.packet;
  return (
    <group position={[...position]}>
      {Array.from({ length: p.shardCount }, (_, i) => {
        const angle = i * GOLDEN_ANGLE;
        const spread = p.shardSpread * (0.45 + (0.55 * (i + 1)) / p.shardCount);
        const height = ((i % 3) - 1) * p.shardSpread * 0.45;
        return (
          <mesh key={i} position={[spread * Math.cos(angle), height, spread * Math.sin(angle)]} rotation={[angle, angle * 2, 0]}>
            <tetrahedronGeometry args={[p.shardSize * (1 + (i % 2) * 0.5), 0]} />
            <Glow colour={i % 2 === 0 ? palette.error : packetColour} strength={look.glow.packet} />
          </mesh>
        );
      })}
    </group>
  );
}
