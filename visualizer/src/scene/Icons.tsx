import { Billboard } from '@react-three/drei';
import { useMemo, type ReactNode } from 'react';
import { Shape } from 'three';
import { palette, shapes, sizes } from '../theme';
import type { Vec3 } from './geometry';

function polygon(points: ReadonlyArray<readonly [number, number]>): Shape {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return shape;
}

const ICON = shapes.icon;
const CHECK = polygon(ICON.check);
const TRIANGLE = polygon(ICON.triangle);
const LAYER = shapes.layer;
const CIRCLE = shapes.detail.iconCircle;

interface IconProps {
  position: Vec3;
  size?: number;
  opacity?: number;
}

/** Done: a check mark on a dark badge, so it reads against any glow behind it. */
export function CheckIcon({ position, size = sizes.agent.iconSize, opacity = 1 }: IconProps) {
  return (
    <Billboard position={[...position]} scale={size}>
      <mesh>
        <circleGeometry args={[ICON.rim, CIRCLE]} />
        <meshBasicMaterial color={palette.result} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, LAYER]}>
        <circleGeometry args={[ICON.backing, CIRCLE]} />
        <meshBasicMaterial color={palette.background} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, LAYER * 2]} scale={ICON.checkScale}>
        <shapeGeometry args={[CHECK]} />
        <meshBasicMaterial color={palette.result} transparent opacity={opacity} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}

/** Error: a warning triangle with an exclamation mark. */
export function WarningIcon({ position, size = sizes.agent.iconSize, opacity = 1 }: IconProps) {
  return (
    <Billboard position={[...position]} scale={size * ICON.warningScale}>
      <mesh>
        <shapeGeometry args={[TRIANGLE]} />
        <meshBasicMaterial color={palette.error} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <mesh position={[0, ICON.barY, LAYER]}>
        <planeGeometry args={[ICON.barWidth, ICON.barHeight]} />
        <meshBasicMaterial color={palette.background} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <mesh position={[0, ICON.dotY, LAYER]}>
        <circleGeometry args={[ICON.dotRadius, shapes.detail.iconDot]} />
        <meshBasicMaterial color={palette.background} transparent opacity={opacity} toneMapped={false} />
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

/** A round sign with something dark drawn on it. */
function Sign({ position, size, opacity, colour, children }: { position: Vec3; size: number; opacity: number; colour: string; children: ReactNode }) {
  return (
    <Billboard position={[...position]} scale={size}>
      <mesh>
        <circleGeometry args={[1, CIRCLE]} />
        <meshBasicMaterial color={colour} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <group position={[0, 0, LAYER]}>{children}</group>
    </Billboard>
  );
}

/** Ask first: a question mark. A call waits while a person decides. */
export function QuestionIcon({ position, size = sizes.gate.sign, opacity = 1 }: IconProps) {
  const q = shapes.gate.question;
  const dark = <meshBasicMaterial color={palette.background} transparent opacity={opacity} toneMapped={false} />;
  return (
    <Sign position={position} size={size} opacity={opacity} colour={palette.warn}>
      {/* Three quarters of a ring, from the left round the top to the bottom, then a stem and a dot. */}
      <mesh position={[0, q.hookY, 0]}>
        <ringGeometry args={[q.hook - q.thick / 2, q.hook + q.thick / 2, CIRCLE, 1, -Math.PI / 2, Math.PI * 1.5]} />
        {dark}
      </mesh>
      <mesh position={[0, q.stemY, 0]}>
        <planeGeometry args={[q.thick, q.stem]} />
        {dark}
      </mesh>
      <mesh position={[0, q.dotY, 0]}>
        <circleGeometry args={[q.dot, shapes.detail.iconDot]} />
        {dark}
      </mesh>
    </Sign>
  );
}

/** Refused: a no-entry sign. A call stops at the gate. */
export function NoEntryIcon({ position, size = sizes.gate.sign, opacity = 1 }: IconProps) {
  const { width, height } = shapes.gate.bar;
  return (
    <Sign position={position} size={size} opacity={opacity} colour={palette.error}>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={palette.background} transparent opacity={opacity} toneMapped={false} />
      </mesh>
    </Sign>
  );
}
