import { Line } from '@react-three/drei';
import { DoubleSide } from 'three';
import { look, palette, sizes } from '../theme';
import { frameOutline, type Frame } from './harnessFrame';

/**
 * A harness: the program that runs some agents, drawn as a quiet frame lying
 * just below them. It fades in when the program starts and out when it stops,
 * and never moves.
 */
export function Harness({ frame, show }: { frame: Frame; show: number }) {
  const [x0, z0] = frame.min;
  const [x1, z1] = frame.max;
  return (
    <group>
      <Line points={frameOutline(frame).map((p) => [...p] as [number, number, number])} color={palette.harness} lineWidth={sizes.harness.lineWidth} transparent opacity={look.opacity.harnessLine * show} />
      <mesh position={[(x0 + x1) / 2, frame.y, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
        <meshBasicMaterial color={palette.harness} transparent opacity={look.opacity.harnessFill * show} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}
