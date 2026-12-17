import { Billboard } from '@react-three/drei';
import { useMemo } from 'react';
import { Shape } from 'three';
import { palette, sizes } from '../theme';
import type { Vec3 } from './geometry';

function polygon(points: ReadonlyArray<readonly [number, number]>): Shape {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return shape;
}

const CHECK = polygon([[-0.5, 0], [-0.1, -0.4], [0.5, 0.3], [0.35, 0.45], [-0.1, -0.05], [-0.35, 0.15]]);
const TRIANGLE = polygon([[0, 0.55], [-0.6, -0.45], [0.6, -0.45]]);
const ICON = { backing: 0.82, rim: 0.95, layer: 0.01, barWidth: 0.13, barHeight: 0.4, barY: 0.05, dotRadius: 0.08, dotY: -0.3, checkScale: 0.95 };

interface IconProps {
  position: Vec3;
  size?: number;
}

/** Done: a check mark on a dark badge, so it reads against any glow behind it. */
export function CheckIcon({ position, size = sizes.agent.iconSize }: IconProps) {
  return (
    <Billboard position={[...position]} scale={size}>
      <mesh>
        <circleGeometry args={[ICON.rim, 32]} />
        <meshBasicMaterial color={palette.result} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, ICON.layer]}>
        <circleGeometry args={[ICON.backing, 32]} />
        <meshBasicMaterial color={palette.background} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, ICON.layer * 2]} scale={ICON.checkScale}>
        <shapeGeometry args={[CHECK]} />
        <meshBasicMaterial color={palette.result} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}

/** Error: a warning triangle with an exclamation mark. */
export function WarningIcon({ position, size = sizes.agent.iconSize }: IconProps) {
  return (
    <Billboard position={[...position]} scale={size * 1.2}>
      <mesh>
        <shapeGeometry args={[TRIANGLE]} />
        <meshBasicMaterial color={palette.error} toneMapped={false} />
      </mesh>
      <mesh position={[0, ICON.barY, ICON.layer]}>
        <planeGeometry args={[ICON.barWidth, ICON.barHeight]} />
        <meshBasicMaterial color={palette.background} toneMapped={false} />
      </mesh>
      <mesh position={[0, ICON.dotY, ICON.layer]}>
        <circleGeometry args={[ICON.dotRadius, 16]} />
        <meshBasicMaterial color={palette.background} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}

/** A flat star burst, used for the clash when two writes collide. */
export function Burst({ position, radius, points, inner, colour }: { position: Vec3; radius: number; points: number; inner: number; colour: string }) {
  const shape = useMemo(
    () =>
      polygon(
        Array.from({ length: points * 2 }, (_, i) => {
          const r = i % 2 === 0 ? radius : radius * inner;
          const a = (i / (points * 2)) * Math.PI * 2;
          return [r * Math.cos(a), r * Math.sin(a)] as const;
        }),
      ),
    [radius, points, inner],
  );
  return (
    <Billboard position={[...position]}>
      <mesh>
        <shapeGeometry args={[shape]} />
        <meshBasicMaterial color={colour} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}
