import { Line } from '@react-three/drei';
import { look, palette, sizes } from '../theme';
import { onRing, trimSegment, type Vec3 } from './geometry';
import { Glow } from './Glow';

/** Tool call: a short, quiet beam from an agent to a small angular solid. */
export function Tool({ position, from, fromRadius }: { position: Vec3; from: Vec3; fromRadius: number }) {
  const [a, b] = trimSegment(from, position, fromRadius, sizes.tool.size);
  return (
    <>
      <Line points={[[...a], [...b]]} color={palette.toolBeam} lineWidth={sizes.tool.beamWidth} transparent opacity={look.opacity.toolBeam} />
      <mesh position={[...position]}>
        <octahedronGeometry args={[sizes.tool.size, 0]} />
        <Glow colour={palette.tool} strength={look.glow.quiet} />
      </mesh>
    </>
  );
}

/** The faint outer orbit that tools sit on. */
export function ToolOrbit({ centre, radius }: { centre: Vec3; radius: number }) {
  const n = sizes.tool.orbitSegments;
  const points = Array.from({ length: n + 1 }, (_, i) => [...onRing(centre, radius, (i / n) * 360)] as [number, number, number]);
  return <Line points={points} color={palette.tool} lineWidth={sizes.tool.orbitWidth} transparent opacity={look.opacity.orbit} />;
}
