import { look, palette, shapes, sizes } from '../theme';
import type { Vec3 } from './geometry';
import { Glow } from './Glow';

/**
 * Handoff baton: a bright flat halo with rays, lying level around the agent
 * that is in charge. It lies flat so it cannot be mistaken for the upright
 * context ring.
 */
export function Baton({ position, agentRadius }: { position: Vec3; agentRadius: number }) {
  const b = sizes.baton;
  const radius = agentRadius * b.radiusFactor;
  return (
    <group position={[...position]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, b.tube, shapes.detail.batonTube, shapes.detail.batonRing]} />
        <Glow colour={palette.baton} strength={look.glow.packet} />
      </mesh>
      {Array.from({ length: b.rayCount }, (_, i) => {
        const angle = (i / b.rayCount) * Math.PI * 2;
        const r = radius + b.tube + b.rayLength * shapes.baton.rayOffset;
        return (
          <mesh key={i} position={[r * Math.cos(angle), 0, r * Math.sin(angle)]} rotation={[0, -angle, 0]}>
            <boxGeometry args={[b.rayLength, b.rayWidth, b.rayWidth]} />
            <Glow colour={palette.baton} strength={look.glow.packet} />
          </mesh>
        );
      })}
    </group>
  );
}
