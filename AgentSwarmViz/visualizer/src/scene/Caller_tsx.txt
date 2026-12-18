import { Billboard } from '@react-three/drei';
import { palette, sizes } from '../theme';
import type { Vec3 } from './geometry';

/**
 * Whoever calls a harness: a person (a head and shoulders), or a schedule
 * (a clock face) for a program that a trigger starts. It stands outside the
 * harness, beside the ports, and only ever talks to the harness.
 */
export function Caller({ kind, position, opacity = 1 }: { kind: 'person' | 'schedule'; position: Vec3; opacity?: number }) {
  const c = sizes.caller;
  const material = <meshBasicMaterial color={palette.caller} transparent opacity={opacity} toneMapped={false} />;
  if (kind === 'person') {
    return (
      <group position={[...position]}>
        <mesh position={[0, c.bodyHeight / 2 + c.head, 0]}>
          <sphereGeometry args={[c.head, c.detail, c.detail]} />
          {material}
        </mesh>
        <mesh>
          <capsuleGeometry args={[c.body, c.bodyHeight - 2 * c.body, 4, c.detail]} />
          {material}
        </mesh>
      </group>
    );
  }
  return (
    <Billboard position={[...position]}>
      <mesh>
        <ringGeometry args={[c.clock * c.rim, c.clock, c.detail]} />
        {material}
      </mesh>
      {/* Two hands from the centre: a long one up, a short one to the right. */}
      <mesh position={[0, c.clock / 4, 0]}>
        <planeGeometry args={[c.hand, c.clock / 2]} />
        {material}
      </mesh>
      <mesh position={[c.clock / 5, 0, 0]}>
        <planeGeometry args={[(c.clock * 2) / 5, c.hand]} />
        {material}
      </mesh>
    </Billboard>
  );
}
